package com.hcl.smart_gateway_service.event;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

import java.time.Instant;

@Getter
@Builder
@AllArgsConstructor
public class AccessEvent {

    private String eventId;
    private String schemaVersion;
    private Instant occurredAt;
    private String correlationId;
    private Long organizationId;
    private String routeId;
    private String routeName;
    private Long configurationVersion;
    private String requestMethod;
    private String routePath;
    private Integer responseStatus;
    private String outcome;
    private boolean rateLimited;
    private long durationMs;
    private String rateLimitLimit;
    private String rateLimitRemaining;
}