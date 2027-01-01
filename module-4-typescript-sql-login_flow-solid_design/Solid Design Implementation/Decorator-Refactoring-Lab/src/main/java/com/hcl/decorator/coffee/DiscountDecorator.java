package com.hcl.decorator.coffee;

import java.math.BigDecimal;
import java.math.RoundingMode;

/** Applies a 10% discount to the complete wrapped coffee, including add-ons. */
public final class DiscountDecorator extends CoffeeDecorator {
    private static final BigDecimal DISCOUNT_FACTOR = new BigDecimal("0.90");

    public DiscountDecorator(Coffee coffee) {
        super(coffee);
    }

    @Override
    public String description() {
        return coffee.description() + " + 10% discount";
    }

    @Override
    public BigDecimal cost() {
        return coffee.cost().multiply(DISCOUNT_FACTOR).setScale(2, RoundingMode.HALF_UP);
    }
}
