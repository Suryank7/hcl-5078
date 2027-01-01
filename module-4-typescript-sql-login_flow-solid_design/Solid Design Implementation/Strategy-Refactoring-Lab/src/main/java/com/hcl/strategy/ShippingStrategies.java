package com.hcl.strategy;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.Map;

/** Central place for the application's default lambda-based shipping options. */
public final class ShippingStrategies {
    private static final BigDecimal STANDARD_BASE = new BigDecimal("40.00");
    private static final BigDecimal EXPRESS_BASE = new BigDecimal("90.00");
    private static final BigDecimal SAME_DAY_BASE = new BigDecimal("150.00");
    private static final BigDecimal PER_KG = new BigDecimal("5.00");

    private ShippingStrategies() {
        // Utility class; do not instantiate.
    }

    /**
     * Returns a new, mutable registry containing the three required options.
     * Callers may register additional options without changing Checkout.
     */
    public static Map<String, ShippingStrategy> defaultStrategies() {
        Map<String, ShippingStrategy> strategies = new LinkedHashMap<>();
        strategies.put("STANDARD", weight -> STANDARD_BASE.add(PER_KG.multiply(weight)));
        strategies.put("EXPRESS", weight -> EXPRESS_BASE.add(PER_KG.multiply(weight)));
        strategies.put("SAME_DAY", weight -> SAME_DAY_BASE.add(PER_KG.multiply(weight)));
        return strategies;
    }
}
