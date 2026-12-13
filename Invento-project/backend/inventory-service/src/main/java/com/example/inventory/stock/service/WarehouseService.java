package com.example.inventory.stock.service;

import com.example.inventory.commons.api.BusinessException;
import com.example.inventory.commons.api.PageResponse;
import com.example.inventory.stock.dto.StockDto;
import com.example.inventory.stock.entity.Warehouse;
import com.example.inventory.stock.repository.WarehouseRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Locale;

@Service
public class WarehouseService {

    private final WarehouseRepository warehouseRepository;

    public WarehouseService(WarehouseRepository warehouseRepository) {
        this.warehouseRepository = warehouseRepository;
    }

    @Transactional(readOnly = true)
    public PageResponse<StockDto.WarehouseResponse> search(String q, Boolean active, Pageable pageable) {
        String term = (q == null || q.isBlank()) ? null : q.trim();
        Page<Warehouse> page = warehouseRepository.search(term, active, pageable);
        List<StockDto.WarehouseResponse> content = page.getContent().stream().map(this::toResponse).toList();
        return PageResponse.of(content, page.getNumber(), page.getSize(), page.getTotalElements());
    }

    @Transactional
    public StockDto.WarehouseResponse create(StockDto.WarehouseRequest request) {
        String code = request.code().trim().toUpperCase(Locale.ROOT);
        if (warehouseRepository.existsByCodeIgnoreCase(code)) {
            throw BusinessException.conflict("DUPLICATE_WAREHOUSE_CODE", "A warehouse with this code already exists.");
        }
        Warehouse warehouse = new Warehouse();
        warehouse.setCode(code);
        warehouse.setName(request.name().trim());
        warehouse.setAddress(request.address());
        warehouse.setActive(request.active() == null || request.active());
        warehouse.setCreatedAt(Instant.now());
        warehouse.setUpdatedAt(Instant.now());
        return toResponse(warehouseRepository.save(warehouse));
    }

    @Transactional
    public StockDto.WarehouseResponse update(String id, StockDto.WarehouseRequest request) {
        Warehouse warehouse = find(id);
        String code = request.code().trim().toUpperCase(Locale.ROOT);
        if (!warehouse.getCode().equalsIgnoreCase(code) && warehouseRepository.existsByCodeIgnoreCase(code)) {
            throw BusinessException.conflict("DUPLICATE_WAREHOUSE_CODE", "A warehouse with this code already exists.");
        }
        warehouse.setCode(code);
        warehouse.setName(request.name().trim());
        warehouse.setAddress(request.address());
        if (request.active() != null) {
            warehouse.setActive(request.active());
        }
        warehouse.setUpdatedAt(Instant.now());
        return toResponse(warehouseRepository.save(warehouse));
    }

    @Transactional
    public StockDto.WarehouseResponse setActive(String id, boolean active) {
        Warehouse warehouse = find(id);
        warehouse.setActive(active);
        warehouse.setUpdatedAt(Instant.now());
        return toResponse(warehouseRepository.save(warehouse));
    }

    @Transactional(readOnly = true)
    public Warehouse find(String id) {
        return warehouseRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("RESOURCE_NOT_FOUND", "Warehouse not found."));
    }

    Warehouse requireActive(String id) {
        Warehouse warehouse = find(id);
        if (!warehouse.isActive()) {
            throw BusinessException.conflict("WAREHOUSE_INACTIVE", "This warehouse is not active.");
        }
        return warehouse;
    }

    public StockDto.WarehouseResponse toResponse(Warehouse warehouse) {
        return new StockDto.WarehouseResponse(warehouse.getId(), warehouse.getCode(), warehouse.getName(),
                warehouse.getAddress(), warehouse.isActive(), warehouse.getCreatedAt(), warehouse.getUpdatedAt());
    }
}
