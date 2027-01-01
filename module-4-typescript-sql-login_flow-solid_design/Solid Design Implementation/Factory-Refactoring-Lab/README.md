# HCL Tech Training — Factory Refactoring Lab

**Part B: Creational Patterns**  
**Language:** Java 21  
**Build:** Maven (JUnit 5 tests included)

## Task requirements and completion

| Requirement | Implementation | Status |
|---|---|---|
| Vehicle interface with Car, Bike, Auto and VehicleFactory | `Vehicle`, `Car`, `Bike`, `Auto`, `VehicleFactory` | Complete |
| Print each fare through a common `fare()` method | `Vehicle.fare()` implemented by each vehicle | Complete |
| Clear exception for unknown vehicle type | `VehicleFactory.createVehicle()` throws `IllegalArgumentException` with supported types | Complete |
| Replace switch with a Map of Suppliers | `Map<String, Supplier<? extends Vehicle>>` registry | Complete |
| Main must not instantiate `Car` directly | `RideBookingDemo` requests every ride through `VehicleFactory` | Verified by source design |
| Adding a vehicle should require one registration line | `factory.register("scooter", ElectricScooter::new);` | Demonstrated |

## Project structure

```text
Factory-Refactoring-Lab/
├── pom.xml
├── README.md
├── verify.bat
└── src/
    ├── main/java/com/hcl/factory/
    │   ├── Vehicle.java
    │   ├── Car.java
    │   ├── Bike.java
    │   ├── Auto.java
    │   ├── ElectricScooter.java
    │   ├── VehicleFactory.java
    │   ├── RideBookingDemo.java
    │   └── FactoryVerification.java
    └── test/java/com/hcl/factory/
        └── VehicleFactoryTest.java
```

## Design explanation

### 1. Common abstraction

`Vehicle` defines `fare()` and `name()`. The booking flow depends on this interface, not on individual vehicle classes. `Car`, `Bike`, and `Auto` provide their own implementations of the same contract.

### 2. Factory responsibility

`VehicleFactory` is responsible for deciding which concrete object to create. Client code asks for a ride by its type and receives a `Vehicle`. `RideBookingDemo` does not call `new Car()`, `new Bike()`, or `new Auto()`.

### 3. Map of Suppliers — no switch statement

The factory stores creation functions in a map:

```java
private final Map<String, Supplier<? extends Vehicle>> creators = new LinkedHashMap<>();

register("car", Car::new);
register("bike", Bike::new);
register("auto", Auto::new);
```

A `Supplier` is a function that creates and returns an object when `get()` is called. A constructor reference such as `Car::new` supplies that creation function without creating the vehicle immediately.

### 4. Adding a new vehicle

`ElectricScooter` implements the existing `Vehicle` interface. The application registers it with one line:

```java
factory.register("scooter", ElectricScooter::new);
```

`VehicleFactory.createVehicle()` does not need another branch or modification. This demonstrates the Open/Closed Principle in the registration-based design: new ride types can be added through registration while the existing creation logic remains unchanged.

### 5. Unknown vehicle type

Calling `createVehicle("helicopter")` throws an `IllegalArgumentException` similar to:

```text
Unknown vehicle type: 'helicopter'. Supported types: [car, bike, auto].
```

Null and blank types, duplicate registrations, and null creators are also rejected with clear errors.

## Fare values used in this lab

The task image does not specify fare amounts or a pricing formula. Therefore, this project uses simple illustrative fixed fares only:

| Vehicle | Demonstration fare |
|---|---:|
| Car | ₹120.00 |
| Bike | ₹60.00 |
| Auto | ₹90.00 |
| Electric Scooter (extension example) | ₹45.00 |

These values demonstrate polymorphism through `fare()`; they are not real ride prices or distance-based calculations.

## Run the project

### Option A — Windows verification (JDK 21)

1. Extract the project ZIP.
2. Open the extracted `Factory-Refactoring-Lab` folder.
3. Double-click `verify.bat`, or run it from Command Prompt:

```bat
verify.bat
```

This compiles the application using `javac --release 21` and runs a dependency-free verification program. It checks all three required vehicle fares, the additional scooter registration, case-insensitive lookup, unknown and blank types, and duplicate registration.

### Option B — Maven

Run the following commands from the project root:

```bash
mvn clean test
mvn package
java -cp target/classes com.hcl.factory.RideBookingDemo
```

The JUnit 5 tests are in `src/test/java/com/hcl/factory/VehicleFactoryTest.java`. The final command runs the compiled application directly with the JDK; no Maven Exec plugin is required.

### Option C — IntelliJ IDEA

1. Open the folder containing `pom.xml` as a Maven project.
2. Set the project SDK to JDK 21.
3. Run `RideBookingDemo.main()` to view the fares and invalid-type handling.
4. Run `VehicleFactoryTest` to execute the JUnit tests (with Maven dependencies available).

## Expected demo output

```text
Ride fare quotation
-------------------
Car              ₹120.00
Bike             ₹60.00
Auto             ₹90.00
Electric Scooter ₹45.00

Handled invalid request: Unknown vehicle type: 'helicopter'. Supported types: [car, bike, auto, scooter].
```

## Submission note

The folder contains the complete source, Maven/JUnit test setup, a dependency-free verification runner, and a Windows batch file. The independent verification runner can be executed without downloading JUnit dependencies. Maven/JUnit tests should be run separately in an environment with Maven and dependency access.
