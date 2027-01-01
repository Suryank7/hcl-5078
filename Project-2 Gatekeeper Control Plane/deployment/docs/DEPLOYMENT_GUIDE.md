# Gatekeeper Deployment Guide

This guide describes the provider-neutral Docker Compose deployment. No cloud provider,
domain or external account is required or assumed. Verify the stack locally first, then run
the same images and configuration on any Docker host that meets the resource sizing in
`../docs/SECURITY_GUIDE.md` and the Stage 6 report.

## Prerequisites

- Docker Engine with Compose v2 (local verification used Docker Desktop on Windows).
- At least 4 GB of free memory for the stack; 8 GB total is recommended for the host.
- Repository checkout. No local Java or Node installation is required for the Docker build.

## 1. Prepare environment variables

```bash
cd <repository-root>
bash deployment/scripts/generate-env.sh
# or: cp deployment/.env.example deployment/.env  and edit all CHANGE_ME values
chmod 600 deployment/.env
```

`generate-env.sh` creates cryptographically random hex values for the JWT secret, MySQL,
MongoDB, Redis, gateway-service and platform-admin credentials. It never prints the values.
Keep `deployment/.env` out of version control (it is listed in `deployment/.gitignore`).

Never put secrets in `VITE_` variables: Vite embeds them in the browser bundle.

## 2. Validate configuration

```bash
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env config > /dev/null
echo $?
```

Expected: exit code 0 and no output. This validates syntax and checks that required variables
are set. Do not print the rendered output because it contains the resolved secrets.

## 3. Build application artifacts and images

The Dockerfiles package prebuilt artifacts into minimal runtime images. Build the artifacts
first (reproducibly with the pinned toolchains):

```bash
(cd frontend && npm ci && npm run build)
(cd api-management-service && ./mvnw -B -q package -DskipTests)
(cd smart-gateway-service && ./mvnw -B -q package -DskipTests)
(cd analytics-service && ./mvnw -B -q package -DskipTests)

docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env build
```

Images built:

| Image | Dockerfile | Build context |
|---|---|---|
| `gatekeeper-api-management` | `deployment/docker/backend.Dockerfile` (`SERVICE=api-management-service`) | repository root |
| `gatekeeper-smart-gateway` | `deployment/docker/backend.Dockerfile` (`SERVICE=smart-gateway-service`) | repository root |
| `gatekeeper-analytics-service` | `deployment/docker/backend.Dockerfile` (`SERVICE=analytics-service`) | repository root |
| `gatekeeper-frontend` | `deployment/docker/frontend.Dockerfile` | repository root |

The backend image is multi-stage: Maven Wrapper build on JDK 27, runtime on JRE 27 Alpine
as a non-root user. The frontend is built with Node 22 and served by Nginx running as a
non-root user.

## 4. Start infrastructure

```bash
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env up -d mysql mongodb redis kafka
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env ps
```

Wait until all four show `healthy`. MySQL, MongoDB and Kafka use named persistent volumes.
Redis is a disposable rate-limit cache and has no volume (rate-limit windows expire after
60 seconds).

## 5. Start backend services and reverse proxy

```bash
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env up -d
```

Compose enforces startup order through health checks:

- `api-management-service` waits for MySQL and Kafka, runs Flyway migrations, validates the
  schema (`ddl-auto=validate`) and optionally rotates the seeded `gateway-service` and
  `platform-admin` passwords to the values in `deployment/.env`.
- `smart-gateway-service` waits for API Management, Kafka and Redis.
- `analytics-service` waits for MongoDB and Kafka.
- `frontend` waits for the three backend services.

## 6. Check health

```bash
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env ps

# Public entrypoint and same-origin health proxying
curl -i http://127.0.0.1:8088/
curl -s http://127.0.0.1:8088/backend/management/health
curl -s http://127.0.0.1:8088/backend/gateway/health
curl -s http://127.0.0.1:8088/backend/analytics/health
```

Expected: HTTP 200 from `/`, three health payloads with `UP` (management includes
`"dbStatus":"UP"`). Backend ports 8080/8081/8082 and database ports 3306/27017/6379/9092
are not published on the host.

Example login check (replace with the values stored in `deployment/.env`):

```bash
curl -s -X POST http://127.0.0.1:8088/backend/management/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"platform-admin","password":"<from deployment/.env>"}'
```

Do not paste tokens or passwords into tickets, logs or reports.

## 6a. Optional: public HTTPS API edge

To give partners an HTTPS API endpoint, use either the optional `api-edge` service or the
company's existing TLS load balancer.

With the bundled `api-edge` service:

```bash
# Put the certificate and private key in deployment/nginx/certs (or set GATEKEEPER_TLS_CERT_DIR)
# Files: fullchain.pem and privkey.pem. Do not commit certificates or keys.
mkdir -p deployment/nginx/certs
# copy fullchain.pem and privkey.pem into deployment/nginx/certs

docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env --profile edge up -d api-edge
curl -s https://<api-host>/health
curl -s https://<api-host>/<organization-slug>/<route-path>
```

