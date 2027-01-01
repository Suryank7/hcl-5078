package com.hcl.strategy;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

/**
 * Checkout selects and executes a shipping strategy supplied by the caller.
 * Its calculation logic does not change when another strategy is registered.
 */
public final class Checkout {
    private final Map<String, ShippingStrategy> strategies;

    public Checkout(Map<String, ShippingStrategy> strategies) {
        Objects.requireNonNull(strategies, "Shipping strategy registry must not be null");
        if (strategies.isEmpty()) {
            throw new IllegalArgumentException("At least one shipping strategy must be registered");
        }

        Map<String, ShippingStrategy> copy = new LinkedHashMap<>();
        strategies.forEach((name, strategy) -> {
            if (name == null || name.isBlank()) {
                throw new IllegalArgumentException("Shipping option names must not be blank");
            }
            if (strategy == null) {
                throw new IllegalArgumentException("Shipping strategy for '" + name + "' must not be null");
            }
            String key = normalize(name);
            if (copy.putIfAbsent(key, strategy) != null) {
                throw new IllegalArgumentException("Duplicate shipping option: " + key);
            }
        });
        this.strategies = Map.copyOf(copy);
    }

    public CheckoutResult checkout(String userChoice, BigDecimal orderSubtotal, BigDecimal weightKg) {
        validateNonNegative(orderSubtotal, "Order subtotal");
        validateNonNegative(weightKg, "Parcel weight");

        String option = normalize(userChoice);
        ShippingStrategy selectedStrategy = strategies.get(option);
        if (selectedStrategy == null) {
            String supported = strategies.keySet().stream().sorted().collect(Collectors.joining(", "));
            throw new IllegalArgumentException(
                    "Unknown shipping option '" + userChoice + "'. Available options: " + supported);
        }

        BigDecimal shippingCost = selectedStrategy.calculateShippingCost(weightKg);
        validateNonNegative(shippingCost, "Calculated shipping cost");

        BigDecimal roundedShipping = shippingCost.setScale(2, RoundingMode.HALF_UP);
        BigDecimal roundedSubtotal = orderSubtotal.setScale(2, RoundingMode.HALF_UP);
        BigDecimal total = roundedSubtotal.add(roundedShipping).setScale(2, RoundingMode.HALF_UP);

        return new CheckoutResult(option, roundedSubtotal, weightKg, roundedShipping, total);
    }

    private static String normalize(String value) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException("Shipping option must not be blank");
        }
        return value.trim().toUpperCase(Locale.ROOT);
    }

    private static void validateNonNegative(BigDecimal value, String fieldName) {
        Objects.requireNonNull(value, fieldName + " must not be null");
        if (value.signum() < 0) {
            throw new IllegalArgumentException(fieldName + " must not be negative");
        }
    }
}
