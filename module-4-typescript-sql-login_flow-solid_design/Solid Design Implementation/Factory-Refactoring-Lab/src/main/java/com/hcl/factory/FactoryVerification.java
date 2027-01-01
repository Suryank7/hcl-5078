package com.hcl.factory;

/** Dependency-free verification runner used by verify.bat. */
public final class FactoryVerification {

    private FactoryVerification() {
    }

    public static void main(String[] args) {
        VehicleFactory factory = new VehicleFactory();

        checkFare(factory, "car", 120.00, "Car");
        checkFare(factory, "bike", 60.00, "Bike");
        checkFare(factory, "auto", 90.00, "Auto");

        factory.register("scooter", ElectricScooter::new);
        checkFare(factory, "SCOOTER", 45.00, "Electric Scooter");

        boolean unknownTypeRejected = false;
        try {
            factory.createVehicle("helicopter");
        } catch (IllegalArgumentException exception) {
            unknownTypeRejected = exception.getMessage().contains("Unknown vehicle type: 'helicopter'")
                    && exception.getMessage().contains("car")
                    && exception.getMessage().contains("bike")
                    && exception.getMessage().contains("auto");
        }
        require(unknownTypeRejected, "Unknown vehicle type must produce a clear exception.");

        boolean blankTypeRejected = false;
        try {
            factory.createVehicle("  ");
        } catch (IllegalArgumentException exception) {
            blankTypeRejected = exception.getMessage().contains("must not be null or blank");
        }
        require(blankTypeRejected, "Blank vehicle type must be rejected.");

        boolean duplicateRejected = false;
        try {
            factory.register("car", Car::new);
        } catch (IllegalArgumentException exception) {
            duplicateRejected = exception.getMessage().contains("already registered");
        }
        require(duplicateRejected, "Duplicate registrations must be rejected.");

        System.out.println("PASS: all Factory verification checks completed.");
    }

    private static void checkFare(VehicleFactory factory, String type, double expectedFare, String expectedName) {
        Vehicle vehicle = factory.createVehicle(type);
        require(expectedName.equals(vehicle.name()), "Unexpected name for type: " + type);
        require(Double.compare(expectedFare, vehicle.fare()) == 0, "Unexpected fare for type: " + type);
        System.out.printf("PASS: %-16s fare = ₹%.2f%n", vehicle.name(), vehicle.fare());
    }

    private static void require(boolean condition, String message) {
        if (!condition) {
            throw new AssertionError(message);
        }
    }
}
