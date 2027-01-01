package com.hcl.training.templatemethod;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.function.Consumer;

/** CSV implementation of the report-generation algorithm. */
public class CsvReport extends ReportGenerator {
    public CsvReport(ReportDataSource dataSource, Path outputDirectory) {
        super(dataSource, outputDirectory);
    }

    public CsvReport(ReportDataSource dataSource, Path outputDirectory, Consumer<String> logger) {
        super(dataSource, outputDirectory, logger);
    }

    @Override
    protected String format(List<ReportRecord> records) {
        StringBuilder csv = new StringBuilder("Employee ID,Employee Name,Department,Monthly Salary\n");
        for (ReportRecord record : records) {
            csv.append(csvEscape(record.employeeId())).append(',')
                    .append(csvEscape(record.employeeName())).append(',')
                    .append(csvEscape(record.department())).append(',')
                    .append(record.monthlySalary().toPlainString())
                    .append('\n');
        }
        return csv.toString();
    }

    @Override
    protected Path save(String formattedReport) throws IOException {
        Files.createDirectories(outputDirectory());
        Path outputFile = resolveOutputFile("employee-report.csv");
        Files.writeString(outputFile, formattedReport, StandardCharsets.UTF_8);
        return outputFile;
    }

    private static String csvEscape(String value) {
        if (value.contains(",") || value.contains("\"") || value.contains("\n") || value.contains("\r")) {
            return "\"" + value.replace("\"", "\"\"") + "\"";
        }
        return value;
    }
}
