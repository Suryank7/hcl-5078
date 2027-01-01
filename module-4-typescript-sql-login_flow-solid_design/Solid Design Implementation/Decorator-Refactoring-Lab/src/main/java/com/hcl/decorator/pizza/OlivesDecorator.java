package com.hcl.decorator.pizza;

import java.math.BigDecimal;

public final class OlivesDecorator extends PizzaDecorator {
    private static final BigDecimal EXTRA_COST = new BigDecimal("25.00");

    public OlivesDecorator(Pizza pizza) {
        super(pizza);
    }

    @Override
    public String description() {
        return pizza.description() + " + Olives";
    }

    @Override
    public BigDecimal cost() {
        return pizza.cost().add(EXTRA_COST);
    }
}
