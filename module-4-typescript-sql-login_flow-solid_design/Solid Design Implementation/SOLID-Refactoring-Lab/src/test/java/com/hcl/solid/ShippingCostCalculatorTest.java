package com.hcl.solid;

import com.hcl.solid.shipping.*;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class ShippingCostCalculatorTest {
    @Test
    void calculatesStandardAndExpressCosts() {
        ShippingCostCalculator calculator = new ShippingCostCalculator(
                List.of(new StandardShippingPolicy(), new ExpressShippingPolicy()));

        assertEquals(new BigDecimal("70.00"),
                calculator.calculate(new Shipment(ShippingTypes.STANDARD, new BigDecimal("2"))));
        assertEquals(new BigDecimal("140.00"),
                calculator.calculate(new Shipment(ShippingTypes.EXPRESS, new BigDecimal("2"))));
    }

    @Test
    void supportsANewPolicyWithoutChangingCalculator() {
        ShippingCostPolicy overnight = new ShippingCostPolicy() {
            @Override
            public String shippingType() {
                return "OVERNIGHT";
            }

            @Override
            public BigDecimal calculateCost(Shipment shipment) {
                return new BigDecimal("250.00");
            }
        };
        ShippingCostCalculator calculator = new ShippingCostCalculator(
                List.of(new StandardShippingPolicy(), overnight));

        assertEquals(new BigDecimal("250.00"), calculator.calculate(
                new Shipment("OVERNIGHT", new BigDecimal("1"))));
    }

    @Test
    void rejectsUnknownShippingType() {
        ShippingCostCalculator calculator = new ShippingCostCalculator(
                List.of(new StandardShippingPolicy()));

        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(
                new Shipment("UNKNOWN", BigDecimal.ONE)));
    }
}
