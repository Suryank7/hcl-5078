# Observer Pattern – Order Status Notifications

**HCL Tech Training | Java Full Stack Development | Part D: Behavioral Patterns**

## Assignment coverage

| Requirement | Implementation |
|---|---|
| Task 1: `OrderStatusPublisher` with `subscribe()` and `setStatus()` | `OrderStatusPublisher` |
| Task 2: Add email and SMS observers | `EmailObserver`, `SmsObserver` |
| Task 3: Set status to `SHIPPED` and notify both | `ObserverDemo` and automated tests |
| Stretch: `unsubscribe()` and test it | `OrderStatusPublisher.unsubscribe()` and unsubscribe tests |

## Design

- `OrderStatusObserver` is the only observer type known by `OrderStatusPublisher`.
- `EmailObserver` and `SmsObserver` implement that common interface.
- The publisher stores observers through the interface, not concrete notification classes.
- `CopyOnWriteArrayList` allows safe subscription changes while notifications iterate over a stable snapshot.
- Subscribing the same observer twice does not create duplicate notifications.
- Unsubscribing removes the observer from future status changes.
- Setting the same status twice is treated as a no-op and does not send a duplicate event.
- `Consumer<String>` message sinks make the channel output easy to test without sending real email or SMS messages.

## Project structure

```text
Observer-Refactoring-Lab/
├── src/
│   ├── main/java/com/hcl/training/observer/
│   │   ├── OrderStatus.java
│   │   ├── OrderStatusObserver.java
│   │   ├── OrderStatusPublisher.java
│   │   ├── EmailObserver.java
│   │   ├── SmsObserver.java
│   │   └── ObserverDemo.java
│   ├── test/java/com/hcl/training/observer/
│   │   └── OrderStatusPublisherTest.java
│   └── verification/java/com/hcl/training/observer/
│       └── ObserverVerification.java
├── pom.xml
├── verify.bat
└── verify.sh
```

## Run the demonstration

### IntelliJ IDEA

1. Open this folder as a Maven project.
2. Use JDK 21.
3. Run `ObserverDemo`.

### Windows command prompt

Run:

```bat
verify.bat
```

Then, after compiling the main sources, run `ObserverDemo` from IntelliJ or use Maven as shown below.

### macOS / Linux

```bash
./verify.sh
```

### Maven tests

When Maven is installed and dependency access is available:

```bash
mvn clean test
```

## Expected demonstration output

```text
-- Status changes to SHIPPED: both observers are notified --
EMAIL to customer@example.com: Order ORD-1001 status changed to SHIPPED
SMS to +91-9876543210: Order ORD-1001 status changed to SHIPPED
-- Email observer unsubscribes --
-- Status changes to DELIVERED: only SMS is notified --
SMS to +91-9876543210: Order ORD-1001 status changed to DELIVERED
```

## Verification note

`verify.bat` and `verify.sh` compile the production code and run a dependency-free verification runner using Java 21. The JUnit 5 suite is also provided in `src/test`; run it with `mvn clean test` on a machine with Maven and dependency access.

The email and SMS observers print simulated messages. This lab does not connect to SMTP, an SMS gateway, or real customer contact systems.
