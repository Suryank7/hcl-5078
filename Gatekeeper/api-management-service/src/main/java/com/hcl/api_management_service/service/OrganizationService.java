
package com.hcl.api_management_service.service;

import com.hcl.api_management_service.dto.requestDto.OrganizationRequest;
import com.hcl.api_management_service.dto.requestDto.OrganizationStatusRequest;
import com.hcl.api_management_service.dto.requestDto.TenantAdminRequest;

import com.hcl.api_management_service.dto.responseDto.OrganizationResponse;
import com.hcl.api_management_service.dto.responseDto.TenantAdminResponse;

import com.hcl.api_management_service.entity.ManagementUser;
import com.hcl.api_management_service.entity.Organization;
import com.hcl.api_management_service.entity.OrganizationStatus;
import com.hcl.api_management_service.entity.Role;

import com.hcl.api_management_service.exception.ApiException;

import com.hcl.api_management_service.repository.ManagementUserRepository;
import com.hcl.api_management_service.repository.OrganizationRepository;
import com.hcl.api_management_service.repository.RoleRepository;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
public class OrganizationService {

    private final OrganizationRepository organizationRepository;
    private final ManagementUserRepository managementUserRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;

    public OrganizationService(
            OrganizationRepository organizationRepository,
            ManagementUserRepository managementUserRepository,
            RoleRepository roleRepository,
            PasswordEncoder passwordEncoder) {

        this.organizationRepository = organizationRepository;
        this.managementUserRepository = managementUserRepository;
        this.roleRepository = roleRepository;
        this.passwordEncoder = passwordEncoder;
    }

    // ==========================================
    // ORGANIZATION CRUD OPERATIONS
    // ==========================================

    // 1. Create Organization
    @Transactional
    public OrganizationResponse create(OrganizationRequest request) {

        checkUnique(request.getName(), request.getSlug(), null);

        LocalDateTime now = LocalDateTime.now();

        Organization organization = new Organization();

        organization.setName(request.getName());
        organization.setSlug(request.getSlug());
        organization.setStatus(OrganizationStatus.PENDING);
        organization.setCreatedAt(now);
        organization.setUpdatedAt(now);

        Organization savedOrganization =
                organizationRepository.save(organization);

        return OrganizationResponse.from(savedOrganization);
    }

    // 2. Get All Organizations
    @Transactional(readOnly = true)
    public List<OrganizationResponse> findAll() {

        List<OrganizationResponse> response = new ArrayList<>();

        for (Organization organization :
                organizationRepository.findAllByStatusNot(
                        OrganizationStatus.DELETED)) {

            response.add(OrganizationResponse.from(organization));
        }

        return response;
    }

    // 3. Get Organization By ID
    @Transactional(readOnly = true)
    public OrganizationResponse findById(Long id) {

        return OrganizationResponse.from(getOrganization(id));
    }

    // 4. Update Organization
    @Transactional
    public OrganizationResponse update(
            Long id,
            OrganizationRequest request) {

        Organization organization = getOrganization(id);

        checkUnique(request.getName(), request.getSlug(), id);

        organization.setName(request.getName());
        organization.setSlug(request.getSlug());
        organization.setUpdatedAt(LocalDateTime.now());

        return OrganizationResponse.from(organization);
    }