The edge serves only public gateway routes on HTTPS. It blocks `/internal/` and dotfiles,
adds HSTS, and redirects HTTP to HTTPS. The control-plane UI stays on the internal frontend
host. The gateway listens only on the internal network.

With the company's own load balancer or reverse proxy:

- terminate TLS at the load balancer and forward to the gateway over the private network;
- send `X-Forwarded-For` (append the real client IP) and `X-Forwarded-Proto: https`;
- if the load balancer address is outside private ranges, set
  `SERVER_TOMCAT_REMOTEIP_INTERNAL_PROXIES` in the `smart-gateway` service to a regex of
  the trusted proxy IP addresses, so rate limiting uses the real client IP and not the
  proxy IP;
- block `/internal/` at the load balancer as well.

Rate limiting uses the client IP derived from `X-Forwarded-For` only when the direct peer
is a trusted proxy. A client cannot spoof the value through the bundled proxies because
they append the real peer address.

## 6b. Upstream target allowlist: audit first, then enforce

API Management checks the target of every route save or update. The smart gateway checks
the resolved target address before every upstream call. Loopback, link-local/cloud metadata
addresses and metadata hostnames are on the block list. All other targets are compared
with the optional allowlist.

Default mode is `AUDIT`: violations are logged and traffic is not blocked. This keeps
existing routes working while the allowlist is built.

```bash
# 1. Optional: set candidate allowlist entries in deployment/.env (do not include secrets).
#    Comma-separated exact host, *.domain, IP or CIDR; ports are optional.
#    Example: GATEKEEPER_UPSTREAM_ALLOWED_HOSTS=api-management,*.internal.example.com,10.20.0.0/16
#             GATEKEEPER_UPSTREAM_ALLOWED_PORTS=80,443,8081
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env up -d api-management smart-gateway

# 2. Review audit logs after normal traffic and route edits
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env logs api-management | grep upstream_policy_audit
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env logs smart-gateway | grep gateway_upstream_policy_audit

# 3. When no legitimate target is missing from the allowlist, switch to ENFORCE
#    Edit deployment/.env: GATEKEEPER_UPSTREAM_POLICY_MODE=ENFORCE
#    Keep GATEKEEPER_UPSTREAM_ALLOWED_HOSTS non-empty; ENFORCE fails startup without it.
#    then recreate both services
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env up -d api-management smart-gateway
```

In `ENFORCE` mode, a route save with a blocked target returns 400 with the violation reason,
and a gateway call to a blocked target returns 502 with outcome `UPSTREAM_BLOCKED`.
`ENFORCE` requires a non-empty `GATEKEEPER_UPSTREAM_ALLOWED_HOSTS`. If the allowlist is
empty, both services refuse to start and log an error that names the missing variable.
Routes saved before ENFORCE mode are not changed in the database, but the gateway will block
their calls at runtime if the target violates the policy. Always populate the allowlist
first and test a normal route call after switching.

Use the **Test connection** action on the route details page to check a saved route target.
It sends a GET request to the target path with the route timeout and shows the result:
HTTP status and duration, or the failure reason. In AUDIT mode it also shows policy warnings;
in ENFORCE mode a blocked target returns an error and no request is sent.

## 7. Update application versions

```bash
git pull
bash deployment/scripts/backup-mysql.sh
bash deployment/scripts/backup-mongodb.sh
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env build
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env up -d
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env ps
```

Database migrations run automatically through Flyway on API Management startup. Do not
downgrade across incompatible Flyway migrations without a tested database restore.

## 8. Roll back a failed update

1. Stop the application services (leave infrastructure and volumes running):

   ```bash
   docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env stop frontend smart-gateway analytics-service api-management
   ```

2. Check out the previous known-good Git revision (images are tagged per build; for a
   repeatable rollback, tag images before deployment, for example `docker tag <image> <image>:previous`).
3. If the failed release applied an incompatible schema change, restore the pre-update
   database backup with `deployment/scripts/restore-mysql.sh` / `restore-mongodb.sh`.
4. Rebuild or retag the previous images and start:

   ```bash
   docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env up -d --build
   ```

5. Re-run backup, restore and update procedures only after the stack is healthy.

## 9. Stop or remove

```bash
# Stop containers, keep all persistent volumes and data
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env stop

# Start again
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env start

# Remove containers and network, keep named volumes (data preserved)
docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env down

# DESTRUCTIVE: also delete volumes and all data
# docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env down -v
```

Never use `down -v` on a deployment whose data must be preserved.

## Isolated restore test project

The Compose file sets a top-level project name, but a different name can be selected with
`--project-name` or `COMPOSE_PROJECT_NAME`. Use a separate project name with a different
`GATEKEEPER_HTTP_PORT` to test restores without touching the production volumes:

```bash
COMPOSE_PROJECT_NAME=gatekeeper-restore GATEKEEPER_HTTP_PORT=18088 \
  docker compose -f deployment/docker-compose.prod.yml --env-file deployment/.env up -d mysql mongodb
```

The restore scripts honour `ENV_FILE`, `COMPOSE_PROJECT_NAME` and `ALLOW_RUNNING_APPS`.
