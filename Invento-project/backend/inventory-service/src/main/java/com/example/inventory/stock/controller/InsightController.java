package com.example.inventory.stock.controller;

import com.example.inventory.stock.dto.InsightDto;
import com.example.inventory.stock.service.InsightService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/insights")
@Tag(name = "Insights")
public class InsightController {

    private final InsightService insightService;

    public InsightController(InsightService insightService) {
        this.insightService = insightService;
    }

    @GetMapping("/forecast")
    @PreAuthorize("hasAuthority('REPORT_READ')")
    @Operation(summary = "Demand forecast per product from the moving average of issued stock")
    public InsightDto.ForecastResponse forecast(@RequestParam(defaultValue = "7") int days,
                                                @RequestParam(defaultValue = "30") int lookbackDays) {
        return insightService.forecast(days, lookbackDays);
    }

    @GetMapping("/allocation")
    @PreAuthorize("hasAuthority('INVENTORY_READ')")
    @Operation(summary = "Rank warehouses for an order quantity and pick the best one")
    public InsightDto.AllocationResponse allocation(@RequestParam String productId,
                                                    @RequestParam int quantity) {
        return insightService.allocation(productId, quantity);
    }

    @GetMapping("/anomalies")
    @PreAuthorize("hasAuthority('REPORT_READ')")
    @Operation(summary = "Rule-based inventory anomalies: balances, adjustments, issue spikes, expired reservations")
    public InsightDto.AnomalyResponse anomalies() {
        return insightService.anomalies();
    }

    @GetMapping("/wape")
    @PreAuthorize("hasAuthority('REPORT_READ')")
    @Operation(summary = "WAPE calculated from demo demand history")
    public InsightDto.WapeResponse wape() {
        return insightService.wape();
    }

    @GetMapping("/anomaly-reviews")
    @PreAuthorize("hasAuthority('REPORT_READ')")
    @Operation(summary = "Anomaly review status counts")
    public InsightDto.AnomalyReviewResponse anomalyReviews() {
        return insightService.anomalyReviews();
    }

    @PatchMapping("/anomaly-reviews/{id}")
    @PreAuthorize("hasAuthority('REPORT_READ')")
    @Operation(summary = "Update anomaly review status")
    public InsightDto.AnomalyReviewItem updateAnomalyReview(@PathVariable String id,
                                                            @RequestBody InsightDto.AnomalyReviewUpdate update) {
        return insightService.updateAnomalyReview(id, update);
    }
}
