CREATE TABLE demand_history (
    id VARCHAR(36) NOT NULL,
    product_id VARCHAR(36) NOT NULL,
    period_start DATE NOT NULL,
    actual_qty INT NOT NULL,
    forecast_qty INT NOT NULL,
    demo BOOLEAN NOT NULL DEFAULT TRUE,
    PRIMARY KEY (id),
    UNIQUE KEY uk_demand_product_period (product_id, period_start)
);

INSERT INTO demand_history (id, product_id, period_start, actual_qty, forecast_qty, demo) VALUES
('dh-001','demo-product-1','2026-09-01',120,110,TRUE),
('dh-002','demo-product-1','2026-09-08',135,125,TRUE),
('dh-003','demo-product-1','2026-09-15',150,140,TRUE),
('dh-004','demo-product-1','2026-09-22',128,132,TRUE),
('dh-005','demo-product-1','2026-09-29',160,155,TRUE),
('dh-006','demo-product-1','2026-10-06',145,148,TRUE),
('dh-007','demo-product-1','2026-10-13',170,165,TRUE),
('dh-008','demo-product-1','2026-10-20',155,160,TRUE),
('dh-009','demo-product-2','2026-09-01',80,75,TRUE),
('dh-010','demo-product-2','2026-09-08',95,90,TRUE),
('dh-011','demo-product-2','2026-09-15',88,92,TRUE),
('dh-012','demo-product-2','2026-09-22',102,98,TRUE),
('dh-013','demo-product-2','2026-09-29',90,95,TRUE),
('dh-014','demo-product-2','2026-10-06',110,105,TRUE),
('dh-015','demo-product-2','2026-10-13',98,100,TRUE),
('dh-016','demo-product-2','2026-10-20',105,108,TRUE)
ON DUPLICATE KEY UPDATE actual_qty=VALUES(actual_qty), forecast_qty=VALUES(forecast_qty);