package com.hcl.decorator.pizza;

import java.math.BigDecimal;

public final class CheeseDecorator extends PizzaDecorator {
    private static final BigDecimal EXTRA_COST = new BigDecimal("40.00");

    public CheeseDecorator(Pizza pizza) {
        super(pizza);
    }

    @Override
    public String description() {
        return pizza.description() + " + Cheese";
    }

    @Override
    public BigDecimal cost() {
        return pizza.cost().add(EXTRA_COST);
    }
}
