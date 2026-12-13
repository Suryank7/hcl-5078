package com.example.inventory.commons.security;

import com.example.inventory.commons.api.BusinessException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Optional;

/**
 * Access to the authenticated actor. Never trust a user id supplied in a request body.
 */
public final class CurrentUser {

    private CurrentUser() {
    }

    public static Optional<AuthenticatedUser> find() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof AuthenticatedUser user) {
            return Optional.of(user);
        }
        return Optional.empty();
    }

    public static AuthenticatedUser require() {
        return find().orElseThrow(() -> BusinessException.unauthorized("UNAUTHENTICATED", "Authentication is required."));
    }

    public static String userId() {
        return require().userId();
    }

    public static String username() {
        return require().username();
    }
}
