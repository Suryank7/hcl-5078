# Final implementation and verification report

This report separates what was built and executed from what was not. It contains no claim
that was not observed in this environment.

## What was executed here

| Check | Command | Result |
| --- | --- | --- |
| Backend compile (8 modules) | `mvn -DskipTests compile` | success |
| Backend tests | `mvn test` | 33 tests, 0 failures, 0 errors |
| Auth flow and security | `AuthFlowIT` (6 tests) | pass |
| Inventory security, internal key | `InventorySecurityIT` (5 tests) | pass |
| Reservation, concurrency, adjustment | `ReservationServiceIT` (9 tests) | pass |
| Order state machine | `OrderStateMachineTest` (3 tests) | pass |
| Order workflows (mocked dependencies) | `OrderServiceTest` (10 tests) | pass |
| Frontend typecheck | `npx tsc --noEmit` | pass |
| Frontend production build | `npm run build` | pass (dist ~399 kB JS, 26 kB CSS) |

Environment: Windows, Temurin JDK 21.0.13, Maven 3.9.9, Node 22.18, npm 10.9. Tests run
on H2 in MySQL compatibility mode with the real Flyway migrations.

The mandatory concurrency test is
`ReservationServiceIT.concurrentReservationsCannotOversellTheLastUnits`: 5 units in stock,
two threads request 4 and 3 units simultaneously. Result observed in the test: one
reservation succeeded, one returned `409 INSUFFICIENT_STOCK`, reserved quantity was 4,
available 1, on-hand unchanged at 5, and only one ACTIVE reservation existed.

## Implemented and tested

- JWT authentication, BCrypt passwords, authorities in the token, backend authorisation.
- 401 for missing/invalid token and 403 for insufficient authority (tested).
- User administration incl. duplicate username/email and self-disable protection (tested).
- Product, category and supplier services (implemented; no dedicated tests).
- Warehouse service and stock receipt with RECEIVE movement (tested).
- Stock adjustment with mandatory reason and reserved-floor guard (tested).
- Availability calculation `onHand - reserved`, never stored (tested).
- All-or-nothing reservation with guarded atomic updates (tested).
- Concurrency: no overselling, no partial reservation (tested).
- Reservation release idempotency, on-hand unchanged (tested).
- Fulfilment decreasing both quantities, ISSUE movements, idempotent (tested).
- Order creation with snapshots, subtotal and total (tested).
- Order becomes CONFIRMED only after reservation; REJECTED on shortage (tested).
- 503 and no order when the Inventory Service fails (tested with a simulated failure).
- Idempotent create-order replay returns the original order (tested).
- Order state machine incl. invalid transitions returning 409 (tested).
- Cancellation releases stock and is blocked after shipment (tested).
- Delivery requires SHIPPED (tested).
- Internal endpoints protected by a shared service key and absent from the gateway routes
  (tested).
- Correlation id returned in error bodies (present in every error contract).

## Implemented but not verified in this environment

- **Kafka event flow.** Producers publish after commit through `@TransactionalEventListener`;
  the notification consumer dedupes on `source_event_id`. No broker was available, so
  end-to-end delivery was not observed.
- **Docker Compose stack, Dockerfiles and CI workflow.** Written and reviewed; the Docker
  daemon was not running, so no image was built and no container started.
- **MySQL path.** Flyway SQL targets MySQL 8 and is exercised on H2 in MySQL mode. It was
  not run against a MySQL server.
- **Gateway routing and Eureka registration.** Configuration is consistent (route ids,
  `lb://SERVICE-NAME`, `spring.application.name`), but no live registry was observed.
- **Reservation expiry job.** TTL, scheduling, row-locked release and the
  `ReservationExpired` event are implemented; no test covers the scheduler.
- **Low-stock event publication.** Implemented inside the stock event publisher; not
  observed end-to-end.
- **Frontend runtime.** It typechecks and builds. It was not opened in a browser against
  a running backend, so no screen or interaction was visually verified.

## Partially implemented

- **Order history** is written on every transition and shown in the UI; no dedicated
  assertion covers the history contents.
- **Low-stock filtering** happens after enrichment over a bounded set of 2000 balances
  because the reorder level belongs to the Catalog Service.
- **Dashboard/report accuracy** is based on the first 100 balances for value totals; this
  is stated in the UI.
