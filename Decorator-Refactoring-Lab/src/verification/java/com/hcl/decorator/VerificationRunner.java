package com.hcl.decorator;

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

import java.math.BigDecimal;

/** Dependency-free checks used by verify.bat and verify.sh. */
public final class VerificationRunner {
    private static int checks;

    private VerificationRunner() { }

    public static void main(String[] args) {
        Coffee plainEspresso = new Espresso();
        check("Espresso description", "Espresso", plainEspresso.description());
        check("Espresso base price", "100.00", plainEspresso.cost().toPlainString());

        Coffee sugarOnly = new SugarDecorator(new Espresso());
        check("Sugar description", "Espresso + Sugar", sugarOnly.description());
        check("Sugar adds 5", "105.00", sugarOnly.cost().toPlainString());

        Coffee whippedOnly = new WhippedCreamDecorator(new Espresso());
        check("WhippedCream adds 30", "130.00", whippedOnly.cost().toPlainString());

        Coffee requestedCoffee = new WhippedCreamDecorator(
                new SugarDecorator(new Espresso()));
        check("Requested coffee name", "Espresso + Sugar + WhippedCream",
                requestedCoffee.description());
        check("Requested coffee total", "135.00", requestedCoffee.cost().toPlainString());

        Coffee reversedCoffee = new SugarDecorator(
                new WhippedCreamDecorator(new Espresso()));
        check("Reversed wrapping changes name", "Espresso + WhippedCream + Sugar",
                reversedCoffee.description());
        check("Reversed wrapping preserves total", "135.00", reversedCoffee.cost().toPlainString());

        Coffee discountedFullCoffee = new DiscountDecorator(requestedCoffee);
        check("Discount applies to base and add-ons", "121.50",
                discountedFullCoffee.cost().toPlainString());

        Coffee discountedMilk = new DiscountDecorator(new Milk());
        check("Discount works with Milk component", "18.00", discountedMilk.cost().toPlainString());

        Pizza pizza = new OlivesDecorator(new CheeseDecorator(new PlainPizza()));
        check("Pizza name", "Plain Pizza + Cheese + Olives", pizza.description());
        check("Pizza cost", "215.00", pizza.cost().toPlainString());

        check("Concrete Espresso class remains unchanged", true,
                Espresso.class.getDeclaredMethods().length == 2);
        check("Concrete Milk class remains unchanged", true,
                Milk.class.getDeclaredMethods().length == 2);

        System.out.println("PASS: " + checks + "/" + checks + " checks passed.");
    }

    private static void check(String label, String expected, String actual) {
        checks++;
        if (!expected.equals(actual)) {
            throw new AssertionError(label + " failed. Expected " + expected + " but got " + actual);
        }
        System.out.println("[PASS] " + label);
    }

    private static void check(String label, boolean expected, boolean actual) {
        checks++;
        if (expected != actual) {
            throw new AssertionError(label + " failed. Expected " + expected + " but got " + actual);
        }
        System.out.println("[PASS] " + label);
    }
}
