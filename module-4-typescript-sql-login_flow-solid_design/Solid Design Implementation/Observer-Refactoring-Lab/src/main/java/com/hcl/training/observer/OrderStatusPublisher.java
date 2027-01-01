package com.hcl.training.observer;

import java.util.Objects;
import java.util.concurrent.CopyOnWriteArrayList;

/** Publishes order-status changes to currently subscribed observers. */
public final class OrderStatusPublisher {
    private final String orderId;
    private final CopyOnWriteArrayList<OrderStatusObserver> observers =
            new CopyOnWriteArrayList<>();
    private volatile OrderStatus status;

    public OrderStatusPublisher(String orderId, OrderStatus initialStatus) {
        if (orderId == null || orderId.isBlank()) {
            throw new IllegalArgumentException("orderId must not be blank");
        }
        this.orderId = orderId;
        this.status = Objects.requireNonNull(initialStatus, "initialStatus must not be null");
    }

    /** Adds an observer once. Re-subscribing the same observer has no effect. */
    public void subscribe(OrderStatusObserver observer) {
        observers.addIfAbsent(Objects.requireNonNull(observer, "observer must not be null"));
    }

    /** Removes an observer. Returns true only when it was subscribed. */
    public boolean unsubscribe(OrderStatusObserver observer) {
        return observers.remove(Objects.requireNonNull(observer, "observer must not be null"));
    }

    /**
     * Updates the current status and notifies a snapshot of current subscribers.
     * Setting the same status again is a no-op and does not send a duplicate event.
     */
    public void setStatus(OrderStatus newStatus) {
        Objects.requireNonNull(newStatus, "newStatus must not be null");
        OrderStatus previousStatus = status;
        if (previousStatus == newStatus) {
            return;
        }

        status = newStatus;
        for (OrderStatusObserver observer : observers) {
            observer.onStatusChanged(orderId, newStatus);
        }
    }

    public OrderStatus getStatus() {
        return status;
    }

    public int getSubscriberCount() {
        return observers.size();
    }
}
