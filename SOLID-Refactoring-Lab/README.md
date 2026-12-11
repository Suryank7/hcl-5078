# HCL Tech Training — SOLID Refactoring Lab

Completed Java 21 implementation of the four tasks shown in the assignment screenshot.

## Requirements

- JDK 21 or newer
- Maven 3.9+ to run the JUnit suite (`mvn test`)
- Maven is not required for the included smoke-verification scripts.

Verification performed for this folder: all production Java sources compiled with OpenJDK 21, and the dependency-free verification runner passed. The JUnit 5 suite is included in `src/test`; it was not executed here because Maven is not installed in the build environment.

## Run verification

**Windows PowerShell / Command Prompt**

```bat
verify.bat
```

**macOS / Linux**

```bash
./verify.sh
```

Expected final line:

```text
PASS: all SOLID lab verification checks completed.
```

Run the sample application after compiling with Maven:

```bash
mvn clean package
java -cp target/classes com.hcl.solid.SolidRefactoringLabDemo
```

Run the complete JUnit test suite with Maven:

```bash
mvn clean test
```

## Task completion map

### Task 1 — SRP: split UserService

- `UserValidator` validates the user.
- `UserRepository` defines persistence; `InMemoryUserRepository` is the demo implementation.
- `Notifier` defines the notification contract; `EmailNotifier` is the email channel.
- `UserService` coordinates registration and delegates each responsibility.

`ConsoleEmailSender` is a local demonstration adapter. Replace it with an SMTP/email-provider adapter for real email delivery.

### Task 2 — OCP: shipping-cost policies

- `ShippingCostPolicy` defines the extension point.
- `StandardShippingPolicy` and `ExpressShippingPolicy` implement the existing rules.
- `ShippingCostCalculator` registers policies in a map and dispatches by type; it contains no shipping-type `if/else` chain.
- A new shipping rule is added by implementing `ShippingCostPolicy` and registering it when constructing the calculator. The calculator itself remains unchanged.

Demo formulas:

- Standard: `50.00 + (10.00 × weight in kg)`
- Express: `100.00 + (20.00 × weight in kg)`

### Task 3 — LSP + ISP: Bird and Machine

- `Bird` contains only behavior common to all birds.
- `Flyable` and `Swimmable` are separate optional capabilities. `Sparrow` implements `Flyable`; `Penguin` implements `Swimmable` and is not forced to fly.
- Machine capabilities are split into `Printable`, `Scannable`, and `Faxable`.
- `BasicPrinter` implements only `Printable`; `OfficeMultifunctionMachine` implements all three capabilities.
- No implementation throws `UnsupportedOperationException` for an operation it does not support.

### Task 4 — DIP: constructor-injected Notifier + fake test

- `UserService` receives `Notifier` through its constructor and depends on the interface, not `EmailNotifier`.
- `UserServiceTest` supplies a fake notifier (`notifiedUsers::add`) and verifies that registration triggers it.
- The test also confirms invalid users are neither saved nor notified.

## Project layout

```text
SOLID-Refactoring-Lab/
├── pom.xml
├── README.md
├── verify.sh
├── verify.bat
└── src/
    ├── main/java/com/hcl/solid/
    │   ├── birds/
    │   ├── machines/
    │   ├── notification/
    │   ├── shipping/
    │   └── user/
    ├── test/java/com/hcl/solid/       # JUnit 5 tests
    └── verification/java/com/hcl/solid/ # No-dependency verification runner
```

## Suggested commit messages

1. `refactor: separate user validation persistence and notification (SRP)`
2. `refactor: use extensible shipping cost policies (OCP)`
3. `refactor: segregate bird and machine capabilities (LSP ISP)`
4. `refactor: inject notifier and verify with fake (DIP)`
