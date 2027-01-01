package com.hcl.solid.notification;

import com.hcl.solid.user.User;

import java.util.Objects;

/** Example of adding another notification channel without modifying existing classes. */
public final class ConsoleNotifier implements Notifier {
    @Override
    public void notifyUser(User user) {
        Objects.requireNonNull(user, "user must not be null");
        System.out.println("[CONSOLE NOTIFICATION] Welcome, " + user.name() + "!");
    }
}
