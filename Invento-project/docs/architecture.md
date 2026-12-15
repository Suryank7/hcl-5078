# Architecture and design decisions

## Request path

```
Browser → API Gateway (8080) → owning Spring Boot service → its own MySQL schema
                                      ├─ OpenFeign → Catalog (product data)
                                      ├─ OpenFeign → Inventory (reserve/release/fulfil)
                                      └─ Kafka event after commit → Notification Service
```

The gateway only routes business paths (`/api/v1/auth`, `/products`, `/categories`,
`/suppliers`, `/warehouses`, `/inventory`, `/reservations`, `/orders`, `/notifications`).
`/api/v1/internal/**` is deliberately absent from the route table, so a browser cannot
reach it even with a valid user token. Those endpoints also require `X-Internal-Key`.

## Why each synchronous call exists

| Call | Why it cannot be asynchronous |
| --- | --- |
| Order → Catalog | The price and name snapshot must be correct in the same request. |
| Order → Inventory | The order may only be confirmed after the reservation outcome is known. |
| Inventory → Catalog | Product existence, active flag and reorder level gate stock operations. |

Feign has 3 s connect and 5 s read timeouts. Calls are not retried blindly: reserve,
release and fulfil are safe only because the callee is idempotent, so a retry cannot
double-count stock.

## Reservation correctness

All quantity changes use guarded atomic SQL, not read-modify-write:

```sql
UPDATE inventory_balance
   SET reserved_qty = reserved_qty + :qty, version = version + 1, updated_at = :now
 WHERE product_id = :productId AND warehouse_id = :warehouseId
   AND on_hand_qty - reserved_qty >= :qty
```

If the update affects zero rows, the request is short of stock. Lines are processed in
sorted product order to reduce deadlocks, and the whole reservation runs in one
transaction, so a failure on line 3 rolls back lines 1 and 2. The `version` column also
exists for optimistics checks and is incremented on every change.

`availableQty` is never stored; it is always `onHandQty - reservedQty`.

Release decreases only `reserved_qty`. Fulfilment decreases both and writes one ISSUE
movement per line. A reservation never writes a movement, because no goods have moved.

## Idempotency

| Operation | Mechanism |
| --- | --- |
| Create order | `Idempotency-Key` header + unique `(scope, idempotency_key)` row storing the order id. Replay returns the original order and status. |
| Reserve | Unique `stock_reservation.idempotency_key`; the Order Service sends `order-<orderNumber>` style keys (the order number itself is unique). |
| Release / fulfil | Row-level `SELECT ... FOR UPDATE` on the reservation plus a state check. A second call sees RELEASED or FULFILLED and returns the original outcome. |
| Notification | Unique `source_event_id` built from the event id. |

## Order state machine

`PENDING_STOCK → CONFIRMED | REJECTED`, `CONFIRMED → PROCESSING | CANCELLED`,
`PROCESSING → SHIPPED | CANCELLED`, `SHIPPED → DELIVERED`. Terminal: DELIVERED,
CANCELLED, REJECTED. Only named actions exist (`/process`, `/cancel`, `/fulfil`,
`/deliver`); the API has no "set status" endpoint. Invalid transitions return 409
`INVALID_ORDER_STATE`.

Before PROCESSING and before cancellation, the Order Service asks Inventory for the
reservation status. A reservation that expired or was fulfilled blocks the transition.

## Failure behaviour

| Situation | Result |
| --- | --- |
| Stock insufficient | Order stored as REJECTED, stock untouched, `409 INSUFFICIENT_STOCK` with per-line availability |
| Inventory Service unreachable | Transaction rolls back, no order exists, `503 DEPENDENCY_UNAVAILABLE`; the client retries with the same key |
| Inventory available but order update fails | Order Service compensates by calling release on the reservation; the reconciliation job also catches stuck orders |
| Kafka broker down | Event stays in the `outbox_event` table; `OutboxRelay` retries and moves events to a dead-letter topic after 10 attempts |

**Transactional outbox**: order-service and inventory-service write the event row in the
same database transaction as the business change. A scheduled relay publishes PENDING rows
to Kafka and marks them PUBLISHED. Delivery is at-least-once; the stable event id lets
consumers deduplicate.

## Expiring reservations

`app.reservations.ttl` (default `PT2H`) sets `expires_at` at reservation time. A scheduled
job every 5 minutes finds ACTIVE reservations past expiry and releases each one in its own
transaction with a row lock, then publishes `ReservationExpired`. A fulfilled reservation
can never be released by this job.

The Order Service listens for `ReservationExpired` on `inventory-events` and cancels the
matching order automatically (or rejects it if still PENDING_STOCK). `OrderReconciliationJob`
runs every 5 minutes as a fallback: it rejects PENDING_STOCK orders without a reservation
and cancels CONFIRMED/PROCESSING orders whose reservation is EXPIRED or RELEASED.

## Production hardening

- **Outbox and relay**: see Failure behaviour above.
- **Rate limiting and WAF**: gateway token bucket per client IP (`app.rate-limit.*`) and
  nginx `limit_req` zones for `/api/` and sign-in, with body-size and script-extension rules.
- **Monitoring**: every service exposes `/actuator/prometheus`; Prometheus and Alertmanager
  run under the `monitoring` compose profile with rules in `infrastructure/monitoring/`.
- **Insights** (`/api/v1/insights/**`): forecast = moving average of daily ISSUE quantity;
  allocation = rank active warehouses by available stock; anomalies = balance checks, large
  adjustments, issue spikes above mean + 2 sigma and expired active reservations.

## Security

- HS256 JWT signed by the Auth Service. Every service validates signature, issuer and
  expiry with the same `JWT_SECRET`, so the gateway is not a single point of trust.
- Authorities: `INVENTORY_READ`, `INVENTORY_ADJUST`, `ORDER_CREATE`, `ORDER_READ`,
  `ORDER_FULFIL`, `ORDER_CANCEL`, `CATALOG_READ`, `CATALOG_WRITE`, `USER_MANAGE`,
  `REPORT_READ`, `RESERVATION_READ`.
- Method security (`@PreAuthorize`) on every controller action; 401 and 403 use the same
  JSON error contract as other failures.
- The actor is taken from the token, never from the request body. Internal calls pass the
  actor in `X-Actor-Id` after the shared key is verified.
- CORS allows only `FRONTEND_ORIGIN`.
- Passwords use BCrypt. No secret has a production default; the development fallback for
  `JWT_SECRET` is documented and must be overridden.
- Internal catalogue and reservation endpoints require `X-Internal-Key`, compared in
  constant time.

Limitations: no refresh tokens, no revocation list, no rate limiting, no HTTPS in local
compose (terminate TLS at the edge in production).

## Observability

Correlation id: the gateway adds or forwards `X-Correlation-Id`; each service stores it in
MDC as `traceId`, returns it in the response header and includes it in every error body.
Logs use a single-line pattern with timestamp, level, trace id, logger and message.

Actuator exposes `health`, `info`, `metrics` (and `prometheus` on inventory and orders).
`show-details` is `when_authorized`.

## Data and migrations

Flyway owns the schema in every service (`V1__*.sql`). Hibernate runs with
`ddl-auto=none`. The SQL is written to run on MySQL 8 and H2 in MySQL mode, which is why
tests can execute the same migrations against an in-memory database.

MySQL and Kafka were not started in this environment, so the MySQL path itself is
unverified. This is stated again in the final report.
