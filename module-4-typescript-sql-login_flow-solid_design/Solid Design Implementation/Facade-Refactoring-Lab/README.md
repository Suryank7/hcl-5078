# HCL Tech Training – Facade Pattern Lab

**Part C: Structural Patterns**  
**Java version:** 21  
**Build:** Maven  
**Spring integration:** Spring `@Service`, `@Component`, `@Configuration`, and `@ComponentScan`

## Assignment requirements

1. Build `HomeTheaterFacade` with `watchMovie()` and `endMovie()`.
2. `watchMovie()` turns on the projector, turns on sound, and then plays the movie.
3. `endMovie()` stops playback and switches the subsystems off in reverse order.
4. Provide a Spring `@Service` version.

## Project structure

```text
Facade-Refactoring-Lab/
├── pom.xml
├── README.md
├── verify.sh
├── verify.bat
└── src/
    ├── main/java/com/hcl/training/facade/
    │   ├── HomeTheaterFacade.java
    │   ├── FacadeDemo.java
    │   ├── SpringFacadeConfiguration.java
    │   └── subsystem/
    │       ├── Projector.java
    │       ├── SoundSystem.java
    │       └── MediaPlayer.java
    ├── test/java/com/hcl/training/facade/
    │   └── HomeTheaterFacadeTest.java
    └── verification/java/com/hcl/training/facade/
        └── FacadeVerificationRunner.java
```

## Expected execution order

### `watchMovie()`

```text
Projector: ON
Sound system: ON
Movie: PLAYING
```

### `endMovie()`

```text
Movie: STOPPED
Sound system: OFF
Projector: OFF
```

Shutdown is the reverse of startup: stop the movie first, turn sound off second, and turn the projector off last.

## Client usage

`FacadeDemo` constructs the facade and makes only the two required facade calls:

```java
HomeTheaterFacade homeTheater = new HomeTheaterFacade(
        new Projector(), new SoundSystem(), new MediaPlayer()
);

homeTheater.watchMovie();
homeTheater.endMovie();
```

The client does not coordinate or call subsystem methods itself. That coordination is hidden inside `HomeTheaterFacade`.

## Spring `@Service` implementation

`HomeTheaterFacade` is annotated with `@Service`. `Projector`, `SoundSystem`, and `MediaPlayer` are Spring `@Component` beans. The facade uses constructor injection, and `SpringFacadeConfiguration` enables component scanning for `com.hcl.training.facade`.

In a Spring application, obtain the `HomeTheaterFacade` bean from the application context and invoke `watchMovie()` and `endMovie()`. No manual subsystem construction is needed when Spring owns the object graph.

## Run the project

### Option A – Maven (recommended)

Requires JDK 21+ and Maven with dependency access.

```bash
mvn clean test
mvn -q package
```

Run the plain Java demonstration from IntelliJ IDEA by opening `FacadeDemo.java`, or run it with the compiled classpath after compilation.

### Option B – Windows without Maven

Double-click `verify.bat` or run it from Command Prompt. It compiles the production code and the dependency-free verification runner, runs the checks, and prints the demonstration sequence.

### Option C – macOS/Linux without Maven

```bash
chmod +x verify.sh
./verify.sh
```

The offline verification script generates minimal Spring annotation stubs in a temporary build directory only. This makes it possible to compile-check the annotated Java source without downloading Spring. The stubs are not part of the delivered source and do not emulate a Spring container. To run a real Spring context, use Maven and the declared Spring dependency.

## Tests

`HomeTheaterFacadeTest` contains JUnit 5 tests that verify:

- projector → sound → play ordering;
- stop → sound off → projector off ordering;
- the complete watch/end sequence;
- null subsystem dependencies are rejected.

Run them with `mvn test` when Maven is installed and dependencies can be resolved.

## Pattern explanation

The Facade Pattern supplies a simplified interface over a group of subsystem classes. The client talks to `HomeTheaterFacade`, while the facade coordinates `Projector`, `SoundSystem`, and `MediaPlayer` in the correct order.

**Why this is a Facade:** clients do not need to understand the subsystem APIs or remember the correct sequence. The facade centralizes that orchestration and keeps client code simple.

## Library assignment discussion

A library system could use `LibraryFacade` to coordinate several services behind a small API. For example, a `borrowBook(memberId, bookId)` operation could coordinate member validation, book availability, loan creation, and inventory updates. The client would call one facade method rather than orchestrating those subsystems itself.
