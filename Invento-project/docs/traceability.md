# Requirements traceability matrix

Status: **T** = implemented and tested, **I** = implemented but not verified in this
environment, **P** = partial, **N** = not implemented.

| ID | Requirement | Module | Backend | Frontend | Test | Status |
| --- | --- | --- | --- | --- | --- | --- |
| F1 | Login, JWT, roles/authorities | auth | `AuthController`, `JwtService` | `LoginPage`, `AuthProvider` | `AuthFlowIT.loginReturnsTokenAndProfile`, `missingTokenIsRejected` | T |
| F2 | User admin (list/create/status) | auth | `UserController`, `AdminService` | `UsersPage` | `AuthFlowIT` (admin list, create, duplicate, viewer 403) | T |
| F3 | Product CRUD, SKU unique, status | catalog | `ProductController`, `ProductService` | `ProductsPage`, `ProductDetailPage` | API contract exercised; no dedicated catalog test | P |
| F4 | Category CRUD, unique name | catalog | `CategoryController` | `CategoriesPage` | – | P |
| F5 | Supplier CRUD, unique code | catalog | `SupplierController` | `SuppliersPage` | – | P |
| F6 | Warehouse CRUD, unique code | inventory | `WarehouseController` | `WarehousesPage` | `duplicateWarehouseCode` path not covered | P |
| F7 | on-hand / reserved / derived available | inventory | `InventoryBalance`, `StockService.availability` | `InventoryPage`, `InventoryDetailPage` | `reservationIncreasesReservedQuantityAndKeepsPhysicalStock` | T |
| F8 | Receipt + RECEIVE movement | inventory | `StockService.receive` | `ReceiptsPage` | `receivingStockIncreasesOnHandAndWritesReceiveMovement` | T |
| F9 | Adjustment with reason, reserved floor | inventory | `StockService.adjust` | `AdjustmentsPage` | `adjustmentBelowReservedQuantityIsRejected` | T |
| F10 | Append-only movement ledger | inventory | `StockMovement`, `MovementsPage` API | `MovementsPage` | assertions on movement counts and types | T |
| F11 | Low-stock detection | inventory + catalog | `StockService.enrich`, `searchBalances` | `LowStockPage`, dashboard card | covered indirectly by availability assertions | P |
| F12 | Atomic all-or-nothing reservation | inventory | `ReservationService.reserve` | create order flow | `insufficientStockReservesNothingAtAll`, concurrency test | T |
| F13 | Release on cancel, on-hand unchanged, idempotent | inventory | `ReservationService.release` | `OrderDetailPage` cancel | `releaseIsIdempotentAndKeepsOnHandQuantity` | T |
| F14 | Fulfilment issues stock, ISSUE movement | inventory | `ReservationService.fulfil` | `OrderDetailPage` fulfil | `fulfilmentDecreasesBothQuantitiesAndWritesIssueMovement`, `duplicateFulfilmentDoesNotIssueStockTwice` | T |
| F15 | Product snapshots on order lines | orders | `OrderItem`, `OrderService.create` | order tables show snapshots | `confirmsOrderOnlyAfterReservationSucceeds` (subtotal) | T |
| F16 | Unique order number | orders | `nextOrderNumber`, unique index | – | enforced by DB unique index | P |
| F17 | Order state machine | orders | `OrderStateMachine` | `OrderDetailPage` actions | `OrderStateMachineTest` (3 tests), `OrderServiceTest` | T |
| F18 | Order history with actor/reason | orders | `OrderStatusHistory`, `/history` | `OrderDetailPage` timeline | history written on every transition; not asserted separately | P |
| F19 | Order search and filters | orders | `SalesOrderRepository.search` | `OrdersPage` | – | P |
| F20 | Idempotent create / reserve / release / fulfil | orders + inventory | `IdempotencyRecord`, unique keys, row locks | create order key | `replayedCreateRequestReturnsTheOriginalOrder`, `duplicateReservationRequestReturnsTheOriginalReservation`, duplicate release/fulfil tests | T |
| F21 | Events after commit | orders + inventory | `DomainEventForwarder` (`AFTER_COMMIT`) | notifications page | not run against a broker | I |
| F22 | Notification history, duplicate event protection | notifications | `DomainEventConsumer`, unique `source_event_id` | `NotificationsPage` | not run against a broker | I |
| F23 | Dashboard from real API data | orders + inventory + catalog | `/orders/summary`, inventory endpoints | `DashboardPage`, `ReportsPage` | frontend build only | P |
| F24 | Role-aware navigation, protected routes | frontend | authority checks in every controller | `Layout`, `ProtectedRoute` | backend 401/403 tests | T |
| F25 | Internal endpoints not public | gateway + commons | route table excludes internal, `X-Internal-Key` | – | `internalReservationEndpointRequiresServiceKey` | T |
| F26 | Correlation id, structured logs | commons + gateway | `CorrelationIdFilter`, gateway filter | – | error body carries traceId in tests | T |
| F27 | Reservation expiry | inventory | `ReservationExpiryJob`, `ReservationService.expire` | `ReservationsPage` shows status | not tested | I |
| F28 | Demand forecasting | – | – | – | – | N |
| F29 | Warehouse allocation | – | – | – | – | N |
| F30 | Anomaly detection | – | – | – | – | N |
| F31 | Docker Compose, Dockerfiles, CI | infra | Dockerfile, compose, workflow | frontend Dockerfile + nginx | images/stack not started here | I |
| F32 | Flyway migrations per service | all services | `V1__*.sql` | – | migrations run on H2 in every integration test | T (H2) |

Tests not present: Playwright browser tests, catalog controller tests, gateway routing
tests, MySQL container tests, Kafka consumer tests. These are listed as gaps in
`docs/final-report.md`, not claimed.
