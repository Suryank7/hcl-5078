package com.example.inventory.stock.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class StockDto {

    private StockDto() {
    }

    public record WarehouseRequest(
            @NotBlank(message = "Warehouse code is required.") @Size(max = 40) String code,
            @NotBlank(message = "Warehouse name is required.") @Size(max = 160) String name,
            @Size(max = 400) String address,
            Boolean active
    ) {
    }

    public record WarehouseResponse(
            String id, String code, String name, String address, boolean active,
            Instant createdAt, Instant updatedAt
    ) {
    }

    public record BalanceResponse(
            String id,
            String productId,
            String sku,
            String productName,
            String warehouseId,
            String warehouseCode,
            String warehouseName,
            int onHandQty,
            int reservedQty,
            int availableQty,
            Integer reorderLevel,
            boolean lowStock,
            java.math.BigDecimal unitPrice,
            Instant updatedAt
    ) {
    }

    public record AvailabilityResponse(
            String productId,
            String warehouseId,
            int onHandQty,
            int reservedQty,
            int availableQty,
            Integer reorderLevel,
            boolean lowStock
    ) {
    }

    public record ReceiptRequest(
            @NotBlank(message = "Warehouse is required.") String warehouseId,
            @NotBlank(message = "Product is required.") String productId,
            @NotNull @Min(value = 1, message = "Received quantity must be at least 1.")
            @Max(value = 1_000_000) Integer quantity,
            @Size(max = 80) String reference,
            @Size(max = 500) String notes
    ) {
    }

    public record AdjustmentRequest(
            @NotBlank(message = "Warehouse is required.") String warehouseId,
            @NotBlank(message = "Product is required.") String productId,
            @NotNull(message = "Quantity change is required.") Integer quantityDelta,
            @NotBlank(message = "An adjustment reason is required.") @Size(max = 500) String reason
    ) {
    }

    public record MovementResponse(
            String id,
            String productId,
            String sku,
            String productName,
            String warehouseId,
            String movementType,
            int quantity,
            String referenceType,
            String referenceId,
            String reason,
            String performedBy,
            String performedByName,
            Instant createdAt
    ) {
    }

    public record ReserveLineRequest(
            @NotBlank(message = "Product is required.") String productId,
            @NotNull @Min(value = 1, message = "Quantity must be at least 1.") Integer quantity
    ) {
    }

    public record ReserveRequest(
            @NotBlank(message = "Order id is required.") String orderId,
            @NotBlank(message = "Warehouse is required.") String warehouseId,
            @NotEmpty(message = "At least one reservation line is required.") List<ReserveLineRequest> lines
    ) {
    }

    public record ReservationLineResponse(String productId, int quantity) {
    }

    public record ReservationResponse(
            String reservationId,
            String orderId,
            String status,
            String warehouseId,
            Instant reservedAt,
            Instant expiresAt,
            Instant releasedAt,
            Instant fulfilledAt,
            List<ReservationLineResponse> lines
    ) {
    }

    public record ShortageDetail(String productId, int requested, int available) {
    }
}
