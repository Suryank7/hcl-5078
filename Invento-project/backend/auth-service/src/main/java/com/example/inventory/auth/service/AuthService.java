package com.example.inventory.auth.service;

import com.example.inventory.auth.dto.LoginRequest;
import com.example.inventory.auth.dto.LoginResponse;
import com.example.inventory.auth.dto.UserResponse;
import com.example.inventory.auth.entity.AppUser;
import com.example.inventory.auth.repository.AppUserRepository;
import com.example.inventory.auth.repository.UserRoleRepository;
import com.example.inventory.commons.api.BusinessException;
import com.example.inventory.commons.security.JwtProperties;
import com.example.inventory.commons.security.JwtService;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Set;

@Service
public class AuthService {

    private final AppUserRepository userRepository;
    private final UserRoleRepository userRoleRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final JwtProperties jwtProperties;
    private final UserMapper userMapper;

    public AuthService(AppUserRepository userRepository, UserRoleRepository userRoleRepository,
                       PasswordEncoder passwordEncoder, JwtService jwtService, JwtProperties jwtProperties,
                       UserMapper userMapper) {
        this.userRepository = userRepository;
        this.userRoleRepository = userRoleRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.jwtProperties = jwtProperties;
        this.userMapper = userMapper;
    }

    @Transactional
    public LoginResponse login(LoginRequest request) {
        AppUser user = userRepository.findByUsernameIgnoreCase(request.username())
                .or(() -> userRepository.findByEmailIgnoreCase(request.username()))
                .orElseThrow(this::invalidCredentials);

        if (!user.isEnabled()) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "ACCOUNT_DISABLED",
                    "This account is disabled. Contact an administrator.");
        }
        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw invalidCredentials();
        }

        Set<String> roles = rolesOf(user.getId());
        Set<String> authorities = RoleAuthorities.forRoles(roles);
        String token = jwtService.issueAccessToken(user.getId(), user.getUsername(), roles, authorities);

        user.setLastLoginAt(Instant.now());
        user.setUpdatedAt(Instant.now());
        userRepository.save(user);

        Instant expiresAt = Instant.now().plus(jwtProperties.getAccessTokenTtl());
        return new LoginResponse(token, "Bearer", jwtProperties.getAccessTokenTtl().toSeconds(), expiresAt,
                userMapper.toResponse(user, roles));
    }

    @Transactional(readOnly = true)
    public UserResponse currentUser(String userId) {
        AppUser user = userRepository.findById(userId)
                .orElseThrow(() -> BusinessException.unauthorized("UNAUTHENTICATED", "The user no longer exists."));
        return userMapper.toResponse(user, rolesOf(userId));
    }

    private Set<String> rolesOf(String userId) {
        List<String> names = userRoleRepository.findByUserId(userId).stream()
                .map(userRole -> userRole.getRole().getName())
                .distinct()
                .toList();
        return Set.copyOf(names);
    }

    private BusinessException invalidCredentials() {
        return BusinessException.unauthorized("INVALID_CREDENTIALS", "Invalid username or password.");
    }
}
