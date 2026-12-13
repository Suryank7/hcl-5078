package com.example.inventory.auth.controller;

import com.example.inventory.auth.dto.LoginRequest;
import com.example.inventory.auth.dto.LoginResponse;
import com.example.inventory.auth.dto.UserResponse;
import com.example.inventory.auth.service.AuthService;
import com.example.inventory.commons.security.CurrentUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
@Tag(name = "Authentication")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    @Operation(summary = "Authenticate and receive a JWT access token")
    public LoginResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request);
    }

    @GetMapping("/me")
    @Operation(summary = "Return the authenticated user profile and roles")
    public UserResponse me() {
        return authService.currentUser(CurrentUser.userId());
    }

    @PostMapping("/logout")
    @Operation(summary = "Logout. Tokens are stateless, so the client discards the token.")
    public ResponseEntity<Void> logout() {
        return ResponseEntity.noContent().build();
    }
}
