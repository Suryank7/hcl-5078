package com.example.inventory.catalog.repository;

import com.example.inventory.catalog.entity.Category;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface CategoryRepository extends JpaRepository<Category, String> {

    boolean existsByNameIgnoreCase(String name);

    Optional<Category> findByNameIgnoreCase(String name);

    @Query("""
            select c from Category c
            where (:q is null or lower(c.name) like lower(concat('%', :q, '%')))
              and (:active is null or c.active = :active)
            """)
    Page<Category> search(@Param("q") String q, @Param("active") Boolean active, Pageable pageable);
}
