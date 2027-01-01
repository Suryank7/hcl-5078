package com.hcl.solid.user;

import java.util.regex.Pattern;

/** Responsible only for validating user input. */
public final class UserValidator {
    private static final Pattern EMAIL_PATTERN =
            Pattern.compile("^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$");

    public void validate(User user) {
        if (user == null) {
            throw new IllegalArgumentException("User must not be null.");
        }
        if (user.name() == null || user.name().isBlank()) {
            throw new IllegalArgumentException("User name is required.");
        }
        if (user.email() == null || !EMAIL_PATTERN.matcher(user.email()).matches()) {
            throw new IllegalArgumentException("A valid email address is required.");
        }
    }
}
