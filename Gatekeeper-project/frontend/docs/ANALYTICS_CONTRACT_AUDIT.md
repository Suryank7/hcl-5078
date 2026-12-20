# Gatekeeper — Analytics Contract Audit

Source: current backend source code under `analytics-service`. All endpoints verified in actual repository.

## Authentication

- JWT: HS256, signed with `security.jwt.secret`. Claims: `sub` = username, `role` = role name, `organizationId` (number, for tenant users).
- Login: POST `/api/auth/login` (public).
- Roles: `PLATFORM_ADMIN`, `TENANT_ADMIN`.
- Analytics endpoints: `/api/analytics/**` requires `TENANT_ADMIN` or `PLATFORM_ADMIN`.
- Platform analytics endpoints: `/api/platform/analytics/**` requires `PLATFORM_ADMIN` only.

---

## Endpoints — Verified Details

| # | Path | Method | Query/Params | Response DTO | Auth | Tenant / Platform Scope | Implementation Status |
|---|---|---|---|---|---|---|---|
| 1 | `/api/analytics/summary` | GET | `from` (ISO Instant, optional)<br>`to` (ISO Instant, optional)<br>`organizationId` (Long, optional) | `SummaryResponse` {totalRequests, successRequests, failedRequests, clientErrorRequests, serverErrorRequests, rateLimitedRequests, averageLatencyMs, successRate, errorRate} | `TENANT_ADMIN` (own org) or `PLATFORM_ADMIN` | TENANT_ADMIN queries restricted to JWT orgId. PLATFORM_ADMIN must provide `organizationId`; if missing → 400 "organizationId is required for platform admin". | **Implemented** — supported in `AnalyticsController.getSummary()` |
| 2 | `/api/analytics/routes` | GET | `from` (ISO Instant, optional)<br>`to` (ISO Instant, optional)<br>`organizationId` (Long, optional) | `List<RouteAnalyticsResponse>` {routeId, totalRequests, averageLatencyMs} | `TENANT_ADMIN` (own org) or `PLATFORM_ADMIN` (with orgId) | No `routeId` query param in backend controller. Client-side filtering by routeId required. | **Implemented** — supported without routeId filter; client-side filtering in UI |
| 3 | `/api/analytics/status-codes` | GET | `from` (ISO Instant, optional)<br>`to` (ISO Instant, optional)<br>`organizationId` (Long, optional) | `List<StatusCodeCountResponse>` {statusCode (Integer), count} | `TENANT_ADMIN` or `PLATFORM_ADMIN` | — | **Implemented** |
| 4 | `/api/analytics/timeseries` | GET | `from` (ISO Instant, optional)<br>`to` (ISO Instant, optional)<br>`interval` (hour|day, default hour)<br>`organizationId` (Long, optional) | `List<TimeSeriesPointResponse>` {bucket (Instant), count (Long)} | `TENANT_ADMIN` or `PLATFORM_ADMIN` | — | **Implemented** |
| 5 | `/api/analytics/requests` | GET | `from` (ISO Instant, optional)<br>`to` (ISO Instant, optional)<br>`routeId` (String, optional)<br>`method` (String, optional, uppercased server-side)<br>`status` (Integer, optional)<br>`outcome` (String, optional, one of: SUCCESS|ROUTE_NOT_FOUND|METHOD_NOT_ALLOWED|RATE_LIMITED|UPSTREAM_TIMEOUT|UPSTREAM_ERROR)<br>`rateLimited` (Boolean, optional)<br>`page` (int, default 0)<br>`size` (int, default 20) | `Page<AccessEvent>` {content: List<AccessEvent>, total, size, number, first, last, empty, numberOfElements} | `TENANT_ADMIN` (own org) or `PLATFORM_ADMIN` (orgId override required) | — | **Implemented** — all filter params supported server-side |
| 6 | `/api/analytics/requests/{eventId}` | GET | `eventId` (path)<br>`organizationId` (query, optional) | `AccessEvent` {eventId, schemaVersion, occurredAt, correlationId, organizationId, routeId, routeName, configurationVersion, requestMethod, routePath, responseStatus (Integer), outcome (String), rateLimited (Boolean), durationMs (long), rateLimitLimit (String), rateLimitRemaining (String)} | `TENANT_ADMIN` (own org) or `PLATFORM_ADMIN` (orgId override required) | — | **Implemented** |
| 7 | `/api/platform/analytics/organizations` | GET | `from` (ISO Instant, optional)<br>`to` (ISO Instant, optional) | `List<OrganizationAnalyticsResponse>` {organizationId, totalRequests, successRequests, clientErrorRequests, serverErrorRequests, rateLimitedRequests, averageLatencyMs (Double)} | `PLATFORM_ADMIN` only | Platform-wide, aggregates across all orgs. | **Implemented** |

### Notes / Limitations

- `/api/analytics/routes` does **not** accept a `routeId` query parameter in the backend controller. Client-side filtering by `routeId` is required (as already implemented in `RouteDetailsPage` traffic tab).
- `/api/analytics/requests` paginated result uses Spring Data `Page` JSON; default page=0, size=20, sorted by `occurredAt` desc.
- `/api/platform/analytics/organizations` returns org-level analytics; frontend must aggregate if platform-wide summary is needed.
- No OpenAPI/Swagger; types hand-written from DTOs.
- Required backend change (blocker): CORS config not present in any service. Frontend on origin ≠ backend will be blocked without Vite proxy or backend CORS.

---

## Backend Security Rules (from `SecurityConfig.java` and `AnalyticsController.resolveOrganizationId()`)

| Role | Endpoint Scope | orgId handling |
|---|---|---|
| `TENANT_ADMIN` | `/api/analytics/**` | Queries restricted to JWT `organizationId`. If `requestedOrganizationId` provided and differs from JWT orgId → 403 "Cannot query another organization". |
| `PLATFORM_ADMIN` | `/api/analytics/**` | Must provide `organizationId` query param; if missing → 400 "organizationId is required for platform admin". If `requestedOrganizationId` provided and differs from JWT orgId → 403 "Cannot query another organization". |
| `PLATFORM_ADMIN` | `/api/platform/analytics/**` | No orgId needed; platform-wide only. |

---

## Frontend Type Mapping (verified)

- `SummaryResponse` → used in `AnalyticsOverviewPage` and query `['analytics', 'summary']`
- `RouteAnalyticsResponse` → used in `RouteDetailsPage` traffic tab; query `['analytics', 'routes']`
- `StatusCodeCountResponse` → not yet wired in Overview page
- `TimeSeriesPointResponse` → used in Overview page timeseries chart
- `OrganizationAnalyticsResponse` → used for platform admin view
- `AccessEvent` → used in `UsageExplorerPage` and `RequestDetailsPage`
- `Page<AccessEvent>` → returned by `/api/analytics/requests`; frontend maps to content rows
- Frontend type `schemaVersion: number` in AccessEvent — backend returns `String schemaVersion`. Mismatch noted; keep as-is for now (no code uses it).