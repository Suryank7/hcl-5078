package com.hcl.api_management_service.repository;

import com.hcl.api_management_service.entity.ManagementUser;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ManagementUserRepository extends JpaRepository<ManagementUser,Long> {
    Optional<ManagementUser>findByUsername(String username);
    Optional<ManagementUser> findByOrganizationId(Long organizationId);
    List<ManagementUser> findAllByOrganizationIdOrderByIdAsc(Long organizationId);
    Optional<ManagementUser> findByIdAndOrganizationId(Long id, Long organizationId);
    boolean existsByUsername(String username);

}
