package com.hcl.decorator.coffee;

import java.util.Objects;

/** Base wrapper: delegates the Coffee contract to the wrapped component. */
public abstract class CoffeeDecorator implements Coffee {
    protected final Coffee coffee;

    protected CoffeeDecorator(Coffee coffee) {
        this.coffee = Objects.requireNonNull(coffee, "coffee must not be null");
    }
}
