package com.hcl.api_management_service.controller;

import com.hcl.api_management_service.dto.requestDto.RecordApiKeyUsageRequest;
import com.hcl.api_management_service.service.ApiKeyService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/gateway/api-keys")
public class GatewayApiKeyController {

    private final ApiKeyService apiKeyService;

    public GatewayApiKeyController(ApiKeyService apiKeyService) {
        this.apiKeyService = apiKeyService;
    }

    @PostMapping("/touch")
    public ResponseEntity<Void> recordUsage(@Valid @RequestBody RecordApiKeyUsageRequest request) {
        apiKeyService.recordUsage(request.getHash());
        return ResponseEntity.status(HttpStatus.NO_CONTENT).build();
    }
}
