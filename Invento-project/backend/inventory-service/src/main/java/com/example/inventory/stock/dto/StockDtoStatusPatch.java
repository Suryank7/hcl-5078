package com.example.inventory.stock.dto;

import jakarta.validation.constraints.NotNull;

/**
 * Request body for status changes on warehouses.
 */
public record StockDtoStatusPatch(@NotNull Boolean active) {
}
