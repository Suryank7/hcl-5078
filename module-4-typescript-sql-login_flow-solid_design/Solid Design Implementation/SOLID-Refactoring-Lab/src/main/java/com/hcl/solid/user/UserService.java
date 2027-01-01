package com.hcl.solid.user;

import com.hcl.solid.notification.Notifier;

import java.util.Objects;

/** Coordinates registration; validation, persistence and notification are delegated. */
public final class UserService {
    private final UserValidator validator;
    private final UserRepository repository;
    private final Notifier notifier;

    public UserService(UserValidator validator, UserRepository repository, Notifier notifier) {
        this.validator = Objects.requireNonNull(validator, "validator must not be null");
        this.repository = Objects.requireNonNull(repository, "repository must not be null");
        this.notifier = Objects.requireNonNull(notifier, "notifier must not be null");
    }

    public void register(User user) {
        validator.validate(user);
        repository.save(user);
        notifier.notifyUser(user);
    }
}
