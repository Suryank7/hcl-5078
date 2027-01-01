package com.hcl.training.builder.manual;

import java.math.BigDecimal;

/** Dependency-free verification harness used by verify.sh / verify.bat. */
public final class VerifyBuilder {
    private VerifyBuilder() {
    }

    public static void main(String[] args) {
        int checks = 0;

        Employee complete = Employee.builder("Aarav", "aarav@example.com")
                .phone("9876543210")
                .department("Engineering")
                .salary(new BigDecimal("750000"))
                .build();
        check("Aarav".equals(complete.getName()), "required name is retained"); checks++;
        check("aarav@example.com".equals(complete.getEmail()), "required email is retained"); checks++;
        check("9876543210".equals(complete.getPhone()), "optional phone is retained"); checks++;
        check("Engineering".equals(complete.getDepartment()), "optional department is retained"); checks++;
        check(new BigDecimal("750000").equals(complete.getSalary()), "optional salary is retained"); checks++;

        Employee minimal = Employee.builder("Riya", "riya@example.com").build();
        check(minimal.getPhone() == null && minimal.getDepartment() == null && minimal.getSalary() == null,
                "optional fields can be omitted"); checks++;

        expectFailure(() -> Employee.builder("Aarav", " ").build(), "email", "blank email rejected by build()"); checks++;
        expectFailure(() -> Employee.builder(null, "aarav@example.com").build(), "name", "null name rejected by build()"); checks++;
        expectFailure(() -> Employee.builder(" ", "aarav@example.com").build(), "name", "blank name rejected by build()"); checks++;

        System.out.println("PASS: " + checks + " verification checks completed.");
    }

    private static void expectFailure(Runnable action, String expectedText, String label) {
        try {
            action.run();
            throw new AssertionError("FAIL: " + label + " (no exception was thrown)");
        } catch (IllegalStateException exception) {
            check(exception.getMessage().contains(expectedText), label + " (clear message)");
        }
    }

    private static void check(boolean condition, String label) {
        if (!condition) {
            throw new AssertionError("FAIL: " + label);
        }
        System.out.println("PASS: " + label);
    }
}
