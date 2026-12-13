package com.example.inventory.catalog.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public final class CategoryDto {

    private CategoryDto() {
    }

    public record Request(
            @NotBlank(message = "Category name is required.") @Size(max = 120) String name,
            @Size(max = 500) String description,
            Boolean active
    ) {
    }

    public record Response(
            String id,
            String name,
            String description,
            boolean active,
            Instant createdAt,
            Instant updatedAt
    ) {
    }
}
