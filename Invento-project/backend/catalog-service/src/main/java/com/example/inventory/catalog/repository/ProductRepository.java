package com.example.inventory.catalog.repository;

import com.example.inventory.catalog.entity.Product;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ProductRepository extends JpaRepository<Product, String> {

    boolean existsBySkuIgnoreCase(String sku);

    Optional<Product> findBySkuIgnoreCase(String sku);

    List<Product> findByIdIn(Collection<String> ids);

    @Query("""
            select p from Product p
            where (:q is null or lower(p.name) like lower(concat('%', :q, '%'))
                   or lower(p.sku) like lower(concat('%', :q, '%')))
              and (:categoryId is null or p.category.id = :categoryId)
              and (:supplierId is null or p.supplier.id = :supplierId)
              and (:active is null or p.active = :active)
            """)
    Page<Product> search(@Param("q") String q,
                         @Param("categoryId") String categoryId,
                         @Param("supplierId") String supplierId,
                         @Param("active") Boolean active,
                         Pageable pageable);
}
