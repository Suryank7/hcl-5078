package com.hcl.api_management_service.repository;

import com.hcl.api_management_service.entity.ControllerPlaneAuditRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ControlPlaneAuditRecordRepository extends JpaRepository<ControllerPlaneAuditRecord, Long> {

    List<ControllerPlaneAuditRecord> findAllByOrganizationIdOrderByCreatedAtDesc(Long organizationId);
}
