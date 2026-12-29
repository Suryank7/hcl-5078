package com.example.inventory.stock;

import com.example.inventory.commons.api.BusinessException;
import com.example.inventory.stock.client.CatalogClient;
import com.example.inventory.stock.client.CatalogProduct;
import com.example.inventory.stock.dto.StockDto;
import com.example.inventory.stock.entity.InventoryBalance;
import com.example.inventory.stock.entity.Warehouse;
import com.example.inventory.stock.enums.ReservationStatus;
import com.example.inventory.stock.repository.InventoryBalanceRepository;
import com.example.inventory.stock.repository.StockMovementRepository;
import com.example.inventory.stock.repository.StockReservationRepository;
import com.example.inventory.stock.repository.WarehouseRepository;
import com.example.inventory.stock.service.Actor;
import com.example.inventory.stock.service.ReservationService;
import com.example.inventory.stock.service.StockService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.when;

@SpringBootTest
class ReservationServiceIT {

    @Autowired
    private ReservationService reservationService;

    @Autowired
    private StockService stockService;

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

    private Warehouse warehouse;

    @BeforeEach
    void setUp() {
        // Each test starts from an empty ledger so movement counts are meaningful.
        reservationRepository.deleteAll();
        movementRepository.deleteAll();
        balanceRepository.deleteAll();
        warehouseRepository.deleteAll();

        when(catalogClient.byIds(anyList())).thenAnswer(invocation -> {
            List<String> ids = invocation.getArgument(0);
            List<CatalogProduct> products = new ArrayList<>();
            for (String id : ids) {
                products.add(new CatalogProduct(id, "SKU-" + id.substring(0, 4), "Product " + id,
                        new BigDecimal("1500.00"), 2, true));
            }
            return products;
        });

        warehouse = new Warehouse();
        warehouse.setCode("WH-TEST-" + UUID.randomUUID().toString().substring(0, 6));
        warehouse.setName("Test warehouse");
        warehouse.setActive(true);
        warehouse = warehouseRepository.save(warehouse);
    }

    private String productWithStock(int onHand) {
        String productId = UUID.randomUUID().toString();
        InventoryBalance balance = new InventoryBalance();
        balance.setProductId(productId);
        balance.setWarehouse(warehouse);
        balance.setOnHandQty(onHand);
        balance.setReservedQty(0);
        balanceRepository.save(balance);
        return productId;
    }

    private StockDto.ReserveRequest request(String orderId, String productId, int quantity) {
        return new StockDto.ReserveRequest(orderId, warehouse.getId(),
                List.of(new StockDto.ReserveLineRequest(productId, quantity)));
    }

    @Test
    void reservationIncreasesReservedQuantityAndKeepsPhysicalStock() {
        String productId = productWithStock(10);

        StockDto.ReservationResponse response = reservationService
                .reserve("key-" + UUID.randomUUID(), request("ORD-1", productId, 4)).reservation();

        assertThat(response.status()).isEqualTo("ACTIVE");
        InventoryBalance balance = balanceRepository.findByProductIdAndWarehouseId(productId, warehouse.getId())
                .orElseThrow();
        assertThat(balance.getOnHandQty()).isEqualTo(10);
        assertThat(balance.getReservedQty()).isEqualTo(4);
        assertThat(balance.getAvailableQty()).isEqualTo(6);
        // A reservation is not a physical movement.
        assertThat(movementRepository.count()).isZero();
    }

    @Test
    void insufficientStockReservesNothingAtAll() {
        String available = productWithStock(10);
        String shortProduct = productWithStock(1);

        StockDto.ReserveRequest multiLine = new StockDto.ReserveRequest("ORD-2", warehouse.getId(), List.of(
                new StockDto.ReserveLineRequest(available, 5),
                new StockDto.ReserveLineRequest(shortProduct, 3)));

        assertThatThrownBy(() -> reservationService.reserve("key-" + UUID.randomUUID(), multiLine))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException business = (BusinessException) ex;
                    assertThat(business.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(business.getCode()).isEqualTo("INSUFFICIENT_STOCK");
                });

