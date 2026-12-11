package com.hcl.decorator;

import com.hcl.decorator.coffee.Coffee;
import com.hcl.decorator.coffee.DiscountDecorator;
import com.hcl.decorator.coffee.Espresso;
import com.hcl.decorator.coffee.Milk;
import com.hcl.decorator.coffee.SugarDecorator;
import com.hcl.decorator.coffee.WhippedCreamDecorator;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;

class CoffeeDecoratorTest {
    @Test
    void espressoWithSugarAndWhippedCreamHasExpectedNameAndCost() {
        Coffee coffee = new WhippedCreamDecorator(new SugarDecorator(new Espresso()));
        assertEquals("Espresso + Sugar + WhippedCream", coffee.description());
        assertEquals(new BigDecimal("135.00"), coffee.cost());
    }

    @Test
    void addOnOrderChangesDescriptionButNotTotal() {
        Coffee first = new WhippedCreamDecorator(new SugarDecorator(new Espresso()));
        Coffee second = new SugarDecorator(new WhippedCreamDecorator(new Espresso()));
        assertEquals("Espresso + Sugar + WhippedCream", first.description());
        assertEquals("Espresso + WhippedCream + Sugar", second.description());
        assertEquals(first.cost(), second.cost());
    }

    @Test
    void outerDiscountAppliesToBaseAndAddOns() {
        Coffee decorated = new WhippedCreamDecorator(new SugarDecorator(new Espresso()));
        assertEquals(new BigDecimal("121.50"), new DiscountDecorator(decorated).cost());
    }

    @Test
    void discountWorksWithAnotherCoffeeComponent() {
        assertEquals(new BigDecimal("18.00"), new DiscountDecorator(new Milk()).cost());
    }
}
