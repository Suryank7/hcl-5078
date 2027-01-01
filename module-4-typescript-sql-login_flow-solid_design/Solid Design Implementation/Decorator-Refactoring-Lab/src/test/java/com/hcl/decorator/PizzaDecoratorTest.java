package com.hcl.decorator;

import com.hcl.decorator.pizza.CheeseDecorator;
import com.hcl.decorator.pizza.OlivesDecorator;
import com.hcl.decorator.pizza.Pizza;
import com.hcl.decorator.pizza.PlainPizza;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;

class PizzaDecoratorTest {
    @Test
    void plainPizzaCanBeWrappedWithCheeseAndOlives() {
        Pizza pizza = new OlivesDecorator(new CheeseDecorator(new PlainPizza()));
        assertEquals("Plain Pizza + Cheese + Olives", pizza.description());
        assertEquals(new BigDecimal("215.00"), pizza.cost());
    }
}
