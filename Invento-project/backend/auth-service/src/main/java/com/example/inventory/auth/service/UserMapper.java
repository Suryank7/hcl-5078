package com.example.inventory.auth.service;

import com.example.inventory.auth.dto.UserResponse;
import com.example.inventory.auth.entity.AppUser;
import org.springframework.stereotype.Component;

import java.util.Set;

@Component
public class UserMapper {

    public UserResponse toResponse(AppUser user, Set<String> roles) {
        return new UserResponse(user.getId(), user.getUsername(), user.getEmail(), user.getFullName(),
                user.isEnabled(), roles, user.getCreatedAt(), user.getLastLoginAt());
    }
}
