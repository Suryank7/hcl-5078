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
}
