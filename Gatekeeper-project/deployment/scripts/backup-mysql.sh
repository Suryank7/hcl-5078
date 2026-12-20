#!/usr/bin/env bash
# Creates a compressed logical MySQL backup inside deployment/backups (or BACKUP_DIR).
# Credentials are read by the container from its own environment and are never printed.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEPLOY_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_FILE="${ENV_FILE:-$DEPLOY_DIR/.env}"
BACKUP_DIR="${BACKUP_DIR:-$DEPLOY_DIR/backups}"

if [ ! -f "$ENV_FILE" ]; then
  echo "Environment file not found: $ENV_FILE" >&2
  exit 1
fi

COMPOSE=(docker compose --project-directory "$DEPLOY_DIR" -f "$DEPLOY_DIR/docker-compose.prod.yml" --env-file "$ENV_FILE")
if [ -n "${COMPOSE_PROJECT_NAME:-}" ]; then
  COMPOSE+=(--project-name "$COMPOSE_PROJECT_NAME")
fi

mkdir -p "$BACKUP_DIR"
umask 077
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT="$BACKUP_DIR/mysql-gatekeeper_management-$STAMP.sql.gz"

"${COMPOSE[@]}" exec -T mysql sh -c \
  'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysqldump --single-transaction --routines --triggers --events -u root "$MYSQL_DATABASE"' \
  | gzip -9 > "$OUT"

gzip -t "$OUT"
SIZE="$(wc -c < "$OUT" | tr -d ' ')"
HASH="$(sha256sum "$OUT" | awk '{print $1}')"
echo "MySQL backup created: $OUT"
echo "Size bytes: $SIZE"
echo "SHA-256: $HASH"
