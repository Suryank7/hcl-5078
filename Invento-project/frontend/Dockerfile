# Runtime image for the console: it serves the static build from frontend/dist.
# Build the files first, from frontend/:
#   npm ci && npm run build
#   docker build -t invento-frontend .
FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY dist /usr/share/nginx/html
EXPOSE 80

# 127.0.0.1, not localhost: localhost resolves to ::1 and nginx only listens on IPv4.
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1/healthz >/dev/null || exit 1
