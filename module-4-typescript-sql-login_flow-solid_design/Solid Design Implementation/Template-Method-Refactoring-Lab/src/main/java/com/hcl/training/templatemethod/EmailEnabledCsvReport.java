package com.hcl.training.templatemethod;

import java.nio.file.Path;
import java.util.function.Consumer;

/** Example showing how a subclass can opt into the default no-op email hook. */
public final class EmailEnabledCsvReport extends CsvReport {
    public EmailEnabledCsvReport(ReportDataSource dataSource, Path outputDirectory) {
        super(dataSource, outputDirectory);
    }

    public EmailEnabledCsvReport(
            ReportDataSource dataSource,
            Path outputDirectory,
            Consumer<String> logger) {
        super(dataSource, outputDirectory, logger);
    }

    @Override
    protected void sendEmail(Path savedFile) {
        // Demonstration only: no real email is sent.
        log("sendEmail() hook -> notification prepared for " + savedFile.getFileName());
    }
}
