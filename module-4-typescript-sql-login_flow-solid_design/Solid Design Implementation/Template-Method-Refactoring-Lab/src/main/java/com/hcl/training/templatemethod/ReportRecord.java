package com.hcl.training.templatemethod;

import java.math.BigDecimal;
import java.util.Objects;

/** One row of employee report data. */
public record ReportRecord(
        String employeeId,
        String employeeName,
        String department,
        BigDecimal monthlySalary) {

    public ReportRecord {
        employeeId = requireText(employeeId, "employeeId");
        employeeName = requireText(employeeName, "employeeName");
        department = requireText(department, "department");
        monthlySalary = Objects.requireNonNull(monthlySalary, "monthlySalary must not be null");
        if (monthlySalary.signum() < 0) {
            throw new IllegalArgumentException("monthlySalary must not be negative");
        }
    }

    private static String requireText(String value, String fieldName) {
        Objects.requireNonNull(value, fieldName + " must not be null");
        if (value.isBlank()) {
            throw new IllegalArgumentException(fieldName + " must not be blank");
        }
        return value;
    }
}
