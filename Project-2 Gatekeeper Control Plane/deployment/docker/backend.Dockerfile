# syntax=docker/dockerfile:1
# Packages a prebuilt Spring Boot executable jar into a minimal non-root runtime image.
# Build the jar first from the service directory:
#   ./mvnw -B clean package -DskipTests
# Then build the image with the service directory as build context:
#   docker build -f ../deployment/docker/backend.Dockerfile -t gatekeeper-api-management .

ARG SERVICE
FROM eclipse-temurin:27-jre-alpine AS runtime
ARG SERVICE
LABEL com.hcl.gatekeeper.service="${SERVICE}"
RUN addgroup -S app && adduser -S -G app app
WORKDIR /app

COPY target/*-SNAPSHOT.jar /app/app.jar

USER app
ENV SERVER_PORT=8080 \
    JAVA_OPTS="-XX:MaxRAMPercentage=50 -XX:MaxMetaspaceSize=160m -XX:+ExitOnOutOfMemoryError -Djava.security.egd=file:/dev/./urandom"

HEALTHCHECK --interval=20s --timeout=15s --start-period=60s --retries=5 \
  CMD sh -c 'wget -q -O /dev/null "http://127.0.0.1:${SERVER_PORT}/health" || exit 1'

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]
