package com.hcl.factory;

public final class Bike implements Vehicle {

    @Override
    public double fare() {
        return 60.00;
    }

    @Override
    public String name() {
        return "Bike";
    }
}
