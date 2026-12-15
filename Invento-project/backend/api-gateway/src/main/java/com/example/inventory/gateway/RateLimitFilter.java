package com.example.inventory.gateway;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Edge rate limiter: a per-client-IP token bucket in gateway memory. It rejects bursts
 * above the configured rate with HTTP 429 before a request reaches a service.
 *
 * Memory stays bounded: buckets idle for longer than key-idle are removed when the map
 * reaches max-keys, and new clients beyond max-keys share one overflow bucket instead
 * of adding entries. For a multi-instance deployment put the same limit at the edge
 * proxy or in a shared store.
 */
@Component
public class RateLimitFilter implements GlobalFilter, Ordered {

    private static final String OVERFLOW_KEY = "__overflow__";

    private final boolean enabled;
    private final int capacity;
    private final double refillPerSecond;
    private final int maxKeys;
    private final long keyIdleNanos;
    private final ConcurrentHashMap<String, Bucket> buckets = new ConcurrentHashMap<>();
    private final Bucket overflowBucket;
    private volatile long lastCleanupNanos;

    public RateLimitFilter(@Value("${app.rate-limit.enabled:true}") boolean enabled,
                           @Value("${app.rate-limit.capacity:120}") int capacity,
                           @Value("${app.rate-limit.refill-per-second:20}") double refillPerSecond,
                           @Value("${app.rate-limit.max-keys:10000}") int maxKeys,
                           @Value("${app.rate-limit.key-idle:PT10M}") Duration keyIdle) {
        this.enabled = enabled;
        this.capacity = Math.max(1, capacity);
        this.refillPerSecond = Math.max(0.1, refillPerSecond);
        this.maxKeys = Math.max(1, maxKeys);
        this.keyIdleNanos = Math.max(Duration.ofSeconds(1).toNanos(), keyIdle.toNanos());
        this.overflowBucket = new Bucket(this.capacity, this.refillPerSecond);
        this.lastCleanupNanos = System.nanoTime();
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        if (!enabled) {
            return chain.filter(exchange);
        }
        ServerHttpRequest request = exchange.getRequest();
        String path = request.getURI().getPath();
        if (path.startsWith("/actuator") || "/healthz".equals(path)) {
            return chain.filter(exchange);
        }
        String clientKey = clientKey(request);
        if (clientKey == null) {
            return chain.filter(exchange);
        }
        Bucket bucket = bucketFor(clientKey);
        if (!bucket.tryConsume()) {
            ServerHttpResponse response = exchange.getResponse();
            response.setStatusCode(HttpStatus.TOO_MANY_REQUESTS);
            response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
            response.getHeaders().set("Retry-After", "1");
            byte[] body = ("{\"timestamp\":\"" + Instant.now() + "\",\"status\":429,"
                    + "\"code\":\"RATE_LIMITED\",\"message\":\"Too many requests. Slow down and retry.\"}")
                    .getBytes(StandardCharsets.UTF_8);
            DataBuffer buffer = response.bufferFactory().wrap(body);
            return response.writeWith(Mono.just(buffer));
        }
        return chain.filter(exchange);
    }

    private Bucket bucketFor(String clientKey) {
        Bucket existing = buckets.get(clientKey);
        if (existing != null) {
            return existing;
        }
        if (buckets.size() >= maxKeys) {
            evictIdleBuckets();
            if (buckets.size() >= maxKeys) {
                return overflowBucket;
            }
        }
        return buckets.computeIfAbsent(clientKey, key -> new Bucket(capacity, refillPerSecond));
    }

    private void evictIdleBuckets() {
        long now = System.nanoTime();
        // Run the scan at most once per second to avoid work on every new key.
        if (now - lastCleanupNanos < 1_000_000_000L) {
            return;
        }
        lastCleanupNanos = now;
        buckets.entrySet().removeIf(entry -> entry.getValue().isIdle(now, keyIdleNanos));
    }

    private String clientKey(ServerHttpRequest request) {
        String forwarded = request.getHeaders().getFirst("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            // Use the last hop added by our own proxy, not a client-supplied first value.
            String[] parts = forwarded.split(",");
            String last = parts[parts.length - 1].trim();
            if (!last.isEmpty()) {
                return last;
            }
        }
        return request.getRemoteAddress() == null ? null : request.getRemoteAddress().getAddress().getHostAddress();
    }

    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE + 10;
    }

    private static final class Bucket {
        private final int capacity;
        private final double refillPerSecond;
        private double tokens;
        private long lastRefillNanos;
        private long lastSeenNanos;

        private Bucket(int capacity, double refillPerSecond) {
            this.capacity = capacity;
            this.refillPerSecond = refillPerSecond;
            this.tokens = capacity;
            this.lastRefillNanos = System.nanoTime();
            this.lastSeenNanos = this.lastRefillNanos;
        }

        synchronized boolean tryConsume() {
            long now = System.nanoTime();
            lastSeenNanos = now;
            double elapsedSeconds = (now - lastRefillNanos) / 1_000_000_000.0;
            if (elapsedSeconds > 0) {
                tokens = Math.min(capacity, tokens + elapsedSeconds * refillPerSecond);
                lastRefillNanos = now;
            }
            if (tokens < 1.0) {
                return false;
            }
            tokens -= 1.0;
            return true;
        }

        synchronized boolean isIdle(long now, long idleNanos) {
            return now - lastSeenNanos > idleNanos;
        }
    }
}
