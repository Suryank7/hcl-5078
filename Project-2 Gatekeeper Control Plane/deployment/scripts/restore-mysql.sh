#!/usr/bin/env bash
# Restores a compressed MySQL backup into the configured deployment project.
# DESTRUCTIVE: drops and recreates the application database.
# Usage: CONFIRM_RESTORE=yes deployment/scripts/restore-mysql.sh <backup.sql.gz>
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEPLOY_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_FILE="${ENV_FILE:-$DEPLOY_DIR/.env}"

if [ $# -ne 1 ]; then
  echo "Usage: CONFIRM_RESTORE=yes $0 <backup.sql.gz>" >&2
  exit 1
fi
if [ "${CONFIRM_RESTORE:-no}" != "yes" ]; then
  echo "Refusing to restore without CONFIRM_RESTORE=yes." >&2
  exit 1
fi
BACKUP_FILE="$1"
if [ ! -f "$BACKUP_FILE" ]; then
  echo "Backup file not found: $BACKUP_FILE" >&2
  exit 1
fi
gzip -t "$BACKUP_FILE"
if [ ! -f "$ENV_FILE" ]; then
  echo "Environment file not found: $ENV_FILE" >&2
  exit 1
fi

COMPOSE=(docker compose --project-directory "$DEPLOY_DIR" -f "$DEPLOY_DIR/docker-compose.prod.yml" --env-file "$ENV_FILE")
if [ -n "${COMPOSE_PROJECT_NAME:-}" ]; then
  COMPOSE+=(--project-name "$COMPOSE_PROJECT_NAME")
fi

if [ "${ALLOW_RUNNING_APPS:-no}" != "yes" ] && \
   "${COMPOSE[@]}" ps --status running --services 2>/dev/null | grep -qE '^(api-management|smart-gateway|analytics-service)$'; then
  echo "Backend services are running. Stop them before restore (or set ALLOW_RUNNING_APPS=yes)." >&2
  exit 1
fi

"${COMPOSE[@]}" exec -T mysql sh -c \
  'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -u root -e "DROP DATABASE IF EXISTS \`$MYSQL_DATABASE\`; CREATE DATABASE \`$MYSQL_DATABASE\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;"'

gzip -dc "$BACKUP_FILE" | "${COMPOSE[@]}" exec -T mysql sh -c \
  'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -u root "$MYSQL_DATABASE"'

TABLE_COUNT="$("${COMPOSE[@]}" exec -T mysql sh -c \
  'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -N -B -u root -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE()" "$MYSQL_DATABASE"' | tr -d '\r')"
echo "MySQL restore completed. Table count: $TABLE_COUNT"
