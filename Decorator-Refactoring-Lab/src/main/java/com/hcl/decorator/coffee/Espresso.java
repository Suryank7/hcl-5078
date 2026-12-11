package com.hcl.decorator.coffee;

import java.math.BigDecimal;

/** Concrete coffee component. Kept independent of all add-on decorators. */
public final class Espresso implements Coffee {
    private static final BigDecimal PRICE = new BigDecimal("100.00");

    @Override
    public String description() {
        return "Espresso";
    }

    @Override
    public BigDecimal cost() {
        return PRICE;
    }
}
