# HCL Tech Training — Decorator Pattern (Part C: Structural Patterns)

## Assignment coverage

| Screenshot requirement | Implementation |
|---|---|
| Task 1: add Sugar (+5) and WhippedCream (+30) decorators | `SugarDecorator` and `WhippedCreamDecorator` wrap the `Coffee` interface. |
| Task 2: print Espresso + Sugar + WhippedCream name and cost | `DecoratorDemo` prints `Espresso + Sugar + WhippedCream` and its computed cost. |
| Task 3: build a Pizza with Cheese and Olives decorators | `PlainPizza` is wrapped by `CheeseDecorator` and `OlivesDecorator`. |
| Stretch: discount any coffee by 10% | `DiscountDecorator` accepts any `Coffee` implementation and applies 10% to the wrapped total. |

## Project structure

```text
Decorator-Refactoring-Lab/
├── pom.xml
├── README.md
├── verify.bat
├── verify.sh
└── src/
    ├── main/java/com/hcl/decorator/
    │   ├── coffee/       # Coffee, Espresso, Milk and coffee decorators
    │   ├── pizza/        # Pizza, PlainPizza and topping decorators
    │   └── demo/         # Runnable DecoratorDemo
    ├── test/java/       # JUnit 5 tests
    └── verification/java/ # Dependency-free verification runner
```

## Design decisions

- `Coffee` and `Pizza` are common component interfaces.
- `Espresso`, `Milk` and `PlainPizza` are concrete components. Add-ons wrap the interface; they do not edit the concrete component classes.
- Every decorator holds a reference to the same component interface and delegates through it. Multiple decorators can therefore be composed at runtime.
- `BigDecimal` is used for prices to avoid floating-point currency arithmetic.
- Illustrative base prices are Espresso = 100.00, Milk = 20.00 and Plain Pizza = 150.00. Assignment add-on prices are Sugar = 5.00 and WhippedCream = 30.00. Pizza topping prices are illustrative: Cheese = 40.00 and Olives = 25.00.

## Expected examples

| Composition | Description | Cost |
|---|---|---:|
| Espresso | Espresso | 100.00 |
| Sugar(Espresso) | Espresso + Sugar | 105.00 |
| WhippedCream(Sugar(Espresso)) | Espresso + Sugar + WhippedCream | 135.00 |
| Sugar(WhippedCream(Espresso)) | Espresso + WhippedCream + Sugar | 135.00 |
| Discount(WhippedCream(Sugar(Espresso))) | Espresso + Sugar + WhippedCream + 10% discount | 121.50 |
| Discount(Milk) | Milk + 10% discount | 18.00 |
| Olives(Cheese(PlainPizza)) | Plain Pizza + Cheese + Olives | 215.00 |

## Discount wrapping order

The chosen composition is `new DiscountDecorator(new WhippedCreamDecorator(new SugarDecorator(new Espresso())))`.
The discount is the outermost wrapper, so it receives the completed coffee price (100 + 5 + 30 = 135) and returns 121.50 after a 10% reduction. Placing the discount inside the add-on decorators would discount only the inner coffee and then add full-price toppings. For this assignment's “reduces any coffee by 10%” interpretation, discounting the completed drink is the clearer behavior.

## Run the project

### Windows (JDK 21)

1. Extract the ZIP.
2. Open the project folder in a terminal or double-click `verify.bat`.
3. Run the demo from IntelliJ IDEA by opening `src/main/java/com/hcl/decorator/demo/DecoratorDemo.java`.

### macOS / Linux (JDK 21)

```bash
./verify.sh
```

### Maven and JUnit

With Maven and dependency access installed:

```bash
mvn clean test
mvn -q package
```

The `verify.bat` and `verify.sh` scripts compile the main code and run dependency-free assertions, so they do not require Maven or a network connection.

## SOLID / design principle connection

The decorators demonstrate the Open/Closed Principle: new behavior (Sugar, WhippedCream, Discount, Cheese or Olives) is added by introducing wrappers rather than editing `Espresso`, `Milk` or `PlainPizza`. The client depends on component interfaces and can compose behavior without knowing concrete wrapper internals.
