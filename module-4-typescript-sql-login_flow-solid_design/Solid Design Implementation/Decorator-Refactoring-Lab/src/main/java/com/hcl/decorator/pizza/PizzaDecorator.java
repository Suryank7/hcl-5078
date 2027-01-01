package com.hcl.decorator.pizza;

import java.util.Objects;

/** Base wrapper for pizza toppings. */
public abstract class PizzaDecorator implements Pizza {
    protected final Pizza pizza;

    protected PizzaDecorator(Pizza pizza) {
        this.pizza = Objects.requireNonNull(pizza, "pizza must not be null");
    }
}