    // 5. Change Organization Status
    @Transactional
    public OrganizationResponse changeStatus(
            Long id,
            OrganizationStatusRequest request) {

        Organization organization = getOrganization(id);

        if (request.getStatus() == null) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Organization status cannot be null"
            );
        }

        if (request.getStatus() == OrganizationStatus.DELETED) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Use DELETE to soft-delete an organization"
            );
        }

        organization.setStatus(request.getStatus());
        organization.setUpdatedAt(LocalDateTime.now());

        return OrganizationResponse.from(organization);
    }

    // 6. Soft Delete Organization
    @Transactional
    public void delete(Long id) {

        Organization organization = getOrganization(id);

        LocalDateTime now = LocalDateTime.now();

        organization.setStatus(OrganizationStatus.DELETED);
        organization.setDeletedAt(now);
        organization.setUpdatedAt(now);
    }


    // ==========================================
    // TENANT ADMIN CRUD OPERATIONS
    // ==========================================

    // 1. Create Tenant Admin
    @Transactional
    public TenantAdminResponse createTenantAdmin(
            Long organizationId,
            TenantAdminRequest request) {

        Organization organization = getOrganization(organizationId);

        if (managementUserRepository
                .findByOrganizationId(organizationId).isPresent()) {

            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "This organization already has a tenant administrator"
            );
        }

        if (managementUserRepository.existsByUsername(
                request.getUsername())) {

            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "Username already exists"
            );
        }

        Role role = roleRepository.findByName("TENANT_ADMIN")
                .orElseThrow(() -> new ApiException(
                        HttpStatus.INTERNAL_SERVER_ERROR,
                        "TENANT_ADMIN role is missing"
                ));

        LocalDateTime now = LocalDateTime.now();

        ManagementUser user = new ManagementUser();

        user.setOrganization(organization);
        user.setRole(role);
        user.setUsername(request.getUsername());
        user.setPasswordHash(
                passwordEncoder.encode(request.getPassword())
        );
        user.setEnabled(request.isEnabled());
        user.setCreatedAt(now);
        user.setUpdatedAt(now);

        ManagementUser savedUser =
                managementUserRepository.save(user);

        return TenantAdminResponse.from(savedUser);
    }

    // 2. Get Tenant Admin
    @Transactional(readOnly = true)
    public TenantAdminResponse getTenantAdmin(Long organizationId) {

        return TenantAdminResponse.from(
                getTenantAdminEntity(organizationId)
        );
    }

    // 3. Update Tenant Admin
    @Transactional
    public TenantAdminResponse updateTenantAdmin(
            Long organizationId,
            TenantAdminRequest request) {

        ManagementUser user = getTenantAdminEntity(organizationId);

        if (!user.getUsername().equals(request.getUsername())
                && managementUserRepository.existsByUsername(
                request.getUsername())) {

            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "Username already exists"
            );
        }

        user.setUsername(request.getUsername());

        if (request.getPassword() != null
                && !request.getPassword().isBlank()) {

            user.setPasswordHash(
                    passwordEncoder.encode(request.getPassword())
            );
        }

        user.setEnabled(request.isEnabled());
        user.setUpdatedAt(LocalDateTime.now());

        return TenantAdminResponse.from(user);
    }

    // 4. Delete Tenant Admin
    @Transactional
    public void deleteTenantAdmin(Long organizationId) {

        ManagementUser user = getTenantAdminEntity(organizationId);

        managementUserRepository.delete(user);
    }


    // ==========================================
    // PRIVATE HELPER METHODS
    // ==========================================

    private ManagementUser getTenantAdminEntity(Long organizationId) {

        getOrganization(organizationId);

        return managementUserRepository.findByOrganizationId(organizationId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "Tenant administrator not found"
                ));
    }

    private Organization getOrganization(Long id) {

        return organizationRepository
                .findByIdAndStatusNot(id, OrganizationStatus.DELETED)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "Organization not found"
                ));
    }

    private void checkUnique(
            String name,
            String slug,
            Long currentId) {

        organizationRepository.findByNameIgnoreCase(name)
                .filter(existing ->
                        !existing.getId().equals(currentId))
                .ifPresent(existing -> {
                    throw new ApiException(
                            HttpStatus.CONFLICT,
                            "Organization name already exists"
                    );
                });

        organizationRepository.findBySlugIgnoreCase(slug)
                .filter(existing ->
                        !existing.getId().equals(currentId))
                .ifPresent(existing -> {
                    throw new ApiException(
                            HttpStatus.CONFLICT,
                            "Organization slug already exists"
                    );
                });
    }
}


