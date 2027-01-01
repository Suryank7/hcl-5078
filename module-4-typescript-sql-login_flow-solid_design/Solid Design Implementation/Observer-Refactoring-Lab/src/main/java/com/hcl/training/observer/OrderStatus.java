package com.hcl.training.observer;

/** Lifecycle states used by the order-status publisher. */
public enum OrderStatus {
    PLACED,
    CONFIRMED,
    PACKED,
    SHIPPED,
    DELIVERED,
    CANCELLED
}
