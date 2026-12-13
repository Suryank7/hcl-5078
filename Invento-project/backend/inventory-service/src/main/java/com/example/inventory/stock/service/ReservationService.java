package com.example.inventory.stock.service;

import com.example.inventory.commons.api.BusinessException;
import com.example.inventory.commons.api.PageResponse;
import com.example.inventory.stock.client.CatalogProduct;
import com.example.inventory.stock.dto.StockDto;
import com.example.inventory.stock.entity.InventoryBalance;
import com.example.inventory.stock.entity.ReservationLine;
import com.example.inventory.stock.entity.StockReservation;
import com.example.inventory.stock.entity.Warehouse;
import com.example.inventory.stock.enums.MovementType;
import com.example.inventory.stock.enums.ReservationStatus;
import com.example.inventory.stock.event.ReservationEvent;
import com.example.inventory.stock.repository.InventoryBalanceRepository;
import com.example.inventory.stock.repository.StockReservationRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * All-or-nothing stock reservations. Every quantity change is a guarded atomic update,
 * so concurrent requests for the last units cannot both succeed. Release and fulfil are
 * idempotent: repeating them returns the original outcome and never moves stock twice.
 */
@Service
public class ReservationService {

    private static final Logger log = LoggerFactory.getLogger(ReservationService.class);

    private final StockReservationRepository reservationRepository;
    private final InventoryBalanceRepository balanceRepository;
    private final WarehouseService warehouseService;
    private final ProductLookupService productLookup;
    private final StockService stockService;
    private final ApplicationEventPublisher events;
    private final Duration reservationTtl;

    public ReservationService(StockReservationRepository reservationRepository,
                              InventoryBalanceRepository balanceRepository,
                              WarehouseService warehouseService,
                              ProductLookupService productLookup,
                              StockService stockService,
                              ApplicationEventPublisher events,
                              @Value("${app.reservations.ttl:PT2H}") Duration reservationTtl) {
        this.reservationRepository = reservationRepository;
        this.balanceRepository = balanceRepository;
        this.warehouseService = warehouseService;
        this.productLookup = productLookup;
        this.stockService = stockService;
        this.events = events;
        this.reservationTtl = reservationTtl;
    }

    public record ReserveOutcome(StockDto.ReservationResponse reservation, boolean created) {
    }

    @Transactional
    public ReserveOutcome reserve(String idempotencyKey, StockDto.ReserveRequest request) {
        if (idempotencyKey == null || idempotencyKey.isBlank()) {
            throw BusinessException.badRequest("IDEMPOTENCY_KEY_REQUIRED",
                    "An Idempotency-Key header is required for reservation requests.");
        }
        String key = idempotencyKey.trim();

        Optional<StockReservation> existing = reservationRepository.findByIdempotencyKey(key);
        if (existing.isPresent()) {
            StockReservation reservation = existing.get();
            if (!reservation.getOrderId().equals(request.orderId())) {
                throw BusinessException.conflict("IDEMPOTENCY_KEY_REUSED",
                        "This idempotency key was already used for a different order.");
            }
            return new ReserveOutcome(toResponse(reservation), false);
        }

        validateLines(request.lines());
        Warehouse warehouse = warehouseService.requireActive(request.warehouseId());

        List<String> productIds = request.lines().stream().map(StockDto.ReserveLineRequest::productId)
                .distinct().toList();
        Map<String, CatalogProduct> products = productLookup.byIds(productIds);
        for (String productId : productIds) {
            CatalogProduct product = products.get(productId);
            if (product == null) {
                throw BusinessException.badRequest("INVALID_PRODUCT", "Product does not exist: " + productId);
            }
            if (!product.active()) {
                throw BusinessException.badRequest("PRODUCT_INACTIVE", "Product is not active: " + product.sku());
            }
        }

        Instant now = Instant.now();
        List<StockDto.ShortageDetail> shortages = new ArrayList<>();

        // Deterministic order reduces deadlock risk between concurrent reservations.
        List<StockDto.ReserveLineRequest> orderedLines = request.lines().stream()
                .sorted(Comparator.comparing(StockDto.ReserveLineRequest::productId))
                .toList();

        for (StockDto.ReserveLineRequest line : orderedLines) {
            int updated = balanceRepository.tryReserve(line.productId(), warehouse.getId(), line.quantity(), now);
            if (updated == 0) {
                int available = balanceRepository
                        .findByProductIdAndWarehouseId(line.productId(), warehouse.getId())
                        .map(InventoryBalance::getAvailableQty)
                        .orElse(0);
                shortages.add(new StockDto.ShortageDetail(line.productId(), line.quantity(), available));
            }
        }

        if (!shortages.isEmpty()) {
            // Throwing rolls back every guarded update made above: no partial reservation.
            throw BusinessException.conflict("INSUFFICIENT_STOCK",
                    "One or more items do not have sufficient available quantity.", shortages);
        }

        StockReservation reservation = new StockReservation();
        reservation.setOrderId(request.orderId());
        reservation.setWarehouseId(warehouse.getId());
        reservation.setIdempotencyKey(key);
        reservation.setStatus(ReservationStatus.ACTIVE);
        reservation.setReservedAt(now);
        reservation.setExpiresAt(now.plus(reservationTtl));
        orderedLines.forEach(line -> {
            reservation.addLine(line.productId(), line.quantity());
            reservation.getLines().get(reservation.getLines().size() - 1)
                    .setWarehouseId(warehouse.getId());
        });
        StockReservation saved = reservationRepository.saveAndFlush(reservation);

        events.publishEvent(new ReservationEvent("ReservationCreated", saved.getId(), saved.getOrderId(),
                saved.getWarehouseId(), productIds));
        log.info("Reserved {} lines for order {} as reservation {}", orderedLines.size(), request.orderId(),
                saved.getId());
        return new ReserveOutcome(toResponse(saved), true);
    }

