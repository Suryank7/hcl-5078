package com.hcl.training.templatemethod;

import java.io.IOException;
import java.nio.file.Path;
import java.util.List;
import java.util.Objects;
import java.util.function.Consumer;

/**
 * Template Method base class. The sequence is fixed here so every report
 * fetches data, formats it, and saves it in exactly the same order.
 */
public abstract class ReportGenerator {
    private final ReportDataSource dataSource;
    private final Path outputDirectory;
    private final Consumer<String> logger;

    protected ReportGenerator(ReportDataSource dataSource, Path outputDirectory) {
        this(dataSource, outputDirectory, System.out::println);
    }

    protected ReportGenerator(
            ReportDataSource dataSource,
            Path outputDirectory,
            Consumer<String> logger) {
        this.dataSource = Objects.requireNonNull(dataSource, "dataSource must not be null");
        this.outputDirectory = Objects.requireNonNull(outputDirectory, "outputDirectory must not be null");
        this.logger = Objects.requireNonNull(logger, "logger must not be null");
    }

    /**
     * The template method. Subclasses cannot reorder or omit these steps.
     * The optional hook runs after the report has been saved.
     */
    public final Path generate() throws IOException {
        log("fetchData()");
        List<ReportRecord> records = fetchData();

        log("format()");
        String formattedReport = format(records);

        log("save()");
        Path savedFile = save(formattedReport);

        sendEmail(savedFile);
        return savedFile;
    }

    /** Shared data-fetching step: implemented once for every report type. */
    protected final List<ReportRecord> fetchData() {
        return dataSource.fetchRecords();
    }

    /** Subclasses define the output representation. */
    protected abstract String format(List<ReportRecord> records);

    /** Subclasses define how their formatted report is persisted. */
    protected abstract Path save(String formattedReport) throws IOException;

    /** Optional hook. By default, report generation does not send email. */
    protected void sendEmail(Path savedFile) {
        // Intentionally empty. Override only when a report needs notifications.
    }

    protected final Path resolveOutputFile(String fileName) {
        return outputDirectory.resolve(fileName);
    }

    protected final Path outputDirectory() {
        return outputDirectory;
    }

    protected final void log(String message) {
        logger.accept(message);
    }
}
