-- Auth service schema. Portable between MySQL 8.x and H2 in MySQL compatibility mode.
CREATE TABLE app_user (
    id VARCHAR(36) NOT NULL,
    username VARCHAR(80) NOT NULL,
    email VARCHAR(160) NOT NULL,
    full_name VARCHAR(160),
    password_hash VARCHAR(100) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    last_login_at TIMESTAMP,
    PRIMARY KEY (id)
);

CREATE UNIQUE INDEX uk_app_user_username ON app_user (username);
CREATE UNIQUE INDEX uk_app_user_email ON app_user (email);

CREATE TABLE app_role (
    id VARCHAR(36) NOT NULL,
    name VARCHAR(40) NOT NULL,
    description VARCHAR(200),
    PRIMARY KEY (id)
);

CREATE UNIQUE INDEX uk_app_role_name ON app_role (name);

CREATE TABLE user_role (
    id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    role_id VARCHAR(36) NOT NULL,
    assigned_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_user_role_user FOREIGN KEY (user_id) REFERENCES app_user (id),
    CONSTRAINT fk_user_role_role FOREIGN KEY (role_id) REFERENCES app_role (id)
);

CREATE UNIQUE INDEX uk_user_role_user_role ON user_role (user_id, role_id);
