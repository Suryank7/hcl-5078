package com.hcl.smart_gateway_service.event;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

@Component
public class AccessEventPublisher {

    private static final Logger LOGGER = LoggerFactory.getLogger(AccessEventPublisher.class);

    private final KafkaTemplate<String, String> kafkaTemplate;
    private final ObjectMapper objectMapper;
    private final String topic;

    public AccessEventPublisher(KafkaTemplate<String, String> kafkaTemplate,
                                ObjectMapper objectMapper,
                                @Value("${gateway.kafka.access-event-topic}") String topic) {
        this.kafkaTemplate = kafkaTemplate;
        this.objectMapper = objectMapper;
        this.topic = topic;
    }

    @Async
    public void publish(AccessEvent event) {
        String key = (event.getOrganizationId() == null ? "unknown" : event.getOrganizationId())
                + ":" + (event.getRouteId() == null ? "unknown" : event.getRouteId());

        try {
            kafkaTemplate.send(topic, key, objectMapper.writeValueAsString(event))
                    .whenComplete((result, exception) -> {
                        if (exception != null) {
                            LOGGER.warn("Could not publish gateway access event {}",
                                    event.getEventId(), exception);
                        }
                    });
        } catch (Exception exception) {
            LOGGER.warn("Could not create gateway access event {}", event.getEventId(), exception);
        }
    }
}
