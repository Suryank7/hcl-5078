package com.example.inventory.order.event;

import com.example.inventory.order.outbox.OutboxEvent;
import com.example.inventory.order.outbox.OutboxEventRepository;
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
 * Writes order events to the transactional outbox inside the order transaction. The
 * outbox relay publishes them to Kafka after commit with at-least-once delivery and a
 * stable event id for consumer deduplication.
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
                                @Value("${app.events.topic:order-events}") String topic) {
        this.outboxRepository = outboxRepository;
        this.objectMapper = objectMapper;
        this.publishEnabled = publishEnabled;
        this.topic = topic;
    }

    @TransactionalEventListener(phase = TransactionPhase.BEFORE_COMMIT, fallbackExecution = true)
    public void onOrderEvent(OrderEvent event) {
        if (!publishEnabled) {
            log.debug("Event publishing disabled; skipped {}", event.eventType());
            return;
        }
        String eventId = UUID.randomUUID().toString();
        Map<String, Object> envelope = new LinkedHashMap<>();
        envelope.put("eventId", eventId);
        envelope.put("eventType", event.eventType());
        envelope.put("occurredAt", Instant.now().toString());
        envelope.put("source", "order-service");
        envelope.put("payload", event);
        try {
            OutboxEvent outbox = new OutboxEvent();
            outbox.setEventId(eventId);
            outbox.setTopic(topic);
            outbox.setEventType(event.eventType());
            outbox.setAggregateId(event.orderId());
            outbox.setPayload(objectMapper.writeValueAsString(envelope));
            outboxRepository.save(outbox);
            log.info("Queued {} event {} in the outbox", event.eventType(), eventId);
        } catch (JsonProcessingException | RuntimeException ex) {
            log.error("Failed to queue {} event: {}", event.eventType(), ex.getMessage());
        }
    }
}
