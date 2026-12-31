package com.hcl.analytics_service.dto.dtoResponse;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.Instant;

@Getter
@AllArgsConstructor
public class TimeSeriesPointResponse {

    private Instant bucket;
    private Long count;
}
