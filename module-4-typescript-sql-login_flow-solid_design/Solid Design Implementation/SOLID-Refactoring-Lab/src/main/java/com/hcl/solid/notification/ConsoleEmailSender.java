package com.hcl.solid.notification;

/** Local demonstration adapter; replace with an SMTP/provider implementation in production. */
public final class ConsoleEmailSender implements EmailSender {
    @Override
    public void send(String recipient, String subject, String message) {
        System.out.printf("[EMAIL DEMO] to=%s | subject=%s | message=%s%n",
                recipient, subject, message);
    }
}
