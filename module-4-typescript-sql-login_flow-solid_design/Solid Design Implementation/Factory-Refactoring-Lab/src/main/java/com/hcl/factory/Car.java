package com.hcl.factory;

public final class Car implements Vehicle {

    @Override
    public double fare() {
        return 120.00;
    }

    @Override
    public String name() {
        return "Car";
    }
}
