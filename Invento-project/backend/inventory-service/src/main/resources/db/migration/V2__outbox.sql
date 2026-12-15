-- Transactional outbox. An event row is written in the same transaction as the stock
-- change. A relay publishes pending rows to Kafka and marks them PUBLISHED.
CREATE TABLE outbox_event (
    id VARCHAR(36) NOT NULL,
    event_id VARCHAR(36) NOT NULL,
    topic VARCHAR(120) NOT NULL,
    event_type VARCHAR(80) NOT NULL,
    aggregate_id VARCHAR(80),
    payload VARCHAR(4000) NOT NULL,
    status VARCHAR(20) NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    last_error VARCHAR(500),
    created_at TIMESTAMP NOT NULL,
    published_at TIMESTAMP,
    PRIMARY KEY (id)
);

CREATE UNIQUE INDEX uk_inventory_outbox_event_id ON outbox_event (event_id);
CREATE INDEX idx_inventory_outbox_status_created ON outbox_event (status, created_at);
