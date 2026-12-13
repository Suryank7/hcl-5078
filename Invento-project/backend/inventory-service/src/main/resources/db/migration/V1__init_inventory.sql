-- Inventory service schema: warehouses, balances, movements and reservations.
CREATE TABLE warehouse (
    id VARCHAR(36) NOT NULL,
    code VARCHAR(40) NOT NULL,
    name VARCHAR(160) NOT NULL,
    address VARCHAR(400),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id)
);

CREATE UNIQUE INDEX uk_warehouse_code ON warehouse (code);

CREATE TABLE inventory_balance (
    id VARCHAR(36) NOT NULL,
    product_id VARCHAR(36) NOT NULL,
    warehouse_id VARCHAR(36) NOT NULL,
    on_hand_qty INTEGER NOT NULL DEFAULT 0,
    reserved_qty INTEGER NOT NULL DEFAULT 0,
    version BIGINT NOT NULL DEFAULT 0,
    updated_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_balance_warehouse FOREIGN KEY (warehouse_id) REFERENCES warehouse (id)
);

CREATE UNIQUE INDEX uk_balance_product_warehouse ON inventory_balance (product_id, warehouse_id);
CREATE INDEX idx_balance_warehouse ON inventory_balance (warehouse_id);

CREATE TABLE stock_movement (
    id VARCHAR(36) NOT NULL,
    product_id VARCHAR(36) NOT NULL,
    warehouse_id VARCHAR(36) NOT NULL,
    movement_type VARCHAR(20) NOT NULL,
    quantity INTEGER NOT NULL,
    reference_type VARCHAR(40),
    reference_id VARCHAR(80),
    reason VARCHAR(500),
    performed_by VARCHAR(80) NOT NULL,
    performed_by_name VARCHAR(160),
    created_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id)
);

CREATE INDEX idx_movement_product_date ON stock_movement (product_id, created_at);
CREATE INDEX idx_movement_warehouse_date ON stock_movement (warehouse_id, created_at);

CREATE TABLE stock_reservation (
    id VARCHAR(36) NOT NULL,
    order_id VARCHAR(80) NOT NULL,
    status VARCHAR(20) NOT NULL,
    idempotency_key VARCHAR(120) NOT NULL,
    warehouse_id VARCHAR(36) NOT NULL,
    reserved_at TIMESTAMP NOT NULL,
    expires_at TIMESTAMP,
    released_at TIMESTAMP,
    fulfilled_at TIMESTAMP,
    PRIMARY KEY (id)
);

CREATE UNIQUE INDEX uk_reservation_idempotency ON stock_reservation (idempotency_key);
CREATE INDEX idx_reservation_order ON stock_reservation (order_id);
CREATE INDEX idx_reservation_status_expiry ON stock_reservation (status, expires_at);

CREATE TABLE reservation_line (
    id VARCHAR(36) NOT NULL,
    reservation_id VARCHAR(36) NOT NULL,
    product_id VARCHAR(36) NOT NULL,
    warehouse_id VARCHAR(36) NOT NULL,
    quantity INTEGER NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_line_reservation FOREIGN KEY (reservation_id) REFERENCES stock_reservation (id)
);

CREATE INDEX idx_line_reservation ON reservation_line (reservation_id);
