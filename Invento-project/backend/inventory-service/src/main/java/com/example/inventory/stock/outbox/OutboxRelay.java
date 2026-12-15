package com.example.inventory.stock.outbox;

import io.micrometer.core.instrument.MeterRegistry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.concurrent.TimeUnit;

/**
 * Publishes outbox rows to Kafka. Runs on a short fixed delay, retries failed rows and
 * moves a row to the dead-letter topic after the configured number of attempts. The
 * event id is kept as the Kafka key, so consumers deduplicate retries.
 */
@Component
@ConditionalOnProperty(name = "app.outbox.enabled", havingValue = "true", matchIfMissing = true)
public class OutboxRelay {

    private static final Logger log = LoggerFactory.getLogger(OutboxRelay.class);

    private final OutboxEventRepository repository;
    private final KafkaTemplate<String, String> kafkaTemplate;
    private final String deadLetterTopic;
    private final int maxAttempts;

    public OutboxRelay(OutboxEventRepository repository, KafkaTemplate<String, String> kafkaTemplate,
                       @Value("${app.outbox.dead-letter-topic:inventory-events-dlq}") String deadLetterTopic,
                       @Value("${app.outbox.max-attempts:10}") int maxAttempts,
                       MeterRegistry meterRegistry) {
        this.repository = repository;
        this.kafkaTemplate = kafkaTemplate;
        this.deadLetterTopic = deadLetterTopic;
        this.maxAttempts = maxAttempts;
        meterRegistry.gauge("invento_outbox_pending", repository,
                repo -> repo.countByStatus(OutboxEvent.PENDING));
    }

    @Scheduled(fixedDelayString = "${app.outbox.relay-interval:PT5S}",
            initialDelayString = "${app.outbox.relay-initial-delay:PT10S}")
    @Transactional
    public void relay() {
        List<OutboxEvent> pending = repository.findTop50ByStatusOrderByCreatedAtAsc(OutboxEvent.PENDING);
        for (OutboxEvent event : pending) {
            try {
                kafkaTemplate.send(event.getTopic(), event.getEventId(), event.getPayload())
                        .get(5, TimeUnit.SECONDS);
                event.setStatus(OutboxEvent.PUBLISHED);
                event.setPublishedAt(Instant.now());
                event.setLastError(null);
                log.info("Published outbox event {} ({})", event.getEventId(), event.getEventType());
            } catch (Exception ex) {
                event.setAttempts(event.getAttempts() + 1);
                String message = ex.getMessage() == null ? ex.getClass().getSimpleName() : ex.getMessage();
                event.setLastError(message.length() > 480 ? message.substring(0, 480) : message);
                if (event.getAttempts() >= maxAttempts) {
                    moveToDeadLetter(event);
                } else {
                    log.warn("Outbox relay failed for {} (attempt {}): {}", event.getEventId(),
                            event.getAttempts(), event.getLastError());
                }
            }
            repository.save(event);
        }
    }

    private void moveToDeadLetter(OutboxEvent event) {
        try {
            kafkaTemplate.send(deadLetterTopic, event.getEventId(), event.getPayload());
        } catch (RuntimeException ex) {
            log.error("Could not send dead-letter event {}: {}", event.getEventId(), ex.getMessage());
            return;
        }
        event.setStatus(OutboxEvent.DEAD);
        log.error("Outbox event {} moved to {} after {} attempts", event.getEventId(), deadLetterTopic,
                event.getAttempts());
    }
}
