ALTER TABLE api_routes
    ADD COLUMN api_key_required BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE api_keys (
    id BIGINT NOT NULL AUTO_INCREMENT,
    organization_id BIGINT NOT NULL,
    route_id VARCHAR(100),
    name VARCHAR(200) NOT NULL,
    key_prefix VARCHAR(20) NOT NULL,
    key_hash VARCHAR(128) NOT NULL,
    created_at DATETIME(6) NOT NULL,
    revoked_at DATETIME(6),
    last_used_at DATETIME(6),
    CONSTRAINT pk_api_keys PRIMARY KEY (id),
    CONSTRAINT fk_api_keys_organization FOREIGN KEY (organization_id) REFERENCES organizations (id),
    CONSTRAINT uk_api_keys_hash UNIQUE (key_hash)
);

CREATE INDEX idx_api_keys_organization ON api_keys (organization_id);
CREATE INDEX idx_api_keys_route ON api_keys (organization_id, route_id);
