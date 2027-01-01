package com.hcl.solid;

import com.hcl.solid.notification.ConsoleEmailSender;
import com.hcl.solid.notification.EmailNotifier;
import com.hcl.solid.shipping.ExpressShippingPolicy;
import com.hcl.solid.shipping.Shipment;
import com.hcl.solid.shipping.ShippingCostCalculator;
import com.hcl.solid.shipping.StandardShippingPolicy;
import com.hcl.solid.shipping.ShippingTypes;
import com.hcl.solid.user.InMemoryUserRepository;
import com.hcl.solid.user.User;
import com.hcl.solid.user.UserService;
import com.hcl.solid.user.UserValidator;

import java.math.BigDecimal;
import java.util.List;

/** Runnable wiring example for the refactored components. */
public final class SolidRefactoringLabDemo {
    private SolidRefactoringLabDemo() {
    }

    public static void main(String[] args) {
        UserService userService = new UserService(
                new UserValidator(),
                new InMemoryUserRepository(),
                new EmailNotifier(new ConsoleEmailSender()));
        userService.register(new User("Demo User", "demo@example.com"));

        ShippingCostCalculator shippingCalculator = new ShippingCostCalculator(List.of(
                new StandardShippingPolicy(),
                new ExpressShippingPolicy()));
        BigDecimal cost = shippingCalculator.calculate(
                new Shipment(ShippingTypes.EXPRESS, new BigDecimal("2")));
        System.out.println("Express shipping for 2 kg: " + cost);
    }
}
