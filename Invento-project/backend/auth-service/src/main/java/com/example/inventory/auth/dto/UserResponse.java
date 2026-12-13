package com.example.inventory.auth.dto;

import java.time.Instant;
import java.util.Set;

public record UserResponse(
        String id,
        String username,
        String email,
        String fullName,
        boolean enabled,
        Set<String> roles,
        Instant createdAt,
        Instant lastLoginAt
) {
}
