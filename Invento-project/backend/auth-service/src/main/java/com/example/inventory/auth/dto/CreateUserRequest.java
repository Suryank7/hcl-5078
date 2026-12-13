package com.example.inventory.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.Set;

public record CreateUserRequest(
        @NotBlank @Size(max = 80) String username,
        @NotBlank @Email @Size(max = 160) String email,
        @Size(max = 160) String fullName,
        @NotBlank @Size(min = 8, max = 100, message = "Password must be between 8 and 100 characters.") String password,
        @NotEmpty(message = "At least one role is required.") Set<String> roles
) {
}
