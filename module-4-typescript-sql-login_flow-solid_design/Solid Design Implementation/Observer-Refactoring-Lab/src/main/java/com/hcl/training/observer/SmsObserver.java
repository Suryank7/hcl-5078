package com.hcl.training.observer;

import java.util.Objects;
import java.util.function.Consumer;

/** SMS notification channel. The Consumer keeps delivery easy to test. */
public final class SmsObserver implements OrderStatusObserver {
    private final String phoneNumber;
    private final Consumer<String> messageSink;

    public SmsObserver(String phoneNumber) {
        this(phoneNumber, System.out::println);
    }

    public SmsObserver(String phoneNumber, Consumer<String> messageSink) {
        if (phoneNumber == null || phoneNumber.isBlank()) {
            throw new IllegalArgumentException("phoneNumber must not be blank");
        }
        this.phoneNumber = phoneNumber;
        this.messageSink = Objects.requireNonNull(messageSink, "messageSink must not be null");
    }

    @Override
    public void onStatusChanged(String orderId, OrderStatus newStatus) {
        messageSink.accept("SMS to " + phoneNumber + ": Order " + orderId
                + " status changed to " + newStatus);
    }
}
