package com.hcl.factory;

import java.util.List;

/** Application entry point: it requests vehicles from the factory, never constructs concrete rides. */
public final class RideBookingDemo {

    private RideBookingDemo() {
    }

    public static void main(String[] args) {
        VehicleFactory factory = new VehicleFactory();

        // One-line registration demonstrates the Supplier-map extension point.
        factory.register("scooter", ElectricScooter::new);

        System.out.println("Ride fare quotation");
        System.out.println("-------------------");

        for (String rideType : List.of("car", "bike", "auto", "scooter")) {
            Vehicle vehicle = factory.createVehicle(rideType);
            System.out.printf("%-16s ₹%.2f%n", vehicle.name(), vehicle.fare());
        }

        // Demonstrates the clear unknown-type error.
        try {
            factory.createVehicle("helicopter");
        } catch (IllegalArgumentException exception) {
            System.out.println("\nHandled invalid request: " + exception.getMessage());
        }
    }
}
