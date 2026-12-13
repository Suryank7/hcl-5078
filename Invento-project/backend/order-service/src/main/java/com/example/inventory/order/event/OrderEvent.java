package com.example.inventory.order.event;

import java.math.BigDecimal;

public record OrderEvent(
        String eventType,
        String orderId,
        String orderNumber,
        String status,
        String warehouseId,
        String createdBy,
        String createdByName,
        BigDecimal totalAmount,
        String currency,
        String reservationId,
        String note
) {
}
