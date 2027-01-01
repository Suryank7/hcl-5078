# Adapter Refactoring Lab — Temperature Sensors

**Training:** HCL Tech Training | Java Full Stack Development  
**Pattern:** Structural — Adapter  
**Java:** 21

## Objective

Integrate temperature sensors with different existing APIs into one application-facing interface without changing the legacy Fahrenheit sensor.

## Requirements mapped to the implementation

| Assignment requirement | Implementation |
|---|---|
| Define `TemperatureSensor` with `celsius()` | `TemperatureSensor.java` |
| Adapt an `OldSensor` that returns Fahrenheit | `OldSensorAdapter.java` wraps `OldSensor.java` |
| Print through the common interface | `TemperatureReporter.java` accepts `List<TemperatureSensor>` |
| Stretch: adapt a Kelvin sensor | `KelvinSensorAdapter.java` wraps `KelvinSensor.java` |

## Design

`TemperatureSensor` is the target interface. The existing `OldSensor` is the adaptee: it exposes `readFahrenheit()` and does not implement the target interface. `OldSensorAdapter` translates that reading to Celsius. The second adaptee, `KelvinSensor`, exposes `readKelvin()` and is translated by `KelvinSensorAdapter`.

The client (`TemperatureReporter`) knows only `TemperatureSensor`. It does not need to know whether a reading originally came from Fahrenheit or Kelvin.

```text
                    TemperatureSensor
                       + celsius()
                            ^
                +-----------+-----------+
                |                       |
       OldSensorAdapter        KelvinSensorAdapter
                |                       |
             wraps                   wraps
                |                       |
            OldSensor              KelvinSensor
          readFahrenheit()           readKelvin()
```

## Conversion rules

- Fahrenheit to Celsius: `(fahrenheit - 32.0) * 5.0 / 9.0`
- Kelvin to Celsius: `kelvin - 273.15`

Expected examples:

| Original reading | Celsius result |
|---:|---:|
| 32 °F | 0 °C |
| 68 °F | 20 °C |
| 212 °F | 100 °C |
| 273.15 K | 0 °C |
| 293.15 K | 20 °C |
| 373.15 K | 100 °C |

## Run the demo

With JDK 21:

```bash
# Windows
verify.bat

# macOS / Linux
./verify.sh
```

Run `com.hcl.adapter.AdapterDemo` from an IDE, or after compilation:

```bash
java -cp target/verify-classes com.hcl.adapter.AdapterDemo
```

Expected output:

```text
Sensor 1: 0.00 C
Sensor 2: 20.00 C
Sensor 3: 100.00 C
Sensor 4: 0.00 C
Sensor 5: 20.00 C
```

## Run JUnit tests

The Maven project includes JUnit 5 tests. With Maven and dependency access:

```bash
mvn clean test
```

`verify.bat` and `verify.sh` deliberately use only the JDK, so the core conversion and common-interface behavior can be checked without downloading dependencies.

## Why this is the Adapter pattern

The adapter makes an incompatible legacy interface usable through the application's expected interface. The adapters contain only the required unit translation and delegation; the client depends on the stable `TemperatureSensor` abstraction. The original Fahrenheit `OldSensor` remains untouched and does not need to know about the application's target interface.

## Project structure

```text
Adapter-Refactoring-Lab/
├── pom.xml
├── README.md
├── verify.bat
├── verify.sh
├── VERIFICATION-RESULTS.txt
└── src/
    ├── main/java/com/hcl/adapter/
    │   ├── TemperatureSensor.java
    │   ├── OldSensor.java
    │   ├── OldSensorAdapter.java
    │   ├── KelvinSensor.java
    │   ├── KelvinSensorAdapter.java
    │   ├── TemperatureReporter.java
    │   ├── AdapterDemo.java
    │   └── VerificationRunner.java
    └── test/java/com/hcl/adapter/
        ├── OldSensorAdapterTest.java
        ├── KelvinSensorAdapterTest.java
        └── TemperatureReporterTest.java
```
