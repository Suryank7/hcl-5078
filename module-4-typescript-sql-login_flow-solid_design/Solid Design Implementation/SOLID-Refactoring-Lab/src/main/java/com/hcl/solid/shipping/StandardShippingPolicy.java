package com.hcl.solid.shipping;

import java.math.BigDecimal;
import java.math.RoundingMode;

public final class StandardShippingPolicy implements ShippingCostPolicy {
    private static final BigDecimal BASE_FEE = new BigDecimal("50.00");
    private static final BigDecimal RATE_PER_KG = new BigDecimal("10.00");

    @Override
    public String shippingType() {
        return ShippingTypes.STANDARD;
    }

    @Override
    public BigDecimal calculateCost(Shipment shipment) {
        return BASE_FEE.add(RATE_PER_KG.multiply(shipment.weightKg()))
                .setScale(2, RoundingMode.HALF_UP);
    }
}
