# Running the Invento project locally (VS Code PowerShell)

## 1. Prerequisites
- Docker Desktop installed and running.
- Node.js 18+ and Java 27 (Temurin) on PATH.
- A `.env` file in the project root (copy from `.env.example`).

## 2. Prepare .env
In VS Code PowerShell (project root):
```
Copy-Item .env.example .env
```
Open `.env` and set real values. For a local demo, set:
```
DEMO_USERS_ENABLED=true
```
This seeds the four demo accounts on first start (only when no users exist).

## 3. Build backend jars and base image (one time)
```
cd backend
.\mvnw.cmd -B -ntp -DskipTests package
cd ..
docker build -f backend/Dockerfile.base -t invento-base:latest backend
```

## 4. Start the stack
From project root:
```
docker compose up -d
```
Wait 8 to 10 minutes for all services to become healthy. Check status:
```
docker compose ps
```
All services should show "healthy". If a service shows "unhealthy", read its logs:
```
docker compose logs --tail=40 <service-name>
```

## 5. Check all databases are connected
Each service has its own schema. Verify with:
```
docker exec -it invento-mysql-1 mysql -uroot -p$env:MYSQL_ROOT_PASSWORD -e "SHOW DATABASES;"
```
You should see: inventory_auth, inventory_catalog, inventory_stock, inventory_orders, inventory_notifications.

Check tables exist (Flyway ran):
```
docker exec -it invento-mysql-1 mysql -uroot -p$env:MYSQL_ROOT_PASSWORD -e "USE inventory_auth; SHOW TABLES;"
```
Repeat for inventory_catalog, inventory_stock, inventory_orders, inventory_notifications.

## 6. Seed test data if databases are empty
If demo users are not present, re-check that `DEMO_USERS_ENABLED=true` is in `.env` and recreate auth-service:
```
docker compose up -d --force-recreate auth-service
```
Then log in via the gateway to get a token and create data through the UI or API:
- Log in as admin / Admin@12345 at http://localhost:5173
- Create a warehouse and a product in the console.
- Receive stock (creates inventory movement).
- Create an order and confirm it (reserves stock).

You can also run the provided E2E script to seed and verify:
```
node C:/Users/lalit/AppData/Local/Temp/e2e-docker-check.mjs
node C:/Users/lalit/AppData/Local/Temp/notif-check.mjs
```

## 7. Show the working in the browser
- Frontend console: http://localhost:5173
- API gateway: http://localhost:8080
- Eureka registry: http://localhost:8761
- Swagger UI: http://localhost:8081/swagger-ui.html (auth), 8082 (catalog), 8083 (inventory), 8084 (order)

Log in with admin / Admin@12345. Navigate to Warehouses, Products, Inventory, Orders, Notifications to confirm data flows.

## 8. Stop the stack
```
docker compose down
```
To also remove data volumes:
```
docker compose down -v
```

## Troubleshooting
- If Docker Desktop hangs, restart it and run `docker compose up -d` again.
- If a service shows "unhealthy", check its logs with `docker compose logs`.
- If notification-service fails to start, ensure Kafka is healthy first; the compose file now waits for Kafka health.