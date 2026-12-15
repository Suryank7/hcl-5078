package com.example.inventory.gateway;

import org.junit.jupiter.api.Test;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.http.HttpStatus;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.net.InetSocketAddress;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

class RateLimitFilterTest {

    private final AtomicInteger passed = new AtomicInteger();

    private final GatewayFilterChain chain = exchange -> {
        passed.incrementAndGet();
        return Mono.empty();
    };

    private ServerWebExchange exchange(String remoteIp) {
        return MockServerWebExchange.from(MockServerHttpRequest.get("/api/v1/products")
                .remoteAddress(new InetSocketAddress(remoteIp, 1234)));
    }

    @Test
    void rejectsRequestsAboveBucketCapacityWith429() {
        RateLimitFilter filter = new RateLimitFilter(true, 2, 0.001, 100, Duration.ofMinutes(10));

        filter.filter(exchange("10.0.0.1"), chain).block();
        filter.filter(exchange("10.0.0.1"), chain).block();
        ServerWebExchange blocked = exchange("10.0.0.1");
        filter.filter(blocked, chain).block();

        assertThat(passed.get()).isEqualTo(2);
        assertThat(blocked.getResponse().getStatusCode()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
    }

    @Test
    void unknownClientsShareOverflowBucketWhenMapIsFull() {
        RateLimitFilter filter = new RateLimitFilter(true, 1, 0.001, 2, Duration.ofMinutes(10));

        for (String ip : new String[]{"10.0.0.1", "10.0.0.2"}) {
            filter.filter(exchange(ip), chain).block();
        }
        // Keys 3 and 4 share one overflow bucket of capacity 1.
        filter.filter(exchange("10.0.0.3"), chain).block();
        ServerWebExchange blocked = exchange("10.0.0.4");
        filter.filter(blocked, chain).block();

        assertThat(passed.get()).isEqualTo(3);
        assertThat(blocked.getResponse().getStatusCode()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
    }

    @Test
    void usesLastForwardedAddressSoClientsCannotSpoofFirstValue() {
        RateLimitFilter filter = new RateLimitFilter(true, 1, 0.001, 100, Duration.ofMinutes(10));

        ServerWebExchange first = MockServerWebExchange.from(MockServerHttpRequest.get("/api/v1/products")
                .header("X-Forwarded-For", "1.1.1.1, 10.0.0.9")
                .remoteAddress(new InetSocketAddress("10.0.0.9", 1234)));
        ServerWebExchange second = MockServerWebExchange.from(MockServerHttpRequest.get("/api/v1/products")
                .header("X-Forwarded-For", "2.2.2.2, 10.0.0.9")
                .remoteAddress(new InetSocketAddress("10.0.0.9", 1234)));

        filter.filter(first, chain).block();
        filter.filter(second, chain).block();

        assertThat(passed.get()).isEqualTo(1);
        assertThat(second.getResponse().getStatusCode()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
    }
}
