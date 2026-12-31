# syntax=docker/dockerfile:1
# Packages prebuilt React static assets into an unprivileged Nginx reverse proxy.
# Build the assets first from the repository root:
#   (cd frontend && npm ci && npm run build)
# Then build the image:
#   docker build -f deployment/docker/frontend.Dockerfile -t gatekeeper-frontend .

FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime
COPY deployment/nginx/nginx.conf /etc/nginx/conf.d/default.conf
COPY frontend/dist /usr/share/nginx/html

USER 101
EXPOSE 8080
HEALTHCHECK --interval=20s --timeout=15s --start-period=60s --retries=5 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
