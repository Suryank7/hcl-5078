# API reference

Base path: `/api/v1` through the gateway (`http://localhost:8080`).
All bodies are JSON, camelCase, ISO-8601 UTC timestamps. Lists accept `page`, `size`
(1–100) and return `{ content, page, size, totalElements, totalPages, first, last }`.
Authentication: `Authorization: Bearer <token>` on every endpoint except login, health
and the internal service endpoints.

## Errors

Every error uses one shape:

```json
{
  "timestamp": "2026-12-12T06:21:00Z",
  "status": 409,
  "error": "Conflict",
  "code": "INSUFFICIENT_STOCK",
  "message": "One or more items do not have sufficient available quantity.",
  "path": "/api/v1/orders",
  "traceId": "c84b1f2d9a0e4c11",
  "details": [{ "productId": "PRD-1001", "requested": 5, "available": 2 }]
}
```

| Status | Codes |
| --- | --- |
| 400 | `VALIDATION_ERROR`, `INVALID_PRODUCT`, `PRODUCT_INACTIVE`, `INVALID_QUANTITY`, `DUPLICATE_LINE`, `IDEMPOTENCY_KEY_REQUIRED`, `INVALID_ADJUSTMENT` |
| 401 | `UNAUTHENTICATED`, `INVALID_CREDENTIALS`, `INVALID_SERVICE_KEY` |
| 403 | `FORBIDDEN`, `ACCOUNT_DISABLED` |
| 404 | `RESOURCE_NOT_FOUND` |
| 409 | `INSUFFICIENT_STOCK`, `INVALID_ORDER_STATE`, `DUPLICATE_SKU`, `DUPLICATE_CATEGORY_NAME`, `DUPLICATE_SUPPLIER_CODE`, `DUPLICATE_WAREHOUSE_CODE`, `DUPLICATE_USERNAME`, `DUPLICATE_EMAIL`, `ADJUSTMENT_BELOW_RESERVED`, `RESERVATION_ALREADY_FULFILLED`, `RESERVATION_NOT_ACTIVE`, `IDEMPOTENCY_KEY_REUSED`, `WAREHOUSE_INACTIVE` |
| 503 | `DEPENDENCY_UNAVAILABLE` |
| 500 | `INTERNAL_ERROR` |

## Authentication

| Method | Path | Authority | Notes |
| --- | --- | --- | --- |
| POST | `/auth/login` | – | `{username,password}` → token, expiry, user with roles |
| GET | `/auth/me` | any token | profile and roles |
| POST | `/auth/logout` | any token | 204; tokens are stateless |
| GET | `/auth/users` | USER_MANAGE | `q`, pagination |
| POST | `/auth/users` | USER_MANAGE | 201; duplicate username or email → 409 |
| PATCH | `/auth/users/{id}/status` | USER_MANAGE | `{enabled:boolean}` |

## Catalogue

| Method | Path | Authority |
| --- | --- | --- |
| GET | `/products?q&categoryId&supplierId&active&page&size&sort` | CATALOG_READ |
| GET | `/products/{id}` | CATALOG_READ |
| POST | `/products` | CATALOG_WRITE |
| PUT | `/products/{id}` | CATALOG_WRITE |
| PATCH | `/products/{id}/status` | CATALOG_WRITE |
| GET/POST | `/categories` | CATALOG_READ / CATALOG_WRITE |
| PUT | `/categories/{id}` | CATALOG_WRITE |
| PATCH | `/categories/{id}/status` | CATALOG_WRITE |
| GET/POST | `/suppliers` | CATALOG_READ / CATALOG_WRITE |
| PUT | `/suppliers/{id}` | CATALOG_WRITE |
| PATCH | `/suppliers/{id}/status` | CATALOG_WRITE |

Product request:

```json
{
  "sku": "KB-1001",
  "name": "Wireless Keyboard",
  "description": "Compact wireless keyboard",
  "categoryId": null,
  "supplierId": null,
  "unitPrice": 1500.0,
  "reorderLevel": 10,
  "active": true
}
```

## Inventory

| Method | Path | Authority | Notes |
| --- | --- | --- | --- |
| GET | `/warehouses` | INVENTORY_READ | |
| GET | `/warehouses/{id}` | INVENTORY_READ | |
| POST | `/warehouses` | INVENTORY_ADJUST | 201, unique code |
| PUT | `/warehouses/{id}` | INVENTORY_ADJUST | |
| PATCH | `/warehouses/{id}/status` | INVENTORY_ADJUST | |
| GET | `/inventory?productId&warehouseId&lowStock&page&size` | INVENTORY_READ | |
| GET | `/inventory/{productId}/availability?warehouseId=` | INVENTORY_READ | on-hand, reserved, available, reorderLevel, lowStock |
| POST | `/inventory/receipts` | INVENTORY_ADJUST | RECEIVE movement |
| POST | `/inventory/adjustments` | INVENTORY_ADJUST | reason required, cannot break reserved floor |
| GET | `/inventory/movements?productId&warehouseId&type&from&to` | INVENTORY_READ | |
| GET | `/reservations?status&orderId` | RESERVATION_READ | |
| GET | `/reservations/{id}` | RESERVATION_READ | |

