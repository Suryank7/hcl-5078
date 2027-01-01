# Gatekeeper production deployment package

Provider-neutral Docker Compose deployment for the Gatekeeper platform. It builds three
Spring Boot services and the React frontend, serves all traffic through one Nginx reverse
proxy, and keeps MySQL, MongoDB, Kafka and Redis on an internal Docker network.

## Contents

- `docker-compose.prod.yml` — production-like stack
- `.env.example` — sanitized environment variable template
- `docker/backend.Dockerfile` — multi-stage Spring Boot image (parameterized by `SERVICE`)
- `docker/frontend.Dockerfile` — React build + unprivileged Nginx image
- `nginx/nginx.conf` — SPA fallback, same-origin API reverse proxy, security headers, caching
- `nginx/edge-api.conf` — optional public HTTPS API edge (TLS termination, HSTS, direct gateway proxy; service `api-edge`, profile `edge`)
- `mongo/init.js` — MongoDB app user and `access_events` indexes
- `scripts/` — env generation, backup, restore and secret scan helpers
- `docs/` — deployment, security, backup/recovery and troubleshooting guides

## Quick start

```bash
# From the repository root
bash deployment/scripts/generate-env.sh
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env config > /dev/null

# Build artifacts first, then build images
(cd frontend && npm ci && npm run build)
(cd api-management-service && ./mvnw -B -q package -DskipTests)
(cd smart-gateway-service && ./mvnw -B -q package -DskipTests)
(cd analytics-service && ./mvnw -B -q package -DskipTests)
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env up -d --build

docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env ps
curl -I http://127.0.0.1:8088/
```

Only the frontend proxy port (`GATEKEEPER_HTTP_PORT`, default `8088`) is published to the host.
Backend services and databases are reachable only on the internal Compose network.

For a public HTTPS API endpoint, enable the optional edge with
`--profile edge` and a certificate in `deployment/nginx/certs` (see
`docs/DEPLOYMENT_GUIDE.md`, section 6a). The control-plane UI is not exposed on the edge.
The gateway uses the real client IP from trusted proxies for rate limiting.

Upstream target policy defaults to `AUDIT` (logs only). Configure
`GATEKEEPER_UPSTREAM_ALLOWED_HOSTS` (and optional `GATEKEEPER_UPSTREAM_ALLOWED_PORTS`),
review the `upstream_policy_audit` / `gateway_upstream_policy_audit` logs, then switch
`GATEKEEPER_UPSTREAM_POLICY_MODE` to `ENFORCE` (see `docs/DEPLOYMENT_GUIDE.md`, section 6b).
`ENFORCE` requires a non-empty `GATEKEEPER_UPSTREAM_ALLOWED_HOSTS`; services fail to start
when it is empty. Route details has a **Test connection** action to check a saved target.

See [docs/DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md) for the full runbook,
[docs/SECURITY_GUIDE.md](docs/SECURITY_GUIDE.md) for security operations,
[docs/BACKUP_AND_RECOVERY.md](docs/BACKUP_AND_RECOVERY.md) for backup and restore, and
[docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) for failure handling.
