package com.hcl.training.builder.lombok;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.*;

class EmployeeLombokBuilderTest {
    @Test
    void lombokBuilderCreatesImmutableEmployeeWithOptionalValues() {
        EmployeeLombok employee = EmployeeLombok.builder()
                .name("Aarav")
                .email("aarav@example.com")
                .department("Engineering")
                .salary(new BigDecimal("750000"))
                .build();

        assertEquals("Aarav", employee.getName());
        assertEquals("aarav@example.com", employee.getEmail());
        assertEquals("Engineering", employee.getDepartment());
        assertEquals(new BigDecimal("750000"), employee.getSalary());
        assertNull(employee.getPhone());
    }

    @Test
    void lombokBuilderRejectsBlankEmailWhenBuildInvokesConstructor() {
        EmployeeLombok.EmployeeLombokBuilder builder = EmployeeLombok.builder()
                .name("Aarav")
                .email(" ");

        IllegalStateException exception = assertThrows(IllegalStateException.class, builder::build);
        assertTrue(exception.getMessage().contains("email"));
    }

    @Test
    void lombokBuilderRejectsMissingRequiredName() {
        EmployeeLombok.EmployeeLombokBuilder builder = EmployeeLombok.builder()
                .email("aarav@example.com");

        IllegalStateException exception = assertThrows(IllegalStateException.class, builder::build);
        assertTrue(exception.getMessage().contains("name"));
    }
}
