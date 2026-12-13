package com.example.inventory.stock.event;

public record StockEvent(
        String eventType,
        String productId,
        String warehouseId,
        int quantity,
        String referenceType,
        String referenceId,
        String reason,
        String performedBy,
        Integer reorderLevel,
        Integer availableQty
) {
}
