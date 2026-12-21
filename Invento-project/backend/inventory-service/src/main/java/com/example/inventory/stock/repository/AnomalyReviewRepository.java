package com.example.inventory.stock.repository;

import com.example.inventory.stock.entity.AnomalyReview;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AnomalyReviewRepository extends JpaRepository<AnomalyReview, String> {
    Optional<AnomalyReview> findByAnomalyKey(String anomalyKey);
    List<AnomalyReview> findAllByOrderByCreatedAtDesc();
    long countByStatus(String status);
}