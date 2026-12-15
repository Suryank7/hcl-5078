package com.example.inventory.order.repository;

import com.example.inventory.order.entity.SalesOrder;
import com.example.inventory.order.enums.OrderStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface SalesOrderRepository extends JpaRepository<SalesOrder, String> {

    Optional<SalesOrder> findByOrderNumber(String orderNumber);

    long countByStatus(OrderStatus status);

    List<SalesOrder> findByStatusIn(Collection<OrderStatus> statuses);

    @Query("""
            select distinct o from SalesOrder o
            where (:status is null or o.status = :status)
              and (:createdBy is null or o.createdBy = :createdBy)
              and (:orderNumber is null or lower(o.orderNumber) like lower(concat('%', :orderNumber, '%')))
              and (:from is null or o.createdAt >= :from)
              and (:to is null or o.createdAt <= :to)
            order by o.createdAt desc
            """)
    Page<SalesOrder> search(@Param("status") OrderStatus status,
                            @Param("createdBy") String createdBy,
                            @Param("orderNumber") String orderNumber,
                            @Param("from") Instant from,
                            @Param("to") Instant to,
                            Pageable pageable);
}
