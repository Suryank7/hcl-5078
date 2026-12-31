# HRMS Microservices — End-to-End Guide

HRMS has four Spring Boot services, one MySQL database, and one React frontend.

| Service | Folder | Internal port | Role |
| --- | --- | --- | --- |
| Eureka Server | `hrmseurekaserver` | 8761 | Service registry |
| Attendance Service | `hrmsdatabse` | 8081 | Employees, login, attendance |
| Payroll Service | `hrmspayroll` | 8082 | Salary structure, payroll |
| API Gateway | `hrmsapigateway` | 8080 | Single entry point for API calls |
| Frontend | `hrmsfrontend` | 80 (nginx) | React UI |
| MySQL | (Docker image) | 3306 | Database `abeshclhrms` |

Flow: Browser → Frontend (nginx) → Gateway → Attendance / Payroll. The gateway and services find each other through Eureka. Payroll calls Attendance through Eureka and Feign.

---

## 1. Files for Docker

| File | Use |
| --- | --- |
| `docker-compose.yml` | Starts MySQL, Eureka, Attendance, Payroll, Gateway, Frontend |
| `docker/Dockerfile.service` | Builds any Java service (`MODULE` build argument) |
| `hrmsfrontend/Dockerfile` | Builds the React app and serves it with nginx |
| `hrmsfrontend/nginx.conf` | Sends `/v1` and `/api` to the gateway |
| `.env.example` | Template of all variables (safe to commit) |
| `.env` | Your local values (ignored by git) |
| `.gitignore` | Stops git from tracking `.env`, builds, logs, IDE files |

## 2. Environment variables (`.env`)

Copy `.env.example` to `.env`, then edit values:

```bash
cp .env.example .env
```

| Variable | Meaning | Example |
| --- | --- | --- |
| `MYSQL_DATABASE` | Database name | `abeshclhrms` |
| `MYSQL_ROOT_PASSWORD` | MySQL root password | `hrms_local_password` |
| `MYSQL_PORT` | Host port for MySQL | `3307` |
| `EUREKA_PORT` | Host port for Eureka UI | `8761` |
| `ATTENDANCE_PORT` | Host port for Attendance service | `8081` |
| `PAYROLL_PORT` | Host port for Payroll service | `8082` |
| `GATEWAY_PORT` | Host port for Gateway | `8080` |
| `FRONTEND_PORT` | Host port for the UI | `5173` |
| `CORS_ALLOWED_ORIGINS` | Browser origins the gateway allows | `http://localhost:5173` |

Notes:
- Host ports are only for your machine. Inside Docker, services always use their fixed internal ports.
- If the UI runs on another port, add that URL to `CORS_ALLOWED_ORIGINS` (comma separated, no spaces).
- The frontend calls the API with relative paths, so it needs no backend URL in Docker.
- The checked-in `.env` uses non-standard host ports to avoid other local containers. Change it to the standard ports if they are free.

## 3. Start with Docker

```bash
docker compose up -d --build
```

Check containers:

```bash
docker compose ps
docker compose logs -f gateway
```

Open the UI: `http://localhost:${FRONTEND_PORT}` (default in `.env`: `http://localhost:5174`).
Open Eureka: `http://localhost:${EUREKA_PORT}`. You should see `ATTENDANCE-SERVICE`, `PAYROLL-SERVICE`, and `HRMSAPIGATEWAY` registered.

The first startup takes time: Maven downloads packages inside the build. Wait about 40–60 seconds after the containers start until all services appear in Eureka.

Stop:

```bash
docker compose down          # keep database data
docker compose down -v       # also remove database data
```

## 4. Run without Docker (local development)

1. Start MySQL and create database `abeshclhrms`.
2. Start services in this order:

```bash
# Eureka (port 8761)
cd hrmseurekaserver && mvn spring-boot:run

# Attendance (port 8081)
cd hrmsdatabse && DB_URL="jdbc:mysql://localhost:3306/abeshclhrms?useSSL=false&serverTimezone=UTC&allowPublicKeyRetrieval=true" DB_USERNAME=root DB_PASSWORD=yourpassword mvn spring-boot:run

# Payroll (port 8082)
cd hrmspayroll && DB_URL="jdbc:mysql://localhost:3306/abeshclhrms?useSSL=false&serverTimezone=UTC&allowPublicKeyRetrieval=true" DB_USERNAME=root DB_PASSWORD=yourpassword mvn spring-boot:run

# Gateway (port 8080)
cd hrmsapigateway && mvn spring-boot:run
```

3. Start the frontend:

```bash
cd hrmsfrontend
npm install
npm run dev
```

Vite proxies `/v1` and `/api` to `http://localhost:8080`. To change the target, set `VITE_API_PROXY_TARGET` before `npm run dev`.

## 5. End-to-end test steps

Use the gateway URL. In Docker with the included `.env`, the gateway is `http://localhost:8090`. You can also use the UI at the frontend URL.

Set a variable first:

```bash
API=http://localhost:8090
```

### Step 1 — Register an employee

```bash
curl -X POST "$API/v1/user/api/addemp" \
  -H "Content-Type: application/json" \
  -d '{"empId":9001,"empName":"Test User","designation":"Developer","stack":"Java","email":"test@example.com","password":"Pass@1234"}'
```

