package com.example.inventory.stock.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "anomaly_review")
public class AnomalyReview {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id = UUID.randomUUID().toString();

    @Column(name = "anomaly_key", length = 120, nullable = false, unique = true)
    private String anomalyKey;

    @Column(name = "product_id", length = 36)
    private String productId;

    @Column(name = "warehouse_id", length = 36)
    private String warehouseId;

    @Column(name = "anomaly_type", length = 40, nullable = false)
    private String anomalyType;

    @Column(name = "severity", length = 20, nullable = false)
    private String severity;

    @Column(name = "status", length = 20, nullable = false)
    private String status;

    @Column(name = "description", length = 500)
    private String description;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @Column(name = "reviewer", length = 80)
    private String reviewer;

    @Column(name = "resolution_note", length = 500)
    private String resolutionNote;

    @Column(name = "demo", nullable = false)
    private boolean demo = true;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getAnomalyKey() { return anomalyKey; }
    public void setAnomalyKey(String anomalyKey) { this.anomalyKey = anomalyKey; }
    public String getProductId() { return productId; }
    public void setProductId(String productId) { this.productId = productId; }
    public String getWarehouseId() { return warehouseId; }
    public void setWarehouseId(String warehouseId) { this.warehouseId = warehouseId; }
    public String getAnomalyType() { return anomalyType; }
    public void setAnomalyType(String anomalyType) { this.anomalyType = anomalyType; }
    public String getSeverity() { return severity; }
    public void setSeverity(String severity) { this.severity = severity; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
    public String getReviewer() { return reviewer; }
    public void setReviewer(String reviewer) { this.reviewer = reviewer; }
    public String getResolutionNote() { return resolutionNote; }
    public void setResolutionNote(String resolutionNote) { this.resolutionNote = resolutionNote; }
    public boolean isDemo() { return demo; }
    public void setDemo(boolean demo) { this.demo = demo; }
}