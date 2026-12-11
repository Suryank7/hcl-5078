package com.hcl.training.builder.manual;

import java.math.BigDecimal;

/** Immutable Employee created through a validated, handwritten builder. */
public final class Employee {
    private final String name;
    private final String email;
    private final String phone;
    private final String department;
    private final BigDecimal salary;

    private Employee(Builder builder) {
        this.name = builder.name;
        this.email = builder.email;
        this.phone = builder.phone;
        this.department = builder.department;
        this.salary = builder.salary;
    }

    public static Builder builder(String name, String email) {
        return new Builder(name, email);
    }

    public String getName() {
        return name;
    }

    public String getEmail() {
        return email;
    }

    public String getPhone() {
        return phone;
    }

    public String getDepartment() {
        return department;
    }

    public BigDecimal getSalary() {
        return salary;
    }

    @Override
    public String toString() {
        return "Employee{" +
                "name='" + name + '\'' +
                ", email='" + email + '\'' +
                ", phone='" + phone + '\'' +
                ", department='" + department + '\'' +
                ", salary=" + salary +
                '}';
    }

    public static final class Builder {
        private final String name;
        private final String email;
        private String phone;
        private String department;
        private BigDecimal salary;

        /** Required values are supplied immediately; optional values use chained methods. */
        private Builder(String name, String email) {
            this.name = name;
            this.email = email;
        }

        public Builder phone(String phone) {
            this.phone = phone;
            return this;
        }

        public Builder department(String department) {
            this.department = department;
            return this;
        }

        public Builder salary(BigDecimal salary) {
            this.salary = salary;
            return this;
        }

        /** Revalidates required values so an invalid Employee can never be built. */
        public Employee build() {
            requireText(name, "name");
            requireText(email, "email");
            return new Employee(this);
        }

        private static void requireText(String value, String fieldName) {
            if (value == null || value.isBlank()) {
                throw new IllegalStateException("Employee " + fieldName + " is required and must not be blank");
            }
        }
    }
}
