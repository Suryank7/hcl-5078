package com.example.inventory.stock.repository;

import com.example.inventory.stock.entity.DemandHistory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DemandHistoryRepository extends JpaRepository<DemandHistory, String> {
    List<DemandHistory> findByProductIdOrderByPeriodStartAsc(String productId);
    List<DemandHistory> findAllByOrderByProductIdAscPeriodStartAsc();
}