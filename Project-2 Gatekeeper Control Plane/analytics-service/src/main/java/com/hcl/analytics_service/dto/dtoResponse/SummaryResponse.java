package com.hcl.analytics_service.dto.dtoResponse;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class SummaryResponse {

    private Long totalRequests;
    private Long successRequests;
    private Long failedRequests;
    private Long clientErrorRequests;
    private Long serverErrorRequests;
    private Long rateLimitedRequests;
    private Double averageLatencyMs;
    private Double successRate;
    private Double errorRate;
}