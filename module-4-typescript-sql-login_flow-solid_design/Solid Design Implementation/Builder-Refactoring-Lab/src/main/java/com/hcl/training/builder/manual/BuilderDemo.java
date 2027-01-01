package com.hcl.training.builder.manual;

import java.math.BigDecimal;

public final class BuilderDemo {
    private BuilderDemo() {
    }

    public static void main(String[] args) {
        Employee employee = Employee.builder("Aarav Sharma", "aarav.sharma@example.com")
                .phone("9876543210")
                .department("Engineering")
                .salary(new BigDecimal("850000.00"))
                .build();

        Employee minimalEmployee = Employee.builder("Riya Verma", "riya.verma@example.com")
                .build();

        System.out.println("Employee with optional fields: " + employee);
        System.out.println("Employee with required fields only: " + minimalEmployee);
    }
}
