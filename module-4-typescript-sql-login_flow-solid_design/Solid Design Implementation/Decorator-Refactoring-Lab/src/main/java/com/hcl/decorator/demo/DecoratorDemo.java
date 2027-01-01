package com.hcl.decorator.demo;

import com.hcl.decorator.coffee.Coffee;
import com.hcl.decorator.coffee.DiscountDecorator;
import com.hcl.decorator.coffee.Espresso;
import com.hcl.decorator.coffee.Milk;
import com.hcl.decorator.coffee.SugarDecorator;
import com.hcl.decorator.coffee.WhippedCreamDecorator;
import com.hcl.decorator.pizza.CheeseDecorator;
import com.hcl.decorator.pizza.OlivesDecorator;
import com.hcl.decorator.pizza.Pizza;
import com.hcl.decorator.pizza.PlainPizza;

import java.util.Locale;

/** Demonstrates coffee add-ons, discount wrapping, and pizza toppings. */
public final class DecoratorDemo {
    private DecoratorDemo() { }

    public static void main(String[] args) {
        Coffee espressoWithAddOns = new WhippedCreamDecorator(
                new SugarDecorator(new Espresso()));
        printCoffee("Coffee with add-ons", espressoWithAddOns);

        Coffee reversedOrder = new SugarDecorator(
                new WhippedCreamDecorator(new Espresso()));
        printCoffee("Same add-ons, reversed order", reversedOrder);

        // Discount is outermost, so it reduces the base coffee AND both add-ons.
        Coffee discountedCoffee = new DiscountDecorator(espressoWithAddOns);
        printCoffee("Discounted complete coffee", discountedCoffee);

        // Prove the same discount decorator also works with another Coffee component.
        printCoffee("Discounted milk component", new DiscountDecorator(new Milk()));

        Pizza pizza = new OlivesDecorator(new CheeseDecorator(new PlainPizza()));
        System.out.printf(Locale.ROOT, "Pizza: %s | Cost: %s%n",
                pizza.description(), pizza.cost().toPlainString());
    }

    private static void printCoffee(String label, Coffee coffee) {
        System.out.printf(Locale.ROOT, "%s: %s | Cost: %s%n",
                label, coffee.description(), coffee.cost().toPlainString());
    }
}
