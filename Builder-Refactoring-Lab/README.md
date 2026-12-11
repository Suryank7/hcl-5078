# HCL Tech Training — Builder Pattern Lab

**Part B: Creational Patterns**  
**Task: Builder**  
**Target:** Java 21

## Assignment requirements covered

| Requirement | Implementation |
|---|---|
| Required `name` and `email` | Passed to the handwritten builder constructor: `Employee.builder(name, email)` |
| Optional `phone`, `department`, `salary` | Added through fluent chained methods |
| Validate inside `build()` | `Builder.build()` rejects null or blank name/email with a clear `IllegalStateException` |
| Immutable Employee | `final` class, `private final` fields, private constructor, and getters only |
| Lombok comparison | `EmployeeLombok` uses `@Builder`, `@Getter`, `@ToString`, and `@EqualsAndHashCode` |

## Project structure

```text
Builder-Refactoring-Lab/
├── pom.xml
├── README.md
├── verify.sh
├── verify.bat
├── src/
│   ├── main/java/com/hcl/training/builder/
│   │   ├── manual/
│   │   │   ├── Employee.java
│   │   │   └── BuilderDemo.java
│   │   └── lombok/
│   │       ├── EmployeeLombok.java
│   │       └── LombokBuilderDemo.java
│   ├── test/java/com/hcl/training/builder/
│   │   ├── manual/EmployeeBuilderTest.java
│   │   └── lombok/EmployeeLombokBuilderTest.java
│   └── verification/java/com/hcl/training/builder/manual/
│       └── VerifyBuilder.java
└── VERIFICATION-RESULTS.txt
```

## 1. Run the dependency-free verification

This path verifies the handwritten Builder implementation and does not need Maven or internet access.

**Windows:**

```bat
verify.bat
```

**Linux / macOS:**

```bash
./verify.sh
```

Requires JDK 21 (or a newer JDK that supports `--release 21`).

## 2. Run the complete Maven test suite

Maven is required for Lombok annotation processing and JUnit 5 tests.

```bash
mvn clean test
```

To run the demos after compiling with Maven:

```bash
mvn -q -DskipTests package
java -cp target/classes com.hcl.training.builder.manual.BuilderDemo
```

For the Lombok demo, use an IDE with annotation processing enabled or run it through Maven/IDE run configuration with Lombok on the classpath:

```text
com.hcl.training.builder.lombok.LombokBuilderDemo
```

## 3. Handwritten Builder usage

```java
Employee employee = Employee.builder("Aarav Sharma", "aarav@example.com")
        .phone("9876543210")
        .department("Engineering")
        .salary(new BigDecimal("850000.00"))
        .build();
```

Required values are supplied up front. Optional values are chained. `build()` validates required values before calling the private `Employee` constructor.

This deliberately allows a blank string to enter the builder temporarily so the required success-check scenario can verify that `build()` itself rejects it:

```java
Employee.builder("Aarav", " ").build();
// throws IllegalStateException: Employee email is required and must not be blank
```

## 4. Why Employee is immutable

- The class is `final`, so it cannot be subclassed to alter its behavior.
- Every instance field is `private final`.
- The constructor is private and is reached only after builder validation.
- There are no setters, and the fields are immutable value types (`String`, `BigDecimal`).
- Once built, the object's state cannot be reassigned.

## 5. Lombok version

`EmployeeLombok` uses:

- `@Builder` to generate the fluent builder and `build()` method.
- `@Getter` to generate getters.
- `@ToString` and `@EqualsAndHashCode` to generate common object methods.
- A validating constructor to reject null or blank required values when Lombok's generated `build()` creates the object.

Example:

```java
EmployeeLombok employee = EmployeeLombok.builder()
        .name("Aarav Sharma")
        .email("aarav@example.com")
        .department("Engineering")
        .build();
```

**Important comparison:** Lombok's standard `@Builder` generates a no-argument builder, so it does not force `name` and `email` to be supplied when the builder is created. The validating constructor still prevents an invalid Employee from being built. The handwritten version makes the required values explicit at builder creation time.

## 6. Handwritten Builder vs Lombok `@Builder`

| Aspect | Handwritten Builder | Lombok `@Builder` |
|---|---|---|
| Boilerplate | More code to maintain | Much less code |
| Required values | Constructor requires name and email | Set through builder methods |
| Validation | Explicit in `build()` | Implemented in the constructor called by generated `build()` |
| Control | Full control over fluent API and errors | Generated API follows Lombok conventions |
| Dependency | No third-party dependency | Requires Lombok and annotation processing |
| Best fit | Custom construction rules or compile-time guidance | Straightforward data objects with repetitive builder code |

**Conclusion:** The handwritten implementation gives stronger guidance by requiring `name` and `email` at builder creation. Lombok significantly reduces boilerplate, but required-field validation must still be coded explicitly. Both implementations produce immutable Employee objects.

## Scope notes

- `phone`, `department`, and `salary` are optional and default to `null` when omitted, as permitted by the task.
- No email-format, phone-format, or salary-policy validation is added because the task only requires the presence of name and email.
- The Maven/JUnit test suite is included. Run `mvn clean test` on a machine with Maven and dependency access.
