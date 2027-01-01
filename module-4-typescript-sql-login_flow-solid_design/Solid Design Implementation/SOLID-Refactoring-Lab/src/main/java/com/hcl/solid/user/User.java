package com.hcl.solid.user;

/** Immutable user data. Validation belongs to UserValidator, not this data object. */
public record User(String name, String email) {
}
