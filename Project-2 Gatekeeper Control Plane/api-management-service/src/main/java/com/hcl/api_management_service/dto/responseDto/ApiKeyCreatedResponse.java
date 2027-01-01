package com.hcl.api_management_service.dto.responseDto;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@AllArgsConstructor
public class ApiKeyCreatedResponse {
    private Long id;
    private String name;
    private String routeId;
    private String keyPrefix;
    private String apiKey;
    private LocalDateTime createdAt;
    private LocalDateTime expiresAt;
}
