package com.hcl.training.observer;

import java.util.ArrayList;
import java.util.List;

/** Dependency-free checks used by verify.sh and verify.bat. */
public final class ObserverVerification {
    private static int checks;

    private ObserverVerification() {
    }

    public static void main(String[] args) {
        verifyBothObserversReceiveShipped();
        verifyUnsubscribeStopsFutureNotifications();
        verifyDuplicateSubscriptionIsIgnored();
        verifyUnchangedStatusDoesNotNotifyAgain();
        verifyCurrentStatusIsUpdated();
        verifyUnknownObserverCanBeUnsubscribedSafely();
        System.out.println("\nVerification complete: " + checks + "/" + checks + " checks passed.");
    }

    private static void verifyBothObserversReceiveShipped() {
        List<String> email = new ArrayList<>();
        List<String> sms = new ArrayList<>();
        OrderStatusPublisher publisher = new OrderStatusPublisher("V-100", OrderStatus.PLACED);
        publisher.subscribe(new EmailObserver("test@example.com", email::add));
        publisher.subscribe(new SmsObserver("+910000000000", sms::add));
        publisher.setStatus(OrderStatus.SHIPPED);
        check(email.size() == 1 && email.get(0).contains("SHIPPED"),
                "EmailObserver receives SHIPPED");
        check(sms.size() == 1 && sms.get(0).contains("SHIPPED"),
                "SmsObserver receives SHIPPED");
    }

    private static void verifyUnsubscribeStopsFutureNotifications() {
        List<String> email = new ArrayList<>();
        List<String> sms = new ArrayList<>();
        OrderStatusPublisher publisher = new OrderStatusPublisher("V-101", OrderStatus.PLACED);
        EmailObserver emailObserver = new EmailObserver("test@example.com", email::add);
        SmsObserver smsObserver = new SmsObserver("+910000000000", sms::add);
        publisher.subscribe(emailObserver);
        publisher.subscribe(smsObserver);
        publisher.setStatus(OrderStatus.SHIPPED);
        boolean removed = publisher.unsubscribe(emailObserver);
        publisher.setStatus(OrderStatus.DELIVERED);
        check(removed, "unsubscribe reports that EmailObserver was removed");
        check(email.size() == 1 && email.get(0).contains("SHIPPED"),
                "unsubscribed email observer receives no DELIVERED update");
        check(sms.size() == 2 && sms.get(1).contains("DELIVERED"),
                "still-subscribed SMS observer receives DELIVERED");
    }

    private static void verifyDuplicateSubscriptionIsIgnored() {
        List<OrderStatus> events = new ArrayList<>();
        OrderStatusObserver observer = (id, status) -> events.add(status);
        OrderStatusPublisher publisher = new OrderStatusPublisher("V-102", OrderStatus.PLACED);
        publisher.subscribe(observer);
        publisher.subscribe(observer);
        publisher.setStatus(OrderStatus.SHIPPED);
        check(publisher.getSubscriberCount() == 1 && events.size() == 1,
                "duplicate subscription does not duplicate delivery");
    }

    private static void verifyUnchangedStatusDoesNotNotifyAgain() {
        List<OrderStatus> events = new ArrayList<>();
        OrderStatusPublisher publisher = new OrderStatusPublisher("V-103", OrderStatus.PLACED);
        publisher.subscribe((id, status) -> events.add(status));
        publisher.setStatus(OrderStatus.SHIPPED);
        publisher.setStatus(OrderStatus.SHIPPED);
        check(events.size() == 1, "same status does not produce duplicate notification");
    }

    private static void verifyCurrentStatusIsUpdated() {
        OrderStatusPublisher publisher = new OrderStatusPublisher("V-104", OrderStatus.PLACED);
        publisher.setStatus(OrderStatus.SHIPPED);
        check(publisher.getStatus() == OrderStatus.SHIPPED, "publisher exposes latest status");
    }

    private static void verifyUnknownObserverCanBeUnsubscribedSafely() {
        OrderStatusPublisher publisher = new OrderStatusPublisher("V-105", OrderStatus.PLACED);
        OrderStatusObserver observer = (id, status) -> { };
        check(!publisher.unsubscribe(observer), "unsubscribing an unknown observer returns false");
    }

    private static void check(boolean condition, String description) {
        if (!condition) {
            throw new AssertionError("FAIL: " + description);
        }
        checks++;
        System.out.println("PASS: " + description);
    }
}
