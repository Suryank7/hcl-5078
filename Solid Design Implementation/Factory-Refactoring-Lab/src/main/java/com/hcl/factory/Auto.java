package com.hcl.factory;

public final class Auto implements Vehicle {

    @Override
    public double fare() {
        return 90.00;
    }

    @Override
    public String name() {
        return "Auto";
    }
}