Expected: plain text `Employee is added successfully`.

### Step 2 — Login

```bash
curl -X POST "$API/v1/user/login?admission_no=9001&password=Pass@1234"
```

`admission_no` and `empid` both mean the employee ID.
Expected: `200` with the employee JSON. A wrong password returns `401`.

### Step 3 — List and find employees

```bash
curl "$API/v1/user/api/all"
curl "$API/v1/user/api/findbyid/9001"
```

### Step 4 — Check in and check out

```bash
curl -X POST "$API/v1/user/api/attendance/markattendance" \
  -H "Content-Type: application/json" \
  -d '{"employee":{"empId":9001},"inTime":"09:00:00","comment":"Check in"}'
```

Expected: plain text `Check In - Success`.

Mark again with `inTime` only: it updates the same day record. Send `outTime` to check out:

```bash
curl -X POST "$API/v1/user/api/attendance/markattendance" \
  -H "Content-Type: application/json" \
  -d '{"employee":{"empId":9001},"inTime":"09:00:00","outTime":"18:00:00","comment":"Check out"}'
```

### Step 5 — Attendance reports

```bash
curl "$API/v1/user/api/attendance/by-employee/9001"
curl "$API/v1/user/api/attendance/employee/9001/monthly?month=12&year=2026"
```

A bad month returns `400` with `Invalid month`.

### Step 6 — Salary structure

```bash
curl -X POST "$API/api/payroll/structure" \
  -H "Content-Type: application/json" \
  -d '{"employeeId":9001,"basicSalary":30000,"hra":10000,"otherAllowance":5000,"pf":1800,"esi":0}'

curl "$API/api/payroll/structure/9001"
```

### Step 7 — Calculate payroll from attendance (Gateway → Payroll → Eureka → Attendance)

```bash
curl -X POST "$API/api/payroll/calculate-from-attendance?employeeId=9001&month=12&year=2026&totalWorkingDays=23"
curl "$API/api/payroll/history/9001"
```

Expected: payroll record with total working days, present days, gross salary, and net salary. `presentDays` comes from the Attendance service.

To calculate with your own day counts, use `/api/payroll/calculate?employeeId=9001&month=12&year=2026&totalWorkingDays=23&presentDays=20`.

### Step 8 — Update and delete an employee

```bash
curl -X PUT "$API/v1/user/api/updatebyid/9001" \
  -H "Content-Type: application/json" \
  -d '{"empId":9001,"empName":"Updated User","designation":"Senior Developer","stack":"Java","email":"test@example.com","password":"Pass@1234"}'

curl -X DELETE "$API/v1/user/api/deletebyid/9001"
```

Delete also removes that employee's attendance rows, so it works when attendance exists.

### Step 9 — UI flow

1. Open the frontend URL.
2. Click **Create an employee account**, fill the form, and register.
3. Sign in with the admission number and password.
4. On the Dashboard, click **Check In**, then **Check Out**. The table shows the record.
5. Open the Payroll tab. Fill the salary structure and save it, then calculate for a month.

## 6. API routes (through the gateway)

| Method | Path | Service |
| --- | --- | --- |
| POST | `/v1/user/api/addemp` or `/v1/user/addemp` | Attendance |
| POST | `/v1/user/login` | Attendance |
| GET | `/v1/user/api/all` | Attendance |
| GET | `/v1/user/api/findbyid/{empId}` | Attendance |
| PUT | `/v1/user/api/updatebyid/{empId}` | Attendance |
| DELETE | `/v1/user/api/deletebyid/{empId}` | Attendance |
| POST | `/v1/user/api/attendance/markattendance` | Attendance |
| GET | `/v1/user/api/attendance/by-employee/{empId}` | Attendance |
| GET | `/v1/user/api/attendance/employee/{empId}/monthly?month=&year=` | Attendance |
| POST | `/api/payroll/structure` | Payroll |
| GET | `/api/payroll/structure/{employeeId}` | Payroll |
| POST | `/api/payroll/calculate?employeeId=&month=&year=&totalWorkingDays=&presentDays=` | Payroll |
| POST | `/api/payroll/calculate-from-attendance?employeeId=&month=&year=&totalWorkingDays=` | Payroll |
| GET | `/api/payroll/history/{employeeId}` | Payroll |

## 7. Troubleshooting

| Problem | Fix |
| --- | --- |
| `port is already allocated` | Change the port in `.env`, then rerun `docker compose up -d`. |
| Gateway returns `503` | Wait 40–60 seconds for Eureka. Check `docker compose logs eureka gateway`. |
| `Invalid CORS request` | Add the frontend URL to `CORS_ALLOWED_ORIGINS` in `.env`, then run `docker compose up -d gateway`. |
| Frontend cannot reach API | Use the frontend URL (nginx proxy). Check `docker compose logs frontend gateway`. |
| MySQL connection error | Wait for the MySQL health check. Check `docker compose logs mysql`. |
| Payroll calculate fails | Confirm `ATTENDANCE-SERVICE` is UP in Eureka, the employee has a salary structure, and the month is 1–12. |

## 8. Design note

Payroll calculation adds a new record each time it runs for the same employee and month. This matches the reference document, which lists duplicate rows as an open design decision.
