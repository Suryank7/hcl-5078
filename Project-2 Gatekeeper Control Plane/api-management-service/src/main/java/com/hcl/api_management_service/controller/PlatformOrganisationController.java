package com.hcl.api_management_service.controller;


import com.hcl.api_management_service.dto.requestDto.OrganizationRequest;
import com.hcl.api_management_service.dto.requestDto.OrganizationStatusRequest;
import com.hcl.api_management_service.dto.requestDto.TenantAdminRequest;
import com.hcl.api_management_service.dto.responseDto.OrganizationResponse;
import com.hcl.api_management_service.dto.responseDto.TenantAdminResponse;
import com.hcl.api_management_service.service.OrganizationService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;


import java.util.List;

@RestController
@RequestMapping("api/platform/organizations")
public class PlatformOrganisationController {

    private final OrganizationService organizationService;

    public PlatformOrganisationController(OrganizationService organizationService) {
        this.organizationService = organizationService;
    }

    //CRUD-->organisattion & tennat admin

//    1. Create

    @PostMapping
    public ResponseEntity<OrganizationResponse> create(
            @Valid @RequestBody OrganizationRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(organizationService.create(request));
    }

    @GetMapping
    public ResponseEntity<List<OrganizationResponse>> findAll() {
        return ResponseEntity.ok(organizationService.findAll());
    }

    @GetMapping("/{id}")
    public ResponseEntity<OrganizationResponse> findById(@PathVariable Long id) {
        return ResponseEntity.ok(organizationService.findById(id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<OrganizationResponse> update(@PathVariable Long id,
                                                       @Valid @RequestBody OrganizationRequest request) {
        return ResponseEntity.ok(organizationService.update(id, request));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<OrganizationResponse> changeStatus(@PathVariable Long id,
                                                             @Valid @RequestBody
                                                             OrganizationStatusRequest request) {

        return ResponseEntity.ok(organizationService.changeStatus(id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        organizationService.delete(id);
        return ResponseEntity.noContent().build();
    }

    // CRUD --> Tenant Admins
    @PostMapping("/{organizationId}/tenant-admin")
    public ResponseEntity<TenantAdminResponse> createTenantAdmin(@PathVariable Long organizationId,
                                                                 @Valid @RequestBody TenantAdminRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(organizationService.createTenantAdmin(organizationId, request));
    }

    @GetMapping("/{organizationId}/tenant-admin")
    public ResponseEntity<TenantAdminResponse> getTenantAdmin(@PathVariable Long organizationId) {
        return ResponseEntity.ok(organizationService.getTenantAdmin(organizationId));
    }

    @PutMapping("/{organizationId}/tenant-admin")
    public ResponseEntity<TenantAdminResponse> updateTenantAdmin(@PathVariable Long organizationId,
                                                                 @Valid @RequestBody TenantAdminRequest request) {
        return ResponseEntity.ok(organizationService.updateTenantAdmin(organizationId, request));
    }

    @DeleteMapping("/{organizationId}/tenant-admin")
    public ResponseEntity<Void> deleteTenantAdmin(@PathVariable Long organizationId) {
        organizationService.deleteTenantAdmin(organizationId);
        return ResponseEntity.noContent().build();
    }

    // Multiple tenant administrators per organization.
    @GetMapping("/{organizationId}/tenant-admins")
    public ResponseEntity<List<TenantAdminResponse>> listTenantAdmins(
            @PathVariable Long organizationId) {
        return ResponseEntity.ok(organizationService.listTenantAdmins(organizationId));
    }

    @PostMapping("/{organizationId}/tenant-admins")
    public ResponseEntity<TenantAdminResponse> createTenantAdminById(
            @PathVariable Long organizationId,
            @Valid @RequestBody TenantAdminRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(organizationService.createTenantAdminById(organizationId, request));
    }

    @GetMapping("/{organizationId}/tenant-admins/{adminId}")
    public ResponseEntity<TenantAdminResponse> getTenantAdminById(
            @PathVariable Long organizationId, @PathVariable Long adminId) {
        return ResponseEntity.ok(organizationService.getTenantAdminById(organizationId, adminId));
    }

    @PutMapping("/{organizationId}/tenant-admins/{adminId}")
    public ResponseEntity<TenantAdminResponse> updateTenantAdminById(
            @PathVariable Long organizationId, @PathVariable Long adminId,
            @Valid @RequestBody TenantAdminRequest request) {
        return ResponseEntity.ok(
                organizationService.updateTenantAdminById(organizationId, adminId, request));
    }

    @DeleteMapping("/{organizationId}/tenant-admins/{adminId}")
    public ResponseEntity<Void> deleteTenantAdminById(
            @PathVariable Long organizationId, @PathVariable Long adminId) {
        organizationService.deleteTenantAdminById(organizationId, adminId);
        return ResponseEntity.noContent().build();
    }

//    2. Read All
//    3. read one
//    4. update
//    5. patch
//    6. delete(sodt delete)

}
