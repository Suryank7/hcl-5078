package com.hcl.solid.shipping;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Selects a registered policy by key; no shipping-type if/else chain is required. */
public final class ShippingCostCalculator {
    private final Map<String, ShippingCostPolicy> policies;

    public ShippingCostCalculator(Collection<? extends ShippingCostPolicy> policies) {
        Objects.requireNonNull(policies, "policies must not be null");
        this.policies = policies.stream().collect(Collectors.toUnmodifiableMap(
                policy -> Objects.requireNonNull(policy, "policy must not be null").shippingType(),
                Function.identity()));
    }

    public BigDecimal calculate(Shipment shipment) {
        Objects.requireNonNull(shipment, "shipment must not be null");
        ShippingCostPolicy policy = policies.get(shipment.shippingType());
        if (policy == null) {
            throw new IllegalArgumentException(
                    "No shipping policy registered for type: " + shipment.shippingType());
        }
        return policy.calculateCost(shipment);
    }
}
