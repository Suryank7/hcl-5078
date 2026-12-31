package com.hcl.smart_gateway_service.service;

import com.hcl.smart_gateway_service.dto.responseDto.CachedResponse;
import com.hcl.smart_gateway_service.dto.responseDto.GatewayRoute;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import tools.jackson.databind.ObjectMapper;

import java.time.Duration;

/**
 * Redis-backed POST idempotency store. The first request for an
 * Idempotency-Key executes against the upstream and stores the response.
 * Later requests with the same key replay that stored response.
 */
@Service
public class IdempotencyService {

    private static final Logger LOGGER = LoggerFactory.getLogger(IdempotencyService.class);

    private static final Duration RESULT_TTL = Duration.ofHours(24);
    private static final Duration LOCK_TTL = Duration.ofSeconds(15);

    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;

    public IdempotencyService(StringRedisTemplate redisTemplate, ObjectMapper objectMapper) {
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
    }

    public CachedResponse find(GatewayRoute route, String idempotencyKey) {
        try {
            String value = redisTemplate.opsForValue().get(resultKey(route, idempotencyKey));
            if (value == null) {
                return null;
            }
            return objectMapper.readValue(value, CachedResponse.class);
        }
        catch (Exception exception) {
            throw unavailable();
        }
    }

    public boolean tryLock(GatewayRoute route, String idempotencyKey) {
        try {
            Boolean acquired = redisTemplate.opsForValue()
                    .setIfAbsent(lockKey(route, idempotencyKey), "1", LOCK_TTL);
            return Boolean.TRUE.equals(acquired);
        }
        catch (Exception exception) {
            throw unavailable();
        }
    }

    public void store(GatewayRoute route, String idempotencyKey, CachedResponse response) {
        try {
            redisTemplate.opsForValue().set(resultKey(route, idempotencyKey),
                    objectMapper.writeValueAsString(response), RESULT_TTL);
        }
        catch (Exception exception) {
            LOGGER.warn("Could not store idempotent response for route {}",
                    route.getRouteId(), exception);
        }
    }

    public void releaseLock(GatewayRoute route, String idempotencyKey) {
        try {
            redisTemplate.delete(lockKey(route, idempotencyKey));
        }
        catch (Exception exception) {
            LOGGER.warn("Could not release idempotency lock for route {}",
                    route.getRouteId(), exception);
        }
    }

    private String resultKey(GatewayRoute route, String idempotencyKey) {
        return "gateway:idempotency:" + route.getOrganizationId() + ":"
                + route.getRouteId() + ":" + idempotencyKey;
    }

    private String lockKey(GatewayRoute route, String idempotencyKey) {
        return resultKey(route, idempotencyKey) + ":lock";
    }

    private GatewayPolicyException unavailable() {
        return new GatewayPolicyException(HttpStatus.SERVICE_UNAVAILABLE,
                "Idempotency store is temporarily unavailable", "POLICY_UNAVAILABLE");
    }
}