- **Distributed failure compensation** covers an unavailable Inventory Service. A failure
  after a successful reservation rolls back the order but does not automatically release
  the reservation (reconciliation gap).
- **Event reliability**: no transactional outbox. Publishing is after commit only.

## Not implemented

- Demand forecasting (Feature A).
- Intelligent warehouse allocation (Feature B).
- Inventory anomaly detection (Feature D).
- Refresh tokens and token revocation; logout is client-side only.
- Email/SMS notification channels (in-app only; `delivery_attempt` records the outcome).
- Playwright end-to-end tests, catalog controller tests, Kafka consumer tests,
  Testcontainers MySQL/Kafka tests.
- Rate limiting, HTTPS termination, production secret management.
- Reporting projections and audit views beyond the movement ledger and status history.

## Deferred enhancements, in recommended order

1. Transactional outbox plus a dead-letter topic for consumers.
2. Reconciliation job for reservations without a matching order state.
3. Automatic order cancellation when a reservation expires (agreed business rule).
4. Testcontainers MySQL and Kafka test profiles, then Playwright journeys.
5. Warehouse allocation strategy (deterministic, explainable) before forecasting.
6. Demand forecasting as a separate service with a held-out evaluation report.

## Verification run — 14 December 2026 (no Docker)

Run locally on Windows against MySQL 8 on `localhost:3306` and the prebuilt jars. Docker was
not used (no daemon, and the disk has very little free space). The frontend design
specification (`Enterprise_Inventory_Frontend_Design_Specification.pdf`) was the source for
the console redesign.

| Check | Command | Result |
| --- | --- | --- |
| Frontend typecheck | `npx tsc --noEmit` | pass |
| Frontend production build | `npm run build` | pass (433 kB JS, 30 kB CSS) |
| Order flow, 409 conflict, idempotency, release | `node postman/order-flow-check.mjs` | 19/19 checks pass |

Observed in the flow run (services started from the existing jars on alternate ports,
Kafka disabled, Eureka on 18761):

- Receipt of 10 units left `onHand=20, reserved=0, available=20` (two runs on the same
  fixture).
- Create order for 4 units returned HTTP 201 with `CONFIRMED` and a reservation id; the
  reservation raised `reserved` to 4 and left `onHand` unchanged.
- History contained `PENDING_STOCK → CONFIRMED`.
- An order for 9999 units returned HTTP 409 `INSUFFICIENT_STOCK` with per-product details
  (`requested 9999, available 16`), the stock balance did not change, and a `REJECTED`
  order was recorded.
- Replaying the same `Idempotency-Key` returned the original order 200, with no second
  reservation.
- Cancel moved the order to `CANCELLED`, decreased reserved by 4 and left on-hand
  unchanged. A repeated cancel is an idempotent no-op (200), consistent with the
  specification's rule that release is idempotent.

Notes found while running:

- A reservation stores the business **order number** as its `orderId` reference, so the
  reservations register filters on the order number, not the order UUID. The console shows
  the order number for this reason.
- The Kafka event path, Docker Compose stack, MySQL-specific Flyway run and gateway/Eureka
  routing under Docker remain unverified as described above. In this session the services
  were reached through the API gateway on port 18080 and Eureka on 18761.

## Frontend redesign — design specification compliance

The console was rebuilt against the frontend design specification: the Nexus Inventory OS
frame (ink sidebar, mono micro-labels, register canvas), the navigation groups Overview,
Catalog, Operations, Orders, Engagement and Admin, register headers with record counts,
stat strips, `DETAILS / RELATED RECORDS` tabs, priority alerts, an operational trend chart
built from ledger counts, and CSV export on the registers.

Screens added in this pass: supplier detail, warehouse detail, roles & permissions, and the
order history register. Order detail now shows the state-machine trail and an operation
details panel with the business rule for the next permitted transition. Every value shown
comes from an API; no mock series are drawn.

### Browser review (all five services plus the gateway running)

The console was opened at 1440 × 900 and signed in as `admin / Admin@12345`. Pages checked:
sign in, dashboard, products, orders and an order detail. Screenshots are in `docs/`:
`console-login.png`, `console-dashboard.png`, `console-products.png`, `console-orders.png`,
`console-order-detail.png`.

Problems found in the browser and fixed:

- The order state trail greyed every step for a cancelled order. It now colours the states
  the order actually reached, using the status history returned by the order service.
