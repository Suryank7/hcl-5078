package com.example.inventory.stock.service;

import com.example.inventory.stock.entity.StockReservation;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.List;

/**
 * Releases stock held by abandoned orders. Each release is its own transaction with a row
 * lock, so a reservation that is fulfilled at the same moment is never released.
 *
 * Business rule: the inventory reservation is released and marked EXPIRED, and a
 * ReservationExpired event is published. The owning order is not changed here; order
 * cancellation remains the Order Service decision. See docs/architecture.md.
 */
@Component
@ConditionalOnProperty(name = "app.reservations.expiry-scan-enabled", havingValue = "true", matchIfMissing = true)
public class ReservationExpiryJob {

    private static final Logger log = LoggerFactory.getLogger(ReservationExpiryJob.class);

    private final ReservationService reservationService;

    public ReservationExpiryJob(ReservationService reservationService) {
        this.reservationService = reservationService;
    }

    @Scheduled(fixedDelayString = "${app.reservations.expiry-scan-interval:PT5M}",
            initialDelayString = "${app.reservations.expiry-initial-delay:PT1M}")
    public void releaseExpiredReservations() {
        Instant now = Instant.now();
        List<StockReservation> expired;
        try {
            expired = reservationService.findExpiredActive(now);
        } catch (RuntimeException ex) {
            log.error("Reservation expiry scan failed: {}", ex.getMessage());
            return;
        }
        if (expired.isEmpty()) {
            return;
        }
        log.info("Found {} expired reservation(s) to release", expired.size());
        for (StockReservation reservation : expired) {
            try {
                reservationService.expire(reservation.getId());
            } catch (RuntimeException ex) {
                log.error("Could not expire reservation {}: {}", reservation.getId(), ex.getMessage());
            }
        }
    }
}
