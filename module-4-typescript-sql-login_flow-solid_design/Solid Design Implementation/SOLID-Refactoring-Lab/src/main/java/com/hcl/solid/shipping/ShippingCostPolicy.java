package com.hcl.solid.shipping;

import java.math.BigDecimal;

/** One shipping rule. Add a new implementation to add a rule. */
public interface ShippingCostPolicy {
    String shippingType();

    BigDecimal calculateCost(Shipment shipment);
}
