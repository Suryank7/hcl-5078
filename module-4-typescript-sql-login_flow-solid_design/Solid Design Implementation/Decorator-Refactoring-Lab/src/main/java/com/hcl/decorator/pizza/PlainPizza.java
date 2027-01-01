package com.hcl.decorator.pizza;

import java.math.BigDecimal;

/** Concrete pizza component. */
public final class PlainPizza implements Pizza {
    private static final BigDecimal PRICE = new BigDecimal("150.00");

    @Override
    public String description() {
        return "Plain Pizza";
    }

    @Override
    public BigDecimal cost() {
        return PRICE;
    }
}
