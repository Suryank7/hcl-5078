package com.example.inventory.stock.service;

import com.example.inventory.commons.api.BusinessException;
import com.example.inventory.stock.dto.InsightDto;
import com.example.inventory.stock.entity.InventoryBalance;
import com.example.inventory.stock.entity.StockMovement;
import com.example.inventory.stock.entity.StockReservation;
import com.example.inventory.stock.entity.Warehouse;
import com.example.inventory.stock.enums.MovementType;
import com.example.inventory.stock.enums.ReservationStatus;
import com.example.inventory.stock.repository.InventoryBalanceRepository;
import com.example.inventory.stock.repository.StockMovementRepository;
import com.example.inventory.stock.repository.StockReservationRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * Rule-based decision support on top of the stock ledger and balances. All methods are
 * read-only, deterministic and explain their rule in the response:
 * - Forecasting: simple moving average of ISSUE quantity over a lookback window.
 * - Warehouse allocation: rank warehouses by available quantity; the largest one that
 *   can hold the full order wins (no distance data exists in the system).
 * - Anomalies: negative or inconsistent balances, large adjustments, issue spikes above
 *   the mean + 2 standard deviations, and active reservations past their expiry.
 */
@Service
public class InsightService {

    private final StockMovementRepository movementRepository;
    private final InventoryBalanceRepository balanceRepository;
    private final StockReservationRepository reservationRepository;
    private final int largeAdjustmentThreshold;
    private final double issueSigma;

    public InsightService(StockMovementRepository movementRepository,
                          InventoryBalanceRepository balanceRepository,
                          StockReservationRepository reservationRepository,
                          @Value("${app.insights.large-adjustment-threshold:20}") int largeAdjustmentThreshold,
                          @Value("${app.insights.issue-sigma:2.0}") double issueSigma) {
        this.movementRepository = movementRepository;
        this.balanceRepository = balanceRepository;
        this.reservationRepository = reservationRepository;
        this.largeAdjustmentThreshold = largeAdjustmentThreshold;
        this.issueSigma = issueSigma;
    }

    @Transactional(readOnly = true)
    public InsightDto.ForecastResponse forecast(int days, int lookbackDays) {
        if (days < 1 || days > 90 || lookbackDays < 1 || lookbackDays > 180) {
            throw BusinessException.badRequest("INVALID_RANGE",
                    "days must be 1..90 and lookbackDays must be 1..180.");
        }
        Instant now = Instant.now();
        Instant from = now.minus(lookbackDays, ChronoUnit.DAYS);
        List<StockMovement> movements = movementRepository.findByCreatedAtAfterOrderByCreatedAtAsc(from);

        Map<String, List<StockMovement>> issuesByProduct = new HashMap<>();
        for (StockMovement movement : movements) {
            if (movement.getMovementType() == MovementType.ISSUE) {
                issuesByProduct.computeIfAbsent(movement.getProductId(), key -> new ArrayList<>()).add(movement);
            }
        }

        Map<String, Integer> availableByProduct = new HashMap<>();
        for (InventoryBalance balance : balanceRepository.findAll()) {
            availableByProduct.merge(balance.getProductId(), balance.getAvailableQty(), Integer::sum);
        }

        List<InsightDto.ForecastItem> items = new ArrayList<>();
        for (Map.Entry<String, List<StockMovement>> entry : issuesByProduct.entrySet()) {
            String productId = entry.getKey();
            List<StockMovement> issues = entry.getValue();
            int totalIssued = issues.stream().mapToInt(StockMovement::getQuantity).sum();
            BigDecimal avgDaily = BigDecimal.valueOf(totalIssued)
                    .divide(BigDecimal.valueOf(lookbackDays), 2, RoundingMode.HALF_UP);
            int forecastQty = (int) Math.ceil(avgDaily.doubleValue() * days);
            int available = availableByProduct.getOrDefault(productId, 0);
            int suggestedReorder = Math.max(0, forecastQty - available);

            Instant last7From = now.minus(7, ChronoUnit.DAYS);
            Instant prev7From = now.minus(14, ChronoUnit.DAYS);
            int last7 = issues.stream().filter(m -> !m.getCreatedAt().isBefore(last7From))
                    .mapToInt(StockMovement::getQuantity).sum();
            int prev7 = issues.stream().filter(m -> !m.getCreatedAt().isBefore(prev7From)
                    && m.getCreatedAt().isBefore(last7From)).mapToInt(StockMovement::getQuantity).sum();
            BigDecimal trendPct = prev7 == 0 ? null
                    : BigDecimal.valueOf((last7 - prev7) * 100.0 / prev7).setScale(1, RoundingMode.HALF_UP);

            Map<LocalDate, Integer> daily = new TreeMap<>();
            for (StockMovement movement : issues) {
                LocalDate date = movement.getCreatedAt().atZone(ZoneOffset.UTC).toLocalDate();
                daily.merge(date, movement.getQuantity(), Integer::sum);
            }

            items.add(new InsightDto.ForecastItem(productId, totalIssued, avgDaily, forecastQty,
                    available, suggestedReorder, trendPct, daily));
        }
        items.sort(Comparator.comparingInt(InsightDto.ForecastItem::forecastQty).reversed()
                .thenComparing(InsightDto.ForecastItem::productId));
        return new InsightDto.ForecastResponse(days, lookbackDays,
                "Simple moving average of daily ISSUE quantity over the lookback window",
                now, items);
    }

