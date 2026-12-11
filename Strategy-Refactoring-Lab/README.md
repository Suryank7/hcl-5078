# Strategy Pattern – Shipping Checkout Lab

**HCL Tech Training | Java Full Stack Development**  
**Part D: Behavioral Patterns**  
**Java:** 21

## Assignment coverage

| Requirement | Implementation |
|---|---|
| `ShippingStrategy` interface | `ShippingStrategy` is a `@FunctionalInterface` with `calculateShippingCost(weightKg)`. |
| Standard, Express, SameDay | Three lambda strategies are created in `ShippingStrategies`. |
| Pricing | Standard ₹40, Express ₹90, SameDay ₹150, plus ₹5 per kg for every option. |
| Checkout selection | `Checkout.checkout(userChoice, subtotal, weight)` looks up and executes the chosen strategy. |
| Lambda stretch | All built-in strategies are lambdas; there are no separate strategy implementation classes. |
| Fourth option | `OVERNIGHT` is added with one map registration/lambda; `Checkout` is unchanged. |

## Calculation and expected results

The shipping fee formula is:

`shipping fee = option base fee + (₹5 × parcel weight in kg)`

For an order subtotal of **₹500** and parcel weight of **2 kg**:

| Option | Calculation | Shipping fee | Checkout total |
|---|---:|---:|---:|
| Standard | 40 + (5 × 2) | ₹50 | **₹550** |
| Express | 90 + (5 × 2) | ₹100 | **₹600** |
| SameDay | 150 + (5 × 2) | ₹160 | **₹660** |
| Overnight (stretch) | 220 + (5 × 2) | ₹230 | **₹730** |

The Express result matches the assignment hint: **500 + 90 + 10 = 600**.

## Project structure

```text
Strategy-Refactoring-Lab/
├── src/
│   ├── main/java/com/hcl/strategy/
│   │   ├── ShippingStrategy.java
│   │   ├── ShippingStrategies.java
│   │   ├── Checkout.java
│   │   ├── CheckoutResult.java
│   │   ├── CheckoutDemo.java
│   │   └── CheckoutConsoleApp.java
│   └── test/java/com/hcl/strategy/
│       └── CheckoutTest.java
├── verification/StrategyVerification.java
├── pom.xml
├── verify.bat
└── verify.sh
```

## Run the dependency-free verification

A Java 21 JDK is sufficient; Maven and internet access are not needed for this check.

**Windows:** double-click `verify.bat`, or run it from Command Prompt.

**Linux/macOS:**

```bash
./verify.sh
```

The verifier compiles the application with `javac --release 21` and checks the three expected totals, the fourth lambda option, unknown-option handling, and negative input validation.

## Run the demonstrations

After running the verification script, execute:

```bash
java -cp build/classes com.hcl.strategy.CheckoutDemo
java -cp build/classes com.hcl.strategy.CheckoutConsoleApp
```

`CheckoutDemo` prints the three required options and the additional Overnight option. `CheckoutConsoleApp` lets a user select Standard, Express, or SameDay and enter the order subtotal and parcel weight.

## Run JUnit tests with Maven

On a machine with Maven and dependency access:

```bash
mvn clean test
```

JUnit 5 tests cover each required rate, the assignment's Express success check, case-insensitive selection, the extra strategy, invalid options, invalid amounts, and an empty registry.

## Design notes

- `ShippingStrategy` is the Strategy abstraction. A lambda supplies the algorithm for each delivery option.
- `Checkout` depends on the abstraction (`ShippingStrategy`), not on concrete classes such as `StandardShipping` or `ExpressShipping`.
- The strategy map is supplied from outside and copied into the `Checkout` instance, so its selected configuration cannot be changed unexpectedly after construction.
- Adding `OVERNIGHT` changes only the application configuration: `strategies.put("OVERNIGHT", weight -> ...)`. The existing `Checkout` class and existing lambda strategies are not edited.
- `BigDecimal` is used for money to avoid binary floating-point rounding errors.
- The implementation assumes a non-negative subtotal and non-negative parcel weight. Negative values are rejected with clear exceptions.
