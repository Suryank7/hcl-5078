package com.example.inventory.notification.messaging;

import com.example.inventory.notification.service.NotificationService;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

/**
 * Consumes order and inventory domain events and turns them into in-app notifications.
 * The consumer is idempotent: the event id is the notification source_event_id and is
 * unique, so redelivery cannot create duplicates. Failures are logged and the record is
 * skipped rather than retried forever; dead-letter handling is documented as a follow-up.
 */
@Component
@ConditionalOnProperty(name = "app.events.consume", havingValue = "true", matchIfMissing = true)
public class DomainEventConsumer {

    private static final Logger log = LoggerFactory.getLogger(DomainEventConsumer.class);

    private final NotificationService notificationService;
    private final ObjectMapper objectMapper;

    public DomainEventConsumer(NotificationService notificationService, ObjectMapper objectMapper) {
        this.notificationService = notificationService;
        this.objectMapper = objectMapper;
    }

    @KafkaListener(topics = "${app.events.order-topic:order-events}", groupId = "${spring.kafka.consumer.group-id}")
    public void onOrderEvent(String message) {
        handle(message, "order");
    }

    @KafkaListener(topics = "${app.events.inventory-topic:inventory-events}", groupId = "${spring.kafka.consumer.group-id}")
    public void onInventoryEvent(String message) {
        handle(message, "inventory");
    }

    private void handle(String rawMessage, String source) {
        try {
            JsonNode envelope = objectMapper.readTree(rawMessage);
            String eventId = envelope.path("eventId").asString();
            String eventType = envelope.path("eventType").asString();
            JsonNode payload = envelope.path("payload");

            if (eventId.isBlank() || eventType.isBlank()) {
                log.warn("Ignoring malformed {} event: missing eventId or eventType", source);
                return;
            }

            String recipient = payload.path("createdBy").asString(payload.path("performedBy").asString("SYSTEM"));
            String referenceId = payload.path("orderId").asString(payload.path("reservationId").asString(null));
            List<String> details = new ArrayList<>();

            switch (eventType) {
                case "OrderConfirmed" -> details.add("Order " + payload.path("orderNumber").asString()
                        + " was confirmed and stock was reserved.");
                case "OrderCancelled" -> details.add("Order " + payload.path("orderNumber").asString()
                        + " was cancelled and its reservation released.");
                case "OrderFulfilled" -> details.add("Order " + payload.path("orderNumber").asString()
                        + " was shipped.");
                case "OrderDelivered" -> details.add("Order " + payload.path("orderNumber").asString()
                        + " was delivered.");
                case "StockReceived" -> details.add("Stock received: " + payload.path("quantity").asInt()
                        + " units (warehouse " + payload.path("warehouseId").asString() + ").");
                case "StockAdjusted" -> details.add("Stock adjusted by " + payload.path("quantity").asInt()
                        + " units. Reason: " + payload.path("reason").asText("not supplied"));
                case "LowStockDetected" -> details.add("Low stock: available "
                        + payload.path("availableQty").asInt() + " is at or below the reorder level "
                        + payload.path("reorderLevel").asInt() + ".");
                case "ReservationExpired" -> details.add("Reservation " + payload.path("reservationId").asText()
                        + " expired and the stock was released.");
                default -> log.debug("No notification template for event {}", eventType);
            }

            if (details.isEmpty()) {
                return;
            }
            String subject = humanise(eventType);
            boolean created = notificationService.createFromEvent(eventId, recipient, eventType, subject,
                    details.get(0), referenceId);
            if (!created) {
                log.info("Duplicate event {} ignored", eventId);
            }
        } catch (Exception ex) {
            log.error("Failed to process {} event: {}", source, ex.getMessage(), ex);
        }
    }

    private String humanise(String eventType) {
        StringBuilder builder = new StringBuilder();
        for (char c : eventType.toCharArray()) {
            if (Character.isUpperCase(c) && builder.length() > 0) {
                builder.append(' ');
            }
            builder.append(c);
        }
        return builder.toString();
    }

    @SuppressWarnings("unused")
    private BigDecimal zero() {
        return BigDecimal.ZERO;
    }
}
