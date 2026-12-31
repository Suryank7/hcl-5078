# Gatekeeper — Backend Contract Map

Source: current source code under smart-gateway-service, api-management-service, analytics-service.
Base URLs (local): API Management http://localhost:8081, Smart Gateway http://localhost:8080, Analytics http://localhost:8082.

## Authentication

- JWT: HS256, signed with security.jwt.secret (shared demo secret).
- Claims: sub = username, role = role name, organizationId (number, for tenant users), iss = gatekeeper-api-management, iat, exp.
- Token type: Bearer. Expiry: security.jwt.expiration-seconds (3600).
- Roles: PLATFORM_ADMIN, TENANT_ADMIN, GATEWAY_SERVICE.
- Login: POST /api/auth/login (public). Body: {username, password}. Response: {token, tokenType, expiresInSeconds, role, organizationId}.
- No refresh token. No logout endpoint. No MFA.
- Gateway service (smart-gateway) security: all requests permitAll (no auth).
- Analytics security: /health public; /api/analytics/** requires TENANT_ADMIN or PLATFORM_ADMIN; /api/platform/analytics/** requires PLATFORM_ADMIN.

## CORS

- No CORS configuration exists in any service. Browser calls from a different origin will be blocked unless a backend CORS config is added (approved backend change needed).

## Endpoints

### Health (all services, public)

| Service | Path | Method | Response |
|---|---|---|---|
| api-management | /health | GET | {serviceStatusdbStatus, dbStatus, timestamp} (note: first field name is a typo in source) |
| analytics | /health | GET | {serviceName, serviceDescription, appStatus} |
| smart-gateway | /health | GET | {serviceName, serviceDescription, appStatus} |

### API Management (port 8081)

Authentication:
- POST /api/auth/login — public — Body {username, password} — 200 {token, tokenType, expiresInSeconds, role, organizationId} — 401 {status, message, errors, timestamp}

Organizations (platform, requires PLATFORM_ADMIN for /api/platform/**):
- POST /api/platform/organizations — PLATFORM_ADMIN — Body {name, slug} — 201 OrganizationResponse {id, name, slug, status, createdAt, updatedAt}
- GET /api/platform/organizations — PLATFORM_ADMIN — 200 List<OrganizationResponse>
- GET /api/platform/organizations/{id} — PLATFORM_ADMIN — 200 OrganizationResponse
- PUT /api/platform/organizations/{id} — PLATFORM_ADMIN — Body {name, slug} — 200 OrganizationResponse
- PATCH /api/platform/organizations/{id}/status — PLATFORM_ADMIN — Body {status} (PENDING/ACTIVE/SUSPENDED/DELETED) — 200 OrganizationResponse
- DELETE /api/platform/organizations/{id} — PLATFORM_ADMIN — 204
- POST /api/platform/organizations/{organizationId}/tenant-admin — PLATFORM_ADMIN — Body {username, password, enabled} — 201 TenantAdminResponse {id, organizationId, username, enabled}
- GET /api/platform/organizations/{organizationId}/tenant-admin — PLATFORM_ADMIN — 200 TenantAdminResponse
- PUT /api/platform/organizations/{organizationId}/tenant-admin — PLATFORM_ADMIN — Body {username, password, enabled} — 200 TenantAdminResponse
- DELETE /api/platform/organizations/{organizationId}/tenant-admin — PLATFORM_ADMIN — 204

Tenant organization (requires TENANT_ADMIN):
- GET /api/tenant/organization — TENANT_ADMIN — 200 OrganizationResponse
- PUT /api/tenant/organization — TENANT_ADMIN — Body {name} — 200 OrganizationResponse

Routes (tenant, requires TENANT_ADMIN; path /api/tenant/routes):
- POST /api/tenant/routes — TENANT_ADMIN — Body RouteRequest — 201 RouteResponse
- GET /api/tenant/routes — TENANT_ADMIN — 200 List<RouteResponse>
- GET /api/tenant/routes/{id} (numeric id) — TENANT_ADMIN — 200 RouteResponse
- PUT /api/tenant/routes/{id} — TENANT_ADMIN — Body RouteRequest — 200 RouteResponse
- PATCH /api/tenant/routes/{id}/status — TENANT_ADMIN — Body {active} — 200 RouteResponse
- DELETE /api/tenant/routes/{id} — TENANT_ADMIN — 204
- GET /api/tenant/route-versions/{routeId} (routeId string) — TENANT_ADMIN — 200 List<RouteVersionResponse>
- GET /api/tenant/audit-records — TENANT_ADMIN — 200 List<AuditRecordResponse>

Gateway routes (requires GATEWAY_SERVICE role):
- GET /api/gateway/routes — GATEWAY_SERVICE — 200 List<RouteResponse> (active routes only)

RouteRequest fields:
- routeId (string, required, max 100)
- name (string, required, max 200)
- pathPattern (string, required, max 500; must start with /{orgSlug}/)
- targetBaseUrl (string, required, max 1000; http/https URL)
- targetPathPrefix (string, required, max 500; must start with /)
- requestsPerMinute (int, min 1, nullable? @Min(1) only, so optional but validated if present)
- responseTimeoutMs (int, required, min 1)
- idempotencyEnabled (boolean)
- active (boolean)
- allowedMethods (set of strings, required non-empty; GET/POST/etc.)
- headerRules (list, required non-null; may be empty list): {direction REQUEST|RESPONSE, action ADD|REMOVE, headerName, headerValue (required for ADD)}

RouteResponse fields:
- id (Long), organizationId (Long), routeId (String), name, pathPattern, targetBaseUrl, targetPathPrefix, requestsPerMinute, responseTimeoutMs, idempotencyEnabled, active, configurationVersion (Long), allowedMethods (Set<String>), headerRules (List<HeaderRuleResponse> {id, direction, action, headerName, headerValue}), createdAt (LocalDateTime), updatedAt (LocalDateTime)

RouteVersionResponse: {id, routeId, versionNumber, changeType, configurationSnapshot (JSON string), createdAt}
AuditRecordResponse: {id, actor, action, resourceType, resourceId, correlationId, durationMs, result, details, createdAt}

Errors: ErrorResponse {status (int), message (String), errors (Map<String,String> or null), timestamp (LocalDateTime)}.
Validation errors: 400 with errors map field->message.
Conflict: 409 for duplicate routeId (message "Route ID already exists for this organization").
Not found: 404 "Route not found".
Forbidden: 403 for tenant identity missing / org inactive.

### Analytics (port 8082, requires JWT; /api/analytics/** requires TENANT_ADMIN or PLATFORM_ADMIN; /api/platform/analytics/** requires PLATFORM_ADMIN)

Authentication: JWT bearer from login. Roles in JWT claim `role`. Tenant users have `organizationId` claim (number).

Aggregation formulas:
- success = 2xx+3xx (200–399)
- failed = 4xx+5xx (400–599)
- errorRate = failed / total * 100
- successRate = success / total * 100

| Path | Method | Query | Response | Roles |
|---|---|---|---|---|
| /api/analytics/summary | GET | from (ISO Instant, optional) to (ISO Instant, optional) | SummaryResponse { totalRequests, successRequests, failedRequests, clientErrorRequests, serverErrorRequests, rateLimitedRequests, averageLatencyMs, successRate, errorRate } | TENANT_ADMIN (own org only) or PLATFORM_ADMIN |
| /api/analytics/routes | GET | from / to / routeId | List<RouteAnalyticsResponse> { routeId, totalRequests, averageLatencyMs } | TENANT_ADMIN (own org) or PLATFORM_ADMIN |
| /api/analytics/status-codes | GET | from / to | List<StatusCodeCountResponse> { statusCode (Integer from $ifNull($responseStatus,$statusCode)), count } | TENANT_ADMIN or PLATFORM_ADMIN |
| /api/analytics/timeseries | GET | from / to / interval (hour|day) | List<TimeSeriesPointResponse> { bucket (Instant), count (Long) } | TENANT_ADMIN or PLATFORM_ADMIN |
| /api/analytics/requests | GET | from / to / routeId / method / outcome / rateLimited / page (default 0) / size (default 20) | Page<AccessEvent> { content: List<AccessEvent>, total, size, number } (sorted by occurredAt desc) | TENANT_ADMIN (own org) or PLATFORM_ADMIN; orgId override required for PLATFORM_ADMIN |
| /api/analytics/requests/{eventId} | GET | path eventId | AccessEvent { eventId, schemaVersion, occurredAt, correlationId, organizationId, routeId, routeName, configurationVersion, requestMethod, routePath, responseStatus (Integer), outcome (String), rateLimited (Boolean), durationMs (long), rateLimitLimit (String), rateLimitRemaining (String) } | TENANT_ADMIN (own org) or PLATFORM_ADMIN |
| /api/platform/analytics/organizations | GET | from (ISO, optional) to (ISO, optional) | List<OrganizationAnalyticsResponse> { organizationId, totalRequests, successRequests, clientErrorRequests, serverErrorRequests, rateLimitedRequests, averageLatencyMs } | PLATFORM_ADMIN only |

RouteAnalyticsResponse: { routeId, totalRequests, averageLatencyMs (Double) }
StatusCodeCountResponse: { statusCode (Integer), count (Long) }
TimeSeriesPointResponse: { bucket (Instant), count (Long) }
OrganizationAnalyticsResponse: { organizationId (Long), totalRequests, successRequests, clientErrorRequests, serverErrorRequests, rateLimitedRequests, averageLatencyMs (Double) }

SummaryResponse: { totalRequests (Long), successRequests (Long), failedRequests (Long), clientErrorRequests (Long), serverErrorRequests (Long), rateLimitedRequests (Long), averageLatencyMs (Double), successRate (Double), errorRate (Double) }

Tenant isolation: TENANT_ADMIN queries are restricted to their organizationId from JWT. If requestedOrganizationId is present and differs from JWT orgId, 403 "Cannot query another organization". PLATFORM_ADMIN must provide organizationId; if not, 400 "organizationId is required for platform admin".

Errors: ErrorResponse { status, message, errors, timestamp }.

If schemaVersion is missing from incoming event: AccessEventConsumer logs and ignores message.
If responseStatus is missing from incoming event: AccessEventConsumer logs and ignores message.
If durationMs is null or negative: AccessEventConsumer logs and ignores message.
Duplicate eventId (by unique index): saved event ignored (DuplicateKeyException caught silently).
AccessEvent document indexes: unique index on eventId, compound index {organizationId:1, occurredAt:-1}, compound index {organizationId:1, routeId:1, occurredAt:-1}.


### Smart Gateway (port 8080)

- GET /health — public — {serviceName, serviceDescription, appStatus}
- /** — public (permitAll) — proxies to upstream based on route registry. Responses vary. Gateway returns JSON error body {status, message, correlationId, timestamp} on 404/405/429/502/504. Sets X-Correlation-ID header. Rate limit headers: X-RateLimit-Limit, X-RateLimit-Remaining, Retry-After (on 429).
- No management/admin endpoints exposed by gateway directly. Route config comes from API Management via /api/gateway/routes (requires GATEWAY_SERVICE JWT).

### Pagination contract

- Spring Data Page JSON: {content: [...], pageable: {pageNumber, pageSize, sort, offset, paged, unpaged}, totalElements, totalPages, last, size, number, sort, numberOfElements, first, empty}.
- /api/analytics/requests uses page (0-based) and size query params; default page=0, size=20. Sorted by occurredAt desc.

### Smart Gateway proxy error responses

- 404: {status:404, message:"No active route matches this request", correlationId, timestamp}
- 405: {status:405, message:"HTTP method is not allowed for this route", correlationId, timestamp} + Allow header
- 429: {status:429, message:"Rate limit exceeded", correlationId, timestamp}
- 502: {status:502, message:"Target service is unavailable", correlationId, timestamp}
- 504: {status:504, message:"Target service timed out", correlationId, timestamp}

### CORS requirements

- No CORS configuration exists in any of the three services.
- Frontend on a different origin (e.g., Vite dev server on 5173) cannot call backends without a backend CORS change.
- Required backend change (separately approved): add CORS config to all three services, or use a Vite proxy to backend during dev. Documented as blocker.

### Notes / limitations

- No OpenAPI/Swagger endpoints detected.
- Date/time format: ISO-8601 Instant (UTC) for analytics from/to; LocalDateTime (no zone) for management createdAt/updatedAt.
- No search/pagination for routes or organizations (returns full lists).
- No logout/refresh token endpoints.
- No user/role administration endpoints beyond tenant admin creation.
- No rate-limit policy editor endpoints.
- No health response body for gateway beyond {serviceName, serviceDescription, appStatus}.
