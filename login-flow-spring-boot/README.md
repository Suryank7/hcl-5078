# Login Flow Demo — Spring Boot + Spring Security

A small, runnable login application that demonstrates how a browser form is authenticated by Spring Security before a protected page is served.

## Tech stack

- Java 21
- Spring Boot 4.2.0
- Spring MVC (embedded Tomcat)
- Thymeleaf templates
- Spring Security form login
- In-memory demo user with a BCrypt-hashed password

Spring Boot 4.2.0 is used for this new sample. It requires Java 17 or newer; this project targets Java 21.

## Run on Windows

1. Install JDK 21.
2. Extract the ZIP.
3. Open the extracted `login-flow-spring-boot` folder.
4. Double-click `run.bat`, or run it from PowerShell / Command Prompt:

   ```bat
   run.bat
   ```

`run.bat` uses Maven if it is already on PATH. Otherwise, it downloads Maven 3.9.11 into your user profile (`%USERPROFILE%\.m2\demo-tools`) and starts the application. The first run needs an internet connection to download Maven and project dependencies.

### Run manually

With Maven installed:

```bash
mvn spring-boot:run
```

Or build a JAR:

```bash
mvn clean package
java -jar target/login-flow-demo-1.0.0.jar
```

Open: <http://localhost:8080>

## Demo credentials

| Field | Value |
|---|---|
| Username | `demo` |
| Password | `Password@123` |

The account is stored in memory. It is recreated every time the application restarts. This is a learning/demo project, not a production user-management system.

## What is implemented?

- Custom, responsive login page.
- Spring Security form-based authentication.
- BCrypt password hashing for the in-memory demo password.
- CSRF token included in login and logout forms.
- Protected `/dashboard` page.
- Logout that invalidates the session.
- `GET /api/ping` endpoint returning JSON.
- Dashboard button that calls `/api/ping` using browser `fetch()` and displays the backend response.

## Endpoints

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/` | Authenticated | Redirects to dashboard |
| GET | `/login` | Public | Displays the login page |
| POST | `/login` | Public | Processed by Spring Security's login filter |
| GET | `/dashboard` | Authenticated | Shows the user's dashboard |
| POST | `/logout` | Authenticated | Spring Security logs the user out |
| GET | `/api/ping` | Public | Returns `{"status":"UP","message":"pong"}` |

## Login request flow

### 1. Display the login page

`GET /login` travels through the servlet filter chain and then reaches `DispatcherServlet`. Spring MVC maps it to `PageController.loginPage()`, which returns `login.html`.

### 2. Submit the login form

The browser submits `POST /login` with `username`, `password`, and the CSRF token.

**Important:** Spring Security's `UsernamePasswordAuthenticationFilter` intercepts this POST request in the security filter chain. It normally handles the login before the request reaches `DispatcherServlet`; you do not need to write a login controller.

### 3. Authenticate the user

The filter passes the credentials to the authentication manager. The configured authentication provider loads the user through `UserDetailsService` and checks the submitted password using `BCryptPasswordEncoder`.

### 4. Create the authenticated session

On success, Spring Security stores the authenticated security context and redirects to `/dashboard`. The browser sends the session cookie on subsequent same-origin requests.

### 5. Load the dashboard and call ping

`GET /dashboard` passes the security filters, reaches `DispatcherServlet`, and is handled by `PageController.dashboard()`.

Click **Test backend connection**. The dashboard's JavaScript calls `GET /api/ping`; `PingController` returns JSON, which the browser displays.

## Project structure

```text
login-flow-spring-boot/
├── pom.xml
├── run.bat
├── README.md
└── src/
    └── main/
        ├── java/com/example/loginflow/
        │   ├── LoginFlowApplication.java
        │   ├── config/
        │   │   └── SecurityConfig.java
        │   └── controller/
        │       ├── PageController.java
        │       └── PingController.java
        └── resources/
            ├── application.properties
            ├── templates/
            │   ├── login.html
            │   └── dashboard.html
            └── static/
                ├── css/style.css
                └── js/dashboard.js
```

## Security notes

- The password is encoded with BCrypt; the plaintext password is never stored by the application.
- CSRF protection remains enabled.
- `/dashboard` requires authentication.
- The demo user is hard-coded in an in-memory store solely to keep this learning project small.
- For production, use a persistent user store, account registration and password-reset flows, rate limiting, HTTPS, secure cookie settings, and secret management.
