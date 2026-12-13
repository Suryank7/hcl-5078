package com.example.inventory.auth.controller;

import com.example.inventory.auth.dto.CreateUserRequest;
import com.example.inventory.auth.dto.UpdateUserStatusRequest;
import com.example.inventory.auth.dto.UserResponse;
import com.example.inventory.auth.service.UserAdminService;
import com.example.inventory.commons.api.PageResponse;
import com.example.inventory.commons.security.CurrentUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth/users")
@Tag(name = "User administration")
public class UserController {

    private final UserAdminService userAdminService;

    public UserController(UserAdminService userAdminService) {
        this.userAdminService = userAdminService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('USER_MANAGE')")
    @Operation(summary = "List users with search and pagination (ADMIN)")
    public PageResponse<UserResponse> list(@RequestParam(required = false) String q,
                                           @RequestParam(defaultValue = "0") int page,
                                           @RequestParam(defaultValue = "20") int size) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        return userAdminService.search(q, PageRequest.of(Math.max(page, 0), safeSize, Sort.by("username").ascending()));
    }

    @PostMapping
    @PreAuthorize("hasAuthority('USER_MANAGE')")
    @Operation(summary = "Create a user (ADMIN)")
    public ResponseEntity<UserResponse> create(@Valid @RequestBody CreateUserRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(userAdminService.create(request));
    }

    @PatchMapping("/{userId}/status")
    @PreAuthorize("hasAuthority('USER_MANAGE')")
    @Operation(summary = "Enable or disable a user (ADMIN)")
    public UserResponse updateStatus(@PathVariable String userId,
                                     @Valid @RequestBody UpdateUserStatusRequest request) {
        return userAdminService.updateStatus(userId, request.enabled(), CurrentUser.userId());
    }
}
