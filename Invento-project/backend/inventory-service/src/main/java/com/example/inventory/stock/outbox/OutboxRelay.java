package com.example.inventory.stock.outbox;

import io.micrometer.core.instrument.MeterRegistry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.util.List;
import java.util.concurrent.TimeUnit;

/**
 * Publishes outbox rows to Kafka. Runs on a short fixed delay, retries failed rows and
 * moves a row to the dead-letter topic after the configured number of attempts. The
 * event id is kept as the Kafka key, so consumers deduplicate retries.
 *
 * The Kafka send happens outside any database transaction. Each row is then updated in
 * its own short transaction, so a slow broker never holds database locks and one bad row
 * does not roll back the progress of the other rows.
 */
@Component
@ConditionalOnProperty(name = "app.outbox.enabled", havingValue = "true", matchIfMissing = true)
public class OutboxRelay {

    private static final Logger log = LoggerFactory.getLogger(OutboxRelay.class);

    private final OutboxEventRepository repository;
    private final KafkaTemplate<String, String> kafkaTemplate;
    private final String deadLetterTopic;
    private final int maxAttempts;
    private final TransactionTemplate transactionTemplate;

    public OutboxRelay(OutboxEventRepository repository, KafkaTemplate<String, String> kafkaTemplate,
                       PlatformTransactionManager transactionManager,
                       @Value("${app.outbox.dead-letter-topic:inventory-events-dlq}") String deadLetterTopic,
                       @Value("${app.outbox.max-attempts:10}") int maxAttempts,
                       MeterRegistry meterRegistry) {
        this.repository = repository;
        this.kafkaTemplate = kafkaTemplate;
        this.deadLetterTopic = deadLetterTopic;
        this.maxAttempts = maxAttempts;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
        meterRegistry.gauge("invento_outbox_pending", repository,
                repo -> repo.countByStatus(OutboxEvent.PENDING));
    }

    @Scheduled(fixedDelayString = "${app.outbox.relay-interval:PT5S}",
            initialDelayString = "${app.outbox.relay-initial-delay:PT10S}")
    public void relay() {
        List<OutboxEvent> pending = repository.findTop50ByStatusOrderByCreatedAtAsc(OutboxEvent.PENDING);
        for (OutboxEvent event : pending) {
            try {
                sendAndWait(event.getTopic(), event.getEventId(), event.getPayload());
                event.setStatus(OutboxEvent.PUBLISHED);
                event.setPublishedAt(Instant.now());
                event.setLastError(null);
                saveInOwnTransaction(event);
                log.info("Published outbox event {} ({})", event.getEventId(), event.getEventType());
            } catch (Exception ex) {
                handleFailure(event, ex);
            }
        }
    }

    private void handleFailure(OutboxEvent event, Exception ex) {
        event.setAttempts(event.getAttempts() + 1);
        String message = ex.getMessage() == null ? ex.getClass().getSimpleName() : ex.getMessage();
        event.setLastError(message.length() > 480 ? message.substring(0, 480) : message);
        if (event.getAttempts() >= maxAttempts) {
            try {
                sendAndWait(deadLetterTopic, event.getEventId(), event.getPayload());
                event.setStatus(OutboxEvent.DEAD);
                log.error("Outbox event {} moved to {} after {} attempts: {}", event.getEventId(),
                        deadLetterTopic, event.getAttempts(), event.getLastError());
            } catch (Exception dlqError) {
                log.error("Could not move outbox event {} to {}: {}", event.getEventId(), deadLetterTopic,
                        dlqError.getMessage());
            }
        } else {
            log.warn("Outbox relay failed for {} (attempt {}): {}", event.getEventId(),
                    event.getAttempts(), event.getLastError());
        }
        saveInOwnTransaction(event);
    }

    private void sendAndWait(String topic, String key, String payload) throws Exception {
        try {
            kafkaTemplate.send(topic, key, payload).get(5, TimeUnit.SECONDS);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw ex;
        }
    }

    private void saveInOwnTransaction(OutboxEvent event) {
        try {
            transactionTemplate.executeWithoutResult(status -> repository.save(event));
        } catch (RuntimeException saveError) {
            // The row stays PENDING with its old state; the next run publishes again.
            log.error("Could not update outbox event {}: {}", event.getEventId(), saveError.getMessage());
        }
    }
}
