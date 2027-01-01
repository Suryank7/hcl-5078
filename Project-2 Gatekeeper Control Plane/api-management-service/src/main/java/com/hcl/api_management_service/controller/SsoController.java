package com.hcl.api_management_service.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/auth/sso")
public class SsoController {

    @Value("${gatekeeper.sso.client-id:}")
    private String clientId;

    @GetMapping("/status")
    public ResponseEntity<Map<String, Object>> status() {
        return ResponseEntity.ok(Map.of("enabled", clientId != null && !clientId.isBlank()));
    }

    @GetMapping("/oidc")
    public ResponseEntity<Void> start() {
        if (clientId == null || clientId.isBlank()) {
            return ResponseEntity.status(503).build();
        }
        return ResponseEntity.status(302)
                .header("Location", "/oauth2/authorization/gatekeeper")
                .build();
    }
}
