package com.example.inventory.stock.outbox;

import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.support.SendResult;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionStatus;

import java.time.Instant;
import java.util.List;
import java.util.concurrent.CompletableFuture;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OutboxRelayTest {

    @Mock
    private OutboxEventRepository repository;
    @Mock
    private KafkaTemplate<String, String> kafkaTemplate;
    @Mock
    private PlatformTransactionManager transactionManager;

    private OutboxRelay relay;

    @BeforeEach
    void setUp() {
        when(transactionManager.getTransaction(any())).thenReturn(mock(TransactionStatus.class));
        relay = new OutboxRelay(repository, kafkaTemplate, transactionManager,
                "inventory-events-dlq", 2, new SimpleMeterRegistry());
    }

    private OutboxEvent pending(String id) {
        OutboxEvent event = new OutboxEvent();
        event.setEventId(id);
        event.setTopic("inventory-events");
        event.setEventType("StockReceived");
        event.setPayload("{}");
        event.setCreatedAt(Instant.now());
        return event;
    }

    private CompletableFuture<SendResult<String, String>> ok() {
        return CompletableFuture.completedFuture(null);
    }

    @Test
    void marksPendingEventPublishedAfterSuccessfulSend() {
        OutboxEvent event = pending("evt-1");
        when(repository.findTop50ByStatusOrderByCreatedAtAsc(OutboxEvent.PENDING)).thenReturn(List.of(event));
        when(kafkaTemplate.send(eq("inventory-events"), eq("evt-1"), anyString())).thenReturn(ok());

        relay.relay();

        assertThat(event.getStatus()).isEqualTo(OutboxEvent.PUBLISHED);
        assertThat(event.getPublishedAt()).isNotNull();
        assertThat(event.getAttempts()).isZero();
        verify(repository).save(event);
    }

    @Test
    void incrementsAttemptsAndKeepsPendingWhenBrokerFails() {
        OutboxEvent event = pending("evt-2");
        when(repository.findTop50ByStatusOrderByCreatedAtAsc(OutboxEvent.PENDING)).thenReturn(List.of(event));
        when(kafkaTemplate.send(eq("inventory-events"), eq("evt-2"), anyString()))
                .thenReturn(CompletableFuture.failedFuture(new RuntimeException("broker down")));

        relay.relay();

        assertThat(event.getStatus()).isEqualTo(OutboxEvent.PENDING);
        assertThat(event.getAttempts()).isEqualTo(1);
        assertThat(event.getLastError()).contains("broker down");
        verify(repository).save(event);
    }

    @Test
    void movesEventToDeadLetterAfterMaxAttempts() {
        OutboxEvent event = pending("evt-3");
        when(repository.findTop50ByStatusOrderByCreatedAtAsc(OutboxEvent.PENDING)).thenReturn(List.of(event));
        when(kafkaTemplate.send(eq("inventory-events"), eq("evt-3"), anyString()))
                .thenReturn(CompletableFuture.failedFuture(new RuntimeException("broker down")));
        when(kafkaTemplate.send(eq("inventory-events-dlq"), eq("evt-3"), anyString())).thenReturn(ok());

        relay.relay();
        relay.relay();

        assertThat(event.getStatus()).isEqualTo(OutboxEvent.DEAD);
        assertThat(event.getAttempts()).isEqualTo(2);
        verify(repository, times(2)).save(event);
    }

    @Test
    void oneFailedSaveDoesNotStopOtherEvents() {
        OutboxEvent first = pending("evt-4");
        OutboxEvent second = pending("evt-5");
        when(repository.findTop50ByStatusOrderByCreatedAtAsc(OutboxEvent.PENDING))
                .thenReturn(List.of(first, second));
        when(kafkaTemplate.send(eq("inventory-events"), anyString(), anyString())).thenReturn(ok());
        when(repository.save(first)).thenThrow(new RuntimeException("db down"));

        relay.relay();

        assertThat(first.getStatus()).isEqualTo(OutboxEvent.PUBLISHED);
        assertThat(second.getStatus()).isEqualTo(OutboxEvent.PUBLISHED);
        verify(repository).save(second);
    }
}
