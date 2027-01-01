package com.hcl.training.builder.lombok;

import lombok.Builder;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.ToString;

import java.math.BigDecimal;

/**
 * Same immutable data model using Lombok to generate the builder and boilerplate.
 * The constructor performs the same required-field validation as the manual version.
 */
@Getter
@ToString
@EqualsAndHashCode
public final class EmployeeLombok {
    private final String name;
    private final String email;
    private final String phone;
    private final String department;
    private final BigDecimal salary;

    @Builder
    public EmployeeLombok(String name, String email, String phone,
                          String department, BigDecimal salary) {
        this.name = requireText(name, "name");
        this.email = requireText(email, "email");
        this.phone = phone;
        this.department = department;
        this.salary = salary;
    }

    private static String requireText(String value, String fieldName) {
        if (value == null || value.isBlank()) {
            throw new IllegalStateException(
                    "Employee " + fieldName + " is required and must not be blank");
        }
        return value;
    }
}
