package com.hcl.api_management_service.dto.responseDto;

import com.hcl.api_management_service.entity.ApiKey;
import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@AllArgsConstructor
public class ApiKeyResponse {
    private Long id;
    private String name;
    private String routeId;
    private String keyPrefix;
    private LocalDateTime createdAt;
    private LocalDateTime expiresAt;
    private LocalDateTime revokedAt;
    private LocalDateTime lastUsedAt;

    public static ApiKeyResponse from(ApiKey key) {
        return new ApiKeyResponse(key.getId(), key.getName(), key.getRouteId(),
                key.getKeyPrefix(), key.getCreatedAt(), key.getExpiresAt(), key.getRevokedAt(),
                key.getLastUsedAt());
    }
}
