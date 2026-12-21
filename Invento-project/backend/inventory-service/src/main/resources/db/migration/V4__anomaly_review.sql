CREATE TABLE anomaly_review (
    id VARCHAR(36) NOT NULL,
    anomaly_key VARCHAR(120) NOT NULL,
    product_id VARCHAR(36),
    warehouse_id VARCHAR(36),
    anomaly_type VARCHAR(40) NOT NULL,
    severity VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL,
    description VARCHAR(500),
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    reviewer VARCHAR(80),
    resolution_note VARCHAR(500),
    demo BOOLEAN NOT NULL DEFAULT TRUE,
    PRIMARY KEY (id),
    UNIQUE KEY uk_anomaly_key (anomaly_key)
);

INSERT INTO anomaly_review (id, anomaly_key, product_id, warehouse_id, anomaly_type, severity, status, description, created_at, updated_at, reviewer, resolution_note, demo) VALUES
('ar-001','demo-anomaly-1','demo-product-1',NULL,'ISSUE_SPIKE','HIGH','OPEN','Demo anomaly: issued 45 units on 2026-10-20, above the 30-day mean.',NOW(),NOW(),NULL,NULL,TRUE),
('ar-002','demo-anomaly-2','demo-product-2','wh-demo-1','LARGE_ADJUSTMENT','MEDIUM','UNDER_REVIEW','Demo anomaly: adjustment of 25 units reached the threshold.',NOW(),NOW(),'demo-reviewer',NULL,TRUE),
('ar-003','demo-anomaly-3',NULL,'wh-demo-1','INCONSISTENT_BALANCE','CRITICAL','RESOLVED','Demo anomaly: negative balance detected and corrected.',NOW(),NOW(),'demo-reviewer','Corrected on-hand quantity.',TRUE)
ON DUPLICATE KEY UPDATE status=VALUES(status), updated_at=VALUES(updated_at);