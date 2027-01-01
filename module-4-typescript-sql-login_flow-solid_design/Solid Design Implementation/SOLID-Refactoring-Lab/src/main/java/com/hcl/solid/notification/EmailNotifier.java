package com.hcl.solid.notification;

import com.hcl.solid.user.User;

import java.util.Objects;

/** Email notification channel; delegates delivery to an injected email sender. */
public final class EmailNotifier implements Notifier {
    private final EmailSender emailSender;

    public EmailNotifier(EmailSender emailSender) {
        this.emailSender = Objects.requireNonNull(emailSender, "emailSender must not be null");
    }

    @Override
    public void notifyUser(User user) {
        Objects.requireNonNull(user, "user must not be null");
        emailSender.send(user.email(), "Welcome", "Welcome, " + user.name() + "!");
    }
}
