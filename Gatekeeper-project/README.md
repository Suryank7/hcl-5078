# Gatekeeper — API Control Plane

Gatekeeper is a multi-tenant API gateway and management platform. It has three Spring Boot microservices, a React frontend, and a Docker Compose deployment that publishes only one HTTP port.

Users manage API routes in the control plane. The gateway applies those routes at runtime, proxies traffic to upstream services, limits request rates, and publishes access events. The analytics service stores those events in MongoDB and exposes usage reports.

> This README does not list login credentials. Credentials are provisioned at runtime through environment variables and the platform admin API. See [Security and accounts](#security-and-accounts).

---

## Table of contents

1. [Architecture](#architecture)
2. [Technology stack](#technology-stack)
3. [Repository layout](#repository-layout)
4. [Services in detail](#services-in-detail)
5. [Data model](#data-model)
6. [Event flows](#event-flows)
7. [Frontend](#frontend)
8. [Deployment](#deployment)
9. [Environment variables](#environment-variables)
10. [Local development](#local-development)
11. [Testing](#testing)
12. [Operations and troubleshooting](#operations-and-troubleshooting)
13. [Security and accounts](#security-and-accounts)
14. [Known limits](#known-limits)
15. [Related documentation](#related-documentation)

---

## Architecture

```
                               Browser (React SPA)
                                       |
                                       v
                         +--------------------------+
                         |   frontend (Nginx)       |
                         |   host port 8088 -> 8080 |
                         +--------------------------+
                           |          |           |
              /backend/management  /backend/gateway  /backend/analytics
                           |          |           |
                           v          v           v
                +----------------+  +----------------+  +------------------+
                | api-management |  | smart-gateway  |  | analytics-service|
                |    :8081       |  |     :8080      |  |      :8082       |
                +----------------+  +----------------+  +------------------+
                   |       ^              |       |             ^
                   |       | HTTP GET       |       |             |
                   |       | active routes  |       |             |
                   |       +--------------+       |             |
                   |                              |             |
                   v                              v             |
              +---------+                  +-----------+        |
              |  MySQL  |                  |   Redis   |        |
              +---------+                  +-----------+        |
                   |                                           |
                   | Kafka: gateway-configuration-events       |
                   +--------------------+----------------------+
                                        |
                                   +---------+
                                   |  Kafka  |
                                   +---------+
                                        |
                     Kafka: gateway-access-events  --->  MongoDB
```

Request flow summary:

- The browser calls the same-origin path `/backend/...`. Nginx strips the prefix and forwards to the correct service.
- `api-management-service` owns users, organizations, routes, version history, and audit records in MySQL. It publishes route and organization change events to Kafka.
- `smart-gateway-service` loads active routes from the management API at startup. It refreshes its route table when it receives a Kafka configuration event. It proxies matched requests, applies rate limits and header rules, and publishes one access event per request.
- `analytics-service` consumes access events from Kafka, stores them in MongoDB, and serves analytics queries protected by JWT.

---

## Technology stack

| Area | Technology |
|---|---|
| Backend language | Java 27 |
| Backend framework | Spring Boot 4.2.0 (Spring MVC, Spring Security, OAuth2 Resource Server) |
| Management data | MySQL 8.0, Hibernate/JPA, Flyway migrations |
| Analytics data | MongoDB 8.0 (Spring Data MongoDB) |
| Messaging | Apache Kafka 4.4.0 (KRaft mode, single node) |
| Rate limiting cache | Redis 8 (Alpine) |
| Frontend | React 19, TypeScript ~7, Vite 8, React Router 7 |
| Frontend data/state | TanStack Query 5, Axios, React Hook Form, Zod |
| Charts and icons | Recharts, Lucide React |
| Frontend tests | Vitest, Testing Library, Playwright |
| Reverse proxy | Nginx (unprivileged image) |
| Packaging | Docker, Docker Compose |

---

## Repository layout

```
.
├── README.md                      This file
├── compose.yaml                   Local development infrastructure only
├── api-management-service/        Control plane service (port 8081)
├── smart-gateway-service/         API gateway service (port 8080)
├── analytics-service/             Analytics and reporting service (port 8082)
├── frontend/                      React SPA, tests, E2E, design docs
└── deployment/
    ├── docker-compose.prod.yml    Production-like stack
    ├── .env.example               Sanitized environment template
    ├── docker/                    Backend and frontend Dockerfiles
    ├── nginx/nginx.conf           SPA, reverse proxy, security headers
    ├── mongo/init.js              MongoDB app user and indexes
    ├── scripts/                   Env generation, backup, restore, secret scan
    └── docs/                      Deployment, security, backup, troubleshooting
```

Each service is a Maven project with its own `pom.xml` and Maven wrapper (`./mvnw`). The management service uses Flyway migrations under `src/main/resources/db/migration`.

---

## Services in detail

### 1. API Management Service (`api-management-service`)

Base port: `8081`. It is the control plane and the only writer to MySQL.

#### Authentication

- `POST /api/auth/login` accepts `{ "username", "password" }`.
- Passwords are stored as BCrypt hashes.
- Login fails with `401` for an unknown user, wrong password, or disabled user.
- Login fails with `403` when the user belongs to an organization that is not `ACTIVE`.
- On success it returns a JWT (HS256), token type, expiry, role, and organization ID.
- JWT claims: `iss` (`gatekeeper-api-management`), `sub` (username), `iat`, `exp`, `role`, and `organizationId` for tenant users.
- Token lifetime is set by `GATEKEEPER_JWT_EXPIRATION_SECONDS` (default 3600 seconds).

#### Authorization

Spring Security is stateless. Roles are mapped from the JWT `role` claim to `ROLE_<role>`.

| Endpoint group | Required role |
|---|---|
| `/health`, `/api/auth/login` | Public |
| `/api/platform/**` | `PLATFORM_ADMIN` |
| `/api/tenant/**` | `TENANT_ADMIN` |
| `/api/gateway/**` | `GATEWAY_SERVICE` |
| Any other endpoint | Authenticated user |

#### Platform endpoints

`/api/platform/organizations`

| Method | Path | Description |
|---|---|---|
| `POST` | `/` | Create an organization. It starts in `PENDING` status. |
| `GET` | `/` | List all organizations except soft-deleted ones. |
| `GET` | `/{id}` | Get one organization. |
| `PUT` | `/{id}` | Update name and slug. |
| `PATCH` | `/{id}/status` | Change status to `PENDING`, `ACTIVE`, or `SUSPENDED`. `DELETED` is rejected here. |
| `DELETE` | `/{id}` | Soft-delete the organization (`DELETED`, sets `deleted_at`). |
| `POST` | `/{organizationId}/tenant-admin` | Create the tenant admin for the organization. |
| `GET` | `/{organizationId}/tenant-admin` | Get the tenant admin. |
| `PUT` | `/{organizationId}/tenant-admin` | Update username, password, and enabled flag. |
| `DELETE` | `/{organizationId}/tenant-admin` | Delete the tenant admin. |

Rules:

- Organization name and slug are unique (case-insensitive check in the service).
- An organization can have only one tenant admin. A second create returns `409`.
- Usernames are unique across all users.
- Organization status changes publish Kafka configuration events (`ORGANIZATION_ACTIVE`, `ORGANIZATION_SUSPENDED`, etc.) so the gateway refreshes its routes. Only routes of `ACTIVE` organizations are served by the gateway.

#### Tenant organization endpoints

`/api/tenant/organization`

| Method | Path | Description |
|---|---|---|
| `GET` | `/` | Get the signed-in tenant's organization. |
| `PUT` | `/` | Update the tenant's own organization name. |

The slug cannot be changed through this endpoint.

#### Tenant route endpoints

`/api/tenant`

| Method | Path | Description |
|---|---|---|
| `POST` | `/routes` | Create a route (`201`). |
| `GET` | `/routes` | List routes for the signed-in tenant. |
| `GET` | `/routes/{id}` | Get one route owned by the tenant. |
| `PUT` | `/routes/{id}` | Update a route; `routeId` cannot change. |
| `PATCH` | `/routes/{id}/status` | Activate or deactivate a route. |
| `DELETE` | `/routes/{id}` | Delete a route (`204`). Its version history is kept. |
| `GET` | `/route-versions/{routeId}` | Version history for a route ID (newest first). |
| `GET` | `/audit-records` | Audit records for the tenant organization (newest first). |

Route fields:

| Field | Meaning |
|---|---|
| `routeId` | Tenant-unique route key. Cannot change after create. |
| `name` | Display name. |
| `pathPattern` | Public path handled by the gateway. Must start with `/<organization-slug>/`. |
| `targetBaseUrl` | Upstream base URL. Must be a valid `http` or `https` URL. |
| `targetPathPrefix` | Upstream path prefix. Must start with `/`. |
| `requestsPerMinute` | Optional rate limit per client IP. `null` means no rate limit. |
| `responseTimeoutMs` | Upstream response timeout in milliseconds. |
| `idempotencyEnabled` | Stored and passed to the gateway. The gateway currently has a placeholder for POST idempotency. |
| `active` | Inactive routes are stored but are not served. |
| `allowedMethods` | Set of HTTP methods (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD`, `OPTIONS`). |
| `headerRules` | Request/response header add or remove rules. `ADD` requires a value. |

Validation rules and behavior:

- `pathPattern` must start with the tenant prefix `/<organization-slug>/`. When a user from another tenant sees an error like `pathPattern must start with the tenant prefix /org-slug/`, the user is signed in to a different organization than the path prefix.
- `targetPathPrefix` must start with `/`.
- `targetBaseUrl` must use `http` or `https`.
- Header rule direction must be `REQUEST` or `RESPONSE`; action must be `ADD` or `REMOVE`.
- A duplicate `routeId` in the same organization returns `409`.
- Route configuration versions are per organization and route ID. Every create, update, status change, and delete creates a version row with a JSON snapshot and change type (`CREATED`, `UPDATED`, `ACTIVATED`, `DEACTIVATED`, `DELETED`).
- Deleting a route removes it from the active route table, but version history is kept. Creating a route again with the same `routeId` starts at the next version number after the highest existing version.
- Creating a route publishes `CREATED`; updates publish `UPDATED`; status changes publish `ACTIVATED` or `DEACTIVATED`; deletes publish `DELETED`. Events go to `GATEKEEPER_CONFIGURATION_TOPIC`.
- Audit records store actor, action, resource type and ID, duration, result, details, and timestamp.

#### Gateway configuration endpoint

- `GET /api/gateway/routes` returns all active routes for active organizations. It requires the `GATEWAY_SERVICE` role. The gateway calls this at startup and after each configuration event.

#### Health

- `GET /health` is public and returns service status, database status, and timestamp.

#### Flyway migrations

| File | Purpose |
|---|---|
| `V1__create_api_management_schema.sql` | Creates all management tables, constraints, and indexes. |
| `V2__seed_management_roles.sql` | Seeds roles `PLATFORM_ADMIN`, `TENANT_ADMIN`, `GATEWAY_SERVICE`. |
| `V3__seed_platform_accounts.sql` | Seeds system accounts for platform admin and gateway service with password hashes. |

`BootstrapCredentialInitializer` can rotate the seeded system account passwords from environment variables when `GATEKEEPER_BOOTSTRAP_ROTATE_CREDENTIALS=true`. No credentials are stored in this README.

#### Kafka publishing

- Configuration events go to `${GATEKEEPER_CONFIGURATION_TOPIC}` (default `gateway-configuration-events`).
- Producer acknowledgements are `all`.
- Event payload is a `GatewayConfigurationChange` with change type, organization ID, route ID, and version.

---

### 2. Smart Gateway Service (`smart-gateway-service`)

Base port: `8080`. It is the runtime data plane.

#### Startup and configuration refresh

- On startup, `GatewayConfigurationLoader` logs in to the management API with the gateway service account, fetches active routes, and loads them into `RouteRegistry`.
- `ConfigurationEventConsumer` listens to `${GATEKEEPER_CONFIGURATION_TOPIC}` with group `${GATEKEEPER_CONFIGURATION_GROUP}`. Each event triggers a full route refresh. Delivery can take a few seconds.
- `RouteRegistry` compiles route patterns with Spring `PathPattern`, sorts by specificity, and serves matching routes atomically.

#### Request handling

All unmatched paths are received by `GatewayController` (`/**`) and passed to `GatewayService`.

1. **Correlation ID:** Reuse the incoming `X-Correlation-ID` header or generate a UUID. The gateway returns it on the response.
2. **Route match:** Find the first active route whose `pathPattern` matches the request path. If none, return `404` with outcome `ROUTE_NOT_FOUND`.
3. **Method check:** If the HTTP method is not in `allowedMethods`, return `405` with an `Allow` header and outcome `METHOD_NOT_ALLOWED`.
4. **Rate limit:** If `requestsPerMinute` is set, check Redis with an atomic Lua script (`INCR` and `EXPIRE`, 60-second window). The key is `gateway:rate:<organizationId>:<routeId>:<clientIp>`. If Redis is unavailable, return `503` (outcome `POLICY_ERROR`). If over the limit, return `429` with `Retry-After` and outcome `RATE_LIMITED`.
5. **Idempotency:** If enabled for `POST`, the current code has a placeholder and does not yet enforce idempotency.
6. **Proxy:** Build the upstream URL from `targetBaseUrl`, `targetPathPrefix`, the unmatched remainder of the request path, and the query string. Remove hop-by-hop headers. Apply `REQUEST` header rules (`ADD` replaces the value; `REMOVE` deletes it). Send the request with the route timeout (default 30000 ms if unset). Redirects are not followed.
7. **Response:** Copy upstream headers, drop hop-by-hop headers, apply `RESPONSE` header rules, add rate limit headers (`X-RateLimit-Limit`, `X-RateLimit-Remaining`) when a limit is set, and set `X-Correlation-ID`.
8. **Errors:** Timeout gives `504` (`UPSTREAM_TIMEOUT`). Connection or I/O failure gives `502` (`UPSTREAM_ERROR`). Error bodies are JSON with status, message, correlation ID, and timestamp.
9. **Access event:** Every handled request publishes an access event asynchronously to Kafka, including errors and unmatched requests. The event carries event ID, schema version `1.0`, time, correlation ID, organization/route/version, method, path, status, outcome, rate-limit flag, duration, and rate-limit counters.

#### Health

- `GET /health` is public.

#### Security

The gateway service uses Spring Security and has a REST client for the management API. It authenticates to the management service with the configured gateway service username and password to fetch active routes.

---

### 3. Analytics Service (`analytics-service`)

Base port: `8082`. It stores access events and serves analytics.

#### Access event consumption

- `AccessEventConsumer` listens to `${GATEKEEPER_ACCESS_EVENTS_TOPIC}` (default `gateway-access-events`) using group `GATEKEEPER_ANALYTICS_GROUP` (default `analytics-access-events`).
- Invalid JSON and events missing required fields (`eventId`, `occurredAt`, `responseStatus`, valid `durationMs`, `schemaVersion`) are ignored and logged.
- Stored events are deduplicated by unique `eventId`. Duplicate key errors are logged at debug level and ignored.

#### Collection: `access_events`

Fields: `eventId` (unique), `schemaVersion`, `occurredAt`, `correlationId`, `organizationId`, `routeId`, `routeName`, `configurationVersion`, `requestMethod`, `routePath`, `responseStatus`, `outcome`, `rateLimited`, `durationMs`, `rateLimitLimit`, `rateLimitRemaining`.

Indexes:

- `eventId` — unique.
- `organizationId, occurredAt (desc)`.
- `organizationId, routeId, occurredAt (desc)`.

Auto-index creation is off by default in production. The deployment init script creates the indexes and the least-privilege MongoDB application user.

#### Tenant analytics endpoints

All paths are under `/api/analytics` and require a valid JWT. `TENANT_ADMIN` and `PLATFORM_ADMIN` are allowed. A tenant admin is forced to their own `organizationId` from the JWT; passing another organization ID returns `403`. A platform admin must pass `organizationId` explicitly, otherwise the request returns `400`.

| Method | Path | Description |
|---|---|---|
| `GET` | `/summary` | Totals: requests, success, failed, client/server errors, rate limited, average latency, success rate, error rate. |
| `GET` | `/routes` | Per-route totals and average latency. |
| `GET` | `/status-codes` | Counts by HTTP status code. |
| `GET` | `/timeseries` | Bucketed counts; `interval` is `hour` (default) or `day`. |
| `GET` | `/requests` | Paginated usage events. Filters: `from`, `to`, `routeId`, `method`, `status`, `outcome`, `rateLimited`, `page` (default 0), `size` (default 20). |
| `GET` | `/requests/{eventId}` | One stored event. |

All endpoints accept optional `from` and `to` ISO-8601 timestamps.

#### Platform analytics endpoint

- `GET /api/platform/analytics/organizations` requires `PLATFORM_ADMIN`. It returns per-organization totals and average latency, with optional `from` and `to`.

#### Health

- `GET /health` is public.

#### Security

JWT validation uses the same `GATEKEEPER_JWT_SECRET` and HS256 as the management service. `GATEWAY_SERVICE` tokens cannot access the analytics dashboards.

---

## Data model

### MySQL (`gatekeeper_management`)

| Table | Key fields / constraints |
|---|---|
| `organizations` | `id`, unique `name`, unique `slug`, `status` (`PENDING`, `ACTIVE`, `SUSPENDED`, `DELETED`), timestamps, `deleted_at`. |
| `roles` | `id`, unique `name`. |
| `management_users` | `id`, `organization_id` (nullable, unique so one admin per organization), `role_id`, unique `username`, `password_hash`, `enabled`, timestamps. |
| `api_routes` | `id`, `organization_id`, `route_id`, `name`, `path_pattern`, `target_base_url`, `target_path_prefix`, `requests_per_minute`, `response_timeout_ms`, `idempotency_enabled`, `active`, `configuration_version`, timestamps. Unique (`organization_id`, `route_id`). |
| `route_allowed_methods` | Composite key (`route_pk`, `http_method`), cascade delete with route. |
| `route_header_rules` | `direction`, `action`, `header_name`, `header_value`, timestamps, cascade delete with route. |
| `route_configuration_versions` | `organization_id`, `route_id`, `version_number`, `change_type`, JSON `configuration_snapshot`, `created_at`. Unique (`organization_id`, `route_id`, `version_number`). |
| `control_plane_audit_records` | `organization_id`, `actor`, `action`, `resource_type`, `resource_id`, `correlation_id`, `duration_ms`, `result`, `details`, `created_at`. |

Hibernate uses `ddl-auto=validate`. Flyway manages schema changes.

### MongoDB (`gatekeeper_analytics`)

- Collection: `access_events` (see the analytics section above).

---

## Event flows

1. **Route/configuration change:** Tenant creates, edits, toggles, or deletes a route; or platform admin changes an organization's status. The management service saves the change to MySQL and publishes a `GatewayConfigurationChange` to `gateway-configuration-events`. The gateway consumes it, logs in as the gateway service, fetches active routes from `/api/gateway/routes`, and replaces its route registry.
2. **Gateway request:** A client calls a public route path through the gateway. The gateway proxies the request and publishes an `AccessEvent` to `gateway-access-events`.
3. **Analytics ingestion:** The analytics service consumes the event, validates it, and saves it to MongoDB.
4. **Analytics query:** The frontend calls the analytics service with the user's JWT. Tenant users see their own organization only; platform admins see aggregated data across organizations.

Kafka topics default to one partition, so ordering per topic is preserved. The gateway and analytics services ignore malformed events.

---

## Frontend

The frontend is a single-page React app served by Nginx. It uses same-origin API bases:

- `/backend/management` → API management service
- `/backend/gateway` → smart gateway service
- `/backend/analytics` → analytics service

In development, Vite proxies these prefixes to `localhost:8081`, `8080`, and `8082` and strips the prefix. In production, Nginx does the same.

### Routes and pages

| Path | Page | Purpose |
|---|---|---|
| `/sign-in` | Sign in | Username and password login. |
| `/sign-up` | Sign up info | Explains that self-registration is disabled; accounts are provisioned by an admin. |
| `/` | Overview | Tenant summary or platform summary with live metrics and service health. |
| `/routes` | Route registry | List, filter, activate/deactivate, delete, and open routes. |
| `/routes/new` | New route | Create form with validation preview, HTTP methods, header rules. |
| `/routes/:id` | Route details | Configuration, state, version history, audit information. |
| `/routes/:id/edit` | Edit route | Edit a route; `routeId` is read-only. |
| `/analytics` | Analytics overview | Summary metrics, request trend, route breakdown, status codes. |
| `/analytics/requests` | Usage explorer | Paginated events with filters; links to request details. |
| `/analytics/requests/:eventId` | Request details | Full details of one access event. |
| `/services` | Services | Live health of gateway, management, and analytics services. |

### Auth and session behavior

- Login calls the management login API and keeps the JWT and user data in React memory only.
- The Axios client adds the `Authorization: Bearer <token>` header.
- A `401` response triggers logout and clears the session.
- Because the token is not persisted, a full page reload or a direct URL load logs the user out. In-app navigation keeps the session.
- `ProtectedRoute` redirects unauthenticated users to `/sign-in`.

### Role-specific UI

- `TENANT_ADMIN` sees tenant overview, route management, tenant analytics, usage explorer, request details, and services.
- `PLATFORM_ADMIN` sees platform overview, aggregated analytics, usage explorer, request details, and services. Route registry shows a permission message instead of tenant routes.
- The sidebar shows Workspace links (Overview, API Routes, Analytics, Services), a dark-mode button, the signed-in user, and a sign-out button.
- Platform administration (organizations and tenant admins) is available through the management API. The frontend does not currently include a platform organization management page.

### UI behavior and styles

- Global app zoom is 0.7 via `--app-zoom: 0.7` and `html { zoom: var(--app-zoom) }`.
- Sidebar height uses `calc(100vh / var(--app-zoom))` so it reaches the bottom under the zoom setting.
- Dark mode toggles `data-theme="dark"` on the HTML element and saves the choice in `localStorage` under `gatekeeper-theme`. It is applied before first render in `main.tsx`.
- Responsive rules adjust the sidebar and theme button for mobile layouts.
- The login page does not scroll.

### Frontend structure

- `src/app/` — app shell, router, providers.
- `src/api/` — Axios clients, API base paths, route API.
- `src/features/auth/` — auth context, protected route.
- `src/features/services/` — service registry and health hooks.
- `src/layouts/` — AppShell, Sidebar, Topbar.
- `src/pages/` — auth, overview, routes, analytics, services.
- `src/components/common/` — shared UI components.
- `src/styles/` — tokens, base, layout, components, pages, responsive.

---

## Deployment

The production-like package is in `deployment/`. Only the frontend Nginx port is published to the host. Databases and backend services stay on an internal Docker network.

### Compose stack

| Service | Image / build | Internal port | Notes |
|---|---|---|---|
| `mysql` | `mysql:8.0` | 3306 | Persistent volume `mysql-data`, health check. |
| `mongodb` | `mongo:8.0` | 27017 | Persistent volume `mongodb-data`, init script creates app user and indexes. |
| `redis` | `redis:8-alpine` | 6379 | Password required, no persistence, rate-limit cache. |
| `kafka` | `apache/kafka:4.4.0` | 9092 | KRaft single node, persistent volume `kafka-data`, retention limits. |
| `api-management` | Built with `backend.Dockerfile` | 8081 | Starts after MySQL and Kafka are healthy. |
| `smart-gateway` | Built with `backend.Dockerfile` | 8080 | Starts after management, Kafka, and Redis are healthy. |
| `analytics-service` | Built with `backend.Dockerfile` | 8082 | Starts after MongoDB and Kafka are healthy. |
| `frontend` | Built with `frontend.Dockerfile` | 8080 | Published as `${GATEKEEPER_HTTP_PORT:-8088}:8080`. Starts after backend health checks pass. |

All services use `restart: unless-stopped`, `no-new-privileges`, `init: true`, JSON log rotation (10 MB, 3 files), and memory limits (MySQL 640 MB, MongoDB 640 MB, Redis 128 MB, Kafka 896 MB, each backend 512 MB, frontend 64 MB).

The Compose project name is `gatekeeper`.

### Nginx behavior

- Serves the built SPA with fallback to `/index.html`.
- Proxies `/backend/management`, `/backend/gateway`, and `/backend/analytics` to the matching service and strips the prefix.
- Adds security headers: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy`.
- Caches hashed assets for one year; does not cache `index.html`.
- Rejects dotfile requests and limits the request body to 1 MB.
- Request timeout is 60 seconds.

### Production start (from repository root)

```bash
# 1. Generate env file if needed (creates random values; never prints secrets)
bash deployment/scripts/generate-env.sh

# 2. Validate compose config
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env config > /dev/null

# 3. Build frontend and backend artifacts
(cd frontend && npm ci && npm run build)
(cd api-management-service && ./mvnw -B -q package -DskipTests)
(cd smart-gateway-service && ./mvnw -B -q package -DskipTests)
(cd analytics-service && ./mvnw -B -q package -DskipTests)

# 4. Build and start the stack
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env up -d --build

# 5. Check status and app
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env ps
curl -I http://127.0.0.1:8088/
```

Health endpoints through the proxy:

```bash
curl -s http://127.0.0.1:8088/backend/management/health
curl -s http://127.0.0.1:8088/backend/gateway/health
curl -s http://127.0.0.1:8088/backend/analytics/health
```

### Dockerfiles

- `deployment/docker/backend.Dockerfile` is parameterized with `--build-arg SERVICE=<service folder>`. It builds a Java 27 Spring Boot image.
- `deployment/docker/frontend.Dockerfile` builds the React app and serves it with an unprivileged Nginx image.

### Helper scripts

| Script | Purpose |
|---|---|
| `scripts/generate-env.sh` | Generates strong random values into `deployment/.env` without printing them. |
| `scripts/backup-mysql.sh` | MySQL backup helper. |
| `scripts/restore-mysql.sh` | MySQL restore helper. |
| `scripts/backup-mongodb.sh` | MongoDB backup helper. |
| `scripts/restore-mongodb.sh` | MongoDB restore helper. |
| `scripts/scan-secrets.sh` | Scans tracked content for secret patterns. |

See [deployment/README.md](deployment/README.md) and the guides in `deployment/docs/` for full runbooks.

---

## Environment variables

All secrets are supplied through environment variables. Do not put secrets in source files, frontend `VITE_` variables, commits, or documentation.

### Production variables (`deployment/.env.example`)

| Variable | Purpose |
|---|---|
| `GATEKEEPER_PROFILE` | Spring profile, default `prod`. |
| `GATEKEEPER_HTTP_PORT` | Host port for the frontend proxy, default `8088`. |
| `GATEKEEPER_MYSQL_ROOT_PASSWORD` | MySQL root password. |
| `GATEKEEPER_MYSQL_DATABASE` | Management database, default `gatekeeper_management`. |
| `GATEKEEPER_MYSQL_APP_USER` | MySQL application user, default `gatekeeper_app`. |
| `GATEKEEPER_MYSQL_APP_PASSWORD` | MySQL application password. |
| `GATEKEEPER_MONGO_ROOT_USER` | MongoDB root user. |
| `GATEKEEPER_MONGO_ROOT_PASSWORD` | MongoDB root password. |
| `GATEKEEPER_MONGO_DATABASE` | Analytics database, default `gatekeeper_analytics`. |
| `GATEKEEPER_MONGO_APP_USER` | MongoDB application user. |
| `GATEKEEPER_MONGO_APP_PASSWORD` | MongoDB application password. |
| `GATEKEEPER_REDIS_PASSWORD` | Redis password. |
| `GATEKEEPER_KAFKA_RETENTION_HOURS` | Kafka retention in hours, default `168`. |
| `GATEKEEPER_KAFKA_RETENTION_BYTES` | Kafka retention in bytes, default `1073741824`. |
| `GATEKEEPER_ACCESS_EVENTS_TOPIC` | Access event topic, default `gateway-access-events`. |
| `GATEKEEPER_CONFIGURATION_TOPIC` | Configuration topic, default `gateway-configuration-events`. |
| `GATEKEEPER_ANALYTICS_GROUP` | Analytics consumer group, default `analytics-access-events`. |
| `GATEKEEPER_CONFIGURATION_GROUP` | Gateway configuration consumer group, default `smart-gateway-configuration`. |
| `GATEKEEPER_JWT_SECRET` | JWT signing secret, at least 32 bytes; must match for management and analytics. |
| `GATEKEEPER_GATEWAY_USERNAME` | Gateway service account username, default `gateway-service`. |
| `GATEKEEPER_GATEWAY_PASSWORD` | Gateway service account password, set by bootstrap rotation. |
| `GATEKEEPER_PLATFORM_ADMIN_PASSWORD` | Platform admin password, set by bootstrap rotation. |
| `GATEKEEPER_BOOTSTRAP_ROTATE_CREDENTIALS` | When `true`, rotates seeded system account passwords at startup. |

### Service variables

**API management**

- `SERVER_PORT` (default 8081)
- `GATEKEEPER_MYSQL_URL`, `GATEKEEPER_MYSQL_USER`, `GATEKEEPER_MYSQL_PASSWORD`
- `GATEKEEPER_JWT_SECRET`, `GATEKEEPER_JWT_EXPIRATION_SECONDS` (default 3600)
- `GATEKEEPER_KAFKA_SERVERS` (default `localhost:9092`)
- `GATEKEEPER_CONFIGURATION_TOPIC`
- `GATEKEEPER_GATEWAY_USERNAME`, `GATEKEEPER_GATEWAY_PASSWORD`
- `GATEKEEPER_PLATFORM_ADMIN_PASSWORD`, `GATEKEEPER_BOOTSTRAP_ROTATE_CREDENTIALS`
- `GATEKEEPER_FLYWAY_ENABLED` (default `true`)
- `GATEKEEPER_SHUTDOWN_TIMEOUT` (default `20s`)

**Smart gateway**

- `SERVER_PORT` (default 8080)
- `GATEKEEPER_MANAGEMENT_URL` (default `http://localhost:8081`)
- `GATEKEEPER_GATEWAY_USERNAME`, `GATEKEEPER_GATEWAY_PASSWORD`
- `GATEKEEPER_KAFKA_SERVERS`
- `GATEKEEPER_CONFIGURATION_TOPIC`, `GATEKEEPER_CONFIGURATION_GROUP`
- `GATEKEEPER_ACCESS_EVENTS_TOPIC`
- `GATEKEEPER_REDIS_HOST`, `GATEKEEPER_REDIS_PORT`, `GATEKEEPER_REDIS_PASSWORD`
- `GATEKEEPER_SHUTDOWN_TIMEOUT`

**Analytics**

- `SERVER_PORT` (default 8082)
- `GATEKEEPER_MONGODB_URI`
- `GATEKEEPER_MONGO_AUTO_INDEX` (default `false`)
- `GATEKEEPER_KAFKA_SERVERS`
- `GATEKEEPER_ACCESS_EVENTS_TOPIC`, `GATEKEEPER_ANALYTICS_GROUP`
- `GATEKEEPER_JWT_SECRET`
- `GATEKEEPER_SHUTDOWN_TIMEOUT`

**Frontend development (optional overrides)**

- `MANAGEMENT_API_URL` (default `http://localhost:8081`)
- `GATEWAY_API_URL` (default `http://localhost:8080`)
- `ANALYTICS_API_URL` (default `http://localhost:8082`)

---

## Local development

### 1. Start development infrastructure

The root `compose.yaml` is for local development only and exposes infrastructure ports:

| Service | Host port | Container port |
|---|---|---|
| Redis | 6379 | 6379 |
| Kafka | 9092 | 9092 |
| MySQL | 3307 | 3306 |
| MongoDB | 27018 | 27017 |

```bash
GATEKEEPER_MYSQL_ROOT_PASSWORD=<local password> docker compose up -d
```

### 2. Provide environment variables

Set the variables listed in [Environment variables](#environment-variables) in your shell or IDE run configuration. Do not commit them.

### 3. Run the services

Run each service from its folder:

```bash
cd api-management-service && ./mvnw spring-boot:run
cd smart-gateway-service && ./mvnw spring-boot:run
cd analytics-service && ./mvnw spring-boot:run
```

Or build a jar and run it with `java -jar target/*.jar`.

### 4. Run the frontend

```bash
cd frontend
npm ci
npm run dev
```

The Vite dev server runs on port 5173 and proxies `/backend/...` to the local services.

### Frontend scripts

| Script | Command | Purpose |
|---|---|---|
| `dev` | `vite` | Development server. |
| `build` | `tsc -p tsconfig.app.json --noEmit && vite build` | Type-check and build. |
| `lint` | `eslint .` | Lint. |
| `preview` | `vite preview` | Preview the build. |
| `test` | `vitest run` | Unit/component tests. |
| `e2e` | `playwright test` | Playwright browser tests. |

---

## Testing

### Frontend unit and component tests

```bash
cd frontend
npm test
```

Test files cover sign in, sign up, app shell, route registry, route form, route details, analytics overview, usage explorer, request details, services, and shared components.

### Playwright end-to-end test

The E2E spec is `frontend/e2e/gatekeeper.spec.ts`. It runs against the running production-like stack at `http://127.0.0.1:8088` and needs test credentials through environment variables:

- `E2E_PLATFORM_USER`, `E2E_PLATFORM_PASSWORD`
- `E2E_TENANT_USER`, `E2E_TENANT_PASSWORD`
- Optional: `E2E_ORG_SLUG`, `E2E_ROUTE_ID`, `E2E_BASE_URL`

`frontend/e2e/seed-test-data.mjs` creates or updates a disposable organization and its tenant admin through the real APIs. It reads credentials from environment variables and does not print them.

The E2E flow checks:

- Unauthenticated redirect to sign-in and invalid login error.
- Tenant login and tenant scope.
- Route create, edit, list, and duplicate route ID validation.
- Services health for all three services.
- Real gateway request with correlation ID, then analytics polling until the event arrives.
- Analytics overview, usage explorer filters, and request details.
- Sign-out clears in-memory session.
- Platform admin overview and route permission error.
- Unauthenticated API call returns `401`.

### Manual smoke test

1. Start the production-like stack and open `http://127.0.0.1:8088`.
2. Sign in as a tenant admin and create a route with `pathPattern` matching the tenant slug, for example `/<tenant-slug>/health`, target base `http://api-management:8081`, and target path prefix `/health`.
3. Wait a few seconds for the gateway configuration event.
4. Call the gateway through the proxy: `http://127.0.0.1:8088/backend/gateway/<tenant-slug>/health`. Expect `200` and an `X-Correlation-ID` header.
5. Open Overview, Analytics, Usage Explorer, and Request Details to see the new event.
6. Edit, deactivate, reactivate, delete, and recreate the route to check version history continuity.
7. Sign in as another tenant admin and confirm isolation from the first tenant's data.
8. Sign in as a platform admin and confirm the platform summary and aggregated analytics.

---

## Operations and troubleshooting

### Common checks

```bash
# Container status
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env ps

# Recent logs for one service
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env logs --tail=100 api-management
```

### Common issues

| Symptom | Cause and fix |
|---|---|
| `pathPattern must start with the tenant prefix /<slug>/` | The signed-in tenant admin belongs to a different organization. Use the tenant's own slug prefix, or sign in as the tenant admin of that organization. |
| New route returns `404` through the gateway for a while | The gateway refreshes routes asynchronously from Kafka. Wait a few seconds and try again. Check that the route is active and the organization is `ACTIVE`. |
| Route exists but gateway returns `404` | Check the route is active, the organization is `ACTIVE`, and the request path matches `pathPattern`. |
| Gateway returns `405` | The HTTP method is not in `allowedMethods`. The `Allow` header lists allowed methods. |
| Gateway returns `429` | The `requestsPerMinute` limit was exceeded for the client IP. Check `Retry-After` and rate limit headers. |
| Gateway returns `503` with rate limit unavailable | The gateway cannot reach Redis or Redis rejected the request. Check Redis health and password. |
| `502` or `504` from the gateway | The upstream target is unreachable or did not respond within `responseTimeoutMs`. |
| Tenant admin cannot sign in and sees `The organization is not active` | A platform admin must set the organization status to `ACTIVE`. |
| Page reload logs the user out | The frontend keeps the JWT in memory only. Sign in again. |
| Duplicate route ID error | The route ID already exists in that organization. Choose another ID. |
| Duplicate tenant admin error | Each organization allows only one tenant admin. Update the existing one. |
| Analytics event missing | Kafka delivery is asynchronous. Wait a few seconds. Check gateway logs for publishing errors and analytics logs for consumer errors. |

More detailed runbooks:

- [deployment/docs/DEPLOYMENT_GUIDE.md](deployment/docs/DEPLOYMENT_GUIDE.md)
- [deployment/docs/SECURITY_GUIDE.md](deployment/docs/SECURITY_GUIDE.md)
- [deployment/docs/BACKUP_AND_RECOVERY.md](deployment/docs/BACKUP_AND_RECOVERY.md)
- [deployment/docs/TROUBLESHOOTING.md](deployment/docs/TROUBLESHOOTING.md)

---

## Security and accounts

- All secrets are environment variables. Examples and docs contain placeholders only.
- The production stack keeps MySQL, MongoDB, Kafka, Redis, and the backend services on an internal Docker network. Only Nginx is published.
- JWT is HS256 with shared secret between management and analytics. Secrets must be at least 32 bytes.
- Roles are `PLATFORM_ADMIN`, `TENANT_ADMIN`, and `GATEWAY_SERVICE`.
- Tenant isolation is enforced in the management API by organization ownership and in analytics by the JWT `organizationId` claim.
- Public self-registration is not available.
- System accounts are seeded by Flyway. In production, `GATEKEEPER_BOOTSTRAP_ROTATE_CREDENTIALS=true` rotates the seeded platform admin and gateway service passwords from environment variables at startup.
- Tenant admins are created by a platform admin through the organization management API.
- This README intentionally contains no login credentials.

### Account lifecycle

1. Platform admin creates an organization. It starts as `PENDING`.
2. Platform admin creates a tenant admin for that organization.
3. Platform admin changes the organization status to `ACTIVE`.
4. Tenant admin signs in and manages routes.
5. Suspending or soft-deleting an organization blocks tenant login and removes its routes from the gateway.

---

## Known limits

- Route idempotency is stored and passed to the gateway, but POST idempotency enforcement is a placeholder in the gateway.
- There is no frontend page for platform organization and tenant admin management; use the platform API.
- Each organization has exactly one tenant admin.
- The frontend session is in memory only; a full reload signs the user out.
- The gateway route refresh depends on Kafka event delivery; it is asynchronous.
- Access events are stored without expiry policies beyond MongoDB volume management.
- The development `compose.yaml` has no authentication on Redis, Kafka, or MongoDB.

---

## Related documentation

- [deployment/README.md](deployment/README.md) — production deployment package.
- [deployment/docs/DEPLOYMENT_GUIDE.md](deployment/docs/DEPLOYMENT_GUIDE.md) — full deployment runbook.
- [deployment/docs/SECURITY_GUIDE.md](deployment/docs/SECURITY_GUIDE.md) — security operations.
- [deployment/docs/BACKUP_AND_RECOVERY.md](deployment/docs/BACKUP_AND_RECOVERY.md) — backup and restore.
- [deployment/docs/TROUBLESHOOTING.md](deployment/docs/TROUBLESHOOTING.md) — failure handling.
- `frontend/docs/` — backend contract map, screen data mapping, analytics contract audit, and verification reports.
