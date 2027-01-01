# HCL Tech Training — Java Full Stack Development

## Task: Singleton (Part B — Creational Patterns)

This folder contains a complete Java 21 implementation of the four items in the task sheet.

## Task completion

| Requirement | Implementation | Result |
|---|---|---|
| 1. Write a thread-safe `CollegeConfig` singleton | `CollegeConfig` uses the initialization-on-demand holder idiom. Its constructor is private and its configuration fields are `final`. | Complete |
| 2. Prove one instance from two threads using `==` | `SingletonThreadDemo` releases two worker threads together, obtains the singleton in both, prints each identity hash code, and compares references with `==`. | Complete |
| 3. Explain why a mutable singleton is risky | See **Why mutable singletons are risky** below. | Complete |
| Stretch. Implement the holder-class idiom | The nested `Holder` class stores the single instance and is initialized lazily by the JVM. | Complete |

An enum alternative is also included in `EnumCollegeConfig`.

## Project structure

```text
Singleton-Refactoring-Lab/
├── src/
│   ├── main/java/com/hcl/singleton/
│   │   ├── CollegeConfig.java
│   │   ├── EnumCollegeConfig.java
│   │   └── SingletonThreadDemo.java
│   ├── test/java/com/hcl/singleton/
│   │   └── CollegeConfigTest.java
│   └── verification/java/com/hcl/singleton/
│       └── SingletonVerification.java
├── scripts/verify.sh
├── verify.bat
├── pom.xml
└── README.md
```

## Implementation: holder-class idiom

`CollegeConfig` has a private constructor, so callers cannot create it using `new`.
The public `getInstance()` method returns `Holder.INSTANCE`.

```java
public static CollegeConfig getInstance() {
    return Holder.INSTANCE;
}

private static final class Holder {
    private static final CollegeConfig INSTANCE = new CollegeConfig();
}
```

The JVM initializes a class once and provides synchronization around class initialization. The nested `Holder` class is initialized only when it is first actively used by `getInstance()`. Therefore, initialization is lazy and thread-safe without writing `synchronized` or using an explicit lock.

The configuration is immutable after construction: its fields are `private final`, and no setters are exposed. This avoids the common shared-mutable-state problem.

## Task 2: prove identity from two threads

Run `SingletonThreadDemo`. It uses a two-thread executor and two latches:

1. Both worker threads signal that they are ready.
2. The main thread releases them together.
3. Each worker calls `CollegeConfig.getInstance()` and returns its reference.
4. The program compares the references with `==` and prints both identity hash codes.

Expected key output (the numeric hash code and thread names vary):

```text
pool-1-thread-1 identityHashCode: 12345678
pool-1-thread-2 identityHashCode: 12345678
Same instance using == : true
```

`==` is the actual reference-identity check. `System.identityHashCode()` is printed as supporting evidence; it is not, by itself, a proof of identity because hash-code collisions are possible.

## Why mutable singletons are risky

A singleton is shared by every caller in the JVM. If it contains mutable fields (for example, `currentUser`, `shoppingCart`, or a non-thread-safe `HashMap`), one thread can overwrite data another thread is using. This can cause race conditions, stale reads, inconsistent state, or one user's data appearing in another user's workflow. It can also make tests interfere with one another because state remains shared between test cases.

Making individual methods `synchronized` can prevent some races, but it does not automatically make a multi-step business operation safe, and it can reduce throughput. Prefer immutable singleton configuration. Keep user-, request-, session-, or transaction-specific state in objects whose lifetimes match those operations.

## When not to use a Singleton

Do not use a Singleton when each user, request, session, tenant, or transaction needs its own state. A shared instance would mix independent state and create unnecessary coupling. Also avoid it when a normal injected dependency or a factory can provide clearer lifecycle management and easier isolated tests.

## Enum singleton alternative

`EnumCollegeConfig.INSTANCE` demonstrates the enum approach. The Java runtime guarantees that an enum constant is created once per enum type and safely published; no additional synchronization code is needed. Enum singletons also have built-in serialization protections. The trade-offs are that an enum cannot extend another class and its construction/configuration model is less flexible than a conventional class.

For this task, `CollegeConfig` uses the holder idiom as the main implementation because it demonstrates lazy initialization explicitly. The enum class is provided as the requested hint/alternative, not as a second instance of the same `CollegeConfig` class.

## Run the project

### Windows (JDK 21)

Open Command Prompt or PowerShell in the extracted project folder and run:

```bat
verify.bat
```

To run the thread demonstration separately after verification:

```bat
java -cp build\verification\classes com.hcl.singleton.SingletonThreadDemo
```

### Linux / macOS (JDK 21)

```bash
./scripts/verify.sh
java -cp build/verification/classes com.hcl.singleton.SingletonThreadDemo
```

The verification scripts compile with `javac --release 21 -Xlint:all -Werror` and run a dependency-free assertion-based verification program. They do not require Maven or network access.

### Run JUnit tests (Maven required)

```bash
mvn test
```

JUnit 5 tests cover repeated calls, concurrent callers, initialized configuration, and the enum alternative. Maven is optional for the standalone verification script.

## Configuration values

The constructor reads optional JVM system properties once when the singleton is first initialized:

| System property | Default |
|---|---|
| `college.name` | `Demo College` |
| `app.environment` | `development` |
| `college.api.base-url` | `http://localhost:8080/api` |

Example:

```bash
java -Dcollege.name="My College" -Dapp.environment=production \
     -Dcollege.api.base-url=https://example.org/api \
     -cp build/verification/classes com.hcl.singleton.SingletonThreadDemo
```

Changing these system properties after the singleton has been initialized will not change the existing instance. That is intentional for this immutable configuration example.
