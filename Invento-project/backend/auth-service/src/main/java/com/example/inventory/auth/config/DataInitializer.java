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
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

/**
 * Seeds the four baseline roles and one development user per role.
 * The seed runs only when the role table is empty, so it never overwrites real users.
 * Development passwords are documented in the README and must be changed outside local use.
 */
@Component
public class DataInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final AppRoleRepository roleRepository;
    private final AppUserRepository userRepository;
    private final UserRoleRepository userRoleRepository;
    private final PasswordEncoder passwordEncoder;

    public DataInitializer(AppRoleRepository roleRepository, AppUserRepository userRepository,
                           UserRoleRepository userRoleRepository, PasswordEncoder passwordEncoder) {
        this.roleRepository = roleRepository;
        this.userRepository = userRepository;
        this.userRoleRepository = userRoleRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        createRoleIfMissing("ADMIN", "System administration and oversight");
        createRoleIfMissing("INVENTORY_MANAGER", "Physical inventory operations");
        createRoleIfMissing("ORDER_MANAGER", "Order processing and fulfilment");
        createRoleIfMissing("VIEWER", "Read-only business visibility");

        if (userRepository.count() == 0) {
            createUser("admin", "admin@inventory.local", "System Administrator", "Admin@12345", "ADMIN");
            createUser("inventory.manager", "inventory.manager@inventory.local", "Inventory Manager",
                    "Inventory@12345", "INVENTORY_MANAGER");
            createUser("order.manager", "order.manager@inventory.local", "Order Manager",
                    "Order@12345", "ORDER_MANAGER");
            createUser("viewer", "viewer@inventory.local", "Business Viewer", "Viewer@12345", "VIEWER");
            log.info("Seeded development users for roles {}", RoleAuthorities.roleNames());
        }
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
