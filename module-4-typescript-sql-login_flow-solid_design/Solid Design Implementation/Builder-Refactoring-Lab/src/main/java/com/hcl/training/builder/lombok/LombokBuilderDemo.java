package com.hcl.training.builder.lombok;

import java.math.BigDecimal;

public final class LombokBuilderDemo {
    private LombokBuilderDemo() {
    }

    public static void main(String[] args) {
        EmployeeLombok employee = EmployeeLombok.builder()
                .name("Aarav Sharma")
                .email("aarav.sharma@example.com")
                .phone("9876543210")
                .department("Engineering")
                .salary(new BigDecimal("850000.00"))
                .build();

        System.out.println(employee);
    }
}
