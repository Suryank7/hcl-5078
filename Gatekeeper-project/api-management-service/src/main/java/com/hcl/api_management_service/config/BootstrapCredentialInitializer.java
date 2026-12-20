package com.hcl.api_management_service.config;

import com.hcl.api_management_service.entity.ManagementUser;
import com.hcl.api_management_service.repository.ManagementUserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

/**
 * Optionally rotates the passwords of the Flyway-seeded system accounts to
 * values supplied by the deployment environment. Disabled by default.
 * Uses the same BCrypt PasswordEncoder as the login flow.
 */
@Component
public class BootstrapCredentialInitializer implements ApplicationRunner {

    private static final Logger LOGGER =
            LoggerFactory.getLogger(BootstrapCredentialInitializer.class);

    private final ManagementUserRepository managementUserRepository;
    private final PasswordEncoder passwordEncoder;
    private final boolean enabled;
    private final String gatewayServicePassword;
    private final String platformAdminPassword;

    public BootstrapCredentialInitializer(
            ManagementUserRepository managementUserRepository,
            PasswordEncoder passwordEncoder,
            @Value("${security.bootstrap.rotate-credentials:false}") boolean enabled,
            @Value("${security.bootstrap.gateway-service-password:}") String gatewayServicePassword,
            @Value("${security.bootstrap.platform-admin-password:}") String platformAdminPassword) {
        this.managementUserRepository = managementUserRepository;
        this.passwordEncoder = passwordEncoder;
        this.enabled = enabled;
        this.gatewayServicePassword = gatewayServicePassword;
        this.platformAdminPassword = platformAdminPassword;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments arguments) {
        if (!enabled) {
            LOGGER.info("Bootstrap credential rotation is disabled");
            return;
        }
        rotate("gateway-service", gatewayServicePassword);
        rotate("platform-admin", platformAdminPassword);
    }

    private void rotate(String username, String newPassword) {
        if (newPassword == null || newPassword.isBlank()) {
            LOGGER.warn("Bootstrap credential rotation skipped for {}: password not configured",
                    username);
            return;
        }
        ManagementUser user = managementUserRepository.findByUsername(username).orElse(null);
        if (user == null) {
            LOGGER.warn("Bootstrap credential rotation skipped for {}: user not found", username);
            return;
        }
        if (passwordEncoder.matches(newPassword, user.getPasswordHash())) {
            LOGGER.info("Bootstrap credential already current for user {}", username);
            return;
        }
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        user.setUpdatedAt(LocalDateTime.now());
        managementUserRepository.save(user);
        LOGGER.info("Bootstrap credential rotated for user {}", username);
    }
}
