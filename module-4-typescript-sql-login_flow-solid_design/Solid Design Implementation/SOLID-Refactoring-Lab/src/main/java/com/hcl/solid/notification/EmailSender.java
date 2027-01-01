package com.hcl.solid.notification;

/** Adapter boundary for an SMTP or email-provider integration. */
@FunctionalInterface
public interface EmailSender {
    void send(String recipient, String subject, String message);
}
