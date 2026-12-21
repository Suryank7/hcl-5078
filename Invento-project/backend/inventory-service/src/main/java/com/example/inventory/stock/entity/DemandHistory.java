package com.example.inventory.stock.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "demand_history")
public class DemandHistory {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id = UUID.randomUUID().toString();

    @Column(name = "product_id", length = 36, nullable = false)
    private String productId;

    @Column(name = "period_start", nullable = false)
    private LocalDate periodStart;

    @Column(name = "actual_qty", nullable = false)
    private int actualQty;

    @Column(name = "forecast_qty", nullable = false)
    private int forecastQty;

    @Column(name = "demo", nullable = false)
    private boolean demo = true;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getProductId() { return productId; }
    public void setProductId(String productId) { this.productId = productId; }
    public LocalDate getPeriodStart() { return periodStart; }
    public void setPeriodStart(LocalDate periodStart) { this.periodStart = periodStart; }
    public int getActualQty() { return actualQty; }
    public void setActualQty(int actualQty) { this.actualQty = actualQty; }
    public int getForecastQty() { return forecastQty; }
    public void setForecastQty(int forecastQty) { this.forecastQty = forecastQty; }
    public boolean isDemo() { return demo; }
    public void setDemo(boolean demo) { this.demo = demo; }
}