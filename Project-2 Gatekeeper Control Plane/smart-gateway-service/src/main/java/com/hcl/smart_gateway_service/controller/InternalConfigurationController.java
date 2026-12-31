package com.hcl.smart_gateway_service.controller;

import com.hcl.smart_gateway_service.service.GatewayConfigurationLoader;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;

@RestController
@RequestMapping("/internal/configuration")
public class InternalConfigurationController {

    private final GatewayConfigurationLoader configurationLoader;
    private final String refreshToken;

    public InternalConfigurationController(
            GatewayConfigurationLoader configurationLoader,
            @Value("${management.api.password:}") String refreshToken) {
        this.configurationLoader = configurationLoader;
        this.refreshToken = refreshToken;
    }

    @PostMapping("/refresh")
    public ResponseEntity<Map<String, String>> refresh(
            @RequestHeader(value = "X-Gateway-Refresh-Token", required = false) String token) {
        if (refreshToken == null || refreshToken.isBlank() || token == null
                || !MessageDigest.isEqual(
                        refreshToken.getBytes(StandardCharsets.UTF_8),
                        token.getBytes(StandardCharsets.UTF_8))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }

        configurationLoader.refresh();
        return ResponseEntity.ok(Map.of("status", "refreshed"));
    }
}