    @Transactional
    public StockDto.ReservationResponse release(String reservationId) {
        StockReservation reservation = lock(reservationId);
        if (reservation.getStatus() == ReservationStatus.RELEASED
                || reservation.getStatus() == ReservationStatus.EXPIRED) {
            return toResponse(reservation);
        }
        if (reservation.getStatus() == ReservationStatus.FULFILLED) {
            throw BusinessException.conflict("RESERVATION_ALREADY_FULFILLED",
                    "The stock for this order has already been issued and cannot be released.");
        }
        Instant now = Instant.now();
        releaseLines(reservation, now);
        reservation.setStatus(ReservationStatus.RELEASED);
        reservation.setReleasedAt(now);
        StockReservation saved = reservationRepository.save(reservation);
        events.publishEvent(new ReservationEvent("ReservationReleased", saved.getId(), saved.getOrderId(),
                saved.getWarehouseId(), lineProductIds(saved)));
        log.info("Released reservation {} for order {}", saved.getId(), saved.getOrderId());
        return toResponse(saved);
    }

    @Transactional
    public StockDto.ReservationResponse fulfil(String reservationId, Actor actor) {
        StockReservation reservation = lock(reservationId);
        if (reservation.getStatus() == ReservationStatus.FULFILLED) {
            return toResponse(reservation);
        }
        if (reservation.getStatus() != ReservationStatus.ACTIVE) {
            throw BusinessException.conflict("RESERVATION_NOT_ACTIVE",
                    "Only an active reservation can be fulfilled. Current status: "
                            + reservation.getStatus());
        }
        Instant now = Instant.now();
        for (ReservationLine line : reservation.getLines()) {
            int updated = balanceRepository.fulfilReserved(line.getProductId(), reservation.getWarehouseId(),
                    line.getQuantity(), now);
            if (updated == 0) {
                throw BusinessException.conflict("RESERVATION_INCONSISTENT",
                        "Reserved quantities no longer match the stock balance for product " + line.getProductId());
            }
            stockService.recordMovement(line.getProductId(), reservation.getWarehouseId(), MovementType.ISSUE,
                    line.getQuantity(), "ORDER", reservation.getOrderId(),
                    "Order fulfilment for " + reservation.getOrderId(), actor, now);
        }
        reservation.setStatus(ReservationStatus.FULFILLED);
        reservation.setFulfilledAt(now);
        StockReservation saved = reservationRepository.save(reservation);
        events.publishEvent(new ReservationEvent("ReservationFulfilled", saved.getId(), saved.getOrderId(),
                saved.getWarehouseId(), lineProductIds(saved)));
        log.info("Fulfilled reservation {} for order {}", saved.getId(), saved.getOrderId());
        return toResponse(saved);
    }

