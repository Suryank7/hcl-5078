package com.hcl.decorator.coffee;

import java.math.BigDecimal;

/** Second concrete component used to prove decorators work without changing it. */
public final class Milk implements Coffee {
    private static final BigDecimal PRICE = new BigDecimal("20.00");

    @Override
    public String description() {
        return "Milk";
    }

    @Override
    public BigDecimal cost() {
        return PRICE;
    }
}
