package com.hcl.decorator.coffee;

import java.math.BigDecimal;

/** Adds sugar and its price without modifying the wrapped coffee. */
public final class SugarDecorator extends CoffeeDecorator {
    private static final BigDecimal EXTRA_COST = new BigDecimal("5.00");

    public SugarDecorator(Coffee coffee) {
        super(coffee);
    }

    @Override
    public String description() {
        return coffee.description() + " + Sugar";
    }

    @Override
    public BigDecimal cost() {
        return coffee.cost().add(EXTRA_COST);
    }
}
