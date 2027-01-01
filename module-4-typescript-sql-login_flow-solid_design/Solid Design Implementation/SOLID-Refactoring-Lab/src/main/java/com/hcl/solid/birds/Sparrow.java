package com.hcl.solid.birds;

public final class Sparrow implements Bird, Flyable {
    @Override
    public String name() {
        return "Sparrow";
    }

    @Override
    public void eat() {
        // Example behavior for the lab.
    }

    @Override
    public void fly() {
        // A sparrow supports the Flyable contract.
    }
}
