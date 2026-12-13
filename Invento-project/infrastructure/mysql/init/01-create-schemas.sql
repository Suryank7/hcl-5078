-- Creates one schema per service and grants the application account access to all of
-- them for local development. In production each service must use its own restricted
-- database user (see docs/deployment.md).
CREATE DATABASE IF NOT EXISTS inventory_auth CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE IF NOT EXISTS inventory_catalog CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE IF NOT EXISTS inventory_stock CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE IF NOT EXISTS inventory_orders CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE IF NOT EXISTS inventory_notifications CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

GRANT ALL PRIVILEGES ON inventory_auth.* TO 'inventory_app'@'%';
GRANT ALL PRIVILEGES ON inventory_catalog.* TO 'inventory_app'@'%';
GRANT ALL PRIVILEGES ON inventory_stock.* TO 'inventory_app'@'%';
GRANT ALL PRIVILEGES ON inventory_orders.* TO 'inventory_app'@'%';
GRANT ALL PRIVILEGES ON inventory_notifications.* TO 'inventory_app'@'%';
FLUSH PRIVILEGES;