    /**
     * Releases a reservation that has passed its expiry. Never touches a fulfilled
     * reservation, and running it twice cannot release stock twice.
     */
    @Transactional
    public void expire(String reservationId) {
        StockReservation reservation = reservationRepository.findForUpdateById(reservationId).orElse(null);
        if (reservation == null || reservation.getStatus() != ReservationStatus.ACTIVE) {
            return;
        }
        Instant now = Instant.now();
        releaseLines(reservation, now);
        reservation.setStatus(ReservationStatus.EXPIRED);
        reservation.setReleasedAt(now);
        StockReservation saved = reservationRepository.save(reservation);
        events.publishEvent(new ReservationEvent("ReservationExpired", saved.getId(), saved.getOrderId(),
                saved.getWarehouseId(), lineProductIds(saved)));
        log.warn("Reservation {} for order {} expired and was released", saved.getId(), saved.getOrderId());
    }

    @Transactional(readOnly = true)
    public StockDto.ReservationResponse get(String reservationId) {
        return toResponse(reservationRepository.findById(reservationId)
                .orElseThrow(() -> BusinessException.notFound("RESOURCE_NOT_FOUND", "Reservation not found.")));
    }

    @Transactional(readOnly = true)
    public PageResponse<StockDto.ReservationResponse> search(ReservationStatus status, String orderId,
                                                             Pageable pageable) {
        Page<StockReservation> page = reservationRepository.search(status,
                (orderId == null || orderId.isBlank()) ? null : orderId, pageable);
        List<StockDto.ReservationResponse> content = page.getContent().stream().map(this::toResponse).toList();
        return PageResponse.of(content, page.getNumber(), page.getSize(), page.getTotalElements());
    }

    @Transactional(readOnly = true)
    public List<StockReservation> findExpiredActive(Instant cutoff) {
        return reservationRepository.findByStatusAndExpiresAtBefore(ReservationStatus.ACTIVE, cutoff);
    }

    private void releaseLines(StockReservation reservation, Instant now) {
        for (ReservationLine line : reservation.getLines()) {
            int updated = balanceRepository.releaseReserved(line.getProductId(), reservation.getWarehouseId(),
                    line.getQuantity(), now);
            if (updated == 0) {
                log.error("Could not release {} units of product {} for reservation {}",
                        line.getQuantity(), line.getProductId(), reservation.getId());
            }
        }
    }

    private StockReservation lock(String reservationId) {
        return reservationRepository.findForUpdateById(reservationId)
                .orElseThrow(() -> BusinessException.notFound("RESOURCE_NOT_FOUND", "Reservation not found."));
    }

    private void validateLines(List<StockDto.ReserveLineRequest> lines) {
        Set<String> seen = new HashSet<>();
        for (StockDto.ReserveLineRequest line : lines) {
            if (line.quantity() == null || line.quantity() <= 0) {
                throw BusinessException.badRequest("INVALID_QUANTITY", "Reservation quantities must be positive.");
            }
            if (!seen.add(line.productId())) {
                throw BusinessException.badRequest("DUPLICATE_LINE",
                        "The same product appears more than once in the reservation: " + line.productId());
            }
        }
    }

    private List<String> lineProductIds(StockReservation reservation) {
        return reservation.getLines().stream().map(ReservationLine::getProductId).distinct().toList();
    }

    private StockDto.ReservationResponse toResponse(StockReservation reservation) {
        List<StockDto.ReservationLineResponse> lines = reservation.getLines().stream()
                .map(line -> new StockDto.ReservationLineResponse(line.getProductId(), line.getQuantity()))
                .toList();
        return new StockDto.ReservationResponse(reservation.getId(), reservation.getOrderId(),
                reservation.getStatus().name(), reservation.getWarehouseId(), reservation.getReservedAt(),
                reservation.getExpiresAt(), reservation.getReleasedAt(), reservation.getFulfilledAt(), lines);
    }
}
