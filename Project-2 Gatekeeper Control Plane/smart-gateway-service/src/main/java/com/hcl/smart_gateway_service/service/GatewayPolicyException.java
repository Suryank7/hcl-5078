package com.hcl.smart_gateway_service.service;

import org.springframework.http.HttpStatus;

public class GatewayPolicyException extends RuntimeException {

    private final HttpStatus status;
    private final String code;

    public GatewayPolicyException(HttpStatus status, String message, String code) {
        super(message);
        this.status = status;
        this.code = code;
    }

    public HttpStatus getStatus() {
        return status;
    }

    public String getCode() {
        return code;
    }
}
