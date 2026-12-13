-- Catalog service schema: categories, suppliers and products.
CREATE TABLE category (
    id VARCHAR(36) NOT NULL,
    name VARCHAR(120) NOT NULL,
    description VARCHAR(500),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id)
);

CREATE UNIQUE INDEX uk_category_name ON category (name);

CREATE TABLE supplier (
    id VARCHAR(36) NOT NULL,
    supplier_code VARCHAR(40) NOT NULL,
    name VARCHAR(160) NOT NULL,
    email VARCHAR(160),
    phone VARCHAR(40),
    address VARCHAR(400),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id)
);

CREATE UNIQUE INDEX uk_supplier_code ON supplier (supplier_code);

CREATE TABLE product (
    id VARCHAR(36) NOT NULL,
    sku VARCHAR(60) NOT NULL,
    name VARCHAR(200) NOT NULL,
    description VARCHAR(1000),
    category_id VARCHAR(36),
    supplier_id VARCHAR(36),
    unit_price DECIMAL(19, 4) NOT NULL,
    reorder_level INTEGER NOT NULL DEFAULT 0,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_product_category FOREIGN KEY (category_id) REFERENCES category (id),
    CONSTRAINT fk_product_supplier FOREIGN KEY (supplier_id) REFERENCES supplier (id)
);

CREATE UNIQUE INDEX uk_product_sku ON product (sku);
CREATE INDEX idx_product_name ON product (name);
CREATE INDEX idx_product_category ON product (category_id);
