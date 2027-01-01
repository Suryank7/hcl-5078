package com.hcl.training.observer;

/** Demonstrates multiple channels and the effect of unsubscribe(). */
public final class ObserverDemo {
    private ObserverDemo() {
    }

    public static void main(String[] args) {
        OrderStatusPublisher publisher =
                new OrderStatusPublisher("ORD-1001", OrderStatus.PLACED);

        OrderStatusObserver emailObserver = new EmailObserver("customer@example.com");
        OrderStatusObserver smsObserver = new SmsObserver("+91-9876543210");

        publisher.subscribe(emailObserver);
        publisher.subscribe(smsObserver);

        System.out.println("-- Status changes to SHIPPED: both observers are notified --");
        publisher.setStatus(OrderStatus.SHIPPED);

        System.out.println("-- Email observer unsubscribes --");
        publisher.unsubscribe(emailObserver);

        System.out.println("-- Status changes to DELIVERED: only SMS is notified --");
        publisher.setStatus(OrderStatus.DELIVERED);
    }
}