- The orders register printed full reservation UUIDs and stretched the table. It now shows
  a short reference, and the created column uses short dates (`Today`, `Yesterday`, date).
- The product register showed a long timestamp in the updated column; it now uses the same
  short date.
- The trend chart drew one very wide bar. Bars are now capped at 28 px with a baseline,
  zero days stay faint, and the strip shows the range and the movement total.
- The dashboard empty orders row used five empty cells; it is now one `colSpan={5}` cell.
- The unread notification alert used the page length instead of the API `totalElements`.
- The order history register had no paging control; it now has one with a fixed page size.
- The sign-in page was rebuilt in the same design: ink brand panel with the product
  statement and a register-style card on the canvas.

Typecheck and production build pass after these changes (`tsc --noEmit`, `vite build`,
436 kB JS / 30 kB CSS).

### Second browser review (remaining registers)

The notification service was also started on port 18085, so the alert registers load. Pages
checked: inventory, reservations, stock movements, warehouses, suppliers, users, roles
(both tabs) and notifications. Screenshots: `review-*.png` in `docs/`.

Problems found and fixed:

- Inventory, reservations, movements, users and notifications had no record-count line under
  the title. Each register now shows its total from the API.
- Long timestamps crowded the registers. A new `formatDayTime` helper prints `Today 20:44`,
  and the columns no longer wrap.
- The notifications page printed a bare red error line. It now uses the shared error panel
  with a retry button.
- Pagination printed `0–0 of 0 records` and showed page buttons for an empty register. It now
  prints `No records`, and the notification register hides paging when empty.
- The roles tabs were faint and sat loose above the table. They now use a framed tab strip
  with a white active tab, and the role search box shows only on the Roles tab.
- The roles column in the users register was too narrow for the role badges.

### Third browser review (full end-to-end pass)

All seven services and the Vite dev server ran against the local MySQL. The API flow script
passed 19/19 checks again. The browser pass then covered every route, the create and edit
forms, export and a narrow viewport (390-441 px).

Checked and working:

- Every route: dashboard, products, product detail, categories, suppliers, supplier detail,
  warehouses, warehouse detail, inventory, inventory detail, stock receiving, adjustments,
  movements, low stock, reservations, orders, order detail, create order, order history,
  notifications, users, roles, reports, profile.
- Supplier create and edit through the modal: the new row appeared, the edit saved, and the
  detail screen showed the new values.
- Warehouse create: the new warehouse appeared and the record count changed from 1 to 2.
- User create with the VIEWER role: the account count changed from 4 to 5.
- Create order from the UI: warehouse and product chosen, line total and subtotal correct
  (2 x 1,299 = 2,598), order returned CONFIRMED with a reservation, then cancel released
  the stock and set the order to CANCELLED.
- Stock receiving of 1 unit: on hand went from 30 to 31 with a RECEIVE movement. A -1
  adjustment with a reason brought it back to 30 and wrote an ADJUSTMENT movement.
- Export CSV: captured the generated blob for the movements register; the header and rows
  were correct.
- Narrow viewport: no page-level horizontal overflow after the fixes below, the sidebar
  hides behind the menu button, and the menu opens with all links.

Problems found and fixed:

- Reports and the inventory detail screen pushed the whole page sideways at narrow widths
  because the two table columns could not shrink. Both column wrappers now use `min-w-0`,
  so the tables scroll inside their own frame.
- The scrollbars were visible on the window and the side navigation. Both are hidden now
  with `scrollbar-width: none` and `::-webkit-scrollbar { display: none }`; scrolling still
  works.

Not checked: the notification register stays empty because Kafka is off, so no notification
row, unread badge or read/unread action could be exercised.

### Order lifecycle in the browser

A new order for 2 units of E2E-1001 in WH-E2E was taken through the full lifecycle in the
console, with the stock figures read back from the inventory API after each step.

| Step | Order status | On hand | Reserved | Available |
| --- | --- | --- | --- | --- |
| Before the order | - | 30 | 0 | 30 |
| Order created and confirmed | CONFIRMED | 30 | 2 | 28 |
| Move to processing | PROCESSING | 30 | 2 | 28 |
| Fulfil and ship | SHIPPED | 28 | 0 | 28 |
| Confirm delivery | DELIVERED | 28 | 0 | 28 |

