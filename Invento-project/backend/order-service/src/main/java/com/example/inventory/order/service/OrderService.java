package com.example.inventory.order.service;

import com.example.inventory.commons.api.BusinessException;
import com.example.inventory.commons.api.PageResponse;
import com.example.inventory.order.client.CatalogClient;
import com.example.inventory.order.client.InventoryClient;
import com.example.inventory.order.domain.OrderStateMachine;
import com.example.inventory.order.dto.OrderDto;
import com.example.inventory.order.entity.IdempotencyRecord;
import com.example.inventory.order.entity.OrderItem;
import com.example.inventory.order.entity.OrderStatusHistory;
import com.example.inventory.order.entity.SalesOrder;
import com.example.inventory.order.enums.OrderStatus;
import com.example.inventory.order.event.OrderEvent;
import com.example.inventory.order.repository.IdempotencyRecordRepository;
import com.example.inventory.order.repository.OrderStatusHistoryRepository;
import com.example.inventory.order.repository.SalesOrderRepository;
import feign.FeignException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.Year;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Service
public class OrderService {

    private static final Logger log = LoggerFactory.getLogger(OrderService.class);
    private static final String CREATE_SCOPE = "CREATE_ORDER";

    private final SalesOrderRepository orderRepository;
    private final OrderStatusHistoryRepository historyRepository;
    private final IdempotencyRecordRepository idempotencyRepository;
    private final CatalogClient catalogClient;
    private final InventoryClient inventoryClient;
    private final ApplicationEventPublisher events;
    private final String currency;

    public OrderService(SalesOrderRepository orderRepository,
                        OrderStatusHistoryRepository historyRepository,
                        IdempotencyRecordRepository idempotencyRepository,
                        CatalogClient catalogClient,
                        InventoryClient inventoryClient,
                        ApplicationEventPublisher events,
                        @Value("${app.orders.currency:INR}") String currency) {
        this.orderRepository = orderRepository;
        this.historyRepository = historyRepository;
        this.idempotencyRepository = idempotencyRepository;
        this.catalogClient = catalogClient;
        this.inventoryClient = inventoryClient;
        this.events = events;
        this.currency = currency;
    }

    public record CreateOutcome(OrderDto.OrderResponse order, boolean created, boolean rejected,
                                Object shortageDetails, String rejectionCode, String rejectionMessage) {
    }

