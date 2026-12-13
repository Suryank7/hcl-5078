package com.example.inventory.stock.event;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Publishes domain events only after the surrounding database transaction commits, so a
 * consumer never sees an event for a rolled-back change. Delivery is at-least-once; every
 * event carries a stable event id so consumers can deduplicate.
 *
 * A transactional outbox is NOT part of this baseline. If the broker is unavailable the
 * event is logged and lost; see docs/architecture.md for the documented trade-off.
 */
@Component
public class DomainEventForwarder {

    private static final Logger log = LoggerFactory.getLogger(DomainEventForwarder.class);

    private final KafkaTemplate<String, String> kafkaTemplate;
    private final ObjectMapper objectMapper;
    private final boolean publishEnabled;
    private final String topic;

    public DomainEventForwarder(KafkaTemplate<String, String> kafkaTemplate, ObjectMapper objectMapper,
                                @Value("${app.events.publish:true}") boolean publishEnabled,
                                @Value("${app.events.topic:inventory-events}") String topic) {
        this.kafkaTemplate = kafkaTemplate;
        this.objectMapper = objectMapper;
        this.publishEnabled = publishEnabled;
        this.topic = topic;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onStockEvent(StockEvent event) {
        emit(event.eventType(), event);
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onReservationEvent(ReservationEvent event) {
        emit(event.eventType(), event);
    }

    private void emit(String eventType, Object payload) {
        if (!publishEnabled) {
            log.debug("Event publishing disabled; skipped {}", eventType);
            return;
        }
        String eventId = UUID.randomUUID().toString();
        Map<String, Object> envelope = new LinkedHashMap<>();
        envelope.put("eventId", eventId);
        envelope.put("eventType", eventType);
        envelope.put("occurredAt", Instant.now().toString());
        envelope.put("source", "inventory-service");
        envelope.put("payload", payload);
        try {
            kafkaTemplate.send(topic, eventId, objectMapper.writeValueAsString(envelope));
            log.info("Published {} event {}", eventType, eventId);
        } catch (JsonProcessingException | RuntimeException ex) {
            log.error("Failed to publish {} event: {}", eventType, ex.getMessage());
        }
    }
}
