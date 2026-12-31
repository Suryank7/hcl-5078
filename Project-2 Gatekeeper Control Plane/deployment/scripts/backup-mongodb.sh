#!/usr/bin/env bash
# Creates a compressed mongodump archive inside deployment/backups (or BACKUP_DIR).
# Credentials stay inside the MongoDB container environment and are never printed.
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
OUT="$BACKUP_DIR/mongodb-gatekeeper_analytics-$STAMP.archive.gz"
ERR_FILE="$OUT.err"

if ! "${COMPOSE[@]}" exec -T mongodb sh -c \
  'exec mongodump --username "$MONGO_INITDB_ROOT_USERNAME" --password "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --db "$MONGO_APP_DATABASE" --archive --gzip' \
  > "$OUT" 2> "$ERR_FILE"; then
  echo "MongoDB backup failed. Error log (sanitized by mongodump): $ERR_FILE" >&2
  exit 1
fi
rm -f "$ERR_FILE"

gzip -t "$OUT"
SIZE="$(wc -c < "$OUT" | tr -d ' ')"
HASH="$(sha256sum "$OUT" | awk '{print $1}')"
echo "MongoDB backup created: $OUT"
echo "Size bytes: $SIZE"
echo "SHA-256: $HASH"
