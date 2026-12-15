#!/usr/bin/env bash
# Backup loop for the compose `backup` profile. Dumps every Invento schema to
# /backups/<schema>_<UTC timestamp>.sql.gz, removes files older than KEEP_DAYS, then
# sleeps BACKUP_INTERVAL_HOURS before the next run.
set -euo pipefail

: "${MYSQL_ROOT_PASSWORD:?MYSQL_ROOT_PASSWORD is required}"
BACKUP_DIR="${BACKUP_DIR:-/backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
INTERVAL_HOURS="${BACKUP_INTERVAL_HOURS:-24}"
SCHEMAS=(inventory_auth inventory_catalog inventory_stock inventory_orders inventory_notifications)

mkdir -p "$BACKUP_DIR"

while true; do
  STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
  echo "$(date -u) Backup start: $STAMP"
  for schema in "${SCHEMAS[@]}"; do
    target="$BACKUP_DIR/${schema}_${STAMP}.sql.gz"
    if mysqldump --host=mysql --user=root --password="$MYSQL_ROOT_PASSWORD" \
        --single-transaction --routines --triggers --databases "$schema" \
        | gzip -9 > "$target.tmp"; then
      mv "$target.tmp" "$target"
      echo "Dumped $schema -> $target"
    else
      rm -f "$target.tmp"
      echo "Backup failed for $schema" >&2
    fi
  done
  find "$BACKUP_DIR" -name '*.sql.gz' -type f -mtime +"$KEEP_DAYS" -delete
  echo "$(date -u) Backup finished. Next run in ${INTERVAL_HOURS}h."
  sleep "$((INTERVAL_HOURS * 3600))"
done
