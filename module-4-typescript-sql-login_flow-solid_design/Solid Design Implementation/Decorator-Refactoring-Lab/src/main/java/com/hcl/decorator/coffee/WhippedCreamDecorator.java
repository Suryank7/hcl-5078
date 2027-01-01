package com.hcl.decorator.coffee;

import java.math.BigDecimal;

/** Adds whipped cream and its price without modifying the wrapped coffee. */
public final class WhippedCreamDecorator extends CoffeeDecorator {
    private static final BigDecimal EXTRA_COST = new BigDecimal("30.00");

    public WhippedCreamDecorator(Coffee coffee) {
        super(coffee);
    }

    @Override
    public String description() {
        return coffee.description() + " + WhippedCream";
    }

    @Override
    public BigDecimal cost() {
        return coffee.cost().add(EXTRA_COST);
    }
}
