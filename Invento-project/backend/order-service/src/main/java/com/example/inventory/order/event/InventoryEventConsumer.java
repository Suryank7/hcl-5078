package com.example.inventory.order.event;

import com.example.inventory.order.service.OrderService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

/**
 * Listens to inventory events. When a reservation expires, the owning order is cancelled
 * automatically (business rule agreed for abandoned orders). Duplicate deliveries are
 * harmless because the cancel method is idempotent.
 */
@Component
@ConditionalOnProperty(name = "app.events.consume", havingValue = "true", matchIfMissing = true)
public class InventoryEventConsumer {

    private static final Logger log = LoggerFactory.getLogger(InventoryEventConsumer.class);

    private final OrderService orderService;
    private final ObjectMapper objectMapper;

    public InventoryEventConsumer(OrderService orderService, ObjectMapper objectMapper) {
        this.orderService = orderService;
        this.objectMapper = objectMapper;
    }

    @KafkaListener(topics = "${app.events.inventory-topic:inventory-events}",
            groupId = "${app.events.consumer-group:order-service}")
    public void onInventoryEvent(String message) {
        try {
            JsonNode envelope = objectMapper.readTree(message);
            String eventType = envelope.path("eventType").asText();
            if (!"ReservationExpired".equals(eventType)) {
                return;
            }
            JsonNode payload = envelope.path("payload");
            String orderNumber = payload.path("orderId").asText();
            String reservationId = payload.path("reservationId").asText();
            if (orderNumber.isBlank()) {
                log.warn("ReservationExpired event without an order reference ignored");
                return;
            }
            orderService.cancelForExpiredReservation(orderNumber, reservationId.isBlank() ? null : reservationId);
        } catch (Exception ex) {
            log.error("Failed to process inventory event: {}", ex.getMessage(), ex);
        }
    }
}
