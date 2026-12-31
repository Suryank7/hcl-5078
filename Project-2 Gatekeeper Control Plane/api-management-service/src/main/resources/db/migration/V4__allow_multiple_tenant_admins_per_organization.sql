ALTER TABLE management_users DROP FOREIGN KEY fk_management_users_organization;
ALTER TABLE management_users DROP INDEX uk_management_users_organization;
ALTER TABLE management_users ADD INDEX idx_management_users_organization (organization_id);
ALTER TABLE management_users ADD CONSTRAINT fk_management_users_organization FOREIGN KEY (organization_id) REFERENCES organizations (id);