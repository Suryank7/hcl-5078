package com.example.inventory.stock.service;

import com.example.inventory.commons.api.BusinessException;
import com.example.inventory.commons.api.PageResponse;
import com.example.inventory.stock.client.CatalogProduct;
import com.example.inventory.stock.dto.StockDto;
import com.example.inventory.stock.entity.InventoryBalance;
import com.example.inventory.stock.entity.StockMovement;
import com.example.inventory.stock.entity.Warehouse;
import com.example.inventory.stock.enums.MovementType;
import com.example.inventory.stock.event.StockEvent;
import com.example.inventory.stock.repository.InventoryBalanceRepository;
import com.example.inventory.stock.repository.StockMovementRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class StockService {

    private static final Logger log = LoggerFactory.getLogger(StockService.class);

    private final InventoryBalanceRepository balanceRepository;
    private final StockMovementRepository movementRepository;
    private final WarehouseService warehouseService;
    private final ProductLookupService productLookup;
    private final ApplicationEventPublisher events;

    public StockService(InventoryBalanceRepository balanceRepository, StockMovementRepository movementRepository,
                        WarehouseService warehouseService, ProductLookupService productLookup,
                        ApplicationEventPublisher events) {
        this.balanceRepository = balanceRepository;
        this.movementRepository = movementRepository;
        this.warehouseService = warehouseService;
        this.productLookup = productLookup;
        this.events = events;
    }

    @Transactional
    public StockDto.AvailabilityResponse receive(StockDto.ReceiptRequest request, Actor actor) {
        Warehouse warehouse = warehouseService.requireActive(request.warehouseId());
        CatalogProduct product = productLookup.requireActive(request.productId());
        int quantity = request.quantity();
        Instant now = Instant.now();

        int updated = balanceRepository.increaseOnHand(product.id(), warehouse.getId(), quantity, now);
        if (updated == 0) {
            createBalance(product.id(), warehouse, quantity, now);
        }

        recordMovement(product.id(), warehouse.getId(), MovementType.RECEIVE, quantity, "RECEIPT",
                request.reference(), request.notes(), actor, now);
        StockDto.AvailabilityResponse availability = availability(product.id(), warehouse.getId());
        publishStockEvent("StockReceived", product.id(), warehouse.getId(), quantity, "RECEIPT",
                request.reference(), request.notes(), actor, availability);
        return availability;
    }

    @Transactional
    public StockDto.AvailabilityResponse adjust(StockDto.AdjustmentRequest request, Actor actor) {
        Warehouse warehouse = warehouseService.requireActive(request.warehouseId());
        CatalogProduct product = productLookup.requireActive(request.productId());
        int delta = request.quantityDelta();
        if (delta == 0) {
            throw BusinessException.badRequest("INVALID_ADJUSTMENT", "The adjustment quantity must not be zero.");
        }
        String reason = request.reason().trim();
        if (reason.isEmpty()) {
            throw BusinessException.badRequest("REASON_REQUIRED", "An adjustment reason is required.");
        }
        Instant now = Instant.now();

        int updated = balanceRepository.adjustOnHand(product.id(), warehouse.getId(), delta, now);
        if (updated == 0) {
            Optional<InventoryBalance> existing = balanceRepository
                    .findByProductIdAndWarehouseId(product.id(), warehouse.getId());
            if (existing.isEmpty()) {
                if (delta < 0) {
                    throw BusinessException.notFound("RESOURCE_NOT_FOUND", "No stock balance exists for this product.");
                }
                createBalance(product.id(), warehouse, delta, now);
            } else {
                InventoryBalance balance = existing.get();
                throw BusinessException.conflict("ADJUSTMENT_BELOW_RESERVED",
                        "The adjustment would reduce physical stock below the reserved quantity.",
                        Map.of("productId", product.id(), "onHandQty", balance.getOnHandQty(),
                                "reservedQty", balance.getReservedQty(), "requestedDelta", delta));
            }
        }

        recordMovement(product.id(), warehouse.getId(), MovementType.ADJUSTMENT, Math.abs(delta), "ADJUSTMENT",
                null, reason, actor, now);
        StockDto.AvailabilityResponse availability = availability(product.id(), warehouse.getId());
        publishStockEvent("StockAdjusted", product.id(), warehouse.getId(), Math.abs(delta), "ADJUSTMENT",
                null, reason, actor, availability);
        return availability;
    }

    @Transactional(readOnly = true)
    public StockDto.AvailabilityResponse availability(String productId, String warehouseId) {
        warehouseService.find(warehouseId);
        Optional<InventoryBalance> balance = balanceRepository
                .findByProductIdAndWarehouseId(productId, warehouseId);
        CatalogProduct product = productLookup.safeMap(List.of(productId)).get(productId);
        int onHand = balance.map(InventoryBalance::getOnHandQty).orElse(0);
        int reserved = balance.map(InventoryBalance::getReservedQty).orElse(0);
        int available = Math.max(onHand - reserved, 0);
        Integer reorderLevel = product == null ? null : product.reorderLevel();
        boolean lowStock = reorderLevel != null && available <= reorderLevel;
        return new StockDto.AvailabilityResponse(productId, warehouseId, onHand, reserved, available,
                reorderLevel, lowStock);
    }

    @Transactional(readOnly = true)
    public PageResponse<StockDto.BalanceResponse> searchBalances(String productId, String warehouseId,
                                                                Boolean lowStock, Pageable pageable) {
        String productFilter = blankToNull(productId);
        String warehouseFilter = blankToNull(warehouseId);

        if (lowStock == null) {
            Page<InventoryBalance> page = balanceRepository.search(productFilter, warehouseFilter, pageable);
            List<StockDto.BalanceResponse> content = enrich(page.getContent());
            return PageResponse.of(content, page.getNumber(), page.getSize(), page.getTotalElements());
        }

        // Low-stock depends on the product reorder level owned by the catalog, so the
        // filter is applied after enrichment. Bounded for predictable memory use.
        List<InventoryBalance> all = balanceRepository
                .search(productFilter, warehouseFilter, Pageable.ofSize(2000)).getContent();
        List<StockDto.BalanceResponse> filtered = enrich(all).stream()
                .filter(balance -> lowStock == balance.lowStock())
                .sorted(Comparator.comparing(StockDto.BalanceResponse::productName,
                        Comparator.nullsLast(String.CASE_INSENSITIVE_ORDER)))
                .toList();
        int from = Math.min(pageable.getPageNumber() * pageable.getPageSize(), filtered.size());
        int to = Math.min(from + pageable.getPageSize(), filtered.size());
        return PageResponse.of(filtered.subList(from, to), pageable.getPageNumber(),
                pageable.getPageSize(), filtered.size());
    }

    @Transactional(readOnly = true)
    public PageResponse<StockDto.MovementResponse> searchMovements(String productId, String warehouseId,
                                                                   MovementType type, Instant from, Instant to,
                                                                   Pageable pageable) {
        Page<StockMovement> page = movementRepository.search(blankToNull(productId), blankToNull(warehouseId),
                type, from, to, pageable);
        Map<String, CatalogProduct> products = productLookup.safeMap(
                page.getContent().stream().map(StockMovement::getProductId).distinct().toList());
        List<StockDto.MovementResponse> content = page.getContent().stream()
                .map(movement -> {
                    CatalogProduct product = products.get(movement.getProductId());
                    return new StockDto.MovementResponse(movement.getId(), movement.getProductId(),
                            product == null ? null : product.sku(),
                            product == null ? null : product.name(),
                            movement.getWarehouseId(), movement.getMovementType().name(), movement.getQuantity(),
                            movement.getReferenceType(), movement.getReferenceId(), movement.getReason(),
                            movement.getPerformedBy(), movement.getPerformedByName(), movement.getCreatedAt());
                })
                .toList();
        return PageResponse.of(content, page.getNumber(), page.getSize(), page.getTotalElements());
    }

    List<StockDto.BalanceResponse> enrich(List<InventoryBalance> balances) {
        Map<String, CatalogProduct> products = productLookup.safeMap(
                balances.stream().map(InventoryBalance::getProductId).distinct().toList());
        return balances.stream().map(balance -> {
            CatalogProduct product = products.get(balance.getProductId());
            int available = balance.getAvailableQty();
            Integer reorderLevel = product == null ? null : product.reorderLevel();
            return new StockDto.BalanceResponse(
                    balance.getId(),
                    balance.getProductId(),
                    product == null ? null : product.sku(),
                    product == null ? null : product.name(),
                    balance.getWarehouse().getId(),
                    balance.getWarehouse().getCode(),
                    balance.getWarehouse().getName(),
                    balance.getOnHandQty(),
                    balance.getReservedQty(),
                    available,
                    reorderLevel,
                    reorderLevel != null && available <= reorderLevel,
                    product == null ? null : product.unitPrice(),
                    balance.getUpdatedAt());
        }).toList();
    }

    private void createBalance(String productId, Warehouse warehouse, int quantity, Instant now) {
        InventoryBalance balance = new InventoryBalance();
        balance.setProductId(productId);
        balance.setWarehouse(warehouse);
        balance.setOnHandQty(quantity);
        balance.setReservedQty(0);
        balance.setUpdatedAt(now);
        try {
            balanceRepository.saveAndFlush(balance);
        } catch (DataIntegrityViolationException ex) {
            // A concurrent request created the balance first; apply the increment instead.
            if (balanceRepository.increaseOnHand(productId, warehouse.getId(), quantity, now) == 0) {
                throw ex;
            }
        }
    }

    void recordMovement(String productId, String warehouseId, MovementType type, int quantity,
                        String referenceType, String referenceId, String reason, Actor actor, Instant now) {
        StockMovement movement = new StockMovement();
        movement.setProductId(productId);
        movement.setWarehouseId(warehouseId);
        movement.setMovementType(type);
        movement.setQuantity(quantity);
        movement.setReferenceType(referenceType);
        movement.setReferenceId(referenceId);
        movement.setReason(reason);
        movement.setPerformedBy(actor.userId());
        movement.setPerformedByName(actor.userName());
        movement.setCreatedAt(now);
        movementRepository.save(movement);
    }

    private void publishStockEvent(String type, String productId, String warehouseId, int quantity,
                                   String referenceType, String referenceId, String reason, Actor actor,
                                   StockDto.AvailabilityResponse availability) {
        events.publishEvent(new StockEvent(type, productId, warehouseId, quantity, referenceType, referenceId,
                reason, actor.userId(), availability.reorderLevel(), availability.availableQty()));
        if (availability.lowStock()) {
            events.publishEvent(new StockEvent("LowStockDetected", productId, warehouseId, quantity,
                    "LOW_STOCK", productId, "Available quantity is at or below the reorder level", actor.userId(),
                    availability.reorderLevel(), availability.availableQty()));
        }
        if (log.isDebugEnabled()) {
            log.debug("{} recorded for product {} in warehouse {}", type, productId, warehouseId);
        }
    }

    private String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value;
    }

}
