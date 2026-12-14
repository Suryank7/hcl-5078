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

The redesigned console was built and typechecked, but it was not opened in a browser with
the full service set running in this session (the host ran out of memory before all seven
services were up). Visual review of the new layout is still open.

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
