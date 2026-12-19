#!/usr/bin/env bash
# Creates one database user per service schema, so each service can read and write only
# its own schema. Runs once during the first MySQL container start.
set -euo pipefail

esc() { printf "%s" "${1//\'/\'\'}"; }

create_user() {
  local user="$1" password="$2" schema="$3"
  local safe_password
  safe_password="$(esc "$password")"
  mysql --protocol=socket -uroot -p"${MYSQL_ROOT_PASSWORD}" <<SQL
CREATE USER IF NOT EXISTS '${user}'@'%' IDENTIFIED BY '${safe_password}';
GRANT ALL PRIVILEGES ON ${schema}.* TO '${user}'@'%';
SQL
}

create_user auth_app   "${AUTH_DB_PASSWORD:-auth_pass_change_me}"       inventory_auth
create_user catalog_app "${CATALOG_DB_PASSWORD:-catalog_pass_change_me}" inventory_catalog
create_user stock_app  "${STOCK_DB_PASSWORD:-stock_pass_change_me}"     inventory_stock
create_user orders_app "${ORDERS_DB_PASSWORD:-orders_pass_change_me}"   inventory_orders
create_user notify_app "${NOTIFY_DB_PASSWORD:-notify_pass_change_me}" inventory_notifications

mysql --protocol=socket -uroot -p"${MYSQL_ROOT_PASSWORD}" -e "FLUSH PRIVILEGES;"
