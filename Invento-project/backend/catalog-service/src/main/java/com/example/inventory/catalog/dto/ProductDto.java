package com.example.inventory.catalog.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;

public final class ProductDto {

    private ProductDto() {
    }

    public record Request(
            @NotBlank(message = "SKU is required.") @Size(max = 60) String sku,
            @NotBlank(message = "Product name is required.") @Size(max = 200) String name,
            @Size(max = 1000) String description,
            String categoryId,
            String supplierId,
            @NotNull(message = "Unit price is required.")
            @DecimalMin(value = "0.00", message = "Unit price cannot be negative.")
            @Digits(integer = 15, fraction = 4) BigDecimal unitPrice,
            @NotNull(message = "Reorder level is required.")
            @Min(value = 0, message = "Reorder level cannot be negative.") Integer reorderLevel,
            Boolean active
    ) {
    }

    public record Response(
            String id,
            String sku,
            String name,
            String description,
            String categoryId,
            String categoryName,
            String supplierId,
            String supplierName,
            BigDecimal unitPrice,
            int reorderLevel,
            boolean active,
            Instant createdAt,
            Instant updatedAt
    ) {
    }

    public record InternalResponse(
            String id,
            String sku,
            String name,
            BigDecimal unitPrice,
            int reorderLevel,
            boolean active
    ) {
    }
}
