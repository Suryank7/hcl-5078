package com.hcl.training.observer;

import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class OrderStatusPublisherTest {
    @Test
    void notifiesBothEmailAndSmsObserversWhenOrderIsShipped() {
        List<String> emailMessages = new ArrayList<>();
        List<String> smsMessages = new ArrayList<>();
        OrderStatusPublisher publisher =
                new OrderStatusPublisher("ORD-1", OrderStatus.PLACED);
        EmailObserver email = new EmailObserver("customer@example.com", emailMessages::add);
        SmsObserver sms = new SmsObserver("+911234567890", smsMessages::add);

        publisher.subscribe(email);
        publisher.subscribe(sms);
        publisher.setStatus(OrderStatus.SHIPPED);

        assertEquals(1, emailMessages.size());
        assertEquals(1, smsMessages.size());
        assertTrue(emailMessages.get(0).contains("ORD-1"));
        assertTrue(emailMessages.get(0).contains("SHIPPED"));
        assertTrue(smsMessages.get(0).contains("SHIPPED"));
    }

    @Test
    void unsubscribedObserverDoesNotReceiveLaterStatusChanges() {
        List<String> emailMessages = new ArrayList<>();
        List<String> smsMessages = new ArrayList<>();
        OrderStatusPublisher publisher =
                new OrderStatusPublisher("ORD-2", OrderStatus.PLACED);
        EmailObserver email = new EmailObserver("customer@example.com", emailMessages::add);
        SmsObserver sms = new SmsObserver("+911234567890", smsMessages::add);

        publisher.subscribe(email);
        publisher.subscribe(sms);
        publisher.setStatus(OrderStatus.SHIPPED);
        assertTrue(publisher.unsubscribe(email));
        publisher.setStatus(OrderStatus.DELIVERED);

        assertEquals(1, emailMessages.size(), "email must not receive DELIVERED after unsubscribe");
        assertEquals(2, smsMessages.size(), "SMS remains subscribed and receives both updates");
        assertTrue(smsMessages.get(1).contains("DELIVERED"));
    }

    @Test
    void subscribingSameObserverTwiceDoesNotDuplicateNotifications() {
        List<OrderStatus> received = new ArrayList<>();
        OrderStatusObserver observer = (orderId, status) -> received.add(status);
        OrderStatusPublisher publisher =
                new OrderStatusPublisher("ORD-3", OrderStatus.PLACED);

        publisher.subscribe(observer);
        publisher.subscribe(observer);
        publisher.setStatus(OrderStatus.SHIPPED);

        assertEquals(1, publisher.getSubscriberCount());
        assertEquals(List.of(OrderStatus.SHIPPED), received);
    }

    @Test
    void settingSameStatusDoesNotNotifyAgain() {
        List<OrderStatus> received = new ArrayList<>();
        OrderStatusPublisher publisher =
                new OrderStatusPublisher("ORD-4", OrderStatus.PLACED);
        publisher.subscribe((orderId, status) -> received.add(status));

        publisher.setStatus(OrderStatus.SHIPPED);
        publisher.setStatus(OrderStatus.SHIPPED);

        assertEquals(List.of(OrderStatus.SHIPPED), received);
    }

    @Test
    void unsubscribeReturnsFalseWhenObserverWasNotSubscribed() {
        OrderStatusPublisher publisher =
                new OrderStatusPublisher("ORD-5", OrderStatus.PLACED);
        OrderStatusObserver observer = (orderId, status) -> fail("must not be called");

        assertFalse(publisher.unsubscribe(observer));
    }

    @Test
    void rejectsNullObserverAndStatus() {
        OrderStatusPublisher publisher =
                new OrderStatusPublisher("ORD-6", OrderStatus.PLACED);
        assertThrows(NullPointerException.class, () -> publisher.subscribe(null));
        assertThrows(NullPointerException.class, () -> publisher.setStatus(null));
    }
}
