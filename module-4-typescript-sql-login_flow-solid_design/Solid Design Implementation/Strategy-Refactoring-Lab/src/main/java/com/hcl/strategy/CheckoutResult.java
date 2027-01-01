package com.hcl.strategy;

import java.math.BigDecimal;

/** Immutable result returned after a checkout calculation. */
public record CheckoutResult(
        String deliveryOption,
        BigDecimal orderSubtotal,
        BigDecimal weightKg,
        BigDecimal shippingCost,
        BigDecimal totalCost) {
}
