package com.hcl.api_management_service.repository;

import com.hcl.api_management_service.entity.ApiRoute;
import com.hcl.api_management_service.entity.OrganizationStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ApiRouteRepository extends JpaRepository<ApiRoute, Long> {

    boolean existsByOrganizationIdAndRouteId(Long organizationId, String routeId);

    List<ApiRoute> findAllByOrganizationId(Long organizationId);

    Optional<ApiRoute> findByIdAndOrganizationId(Long id, Long organizationId);

    Optional<ApiRoute> findByOrganizationIdAndRouteId(Long organizationId, String routeId);

    List<ApiRoute> findAllByActiveTrueAndOrganizationStatus(OrganizationStatus status);

    List<ApiRoute> findAllByOrganizationIdAndPathPatternAndActiveTrue(Long organizationId, String pathPattern);
}
