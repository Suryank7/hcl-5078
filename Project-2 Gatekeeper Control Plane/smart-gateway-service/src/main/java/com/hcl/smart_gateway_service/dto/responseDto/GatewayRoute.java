package com.hcl.smart_gateway_service.dto.responseDto;


import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Getter
@Setter@NoArgsConstructor
public class GatewayRoute {
    private Long id;
    private Long organizationId;
    private String routeId;
    private String name;
    private String pathPattern;
    private String targetBaseUrl;
    private String targetPathPrefix;
    private Integer requestsPerMinute;
    private Integer responseTimeoutMs;
    private boolean idempotencyEnabled;
    private boolean apiKeyRequired;
    private String authMode;
    private boolean active;
    private Long configurationVersion;
    private Set<String> allowedMethods = new HashSet<String>();
    private List<HeaderRule> headerRules = new ArrayList<HeaderRule>();
    private List<ApiKeyGrant> apiKeyGrants = new ArrayList<ApiKeyGrant>();
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
