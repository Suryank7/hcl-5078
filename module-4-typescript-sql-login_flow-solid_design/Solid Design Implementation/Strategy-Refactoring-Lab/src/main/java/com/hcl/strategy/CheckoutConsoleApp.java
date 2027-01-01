package com.hcl.strategy;

import java.math.BigDecimal;
import java.util.Map;
import java.util.Scanner;

/** Small interactive example showing that the customer's choice selects the strategy. */
public final class CheckoutConsoleApp {
    private CheckoutConsoleApp() {
    }

    public static void main(String[] args) {
        Map<String, ShippingStrategy> strategies = ShippingStrategies.defaultStrategies();
        Checkout checkout = new Checkout(strategies);

        try (Scanner scanner = new Scanner(System.in)) {
            System.out.println("Available delivery options: STANDARD, EXPRESS, SAME_DAY");
            System.out.print("Choose delivery option: ");
            String choice = scanner.nextLine();
            System.out.print("Enter order subtotal: ");
            BigDecimal subtotal = new BigDecimal(scanner.nextLine().trim());
            System.out.print("Enter parcel weight in kg: ");
            BigDecimal weight = new BigDecimal(scanner.nextLine().trim());

            CheckoutResult result = checkout.checkout(choice, subtotal, weight);
            System.out.printf("Selected: %s%nShipping: INR %.2f%nGrand total: INR %.2f%n",
                    result.deliveryOption(), result.shippingCost(), result.totalCost());
        } catch (NumberFormatException exception) {
            System.err.println("Subtotal and weight must be valid numbers.");
        } catch (IllegalArgumentException exception) {
            System.err.println(exception.getMessage());
        }
    }
}