Receipt and adjustment bodies:

```json
{ "warehouseId": "WH-01", "productId": "PRD-1001", "quantity": 50, "reference": "GRN-2026-0042", "notes": "Initial stock" }
{ "warehouseId": "WH-01", "productId": "PRD-1001", "quantityDelta": -3, "reason": "Damaged in transit" }
```

### Internal endpoints (not routed by the gateway)

Require `X-Internal-Key`. Used only by the Order Service.

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/internal/reservations` | `Idempotency-Key` required; 201 created, 200 replayed |
| POST | `/internal/reservations/{id}/release` | idempotent |
| POST | `/internal/reservations/{id}/fulfil` | idempotent; `X-Actor-Id`, `X-Actor-Name` |
| GET | `/internal/reservations/{id}` | status lookup |
| GET | `/internal/products?ids=a&ids=b` | catalogue batch lookup |

Reservation request:

```json
{
  "orderId": "ORD-2026-000145",
  "warehouseId": "WH-01",
  "lines": [{ "productId": "PRD-1001", "quantity": 3 }]
}
```

## Orders

| Method | Path | Authority | Notes |
| --- | --- | --- | --- |
| POST | `/orders` | ORDER_CREATE | `Idempotency-Key` required; 201 confirmed, 200 replay, 409 rejected |
| GET | `/orders?status&createdBy&orderNumber&from&to` | ORDER_READ | |
| GET | `/orders/summary` | ORDER_READ | counts per status + TOTAL |
| GET | `/orders/{id}` | ORDER_READ | items with snapshots |
| GET | `/orders/{id}/history` | ORDER_READ | from/to status, actor, reason |
| POST | `/orders/{id}/process` | ORDER_FULFIL | CONFIRMED → PROCESSING |
| POST | `/orders/{id}/cancel` | ORDER_CANCEL | optional `{reason}` |
| POST | `/orders/{id}/fulfil` | ORDER_FULFIL | PROCESSING → SHIPPED, issues stock |
| POST | `/orders/{id}/deliver` | ORDER_FULFIL | SHIPPED → DELIVERED |

Create request:

```json
{
  "warehouseId": "WH-01",
  "notes": "Deliver to central receiving desk",
  "items": [
    { "productId": "PRD-1001", "quantity": 3 },
    { "productId": "PRD-1008", "quantity": 2 }
  ]
}
```

## Notifications

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/notifications?status&scope&page&size` | own notifications plus SYSTEM alerts; ADMIN with `scope=all` sees everything |
| GET | `/notifications/unread-count` | `{ "unread": 3 }` |
| PATCH | `/notifications/{id}/read` | marks read |

## Authentication

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/auth/login` | returns access token, `refreshToken`, `refreshExpiresAt` and user |
| POST | `/auth/refresh` | body `{ "refreshToken": "..." }`; rotates the refresh token and returns a new pair; 401 `INVALID_REFRESH_TOKEN` if revoked or expired |
| POST | `/auth/logout` | body `{ "refreshToken": "..." }`; revokes the refresh token |

## Insights

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/insights/forecast?days=7&lookbackDays=30` | moving average of daily ISSUE quantity, forecast quantity, available stock, suggested reorder and 7-day trend |
| GET | `/insights/allocation?productId=...&quantity=...` | ranked warehouse candidates and the chosen warehouse |
| GET | `/insights/anomalies` | rule-based alerts: inconsistent balance, large adjustment, issue spike, expired active reservation |

Rate limit: the gateway returns 429 `RATE_LIMITED` when a client IP exceeds its token bucket
(nginx also answers 503 when its `limit_req` zone is exceeded).

## Quick API walkthrough (curl)

```bash
TOKEN=$(curl -s -X POST localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"Admin@12345"}' | jq -r .accessToken)

WH=$(curl -s -X POST localhost:8080/api/v1/warehouses -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"code":"WH-01","name":"Central"}' | jq -r .id)

PRD=$(curl -s -X POST localhost:8080/api/v1/products -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"sku":"KB-1001","name":"Wireless Keyboard","unitPrice":1500.00,"reorderLevel":10}' | jq -r .id)

curl -s -X POST localhost:8080/api/v1/inventory/receipts -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d "{\"warehouseId\":\"$WH\",\"productId\":\"$PRD\",\"quantity\":5}"

curl -s -X POST localhost:8080/api/v1/orders -H "Authorization: Bearer $TOKEN" \
  -H "Idempotency-Key: demo-$(date +%s)" -H 'Content-Type: application/json' \
  -d "{\"warehouseId\":\"$WH\",\"items\":[{\"productId\":\"$PRD\",\"quantity\":4}]}"
```
