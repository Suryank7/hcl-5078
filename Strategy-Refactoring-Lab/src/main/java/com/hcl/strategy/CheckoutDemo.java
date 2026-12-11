package com.hcl.strategy;

import java.math.BigDecimal;
import java.util.Map;

/** Demonstrates all required options and the stretch registration. */
public final class CheckoutDemo {
    private static final BigDecimal SUBTOTAL = new BigDecimal("500.00");
    private static final BigDecimal WEIGHT_KG = new BigDecimal("2.00");

    private CheckoutDemo() {
    }

    public static void main(String[] args) {
        Map<String, ShippingStrategy> strategies = ShippingStrategies.defaultStrategies();

        // Stretch: add a fourth option with one lambda. Checkout is not edited.
        strategies.put("OVERNIGHT", weight -> new BigDecimal("220.00")
                .add(new BigDecimal("5.00").multiply(weight)));

        Checkout checkout = new Checkout(strategies);
        System.out.println("Order subtotal: INR " + SUBTOTAL + " | Parcel weight: " + WEIGHT_KG + " kg");
        System.out.println("------------------------------------------------------------");
        print(checkout.checkout("STANDARD", SUBTOTAL, WEIGHT_KG));
        print(checkout.checkout("EXPRESS", SUBTOTAL, WEIGHT_KG));
        print(checkout.checkout("SAME_DAY", SUBTOTAL, WEIGHT_KG));
        print(checkout.checkout("OVERNIGHT", SUBTOTAL, WEIGHT_KG));
        System.out.println("\nOVERNIGHT was added by registering a lambda; Checkout was not modified.");
    }

    private static void print(CheckoutResult result) {
        System.out.printf("%-10s | shipping INR %6.2f | total INR %7.2f%n",
                result.deliveryOption(), result.shippingCost(), result.totalCost());
    }
}
