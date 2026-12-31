package com.hcl.analytics_service.controller;

import com.hcl.analytics_service.document.AccessEvent;
import com.hcl.analytics_service.dto.dtoResponse.RouteAnalyticsResponse;
import com.hcl.analytics_service.dto.dtoResponse.StatusCodeCountResponse;
import com.hcl.analytics_service.dto.dtoResponse.SummaryResponse;
import com.hcl.analytics_service.dto.dtoResponse.TimeSeriesPointResponse;
import com.hcl.analytics_service.service.AnalyticsService;
import org.springframework.data.domain.Page;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/analytics")
public class AnalyticsController {

    private final AnalyticsService analyticsService;

    public AnalyticsController(AnalyticsService analyticsService) {
        this.analyticsService = analyticsService;
    }

    @GetMapping("/summary")
    public SummaryResponse getSummary(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) Long organizationId,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to) {
        return analyticsService.getSummary(resolveOrganizationId(jwt, organizationId), from, to);
    }

    @GetMapping("/routes")
    public List<RouteAnalyticsResponse> getRouteAnalytics(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) Long organizationId,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to) {
        return analyticsService.getRouteAnalytics(resolveOrganizationId(jwt, organizationId), from, to);
    }

    @GetMapping("/status-codes")
    public List<StatusCodeCountResponse> getStatusCodeCounts(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) Long organizationId,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to) {
        return analyticsService.getStatusCodeCounts(resolveOrganizationId(jwt, organizationId), from, to);
    }

    @GetMapping("/timeseries")
    public List<TimeSeriesPointResponse> getTimeSeries(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) Long organizationId,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to,
            @RequestParam(required = false, defaultValue = "hour") String interval) {
        return analyticsService.getTimeSeries(resolveOrganizationId(jwt, organizationId), from, to, interval);
    }

    @GetMapping("/requests")
    public Page<AccessEvent> getRequests(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) Long organizationId,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to,
            @RequestParam(required = false) String routeId,
            @RequestParam(required = false) String method,
            @RequestParam(required = false) Integer status,
            @RequestParam(required = false) String outcome,
            @RequestParam(required = false) Boolean rateLimited,
            @RequestParam(required = false, defaultValue = "0") int page,
            @RequestParam(required = false, defaultValue = "20") int size) {
        return analyticsService.getRequests(resolveOrganizationId(jwt, organizationId), from, to,
                routeId, method, status, outcome, rateLimited, page, size);
    }

    @GetMapping("/requests/{eventId}")
    public AccessEvent getRequestDetails(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable String eventId,
            @RequestParam(required = false) Long organizationId) {
        return analyticsService.getRequestDetails(resolveOrganizationId(jwt, organizationId), eventId);
    }

    private Long resolveOrganizationId(Jwt jwt, Long requestedOrganizationId) {
        String role = jwt.getClaimAsString("role");

        if ("PLATFORM_ADMIN".equals(role)) {
            if (requestedOrganizationId == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "organizationId is required for platform admin");
            }
            return requestedOrganizationId;
        }

        Object claim = jwt.getClaim("organizationId");

        if (claim instanceof Number number) {
            Long orgId = number.longValue();
            if (requestedOrganizationId != null && !requestedOrganizationId.equals(orgId)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Cannot query another organization");
            }
            return orgId;
        }

        if (claim instanceof String text && !text.isBlank()) {
            try {
                Long orgId = Long.valueOf(text.trim());
                if (requestedOrganizationId != null && !requestedOrganizationId.equals(orgId)) {
                    throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                            "Cannot query another organization");
                }
                return orgId;
            } catch (NumberFormatException ignored) {
                // handled below
            }
        }

        throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "The token does not contain a valid organizationId claim");
    }
}