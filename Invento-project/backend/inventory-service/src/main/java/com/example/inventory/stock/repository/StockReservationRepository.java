package com.example.inventory.stock.repository;

import com.example.inventory.stock.entity.StockReservation;
import com.example.inventory.stock.enums.ReservationStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface StockReservationRepository extends JpaRepository<StockReservation, String> {

    Optional<StockReservation> findByIdempotencyKey(String idempotencyKey);

    /**
     * Row lock so two release or fulfil calls for the same reservation cannot both
     * change stock. The second caller waits, then sees the new status and returns the
     * original outcome.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from StockReservation r where r.id = :id")
    Optional<StockReservation> findForUpdateById(@Param("id") String id);

    @Query("""
            select r from StockReservation r
            where (:status is null or r.status = :status)
              and (:orderId is null or r.orderId = :orderId)
            order by r.reservedAt desc
            """)
    Page<StockReservation> search(@Param("status") ReservationStatus status,
                                  @Param("orderId") String orderId,
                                  Pageable pageable);

    List<StockReservation> findByStatusAndExpiresAtBefore(ReservationStatus status, Instant cutoff);

    List<StockReservation> findTop200ByStatusAndExpiresAtBeforeOrderByExpiresAtAsc(ReservationStatus status,
                                                                                    Instant cutoff);
}
