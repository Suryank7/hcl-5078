package com.example.inventory.catalog.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public final class SupplierDto {

    private SupplierDto() {
    }

    public record Request(
            @NotBlank(message = "Supplier code is required.") @Size(max = 40) String supplierCode,
            @NotBlank(message = "Supplier name is required.") @Size(max = 160) String name,
            @Email(message = "Supplier email must be valid.") @Size(max = 160) String email,
            @Size(max = 40) String phone,
            @Size(max = 400) String address,
            Boolean active
    ) {
    }

    public record Response(
            String id,
            String supplierCode,
            String name,
            String email,
            String phone,
            String address,
            boolean active,
            Instant createdAt,
            Instant updatedAt
    ) {
    }
}
