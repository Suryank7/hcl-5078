package com.hcl.solid.shipping;

import java.math.BigDecimal;
import java.util.Objects;

public record Shipment(String shippingType, BigDecimal weightKg) {
    public Shipment {
        if (shippingType == null || shippingType.isBlank()) {
            throw new IllegalArgumentException("Shipping type is required.");
        }
        Objects.requireNonNull(weightKg, "weightKg must not be null");
        if (weightKg.signum() <= 0) {
            throw new IllegalArgumentException("Shipment weight must be greater than zero.");
        }
    }
}
