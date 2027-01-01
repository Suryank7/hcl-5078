package com.hcl.training.templatemethod;

import java.io.IOException;
import java.nio.file.Path;

/** Runs the PDF and CSV reports and then demonstrates the optional hook. */
public final class TemplateMethodDemo {
    private TemplateMethodDemo() {
    }

    public static void main(String[] args) throws IOException {
        ReportDataSource dataSource = ReportDataSource.sample();
        Path outputDirectory = Path.of("generated-reports");

        System.out.println("=== PDF REPORT ===");
        Path pdf = new PdfReport(dataSource, outputDirectory).generate();
        System.out.println("Saved: " + pdf.toAbsolutePath());

        System.out.println();
        System.out.println("=== CSV REPORT ===");
        Path csv = new CsvReport(dataSource, outputDirectory).generate();
        System.out.println("Saved: " + csv.toAbsolutePath());

        System.out.println();
        System.out.println("=== OPTIONAL EMAIL HOOK ===");
        Path emailedCsv = new EmailEnabledCsvReport(dataSource, outputDirectory).generate();
        System.out.println("Saved: " + emailedCsv.toAbsolutePath());
    }
}
