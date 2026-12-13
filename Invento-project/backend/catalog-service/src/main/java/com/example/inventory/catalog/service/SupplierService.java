package com.example.inventory.catalog.service;

import com.example.inventory.catalog.dto.SupplierDto;
import com.example.inventory.catalog.entity.Supplier;
import com.example.inventory.catalog.repository.SupplierRepository;
import com.example.inventory.commons.api.BusinessException;
import com.example.inventory.commons.api.PageResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Locale;

@Service
public class SupplierService {

    private final SupplierRepository supplierRepository;

    public SupplierService(SupplierRepository supplierRepository) {
        this.supplierRepository = supplierRepository;
    }

    @Transactional(readOnly = true)
    public PageResponse<SupplierDto.Response> search(String q, Boolean active, Pageable pageable) {
        String term = (q == null || q.isBlank()) ? null : q.trim();
        Page<Supplier> page = supplierRepository.search(term, active, pageable);
        List<SupplierDto.Response> content = page.getContent().stream().map(this::toResponse).toList();
        return PageResponse.of(content, page.getNumber(), page.getSize(), page.getTotalElements());
    }

    @Transactional
    public SupplierDto.Response create(SupplierDto.Request request) {
        String code = request.supplierCode().trim().toUpperCase(Locale.ROOT);
        if (supplierRepository.existsBySupplierCodeIgnoreCase(code)) {
            throw BusinessException.conflict("DUPLICATE_SUPPLIER_CODE", "A supplier with this code already exists.");
        }
        Supplier supplier = new Supplier();
        supplier.setSupplierCode(code);
        apply(supplier, request);
        supplier.setActive(request.active() == null || request.active());
        supplier.setCreatedAt(Instant.now());
        supplier.setUpdatedAt(Instant.now());
        return toResponse(supplierRepository.save(supplier));
    }

    @Transactional
    public SupplierDto.Response update(String id, SupplierDto.Request request) {
        Supplier supplier = find(id);
        String code = request.supplierCode().trim().toUpperCase(Locale.ROOT);
        if (!supplier.getSupplierCode().equalsIgnoreCase(code)
                && supplierRepository.existsBySupplierCodeIgnoreCase(code)) {
            throw BusinessException.conflict("DUPLICATE_SUPPLIER_CODE", "A supplier with this code already exists.");
        }
        supplier.setSupplierCode(code);
        apply(supplier, request);
        if (request.active() != null) {
            supplier.setActive(request.active());
        }
        supplier.setUpdatedAt(Instant.now());
        return toResponse(supplierRepository.save(supplier));
    }

    @Transactional
    public SupplierDto.Response setActive(String id, boolean active) {
        Supplier supplier = find(id);
        supplier.setActive(active);
        supplier.setUpdatedAt(Instant.now());
        return toResponse(supplierRepository.save(supplier));
    }

    Supplier find(String id) {
        return supplierRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("RESOURCE_NOT_FOUND", "Supplier not found."));
    }

    private void apply(Supplier supplier, SupplierDto.Request request) {
        supplier.setName(request.name().trim());
        supplier.setEmail(request.email() == null ? null : request.email().trim().toLowerCase(Locale.ROOT));
        supplier.setPhone(request.phone());
        supplier.setAddress(request.address());
    }

    private SupplierDto.Response toResponse(Supplier supplier) {
        return new SupplierDto.Response(supplier.getId(), supplier.getSupplierCode(), supplier.getName(),
                supplier.getEmail(), supplier.getPhone(), supplier.getAddress(), supplier.isActive(),
                supplier.getCreatedAt(), supplier.getUpdatedAt());
    }
}
