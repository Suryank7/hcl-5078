package com.example.inventory.order.controller;

import com.example.inventory.commons.api.BusinessException;
import com.example.inventory.commons.api.PageResponse;
import com.example.inventory.commons.security.CurrentUser;
import com.example.inventory.order.dto.OrderDto;
import com.example.inventory.order.enums.OrderStatus;
import com.example.inventory.order.service.Actor;
import com.example.inventory.order.service.OrderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/v1/orders")
@Tag(name = "Orders")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @PostMapping
    @PreAuthorize("hasAuthority('ORDER_CREATE')")
    @Operation(summary = "Create an order and reserve stock for every line")
    public ResponseEntity<OrderDto.OrderResponse> create(
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @Valid @RequestBody OrderDto.CreateOrderRequest request) {
        OrderService.CreateOutcome outcome = orderService.create(idempotencyKey, request, actor());
        if (outcome.rejected()) {
            // The order is already stored as REJECTED and committed; return the documented conflict.
            throw BusinessException.conflict(outcome.rejectionCode(), outcome.rejectionMessage(),
                    outcome.shortageDetails());
        }
        return ResponseEntity.status(outcome.created() ? HttpStatus.CREATED : HttpStatus.OK).body(outcome.order());
    }

    @GetMapping
    @PreAuthorize("hasAuthority('ORDER_READ')")
    @Operation(summary = "Search orders by status, creator, number and date range")
    public PageResponse<OrderDto.OrderResponse> search(@RequestParam(required = false) OrderStatus status,
                                                       @RequestParam(required = false) String createdBy,
                                                       @RequestParam(required = false) String orderNumber,
                                                       @RequestParam(required = false) Instant from,
                                                       @RequestParam(required = false) Instant to,
                                                       @RequestParam(defaultValue = "0") int page,
                                                       @RequestParam(defaultValue = "20") int size) {
        return orderService.search(status, createdBy, orderNumber, from, to,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                        Sort.by(Sort.Direction.DESC, "createdAt")));
    }

    @GetMapping("/summary")
    @PreAuthorize("hasAuthority('ORDER_READ')")
    @Operation(summary = "Order counts by status for the dashboard")
    public java.util.Map<String, Long> summary() {
        return orderService.statusCounts();
    }

    @GetMapping("/{orderId}")
    @PreAuthorize("hasAuthority('ORDER_READ')")
    public OrderDto.OrderResponse get(@PathVariable String orderId) {
        return orderService.get(orderId);
    }

    @GetMapping("/{orderId}/history")
    @PreAuthorize("hasAuthority('ORDER_READ')")
    @Operation(summary = "Order status history with actor and timestamp")
    public List<OrderDto.HistoryResponse> history(@PathVariable String orderId) {
        return orderService.history(orderId);
    }

    @PostMapping("/{orderId}/process")
    @PreAuthorize("hasAuthority('ORDER_FULFIL')")
    @Operation(summary = "Move a confirmed order into PROCESSING")
    public OrderDto.OrderResponse process(@PathVariable String orderId) {
        return orderService.process(orderId, actor());
    }

    @PostMapping("/{orderId}/cancel")
    @PreAuthorize("hasAuthority('ORDER_CANCEL')")
    @Operation(summary = "Cancel an order and release its active reservation")
    public OrderDto.OrderResponse cancel(@PathVariable String orderId,
                                         @RequestBody(required = false) OrderDto.CancelRequest request) {
        return orderService.cancel(orderId, request == null ? null : request.reason(), actor());
    }

    @PostMapping("/{orderId}/fulfil")
    @PreAuthorize("hasAuthority('ORDER_FULFIL')")
    @Operation(summary = "Issue stock and mark the order SHIPPED")
    public OrderDto.OrderResponse fulfil(@PathVariable String orderId) {
        return orderService.fulfil(orderId, actor());
    }

    @PostMapping("/{orderId}/deliver")
    @PreAuthorize("hasAuthority('ORDER_FULFIL')")
    @Operation(summary = "Record delivery confirmation")
    public OrderDto.OrderResponse deliver(@PathVariable String orderId) {
        return orderService.deliver(orderId, actor());
    }

    private Actor actor() {
        return new Actor(CurrentUser.userId(), CurrentUser.username());
    }
}
