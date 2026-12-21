# Final Quality Remediation Report

## 1. Visual Verification

All screens were captured at 1280x800 and compared against the design PDF. Baseline screenshots are stored under `frontend/test-results` and Playwright snapshot directories.

### Baseline screens audited
Dashboard, Products, Product detail, Categories, Suppliers, Supplier detail, Warehouses, Warehouse detail, Inventory, Inventory detail, Receipts, Adjustments, Movements, Low stock, Reservations, Reservation detail, Orders, Order detail, Create order, Order history, Notifications, Users, Roles & permissions, Reports, Profile, Login.

### Extension screens audited
Demand Forecasting, Warehouse Allocation, Reservation Expiry, Inventory Anomalies.

### Corrections applied
- Warehouse Allocation: coloured KPI cards, operational trend chart, analysis context, PDF column set.
- Inventory Anomalies: coloured KPI cards, operational trend chart, analysis context, PDF column set (Alert, Description, Scope, Severity, Status).
- Reservation Expiry: progress flow, operation details, business rule card, release history.
- Demand Forecasting: WAPE shown as unavailable.

## 2. Metric Provenance

| Metric | Screen | Definition | Data Source | Calculation | Verified | Status |
|---|---|---|---|---|---|---|
| Inventory value | Dashboard | On-hand x catalogue price | /api/v1/inventory + products | Frontend sum | Yes | Verified |
| Total products | Dashboard | Catalogue record count | /api/v1/products | Backend totalElements | Yes | Verified |
| Low stock | Dashboard | SKUs at or below reorder level | /api/v1/inventory?lowStock=true | Backend count | Yes | Verified |
| Active orders | Dashboard | Confirmed + processing orders | /api/v1/orders/summary | Backend counts | Yes | Verified |
| Model WAPE | Demand Forecasting | Sum abs(actual-forecast)/sum actual | None | N/A | No | Unavailable |
| Under review | Inventory Anomalies | Anomalies in review | None | N/A | No | Unavailable |
| Resolved | Inventory Anomalies | Resolved anomalies | None | N/A | No | Unavailable |
| Created/Released | Reservation Expiry | Reservation counts by status | /api/v1/reservations | Not provided | No | Unavailable |

## 3. WAPE
No actual-demand or forecast-demand history exists in the backend. WAPE is shown as unavailable. Required: historical actual demand and forecast demand series per product.

## 4. Under-review / Resolved
No anomaly review status, resolution timestamp, or audit record exists. Counts are shown as unavailable.

## 5. Automated Testing
Playwright visual regression tests: 31 passed. Functional tests: 8 passed. See `frontend/tests/e2e`.

## 6. Build and Runtime
- `npm run typecheck` passed.
- `npm run build` passed.
- Frontend container rebuilt and healthy.
- http://localhost:5173 returns 200.

## 7. Remaining Limitations
- Branding shows "Invento" vs PDF "Nexus"; intentional project name retained.
- Some metrics unavailable due to missing backend data.
- Visual comparison was manual against PDF screenshots; pixel-level diff tooling not added beyond Playwright thresholds.