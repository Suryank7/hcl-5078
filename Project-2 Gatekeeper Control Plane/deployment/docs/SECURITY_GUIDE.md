# Gatekeeper Security Guide

## Credential exposure and rotation

Earlier versions of the repository contained development defaults in
`application.properties`, `compose.yaml` and the root `README.md`, and some values were
committed to Git history. Those values must be considered compromised. They were removed
from the current working tree, but they remain in Git history. Do not reuse them.

Rotation actions in the current working tree:

- JWT signing secret: no hardcoded fallback exists. `api-management-service` and
  `analytics-service` read the same `GATEKEEPER_JWT_SECRET` environment variable. Startup
  fails if it is missing or shorter than 32 bytes (HS256 minimum).
- MySQL: root password and the application user password are required environment
  variables. The production stack creates a dedicated `gatekeeper_app` user scoped to the
  application database; the application does not connect as root.
- MongoDB: root password and a dedicated `gatekeeper_analytics_app` user (read/write on
  `gatekeeper_analytics` only) are created by `deployment/mongo/init.js`.
- Redis: `GATEKEEPER_REDIS_PASSWORD` is required and the gateway authenticates with it.
- Gateway-service and platform-admin seeded accounts: `GATEKEEPER_BOOTSTRAP_ROTATE_CREDENTIALS=true`
  causes `BootstrapCredentialInitializer` to replace the Flyway-seeded BCrypt hashes with
  the environment-supplied passwords using the application's `BCryptPasswordEncoder`.
  This is disabled by default for local development and must be explicitly enabled.
- Kafka: broker has no authentication (single-node PLAINTEXT on an internal Docker
  network). It is not published to the host. Add SASL/TLS before moving the broker outside
  a trusted private network.

Production checklist after any exposure:

1. Generate new values with `deployment/scripts/generate-env.sh` (or a secret manager).
2. Distribute them through a secret manager or host environment, never through Git.
3. Rotate MySQL/MongoDB passwords at the database level for existing volumes (recreating a
   database user does not change the password of an existing user).
4. Invalidate old JWTs by rotating `GATEKEEPER_JWT_SECRET`; all services must restart with
   the same new value.
5. Purge old secrets from Git history only with explicit owner approval and coordinated
   force-push/credential revocation; history rewrite was not performed in Stage 6.

## Configuration and startup validation

- Missing required variables fail startup or `docker compose config` immediately.
- JWT secret minimum length is validated in `SecurityConfig` in both validating services.
- No secrets exist in frontend code or `VITE_` variables. Production frontend uses
  same-origin paths only (`/backend/management`, `/backend/gateway`, `/backend/analytics`).
- `.env` files are ignored by `deployment/.gitignore` and the root `.dockerignore`.
- The repository includes `deployment/scripts/scan-secrets.sh` for working-tree scanning.
  It is a lightweight guard, not a full Git history scanner.

## Application security controls

- Tenant isolation and role rules are unchanged: platform endpoints require
  `PLATFORM_ADMIN`, tenant endpoints require `TENANT_ADMIN`, gateway route fetch requires
  `GATEWAY_SERVICE`, and tenant analytics are restricted to the JWT `organizationId` claim.
- Authentication remains stateless Bearer JWT with in-memory browser storage.
- CSRF is disabled for stateless JWT APIs; no cookie-based session exists.
- Spring error responses do not include exception messages or stack traces
  (`server.error.include-message=never`, `server.error.include-stacktrace=never`).
- Gateway access-event logs include correlation ID, route, status and duration only. Request
  and response bodies, authorization headers and credentials are never logged.
- Analytics rejects and does not log raw invalid payload contents beyond a warning message.

## Network exposure

Only the frontend Nginx proxy publishes a host port (`GATEKEEPER_HTTP_PORT`, default 8088).
The optional `api-edge` service (profile `edge`) additionally publishes the HTTPS API port
(443) and HTTP redirect port (80). MySQL, MongoDB, Kafka, Redis and all three backend
services have no `ports:` mapping and are attached only to the internal `internal` bridge
network. Do not publish database or broker ports in production.

The Nginx reverse proxy:

- strips `/backend/management`, `/backend/gateway` and `/backend/analytics` exactly like the
  Vite development proxy;
