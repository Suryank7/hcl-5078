package com.example.inventory.stock.event;

import java.util.List;

public record ReservationEvent(
        String eventType,
        String reservationId,
        String orderId,
        String warehouseId,
        List<String> productIds
) {
}
