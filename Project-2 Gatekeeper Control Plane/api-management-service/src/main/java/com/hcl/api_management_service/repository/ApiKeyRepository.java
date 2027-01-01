package com.hcl.api_management_service.repository;

import com.hcl.api_management_service.entity.ApiKey;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ApiKeyRepository extends JpaRepository<ApiKey, Long> {
    List<ApiKey> findAllByOrganizationIdOrderByCreatedAtDesc(Long organizationId);

    Optional<ApiKey> findByIdAndOrganizationId(Long id, Long organizationId);

    List<ApiKey> findAllByOrganizationIdAndRouteIdOrderByCreatedAtDesc(Long organizationId, String routeId);

    List<ApiKey> findAllByOrganizationIdAndRouteIdAndRevokedAtIsNull(Long organizationId, String routeId);

    Optional<ApiKey> findByKeyHash(String keyHash);
}
