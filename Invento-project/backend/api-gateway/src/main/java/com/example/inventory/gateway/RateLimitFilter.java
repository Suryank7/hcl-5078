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
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Edge rate limiter: a per-client-IP token bucket in gateway memory. It rejects bursts
 * above the configured rate with HTTP 429 before a request reaches a service. For a
 * multi-instance deployment put the same limit at the edge proxy or in a shared store.
 */
@Component
public class RateLimitFilter implements GlobalFilter, Ordered {

    private final boolean enabled;
    private final int capacity;
    private final double refillPerSecond;
    private final ConcurrentHashMap<String, Bucket> buckets = new ConcurrentHashMap<>();

    public RateLimitFilter(@Value("${app.rate-limit.enabled:true}") boolean enabled,
                           @Value("${app.rate-limit.capacity:120}") int capacity,
                           @Value("${app.rate-limit.refill-per-second:20}") double refillPerSecond) {
        this.enabled = enabled;
        this.capacity = Math.max(1, capacity);
        this.refillPerSecond = Math.max(0.1, refillPerSecond);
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
        if (buckets.size() > 10000) {
            buckets.clear();
        }
        Bucket bucket = buckets.computeIfAbsent(clientKey,
                key -> new Bucket(capacity, refillPerSecond));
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

    private String clientKey(ServerHttpRequest request) {
        String forwarded = request.getHeaders().getFirst("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddress() == null ? null : request.getRemoteAddress().getAddress().getHostAddress();
    }

    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE + 10;
    }

    private static final class Bucket {
        private final double capacity;
        private final double refillPerSecond;
        private final AtomicInteger tokens;
        private long lastRefillNanos;

        private Bucket(int capacity, double refillPerSecond) {
            this.capacity = capacity;
            this.refillPerSecond = refillPerSecond;
            this.tokens = new AtomicInteger(capacity);
            this.lastRefillNanos = System.nanoTime();
        }

        synchronized boolean tryConsume() {
            long now = System.nanoTime();
            double elapsedSeconds = (now - lastRefillNanos) / 1_000_000_000.0;
            if (elapsedSeconds > 0) {
                int refill = (int) Math.floor(elapsedSeconds * refillPerSecond);
                if (refill > 0) {
                    tokens.set((int) Math.min(capacity, tokens.get() + refill));
                    lastRefillNanos = now;
                }
            }
            while (true) {
                int current = tokens.get();
                if (current <= 0) {
                    return false;
                }
                if (tokens.compareAndSet(current, current - 1)) {
                    return true;
                }
            }
        }
    }
}
