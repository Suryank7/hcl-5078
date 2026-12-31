package com.hcl.analytics_service.controller;

import com.hcl.analytics_service.dto.dtoResponse.OrganizationAnalyticsResponse;
import com.hcl.analytics_service.service.AnalyticsService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/platform/analytics")
public class PlatformAnalyticsController {

    private final AnalyticsService analyticsService;

    public PlatformAnalyticsController(AnalyticsService analyticsService) {
        this.analyticsService = analyticsService;
    }

    @GetMapping("/organizations")
    public List<OrganizationAnalyticsResponse> getOrganizationAnalytics(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to) {
        return analyticsService.getOrganizationAnalytics(from, to);
    }
}
