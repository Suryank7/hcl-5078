# Production checklist

This file lists what to do on the target host. The production overlay, TLS and the full
flow were verified locally with Docker Compose on 15 December 2026. It has not yet run on
a real public host, so treat this file as instructions, not as proof for your host.

## 1. Prepare the host

- A Linux host with Docker Engine and Compose v2, and Java 21 if you build the jars there.
- A DNS name that points at the host, for example `inventory.example.com`.
- 4 GB of memory or more. The stack limits use about 5 GB in total, mostly MySQL and Kafka.
- Disk space for images (about 3 GB), the MySQL volume and the backup directory.

## 2. TLS certificates

Put `tls.crt` and `tls.key` in a directory on the host, for example `/etc/invento/tls`, and
set `TLS_CERT_DIR=/etc/invento/tls`. The production overlay mounts that directory read-only
into the console container and serves HTTPS on 443. Port 80 redirects to HTTPS.

## 3. Secrets

```bash
cp .env.example .env
chmod 600 .env
```

Set these in `.env` and nowhere else:

| Variable | Value |
| --- | --- |
| `MYSQL_ROOT_PASSWORD` | long random value |
| `DB_PASSWORD` | long random value, different from the root password |
| `JWT_SECRET` | 32 bytes or more, random |
| `INTERNAL_API_KEY` | 32 bytes or more, random |
| `ADMIN_PASSWORD` | password for the first admin, removed after the first start |
| `DEMO_USERS_ENABLED` | `false` |
| `FRONTEND_ORIGIN` | `https://inventory.example.com` |

Generate values with `openssl rand -base64 48`.

The earlier commit of `.env.example` contained a local database password and two keys.
If that repository was shared, rotate those values now; they are in the git history.

## 4. Build and start

```bash
cd backend && ./mvnw -B -ntp -DskipTests package
docker build -f Dockerfile.base -t invento-base:latest .
cd ..
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

The first start creates the schemas and tables with Flyway, then creates one admin account
from `ADMIN_PASSWORD`. Remove `ADMIN_PASSWORD` from `.env` after that and recreate the
auth service:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --force-recreate auth-service
```

The development accounts (`admin / Admin@12345` and the three role accounts) are not
created unless `DEMO_USERS_ENABLED=true`. The console hides the list of development accounts
in a production build.

## 5. Database users per schema

The MySQL init script `02-create-app-users.sh` now creates one user per schema
(`auth_app`, `catalog_app`, `stock_app`, `orders_app`, `notify_app`) from the
`AUTH_DB_PASSWORD`, `CATALOG_DB_PASSWORD`, `STOCK_DB_PASSWORD`, `ORDERS_DB_PASSWORD` and
`NOTIFY_DB_PASSWORD` values in `.env`. Each service connects with only its own user.

This runs on the **first** MySQL start. If the `invento_mysql-data` volume already exists
from an older setup, run the script again against the running MySQL:

```bash
docker compose exec -T -e AUTH_DB_PASSWORD=... -e CATALOG_DB_PASSWORD=... \
  -e STOCK_DB_PASSWORD=... -e ORDERS_DB_PASSWORD=... -e NOTIFY_DB_PASSWORD=... \
  mysql bash /docker-entrypoint-initdb.d/02-create-app-users.sh
```

## 6. Backups

`infrastructure/mysql/backup.sh` dumps all five schemas to compressed files and deletes
files older than `KEEP_DAYS` (default 14).

```bash
MYSQL_ROOT_PASSWORD=... BACKUP_DIR=/srv/invento/backups ./infrastructure/mysql/backup.sh
```

Or run the built-in backup container, which uses `infrastructure/mysql/backup-loop.sh`
and repeats every `BACKUP_INTERVAL_HOURS` (default 24) into `./backups`:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile backup up -d backup
```

Copy the files off the host. Test a restore on a spare schema before you rely on it:

```bash
gunzip -c backups/inventory_stock_*.sql.gz | docker compose exec -T mysql mysql -uroot -p
```

## 7. Network

The production overlay removes the host ports for MySQL, Kafka, Eureka, the gateway and
the services. Only ports 80 and 443 stay open. Keep the host firewall closed for the rest.

## 8. Monitoring and alerts

Start Prometheus and Alertmanager with the `monitoring` profile:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile monitoring up -d
```

Prometheus scrapes `/actuator/prometheus` on every service. Rules in
`infrastructure/monitoring/alerts.yml` alert on: service down, 5xx rate above 5%, outbox
backlog above 10, and JVM heap above 90%. The services do not publish monitoring ports on
the host. Alertmanager has no external channel configured yet; add a webhook or email
receiver in `infrastructure/monitoring/alertmanager.yml`.

## 9. Check after start

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml ps
curl -fsS https://inventory.example.com/healthz
```

Then sign in with the admin account, create a warehouse, a product, receive stock, create an
order, and move it through processing, shipment and delivery. Watch the notification
register to confirm the Kafka flow.

## Still open before a public launch

- Alert delivery (webhook, email, Slack) in `alertmanager.yml`, plus log collection.
- Access tokens stay valid until they expire (8h default); logout revokes the refresh
token only. Shorten `JWT_TTL` or add a token deny-list if you need instant access revoke.
- Email/SMS notification channels (in-app notifications only today).
- Scale the gateway rate limiter with a shared store if you run more than one gateway.
- The outbox relay provides at-least-once delivery. A duplicate is possible if a row is
  published but the status update fails, or if several instances relay the same row.
  Consumers deduplicate on the event id. The inventory event consumer does not store
  processed ids, so a duplicate `ReservationExpired` is harmless through the idempotent
  cancel logic only.
