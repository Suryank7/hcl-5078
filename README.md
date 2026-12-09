
# Java Training & Daily Practice
"
"
A day-wise collection of Java programs developed during training, covering core Java concepts, object-oriented programming, abstraction, interfaces, and collections.
"
"
## Project Structure
"
"
```text
first_project/
├── src/
│   ├── day1_basics/
│   │   └── Demo.java
│   ├── day2_oops/
│   │   ├── A.java
│   │   ├── Inheritance.java
│   │   ├── MultipleInheritance.java
│   │   ├── Overloading.java
│   │   └── Super.java
│   ├── day3_abstraction_classes_collections/
│   │   ├── abstractt/
│   │   │   └── demo/
│   │   │       ├── A.java
│   │   │       └── InterfaceDemo.java
│   │   └── collections/
│   │       └── practise/
│   │           └── Collectionss.java
│   └── day4_collections/
│       └── collections.java
├── .gitignore
└── README.md
```
"
"
## Approach
"
"
- Organize programs by training day for easy tracking and revision.
- Keep related classes together and create additional files as needed.
- Practice concepts through small, independent Java programs.
- Use IntelliJ IDEA for development and compilation.
"
"
## Key Decisions
"
"
- **Day-wise organization:** Each day's work stays in its own package or directory.
- **Naming conventions:** Use lowercase package names and PascalCase class names.
- **Source and output separation:** Keep `.java` files in `src` and compiled `.class` files in `out`.
- **Version control:** Exclude generated files and IDE-specific files using `.gitignore`.
- **Incremental learning:** Update this README as new days and concepts are completed.
"
"
## Technologies
"
"
- Java
- IntelliJ IDEA
- Git and GitHub


#Project - 1 
# HRMS Microservices Project

A full-stack Human Resource Management System built with **Spring Boot**, **Spring Cloud** (Eureka, API Gateway WebMVC, OpenFeign, LoadBalancer), **MySQL**, and **React (Vite)**.

## Architecture & Services

| Service | Module | Port | Responsibility |
| :--- | :--- | :--- | :--- |
| **Eureka Discovery Server** | `hrmseurekaserver` | `8761` | Service registry and discovery |
| **API Gateway** | `hrmsapigateway` | `8080` | Single entry point routing `/v1/user/api/**`, `/v1/user/**`, and `/api/payroll/**` |
| **Attendance & Employee Service** | `hrmsdatabse` (`attendance-service`) | `8081` | Employee CRUD, login, and daily/monthly attendance tracking |
| **Payroll Service** | `hrmspayroll` (`payroll-service`) | `8082` | Salary structures, payroll history, and salary calculation via OpenFeign |
| **Frontend** | `hrmsfrontend` | `5173` | React + Vite dashboard with Overview, Attendance, Employees/Org Chart, and Payroll |

## Startup Sequence

1. **MySQL**: Ensure MySQL is running on `localhost:3306` with database `abeshclhrms`.
2. **Eureka Server** (`8761`): `.\hrmsapigateway\mvnw.cmd -f hrmseurekaserver\pom.xml spring-boot:run`
3. **Attendance Service** (`8081`): `.\hrmsapigateway\mvnw.cmd -f hrmsdatabse\pom.xml spring-boot:run`
4. **Payroll Service** (`8082`): `.\hrmsapigateway\mvnw.cmd -f hrmspayroll\pom.xml spring-boot:run`
5. **API Gateway** (`8080`): `.\hrmsapigateway\mvnw.cmd -f hrmsapigateway\pom.xml spring-boot:run`
6. **Frontend** (`5173`): `cd hrmsfrontend && npm run dev`

---

## Challenges & Bugs Fixed

1. **Missing Eureka Server (`hrmseurekaserver`)**
   - *Issue*: The `hrmseurekaserver` directory only contained `.idea` with no `pom.xml` or source code, preventing service discovery.
   - *Fix*: Created `pom.xml`, `HrmsEurekaServerApplication` (`@EnableEurekaServer`), and `application.properties` on port `8761`.

2. **Duplicate `@SpringBootApplication` in API Gateway**
   - *Issue*: `hrmsapigateway` contained both `DemoApplication.java` and `HrmsApiGatewayApplication.java`, causing startup/packaging conflicts.
   - *Fix*: Removed the duplicate `DemoApplication.java`.

3. **Eureka Hostname with Underscores (`INBOOK_X1_SLIM`)**
   - *Issue*: Java's `URI` parser rejected the Windows hostname containing underscores (`_`), causing `500 Internal Server Error` when the gateway routed via `lb://attendance-service`.
   - *Fix*: Configured `eureka.instance.prefer-ip-address=true` and `eureka.instance.hostname=localhost` across all services.

4. **CORS & Gateway Routing Mismatches**
   - *Issue*: The React frontend called `/v1/user/*` while the backend exposed `/v1/user/api/*`, and duplicate `Access-Control-Allow-Origin` headers were sent by both the gateway and downstream controllers.
   - *Fix*: Added a `RewritePath` route in `hrmsapigateway` (`/v1/user/**` -> `/v1/user/api/**`), centralized CORS in `CorsConfig.java` on the gateway, and removed duplicate `@CrossOrigin` annotations from `EmployeeController` and `AttendanceController`.

5. **Database Column & Repository Mismatches**
   - *Issue*: `EmployeeRepository` was missing `existsByEmail(String email)`, and `Employee.java` mapped `@Column(name = "emp_id")` while the MySQL table had `empid` without a default value.
   - *Fix*: Added `existsByEmail` to `EmployeeRepository`, aligned `@Column(name = "empid")`, and dropped the redundant `emp_id` column.

6. **Login Parameter Mismatch**
   - *Issue*: Frontend sent `admission_no` while `EmployeeController.login` required `empid`.
   - *Fix*: Updated `EmployeeController.login` to accept either `empid` or `admission_no`.

7. **Missing Payroll Microservice Implementation (`hrmspayroll`)**
   - *Issue*: `hrmspayroll` was only a skeleton with a broken test (`@EnableFeignClients` without import) and no datasource config, entities, Feign client, or endpoints.
   - *Fix*: Implemented `SalaryStructure`, `Payroll`, `MonthlyAttendanceResponse`, repositories, `AttendanceClient` (OpenFeign -> `attendance-service`), `PayrollService`, and `PayrollController` (`/api/payroll/**`), and wired them to the frontend Payroll tab.
