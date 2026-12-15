package com.example.inventory.order.service;

import com.example.inventory.order.entity.SalesOrder;
import com.example.inventory.order.enums.OrderStatus;
import com.example.inventory.order.repository.SalesOrderRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

/**
 * Periodic safety net for order/stock consistency:
 * 1. PENDING_STOCK orders left without a reservation are rejected.
 * 2. CONFIRMED/PROCESSING orders whose reservation has expired or was released are cancelled.
 * The ReservationExpired Kafka event normally cancels an order immediately; this job is
 * the fallback when the event was missed.
 */
@Component
@ConditionalOnProperty(name = "app.orders.reconciliation-enabled", havingValue = "true", matchIfMissing = true)
public class OrderReconciliationJob {

    private static final Logger log = LoggerFactory.getLogger(OrderReconciliationJob.class);

    private final OrderService orderService;
    private final SalesOrderRepository orderRepository;
    private final Duration pendingGrace;

    public OrderReconciliationJob(OrderService orderService, SalesOrderRepository orderRepository,
                                  @Value("${app.orders.pending-stock-grace:PT2M}") Duration pendingGrace) {
        this.orderService = orderService;
        this.orderRepository = orderRepository;
        this.pendingGrace = pendingGrace;
    }

    @Scheduled(fixedDelayString = "${app.orders.reconciliation-interval:PT5M}",
            initialDelayString = "${app.orders.reconciliation-initial-delay:PT1M}")
    public void reconcile() {
        Instant cutoff = Instant.now().minus(pendingGrace);
        List<SalesOrder> pending = orderRepository.findByStatusIn(List.of(OrderStatus.PENDING_STOCK));
        for (SalesOrder order : pending) {
            try {
                orderService.rejectStuckPending(order.getId(), cutoff);
            } catch (RuntimeException ex) {
                log.error("Reconciliation failed for pending order {}: {}", order.getOrderNumber(), ex.getMessage());
            }
        }
        List<SalesOrder> active = orderRepository.findByStatusIn(
                List.of(OrderStatus.CONFIRMED, OrderStatus.PROCESSING));
        for (SalesOrder order : active) {
            if (order.getReservationId() == null) {
                continue;
            }
            try {
                orderService.cancelIfReservationInactive(order.getId());
            } catch (RuntimeException ex) {
                log.error("Reconciliation failed for order {}: {}", order.getOrderNumber(), ex.getMessage());
            }
        }
    }
}