    @Transactional(readOnly = true)
    public InsightDto.AllocationResponse allocation(String productId, int quantity) {
        if (quantity <= 0) {
            throw BusinessException.badRequest("INVALID_QUANTITY", "quantity must be positive.");
        }
        List<InventoryBalance> balances = balanceRepository.findAll().stream()
                .filter(balance -> balance.getProductId().equals(productId))
                .toList();
        if (balances.isEmpty()) {
            throw BusinessException.notFound("RESOURCE_NOT_FOUND",
                    "No stock balance exists for product " + productId + ".");
        }
        List<InventoryBalance> sorted = new ArrayList<>(balances);
        sorted.sort(Comparator.comparingInt(InventoryBalance::getAvailableQty).reversed()
                .thenComparing(balance -> balance.getWarehouse().getCode()));

        List<InsightDto.AllocationCandidate> candidates = new ArrayList<>();
        int rank = 1;
        InsightDto.AllocationCandidate chosen = null;
        for (InventoryBalance balance : sorted) {
            Warehouse warehouse = balance.getWarehouse();
            int available = balance.getAvailableQty();
            boolean active = warehouse.isActive();
            boolean eligible = active && available >= quantity;
            String reason = !active ? "Warehouse is inactive"
                    : available < quantity ? "Available stock " + available + " is below the requested " + quantity
                    : "Can fulfil the full quantity with " + (available - quantity) + " units left";
            InsightDto.AllocationCandidate candidate = new InsightDto.AllocationCandidate(rank++,
                    warehouse.getId(), warehouse.getCode(), warehouse.getName(), available, eligible, reason);
            candidates.add(candidate);
            if (chosen == null && eligible) {
                chosen = candidate;
            }
        }
        String reason = chosen != null
                ? "Selected the active warehouse with the most available stock that can fulfil the full quantity"
                : "No active warehouse has enough available stock for the requested quantity";
        return new InsightDto.AllocationResponse(productId, quantity,
                chosen == null ? null : chosen.warehouseId(),
                chosen == null ? null : chosen.code(), reason, candidates);
    }

