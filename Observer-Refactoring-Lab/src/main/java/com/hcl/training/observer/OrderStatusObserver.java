package com.hcl.training.observer;

/**
 * Contract implemented by any component that wants order-status updates.
 * The publisher depends on this abstraction, not on concrete channels.
 */
@FunctionalInterface
public interface OrderStatusObserver {
    void onStatusChanged(String orderId, OrderStatus newStatus);
}
