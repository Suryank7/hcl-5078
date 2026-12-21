# Invento — Enterprise Inventory & Order Management

A microservices application for product catalogue, multi-warehouse stock, atomic stock
reservations and the full order lifecycle. It is based on the attached specification
(`Enterprise_Inventory_and_Order_Management_Specification_Final.pdf`).

Core rule: **an order is CONFIRMED only after every requested line is reserved.** A
failed reservation stores the order as REJECTED and returns HTTP 409. Stock can never go
negative and a reservation is all-or-nothing.

## Versions

| Component | Version |
| --- | --- |
| Java | 21 (LTS, tested with Temurin 21.0.13) |
| Spring Boot | 3.3.5 |
| Spring Cloud | 2023.0.3 (BOM imported) |
| MySQL | 8.4 |
| Kafka | 3.7 (KRaft mode) |
| Node.js | 22 |
| React / TypeScript | 18 / 5.7 |
| Vite | 6 |
| Maven | 3.9 |

## Repository layout

```
backend/
  platform-commons/      shared error contract, JWT filter, correlation id, internal key filter
  eureka-server/         service registry (8761)
  api-gateway/           single public entry point (8080)
  auth-service/          users, roles, JWT issuance (8081)
  catalog-service/       products, categories, suppliers (8082)
  inventory-service/     warehouses, balances, movements, reservations (8083)
  order-service/         orders, state machine, fulfilment (8084)
  notification-service/  Kafka consumers, in-app notifications (8085)
frontend/                React + TypeScript operations console
infrastructure/          MySQL schema init for the local stack
docs/                    audit, architecture, API, deployment, traceability, final report
postman/                 API collection for manual verification
```

## Run with Docker Compose

Requirements: Docker Desktop (or Docker Engine with Compose v2).

```bash
cp .env.example .env          # then replace every placeholder value
# build the 8 jars once, then the shared base image the services use
(cd backend && mvn -B -DskipTests package && docker build -f Dockerfile.base -t invento-base:latest .)
docker compose up --build          # run from the repository root so .env is read
```

Then open:

- Console: http://localhost:5173
- Gateway: http://localhost:8080
- Eureka dashboard: http://localhost:8761

Startup order is handled by `depends_on` plus Eureka retries. Docker does not compile the
services: it copies the jars from `backend/*/target` into images based on `invento-base:latest`,
so the JRE layers are stored once. Run the `mvn` and `docker build -f Dockerfile.base` steps
again after a code change. For the frontend, run `(cd frontend && npm ci && npm run build)` first:
its image only copies `dist` into nginx.

> Status: the Compose stack was started and verified on 15 December 2026 with the
> production overlay (`docker-compose.prod.yml`). All 10 containers reported healthy, and
> login, order lifecycle and the Kafka notification flow worked over HTTPS.

## Run locally without Docker

1. Start MySQL 8 and create the five schemas (`infrastructure/mysql/init/01-create-schemas.sql`).
2. Optional: start Kafka on `localhost:9092`, or set `KAFKA_EVENTS_ENABLED=false` and
   `KAFKA_CONSUMER_ENABLED=false` to run the HTTP flows only.
3. Build once:

```bash
cd backend
mvn -B -ntp clean install -DskipTests
```

4. Start each service (separate terminals), in this order:

```bash
java -jar backend/eureka-server/target/eureka-server-1.0.0-SNAPSHOT.jar
java -jar backend/auth-service/target/auth-service-1.0.0-SNAPSHOT.jar
java -jar backend/catalog-service/target/catalog-service-1.0.0-SNAPSHOT.jar
java -jar backend/inventory-service/target/inventory-service-1.0.0-SNAPSHOT.jar
java -jar backend/order-service/target/order-service-1.0.0-SNAPSHOT.jar
java -jar backend/notification-service/target/notification-service-1.0.0-SNAPSHOT.jar
java -jar backend/api-gateway/target/api-gateway-1.0.0-SNAPSHOT.jar
```

Environment variables per service: `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`,
`DB_NAME`, `EUREKA_SERVER_URL`, `JWT_SECRET`, `JWT_ISSUER`, `INTERNAL_API_KEY`,
`KAFKA_BOOTSTRAP_SERVERS`, `FRONTEND_ORIGIN`.

Database schema is created by Flyway on first start (`db/migration/V1__*.sql`).

5. Frontend:

```bash
cd frontend
npm install
npm run dev      # http://127.0.0.1:5173, proxies /api to the gateway
```

## Development users

`auth-service` seeds these accounts on first start only when `DEMO_USERS_ENABLED=true` is set
(and only when no users exist):

