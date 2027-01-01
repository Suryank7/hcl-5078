package com.hcl.strategy;

import java.math.BigDecimal;

/**
 * Functional contract for calculating a delivery fee from the parcel weight.
 * Each shipping option is supplied as a lambda rather than a concrete class.
 */
@FunctionalInterface
public interface ShippingStrategy {
    BigDecimal calculateShippingCost(BigDecimal weightKg);
}
