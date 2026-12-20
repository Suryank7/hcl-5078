#!/usr/bin/env bash
# Restores a compressed mongodump archive into the configured deployment project.
# DESTRUCTIVE: uses --drop for collections present in the archive.
# Usage: CONFIRM_RESTORE=yes deployment/scripts/restore-mongodb.sh <backup.archive.gz>
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEPLOY_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_FILE="${ENV_FILE:-$DEPLOY_DIR/.env}"

if [ $# -ne 1 ]; then
  echo "Usage: CONFIRM_RESTORE=yes $0 <backup.archive.gz>" >&2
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

"${COMPOSE[@]}" exec -T mongodb sh -c \
  'exec mongorestore --username "$MONGO_INITDB_ROOT_USERNAME" --password "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --drop --archive --gzip' \
  < "$BACKUP_FILE"

DOC_COUNT="$("${COMPOSE[@]}" exec -T mongodb sh -c \
  'exec mongosh --quiet --username "$MONGO_INITDB_ROOT_USERNAME" --password "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin "$MONGO_APP_DATABASE" --eval "db.access_events.countDocuments()"' | tr -d '\r')"
echo "MongoDB restore completed. access_events document count: $DOC_COUNT"
