package com.example.inventory.auth.dto;

import java.time.Instant;

public record LoginResponse(
        String accessToken,
        String tokenType,
        long expiresInSeconds,
        Instant expiresAt,
        String refreshToken,
        Instant refreshExpiresAt,
        UserResponse user
) {
}
