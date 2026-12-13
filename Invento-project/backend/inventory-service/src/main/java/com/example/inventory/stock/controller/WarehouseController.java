package com.example.inventory.stock.controller;

import com.example.inventory.commons.api.PageResponse;
import com.example.inventory.stock.dto.StockDto;
import com.example.inventory.stock.service.WarehouseService;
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
@RequestMapping("/api/v1/warehouses")
@Tag(name = "Warehouses")
public class WarehouseController {

    private final WarehouseService warehouseService;

    public WarehouseController(WarehouseService warehouseService) {
        this.warehouseService = warehouseService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('INVENTORY_READ')")
    @Operation(summary = "List warehouses")
    public PageResponse<StockDto.WarehouseResponse> list(@RequestParam(required = false) String q,
                                                         @RequestParam(required = false) Boolean active,
                                                         @RequestParam(defaultValue = "0") int page,
                                                         @RequestParam(defaultValue = "50") int size) {
        return warehouseService.search(q, active, PageRequest.of(Math.max(page, 0),
                Math.min(Math.max(size, 1), 100), Sort.by("name").ascending()));
    }

    @GetMapping("/{warehouseId}")
    @PreAuthorize("hasAuthority('INVENTORY_READ')")
    public StockDto.WarehouseResponse get(@PathVariable String warehouseId) {
        return warehouseService.toResponse(warehouseService.find(warehouseId));
    }

    @PostMapping
    @PreAuthorize("hasAuthority('INVENTORY_ADJUST')")
    @Operation(summary = "Create a warehouse")
    public ResponseEntity<StockDto.WarehouseResponse> create(
            @Valid @RequestBody StockDto.WarehouseRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(warehouseService.create(request));
    }

    @PutMapping("/{warehouseId}")
    @PreAuthorize("hasAuthority('INVENTORY_ADJUST')")
    public StockDto.WarehouseResponse update(@PathVariable String warehouseId,
                                             @Valid @RequestBody StockDto.WarehouseRequest request) {
        return warehouseService.update(warehouseId, request);
    }

    @PatchMapping("/{warehouseId}/status")
    @PreAuthorize("hasAuthority('INVENTORY_ADJUST')")
    public StockDto.WarehouseResponse updateStatus(@PathVariable String warehouseId,
                                                   @Valid @RequestBody com.example.inventory.stock.dto.StockDtoStatusPatch request) {
        return warehouseService.setActive(warehouseId, request.active());
    }
}
