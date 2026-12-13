-- Notification service schema.
CREATE TABLE notification (
    id VARCHAR(36) NOT NULL,
    recipient_user_id VARCHAR(36) NOT NULL,
    event_type VARCHAR(40) NOT NULL,
    channel VARCHAR(20) NOT NULL,
    subject VARCHAR(200) NOT NULL,
    message VARCHAR(1000) NOT NULL,
    status VARCHAR(20) NOT NULL,
    reference_id VARCHAR(80),
    source_event_id VARCHAR(80) NOT NULL,
    created_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id)
);

CREATE UNIQUE INDEX uk_notification_source_event ON notification (source_event_id);
CREATE INDEX idx_notification_recipient ON notification (recipient_user_id, status);

CREATE TABLE delivery_attempt (
    id VARCHAR(36) NOT NULL,
    notification_id VARCHAR(36) NOT NULL,
    attempt_no INTEGER NOT NULL,
    status VARCHAR(20) NOT NULL,
    provider_reference VARCHAR(120),
    error_message VARCHAR(500),
    attempted_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_attempt_notification FOREIGN KEY (notification_id) REFERENCES notification (id)
);

CREATE UNIQUE INDEX uk_attempt_notification_no ON delivery_attempt (notification_id, attempt_no);

CREATE TABLE notification_preference (
    id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    channel VARCHAR(20) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMP NOT NULL,
    PRIMARY KEY (id)
);

CREATE UNIQUE INDEX uk_preference_user_channel ON notification_preference (user_id, channel);
