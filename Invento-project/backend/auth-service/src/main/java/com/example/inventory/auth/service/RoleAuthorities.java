package com.example.inventory.auth.service;

import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Maps the four business roles to fine-grained authorities. The mapping is owned here:
 * every other service only checks the authorities present in the signed token.
 */
public final class RoleAuthorities {

    public static final String INVENTORY_READ = "INVENTORY_READ";
    public static final String INVENTORY_ADJUST = "INVENTORY_ADJUST";
    public static final String ORDER_CREATE = "ORDER_CREATE";
    public static final String ORDER_READ = "ORDER_READ";
    public static final String ORDER_FULFIL = "ORDER_FULFIL";
    public static final String ORDER_CANCEL = "ORDER_CANCEL";
    public static final String CATALOG_READ = "CATALOG_READ";
    public static final String CATALOG_WRITE = "CATALOG_WRITE";
    public static final String USER_MANAGE = "USER_MANAGE";
    public static final String REPORT_READ = "REPORT_READ";
    public static final String RESERVATION_READ = "RESERVATION_READ";

    private static final Map<String, List<String>> ROLE_AUTHORITIES = Map.of(
            "ADMIN", List.of(INVENTORY_READ, INVENTORY_ADJUST, ORDER_CREATE, ORDER_READ, ORDER_FULFIL,
                    ORDER_CANCEL, CATALOG_READ, CATALOG_WRITE, USER_MANAGE, REPORT_READ, RESERVATION_READ),
            "INVENTORY_MANAGER", List.of(INVENTORY_READ, INVENTORY_ADJUST, CATALOG_READ, ORDER_READ,
                    REPORT_READ, RESERVATION_READ),
            "ORDER_MANAGER", List.of(ORDER_CREATE, ORDER_READ, ORDER_FULFIL, ORDER_CANCEL, INVENTORY_READ,
                    CATALOG_READ, REPORT_READ, RESERVATION_READ),
            "VIEWER", List.of(INVENTORY_READ, ORDER_READ, CATALOG_READ, REPORT_READ)
    );

    private RoleAuthorities() {
    }

    public static List<String> forRole(String role) {
        return ROLE_AUTHORITIES.getOrDefault(role, List.of());
    }

    public static Set<String> forRoles(Set<String> roles) {
        return roles.stream().flatMap(role -> forRole(role).stream())
                .collect(java.util.stream.Collectors.toUnmodifiableSet());
    }

    public static Set<String> roleNames() {
        return ROLE_AUTHORITIES.keySet();
    }
}
