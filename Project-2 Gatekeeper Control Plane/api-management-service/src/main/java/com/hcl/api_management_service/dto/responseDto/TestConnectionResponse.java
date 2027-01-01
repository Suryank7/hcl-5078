package com.hcl.api_management_service.dto.responseDto;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.util.List;

@Getter
@AllArgsConstructor
public class TestConnectionResponse {
    private boolean reachable;
    private Integer statusCode;
    private long durationMs;
    private String message;
    private List<String> policyViolations;
    private String policyMode;
}
