-- Order service schema: orders, line item snapshots, status history and idempotency.
CREATE TABLE sales_order (
    id VARCHAR(36) NOT NULL,
    order_number VARCHAR(40) NOT NULL,
    created_by VARCHAR(36) NOT NULL,
    created_by_name VARCHAR(160),
    warehouse_id VARCHAR(36) NOT NULL,
    status VARCHAR(20) NOT NULL,
    currency VARCHAR(3) NOT NULL DEFAULT 'INR',
    subtotal DECIMAL(19, 2) NOT NULL DEFAULT 0,
    tax_amount DECIMAL(19, 2) NOT NULL DEFAULT 0,
    shipping_amount DECIMAL(19, 2) NOT NULL DEFAULT 0,
    total_amount DECIMAL(19, 2) NOT NULL DEFAULT 0,
    reservation_id VARCHAR(36),
    notes VARCHAR(500),
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (id)
);

CREATE UNIQUE INDEX uk_order_number ON sales_order (order_number);
CREATE INDEX idx_order_status ON sales_order (status);
CREATE INDEX idx_order_created_at ON sales_order (created_at);

CREATE TABLE order_item (
    id VARCHAR(36) NOT NULL,
    order_id VARCHAR(36) NOT NULL,
    product_id VARCHAR(36) NOT NULL,
    sku_snapshot VARCHAR(60) NOT NULL,
    product_name_snapshot VARCHAR(200) NOT NULL,
    quantity INTEGER NOT NULL,
    unit_price DECIMAL(19, 4) NOT NULL,
    line_total DECIMAL(19, 2) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_item_order FOREIGN KEY (order_id) REFERENCES sales_order (id)
);

CREATE INDEX idx_item_order ON order_item (order_id);

CREATE TABLE order_status_history (
    id VARCHAR(36) NOT NULL,
    order_id VARCHAR(36) NOT NULL,
    from_status VARCHAR(20),
    to_status VARCHAR(20) NOT NULL,
    actor_id VARCHAR(36),
    actor_name VARCHAR(160),
    reason VARCHAR(500),
    changed_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_history_order FOREIGN KEY (order_id) REFERENCES sales_order (id)
);

CREATE INDEX idx_history_order ON order_status_history (order_id);

CREATE TABLE idempotency_record (
    id VARCHAR(36) NOT NULL,
    scope VARCHAR(40) NOT NULL,
    idempotency_key VARCHAR(120) NOT NULL,
    request_hash VARCHAR(128),
    response_reference VARCHAR(80),
    created_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id)
);

CREATE UNIQUE INDEX uk_idempotency_scope_key ON idempotency_record (scope, idempotency_key);