//package com.hcl.api_management_service.service;
//
//import com.hcl.api_management_service.dto.requestDto.OrganizationRequest;
//import com.hcl.api_management_service.dto.requestDto.OrganizationStatusRequest;
//import com.hcl.api_management_service.dto.requestDto.TenantAdminRequest;
//import com.hcl.api_management_service.dto.responseDto.OrganizationResponse;
//import com.hcl.api_management_service.entity.ManagementUser;
//import com.hcl.api_management_service.entity.Organization;
//import com.hcl.api_management_service.entity.OrganizationStatus;
//import com.hcl.api_management_service.entity.Role;
//import com.hcl.api_management_service.exception.ApiException;
//import com.hcl.api_management_service.repository.ManagementUserRepository;
//import com.hcl.api_management_service.repository.OrganizationRepository;
//import com.hcl.api_management_service.repository.RoleRepository;
//import org.springframework.http.HttpStatus;
//import org.springframework.stereotype.Service;
//import org.springframework.transaction.annotation.Transactional;
//
//import java.time.LocalDateTime;
//import java.util.ArrayList;
//import java.util.List;
//
//@Service
//public class OrganizationService {
//
//    private final OrganizationRepository organizationRepository;
//    private final ManagementUserRepository managementUserRepository;
//    private final RoleRepository roleRepository;
//    private final PasswordEncoder passwordEncoder;
//
//    public OrganizationService(OrganizationRepository organizationRepository,
//                               ManagementUserRepository managementUserRepository,
//                               RoleRepository roleRepository, PasswordEncoder passwordEncoder) {
//        this.organizationRepository = organizationRepository;
//        this.managementUserRepository = managementUserRepository;
//        this.roleRepository = roleRepository;
//        this.passwordEncoder = passwordEncoder;
//    }
//
//    @Transactional
//    public OrganizationResponse create(OrganizationRequest request) {
//        long startedAt = System.nanoTime();
//
//        checkUnique(request.getName(), request.getSlug(), null);
//
//        Organization organization = new Organization();
//        organization.setName(request.getName());
//        organization.setSlug(request.getSlug());
//        organization.setStatus(OrganizationStatus.PENDING);
//        organization.setCreatedAt(LocalDateTime.now());
//        organization.setUpdatedAt(LocalDateTime.now());
//
//        organizationRepository.save(organization);
//
//        return OrganizationResponse.from(organization);
//    }
//
//    @Transactional(readOnly = true)
//    public List<OrganizationResponse> findAll() {
//        List<OrganizationResponse> response = new ArrayList<OrganizationResponse>();
//
//        for(Organization organization :
//                organizationRepository.findAllByStatusNot(OrganizationStatus.DELETED)) {
//            response.add(OrganizationResponse.from(organization));
//        }
//        return response;
//    }
//
//    @Transactional(readOnly = true)
//    public OrganizationResponse findById(Long id) {
//        return OrganizationResponse.from(getOrganization(id));
//    }
//
//    @Transactional
//    public OrganizationResponse update(Long id, OrganizationRequest request) {
//        long startedAt = System.nanoTime();
//        Organization organization = getOrganization(id);
//
//        checkUnique(request.getName(), request.getSlug(), id);
//
//        organization.setName(request.getName());
//        organization.setSlug(request.getSlug());
//        organization.setUpdatedAt(LocalDateTime.now());
//
//        return OrganizationResponse.from(organization);
//    }
//
//    @Transactional
//    public OrganizationResponse changeStatus(Long id, OrganizationStatusRequest request) {
//
//        long startedAt = System.nanoTime();
//        Organization organization = getOrganization(id);
//
//        if(request.getStatus() == OrganizationStatus.DELETED) {
//            throw new ApiException(HttpStatus.BAD_REQUEST,
//                    "Use DELETE to soft-delete an organization");
//        }
//
//        organization.setStatus(request.getStatus());
//        organization.setUpdatedAt(LocalDateTime.now());
//
//        return OrganizationResponse.from(organization);
//    }
//
//    @Transactional
//    public void delete(Long id) {
//        long startedAt = System.nanoTime();
//
//        Organization organization = getOrganization(id);
//        organization.setStatus(OrganizationStatus.DELETED);
//        organization.setDeletedAt(LocalDateTime.now());
//        organization.setUpdatedAt(LocalDateTime.now());
//    }
//
//
//
//    @Transactional
//    public TenantAdminResponse createTenantAdmin(Long organizationId, TenantAdminRequest request) {
//        long startedAt = System.nanoTime();
//        Organization organization = getOrganization(organizationId);
//
//        if(managementUserRepository.findByOrganizationId(organizationId).isPresent()) {
//            throw new ApiException(HttpStatus.CONFLICT,
//                    "This organization already has a tenant administrator");
//        }
//
//        if(managementUserRepository.existsByUsername(request.getUsername())) {
//            throw new ApiException(HttpStatus.CONFLICT, "Username already exists");
//        }
//
//        Role role = roleRepository.findByName("TENANT_ADMIN")
//                .orElseThrow(() -> new ApiException(HttpStatus.INTERNAL_SERVER_ERROR,
//                        "TENANT_ADMIN role is missing"));
//
//        ManagementUser user = new ManagementUser();
//        user.setOrganization(organization);
//        user.setRole(role);
//        user.setUsername(request.getUsername());
//        user.setPasswordHash(passwordEncoder.encode(request.getPassword()));
//        user.setEnabled(request.isEnabled());
//        user.setCreatedAt(LocalDateTime.now());
//        user.setUpdatedAt(LocalDateTime.now());
//        managementUserRepository.save(user);
//
//        return TenantAdminResponse.from(user);
//    }
//
//    @Transactional(readOnly = true)
//    public TenantAdminResponse getTenantAdmin(Long organizationId) {
//        return TenantAdminResponse.from(getTenantAdminEntity(organizationId));
//    }
//
//    @Transactional
//    public TenantAdminResponse updateTenantAdmin(Long organizationId, TenantAdminRequest request) {
//        long startedAt = System.nanoTime();
//        ManagementUser user = getTenantAdminEntity(organizationId);
//
//        if(!user.getUsername().equals(request.getUsername())
//                && managementUserRepository.existsByUsername(request.getUsername())) {
//            throw new ApiException(HttpStatus.CONFLICT, "Username already exists");
//        }
//
//        user.setUsername(request.getUsername());
//        user.setPasswordHash(passwordEncoder.encode(request.getPassword()));
//        user.setEnabled(request.isEnabled());
//        user.setUpdatedAt(LocalDateTime.now());
//
//        return TenantAdminResponse.from(user);
//    }
//
//    @Transactional
//    public void deleteTenantAdmin(Long organizationId) {
//        long startedAt = System.nanoTime();
//
//        ManagementUser user = getTenantAdminEntity(organizationId);
//
//        managementUserRepository.delete(user);
//    }
//
//    private ManagementUser getTenantAdminEntity(Long organizationId) {
//        getOrganization(organizationId);
//        return managementUserRepository.findByOrganizationId(organizationId)
//                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Tenant administrator not found"));
//    }
//
//    private Organization getOrganization(Long id) {
//        return organizationRepository.findByIdAndStatusNot(id, OrganizationStatus.DELETED)
//                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Organization not found"));
//    }
//
//    private void checkUnique(String name, String slug, Long currentId) {
//        if(organizationRepository.existsByNameIgnoreCase(name)) {
//            Organization current = currentId == null ?
//                    null : organizationRepository.findById(currentId).orElse(null);
//
//            if(current == null || !current.getName().equalsIgnoreCase(name)) {
//                throw new ApiException(HttpStatus.CONFLICT, "Organization name already exists");
//            }
//        }
//
//        if(organizationRepository.existsBySlugIgnoreCase(slug)) {
//            Organization current = currentId == null ?
//                    null : organizationRepository.findById(currentId).orElse(null);
//
//            if(current == null || !current.getSlug().equalsIgnoreCase(slug)) {
//                throw new ApiException(HttpStatus.CONFLICT, "Organization slug already exists");
//            }
//        }
//    }
//}