package com.example.inventory.stock.event;

import com.example.inventory.stock.outbox.OutboxEvent;
import com.example.inventory.stock.outbox.OutboxEventRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Writes domain events to the transactional outbox in the same transaction as the stock
 * change. The outbox relay publishes them to Kafka after commit, so an unavailable broker
 * delays an event instead of losing it. Delivery is at-least-once; every event carries a
 * stable event id so consumers can deduplicate.
 */
@Component
public class DomainEventForwarder {

    private static final Logger log = LoggerFactory.getLogger(DomainEventForwarder.class);

    private final OutboxEventRepository outboxRepository;
    private final ObjectMapper objectMapper;
    private final boolean publishEnabled;
    private final String topic;

    public DomainEventForwarder(OutboxEventRepository outboxRepository, ObjectMapper objectMapper,
                                @Value("${app.events.publish:true}") boolean publishEnabled,
                                @Value("${app.events.topic:inventory-events}") String topic) {
        this.outboxRepository = outboxRepository;
        this.objectMapper = objectMapper;
        this.publishEnabled = publishEnabled;
        this.topic = topic;
    }

    @TransactionalEventListener(phase = TransactionPhase.BEFORE_COMMIT, fallbackExecution = true)
    public void onStockEvent(StockEvent event) {
        emit(event.eventType(), event.productId(), event);
    }

    @TransactionalEventListener(phase = TransactionPhase.BEFORE_COMMIT, fallbackExecution = true)
    public void onReservationEvent(ReservationEvent event) {
        emit(event.eventType(), event.reservationId(), event);
    }

    private void emit(String eventType, String aggregateId, Object payload) {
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
            OutboxEvent outbox = new OutboxEvent();
            outbox.setEventId(eventId);
            outbox.setTopic(topic);
            outbox.setEventType(eventType);
            outbox.setAggregateId(aggregateId);
            outbox.setPayload(objectMapper.writeValueAsString(envelope));
            outboxRepository.save(outbox);
            log.info("Queued {} event {} in the outbox", eventType, eventId);
        } catch (JsonProcessingException | RuntimeException ex) {
            log.error("Failed to queue {} event: {}", eventType, ex.getMessage());
        }
    }
}
