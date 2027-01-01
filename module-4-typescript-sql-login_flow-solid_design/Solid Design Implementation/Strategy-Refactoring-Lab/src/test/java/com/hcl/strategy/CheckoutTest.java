package com.hcl.strategy;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class CheckoutTest {
    private static final BigDecimal SUBTOTAL = new BigDecimal("500.00");
    private static final BigDecimal WEIGHT = new BigDecimal("2.00");

    @Test
    void standardShippingIsFortyPlusFivePerKg() {
        CheckoutResult result = new Checkout(ShippingStrategies.defaultStrategies())
                .checkout("STANDARD", SUBTOTAL, WEIGHT);
        assertMoney("50.00", result.shippingCost());
        assertMoney("550.00", result.totalCost());
    }

    @Test
    void expressShippingMatchesAssignmentSuccessCheck() {
        CheckoutResult result = new Checkout(ShippingStrategies.defaultStrategies())
                .checkout("EXPRESS", SUBTOTAL, WEIGHT);
        assertMoney("100.00", result.shippingCost());
        assertMoney("600.00", result.totalCost());
    }

    @Test
    void sameDayShippingIsOneHundredFiftyPlusFivePerKg() {
        CheckoutResult result = new Checkout(ShippingStrategies.defaultStrategies())
                .checkout("SAME_DAY", SUBTOTAL, WEIGHT);
        assertMoney("160.00", result.shippingCost());
        assertMoney("660.00", result.totalCost());
    }

    @Test
    void fourthOptionCanBeRegisteredWithOneLambda() {
        Map<String, ShippingStrategy> strategies = ShippingStrategies.defaultStrategies();
        strategies.put("OVERNIGHT", weight -> new BigDecimal("220.00")
                .add(new BigDecimal("5.00").multiply(weight)));

        CheckoutResult result = new Checkout(strategies).checkout("OVERNIGHT", SUBTOTAL, WEIGHT);
        assertMoney("230.00", result.shippingCost());
        assertMoney("730.00", result.totalCost());
    }

    @Test
    void optionSelectionIsCaseInsensitiveAndIgnoresOuterSpaces() {
        CheckoutResult result = new Checkout(ShippingStrategies.defaultStrategies())
                .checkout(" express ", SUBTOTAL, WEIGHT);
        assertEquals("EXPRESS", result.deliveryOption());
        assertMoney("600.00", result.totalCost());
    }

    @Test
    void unknownOptionProducesClearException() {
        IllegalArgumentException exception = assertThrows(IllegalArgumentException.class,
                () -> new Checkout(ShippingStrategies.defaultStrategies())
                        .checkout("DRONE", SUBTOTAL, WEIGHT));
        assertTrue(exception.getMessage().contains("Available options"));
    }

    @Test
    void negativeWeightIsRejected() {
        assertThrows(IllegalArgumentException.class,
                () -> new Checkout(ShippingStrategies.defaultStrategies())
                        .checkout("EXPRESS", SUBTOTAL, new BigDecimal("-1")));
    }

    @Test
    void negativeSubtotalIsRejected() {
        assertThrows(IllegalArgumentException.class,
                () -> new Checkout(ShippingStrategies.defaultStrategies())
                        .checkout("EXPRESS", new BigDecimal("-1"), WEIGHT));
    }

    @Test
    void emptyRegistryIsRejected() {
        assertThrows(IllegalArgumentException.class, () -> new Checkout(Map.of()));
    }

    private static void assertMoney(String expected, BigDecimal actual) {
        assertEquals(0, new BigDecimal(expected).compareTo(actual));
    }
}
