package com.example.inventory.catalog.controller;

import com.example.inventory.catalog.dto.StatusRequest;
import com.example.inventory.catalog.dto.SupplierDto;
import com.example.inventory.catalog.service.SupplierService;
import com.example.inventory.commons.api.PageResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/suppliers")
@Tag(name = "Suppliers")
public class SupplierController {

    private final SupplierService supplierService;

    public SupplierController(SupplierService supplierService) {
        this.supplierService = supplierService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('CATALOG_READ')")
    @Operation(summary = "List suppliers")
    public PageResponse<SupplierDto.Response> list(@RequestParam(required = false) String q,
                                                   @RequestParam(required = false) Boolean active,
                                                   @RequestParam(defaultValue = "0") int page,
                                                   @RequestParam(defaultValue = "50") int size) {
        return supplierService.search(q, active, PageRequest.of(Math.max(page, 0),
                Math.min(Math.max(size, 1), 100), Sort.by("name").ascending()));
    }

    @PostMapping
    @PreAuthorize("hasAuthority('CATALOG_WRITE')")
    @Operation(summary = "Create a supplier")
    public ResponseEntity<SupplierDto.Response> create(@Valid @RequestBody SupplierDto.Request request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(supplierService.create(request));
    }

    @PutMapping("/{supplierId}")
    @PreAuthorize("hasAuthority('CATALOG_WRITE')")
    public SupplierDto.Response update(@PathVariable String supplierId,
                                       @Valid @RequestBody SupplierDto.Request request) {
        return supplierService.update(supplierId, request);
    }

    @PatchMapping("/{supplierId}/status")
    @PreAuthorize("hasAuthority('CATALOG_WRITE')")
    public SupplierDto.Response updateStatus(@PathVariable String supplierId,
                                             @Valid @RequestBody StatusRequest request) {
        return supplierService.setActive(supplierId, request.active());
    }
}