| Username | Password | Role | Powers |
| --- | --- | --- | --- |
| `admin` | `Admin@12345` | ADMIN | everything, including user management |
| `inventory.manager` | `Inventory@12345` | INVENTORY_MANAGER | receipts, adjustments, reservations |
| `order.manager` | `Order@12345` | ORDER_MANAGER | create, process, cancel, fulfil orders |
| `viewer` | `Viewer@12345` | VIEWER | read-only |

For a real deployment, leave `DEMO_USERS_ENABLED` unset and set `ADMIN_PASSWORD` instead.
The service then creates one admin account with that password on first start; remove the
variable after that. Passwords are stored as BCrypt hashes; plaintext passwords are never stored.
`docs/production.md` lists the remaining host steps: TLS, secrets, backups and one database
user per schema.

## Console design

The React console follows `Enterprise_Inventory_Frontend_Design_Specification.pdf`: a dark
ink frame with monospace micro-labels, register screens with record counts and CSV export,
`DETAILS / RELATED RECORDS` tabs, stat strips, an operational trend chart built from
movement counts, and the order state-machine trail on the order detail screen. Every value
on screen comes from an API.

## Tests

```bash
cd backend && mvn -B -ntp test     # 33 tests: unit, API and integration (H2)
cd frontend && npm run typecheck && npm run build
node postman/order-flow-check.mjs  # live order flow, 409 conflict, idempotency (19 checks)
```

The backend test suite includes the mandatory concurrency scenario: 5 available units,
two simultaneous requests for 4 and 3 units. Exactly one reservation succeeds, the other
receives `409 INSUFFICIENT_STOCK`, and the balance never goes negative.

`postman/order-flow-check.mjs` is an HTTP script for a running local stack (no Docker). It
logs in, receives stock, creates an order and checks `CONFIRMED` plus the reservation,
then an over-large order for the 409 `INSUFFICIENT_STOCK` case, an idempotent replay, and
the cancel/release path. It needs the auth, catalog, inventory and order services; edit the
four base URLs at the top if your ports differ.

## API

Base path `/api/v1` through the gateway. OpenAPI UI per service:
`http://localhost:8081/swagger-ui.html` (auth), 8082 (catalog), 8083 (inventory),
8084 (orders). See `docs/api.md` and the Postman collection in `postman/`.

Internal endpoints under `/api/v1/internal/**` are **not routed by the gateway** and
require the shared `X-Internal-Key`. Release and fulfil are idempotent; create order is
idempotent through the `Idempotency-Key` header and a database unique constraint.

## Documentation

- `docs/phase-0-audit.md` — specification audit, service matrix, risks, roadmap
- `docs/architecture.md` — design decisions, reliability, security, limitations
- `docs/api.md` — endpoint catalogue and examples
- `docs/deployment.md` — deployment and troubleshooting
- `docs/traceability.md` — requirement → implementation → test matrix
- `docs/final-report.md` — what is done, tested, partial or not implemented

## Production features

- Transactional outbox with retry and a dead-letter topic (order and inventory events).
- Order compensation and a reconciliation job for failed order writes and expired reservations.
- Refresh tokens with rotation and revocation; automatic order cancel on reservation expiry.
- Gateway and nginx rate limiting, basic WAF rules and a 1 MB request body limit.
- Prometheus metrics and alert rules (`monitoring` profile), daily MySQL backups (`backup` profile).
- One database user per service schema.
- Rule-based insights: demand forecast, warehouse allocation and anomaly detection
  under `Engagement → Insights` (`/api/v1/insights/**`).

## Known gaps

Still open: alert delivery channel, instant access-token revocation (logout revokes the
refresh token only), email/SMS channels, end-to-end browser tests and log collection.
Details are in `docs/final-report.md` and `docs/production.md`.

## December 2026 updates

- Frontend branding changed from Invento to Nexus.
- Added standalone pages for demand forecasting, warehouse allocation, reservation expiry,
  inventory anomalies and reservation detail, plus matching routes.
- Added a control on the Inventory Anomalies page to update an anomaly review status through
  the existing PATCH endpoint and refetch the counts.
- Added real (demo-labelled) WAPE and anomaly review count endpoints backed by Flyway
  migrations `V3__demand_history.sql` and `V4__anomaly_review.sql`.
- Added Playwright functional tests (8 passing) and visual regression baselines.
- Verified: `npm run typecheck`, `npm run build`, frontend Docker image rebuild and
  container restart, and the anomaly status update end to end in the browser.
