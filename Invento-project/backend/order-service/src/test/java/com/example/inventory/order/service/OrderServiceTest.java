package com.example.inventory.order.service;

import com.example.inventory.commons.api.BusinessException;
import com.example.inventory.order.client.CatalogClient;
import com.example.inventory.order.client.InventoryClient;
import com.example.inventory.order.dto.OrderDto;
import com.example.inventory.order.entity.IdempotencyRecord;
import com.example.inventory.order.entity.SalesOrder;
import com.example.inventory.order.enums.OrderStatus;
import com.example.inventory.order.repository.IdempotencyRecordRepository;
import com.example.inventory.order.repository.OrderStatusHistoryRepository;
import com.example.inventory.order.repository.SalesOrderRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class OrderServiceTest {

    @Mock
    private SalesOrderRepository orderRepository;
    @Mock
    private OrderStatusHistoryRepository historyRepository;
    @Mock
    private IdempotencyRecordRepository idempotencyRepository;
    @Mock
    private CatalogClient catalogClient;
    @Mock
    private InventoryClient inventoryClient;
    @Mock
    private ApplicationEventPublisher events;

    private OrderService orderService;
    private final Actor actor = new Actor("user-1", "Order Manager");

    @BeforeEach
    void setUp() {
        orderService = new OrderService(orderRepository, historyRepository, idempotencyRepository,
                catalogClient, inventoryClient, events, "INR");
        when(orderRepository.saveAndFlush(any(SalesOrder.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(orderRepository.save(any(SalesOrder.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(idempotencyRepository.findByScopeAndIdempotencyKey(anyString(), anyString())).thenReturn(Optional.empty());
        when(catalogClient.byIds(any())).thenReturn(List.of(new CatalogClient.CatalogProduct(
                "product-1", "KB-1001", "Wireless Keyboard", new BigDecimal("1500.00"), 10, true)));
    }

    private OrderDto.CreateOrderRequest request() {
        return new OrderDto.CreateOrderRequest("wh-1", "Deliver to desk",
                List.of(new OrderDto.ItemRequest("product-1", 3)));
    }

    @Test
    void confirmsOrderOnlyAfterReservationSucceeds() {
        when(inventoryClient.reserve(anyString(), anyString(), anyString(), any()))
                .thenReturn(new InventoryClient.ReservationView("res-1", "ORD-1", "ACTIVE", "wh-1",
                        Instant.now(), Instant.now().plusSeconds(3600), null, null, List.of()));

        OrderService.CreateOutcome outcome = orderService.create("key-1", request(), actor);

        assertThat(outcome.rejected()).isFalse();
        assertThat(outcome.order().status()).isEqualTo(OrderStatus.CONFIRMED.name());
        assertThat(outcome.order().reservationId()).isEqualTo("res-1");
        assertThat(outcome.order().subtotal()).isEqualByComparingTo("4500.00");
        verify(events).publishEvent(any(com.example.inventory.order.event.OrderEvent.class));
        verify(idempotencyRepository).saveAndFlush(any(IdempotencyRecord.class));
    }

    @Test
    void storesOrderAsRejectedWhenStockIsInsufficient() {
        when(inventoryClient.reserve(anyString(), anyString(), anyString(), any()))
                .thenThrow(new BusinessException(HttpStatus.CONFLICT, "INSUFFICIENT_STOCK",
                        "One or more items do not have sufficient available quantity.",
                        List.of(Map.of("productId", "product-1", "requested", 3, "available", 1))));

        OrderService.CreateOutcome outcome = orderService.create("key-2", request(), actor);

        assertThat(outcome.rejected()).isTrue();
        assertThat(outcome.order().status()).isEqualTo(OrderStatus.REJECTED.name());
        assertThat(outcome.order().reservationId()).isNull();
        assertThat(outcome.shortageDetails()).isNotNull();
    }

    @Test
    void doesNotConfirmWhenInventoryServiceIsUnavailable() {
        when(inventoryClient.reserve(anyString(), anyString(), anyString(), any()))
                .thenThrow(BusinessException.dependencyUnavailable("inventory down"));

        assertThatThrownBy(() -> orderService.create("key-3", request(), actor))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus())
                        .isEqualTo(HttpStatus.SERVICE_UNAVAILABLE));
        verify(events, never()).publishEvent(any(com.example.inventory.order.event.OrderEvent.class));
    }

    @Test
    void rejectsMissingIdempotencyKey() {
        assertThatThrownBy(() -> orderService.create(" ", request(), actor))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getCode()).isEqualTo("IDEMPOTENCY_KEY_REQUIRED"));
    }

    @Test
    void replayedCreateRequestReturnsTheOriginalOrder() {
        SalesOrder original = new SalesOrder();
        original.setId("order-1");
        original.setOrderNumber("ORD-2026-AAAA");
        original.setWarehouseId("wh-1");
        original.setStatus(OrderStatus.CONFIRMED);
        original.setCreatedAt(Instant.now());
        original.setUpdatedAt(Instant.now());

        IdempotencyRecord record = new IdempotencyRecord();
        record.setIdempotencyKey("key-4");
        record.setResponseReference("order-1");
        when(idempotencyRepository.findByScopeAndIdempotencyKey("CREATE_ORDER", "key-4"))
                .thenReturn(Optional.of(record));
        when(orderRepository.findById("order-1")).thenReturn(Optional.of(original));

        OrderService.CreateOutcome outcome = orderService.create("key-4", request(), actor);

        assertThat(outcome.created()).isFalse();
        assertThat(outcome.order().orderId()).isEqualTo("order-1");
        verify(orderRepository, never()).saveAndFlush(any(SalesOrder.class));
        verify(inventoryClient, never()).reserve(anyString(), anyString(), anyString(), any());
    }

    @Test
    void cancelReleasesReservationAndMarksOrderCancelled() {
        SalesOrder order = new SalesOrder();
        order.setId("order-2");
        order.setOrderNumber("ORD-2026-BBBB");
        order.setStatus(OrderStatus.CONFIRMED);
        order.setReservationId("res-2");
        when(orderRepository.findById("order-2")).thenReturn(Optional.of(order));
        when(inventoryClient.release("res-2")).thenReturn(new InventoryClient.ReservationView(
                "res-2", "ORD-2026-BBBB", "RELEASED", "wh-1", Instant.now(), null, Instant.now(), null,
                List.of()));

        OrderDto.OrderResponse response = orderService.cancel("order-2", "Customer changed plans", actor);

        assertThat(response.status()).isEqualTo(OrderStatus.CANCELLED.name());
        verify(inventoryClient).release("res-2");
    }

    @Test
    void cannotCancelAfterStockWasIssued() {
        SalesOrder order = new SalesOrder();
        order.setId("order-3");
        order.setStatus(OrderStatus.SHIPPED);
        order.setReservationId("res-3");
        when(orderRepository.findById("order-3")).thenReturn(Optional.of(order));

        assertThatThrownBy(() -> orderService.cancel("order-3", null, actor))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getCode()).isEqualTo("INVALID_ORDER_STATE"));
        verify(inventoryClient, never()).release(anyString());
    }

    @Test
    void fulfilmentIssuesStockAndMarksOrderShipped() {
        SalesOrder order = new SalesOrder();
        order.setId("order-4");
        order.setOrderNumber("ORD-2026-CCCC");
        order.setStatus(OrderStatus.PROCESSING);
        order.setReservationId("res-4");
        when(orderRepository.findById("order-4")).thenReturn(Optional.of(order));
        when(inventoryClient.fulfil(eq("res-4"), anyString(), anyString())).thenReturn(
                new InventoryClient.ReservationView("res-4", "ORD-2026-CCCC", "FULFILLED", "wh-1",
                        Instant.now(), null, null, Instant.now(), List.of()));

        OrderDto.OrderResponse response = orderService.fulfil("order-4", actor);

        assertThat(response.status()).isEqualTo(OrderStatus.SHIPPED.name());
        ArgumentCaptor<com.example.inventory.order.event.OrderEvent> captor =
                ArgumentCaptor.forClass(com.example.inventory.order.event.OrderEvent.class);
        verify(events).publishEvent(captor.capture());
        assertThat(captor.getValue().eventType()).isEqualTo("OrderFulfilled");
    }

    @Test
    void deliveryRequiresShippedState() {
        SalesOrder order = new SalesOrder();
        order.setId("order-5");
        order.setStatus(OrderStatus.CONFIRMED);
        when(orderRepository.findById("order-5")).thenReturn(Optional.of(order));

        assertThatThrownBy(() -> orderService.deliver("order-5", actor))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getCode()).isEqualTo("INVALID_ORDER_STATE"));
    }

    @Test
    void releasesReservationWhenOrderWriteFailsAfterReservation() {
        when(inventoryClient.reserve(anyString(), anyString(), anyString(), any()))
                .thenReturn(new InventoryClient.ReservationView("res-1", "ORD-1", "ACTIVE", "wh-1",
                        Instant.now(), Instant.now().plusSeconds(3600), null, null, List.of()));
        when(inventoryClient.release("res-1")).thenReturn(new InventoryClient.ReservationView(
                "res-1", "ORD-1", "RELEASED", "wh-1", Instant.now(), null, Instant.now(), null, List.of()));
        java.util.concurrent.atomic.AtomicInteger calls = new java.util.concurrent.atomic.AtomicInteger();
        when(orderRepository.saveAndFlush(any(SalesOrder.class))).thenAnswer(invocation -> {
            if (calls.incrementAndGet() == 2) {
                throw new RuntimeException("order write failed");
            }
            return invocation.getArgument(0);
        });

        assertThatThrownBy(() -> orderService.create("key-6", request(), actor))
                .isInstanceOf(RuntimeException.class);

        verify(inventoryClient).release("res-1");
        verify(events, never()).publishEvent(any(com.example.inventory.order.event.OrderEvent.class));
    }

    @Test
    void releasesReservationWhenIdempotencyWriteFailsAfterReservation() {
        when(inventoryClient.reserve(anyString(), anyString(), anyString(), any()))
                .thenReturn(new InventoryClient.ReservationView("res-9", "ORD-1", "ACTIVE", "wh-1",
                        Instant.now(), Instant.now().plusSeconds(3600), null, null, List.of()));
        when(inventoryClient.release("res-9")).thenReturn(new InventoryClient.ReservationView(
                "res-9", "ORD-1", "RELEASED", "wh-1", Instant.now(), null, Instant.now(), null, List.of()));
        when(idempotencyRepository.saveAndFlush(any(IdempotencyRecord.class)))
                .thenThrow(new RuntimeException("duplicate key"));

        assertThatThrownBy(() -> orderService.create("key-7", request(), actor))
                .isInstanceOf(RuntimeException.class);

        verify(inventoryClient).release("res-9");
    }

    @Test
    void autoCancelsOrderWhenReservationExpires() {
        SalesOrder order = new SalesOrder();
        order.setId("order-6");
        order.setOrderNumber("ORD-2026-DDDD");
        order.setStatus(OrderStatus.CONFIRMED);
        order.setReservationId("res-6");
        when(orderRepository.findByOrderNumber("ORD-2026-DDDD")).thenReturn(Optional.of(order));

        assertThat(orderService.cancelForExpiredReservation("ORD-2026-DDDD", "res-6")).isTrue();
        assertThat(order.getStatus()).isEqualTo(OrderStatus.CANCELLED);
        verify(events).publishEvent(any(com.example.inventory.order.event.OrderEvent.class));
        assertThat(orderService.cancelForExpiredReservation("ORD-2026-DDDD", "res-6")).isFalse();
    }

    @Test
    void rejectsStuckPendingOrderWithoutReservation() {
        SalesOrder order = new SalesOrder();
        order.setId("order-7");
        order.setOrderNumber("ORD-2026-EEEE");
        order.setStatus(OrderStatus.PENDING_STOCK);
        order.setUpdatedAt(Instant.now().minusSeconds(600));
        when(orderRepository.findById("order-7")).thenReturn(Optional.of(order));

        assertThat(orderService.rejectStuckPending("order-7", Instant.now().minusSeconds(120))).isTrue();
        assertThat(order.getStatus()).isEqualTo(OrderStatus.REJECTED);
        assertThat(orderService.rejectStuckPending("order-7", Instant.now().minusSeconds(120))).isFalse();
    }

    @Test
    void rejectsInactiveProduct() {
        when(catalogClient.byIds(any())).thenReturn(List.of(new CatalogClient.CatalogProduct(
                "product-1", "KB-1001", "Wireless Keyboard", new BigDecimal("1500.00"), 10, false)));

        assertThatThrownBy(() -> orderService.create("key-5", request(), actor))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getCode()).isEqualTo("PRODUCT_INACTIVE"));
    }
}
