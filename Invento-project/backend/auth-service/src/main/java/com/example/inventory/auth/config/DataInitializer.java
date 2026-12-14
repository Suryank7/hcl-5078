package com.example.inventory.auth.config;

import com.example.inventory.auth.entity.AppRole;
import com.example.inventory.auth.entity.AppUser;
import com.example.inventory.auth.entity.UserRole;
import com.example.inventory.auth.repository.AppRoleRepository;
import com.example.inventory.auth.repository.AppUserRepository;
import com.example.inventory.auth.repository.UserRoleRepository;
import com.example.inventory.auth.service.RoleAuthorities;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

/**
 * Creates the four baseline roles on every start. Users are created only when the user table
 * is empty, so a real account is never overwritten.
 *
 * <p>Two ways to create the first account, chosen by configuration:</p>
 * <ul>
 *   <li>{@code DEMO_USERS_ENABLED=true} seeds the four development accounts with fixed
 *       passwords. Use it for local work only.</li>
 *   <li>{@code ADMIN_PASSWORD} creates one admin account with that password. Use it for a
 *       real deployment, then remove the variable.</li>
 * </ul>
 * <p>When both are unset, no user is created and the service logs a warning.</p>
 */
@Component
public class DataInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final AppRoleRepository roleRepository;
    private final AppUserRepository userRepository;
    private final UserRoleRepository userRoleRepository;
    private final PasswordEncoder passwordEncoder;
    private final boolean demoUsersEnabled;
    private final String bootstrapAdminPassword;

    public DataInitializer(AppRoleRepository roleRepository, AppUserRepository userRepository,
                           UserRoleRepository userRoleRepository, PasswordEncoder passwordEncoder,
                           @Value("${app.demo-users.enabled:false}") boolean demoUsersEnabled,
                           @Value("${app.bootstrap-admin.password:}") String bootstrapAdminPassword) {
        this.roleRepository = roleRepository;
        this.userRepository = userRepository;
        this.userRoleRepository = userRoleRepository;
        this.passwordEncoder = passwordEncoder;
        this.demoUsersEnabled = demoUsersEnabled;
        this.bootstrapAdminPassword = bootstrapAdminPassword;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        createRoleIfMissing("ADMIN", "System administration and oversight");
        createRoleIfMissing("INVENTORY_MANAGER", "Physical inventory operations");
        createRoleIfMissing("ORDER_MANAGER", "Order processing and fulfilment");
        createRoleIfMissing("VIEWER", "Read-only business visibility");

        if (userRepository.count() > 0) {
            return;
        }
        if (demoUsersEnabled) {
            createUser("admin", "admin@inventory.local", "System Administrator", "Admin@12345", "ADMIN");
            createUser("inventory.manager", "inventory.manager@inventory.local", "Inventory Manager",
                    "Inventory@12345", "INVENTORY_MANAGER");
            createUser("order.manager", "order.manager@inventory.local", "Order Manager",
                    "Order@12345", "ORDER_MANAGER");
            createUser("viewer", "viewer@inventory.local", "Business Viewer", "Viewer@12345", "VIEWER");
            log.info("Seeded development users for roles {}", RoleAuthorities.roleNames());
            return;
        }
        if (bootstrapAdminPassword != null && !bootstrapAdminPassword.isBlank()) {
            createUser("admin", "admin@inventory.local", "System Administrator",
                    bootstrapAdminPassword, "ADMIN");
            log.info("Created the bootstrap admin account. Remove ADMIN_PASSWORD now.");
            return;
        }
        log.warn("No users exist. Set ADMIN_PASSWORD to create the first admin, "
                + "or DEMO_USERS_ENABLED=true for the development accounts.");
    }

    private void createRoleIfMissing(String name, String description) {
        roleRepository.findByName(name).orElseGet(() -> roleRepository.save(new AppRole(name, description)));
    }

    private void createUser(String username, String email, String fullName, String rawPassword, String roleName) {
        AppUser user = new AppUser();
        user.setUsername(username);
        user.setEmail(email);
        user.setFullName(fullName);
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        user.setEnabled(true);
        user.setCreatedAt(Instant.now());
        user.setUpdatedAt(Instant.now());
        AppUser saved = userRepository.save(user);

        List<AppRole> roles = List.of(roleRepository.findByName(roleName).orElseThrow());
        roles.forEach(role -> userRoleRepository.save(new UserRole(saved, role)));
    }
}
