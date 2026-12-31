# Gatekeeper — Screen Data Mapping

Maps each of the 9 PDF screens to actual backend endpoints and response fields. Source: current backend code.

## 1. Sign-in (AUTH-01)

- Endpoint: POST /api/auth/login (api-management, public)
- Request: { username, password } (LoginRequest)
- Response: { token, tokenType, expiresInSeconds, role, organizationId } (LoginResponse)
- Storage: JWT bearer. Do NOT store in localStorage by default (security rule). Use in-memory or httpOnly cookie (decision pending backend token lifecycle).
- Error: 401 { status, message, errors, timestamp } -> "Invalid username or password"
- 403 "The organization is not active" if org suspended.
- No MFA, no refresh token, no logout endpoint.

## 2. Overview Dashboard (OV-01)

- No single "summary" endpoint for platform overview.
- Service identities (source-backed): smart-gateway 8080, api-management 8081, analytics 8082.
- Health: GET /health on each service -> {serviceName, serviceDescription, appStatus} (gateway/analytics) or {serviceStatusdbStatus, dbStatus, timestamp} (management). Show "Not checked" until real check succeeds.
- Route count: GET /api/tenant/routes (tenant) -> List<RouteResponse>; count = length. For platform overview across tenants, no aggregate endpoint exists (blocker: need platform route list or per-org).
- Analytics KPIs: GET /api/analytics/summary (tenant-scoped) or /api/platform/analytics/organizations (platform) -> SummaryResponse / OrganizationAnalyticsResponse.
- No platform-wide aggregate summary endpoint exists (blocker). Platform overview can sum organization analytics client-side.
- Sample/illustrative values must be replaced with live data or "unavailable".

## 3. API Route Registry (RT-01)

- Endpoint: GET /api/tenant/routes (TENANT_ADMIN) -> List<RouteResponse>
- No search/filter/pagination/sort params. Client-side filtering only.
- Columns map: routeId, name, pathPattern, targetBaseUrl, targetPathPrefix, requestsPerMinute, responseTimeoutMs, idempotencyEnabled, active, configurationVersion, allowedMethods, headerRules, createdAt, updatedAt.
- New Route action: POST /api/tenant/routes (RouteRequest) -> 201 RouteResponse. Disable until contract verified (now verified; can enable).
- Row click -> Route Details.

## 4. Route Details (RT-02)

- Endpoint: GET /api/tenant/routes/{id} (numeric id) -> RouteResponse.
- Tabs: Configuration (fields above). Traffic tab: requires routeId association to analytics; analytics /api/analytics/routes returns routeId + totals. Can link by routeId.
- Change history: GET /api/tenant/route-versions/{routeId} (routeId string) -> List<RouteVersionResponse> {id, routeId, versionNumber, changeType, configurationSnapshot, createdAt}.
- Audit: GET /api/tenant/audit-records -> List<AuditRecordResponse>.
- Read-only first; mutations via Create/Edit screen.

## 5. Create/Edit Route (RT-03)

- Create: POST /api/tenant/routes, Body RouteRequest -> 201 RouteResponse.
- Edit: PUT /api/tenant/routes/{id}, Body RouteRequest -> 200 RouteResponse (routeId cannot change).
- Status change: PATCH /api/tenant/routes/{id}/status, Body {active} -> 200 RouteResponse.
- Delete: DELETE /api/tenant/routes/{id} -> 204.
- Validation: client-side required + URL format; server authoritative. Field errors returned in ErrorResponse.errors map.
- Conflict: 409 "Route ID already exists for this organization".
- Path pattern must start with /{orgSlug}/ (server validates).
- allowedMethods: comma-separated input -> Set<String>, validated against HttpMethod.
- headerRules: direction REQUEST|RESPONSE, action ADD|REMOVE, headerName, headerValue (required for ADD).

## 6. Analytics Overview (AN-01)

- Summary: GET /api/analytics/summary?from=&to= (tenant) or sum of /api/platform/analytics/organizations (platform).
- Routes: GET /api/analytics/routes?from=&to= -> List<RouteAnalyticsResponse> {routeId, totalRequests, averageLatencyMs}.
- Status codes: GET /api/analytics/status-codes?from=&to= -> List<StatusCodeCountResponse> {statusCode, count}.
- Timeseries: GET /api/analytics/timeseries?from=&to=&interval=hour|day -> List<TimeSeriesPointResponse> {bucket, count}.
- Filters: from/to (ISO Instant), interval (hour|day). Apply on change.
- Empty analytics: do not substitute fake zeroes; show "Analytics data is not available yet."
- PLATFORM_ADMIN must pass organizationId query param.

## 7. Usage Explorer (AN-02)

- Endpoint: GET /api/analytics/requests?from=&to=&routeId=&method=&status=&outcome=&rateLimited=&page=&size=
- Response: Page<AccessEvent> (content sorted by occurredAt desc).
- Filter params: routeId (string), method (string, uppercased server-side), status (int), outcome (SUCCESS|ROUTE_NOT_FOUND|METHOD_NOT_ALLOWED|RATE_LIMITED|UPSTREAM_TIMEOUT|UPSTREAM_ERROR), rateLimited (boolean).
- Pagination: page (0-based), size (default 20).
- Row click -> Request Details (by eventId).

## 8. Request Details (AN-03)

- Endpoint: GET /api/analytics/requests/{eventId} -> AccessEvent.
- Fields shown (safe subset, no payloads): eventId, occurredAt, correlationId, organizationId, routeId, routeName, configurationVersion, requestMethod, routePath, responseStatus, outcome, rateLimited, durationMs, rateLimitLimit, rateLimitRemaining.
- No request/response bodies available (not stored). Show "not available" for payload.
- 404 if event not found; 403 if org mismatch.

## 9. Services & Health (SV-01)

- Service cards: name + port (source-backed): Smart Gateway 8080, API Management 8081, Analytics 8082.
- Health: GET /health on each. Default state "Not checked". Show appStatus/status.
- Gateway /health returns {serviceName, serviceDescription, appStatus}.
- Analytics /health returns {serviceName, serviceDescription, appStatus}.
- Management /health returns {serviceStatusdbStatus, dbStatus, timestamp} (note typo field).
- No live health polling interval defined; manual refresh.

## Shared system states

- Loading: skeletons.
- Empty collection: explain no records.
- No telemetry: "Analytics data is not available yet."
- 401: session/sign-in required.
- 403: "You do not have access to this action."
- 404: "The requested resource is unavailable."
- 409: "The server rejected the change because current state conflicts." + field errors.
- 5xx: "The service could not complete this request." + retry for safe reads.
- Stale: "Last updated / Data may be outdated" indicator.

## Blockers for frontend

1. No CORS config in any service -> browser calls blocked unless backend change or Vite proxy.
2. No platform-wide aggregate summary endpoint; platform overview must sum organization analytics.
3. No search/pagination/filter for routes or organizations -> client-side only.
4. No refresh token / logout endpoint -> session handling limited.
5. No OpenAPI -> types must be hand-written from DTOs.
6. Analytics AccessEvent uses Spring Data Page; standard Page JSON. OK.
7. OrganizationResponse.status is enum (PENDING/ACTIVE/SUSPENDED/DELETED) -> render as string.
8. Management HealthResponse first field name typo "serviceStatusdbStatus" -> frontend type must match or backend fix.
9. No tenant self-service user management beyond tenant admin create/update/delete by platform.
10. Platform analytics controller does not accept AuthenticationPrincipal; relies on security filter for PLATFORM_ADMIN. Frontend still sends JWT.
