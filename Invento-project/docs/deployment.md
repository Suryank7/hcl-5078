# Deployment guide

## Prerequisites

Docker Desktop (Compose v2) for the container path, or Java 21, Maven 3.9, Node 22 and
MySQL 8 for the local path. Kafka 3.9 (`apache/kafka`) for the notification flow.

## Container deployment

```bash
cp .env.example .env
# edit .env: set MYSQL_ROOT_PASSWORD, DB_PASSWORD, JWT_SECRET (32+ chars), INTERNAL_API_KEY
# 1. jars and the shared base image (Maven runs on the host, not in Docker)
(cd backend && mvn -B -DskipTests package && docker build -f Dockerfile.base -t invento-base:latest .)
# 2. the stack
docker compose up --build
```

Every service image starts from `invento-base:latest` and adds only its jar, so the JRE
layers are stored one time on disk.

| URL | Purpose |
| --- | --- |
| http://localhost:5173 | React console (nginx, proxies /api to the gateway) |
| http://localhost:8080 | API gateway |
| http://localhost:8761 | Eureka dashboard |
| http://localhost:8081/swagger-ui.html | Auth API docs (also 8082/8083/8084) |
| localhost:13306 / localhost:9092 | MySQL / Kafka (local only; 13306 avoids a host MySQL on 3306) |

The MySQL init script creates `inventory_auth`, `inventory_catalog`, `inventory_stock`,
`inventory_orders`, `inventory_notifications` and grants the application user access.
Flyway then creates the tables in each schema.

### Build only one service image

```bash
(cd backend && mvn -B -ntp -DskipTests -pl inventory-service -am package)
docker build --build-arg MODULE=inventory-service -t invento/inventory-service backend
```

### Startup sequence

1. MySQL healthy (healthcheck on `mysqladmin ping`).
2. Kafka up (topic auto-creation is on for local use).
3. Eureka up; services retry registration until it answers.
4. Auth, Catalog, Inventory, Order, Notification register.
5. Gateway resolves `lb://SERVICE-NAME` through Eureka.
6. Frontend served by nginx with `/api` proxied to the gateway.

If the gateway returns 503, Eureka has no healthy instance yet: open the Eureka dashboard
and check `AUTH-SERVICE`, `CATALOG-SERVICE`, `INVENTORY-SERVICE`, `ORDER-SERVICE`,
`NOTIFICATION-SERVICE`.

## Environment variables

| Name | Used by | Notes |
| --- | --- | --- |
| `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD` | all services | |
| `DB_NAME` | all services | one schema per service |
| `EUREKA_SERVER_URL` | gateway + services | |
| `JWT_SECRET` | all services | 32+ bytes, identical everywhere |
| `JWT_ISSUER` | all services | default `inventory-auth` |
| `JWT_TTL` | auth | ISO-8601 duration, default `PT8H` |
| `INTERNAL_API_KEY` | catalog, inventory, order | shared service key |
| `KAFKA_BOOTSTRAP_SERVERS` | inventory, order, notification | |
| `KAFKA_EVENTS_ENABLED` | inventory, order | set false to run without a broker |
| `KAFKA_CONSUMER_ENABLED` | notification | set false to disable consumers |
| `RESERVATION_TTL` | inventory | default `PT2H` |
| `RESERVATION_EXPIRY_ENABLED` | inventory | default true |
| `FRONTEND_ORIGIN` | all services | CORS allow-list |
| `VITE_API_BASE_URL` | frontend build | empty = relative `/api` via nginx |

Never commit `.env`. Rotate `JWT_SECRET` and `INTERNAL_API_KEY` per environment.

## Production notes (not verified here)

- Terminate TLS at the edge; keep Eureka, MySQL and Kafka on a private network.
- Use one MySQL user per schema with access only to its own schema.
- Replace the Compose MySQL credentials with a managed database and enable backups.
- Use managed secrets instead of `.env` files.
- Scale stateless services; the reservation logic already relies on the database, not on
  instance memory.
- Add the transactional outbox before calling the event flow production-ready.
- The demo users seeded by `auth-service` must be disabled or removed.

## Troubleshooting

| Symptom | Likely cause | Action |
| --- | --- | --- |
| Service exits at start with `Unknown database` | Schema missing | Run the MySQL init script; Flyway does not create the schema itself |
| Flyway error on start | Old schema or wrong user | Inspect the service log; re-create the schema for a clean start |
| `401 UNAUTHENTICATED` for a valid token | Different `JWT_SECRET` between auth and the target service | Use the same secret everywhere |
| `403 FORBIDDEN` | Role lacks the authority | Check the token authorities (`/api/v1/auth/me`) and the role matrix |
| Gateway 503 | No service instance in Eureka | Check Eureka dashboard and service health |
| Order stays `PENDING_STOCK` | Inventory call failed | Check inventory logs and the reservation table; the client retries with the same idempotency key |
| `409 INSUFFICIENT_STOCK` with odd numbers | Stock already reserved by another order | Check `/api/v1/inventory/{productId}/availability` and `/api/v1/reservations?status=ACTIVE` |
| No notifications | Kafka not reachable or consumers disabled | Check `KAFKA_CONSUMER_ENABLED`, broker health, consumer logs |
| Duplicate notifications | Should not happen | `source_event_id` is unique; inspect the consumer log if it does |
| Stock changed twice | Should not happen | Verify idempotency keys and reservation status; release/fulfil are row-locked |
| Frontend shows `Failed to fetch` | Wrong base URL or gateway down | Check `VITE_API_BASE_URL` and the gateway on 8080 |
| CORS error in the browser | Origin not allowed | Set `FRONTEND_ORIGIN` to the exact console URL |

### Verification order

1. `curl localhost:8081/actuator/health` … 8085, and `localhost:8761`.
2. Log in through the gateway: `POST /api/v1/auth/login`.
3. Create warehouse → product → receipt → availability.
4. Create order → inspect status and reservation.
5. Cancel or process/fulfil and re-check availability and movement history.
