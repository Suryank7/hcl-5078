# Template Method Refactoring Lab

**HCL Tech Training | Java Full Stack Development**  
**Part D: Behavioral Patterns — Template Method**

## Assignment coverage

| Requirement | Implementation |
|---|---|
| Abstract `ReportGenerator` with `generate()` template | `ReportGenerator.generate()` is `final` and owns the algorithm |
| Fixed steps: `fetchData()`, `format()`, `save()` | The base class calls these steps in that order |
| Implement `PdfReport` and `CsvReport` | Both subclasses customize formatting and persistence |
| Optional `sendEmail()` hook | Base implementation is intentionally empty; `EmailEnabledCsvReport` overrides it |

## Project structure

```text
Template-Method-Refactoring-Lab/
├── pom.xml
├── README.md
├── verify.sh
├── verify.bat
└── src/
    ├── main/java/com/hcl/training/templatemethod/
    │   ├── ReportGenerator.java
    │   ├── ReportRecord.java
    │   ├── ReportDataSource.java
    │   ├── PdfReport.java
    │   ├── CsvReport.java
    │   ├── EmailEnabledCsvReport.java
    │   └── TemplateMethodDemo.java
    ├── test/java/com/hcl/training/templatemethod/
    │   └── ReportGeneratorTest.java
    └── verification/java/com/hcl/training/templatemethod/
        └── VerificationRunner.java
```

## Design explanation

`ReportGenerator.generate()` is the **template method**. It is final so a subclass cannot change the sequence:

1. `fetchData()` — implemented once in the base class and shared by all reports.
2. `format()` — abstract; each report chooses its own representation.
3. `save()` — abstract; each report chooses its own output format and file name.
4. `sendEmail()` — optional hook invoked after saving. Its base implementation does nothing.

`PdfReport` creates a small valid one-page PDF using only the JDK. `CsvReport` writes a UTF-8 CSV file. Both use the same sample `ReportDataSource`; no external database is required for this exercise.

`EmailEnabledCsvReport` demonstrates how a subclass can override the optional hook. It only prints a demonstration message; it does **not** send a real email.

## Expected step order

Both PDF and CSV generation print exactly the same template steps:

```text
fetchData()
format()
save()
```

The PDF/CSV output details differ, but the algorithm order does not. The optional email subclass adds its hook after `save()`; the default reports do not.

## Run on Windows

1. Install a JDK 21 or newer and ensure `java` and `javac` are on `PATH`.
2. Extract the project ZIP.
3. Open Command Prompt or PowerShell in the extracted project folder.
4. Run:

```bat
verify.bat
```

To run the demo after verification:

```bat
mkdir generated-reports
javac --release 21 -d out src\main\java\com\hcl\training\templatemethod\*.java
java -cp out com.hcl.training.templatemethod.TemplateMethodDemo
```

The demo creates `generated-reports/employee-report.pdf` and `generated-reports/employee-report.csv`.

## Run Maven/JUnit tests

Maven is optional for the dependency-free verification script, but is required to run the JUnit 5 test suite. From the project root, run:

```bash
mvn clean test
```

The JUnit dependency is declared in `pom.xml`.

## Verification notes

`verify.sh` and `verify.bat` compile the production sources and a dependency-free verification runner with `javac --release 21`. They do not require Maven or internet access. The runner checks:

- PDF and CSV use the identical `fetchData()`, `format()`, `save()` order.
- A PDF is written with a PDF header and end marker.
- A CSV is written with its header and sample records.
- The default email hook produces no extra action.
- An overridden email hook runs after saving.
- `generate()` is final.
- The shared data list is immutable.

Sample employee records and salary values are illustrative training data, not real employee information.
