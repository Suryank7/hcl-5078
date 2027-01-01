package com.hcl.training.observer;

import java.util.Objects;
import java.util.function.Consumer;

/** Email notification channel. The Consumer keeps delivery easy to test. */
public final class EmailObserver implements OrderStatusObserver {
    private final String emailAddress;
    private final Consumer<String> messageSink;

    public EmailObserver(String emailAddress) {
        this(emailAddress, System.out::println);
    }

    public EmailObserver(String emailAddress, Consumer<String> messageSink) {
        if (emailAddress == null || emailAddress.isBlank()) {
            throw new IllegalArgumentException("emailAddress must not be blank");
        }
        this.emailAddress = emailAddress;
        this.messageSink = Objects.requireNonNull(messageSink, "messageSink must not be null");
    }

    @Override
    public void onStatusChanged(String orderId, OrderStatus newStatus) {
        messageSink.accept("EMAIL to " + emailAddress + ": Order " + orderId
                + " status changed to " + newStatus);
    }
}
