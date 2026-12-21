package com.example.inventory.stock.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public final class InsightDto {

    private InsightDto() {
    }

    public record ForecastResponse(int days, int lookbackDays, String method, Instant generatedAt,
                                   List<ForecastItem> items) {
    }

    public record ForecastItem(String productId, int issuedInLookback, BigDecimal avgDailyDemand,
                               int forecastQty, int availableQty, int suggestedReorderQty,
                               BigDecimal trendPct, Map<LocalDate, Integer> recentDailyIssues) {
    }

    public record AllocationCandidate(int rank, String warehouseId, String code, String name,
                                      int availableQty, boolean eligible, String reason) {
    }

    public record AllocationResponse(String productId, int requestedQty, String chosenWarehouseId,
                                     String chosenCode, String reason, List<AllocationCandidate> candidates) {
    }

    public record Alert(String severity, String type, String productId, String warehouseId,
                        String referenceId, String message, Instant detectedAt) {
    }

    public record AnomalyResponse(Instant generatedAt, int total, List<Alert> alerts) {
    }

    public record WapeResponse(String evaluationPeriod, int observations, BigDecimal wape,
                               String method, boolean demo, List<WapeObservation> series) {
    }

    public record WapeObservation(String productId, LocalDate periodStart, int actualQty, int forecastQty) {
    }

    public record AnomalyReviewResponse(long total, long open, long underReview, long resolved,
                                        List<AnomalyReviewItem> items, boolean demo) {
    }

    public record AnomalyReviewItem(String id, String anomalyKey, String productId, String warehouseId,
                                    String anomalyType, String severity, String status, String description,
                                    Instant createdAt, Instant updatedAt, String reviewer,
                                    String resolutionNote, boolean demo) {
    }

    public record AnomalyReviewUpdate(String status, String reviewer, String resolutionNote) {
    }
}
