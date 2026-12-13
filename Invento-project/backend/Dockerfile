# Runtime image for one service. It uses the jar built by local Maven, so no
# Maven build runs inside Docker. Do these steps from backend/:
#   mvn -B -ntp -DskipTests package
#   docker build -f Dockerfile.base -t invento-base:latest .
#   docker build --build-arg MODULE=inventory-service -t invento/inventory-service .
FROM invento-base:latest

ARG MODULE
COPY ${MODULE}/target/${MODULE}-1.0.0-SNAPSHOT.jar /app/app.jar

USER app
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]