- The reservation moved to FULFILLED at shipment, and the ledger gained an ISSUE movement of 2.
- The order detail showed all five trail states and the full activity list, and offered no action
  for a delivered order.
- The order history register listed every transition with actor and timestamp, and the Delivered
  filter on the orders register returned the order.

Text problems found and fixed: the order detail strip printed `1 lines`, the orders register
printed `1 line(s)`, and the register and inventory count lines printed plural nouns for one
record.

## Docker stack verification — 15 December 2026

The Compose stack ran with the production overlay (`docker-compose.yml` +
`docker-compose.prod.yml`) and only ports 80 and 443 published. The TLS certificate was a
self-signed local certificate and `DEMO_USERS_ENABLED=true` was set for the test.

- All 10 containers reported healthy: mysql, kafka, eureka-server, auth, catalog,
  inventory, order, notification, api-gateway and frontend. The Kafka health check was
  changed to `kafka-broker-api-versions.sh` with a 20s timeout and a 30s start period,
  because the old `kafka-topics.sh --list` check timed out under memory pressure.
- Login through `https://localhost/api/v1/auth/login` returned 200 with an ADMIN JWT.
- Order flow: created category, product, warehouse and received 20 units. Created an order
  for 3 units (total 37.50 INR), status CONFIRMED with a reservation. Moved it through
  PROCESSING, SHIPPED and DELIVERED. Stock went from on hand 20 to 17, reserved 0.
- Notifications from Kafka: 4 unread items (StockReceived, OrderConfirmed, OrderFulfilled,
  OrderDelivered) for the authenticated admin.
- The stack was then stopped with `docker compose down` (volumes kept).

This closes the earlier gaps for the Docker stack, MySQL path, gateway routing, Eureka
registration and Kafka event delivery. Still open for a public launch: the items under
"Not implemented" and "Still open before a public launch" in `docs/production.md`
(refresh tokens, transactional outbox, reconciliation, edge rate limiting, monitoring).

## Production hardening — 15 December 2026

Implemented after the Docker verification:

- **Transactional outbox** in inventory-service and order-service: an `outbox_event` row is
  written in the same transaction as the business change. `OutboxRelay` publishes PENDING
  rows to Kafka every 5 seconds, retries up to 10 times, then moves the event to a
  dead-letter topic (`inventory-events-dlq`, `order-events-dlq`). A Micrometer gauge
  `invento_outbox_pending` exposes the backlog.
- **Compensation and reconciliation**: if the order write fails after a reservation
  succeeds, order-service releases the reservation. `OrderReconciliationJob` runs every
  5 minutes: it rejects `PENDING_STOCK` orders without a reservation (after a 2 minute
  grace) and cancels `CONFIRMED`/`PROCESSING` orders whose reservation is `EXPIRED` or
  `RELEASED`.
- **Refresh tokens**: login returns an opaque refresh token (stored as a SHA-256 hash,
  7 day default TTL). `POST /api/v1/auth/refresh` rotates it; `POST /api/v1/auth/logout`
  revokes it. The React console refreshes an expired access token once on 401 and calls
  logout on sign-out. Covered by two new tests in `AuthFlowIT`.
- **Automatic cancel on reservation expiry**: order-service consumes `inventory-events`.
  A `ReservationExpired` event cancels the matching order (or rejects it if still
  `PENDING_STOCK`). The reconciliation job is the fallback if the event is missed.
- **Rate limiting and basic WAF**: the gateway has a per-IP token bucket
  (`app.rate-limit.*`, default 120 burst and 20 requests/second) that returns 429
  `RATE_LIMITED`. nginx limits `/api/` and `/api/v1/auth/login` (10 requests/minute),
  caps request bodies at 1 MB, blocks hidden files and script extensions.
- **Monitoring and alerts**: every service exposes `/actuator/prometheus`. Prometheus,
  Alertmanager and alert rules are in `infrastructure/monitoring/` and start with the
  `monitoring` compose profile. Rules cover service down, 5xx rate, outbox backlog and
  JVM heap. No external alert channel is configured yet.
- **Intelligent features (rule-based, deterministic)**: `/api/v1/insights/forecast`
  (moving average of daily issued quantity, suggested reorder), `/api/v1/insights/allocation`
  (rank warehouses by available stock, pick the largest active warehouse that can fulfil the
  full quantity) and `/api/v1/insights/anomalies` (negative/inconsistent balances, large
  adjustments, issue spikes above mean + 2 sigma, expired active reservations). The
  console has a new **Insights** page under Engagement.
