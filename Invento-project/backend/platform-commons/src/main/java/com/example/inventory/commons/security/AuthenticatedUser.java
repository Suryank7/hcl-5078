package com.example.inventory.commons.security;

import java.util.List;
import java.util.Set;

/**
 * Principal placed in the SecurityContext after a JWT is validated.
 */
public record AuthenticatedUser(String userId, String username, Set<String> roles, Set<String> authorities) {

    public List<String> rolesList() {
        return List.copyOf(roles);
    }

    public static final String CLAIM_USER_ID = "uid";
    public static final String CLAIM_USERNAME = "username";
    public static final String CLAIM_ROLES = "roles";
    public static final String CLAIM_AUTHORITIES = "authorities";
}
