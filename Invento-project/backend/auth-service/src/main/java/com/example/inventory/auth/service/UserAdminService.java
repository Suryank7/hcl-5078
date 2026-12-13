package com.example.inventory.auth.service;

import com.example.inventory.auth.dto.CreateUserRequest;
import com.example.inventory.auth.dto.UserResponse;
import com.example.inventory.auth.entity.AppRole;
import com.example.inventory.auth.entity.AppUser;
import com.example.inventory.auth.entity.UserRole;
import com.example.inventory.auth.repository.AppRoleRepository;
import com.example.inventory.auth.repository.AppUserRepository;
import com.example.inventory.auth.repository.UserRoleRepository;
import com.example.inventory.commons.api.BusinessException;
import com.example.inventory.commons.api.PageResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class UserAdminService {

    private final AppUserRepository userRepository;
    private final AppRoleRepository roleRepository;
    private final UserRoleRepository userRoleRepository;
    private final PasswordEncoder passwordEncoder;
    private final UserMapper userMapper;

    public UserAdminService(AppUserRepository userRepository, AppRoleRepository roleRepository,
                            UserRoleRepository userRoleRepository, PasswordEncoder passwordEncoder,
                            UserMapper userMapper) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.userRoleRepository = userRoleRepository;
        this.passwordEncoder = passwordEncoder;
        this.userMapper = userMapper;
    }

    @Transactional(readOnly = true)
    public PageResponse<UserResponse> search(String q, Pageable pageable) {
        String term = (q == null || q.isBlank()) ? null : q.trim();
        Page<AppUser> page = userRepository.search(term, pageable);
        List<UserResponse> content = page.getContent().stream()
                .map(user -> userMapper.toResponse(user, rolesOf(user.getId())))
                .toList();
        return PageResponse.of(content, page.getNumber(), page.getSize(), page.getTotalElements());
    }

    @Transactional
    public UserResponse create(CreateUserRequest request) {
        String username = request.username().trim();
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByUsernameIgnoreCase(username)) {
            throw BusinessException.conflict("DUPLICATE_USERNAME", "A user with this username already exists.");
        }
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw BusinessException.conflict("DUPLICATE_EMAIL", "A user with this email address already exists.");
        }

        List<AppRole> roles = new ArrayList<>();
        for (String roleName : request.roles()) {
            AppRole role = roleRepository.findByName(roleName.trim().toUpperCase(Locale.ROOT))
                    .orElseThrow(() -> BusinessException.badRequest("UNKNOWN_ROLE", "Unknown role: " + roleName));
            roles.add(role);
        }

        AppUser user = new AppUser();
        user.setUsername(username);
        user.setEmail(email);
        user.setFullName(request.fullName());
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setEnabled(true);
        user.setCreatedAt(Instant.now());
        user.setUpdatedAt(Instant.now());
        AppUser saved = userRepository.save(user);

        roles.stream().sorted(Comparator.comparing(AppRole::getName))
                .forEach(role -> userRoleRepository.save(new UserRole(saved, role)));

        return userMapper.toResponse(saved, roles.stream().map(AppRole::getName).collect(Collectors.toUnmodifiableSet()));
    }

    @Transactional
    public UserResponse updateStatus(String userId, boolean enabled, String actorId) {
        AppUser user = userRepository.findById(userId)
                .orElseThrow(() -> BusinessException.notFound("RESOURCE_NOT_FOUND", "User not found."));
        if (user.getId().equals(actorId) && !enabled) {
            throw BusinessException.conflict("SELF_DISABLE_NOT_ALLOWED", "You cannot disable your own account.");
        }
        user.setEnabled(enabled);
        user.setUpdatedAt(Instant.now());
        userRepository.save(user);
        return userMapper.toResponse(user, rolesOf(user.getId()));
    }

    @Transactional(readOnly = true)
    public UserResponse get(String userId) {
        AppUser user = userRepository.findById(userId)
                .orElseThrow(() -> BusinessException.notFound("RESOURCE_NOT_FOUND", "User not found."));
        return userMapper.toResponse(user, rolesOf(userId));
    }

    private Set<String> rolesOf(String userId) {
        return userRoleRepository.findByUserId(userId).stream()
                .map(userRole -> userRole.getRole().getName())
                .collect(Collectors.toUnmodifiableSet());
    }
}
