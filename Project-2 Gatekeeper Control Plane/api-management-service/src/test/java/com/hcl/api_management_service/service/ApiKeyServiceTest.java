package com.hcl.api_management_service.service;

import com.hcl.api_management_service.dto.responseDto.ApiKeyCreatedResponse;
import com.hcl.api_management_service.entity.ApiKey;
import com.hcl.api_management_service.entity.ApiRoute;
import com.hcl.api_management_service.entity.Organization;
import com.hcl.api_management_service.exception.ApiException;
import com.hcl.api_management_service.repository.ApiKeyRepository;
import com.hcl.api_management_service.repository.ApiRouteRepository;
import com.hcl.api_management_service.service.AuditService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ApiKeyServiceTest {

    @Mock
    private ApiKeyRepository apiKeyRepository;

    @Mock
    private ApiRouteRepository apiRouteRepository;

    @Mock
    private TenantContext tenantContext;

    @Mock
    private AuditService auditService;

    private ApiKeyService service;

    private Organization organization;
    private ApiRoute route;

    @BeforeEach
    void setUp() {
        service = new ApiKeyService(apiKeyRepository, apiRouteRepository, tenantContext, auditService);

        organization = new Organization();
        organization.setId(7L);

        route = new ApiRoute();
        route.setOrganization(organization);
        route.setRouteId("route-abc");

        when(tenantContext.getOrganization()).thenReturn(organization);
    }

    @Test
    void createStoresHashedKeyAndReturnsRawKey() {
        when(apiRouteRepository.findByOrganizationIdAndRouteId(7L, "route-abc"))
                .thenReturn(Optional.of(route));
        when(apiKeyRepository.save(any(ApiKey.class))).thenReturn(new ApiKey());

        ApiKeyCreatedResponse response = service.create("partner key", "route-abc", null);

        assertEquals("partner key", response.getName());
        assertEquals("route-abc", response.getRouteId());
        assertNotNull(response.getApiKey());
        assertTrue(response.getApiKey().startsWith("gk_"));
        assertEquals(response.getKeyPrefix(), response.getApiKey().substring(0, 12));

        ArgumentCaptor<ApiKey> captor = ArgumentCaptor.forClass(ApiKey.class);
        verify(apiKeyRepository).save(captor.capture());
        ApiKey saved = captor.getValue();
        assertEquals(ApiKeyService.sha256Hex(response.getApiKey()), saved.getKeyHash());
        verify(auditService).record(any(), any(), any(), any(), anyLong(), any());
    }

    @Test
    void createRejectsMissingRoute() {
        when(apiRouteRepository.findByOrganizationIdAndRouteId(7L, "missing"))
                .thenReturn(Optional.empty());

        ApiException exception = assertThrows(ApiException.class,
                () -> service.create("name", "missing", null));

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatus());
    }

    @Test
    void createRejectsBlankName() {
        ApiException exception = assertThrows(ApiException.class,
                () -> service.create("  ", "route-abc", null));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatus());
    }

    @Test
    void revokeSetsRevokedAt() {
        ApiKey key = new ApiKey();
        key.setId(9L);
        key.setOrganization(organization);
        key.setKeyPrefix("gk_prefix");
        when(apiKeyRepository.findByIdAndOrganizationId(9L, 7L)).thenReturn(Optional.of(key));
        when(apiKeyRepository.save(any(ApiKey.class))).thenReturn(key);

        service.revoke(9L);

        assertNotNull(key.getRevokedAt());
        verify(apiKeyRepository).save(key);
        verify(auditService).record(any(), any(), any(), any(), anyLong(), any());
    }

    @Test
    void revokeUnknownKeyThrows() {
        when(apiKeyRepository.findByIdAndOrganizationId(99L, 7L)).thenReturn(Optional.empty());

        ApiException exception = assertThrows(ApiException.class, () -> service.revoke(99L));

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatus());
    }

    @Test
    void listReturnsKeysForOrganization() {
        ApiKey key = new ApiKey();
        key.setId(1L);
        key.setOrganization(organization);
        key.setName("partner");
        key.setRouteId("route-abc");
        key.setKeyPrefix("gk_abcd");
        key.setCreatedAt(java.time.LocalDateTime.now());
        when(apiKeyRepository.findAllByOrganizationIdOrderByCreatedAtDesc(7L)).thenReturn(List.of(key));

        assertEquals(1, service.list(null).size());
        assertEquals("partner", service.list(null).get(0).getName());
    }
}
