package com.example.inventory.order.event;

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
 * Order events are published only after the transaction commits. Delivery is
 * at-least-once with a stable event id for consumer deduplication.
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
                                @Value("${app.events.topic:order-events}") String topic) {
        this.kafkaTemplate = kafkaTemplate;
        this.objectMapper = objectMapper;
        this.publishEnabled = publishEnabled;
        this.topic = topic;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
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
            kafkaTemplate.send(topic, eventId, objectMapper.writeValueAsString(envelope));
            log.info("Published {} event {}", event.eventType(), eventId);
        } catch (JsonProcessingException | RuntimeException ex) {
            log.error("Failed to publish {} event: {}", event.eventType(), ex.getMessage());
        }
    }
}
