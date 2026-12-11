package com.hcl.solid;

import com.hcl.solid.birds.Bird;
import com.hcl.solid.birds.Flyable;
import com.hcl.solid.birds.Penguin;
import com.hcl.solid.birds.Sparrow;
import com.hcl.solid.birds.Swimmable;
import com.hcl.solid.machines.BasicPrinter;
import com.hcl.solid.machines.OfficeMultifunctionMachine;
import com.hcl.solid.machines.Printable;
import com.hcl.solid.machines.Scannable;
import com.hcl.solid.notification.Notifier;
import com.hcl.solid.shipping.*;
import com.hcl.solid.user.*;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

/** Dependency-free smoke tests so verify.sh/verify.bat can run without Maven or JUnit downloads. */
public final class SolidLabVerification {
    private SolidLabVerification() {
    }

    public static void main(String[] args) {
        verifyUserRegistrationUsesFakeNotifier();
        verifyShippingPoliciesAreExtensible();
        verifyBirdAndMachineContracts();
        System.out.println("PASS: all SOLID lab verification checks completed.");
    }

    private static void verifyUserRegistrationUsesFakeNotifier() {
        List<User> saved = new ArrayList<>();
        List<User> notified = new ArrayList<>();
        Notifier fakeNotifier = notified::add;
        UserService service = new UserService(new UserValidator(), saved::add, fakeNotifier);
        User user = new User("Asha", "asha@example.com");
        service.register(user);
        check(saved.equals(List.of(user)), "User must be saved after validation.");
        check(notified.equals(List.of(user)), "Injected fake notifier must receive the user.");

        boolean rejected = false;
        try {
            service.register(new User("", "bad-email"));
        } catch (IllegalArgumentException expected) {
            rejected = true;
        }
        check(rejected, "Invalid user must be rejected.");
        check(saved.size() == 1 && notified.size() == 1,
                "Invalid user must not be saved or notified.");
    }

    private static void verifyShippingPoliciesAreExtensible() {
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
                List.of(new StandardShippingPolicy(), new ExpressShippingPolicy(), overnight));
        check(new BigDecimal("70.00").equals(calculator.calculate(
                new Shipment(ShippingTypes.STANDARD, new BigDecimal("2")))),
                "Standard shipping cost must be 70.00 for 2 kg.");
        check(new BigDecimal("140.00").equals(calculator.calculate(
                new Shipment(ShippingTypes.EXPRESS, new BigDecimal("2")))),
                "Express shipping cost must be 140.00 for 2 kg.");
        check(new BigDecimal("250.00").equals(calculator.calculate(
                new Shipment("OVERNIGHT", BigDecimal.ONE))),
                "A new shipping policy must work without editing the calculator.");
    }

    private static void verifyBirdAndMachineContracts() {
        Bird sparrow = new Sparrow();
        Bird penguin = new Penguin();
        check(sparrow instanceof Flyable, "Sparrow must support flying.");
        check(penguin instanceof Swimmable, "Penguin must support swimming.");
        check(!(penguin instanceof Flyable), "Penguin must not be forced to implement flying.");

        Printable basicPrinter = new BasicPrinter();
        OfficeMultifunctionMachine officeMachine = new OfficeMultifunctionMachine();
        check(basicPrinter instanceof Printable, "Basic printer must be printable.");
        check(!(basicPrinter instanceof Scannable), "Basic printer must not claim scanning support.");
        check(officeMachine instanceof Printable && officeMachine instanceof Scannable,
                "Multifunction machine must support print and scan.");
    }

    private static void check(boolean condition, String message) {
        if (!condition) {
            throw new AssertionError(message);
        }
    }
}
