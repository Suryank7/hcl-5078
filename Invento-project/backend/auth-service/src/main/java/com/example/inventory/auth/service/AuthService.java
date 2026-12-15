package com.example.inventory.auth.service;

import com.example.inventory.auth.dto.LoginRequest;
import com.example.inventory.auth.dto.LoginResponse;
import com.example.inventory.auth.dto.UserResponse;
import com.example.inventory.auth.entity.AppUser;
import com.example.inventory.auth.entity.RefreshToken;
import com.example.inventory.auth.repository.AppUserRepository;
import com.example.inventory.auth.repository.RefreshTokenRepository;
import com.example.inventory.auth.repository.UserRoleRepository;
import com.example.inventory.commons.api.BusinessException;
import com.example.inventory.commons.security.JwtProperties;
import com.example.inventory.commons.security.JwtService;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Set;

@Service
public class AuthService {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final AppUserRepository userRepository;
    private final UserRoleRepository userRoleRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final JwtProperties jwtProperties;
    private final UserMapper userMapper;

    public AuthService(AppUserRepository userRepository, UserRoleRepository userRoleRepository,
                       RefreshTokenRepository refreshTokenRepository,
                       PasswordEncoder passwordEncoder, JwtService jwtService, JwtProperties jwtProperties,
                       UserMapper userMapper) {
        this.userRepository = userRepository;
        this.userRoleRepository = userRoleRepository;
        this.refreshTokenRepository = refreshTokenRepository;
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

        user.setLastLoginAt(Instant.now());
        user.setUpdatedAt(Instant.now());
        userRepository.save(user);
        return issueTokens(user);
    }

    /**
     * Rotates a refresh token: the presented token is revoked and a new access/refresh
     * pair is returned. A revoked, expired or unknown token is rejected with 401.
     */
    @Transactional
    public LoginResponse refresh(String rawRefreshToken) {
        RefreshToken stored = refreshTokenRepository.findByTokenHash(hash(rawRefreshToken))
                .orElseThrow(() -> BusinessException.unauthorized("INVALID_REFRESH_TOKEN",
                        "The refresh token is invalid. Sign in again."));
        Instant now = Instant.now();
        if (!stored.isActive(now)) {
            throw BusinessException.unauthorized("INVALID_REFRESH_TOKEN",
                    "The refresh token is expired or revoked. Sign in again.");
        }
        AppUser user = userRepository.findById(stored.getUserId())
                .orElseThrow(() -> BusinessException.unauthorized("INVALID_REFRESH_TOKEN",
                        "The user no longer exists."));
        if (!user.isEnabled()) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "ACCOUNT_DISABLED",
                    "This account is disabled. Contact an administrator.");
        }
        stored.setRevokedAt(now);
        refreshTokenRepository.save(stored);
        LoginResponse response = issueTokens(user);
        stored.setReplacedBy(findActiveTokenId(user.getId(), response.refreshToken()));
        refreshTokenRepository.save(stored);
        return response;
    }

    /** Revokes the presented refresh token. Unknown tokens are ignored. */
    @Transactional
    public void logout(String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            return;
        }
        refreshTokenRepository.findByTokenHash(hash(rawRefreshToken)).ifPresent(token -> {
            if (token.getRevokedAt() == null) {
                token.setRevokedAt(Instant.now());
                refreshTokenRepository.save(token);
            }
        });
    }

    @Transactional(readOnly = true)
    public UserResponse currentUser(String userId) {
        AppUser user = userRepository.findById(userId)
                .orElseThrow(() -> BusinessException.unauthorized("UNAUTHENTICATED", "The user no longer exists."));
        return userMapper.toResponse(user, rolesOf(userId));
    }

    private LoginResponse issueTokens(AppUser user) {
        Set<String> roles = rolesOf(user.getId());
        Set<String> authorities = RoleAuthorities.forRoles(roles);
        String accessToken = jwtService.issueAccessToken(user.getId(), user.getUsername(), roles, authorities);
        Instant accessExpiresAt = Instant.now().plus(jwtProperties.getAccessTokenTtl());

        String rawRefresh = newRefreshToken();
        RefreshToken refreshToken = new RefreshToken();
        refreshToken.setUserId(user.getId());
        refreshToken.setTokenHash(hash(rawRefresh));
        refreshToken.setExpiresAt(Instant.now().plus(jwtProperties.getRefreshTokenTtl()));
        refreshTokenRepository.save(refreshToken);

        return new LoginResponse(accessToken, "Bearer", jwtProperties.getAccessTokenTtl().toSeconds(),
                accessExpiresAt, rawRefresh, refreshToken.getExpiresAt(),
                userMapper.toResponse(user, roles));
    }

    private String findActiveTokenId(String userId, String rawRefreshToken) {
        String tokenHash = hash(rawRefreshToken);
        return refreshTokenRepository.findByTokenHash(tokenHash)
                .filter(token -> token.getUserId().equals(userId))
                .map(RefreshToken::getId)
                .orElse(null);
    }

    private Set<String> rolesOf(String userId) {
        List<String> names = userRoleRepository.findByUserId(userId).stream()
                .map(userRole -> userRole.getRole().getName())
                .distinct()
                .toList();
        return Set.copyOf(names);
    }

    private String newRefreshToken() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String hash(String raw) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(raw.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception ex) {
            throw new IllegalStateException("SHA-256 is not available", ex);
        }
    }

    private BusinessException invalidCredentials() {
        return BusinessException.unauthorized("INVALID_CREDENTIALS", "Invalid username or password.");
    }
}