    @Transactional(readOnly = true)
    public InsightDto.AnomalyResponse anomalies() {
        Instant now = Instant.now();
        List<InsightDto.Alert> alerts = new ArrayList<>();

        for (InventoryBalance balance : balanceRepository.findAll()) {
            if (balance.getOnHandQty() < 0 || balance.getReservedQty() < 0
                    || balance.getReservedQty() > balance.getOnHandQty()) {
                alerts.add(new InsightDto.Alert("CRITICAL", "INCONSISTENT_BALANCE",
                        balance.getProductId(), balance.getWarehouse().getId(), balance.getId(),
                        "onHand=" + balance.getOnHandQty() + ", reserved=" + balance.getReservedQty()
                                + " is negative or reserved exceeds on-hand.", now));
            }
        }

        List<StockMovement> recent = movementRepository
                .findByCreatedAtAfterOrderByCreatedAtAsc(now.minus(7, ChronoUnit.DAYS));
        for (StockMovement movement : recent) {
            if (movement.getMovementType() == MovementType.ADJUSTMENT
                    && Math.abs(movement.getQuantity()) >= largeAdjustmentThreshold) {
                alerts.add(new InsightDto.Alert("MEDIUM", "LARGE_ADJUSTMENT", movement.getProductId(),
                        movement.getWarehouseId(), movement.getId(),
                        "Adjustment of " + movement.getQuantity() + " units reached the threshold "
                                + largeAdjustmentThreshold + ". Reason: "
                                + (movement.getReason() == null ? "not supplied" : movement.getReason()),
                        movement.getCreatedAt()));
            }
        }

        Instant issueFrom = now.minus(30, ChronoUnit.DAYS);
        Map<String, Map<LocalDate, Integer>> dailyIssues = new HashMap<>();
        for (StockMovement movement : movementRepository.findByCreatedAtAfterOrderByCreatedAtAsc(issueFrom)) {
            if (movement.getMovementType() != MovementType.ISSUE) {
                continue;
            }
            LocalDate date = movement.getCreatedAt().atZone(ZoneOffset.UTC).toLocalDate();
            dailyIssues.computeIfAbsent(movement.getProductId(), key -> new HashMap<>())
                    .merge(date, movement.getQuantity(), Integer::sum);
        }
        for (Map.Entry<String, Map<LocalDate, Integer>> entry : dailyIssues.entrySet()) {
            int daysInWindow = 30;
            double mean = entry.getValue().values().stream().mapToInt(Integer::intValue).sum()
                    / (double) daysInWindow;
            if (mean <= 0) {
                continue;
            }
            double variance = 0;
            for (int day = 0; day < daysInWindow; day++) {
                LocalDate date = now.minus(day, ChronoUnit.DAYS).atZone(ZoneOffset.UTC).toLocalDate();
                int qty = entry.getValue().getOrDefault(date, 0);
                variance += Math.pow(qty - mean, 2);
            }
            double std = Math.sqrt(variance / daysInWindow);
            Map.Entry<LocalDate, Integer> peak = entry.getValue().entrySet().stream()
                    .max(Map.Entry.comparingByValue()).orElse(null);
            if (peak != null && std > 0 && peak.getValue() > mean + issueSigma * std) {
                alerts.add(new InsightDto.Alert("HIGH", "ISSUE_SPIKE", entry.getKey(), null, null,
                        "Issued " + peak.getValue() + " units on " + peak.getKey() + ", above the 30-day mean "
                                + String.format("%.1f", mean) + " + " + issueSigma + " sigma ("
                                + String.format("%.1f", std) + ").", now));
            }
        }

        for (StockReservation reservation : reservationRepository
                .findByStatusAndExpiresAtBefore(ReservationStatus.ACTIVE, now)) {
            alerts.add(new InsightDto.Alert("HIGH", "EXPIRED_ACTIVE_RESERVATION", null,
                    reservation.getWarehouseId(), reservation.getId(),
                    "Reservation for order " + reservation.getOrderId() + " passed its expiry at "
                            + reservation.getExpiresAt() + " and is still ACTIVE.", now));
        }

        alerts.sort(Comparator.comparingInt((InsightDto.Alert alert) -> severityRank(alert.severity()))
                .thenComparing(InsightDto.Alert::detectedAt, Comparator.reverseOrder()));
        return new InsightDto.AnomalyResponse(now, alerts.size(), alerts);
    }

    private int severityRank(String severity) {
        return switch (severity) {
            case "CRITICAL" -> 0;
            case "HIGH" -> 1;
            default -> 2;
        };
    }
}
