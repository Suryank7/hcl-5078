package com.example.inventory.stock.repository;

import com.example.inventory.stock.entity.InventoryBalance;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

/**
 * All quantity changes are guarded atomic updates: the WHERE clause checks availability,
 * so two concurrent requests cannot oversell and no retry loop is required.
 */
public interface InventoryBalanceRepository extends JpaRepository<InventoryBalance, String> {

    Optional<InventoryBalance> findByProductIdAndWarehouseId(String productId, String warehouseId);

    List<InventoryBalance> findByWarehouseId(String warehouseId);

    /**
     * Total available quantity per product, grouped in the database.
     * Columns: product_id (String), available (Number).
     */
    @Query("""
            select b.productId, sum(b.onHandQty - b.reservedQty)
              from InventoryBalance b
             group by b.productId
            """)
    List<Object[]> sumAvailableByProduct();

    @Query("""
            select b from InventoryBalance b
             where b.onHandQty < 0 or b.reservedQty < 0 or b.reservedQty > b.onHandQty
            """)
    List<InventoryBalance> findInconsistent();

    @Query("""
            select b from InventoryBalance b join fetch b.warehouse w
             where b.productId = :productId
            """)
    List<InventoryBalance> findByProductIdWithWarehouse(@Param("productId") String productId);

    @Query("""
            select b from InventoryBalance b join b.warehouse w
            where (:productId is null or b.productId = :productId)
              and (:warehouseId is null or w.id = :warehouseId)
            order by b.productId asc
            """)
    Page<InventoryBalance> search(@Param("productId") String productId,
                                  @Param("warehouseId") String warehouseId,
                                  Pageable pageable);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
            UPDATE inventory_balance
               SET on_hand_qty = on_hand_qty + :qty, version = version + 1, updated_at = :now
             WHERE product_id = :productId AND warehouse_id = :warehouseId
            """, nativeQuery = true)
    int increaseOnHand(@Param("productId") String productId, @Param("warehouseId") String warehouseId,
                       @Param("qty") int qty, @Param("now") Instant now);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
            UPDATE inventory_balance
               SET on_hand_qty = on_hand_qty + :delta, version = version + 1, updated_at = :now
             WHERE product_id = :productId AND warehouse_id = :warehouseId
               AND on_hand_qty + :delta >= reserved_qty
               AND on_hand_qty + :delta >= 0
            """, nativeQuery = true)
    int adjustOnHand(@Param("productId") String productId, @Param("warehouseId") String warehouseId,
                     @Param("delta") int delta, @Param("now") Instant now);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
            UPDATE inventory_balance
               SET reserved_qty = reserved_qty + :qty, version = version + 1, updated_at = :now
             WHERE product_id = :productId AND warehouse_id = :warehouseId
               AND on_hand_qty - reserved_qty >= :qty
            """, nativeQuery = true)
    int tryReserve(@Param("productId") String productId, @Param("warehouseId") String warehouseId,
                   @Param("qty") int qty, @Param("now") Instant now);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
            UPDATE inventory_balance
               SET reserved_qty = reserved_qty - :qty, version = version + 1, updated_at = :now
             WHERE product_id = :productId AND warehouse_id = :warehouseId
               AND reserved_qty >= :qty
            """, nativeQuery = true)
    int releaseReserved(@Param("productId") String productId, @Param("warehouseId") String warehouseId,
                        @Param("qty") int qty, @Param("now") Instant now);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
            UPDATE inventory_balance
               SET on_hand_qty = on_hand_qty - :qty, reserved_qty = reserved_qty - :qty,
                   version = version + 1, updated_at = :now
             WHERE product_id = :productId AND warehouse_id = :warehouseId
               AND reserved_qty >= :qty AND on_hand_qty >= :qty
            """, nativeQuery = true)
    int fulfilReserved(@Param("productId") String productId, @Param("warehouseId") String warehouseId,
                       @Param("qty") int qty, @Param("now") Instant now);
}
