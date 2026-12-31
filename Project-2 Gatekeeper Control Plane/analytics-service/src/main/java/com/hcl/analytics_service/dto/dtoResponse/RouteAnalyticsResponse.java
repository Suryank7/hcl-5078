package com.hcl.analytics_service.dto.dtoResponse;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class RouteAnalyticsResponse {

    private String routeId;
    private Long totalRequests;
    private Double averageLatencyMs;
}
