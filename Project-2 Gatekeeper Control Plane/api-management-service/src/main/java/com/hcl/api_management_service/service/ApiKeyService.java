package com.hcl.api_management_service.service;

import com.hcl.api_management_service.dto.responseDto.ApiKeyCreatedResponse;
import com.hcl.api_management_service.dto.responseDto.ApiKeyResponse;
import com.hcl.api_management_service.entity.ApiKey;
import com.hcl.api_management_service.entity.ApiRoute;
import com.hcl.api_management_service.entity.Organization;
import com.hcl.api_management_service.exception.ApiException;
import com.hcl.api_management_service.repository.ApiKeyRepository;
import com.hcl.api_management_service.repository.ApiRouteRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.List;
import java.util.Locale;

@Service
public class ApiKeyService {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final ApiKeyRepository apiKeyRepository;
    private final ApiRouteRepository apiRouteRepository;
    private final TenantContext tenantContext;
    private final AuditService auditService;

    public ApiKeyService(ApiKeyRepository apiKeyRepository,
                         ApiRouteRepository apiRouteRepository,
                         TenantContext tenantContext,
                         AuditService auditService) {
        this.apiKeyRepository = apiKeyRepository;
        this.apiRouteRepository = apiRouteRepository;
        this.tenantContext = tenantContext;
        this.auditService = auditService;
    }

    @Transactional
    public ApiKeyCreatedResponse create(String name, String routeId, LocalDateTime expiresAt) {
        long startedAt = System.nanoTime();
        Organization organization = tenantContext.getOrganization();

        if (name == null || name.trim().isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "name is required");
        }
        if (routeId == null || routeId.trim().isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "routeId is required");
        }

        ApiRoute route = apiRouteRepository
                .findByOrganizationIdAndRouteId(organization.getId(), routeId.trim())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Route not found"));

        byte[] randomBytes = new byte[32];
        RANDOM.nextBytes(randomBytes);
        String rawKey = "gk_" + Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes);

        ApiKey apiKey = new ApiKey();
        apiKey.setOrganization(organization);
        apiKey.setRouteId(route.getRouteId());
        apiKey.setName(name.trim());
        apiKey.setKeyPrefix(rawKey.substring(0, 12));
        apiKey.setKeyHash(sha256Hex(rawKey));
        apiKey.setCreatedAt(LocalDateTime.now());
        apiKey.setExpiresAt(expiresAt);
        ApiKey saved = apiKeyRepository.save(apiKey);

        auditService.record(organization, "CREATE_API_KEY", "API_KEY",
                String.valueOf(saved.getId()), startedAt,
                "API key " + apiKey.getKeyPrefix() + " created for route " + route.getRouteId());

        return new ApiKeyCreatedResponse(apiKey.getId(), apiKey.getName(), apiKey.getRouteId(),
                apiKey.getKeyPrefix(), rawKey, apiKey.getCreatedAt(), apiKey.getExpiresAt());
    }

    @Transactional(readOnly = true)
    public List<ApiKeyResponse> list(String routeId) {
        Organization organization = tenantContext.getOrganization();
        List<ApiKey> keys;
        if (routeId != null && !routeId.trim().isEmpty()) {
            keys = apiKeyRepository.findAllByOrganizationIdAndRouteIdOrderByCreatedAtDesc(
                    organization.getId(), routeId.trim());
        } else {
            keys = apiKeyRepository.findAllByOrganizationIdOrderByCreatedAtDesc(organization.getId());
        }
        return keys.stream().map(ApiKeyResponse::from).toList();
    }

    @Transactional
    public void recordUsage(String keyHash) {
        if (keyHash == null || keyHash.isBlank()) {
            return;
        }
        apiKeyRepository.findByKeyHash(keyHash.trim()).ifPresent(key -> {
            if (key.isRevoked()) {
                return;
            }
            key.setLastUsedAt(LocalDateTime.now());
            apiKeyRepository.save(key);
        });
    }

    @Transactional
    public void revoke(Long id) {
        long startedAt = System.nanoTime();
        Organization organization = tenantContext.getOrganization();
        ApiKey apiKey = apiKeyRepository.findByIdAndOrganizationId(id, organization.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "API key not found"));
        if (apiKey.isRevoked()) {
            return;
        }
        apiKey.setRevokedAt(LocalDateTime.now());
        apiKeyRepository.save(apiKey);

        auditService.record(organization, "REVOKE_API_KEY", "API_KEY",
                String.valueOf(apiKey.getId()), startedAt,
                "API key " + apiKey.getKeyPrefix() + " revoked");
    }

    public static String sha256Hex(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] bytes = digest.digest(value.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            StringBuilder builder = new StringBuilder();
            for (byte b : bytes) {
                builder.append(String.format(Locale.ROOT, "%02x", b));
            }
            return builder.toString();
        } catch (Exception exception) {
            throw new IllegalStateException("SHA-256 is not available", exception);
        }
    }
}
