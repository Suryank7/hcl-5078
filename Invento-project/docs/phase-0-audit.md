# Phase 0 — Specification and repository audit

Date: 12 December 2026. Source: `Enterprise_Inventory_and_Order_Management_Specification_Final.pdf`
(v1.0, 08 December 2026, 40 pages including the addendum).

## 1. Repository state before this work

The repository contained only the specification PDF. There was no source code, no build
files and no git history. Everything in this delivery is new. No existing behaviour had
to be preserved.

## 2. Extracted functional requirements

| # | Requirement | Source |
| --- | --- | --- |
| F1 | Login with username or email; JWT access token with roles and authorities | §11.3, §12 |
| F2 | User administration: list, create, enable/disable (ADMIN only) | §11.3, §A3 |
| F3 | Product CRUD, SKU uniqueness, active flag, price, reorder level | §8.2, §11.4 |
| F4 | Category CRUD with unique name | §8.2, §11.4 |
| F5 | Supplier CRUD with unique supplier code | §8.2, §11.4 |
| F6 | Warehouse CRUD with unique code | §11.5 |
| F7 | Balance per product + warehouse; on-hand, reserved, derived available | §8.3, §10.1 |
| F8 | Stock receipt: increase on-hand, append RECEIVE movement | §9.2 |
| F9 | Stock adjustment: mandatory reason, actor, cannot go below reserved | §9.3 |
| F10 | Append-only movement ledger with type, quantity, reference, actor, time | §8.2, §10.1 |
| F11 | Low-stock detection: available ≤ product reorder level | §10.1 |
| F12 | Atomic, all-or-nothing reservation of all order lines | §9.1, §10.1 |
| F13 | Reservation release on cancellation; on-hand unchanged; idempotent | §9.4, §10.4 |
| F14 | Reservation fulfilment: decrease on-hand and reserved, append ISSUE | §9.5 |
| F15 | Order creation with product name, SKU and price snapshots | §9.1, §8.2 |
| F16 | Order number generation, unique | §8.2 |
| F17 | Order state machine PENDING_STOCK → CONFIRMED/REJECTED → PROCESSING → SHIPPED → DELIVERED, CANCELLED | §10.2 |
| F18 | Order history with from/to status, actor, reason, timestamp | §10.2, §11.6 |
| F19 | Order search and filters (status, creator, number, date range) | §11.6 |
| F20 | Idempotent create-order, reserve, release, fulfil | §10.4 |
| F21 | Domain events after commit: OrderConfirmed/Cancelled/Fulfilled, StockReceived/Adjusted, LowStockDetected | §7.2, §13.2 |
| F22 | Notification history with delivery attempts; duplicate events ignored | §7, §A5.5 |
| F23 | Dashboard summaries and reports from real API data | §3.2, §12 |
| F24 | Role-based navigation and protected routes in React | §4, §12 |

## 3. Non-functional requirements

- Correctness: no negative stock, no partial reservation, no invalid state transition.
- Security: JWT validation in every service, BCrypt hashes, backend authorisation, CORS
  allow-list, internal endpoints protected by a shared service key.
- Reliability: timeouts on synchronous calls, no confirmation when inventory is down,
  idempotency, compensation on partial distributed failure documented.
- Auditability: actor, reason, reference and UTC timestamp on stock and order changes.
- Observability: Actuator health, Micrometer, correlation id in logs and error bodies.
- Portability: Docker Compose with MySQL and Kafka; schema through Flyway.
- Maintainability: layered packages, DTOs at boundaries, thin controllers.

## 4. Architecture breakdown

React (5173) → API Gateway (8080) → owning service → its own MySQL schema. Eureka (8761)
for discovery, OpenFeign for synchronous calls that need an immediate answer
(Order → Catalog, Order → Inventory, Inventory → Catalog), Kafka for events that can be
processed later (notification). Gateway routes only `/api/v1/**` business paths; internal
paths stay inside the network.

## 5. Microservice responsibility matrix

| Service | Owns | Calls | Publishes | Consumes |
| --- | --- | --- | --- | --- |
| auth-service | app_user, app_role, user_role | – | – | – |
| catalog-service | product, category, supplier | – | – | – |
| inventory-service | warehouse, inventory_balance, stock_movement, stock_reservation, reservation_line | catalog (product lookup) | inventory-events | – |
| order-service | sales_order, order_item, order_status_history, idempotency_record | catalog, inventory | order-events | – |
| notification-service | notification, delivery_attempt, notification_preference | – | – | order-events, inventory-events |
| api-gateway | – | all services via Eureka | – | – |
| eureka-server | registry | – | – | – |

## 6. Database ownership and entity map

- `inventory_auth`: app_user, app_role, user_role.
- `inventory_catalog`: category, supplier, product (FK category_id, supplier_id).
- `inventory_stock`: warehouse, inventory_balance (unique product_id+warehouse_id),
  stock_movement (append-only), stock_reservation (unique idempotency_key),
  reservation_line (FK reservation_id).
- `inventory_orders`: sales_order (unique order_number), order_item (FK order_id),
  order_status_history (FK order_id), idempotency_record (unique scope+key).
- `inventory_notifications`: notification (unique source_event_id), delivery_attempt
  (FK notification_id), notification_preference.

Cross-service ids (`product_id`, `warehouse_id`, `order_id`, `user_id`) are plain
identifiers, never foreign keys across schemas.

## 7. API checklist (baseline)