- **One database user per schema**: `infrastructure/mysql/init/02-create-app-users.sh`
  creates `auth_app`, `catalog_app`, `stock_app`, `orders_app`, `notify_app`; each service
  connects with its own credentials from `.env`.
- **Automated backups**: `backup` compose profile runs `infrastructure/mysql/backup-loop.sh`
  daily into `./backups` and keeps 14 days by default.

Still open: alert delivery channel, instant access-token revocation (logout revokes the
refresh token only), email/SMS notification channels, end-to-end tests, and log collection.

## Review fixes — 15 December 2026

- **Outbox relay transactions**: the relay no longer holds one database transaction while
  it waits on Kafka. Each send runs outside a transaction, and each row status update runs
  in its own short transaction. A dead-letter send is now awaited before the row is marked
  `DEAD`. A failed status save no longer rolls back other rows. Duplicate delivery is
  still possible on crash or with several relay instances (at-least-once, keyed by event id).
- **Order compensation**: the reservation release now also runs when the transaction
  fails at commit time, not only when a write inside `create` throws. The release runs at
  most once and is idempotent on the inventory side.
- **Rate limiter memory**: the map is no longer cleared when full (that let an attacker
  reset all limits). Idle buckets expire after `key-idle` (10 minutes), the map is capped
  by `max-keys`, and extra clients share one overflow bucket. The limiter reads the last
  `X-Forwarded-For` hop (the one added by our proxy) instead of the client-supplied first
  value.
- **Insights query cost**: forecast and anomaly issue sums now use a `GROUP BY` database
  query instead of loading all movement rows. Anomalies query only inconsistent balances
  and large adjustments and read at most 200 expired reservations. Allocation fetches one
  product's balances with the warehouse joined.
- **Tests added**: `OutboxRelayTest` (4), `InsightServiceIT` (3), `RateLimitFilterTest` (3)
  and 5 new cases in `OrderServiceTest` (compensation on order write failure and on
  idempotency write failure, auto-cancel on expiry, stuck pending reject). Full backend
  package: 49 tests, 0 failures, 0 errors (auth 8, gateway 3, inventory 21, order 17).
  Surefire now passes `-Dnet.bytebuddy.experimental=true` because the local Java 27
  runtime needs it for Mockito.
- **Live check still skipped**: the C: drive had under 1 GB free during this review, so the
  Docker stack was not started. The new database queries were run on H2 only, not MySQL.

## How to verify the delivered system

```bash
cd backend && mvn -B -ntp test            # 33 tests
cd frontend && npm run typecheck && npm run build
cp .env.example .env                      # fill placeholders
docker compose up --build
```

Without Docker, start the jars against a local MySQL and run the flow check:

```bash
node postman/order-flow-check.mjs         # 19 checks, needs the four services below
```

The script reads `http://127.0.0.1:18081` (auth), `18082` (catalog), `18083` (inventory) and
`18084` (orders). Change the four constants at the top to match your ports.

Then sign in at http://localhost:5173 as `admin / Admin@12345`, create a warehouse and a
product, receive stock, and create an order for more than the available quantity to see
the 409 conflict and the REJECTED order.

## December 2026 remediation updates

- Frontend branding changed from Invento to Nexus in `index.html`, `Layout.tsx`,
  `LoginPage.tsx` and `ui.tsx`.
- Added standalone pages and routes: `/insights/forecast`, `/insights/allocation`,
  `/reservations/expiry`, `/insights/anomalies`, `/reservations/:reservationId`.
- Added an Inventory Anomalies control that calls the existing PATCH endpoint for
  anomaly review status and refetches the counts.
- Added backend demo demand history and anomaly review tables with Flyway migrations
  `V3__demand_history.sql` and `V4__anomaly_review.sql`.
- WAPE endpoint returns 4.40% from 16 demo observations; anomaly review counts return
  1 open, 1 under review, 1 resolved.
- Added Playwright functional tests (8 passing) and visual regression baselines.
- Verified: `npm run typecheck`, `npm run build`, frontend Docker image rebuild and
  container restart, and the anomaly status update end to end in the browser.
