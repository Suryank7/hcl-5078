package com.example.inventory.stock.controller;

import com.example.inventory.commons.api.PageResponse;
import com.example.inventory.stock.dto.StockDto;
import com.example.inventory.stock.enums.ReservationStatus;
import com.example.inventory.stock.service.ReservationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/reservations")
@Tag(name = "Reservations")
public class ReservationController {

    private final ReservationService reservationService;

    public ReservationController(ReservationService reservationService) {
        this.reservationService = reservationService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('RESERVATION_READ')")
    @Operation(summary = "List reservations with status and order filters")
    public PageResponse<StockDto.ReservationResponse> search(@RequestParam(required = false) ReservationStatus status,
                                                             @RequestParam(required = false) String orderId,
                                                             @RequestParam(defaultValue = "0") int page,
                                                             @RequestParam(defaultValue = "20") int size) {
        return reservationService.search(status, orderId, PageRequest.of(Math.max(page, 0),
                Math.min(Math.max(size, 1), 100), Sort.by(Sort.Direction.DESC, "reservedAt")));
    }

    @GetMapping("/{reservationId}")
    @PreAuthorize("hasAuthority('RESERVATION_READ')")
    public StockDto.ReservationResponse get(@PathVariable String reservationId) {
        return reservationService.get(reservationId);
    }
}