Auth: POST /auth/login, GET /auth/me, POST /auth/logout, GET/POST /auth/users,
PATCH /auth/users/{id}/status. Catalog: products (GET list, GET one, POST, PUT,
PATCH status), categories (GET/POST/PUT/PATCH), suppliers (GET/POST/PUT/PATCH).
Inventory: warehouses (GET/POST/PUT/PATCH status), GET /inventory,
GET /inventory/{productId}/availability, POST /inventory/receipts,
POST /inventory/adjustments, GET /inventory/movements, GET /reservations,
GET /reservations/{id}, internal reserve/release/fulfil/read. Orders: POST /orders,
GET /orders, GET /orders/summary, GET /orders/{id}, GET /orders/{id}/history,
POST /orders/{id}/process, /cancel, /fulfil, /deliver. Notifications: GET list,
GET unread-count, PATCH read.

Every route is implemented. `docs/api.md` holds the full table with status codes.

## 8. Business workflow checklist

1. Create and confirm order: product validation → PENDING_STOCK → reserve → CONFIRMED
   or REJECTED → event after commit. Implemented and tested.
2. Stock receiving: validate → increase on-hand → RECEIVE movement → event. Implemented
   and tested.
3. Stock adjustment: reason and actor → guard against reserved floor → ADJUSTMENT
   movement. Implemented and tested.
4. Cancellation: state check → release → CANCELLED → event. Implemented and tested.
5. Fulfilment and shipment: PROCESSING → fulfil reservation → ISSUE movements → SHIPPED
   → delivered. Implemented and tested.
6. Order history: recorded for every transition. Implemented and tested.

## 9. Security matrix

| Role | Catalogue write | Inventory adjust | Order create/cancel/fulfil | Users |
| --- | --- | --- | --- | --- |
| ADMIN | yes | yes | yes | yes |
| INVENTORY_MANAGER | no | yes | no | no |
| ORDER_MANAGER | no | no | yes | no |
| VIEWER | no | no | no | no |

All roles can read catalogue, inventory, orders, reservations and reports (authorities
`CATALOG_READ`, `INVENTORY_READ`, `ORDER_READ`, `RESERVATION_READ`, `REPORT_READ`).
Authorities travel inside the signed token; every service checks them again.

## 10. Testing matrix

| Area | Test |
| --- | --- |
| Reservation happy path, atomicity, idempotency, release, fulfil | `ReservationServiceIT` |
| Concurrency (5 units, 4 vs 3) | `ReservationServiceIT.concurrentReservationsCannotOversellTheLastUnits` |
| Receipt and adjustment rules | `ReservationServiceIT` |
| Auth, 401/403, user admin | `AuthFlowIT` |
| Inventory endpoint security and internal key | `InventorySecurityIT` |
| Order state machine | `OrderStateMachineTest` |
| Order workflows, idempotent replay, dependency failure | `OrderServiceTest` |
| Frontend types and build | `npm run typecheck`, `npm run build` |

## 11. Intelligent feature integration plan

Extensions are additive and must not weaken the reservation path.

- A. Demand forecasting — separate Python service + API; needs historical volume; not
  implemented (no model, no claims).
- B. Warehouse allocation — a deterministic strategy interface in the Order Service that
  picks a warehouse by available quantity, then a documented tie-break; keeps the single
  atomic reservation. Not implemented.
- C. Expiring reservations — implemented inside the Inventory Service (TTL, scheduled
  scan, row-locked release, `ReservationExpired` event).
- D. Anomaly detection — rule-based read-only job producing alerts; not implemented.

## 12. Ambiguities and decisions

| Ambiguity | Decision |
| --- | --- |
| Product–supplier relationship | Optional single `supplier_id` on product (§A5.2 allows it). |
| Low-stock threshold ownership | Reorder level lives in Catalog; Inventory reads it through a cached internal lookup. |
| Idempotency for cancel/fulfil | Guaranteed by the state machine plus row-locked reservation status, not by a stored key. |
| Order number format | `ORD-<year>-<8 hex>` instead of a per-year sequence, to avoid a cross-database counter without losing uniqueness. |
| Events when the broker is down | Logged and lost; the transactional outbox is documented as a follow-up, not silently claimed. |
| Expired reservation and the order | Stock is released and marked EXPIRED; the order stays CONFIRMED until an operator cancels it. Documented limitation. |
| Refresh tokens | Not implemented; access token only (8 h TTL), logout is client-side. |
| Pagination of low-stock filter | Filtered after enrichment (reorder level is in another service) over a bounded set of 2000 balances. |

## 13. Risks

| Risk | Mitigation in this build |
| --- | --- |
| Overselling | Guarded atomic `UPDATE ... WHERE available >= qty`, unique balance row, concurrency test |
| Partial reservation | Single transaction with rollback; verified by test |
| Order saved but not reserved | PENDING_STOCK is never treated as confirmed; REJECTED is recorded |
| Inventory down during create | 503 and full rollback, so no half-state |
| Duplicate request | Unique `Idempotency-Key` per order; replay returns the original order |
| Event duplication | Notification dedupes on `source_event_id` |
| Messy debugging | Correlation id from gateway through services into logs and error bodies |

## 14. Development roadmap actually followed

0. Audit (this document). 1. Foundation: parent POM, commons, Eureka, gateway.
2. Identity and catalogue. 3. Inventory with atomic reservations. 4. Orders and state
machine. 5. Messaging and notifications. 6. Frontend. 7. Partially: reservation expiry.
8. Validation: 33 backend tests, frontend typecheck and build. 9. Docker, CI and docs.
Items not reached are listed in `docs/final-report.md`.
