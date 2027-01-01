package com.hcl.api_management_service.dto.responseDto;

import com.hcl.api_management_service.entity.ApiRoute;
import com.hcl.api_management_service.entity.RouteHeaderRule;
import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

@Getter
@AllArgsConstructor
public class RouteResponse {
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
    private Set<String> allowedMethods;
    private List<HeaderRuleResponse> headerRules;
    private List<ApiKeyGrant> apiKeyGrants = new ArrayList<ApiKeyGrant>();
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;


    public void setApiKeyGrants(List<ApiKeyGrant> apiKeyGrants) {
        this.apiKeyGrants = apiKeyGrants == null
                ? new ArrayList<ApiKeyGrant>()
                : new ArrayList<ApiKeyGrant>(apiKeyGrants);
    }

    public static RouteResponse from(ApiRoute route) {
        List<HeaderRuleResponse> rules = new ArrayList<HeaderRuleResponse>();
        for(RouteHeaderRule rule : route.getHeaderRules()) {
            rules.add(HeaderRuleResponse.from(rule));
        }

        return new RouteResponse(route.getId(), route.getOrganization().getId(), route.getRouteId(),
                route.getName(), route.getPathPattern(), route.getTargetBaseUrl(), route.getTargetPathPrefix(),
                route.getRequestsPerMinute(), route.getResponseTimeoutMs(),         route.isIdempotencyEnabled(), route.isApiKeyRequired(),
                route.getAuthMode() == null ? "NONE" : route.getAuthMode(),
                route.isActive(), route.getConfigurationVersion(), route.getAllowedMethods(), rules,
                new ArrayList<ApiKeyGrant>(), route.getCreatedAt(), route.getUpdatedAt());
    }
}
