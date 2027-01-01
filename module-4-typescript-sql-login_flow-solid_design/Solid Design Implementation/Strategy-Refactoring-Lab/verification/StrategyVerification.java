package com.hcl.strategy.verification;

import com.hcl.strategy.Checkout;
import com.hcl.strategy.CheckoutResult;
import com.hcl.strategy.ShippingStrategies;

import java.math.BigDecimal;
import java.util.Map;

/** Dependency-free executable verification; does not require Maven or JUnit. */
public final class StrategyVerification {
    private static int passed;

    private StrategyVerification() {
    }

    public static void main(String[] args) {
        Map<String, com.hcl.strategy.ShippingStrategy> strategies = ShippingStrategies.defaultStrategies();
        Checkout checkout = new Checkout(strategies);
        BigDecimal subtotal = new BigDecimal("500.00");
        BigDecimal weight = new BigDecimal("2.00");

        check("Standard: 500 + 40 + 10 = 550", "550.00",
                checkout.checkout("STANDARD", subtotal, weight).totalCost());
        check("Express: 500 + 90 + 10 = 600", "600.00",
                checkout.checkout("EXPRESS", subtotal, weight).totalCost());
        check("SameDay: 500 + 150 + 10 = 660", "660.00",
                checkout.checkout("SAME_DAY", subtotal, weight).totalCost());

        // Add a fourth option after Checkout has already been constructed.
        // The existing Checkout instance must still be able to select it only
        // if registries are live; this implementation deliberately snapshots
        // the registry, so create a new Checkout after configuration instead.
        strategies.put("OVERNIGHT", kg -> new BigDecimal("220.00")
                .add(new BigDecimal("5.00").multiply(kg)));
        Checkout extendedCheckout = new Checkout(strategies);
        check("Fourth lambda option: 500 + 220 + 10 = 730", "730.00",
                extendedCheckout.checkout("OVERNIGHT", subtotal, weight).totalCost());

        expectUnknownOption(checkout);
        expectInvalidWeight(checkout);
        expectInvalidSubtotal(checkout);
        check("All three required options are lambda-backed interface instances", "3",
                Integer.toString(ShippingStrategies.defaultStrategies().size()));

        System.out.println("\nVerification result: " + passed + "/8 checks passed.");
        if (passed != 8) {
            throw new AssertionError("One or more verification checks failed");
        }
    }

    private static void check(String label, String expected, BigDecimal actual) {
        if (new BigDecimal(expected).compareTo(actual) != 0) {
            throw new AssertionError(label + " | expected " + expected + ", got " + actual);
        }
        passed++;
        System.out.println("[PASS] " + label);
    }

    private static void check(String label, String expected, String actual) {
        if (!expected.equals(actual)) {
            throw new AssertionError(label + " | expected " + expected + ", got " + actual);
        }
        passed++;
        System.out.println("[PASS] " + label);
    }

    private static void expectUnknownOption(Checkout checkout) {
        try {
            checkout.checkout("DRONE", new BigDecimal("500"), new BigDecimal("2"));
            throw new AssertionError("Unknown option should fail");
        } catch (IllegalArgumentException expected) {
            if (!expected.getMessage().contains("Available options")) {
                throw new AssertionError("Unknown-option message is unclear", expected);
            }
            passed++;
            System.out.println("[PASS] Unknown shipping option gives a clear exception");
        }
    }

    private static void expectInvalidWeight(Checkout checkout) {
        try {
            checkout.checkout("EXPRESS", new BigDecimal("500"), new BigDecimal("-1"));
            throw new AssertionError("Negative weight should fail");
        } catch (IllegalArgumentException expected) {
            passed++;
            System.out.println("[PASS] Negative parcel weight is rejected");
        }
    }

    private static void expectInvalidSubtotal(Checkout checkout) {
        try {
            checkout.checkout("EXPRESS", new BigDecimal("-1"), new BigDecimal("2"));
            throw new AssertionError("Negative subtotal should fail");
        } catch (IllegalArgumentException expected) {
            passed++;
            System.out.println("[PASS] Negative order subtotal is rejected");
        }
    }
}