        InventoryBalance first = balanceRepository.findByProductIdAndWarehouseId(available, warehouse.getId())
                .orElseThrow();
        assertThat(first.getReservedQty()).isZero();
        assertThat(first.getAvailableQty()).isEqualTo(10);
        assertThat(balanceRepository.findByProductIdAndWarehouseId(shortProduct, warehouse.getId())
                .orElseThrow().getReservedQty()).isZero();
    }

    @Test
    void duplicateReservationRequestReturnsTheOriginalReservation() {
        String productId = productWithStock(10);
        String key = "order-ORD-3-reserve";

        StockDto.ReservationResponse first = reservationService
                .reserve(key, request("ORD-3", productId, 2)).reservation();
        StockDto.ReservationResponse second = reservationService
                .reserve(key, request("ORD-3", productId, 2)).reservation();

        assertThat(second.reservationId()).isEqualTo(first.reservationId());
        assertThat(balanceRepository.findByProductIdAndWarehouseId(productId, warehouse.getId())
                .orElseThrow().getReservedQty()).isEqualTo(2);
    }

    @Test
    void releaseIsIdempotentAndKeepsOnHandQuantity() {
        String productId = productWithStock(10);
        String reservationId = reservationService
                .reserve("key-" + UUID.randomUUID(), request("ORD-4", productId, 3)).reservation().reservationId();

        StockDto.ReservationResponse released = reservationService.release(reservationId);
        StockDto.ReservationResponse releasedAgain = reservationService.release(reservationId);

        assertThat(released.status()).isEqualTo("RELEASED");
        assertThat(releasedAgain.status()).isEqualTo("RELEASED");
        InventoryBalance balance = balanceRepository.findByProductIdAndWarehouseId(productId, warehouse.getId())
                .orElseThrow();
        assertThat(balance.getReservedQty()).isZero();
        assertThat(balance.getOnHandQty()).isEqualTo(10);
    }

    @Test
    void fulfilmentDecreasesBothQuantitiesAndWritesIssueMovement() {
        String productId = productWithStock(10);
        String reservationId = reservationService
                .reserve("key-" + UUID.randomUUID(), request("ORD-5", productId, 4)).reservation().reservationId();

        StockDto.ReservationResponse fulfilled = reservationService.fulfil(reservationId,
                new Actor("user-1", "Order Manager"));

        assertThat(fulfilled.status()).isEqualTo("FULFILLED");
        InventoryBalance balance = balanceRepository.findByProductIdAndWarehouseId(productId, warehouse.getId())
                .orElseThrow();
        assertThat(balance.getOnHandQty()).isEqualTo(6);
        assertThat(balance.getReservedQty()).isZero();
        assertThat(movementRepository.search(productId, warehouse.getId(), null, null, null,
                org.springframework.data.domain.Pageable.ofSize(10)).getTotalElements()).isEqualTo(1);
        assertThat(movementRepository.findAll().get(0).getMovementType().name()).isEqualTo("ISSUE");
    }

    @Test
    void duplicateFulfilmentDoesNotIssueStockTwice() {
        String productId = productWithStock(10);
        String reservationId = reservationService
                .reserve("key-" + UUID.randomUUID(), request("ORD-6", productId, 4)).reservation().reservationId();

        reservationService.fulfil(reservationId, new Actor("user-1", "Order Manager"));
        reservationService.fulfil(reservationId, new Actor("user-1", "Order Manager"));

        InventoryBalance balance = balanceRepository.findByProductIdAndWarehouseId(productId, warehouse.getId())
                .orElseThrow();
        assertThat(balance.getOnHandQty()).isEqualTo(6);
        assertThat(movementRepository.count()).isEqualTo(1);
    }

    /**
     * Mandatory concurrency demonstration from the specification:
     * 5 available units, customer A wants 4, customer B wants 3 at the same time.
     * Only one reservation may succeed and stock may never go negative.
     */
    @Test
    void concurrentReservationsCannotOversellTheLastUnits() throws Exception {
        String productId = productWithStock(5);
        CyclicBarrier barrier = new CyclicBarrier(2);
        ExecutorService executor = Executors.newFixedThreadPool(2);

        Callable<String> customerA = () -> attemptReservation(barrier, "ORD-A", productId, 4);
        Callable<String> customerB = () -> attemptReservation(barrier, "ORD-B", productId, 3);

        Future<String> resultA = executor.submit(customerA);
        Future<String> resultB = executor.submit(customerB);

        List<String> results = List.of(resultA.get(20, TimeUnit.SECONDS), resultB.get(20, TimeUnit.SECONDS));
        executor.shutdown();

        long successes = results.stream().filter("OK"::equals).count();
        long conflicts = results.stream().filter("INSUFFICIENT_STOCK"::equals).count();
        assertThat(successes).isEqualTo(1);
        assertThat(conflicts).isEqualTo(1);

        InventoryBalance balance = balanceRepository.findByProductIdAndWarehouseId(productId, warehouse.getId())
                .orElseThrow();
        assertThat(balance.getOnHandQty()).isEqualTo(5);
        assertThat(balance.getReservedQty()).isBetween(0, 5);
        assertThat(balance.getAvailableQty()).isGreaterThanOrEqualTo(0);
        // Only the winner holds stock: either 4 (A) or 3 (B).
        assertThat(balance.getReservedQty()).isIn(3, 4);
        assertThat(reservationService.search(ReservationStatus.ACTIVE, null,
                org.springframework.data.domain.PageRequest.of(0, 10)).content()).hasSize(1);
    }

    private String attemptReservation(CyclicBarrier barrier, String orderId, String productId, int quantity)
            throws Exception {
        barrier.await(10, TimeUnit.SECONDS);
        try {
            reservationService.reserve("key-" + orderId, request(orderId, productId, quantity));
            return "OK";
        } catch (BusinessException ex) {
            return ex.getCode();
        }
    }

    @Test
    void adjustmentBelowReservedQuantityIsRejected() {
        String productId = productWithStock(5);
        reservationService.reserve("key-" + UUID.randomUUID(), request("ORD-7", productId, 4));

        assertThatThrownBy(() -> stockService.adjust(new StockDto.AdjustmentRequest(warehouse.getId(), productId,
                -3, "Stock count correction"), new Actor("user-2", "Inventory Manager")))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getCode())
                        .isEqualTo("ADJUSTMENT_BELOW_RESERVED"));

        assertThat(balanceRepository.findByProductIdAndWarehouseId(productId, warehouse.getId())
                .orElseThrow().getOnHandQty()).isEqualTo(5);
    }

    @Test
    void receivingStockIncreasesOnHandAndWritesReceiveMovement() {
        String productId = UUID.randomUUID().toString();

        stockService.receive(new StockDto.ReceiptRequest(warehouse.getId(), productId, 25, "GRN-1", "Initial"),
                new Actor("user-2", "Inventory Manager"));

        InventoryBalance balance = balanceRepository.findByProductIdAndWarehouseId(productId, warehouse.getId())
                .orElseThrow();
        assertThat(balance.getOnHandQty()).isEqualTo(25);
        assertThat(balance.getReservedQty()).isZero();
        assertThat(movementRepository.findAll()).hasSize(1);
        assertThat(movementRepository.findAll().get(0).getMovementType().name()).isEqualTo("RECEIVE");
    }
}