    /**
     * Creates the order, then reserves stock. The order becomes CONFIRMED only when the
     * reservation succeeds for every line. If stock is short the order is stored as
     * REJECTED and the controller returns 409. If the Inventory Service is unreachable the
     * transaction rolls back, so no half-confirmed order exists.
     */
    @Transactional
    public CreateOutcome create(String idempotencyKey, OrderDto.CreateOrderRequest request, Actor actor) {
        if (idempotencyKey == null || idempotencyKey.isBlank()) {
            throw BusinessException.badRequest("IDEMPOTENCY_KEY_REQUIRED",
                    "An Idempotency-Key header is required to create an order.");
        }
        String key = idempotencyKey.trim();
        String requestHash = hash(request);

        Optional<IdempotencyRecord> existing = idempotencyRepository.findByScopeAndIdempotencyKey(CREATE_SCOPE, key);
        if (existing.isPresent()) {
            IdempotencyRecord record = existing.get();
            SalesOrder order = orderRepository.findById(record.getResponseReference())
                    .orElseThrow(() -> BusinessException.conflict("IDEMPOTENCY_INCONSISTENT",
                            "The original order for this idempotency key is missing."));
            boolean rejected = order.getStatus() == OrderStatus.REJECTED;
            return new CreateOutcome(toResponse(order), false, rejected, null,
                    rejected ? "INSUFFICIENT_STOCK" : null,
                    rejected ? "The original request was rejected because stock was insufficient." : null);
        }

        validateItems(request.items());
        Map<String, CatalogClient.CatalogProduct> products = loadProducts(request.items());

        SalesOrder order = new SalesOrder();
        order.setOrderNumber(nextOrderNumber());
        order.setCreatedBy(actor.userId());
        order.setCreatedByName(actor.userName());
        order.setWarehouseId(request.warehouseId());
        order.setNotes(request.notes());
        order.setCurrency(currency);
        order.setStatus(OrderStatus.PENDING_STOCK);
        order.setCreatedAt(Instant.now());
        order.setUpdatedAt(Instant.now());

        BigDecimal subtotal = BigDecimal.ZERO;
        for (OrderDto.ItemRequest item : request.items()) {
            CatalogClient.CatalogProduct product = products.get(item.productId());
            BigDecimal lineTotal = product.unitPrice()
                    .multiply(BigDecimal.valueOf(item.quantity()))
                    .setScale(2, RoundingMode.HALF_UP);
            OrderItem orderItem = new OrderItem();
            orderItem.setProductId(product.id());
            orderItem.setSkuSnapshot(product.sku());
            orderItem.setProductNameSnapshot(product.name());
            orderItem.setQuantity(item.quantity());
            orderItem.setUnitPrice(product.unitPrice());
            orderItem.setLineTotal(lineTotal);
            order.addItem(orderItem);
            subtotal = subtotal.add(lineTotal);
        }
        order.setSubtotal(subtotal.setScale(2, RoundingMode.HALF_UP));
        order.setTaxAmount(BigDecimal.ZERO.setScale(2));
        order.setShippingAmount(BigDecimal.ZERO.setScale(2));
        order.setTotalAmount(order.getSubtotal().add(order.getTaxAmount()).add(order.getShippingAmount()));
        SalesOrder saved = orderRepository.saveAndFlush(order);
        recordHistory(saved, null, OrderStatus.PENDING_STOCK, actor, "Order created; stock reservation pending");

        InventoryClient.ReservationView reservation;
        try {
            reservation = inventoryClient.reserve(saved.getOrderNumber(), actor.userId(), actor.userName(),
                    toReservationRequest(saved, request));
        } catch (BusinessException ex) {
            if (isStockRejection(ex.getCode())) {
                transition(saved, OrderStatus.REJECTED, actor, ex.getMessage());
                orderRepository.save(saved);
                saveIdempotency(key, requestHash, saved.getId());
                log.warn("Order {} rejected: {}", saved.getOrderNumber(), ex.getMessage());
                return new CreateOutcome(toResponse(saved), true, true, ex.getDetails(), ex.getCode(),
                        ex.getMessage());
            }
            throw ex;
        } catch (FeignException ex) {
            throw BusinessException.dependencyUnavailable(
                    "The inventory service did not respond; the order was not created. Retry with the same key.");
        }

        // From here on the stock is reserved. If the order write fails, or the commit
        // itself fails after this method returns, release the reservation to avoid
        // orphaned reserved stock. The release is idempotent and runs at most once.
        java.util.concurrent.atomic.AtomicBoolean compensated = new java.util.concurrent.atomic.AtomicBoolean(false);
        Runnable compensateOnce = () -> {
            if (compensated.compareAndSet(false, true)) {
                compensateReservation(reservation.reservationId(), saved.getOrderNumber());
            }
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCompletion(int status) {
                    if (status != TransactionSynchronization.STATUS_COMMITTED) {
                        compensateOnce.run();
                    }
                }
            });
        }
        try {
            saved.setReservationId(reservation.reservationId());
            transition(saved, OrderStatus.CONFIRMED, actor,
                    "Stock reserved for all lines (reservation " + reservation.reservationId() + ")");
            orderRepository.saveAndFlush(saved);
            saveIdempotency(key, requestHash, saved.getId());
            publish("OrderConfirmed", saved, actor, "Stock reserved and order confirmed");
        } catch (RuntimeException ex) {
            compensateOnce.run();
            throw ex;
        }
        log.info("Order {} confirmed with reservation {}", saved.getOrderNumber(), reservation.reservationId());
        return new CreateOutcome(toResponse(saved), true, false, null, null, null);
    }

    /** Releases a reservation whose order write failed, so stock is not held forever. */
    private void compensateReservation(String reservationId, String orderNumber) {
        try {
            InventoryClient.ReservationView released = inventoryClient.release(reservationId);
            log.warn("Order write failed for {}; released reservation {} (status {})",
                    orderNumber, reservationId, released.status());
        } catch (RuntimeException releaseError) {
            log.error("Could not release reservation {} after failed order write for {}: {}",
                    reservationId, orderNumber, releaseError.getMessage());
        }
    }

    /**
     * Reconciliation: a PENDING_STOCK order without a reservation is an incomplete create
     * (the process stopped before reservation). Reject it so it is not stuck forever.
     */
    @Transactional
    public boolean rejectStuckPending(String orderId, Instant olderThan) {
        SalesOrder order = orderRepository.findById(orderId).orElse(null);
        if (order == null || order.getStatus() != OrderStatus.PENDING_STOCK
                || order.getReservationId() != null || order.getUpdatedAt().isAfter(olderThan)) {
            return false;
        }
        Actor system = new Actor("SYSTEM", "System");
        transition(order, OrderStatus.REJECTED, system,
                "Order creation did not complete; no stock reservation exists");
        orderRepository.save(order);
        publish("OrderRejected", order, system, "Order creation did not complete");
        log.warn("Reconciliation rejected stuck order {}", order.getOrderNumber());
        return true;
    }

    /**
     * Reconciliation: cancel an active order whose reservation is no longer ACTIVE
     * (for example EXPIRED after the expiry job released the stock).
     */
    @Transactional
    public boolean cancelIfReservationInactive(String orderId) {
        SalesOrder order = orderRepository.findById(orderId).orElse(null);
        if (order == null || order.getReservationId() == null) {
            return false;
        }
        if (order.getStatus() != OrderStatus.CONFIRMED && order.getStatus() != OrderStatus.PROCESSING) {
            return false;
        }
        InventoryClient.ReservationView reservation;
        try {
            reservation = inventoryClient.get(order.getReservationId());
        } catch (RuntimeException ex) {
            log.warn("Reconciliation could not read reservation {} for {}: {}",
                    order.getReservationId(), order.getOrderNumber(), ex.getMessage());
            return false;
        }
        if (!"EXPIRED".equals(reservation.status()) && !"RELEASED".equals(reservation.status())) {
            return false;
        }
        Actor system = new Actor("SYSTEM", "System");
        transition(order, OrderStatus.CANCELLED, system,
                "Reservation is " + reservation.status() + "; order cancelled by reconciliation");
        orderRepository.save(order);
        publish("OrderCancelled", order, system, "Reservation expired and stock released");
        log.warn("Reconciliation cancelled order {} (reservation {})", order.getOrderNumber(), reservation.status());
        return true;
    }

    /**
     * Auto-cancel when the inventory service publishes ReservationExpired. Idempotent:
     * a missing order, a finished order or a different reservation makes it a no-op.
     */
    @Transactional
    public boolean cancelForExpiredReservation(String orderNumber, String reservationId) {
        SalesOrder order = orderRepository.findByOrderNumber(orderNumber).orElse(null);
        if (order == null) {
            return false;
        }
        if (order.getReservationId() != null && reservationId != null
                && !order.getReservationId().equals(reservationId)) {
            return false;
        }
        Actor system = new Actor("SYSTEM", "System");
        if (order.getStatus() == OrderStatus.PENDING_STOCK) {
            transition(order, OrderStatus.REJECTED, system,
                    "Reservation expired before the order was confirmed");
        } else if (order.getStatus() == OrderStatus.CONFIRMED || order.getStatus() == OrderStatus.PROCESSING) {
            transition(order, OrderStatus.CANCELLED, system,
                    "Reservation expired; order cancelled automatically");
        } else {
            return false;
        }
        orderRepository.save(order);
        publish("OrderCancelled", order, system, "Reservation expired and stock released");
        log.warn("Order {} auto-cancelled after reservation {} expired", orderNumber, reservationId);
        return true;
    }

    @Transactional
    public OrderDto.OrderResponse process(String orderId, Actor actor) {
        SalesOrder order = find(orderId);
        if (order.getStatus() == OrderStatus.PROCESSING) {
            return toResponse(order);
        }
        OrderStateMachine.assertTransition(order.getStatus(), OrderStatus.PROCESSING);
        assertReservationActive(order);
        transition(order, OrderStatus.PROCESSING, actor, "Order moved to processing");
        orderRepository.save(order);
        return toResponse(order);
    }

    @Transactional
    public OrderDto.OrderResponse cancel(String orderId, String reason, Actor actor) {
        SalesOrder order = find(orderId);
        if (order.getStatus() == OrderStatus.CANCELLED) {
            return toResponse(order);
        }
        OrderStateMachine.assertTransition(order.getStatus(), OrderStatus.CANCELLED);
        if (order.getReservationId() != null) {
            try {
                InventoryClient.ReservationView released = inventoryClient.release(order.getReservationId());
                if (!"RELEASED".equals(released.status()) && !"EXPIRED".equals(released.status())) {
                    throw BusinessException.conflict("INVALID_ORDER_STATE",
                            "The reservation for this order cannot be released (status " + released.status() + ").");
                }
            } catch (BusinessException ex) {
                if (ex.getStatus() == HttpStatus.CONFLICT) {
                    throw BusinessException.conflict("INVALID_ORDER_STATE",
                            "Stock has already been issued for this order, so it cannot be cancelled.");
                }
                throw ex;
            } catch (FeignException ex) {
                throw BusinessException.dependencyUnavailable(
                        "The inventory service did not respond; the order was not cancelled.");
            }
        }
        transition(order, OrderStatus.CANCELLED, actor,
                reason == null || reason.isBlank() ? "Order cancelled by user" : reason);
        orderRepository.save(order);
        publish("OrderCancelled", order, actor, reason);
        return toResponse(order);
    }

    @Transactional
    public OrderDto.OrderResponse fulfil(String orderId, Actor actor) {
        SalesOrder order = find(orderId);
        if (order.getStatus() == OrderStatus.SHIPPED || order.getStatus() == OrderStatus.DELIVERED) {
            return toResponse(order);
        }
        OrderStateMachine.assertTransition(order.getStatus(), OrderStatus.SHIPPED);
        if (order.getReservationId() == null) {
            throw BusinessException.conflict("INVALID_ORDER_STATE",
                    "This order has no active reservation to fulfil.");
        }
        try {
            inventoryClient.fulfil(order.getReservationId(), actor.userId(), actor.userName());
        } catch (BusinessException ex) {
            throw BusinessException.conflict("INVALID_ORDER_STATE",
                    "Stock could not be issued: " + ex.getMessage());
        } catch (FeignException ex) {
            throw BusinessException.dependencyUnavailable(
                    "The inventory service did not respond; the order was not shipped.");
        }
        transition(order, OrderStatus.SHIPPED, actor, "Stock issued and order shipped");
        orderRepository.save(order);
        publish("OrderFulfilled", order, actor, "Stock issued and order shipped");
        return toResponse(order);
    }

    @Transactional
    public OrderDto.OrderResponse deliver(String orderId, Actor actor) {
        SalesOrder order = find(orderId);
        if (order.getStatus() == OrderStatus.DELIVERED) {
            return toResponse(order);
        }
        OrderStateMachine.assertTransition(order.getStatus(), OrderStatus.DELIVERED);
        transition(order, OrderStatus.DELIVERED, actor, "Delivery confirmed");
        orderRepository.save(order);
        publish("OrderDelivered", order, actor, "Delivery confirmed");
        return toResponse(order);
    }

    @Transactional(readOnly = true)
    public OrderDto.OrderResponse get(String orderId) {
        return toResponse(find(orderId));
    }

    @Transactional(readOnly = true)
    public List<OrderDto.HistoryResponse> history(String orderId) {
        find(orderId);
        return historyRepository.findByOrderIdOrderByChangedAtAsc(orderId).stream()
                .map(entry -> new OrderDto.HistoryResponse(entry.getId(), entry.getFromStatus(),
                        entry.getToStatus(), entry.getActorId(), entry.getActorName(), entry.getReason(),
                        entry.getChangedAt()))
                .toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Long> statusCounts() {
        Map<String, Long> counts = new LinkedHashMap<>();
        long total = 0;
        for (OrderStatus status : OrderStatus.values()) {
            long count = orderRepository.countByStatus(status);
            counts.put(status.name(), count);
            total += count;
        }
        counts.put("TOTAL", total);
        return counts;
    }

    @Transactional(readOnly = true)
    public PageResponse<OrderDto.OrderResponse> search(OrderStatus status, String createdBy, String orderNumber,
                                                       Instant from, Instant to, Pageable pageable) {
        Page<SalesOrder> page = orderRepository.search(status, blankToNull(createdBy),
                blankToNull(orderNumber), from, to, pageable);
        List<OrderDto.OrderResponse> content = page.getContent().stream().map(this::toResponse).toList();
        return PageResponse.of(content, page.getNumber(), page.getSize(), page.getTotalElements());
    }

    private Map<String, CatalogClient.CatalogProduct> loadProducts(List<OrderDto.ItemRequest> items) {
        List<String> ids = items.stream().map(OrderDto.ItemRequest::productId).distinct().toList();
        List<CatalogClient.CatalogProduct> products;
        try {
            products = catalogClient.byIds(ids);
        } catch (FeignException ex) {
            throw BusinessException.dependencyUnavailable(
                    "The product catalogue is temporarily unavailable; the order was not created.");
        }
        Map<String, CatalogClient.CatalogProduct> map = new LinkedHashMap<>();
        products.forEach(product -> map.put(product.id(), product));
        for (String id : ids) {
            CatalogClient.CatalogProduct product = map.get(id);
            if (product == null) {
                throw BusinessException.badRequest("INVALID_PRODUCT", "Product does not exist: " + id);
            }
            if (!product.active()) {
                throw BusinessException.badRequest("PRODUCT_INACTIVE",
                        "Product is not active and cannot be ordered: " + product.sku());
            }
        }
        return map;
    }

    private void validateItems(List<OrderDto.ItemRequest> items) {
        Set<String> seen = new HashSet<>();
        for (OrderDto.ItemRequest item : items) {
            if (item.quantity() == null || item.quantity() <= 0) {
                throw BusinessException.badRequest("INVALID_QUANTITY", "Item quantities must be positive.");
            }
            if (!seen.add(item.productId())) {
                throw BusinessException.badRequest("DUPLICATE_LINE",
                        "The same product appears more than once: " + item.productId());
            }
        }
    }

    private void assertReservationActive(SalesOrder order) {
        if (order.getReservationId() == null) {
            return;
        }
        InventoryClient.ReservationView reservation;
        try {
            reservation = inventoryClient.get(order.getReservationId());
        } catch (BusinessException | FeignException ex) {
            throw BusinessException.dependencyUnavailable(
                    "The inventory service did not respond; the order state was not changed.");
        }
        if (!"ACTIVE".equals(reservation.status())) {
            throw BusinessException.conflict("RESERVATION_NOT_ACTIVE",
                    "The stock reservation is " + reservation.status() + " and cannot be processed.",
                    Map.of("reservationId", reservation.reservationId(), "reservationStatus", reservation.status()));
        }
    }

    private InventoryClient.ReservationRequest toReservationRequest(SalesOrder order,
                                                                    OrderDto.CreateOrderRequest request) {
        List<InventoryClient.ReservationLineRequest> lines = order.getItems().stream()
                .map(item -> new InventoryClient.ReservationLineRequest(item.getProductId(), item.getQuantity()))
                .toList();
        return new InventoryClient.ReservationRequest(order.getOrderNumber(), request.warehouseId(), lines);
    }

    private void transition(SalesOrder order, OrderStatus to, Actor actor, String reason) {
        OrderStatus from = order.getStatus();
        OrderStateMachine.assertTransition(from, to);
        order.setStatus(to);
        order.setUpdatedAt(Instant.now());
        recordHistory(order, from, to, actor, reason);
    }

    private void recordHistory(SalesOrder order, OrderStatus from, OrderStatus to, Actor actor, String reason) {
        OrderStatusHistory history = new OrderStatusHistory();
        history.setOrderId(order.getId());
        history.setFromStatus(from == null ? null : from.name());
        history.setToStatus(to.name());
        history.setActorId(actor.userId());
        history.setActorName(actor.userName());
        history.setReason(reason);
        history.setChangedAt(Instant.now());
        historyRepository.save(history);
    }

    private void saveIdempotency(String key, String requestHash, String orderId) {
        IdempotencyRecord record = new IdempotencyRecord();
        record.setScope(CREATE_SCOPE);
        record.setIdempotencyKey(key);
        record.setRequestHash(requestHash);
        record.setResponseReference(orderId);
        record.setCreatedAt(Instant.now());
        idempotencyRepository.saveAndFlush(record);
    }

    private SalesOrder find(String orderId) {
        return orderRepository.findById(orderId)
                .orElseThrow(() -> BusinessException.notFound("RESOURCE_NOT_FOUND", "Order not found."));
    }

    private boolean isStockRejection(String code) {
        if (code == null) {
            return false;
        }
        return switch (code) {
            case "INSUFFICIENT_STOCK", "INVALID_PRODUCT", "PRODUCT_INACTIVE", "WAREHOUSE_INACTIVE",
                 "INVALID_QUANTITY", "DUPLICATE_LINE" -> true;
            default -> false;
        };
    }

    private String nextOrderNumber() {
        String year = String.valueOf(Year.now(ZoneOffset.UTC).getValue());
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase();
        return "ORD-" + year + "-" + suffix;
    }

    private String hash(OrderDto.CreateOrderRequest request) {
        StringBuilder builder = new StringBuilder(request.warehouseId());
        request.items().forEach(item -> builder.append('|').append(item.productId())
                .append(':').append(item.quantity()));
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] bytes = digest.digest(builder.toString().getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder();
            for (byte b : bytes) {
                hex.append(String.format("%02x", b));
            }
            return hex.toString();
        } catch (Exception ex) {
            return Integer.toHexString(builder.toString().hashCode());
        }
    }

    private void publish(String type, SalesOrder order, Actor actor, String note) {
        events.publishEvent(new OrderEvent(type, order.getId(), order.getOrderNumber(), order.getStatus().name(),
                order.getWarehouseId(), order.getCreatedBy(), order.getCreatedByName(), order.getTotalAmount(),
                order.getCurrency(), order.getReservationId(), note));
    }

    private OrderDto.OrderResponse toResponse(SalesOrder order) {
        List<OrderDto.ItemResponse> items = new ArrayList<>();
        order.getItems().forEach(item -> items.add(new OrderDto.ItemResponse(item.getProductId(),
                item.getSkuSnapshot(), item.getProductNameSnapshot(), item.getQuantity(), item.getUnitPrice(),
                item.getLineTotal())));
        return new OrderDto.OrderResponse(order.getId(), order.getOrderNumber(), order.getStatus().name(),
                order.getCreatedBy(), order.getCreatedByName(), order.getWarehouseId(), order.getCurrency(),
                order.getSubtotal(), order.getTaxAmount(), order.getShippingAmount(), order.getTotalAmount(),
                order.getReservationId(), order.getNotes(), order.getCreatedAt(), order.getUpdatedAt(), items);
    }

    private String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value;
    }
}
