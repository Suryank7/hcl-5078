# Gatekeeper Troubleshooting

## First checks

```bash
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env ps
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env logs --tail=100 <service>
```

Do not paste `.env` contents or login tokens into logs, tickets or reports.

## Configuration fails before startup

**Symptom:** `required variable ... is missing a value` from `docker compose config`, or
Spring fails with an unresolved placeholder.

**Cause:** `deployment/.env` is missing or incomplete.

**Fix:** run `deployment/scripts/generate-env.sh` or copy `.env.example` to `.env` and set
every value. All variables named with `${VAR:?...}` in `docker-compose.prod.yml` are
required. Never reuse the old development credentials.

**Symptom:** API Management or Analytics exits with
`GATEKEEPER_JWT_SECRET must be set and at least 32 bytes long`.

**Fix:** provide a 32+ byte random JWT secret; use the same value for both services.

## Health checks fail

| Symptom | Likely cause | Check/Fix |
|---|---|---|
| API Management health check fails but `/health` returns 200 with `dbStatus:"DOWN"` | MySQL not ready or wrong app credentials | Check `mysql` health; inspect API Management logs; verify `GATEKEEPER_MYSQL_APP_USER/PASSWORD`; remember the app user is created only on a fresh MySQL volume |
| `api-management` exits with Flyway checksum/validation error | Schema drift or changed existing migration | Never edit applied Flyway migrations; restore backup or add a new `V4__...` migration |
| Gateway health check fails | API Management login failed, Redis auth failed, or port not started | Check `smart-gateway` logs; verify gateway-service password matches API Management bootstrap value and Redis password matches |
| Analytics health check fails | MongoDB auth/index issue or Kafka startup error | Check `mongodb` health and `analytics-service` logs; verify `GATEKEEPER_MONGO_APP_USER/PASSWORD` and that the volume was initialized with `init.js` |
| Nginx health check fails or returns 502 | Backend container unhealthy or crash | Check backend health and `frontend` logs |
| Kafka health check never becomes healthy | Listener/advertised listener or disk issue | Check `kafka` logs; internal advertised listener must be `kafka:9092`; confirm volume writable |

On an **existing** MySQL/MongoDB data volume, the image's first-run init scripts do not
re-run. The application user and password must be created/rotated inside the running
database before the backend services can connect with new credentials.

## Memory and JVM issues

- The Stage 5 verification saw Analytics Metaspace `OutOfMemoryError` with a too-small
  metaspace limit. Production images use `-XX:MaxMetaspaceSize=160m` and heap capped at
  256 MB per service (`JAVA_OPTS` in Compose).
- Container limits: MySQL 640 MB, MongoDB 640 MB, Kafka 896 MB, Redis 128 MB, each backend
  512 MB, frontend 64 MB. Ensure the Docker host has enough memory for the VM plus these
  limits; on a low-memory desktop, stop unrelated workloads.
- If a service is killed, check `docker inspect <container> --format '{{.State.OOMKilled}}'`
  and `docker stats --no-stream`.

## Gateway returns 502/504/503

- **404** — no active route matches the request path. Confirm route is active and its
  `pathPattern` matches the path after the `/backend/gateway` prefix is stripped.
- **405** — HTTP method not in `allowedMethods`.
- **429** — Redis rate limit for route + client IP exceeded; key expires after 60 seconds.
- **502** — upstream target unreachable or invalid URL.
- **504** — upstream exceeded `responseTimeoutMs`.
- **503** — rate limiter unavailable (Redis unreachable or wrong password). Note gateway
  fails closed on rate-limit errors.

Gateway response always includes `X-Correlation-ID`; use it to find the matching
`gateway_request` log line and the `access_events` document in MongoDB.

## Telemetry missing

- Gateway request returns but Analytics shows no event:
  1. Confirm Kafka container is healthy and topic `gateway-access-events` exists.
  2. Check gateway logs for `Could not publish gateway access event`.
  3. Check `analytics-service` logs for `Stored access event eventId=...`.
  4. Confirm MongoDB index/collection and app user permissions.
- Analytics can be down while gateway still proxies requests by design. Start Analytics
  and it consumes from the earliest available offset.
- Duplicate event delivery is suppressed by the unique `eventId` index.

## Frontend loads but API calls fail

- Verify Nginx proxies `/backend/management/`, `/backend/gateway/`, `/backend/analytics/`
  and strips the prefix. Test `curl -i http://127.0.0.1:8088/backend/gateway/health`.
- Browser calls are same-origin; do not add CORS headers or wildcard origins.
- Check `frontend` logs and confirm the built `dist` is inside `/usr/share/nginx/html`.
- SPA deep links rely on `try_files ... /index.html`; do not remove it.

## Browser shows session lost after refresh

By design the JWT is held in memory only (`AuthContext`); refresh signs the user out. There
is no refresh-token endpoint. This is a documented application limitation, not a proxy
defect.

## Reset tips (isolated environments only)

Never delete volumes on a deployment whose data matters. For a disposable test project:

```bash
docker compose --project-name <test-project> -f deployment/docker-compose.prod.yml --env-file deployment/.env down -v
```