- serves the SPA with `try_files ... /index.html`;
- caches hashed `/assets/` for one year immutably and marks `index.html` `no-cache`;
- sets `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`,
  `Permissions-Policy` and a same-origin `Content-Security-Policy`;
- limits request bodies to 1 MB and rejects dotfiles;
- uses same-origin requests, so no permissive CORS header or wildcard origin is needed.

## Container hardening

- Backend images run as a non-root `app` user on `eclipse-temurin:27-jre-alpine`.
- Frontend Nginx runs as UID 101 (`nginxinc/nginx-unprivileged`).
- All application containers set `no-new-privileges:true` and memory limits.
- Health checks use the public `/health` endpoints.
- Graceful shutdown is enabled (`server.shutdown=graceful`, 30 s container stop grace).

## Upstream target policy

Both API Management (on route save) and the smart gateway (before every upstream call)
evaluate the target host, port and resolved addresses:

- always blocked in ENFORCE mode: loopback (`127.0.0.0/8`, `::1`), link-local and cloud
  metadata addresses (`169.254.0.0/16`, `fd00:ec2::254`, `100.100.100.200`), unspecified
  and multicast addresses, and metadata hostnames (`metadata.google.internal`, `metadata`);
- allowlist: `GATEKEEPER_UPSTREAM_ALLOWED_HOSTS` accepts exact hostnames, `*.domain`
  suffixes, IP addresses and CIDR ranges. Empty means the allowlist check is off;
- ports: optional `GATEKEEPER_UPSTREAM_ALLOWED_PORTS` (empty means any port);
- route URLs with embedded credentials or without a host are always rejected.

`GATEKEEPER_UPSTREAM_POLICY_MODE=AUDIT` (default) logs `upstream_policy_audit` in API
Management and `gateway_upstream_policy_audit` in the gateway and lets the request or save
continue. `ENFORCE` rejects the route save with 400 and blocks the gateway call with 502
`UPSTREAM_BLOCKED`. `ENFORCE` requires a non-empty `GATEKEEPER_UPSTREAM_ALLOWED_HOSTS`:
if the allowlist is empty, API Management and the gateway fail to start with an error.
Fill the allowlist from audit logs before switching to ENFORCE.
The DNS-resolved addresses are checked at call time to reduce DNS rebinding risk.
An egress firewall or network policy is still recommended as the final guard.

The route details page has a Test connection action (`POST
/api/tenant/routes/{id}/test-connection`). It calls the route target path with a GET request
and the route timeout, and returns reachable, HTTP status, duration and policy warnings.
In AUDIT mode the test still runs and shows the policy violations as warnings. In ENFORCE
mode a target that violates the policy is rejected with 400 and no request is sent.

## Remaining security limitations

- Kafka has no TLS/SASL authentication; it is isolated on the internal network.
- JWT secret is shared HS256 across API Management and Analytics; asymmetric signing keys
  would allow tighter key separation in a larger deployment.
- No refresh-token or server-side logout endpoint exists.
- The default stack serves HTTP on the private host port. Use the optional `api-edge`
  service (`--profile edge`, config in `deployment/nginx/edge-api.conf`) or the company's
  own TLS load balancer in front of the gateway for public partner traffic. The edge
  service terminates TLS 1.2/1.3, adds HSTS, blocks `/internal/` and dotfiles, and proxies
  only public gateway routes. The control-plane UI is not served on the public edge.
- The gateway reads the client IP for rate limiting from `X-Forwarded-For` only when the
  direct peer is a trusted proxy (`server.forward-headers-strategy=native` and Tomcat
  `internal-proxies`, private ranges by default). For a load balancer outside those
  ranges, set `SERVER_TOMCAT_REMOTEIP_INTERNAL_PROXIES` to a regex of the proxy addresses
  in the `smart-gateway` service. Never publish backend ports directly.
- Caller identity for public partner routes (API keys or OAuth2) and company SSO with MFA
  are not implemented yet; see Section 17 of the project report for the fix plan.
- The upstream target allowlist defaults to AUDIT mode. Before public production use,
  configure the allowlist and switch `GATEKEEPER_UPSTREAM_POLICY_MODE` to `ENFORCE`.
- Docker secrets or an external secret manager should replace `.env` distribution on a
  shared production host.
