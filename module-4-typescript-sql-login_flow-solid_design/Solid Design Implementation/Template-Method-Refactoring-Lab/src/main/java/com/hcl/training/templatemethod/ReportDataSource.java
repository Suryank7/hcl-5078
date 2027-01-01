package com.hcl.training.templatemethod;

import java.math.BigDecimal;
import java.util.List;
import java.util.Objects;

/** Shared data-access component used by the base report generator. */
public final class ReportDataSource {
    private final List<ReportRecord> records;

    public ReportDataSource(List<ReportRecord> records) {
        Objects.requireNonNull(records, "records must not be null");
        if (records.isEmpty()) {
            throw new IllegalArgumentException("At least one report record is required");
        }
        this.records = List.copyOf(records);
    }

    /** Returns a defensive, immutable view of the report data. */
    public List<ReportRecord> fetchRecords() {
        return records;
    }

    /** Sample data keeps the assignment runnable without an external database. */
    public static ReportDataSource sample() {
        return new ReportDataSource(List.of(
                new ReportRecord("E-101", "Aarav Sharma", "Engineering", new BigDecimal("85000.00")),
                new ReportRecord("E-102", "Meera Patel", "Human Resources", new BigDecimal("72000.00")),
                new ReportRecord("E-103", "Kabir Singh", "Finance", new BigDecimal("91000.00"))
        ));
    }
}
