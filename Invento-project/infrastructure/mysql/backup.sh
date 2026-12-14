#!/usr/bin/env bash
# Back up every Invento schema to compressed SQL files and delete old copies.
# Run it from the repository root, where docker-compose.yml and .env live.
#
#   MYSQL_ROOT_PASSWORD=... ./infrastructure/mysql/backup.sh
#
# Or add it to cron on the host:
#   0 2 * * * cd /srv/invento && ./infrastructure/mysql/backup.sh >> /var/log/invento-backup.log 2>&1
#
# The script reads the password from MYSQL_ROOT_PASSWORD, or from .env when the
# variable is not set. It calls mysqldump inside the running mysql container.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT_DIR"

if [ -z "${MYSQL_ROOT_PASSWORD:-}" ] && [ -f .env ]; then
  # shellcheck disable=SC1091
  set -a && . ./.env && set +a
fi

if [ -z "${MYSQL_ROOT_PASSWORD:-}" ]; then
  echo "MYSQL_ROOT_PASSWORD is not set." >&2
  exit 1
fi

BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
SCHEMAS=(inventory_auth inventory_catalog inventory_stock inventory_orders inventory_notifications)
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"

mkdir -p "$BACKUP_DIR"

for schema in "${SCHEMAS[@]}"; do
  target="$BACKUP_DIR/${schema}_${STAMP}.sql.gz"
  echo "Dumping $schema to $target"
  docker compose exec -T mysql \
    mysqldump --user=root --password="$MYSQL_ROOT_PASSWORD" \
    --single-transaction --routines --triggers --databases "$schema" \
    | gzip -9 > "$target"
done

# Remove files older than the retention window.
find "$BACKUP_DIR" -name '*.sql.gz' -type f -mtime +"$KEEP_DAYS" -delete

echo "Backup finished: $BACKUP_DIR"
