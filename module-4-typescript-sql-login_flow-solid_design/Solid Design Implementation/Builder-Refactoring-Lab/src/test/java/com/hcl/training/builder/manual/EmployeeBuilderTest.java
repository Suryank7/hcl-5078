package com.hcl.training.builder.manual;

import org.junit.jupiter.api.Test;

import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.*;

class EmployeeBuilderTest {
    @Test
    void buildsEmployeeWithRequiredAndOptionalValues() {
        Employee employee = Employee.builder("Aarav", "aarav@example.com")
                .phone("9876543210")
                .department("Engineering")
                .salary(new BigDecimal("750000"))
                .build();

        assertAll(
                () -> assertEquals("Aarav", employee.getName()),
                () -> assertEquals("aarav@example.com", employee.getEmail()),
                () -> assertEquals("9876543210", employee.getPhone()),
                () -> assertEquals("Engineering", employee.getDepartment()),
                () -> assertEquals(new BigDecimal("750000"), employee.getSalary())
        );
    }

    @Test
    void optionalFieldsMayBeOmitted() {
        Employee employee = Employee.builder("Riya", "riya@example.com").build();

        assertNull(employee.getPhone());
        assertNull(employee.getDepartment());
        assertNull(employee.getSalary());
    }

    @Test
    void rejectsBlankEmailInsideBuild() {
        Employee.Builder builder = Employee.builder("Aarav", "   ");

        IllegalStateException exception = assertThrows(IllegalStateException.class, builder::build);
        assertTrue(exception.getMessage().contains("email"));
    }

    @Test
    void rejectsMissingNameInsideBuild() {
        Employee.Builder builder = Employee.builder(null, "aarav@example.com");

        IllegalStateException exception = assertThrows(IllegalStateException.class, builder::build);
        assertTrue(exception.getMessage().contains("name"));
    }

    @Test
    void allEmployeeInstanceFieldsAreFinal() {
        for (Field field : Employee.class.getDeclaredFields()) {
            if (!Modifier.isStatic(field.getModifiers())) {
                assertTrue(Modifier.isFinal(field.getModifiers()), field.getName() + " must be final");
            }
        }
    }
}
