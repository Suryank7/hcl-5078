package com.example.inventory.stock.controller;

import com.example.inventory.commons.api.PageResponse;
import com.example.inventory.commons.security.CurrentUser;
import com.example.inventory.stock.dto.StockDto;
import com.example.inventory.stock.enums.MovementType;
import com.example.inventory.stock.service.Actor;
import com.example.inventory.stock.service.StockService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;

@RestController
@RequestMapping("/api/v1/inventory")
@Tag(name = "Inventory")
public class InventoryController {

    private final StockService stockService;

    public InventoryController(StockService stockService) {
        this.stockService = stockService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('INVENTORY_READ')")
    @Operation(summary = "Search stock balances by product, warehouse and low-stock state")
    public PageResponse<StockDto.BalanceResponse> search(@RequestParam(required = false) String productId,
                                                         @RequestParam(required = false) String warehouseId,
                                                         @RequestParam(required = false) Boolean lowStock,
                                                         @RequestParam(defaultValue = "0") int page,
                                                         @RequestParam(defaultValue = "20") int size) {
        return stockService.searchBalances(productId, warehouseId, lowStock,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), Sort.by("productId")));
    }

    @GetMapping("/{productId}/availability")
    @PreAuthorize("hasAuthority('INVENTORY_READ')")
    @Operation(summary = "Get on-hand, reserved and available quantities for a product in a warehouse")
    public StockDto.AvailabilityResponse availability(@PathVariable String productId,
                                                      @RequestParam String warehouseId) {
        return stockService.availability(productId, warehouseId);
    }

    @PostMapping("/receipts")
    @PreAuthorize("hasAuthority('INVENTORY_ADJUST')")
    @Operation(summary = "Receive stock and append a RECEIVE movement")
    public StockDto.AvailabilityResponse receive(@Valid @RequestBody StockDto.ReceiptRequest request) {
        return stockService.receive(request, currentActor());
    }

    @PostMapping("/adjustments")
    @PreAuthorize("hasAuthority('INVENTORY_ADJUST')")
    @Operation(summary = "Adjust stock with a mandatory reason and audit actor")
    public StockDto.AvailabilityResponse adjust(@Valid @RequestBody StockDto.AdjustmentRequest request) {
        return stockService.adjust(request, currentActor());
    }

    @GetMapping("/movements")
    @PreAuthorize("hasAuthority('INVENTORY_READ')")
    @Operation(summary = "List stock movement history (append-only ledger)")
    public PageResponse<StockDto.MovementResponse> movements(@RequestParam(required = false) String productId,
                                                             @RequestParam(required = false) String warehouseId,
                                                             @RequestParam(required = false) MovementType type,
                                                             @RequestParam(required = false) Instant from,
                                                             @RequestParam(required = false) Instant to,
                                                             @RequestParam(defaultValue = "0") int page,
                                                             @RequestParam(defaultValue = "20") int size) {
        return stockService.searchMovements(productId, warehouseId, type, from, to,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                        Sort.by(Sort.Direction.DESC, "createdAt")));
    }

    private Actor currentActor() {
        return new Actor(CurrentUser.userId(), CurrentUser.username());
    }
}
