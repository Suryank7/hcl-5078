package com.hcl.api_management_service.controller;

import com.hcl.api_management_service.dto.requestDto.CreateApiKeyRequest;
import com.hcl.api_management_service.dto.responseDto.ApiKeyCreatedResponse;
import com.hcl.api_management_service.dto.responseDto.ApiKeyResponse;
import com.hcl.api_management_service.service.ApiKeyService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/tenant/api-keys")
public class TenantApiKeyController {

    private final ApiKeyService apiKeyService;

    public TenantApiKeyController(ApiKeyService apiKeyService) {
        this.apiKeyService = apiKeyService;
    }

    @PostMapping
    public ResponseEntity<ApiKeyCreatedResponse> create(@Valid @RequestBody CreateApiKeyRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(apiKeyService.create(request.getName(), request.getRouteId(), request.getExpiresAt()));
    }

    @GetMapping
    public ResponseEntity<List<ApiKeyResponse>> list(@RequestParam(required = false) String routeId) {
        return ResponseEntity.ok(apiKeyService.list(routeId));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> revoke(@PathVariable Long id) {
        apiKeyService.revoke(id);
        return ResponseEntity.noContent().build();
    }
}
