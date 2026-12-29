package com.example.inventory.stock;

import com.example.inventory.stock.client.CatalogClient;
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
import com.example.inventory.stock.repository.WarehouseRepository;
import com.example.inventory.stock.service.InsightService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
class InsightServiceIT {

    @Autowired
    private InsightService insightService;
    @Autowired
    private WarehouseRepository warehouseRepository;
    @Autowired
    private InventoryBalanceRepository balanceRepository;
    @Autowired
    private StockMovementRepository movementRepository;
    @Autowired
    private StockReservationRepository reservationRepository;

    @MockitoBean
    private CatalogClient catalogClient;

    private Warehouse warehouseA;
    private Warehouse warehouseB;
    private String productId;

    @BeforeEach
    void setUp() {
        reservationRepository.deleteAll();
        movementRepository.deleteAll();
        balanceRepository.deleteAll();
        warehouseRepository.deleteAll();
        productId = "product-" + UUID.randomUUID().toString().substring(0, 8);
        warehouseA = warehouse("WH-A", true);
        warehouseB = warehouse("WH-B", true);
        balance(warehouseA, productId, 10, 0);
        balance(warehouseB, productId, 20, 0);
    }

    private Warehouse warehouse(String code, boolean active) {
        Warehouse warehouse = new Warehouse();
        warehouse.setCode(code + "-" + UUID.randomUUID().toString().substring(0, 4));
        warehouse.setName("Warehouse " + code);
        warehouse.setActive(active);
        return warehouseRepository.save(warehouse);
    }

    private InventoryBalance balance(Warehouse warehouse, String product, int onHand, int reserved) {
        InventoryBalance balance = new InventoryBalance();
        balance.setProductId(product);
        balance.setWarehouse(warehouse);
        balance.setOnHandQty(onHand);
        balance.setReservedQty(reserved);
        return balanceRepository.save(balance);
    }

    private StockMovement movement(MovementType type, int quantity, Instant at) {
        StockMovement movement = new StockMovement();
        movement.setProductId(productId);
        movement.setWarehouseId(warehouseB.getId());
        movement.setMovementType(type);
        movement.setQuantity(quantity);
        movement.setPerformedBy("user-1");
        movement.setCreatedAt(at);
        return movementRepository.save(movement);
    }

    @Test
    void forecastAggregatesIssueHistoryInDatabase() {
        Instant now = Instant.now();
        movement(MovementType.ISSUE, 5, now.minus(1, ChronoUnit.DAYS));
        movement(MovementType.ISSUE, 5, now.minus(10, ChronoUnit.DAYS));

        InsightDto.ForecastResponse response = insightService.forecast(7, 30);

        assertThat(response.items()).hasSize(1);
        InsightDto.ForecastItem item = response.items().get(0);
        assertThat(item.productId()).isEqualTo(productId);
        assertThat(item.issuedInLookback()).isEqualTo(10);
        assertThat(item.availableQty()).isEqualTo(30);
        assertThat(item.forecastQty()).isEqualTo(3);
        assertThat(item.suggestedReorderQty()).isZero();
        assertThat(item.recentDailyIssues()).hasSize(2);
        assertThat(item.trendPct()).isEqualByComparingTo("0.0");
    }

    @Test
    void allocationChoosesLargestActiveWarehouse() {
        InsightDto.AllocationResponse response = insightService.allocation(productId, 15);

        assertThat(response.chosenWarehouseId()).isEqualTo(warehouseB.getId());
        assertThat(response.candidates()).hasSize(2);
        assertThat(response.candidates().get(0).eligible()).isTrue();
        assertThat(response.candidates().get(1).eligible()).isFalse();
    }

    @Test
    void anomaliesFindLargeAdjustmentAndExpiredReservation() {
        Instant now = Instant.now();
        movement(MovementType.ADJUSTMENT, -25, now.minus(1, ChronoUnit.DAYS));
        StockReservation reservation = new StockReservation();
        reservation.setOrderId("ORD-EXPIRED");
        reservation.setIdempotencyKey("key-" + UUID.randomUUID());
        reservation.setWarehouseId(warehouseA.getId());
        reservation.setStatus(ReservationStatus.ACTIVE);
        reservation.setExpiresAt(now.minus(1, ChronoUnit.HOURS));
        reservationRepository.save(reservation);
        balance(warehouseA, "product-negative", -3, 0);

        InsightDto.AnomalyResponse response = insightService.anomalies();

        assertThat(response.alerts()).extracting(InsightDto.Alert::type)
                .contains("LARGE_ADJUSTMENT", "EXPIRED_ACTIVE_RESERVATION", "INCONSISTENT_BALANCE");
    }
}
