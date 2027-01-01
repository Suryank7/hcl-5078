package com.hcl.factory;

/** Example of adding a new ride without changing VehicleFactory. */
public final class ElectricScooter implements Vehicle {

    @Override
    public double fare() {
        return 45.00;
    }

    @Override
    public String name() {
        return "Electric Scooter";
    }
}
