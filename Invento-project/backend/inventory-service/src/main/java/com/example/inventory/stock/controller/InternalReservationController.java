package com.example.inventory.stock.controller;

import com.example.inventory.stock.dto.StockDto;
import com.example.inventory.stock.service.Actor;
import com.example.inventory.stock.service.ReservationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Internal contract used by the Order Service. Not routed by the public gateway and
 * protected by the shared service key.
 */
@RestController
@RequestMapping("/api/v1/internal/reservations")
@Tag(name = "Internal reservations")
public class InternalReservationController {

    private final ReservationService reservationService;

    public InternalReservationController(ReservationService reservationService) {
        this.reservationService = reservationService;
    }

    @PostMapping
    @Operation(summary = "Reserve all requested lines atomically for an order")
    public ResponseEntity<StockDto.ReservationResponse> reserve(
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @Valid @RequestBody StockDto.ReserveRequest request) {
        ReservationService.ReserveOutcome outcome = reservationService.reserve(idempotencyKey, request);
        return ResponseEntity.status(outcome.created() ? HttpStatus.CREATED : HttpStatus.OK)
                .body(outcome.reservation());
    }

    @PostMapping("/{reservationId}/release")
    @Operation(summary = "Release an active reservation (idempotent)")
    public StockDto.ReservationResponse release(@PathVariable String reservationId) {
        return reservationService.release(reservationId);
    }

    @PostMapping("/{reservationId}/fulfil")
    @Operation(summary = "Issue stock for a reservation (idempotent)")
    public StockDto.ReservationResponse fulfil(@PathVariable String reservationId,
                                               @RequestHeader(value = "X-Actor-Id", required = false) String actorId,
                                               @RequestHeader(value = "X-Actor-Name", required = false) String actorName) {
        Actor actor = actorId == null || actorId.isBlank()
                ? Actor.system()
                : new Actor(actorId, actorName == null || actorName.isBlank() ? actorId : actorName);
        return reservationService.fulfil(reservationId, actor);
    }

    @GetMapping("/{reservationId}")
    @Operation(summary = "Read a reservation for reconciliation")
    public StockDto.ReservationResponse get(@PathVariable String reservationId) {
        return reservationService.get(reservationId);
    }
}
