package com.hcl.analytics_service.event;

import com.hcl.analytics_service.document.AccessEvent;
import com.hcl.analytics_service.repository.AccessEventRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

import tools.jackson.databind.ObjectMapper;

@Component
public class AccessEventConsumer {

    private static final Logger LOGGER = LoggerFactory.getLogger(AccessEventConsumer.class);

    private final AccessEventRepository accessEventRepository;
    private final ObjectMapper objectMapper;

    public AccessEventConsumer(AccessEventRepository accessEventRepository,
                               ObjectMapper objectMapper) {
        this.accessEventRepository = accessEventRepository;
        this.objectMapper = objectMapper;
    }

    @KafkaListener(
            topics = "${analytics.kafka.access-event-topic}",
            groupId = "${spring.kafka.consumer.group-id}")
    public void consume(String payload) {
        AccessEvent event;

        try {
            event = objectMapper.readValue(payload, AccessEvent.class);
        } catch (Exception exception) {
            LOGGER.warn("Ignoring invalid access event payload", exception);
            return;
        }

        if (event.getEventId() == null || event.getEventId().isBlank()) {
            LOGGER.warn("Access event with missing eventId ignored");
            return;
        }

        if (event.getOccurredAt() == null) {
            LOGGER.warn("Access event {} with missing occurredAt ignored", event.getEventId());
            return;
        }

        if (event.getResponseStatus() == null) {
            LOGGER.warn("Access event {} with missing responseStatus ignored", event.getEventId());
            return;
        }

        if (event.getDurationMs() == null || event.getDurationMs() < 0) {
            LOGGER.warn("Access event {} with invalid durationMs ignored", event.getEventId());
            return;
        }

        if (event.getSchemaVersion() == null || event.getSchemaVersion().isBlank()) {
            LOGGER.warn("Access event {} with missing schemaVersion ignored", event.getEventId());
            return;
        }

        try {
            accessEventRepository.save(event);
            LOGGER.info("Stored access event eventId={} correlationId={}",
                    event.getEventId(), event.getCorrelationId());
        } catch (DuplicateKeyException exception) {
            LOGGER.debug("Access event {} already stored", event.getEventId());
        } catch (Exception exception) {
            LOGGER.warn("Failed to store access event {}", event.getEventId(), exception);
            throw exception;
        }
    }
}