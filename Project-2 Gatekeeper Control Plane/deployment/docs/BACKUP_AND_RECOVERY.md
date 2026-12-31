# Gatekeeper Backup and Recovery

## What is persistent

| Component | Data | Storage | Must survive container recreation? |
|---|---|---|---|
| MySQL | Organizations, users, routes, route versions, audit records | Named volume `mysql-data` | Yes |
| MongoDB | `access_events` analytics documents and indexes | Named volume `mongodb-data` | Yes |
| Kafka | Topics, including `gateway-access-events` and `gateway-configuration-events` | Named volume `kafka-data` | Yes (see retention below) |
| Redis | Rate-limit counters (`gateway:rate:*`, 60 s TTL) | No volume | No — disposable cache |
| Frontend/backend containers | Built images and config | Images | No — rebuild from source |

Volumes are namespaced by Compose project name. Recreating containers with
`docker compose up -d --force-recreate` preserves the named volumes. `docker compose down`
keeps volumes; only `down -v` deletes them.

## MySQL backup

```bash
bash deployment/scripts/backup-mysql.sh
```

- Runs `mysqldump --single-transaction --routines --triggers --events` inside the MySQL
  container, compresses with gzip and writes to `deployment/backups/` with mode 600.
- Tests the archive with `gzip -t` and prints size and SHA-256.
- Credentials are read by the container from its own environment; they are not printed.

Restore (destructive: drops and recreates the application database):

```bash
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env stop api-management smart-gateway analytics-service frontend
CONFIRM_RESTORE=yes bash deployment/scripts/restore-mysql.sh deployment/backups/<file>.sql.gz
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env up -d
```

The script refuses to run without `CONFIRM_RESTORE=yes` and refuses while backend services
are running unless `ALLOW_RUNNING_APPS=yes` is set. It prints the restored table count.

## MongoDB backup

```bash
bash deployment/scripts/backup-mongodb.sh
```

- Runs `mongodump --db gatekeeper_analytics --archive --gzip` inside the MongoDB container.
- Writes a compressed archive with mode 600, verifies gzip integrity and prints size/SHA-256.
- The `access_events` collection includes a unique `eventId` index, a compound
  `{organizationId, occurredAt}` index and `{organizationId, routeId, occurredAt}`.

Restore (destructive: uses `--drop` for collections in the archive):

```bash
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env stop api-management smart-gateway analytics-service frontend
CONFIRM_RESTORE=yes bash deployment/scripts/restore-mongodb.sh deployment/backups/<file>.archive.gz
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env up -d
```

The script requires `CONFIRM_RESTORE=yes`, refuses while backend services are running
unless allowed, and prints the restored `access_events` document count. Verify restored
documents with:

```bash
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env exec -T mongodb \
  sh -c 'exec mongosh --quiet --username "$MONGO_INITDB_ROOT_USERNAME" --password "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin "$MONGO_APP_DATABASE" --eval "db.access_events.countDocuments()"'
```

## Isolated restore test

Never test a destructive restore against the original development database or a live
production volume. Use a separate Compose project name, which gets fresh volumes, restore
into it, verify counts, then remove only that isolated project:

```bash
COMPOSE_PROJECT_NAME=gatekeeper-restore \
  docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env up -d mysql mongodb

# Restore backups into the isolated project (ENV_FILE/COMPOSE_PROJECT_NAME are inherited by the scripts)
CONFIRM_RESTORE=yes COMPOSE_PROJECT_NAME=gatekeeper-restore \
  bash deployment/scripts/restore-mysql.sh deployment/backups/<file>.sql.gz
CONFIRM_RESTORE=yes COMPOSE_PROJECT_NAME=gatekeeper-restore \
  bash deployment/scripts/restore-mongodb.sh deployment/backups/<file>.archive.gz

# Verify, then remove the isolated test environment only
docker compose --project-name gatekeeper-restore -f deployment/docker-compose.prod.yml --env-file deployment/.env down -v
```

Ensure the isolated project name differs. The main production stack has top-level project
name `gatekeeper`; never pass `-v` to it unless data loss is intended.

## Kafka retention and behavior during failures

- The broker is single-node KRaft with replication factor 1. Broker disk is persistent via
  `kafka-data`.
- Topic retention is set on the broker with `KAFKA_LOG_RETENTION_HOURS` (default 168 hours /
  7 days) and `KAFKA_LOG_RETENTION_BYTES` (default 1 GiB). These apply to access-event
  topics; adjust in `deployment/.env` and restart Kafka if needed.
- Gateway publishes access events asynchronously with producer `acks=all`. Gateway request
  handling does not wait for Kafka or Analytics, so Analytics outages do not fail proxied
  requests. If Kafka is briefly unavailable, the publish callback logs a warning and that
  event can be lost; events already in Kafka remain until retention expires.
- Analytics uses consumer group `analytics-access-events` with `auto-offset-reset=earliest`.
  Offsets are acknowledged by Spring Kafka after listener processing; a failed MongoDB save
  throws and is retried, so processed-but-uncommitted duplicates are possible. Duplicate
  `eventId` values are ignored through the unique MongoDB index.
- Gateway configuration events use topic `gateway-configuration-events` and group
  `smart-gateway-configuration`. If the gateway misses a notification while down, it reloads
  active routes from API Management on startup. `auto-offset-reset=earliest` allows
  catch-up after reconnect.
- If the broker volume is lost, access-event history in Kafka is lost. MongoDB documents
  already consumed remain, and Analytics catches up from the earliest available offset for
  the group when a topic is recreated.

## Backup schedule, retention and off-host storage

Recommended production baseline (adapt to RPO/RTO requirements):

- MySQL: daily full logical backup during a low-traffic window; keep 7 daily, 4 weekly
  copies; verify restore monthly in an isolated project.
- MongoDB: daily logical backup; keep 14 daily copies; verify document counts and unique
  `eventId` index after restore.
- Kafka: rely on broker retention for replay window; snapshot the persistent volume at the
  host/storage layer if topic replay beyond retention is required.
- Copy backups off the Docker host after creation (encrypted object storage or backup
  server). Use encryption at rest and restrict access. Backups contain operational and
  audit data; treat them as confidential.
- Test restore quarterly in an isolated environment and record the result.

## Backup verification performed in Stage 6

The Stage 6 deployment verification ran backup and restore in an isolated project with
fresh volumes, compared row/document counts before backup and after restore, and verified
that the original development volumes were not touched. See
`frontend/docs/STAGE_6_DEPLOYMENT_READINESS_REPORT.md` for the actual observed results.
