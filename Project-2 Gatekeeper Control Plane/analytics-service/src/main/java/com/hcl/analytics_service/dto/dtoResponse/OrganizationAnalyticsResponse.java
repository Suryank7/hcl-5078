package com.hcl.analytics_service.dto.dtoResponse;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class OrganizationAnalyticsResponse {

    private Long organizationId;
    private Long totalRequests;
    private Long successRequests;
    private Long clientErrorRequests;
    private Long serverErrorRequests;
    private Long rateLimitedRequests;
    private Double averageLatencyMs;
}
