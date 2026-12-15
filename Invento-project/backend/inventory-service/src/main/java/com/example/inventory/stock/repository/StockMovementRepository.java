package com.example.inventory.stock.repository;

import com.example.inventory.stock.entity.StockMovement;
import com.example.inventory.stock.enums.MovementType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface StockMovementRepository extends JpaRepository<StockMovement, String> {

    @Query("""
            select m from StockMovement m
            where (:productId is null or m.productId = :productId)
              and (:warehouseId is null or m.warehouseId = :warehouseId)
              and (:type is null or m.movementType = :type)
              and (:from is null or m.createdAt >= :from)
              and (:to is null or m.createdAt <= :to)
            order by m.createdAt desc
            """)
    Page<StockMovement> search(@Param("productId") String productId,
                               @Param("warehouseId") String warehouseId,
                               @Param("type") MovementType type,
                               @Param("from") Instant from,
                               @Param("to") Instant to,
                               Pageable pageable);

    List<StockMovement> findTop20ByOrderByCreatedAtDesc();

    /**
     * Sum of ISSUE quantity per product and UTC day. Aggregation runs in the database,
     * so the insight endpoints do not load every movement row into memory.
     * Columns: product_id (String), day (java.sql.Date), qty (Number).
     */
    @Query(value = """
            SELECT product_id, CAST(created_at AS DATE) AS issue_day, SUM(quantity) AS qty
              FROM stock_movement
             WHERE movement_type = 'ISSUE' AND created_at >= :from
             GROUP BY product_id, CAST(created_at AS DATE)
            """, nativeQuery = true)
    List<Object[]> sumIssuesByDay(@Param("from") Instant from);

    @Query("""
            select m from StockMovement m
            where m.movementType = :type
              and m.createdAt >= :from
              and abs(m.quantity) >= :minAbs
            """)
    List<StockMovement> findLargeMovements(@Param("type") MovementType type,
                                           @Param("from") Instant from,
                                           @Param("minAbs") int minAbs);
}
