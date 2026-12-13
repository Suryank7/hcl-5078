package com.example.inventory.order.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public final class OrderDto {

    private OrderDto() {
    }

    public record ItemRequest(
            @NotBlank(message = "Product is required.") String productId,
            @NotNull(message = "Quantity is required.")
            @Min(value = 1, message = "Quantity must be at least 1.")
            @Max(value = 100_000) Integer quantity
    ) {
    }

    public record CreateOrderRequest(
            @NotBlank(message = "Warehouse is required.") String warehouseId,
            @Size(max = 500) String notes,
            @NotEmpty(message = "An order must contain at least one item.")
            List<@Valid ItemRequest> items
    ) {
    }

    public record ItemResponse(
            String productId,
            String sku,
            String productName,
            int quantity,
            BigDecimal unitPrice,
            BigDecimal lineTotal
    ) {
    }

    public record OrderResponse(
            String orderId,
            String orderNumber,
            String status,
            String createdBy,
            String createdByName,
            String warehouseId,
            String currency,
            BigDecimal subtotal,
            BigDecimal taxAmount,
            BigDecimal shippingAmount,
            BigDecimal totalAmount,
            String reservationId,
            String notes,
            Instant createdAt,
            Instant updatedAt,
            List<ItemResponse> items
    ) {
    }

    public record HistoryResponse(
            String id,
            String fromStatus,
            String toStatus,
            String actorId,
            String actorName,
            String reason,
            Instant changedAt
    ) {
    }

    public record CancelRequest(@Size(max = 500) String reason) {
    }
}
