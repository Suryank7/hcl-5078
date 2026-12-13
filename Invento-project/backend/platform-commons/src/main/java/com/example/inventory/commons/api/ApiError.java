package com.example.inventory.commons.api;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;

/**
 * Standard error body used by every service (specification section 11.9).
 */
@JsonInclude(JsonInclude.Include.ALWAYS)
public record ApiError(
        Instant timestamp,
        int status,
        String error,
        String code,
        String message,
        String path,
        String traceId,
        Object details
) {
}
