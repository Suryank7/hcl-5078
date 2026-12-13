package com.example.inventory.order.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;

import java.time.Instant;
import java.util.List;

@FeignClient(name = "inventory-service", configuration = InternalFeignConfig.class)
public interface InventoryClient {

    @PostMapping("/api/v1/internal/reservations")
    ReservationView reserve(@RequestHeader("Idempotency-Key") String idempotencyKey,
                            @RequestHeader("X-Actor-Id") String actorId,
                            @RequestHeader("X-Actor-Name") String actorName,
                            @RequestBody ReservationRequest request);

    @PostMapping("/api/v1/internal/reservations/{reservationId}/release")
    ReservationView release(@PathVariable("reservationId") String reservationId);

    @PostMapping("/api/v1/internal/reservations/{reservationId}/fulfil")
    ReservationView fulfil(@PathVariable("reservationId") String reservationId,
                           @RequestHeader("X-Actor-Id") String actorId,
                           @RequestHeader("X-Actor-Name") String actorName);

    @GetMapping("/api/v1/internal/reservations/{reservationId}")
    ReservationView get(@PathVariable("reservationId") String reservationId);

    record ReservationLineRequest(String productId, int quantity) {
    }

    record ReservationRequest(String orderId, String warehouseId, List<ReservationLineRequest> lines) {
    }

    record ReservationLineView(String productId, int quantity) {
    }

    record ReservationView(String reservationId, String orderId, String status, String warehouseId,
                           Instant reservedAt, Instant expiresAt, Instant releasedAt, Instant fulfilledAt,
                           List<ReservationLineView> lines) {
    }
}
