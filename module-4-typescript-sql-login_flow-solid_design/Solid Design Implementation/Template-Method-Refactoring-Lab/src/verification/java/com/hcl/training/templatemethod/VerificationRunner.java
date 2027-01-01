package com.hcl.training.templatemethod;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

/** Dependency-free verification runner used by verify.sh and verify.bat. */
public final class VerificationRunner {
    private static int passed;

    private VerificationRunner() {
    }

    public static void main(String[] args) throws Exception {
        Path temp = Files.createTempDirectory("template-method-verification-");
        try {
            verifies("PDF and CSV use identical step order", () -> {
                List<String> pdfSteps = new ArrayList<>();
                List<String> csvSteps = new ArrayList<>();
                Path pdf = new PdfReport(ReportDataSource.sample(), temp.resolve("pdf"), pdfSteps::add).generate();
                Path csv = new CsvReport(ReportDataSource.sample(), temp.resolve("csv"), csvSteps::add).generate();
                List<String> expected = List.of("fetchData()", "format()", "save()");
                check(expected.equals(pdfSteps), "PDF step sequence is " + pdfSteps);
                check(expected.equals(csvSteps), "CSV step sequence is " + csvSteps);
                check(Files.exists(pdf) && Files.exists(csv), "Both output files must exist");
            });

            verifies("PDF file has a valid PDF header and EOF marker", () -> {
                Path pdf = new PdfReport(ReportDataSource.sample(), temp.resolve("pdf-check")).generate();
                String content = new String(Files.readAllBytes(pdf), StandardCharsets.ISO_8859_1);
                check(content.startsWith("%PDF-1.4"), "PDF header missing");
                check(content.endsWith("%%EOF\n"), "PDF EOF marker missing");
                check(content.contains("Meera Patel"), "PDF data row missing");
            });

            verifies("CSV file contains header and sample records", () -> {
                Path csv = new CsvReport(ReportDataSource.sample(), temp.resolve("csv-check")).generate();
                String content = Files.readString(csv);
                check(content.contains("Employee ID,Employee Name,Department,Monthly Salary"), "CSV header missing");
                check(content.contains("E-101,Aarav Sharma,Engineering,85000.00"), "CSV first row missing");
                check(content.contains("E-103,Kabir Singh,Finance,91000.00"), "CSV final row missing");
            });

            verifies("Default email hook is a no-op", () -> {
                List<String> steps = new ArrayList<>();
                new CsvReport(ReportDataSource.sample(), temp.resolve("no-hook"), steps::add).generate();
                check(steps.equals(List.of("fetchData()", "format()", "save()")),
                        "Default hook unexpectedly added an action: " + steps);
            });

            verifies("Optional email hook runs after the save step", () -> {
                List<String> steps = new ArrayList<>();
                Path output = new EmailEnabledCsvReport(
                        ReportDataSource.sample(), temp.resolve("hook"), steps::add).generate();
                check(steps.size() == 4, "Expected three template steps and one hook call: " + steps);
                check(steps.get(3).startsWith("sendEmail() hook"), "Email hook did not run last: " + steps);
                check(Files.exists(output), "Report must be saved before the hook runs");
            });

            verifies("Template method is final", () ->
                    check(java.lang.reflect.Modifier.isFinal(
                            ReportGenerator.class.getMethod("generate").getModifiers()),
                            "generate() must be final"));

            verifies("Data source returns an immutable shared dataset", () -> {
                List<ReportRecord> data = ReportDataSource.sample().fetchRecords();
                check(data.size() == 3, "Expected three sample rows");
                boolean immutable = false;
                try {
                    data.add(data.get(0));
                } catch (UnsupportedOperationException expected) {
                    immutable = true;
                }
                check(immutable, "Data source must expose an immutable list");
            });

            System.out.println();
            System.out.println("RESULT: " + passed + "/7 verification checks passed.");
            if (passed != 7) {
                System.exit(1);
            }
        } finally {
            deleteRecursively(temp);
        }
    }

    private static void verifies(String name, CheckedRunnable test) throws Exception {
        test.run();
        passed++;
        System.out.println("[PASS] " + name);
    }

    private static void check(boolean condition, String message) {
        if (!condition) {
            throw new AssertionError(message);
        }
    }

    private static void deleteRecursively(Path root) throws IOException {
        if (!Files.exists(root)) {
            return;
        }
        try (var paths = Files.walk(root)) {
            for (Path path : paths.sorted(java.util.Comparator.reverseOrder()).toList()) {
                Files.deleteIfExists(path);
            }
        }
    }

    @FunctionalInterface
    private interface CheckedRunnable {
        void run() throws Exception;
    }
}
