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

The initial script grants one application user access to all five schemas. For production,
create one user per schema:

```sql
CREATE USER 'auth_app'@'%' IDENTIFIED BY '...';
GRANT SELECT, INSERT, UPDATE, DELETE ON inventory_auth.* TO 'auth_app'@'%';
-- repeat for catalog_app/inventory_catalog, stock_app/inventory_stock,
-- orders_app/inventory_orders and notify_app/inventory_notifications
```

Then give each service its own credentials. The current compose file uses one shared user,
so this step needs a small change to `x-service-env` and to the MySQL init script.

## 6. Backups

`infrastructure/mysql/backup.sh` dumps all five schemas to compressed files and deletes
files older than `KEEP_DAYS` (default 14).

```bash
MYSQL_ROOT_PASSWORD=... BACKUP_DIR=/srv/invento/backups ./infrastructure/mysql/backup.sh
```

Add it to cron, and copy the files off the host. Test a restore on a spare schema before
you rely on it:

```bash
gunzip -c backups/inventory_stock_*.sql.gz | docker compose exec -T mysql mysql -uroot -p
```

## 7. Network

The production overlay removes the host ports for MySQL, Kafka, Eureka, the gateway and
the services. Only ports 80 and 443 stay open. Keep the host firewall closed for the rest.

## 8. Check after start

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml ps
curl -fsS https://inventory.example.com/healthz
```

Then sign in with the admin account, create a warehouse, a product, receive stock, create an
order, and move it through processing, shipment and delivery. Watch the notification
register to confirm the Kafka flow.

## Still open before a public launch

- Rate limiting and a web application firewall at the edge.
- Refresh tokens and token revocation; sign-out is client-side only.
- A transactional outbox so an event cannot be lost between commit and publish.
- Reconciliation for a reservation whose order write failed.
- Monitoring, log collection and an alert on service health.
