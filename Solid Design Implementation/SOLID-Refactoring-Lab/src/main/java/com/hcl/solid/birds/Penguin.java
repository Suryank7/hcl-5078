package com.hcl.solid.birds;

public final class Penguin implements Bird, Swimmable {
    @Override
    public String name() {
        return "Penguin";
    }

    @Override
    public void eat() {
        // Example behavior for the lab.
    }

    @Override
    public void swim() {
        // A penguin supports the Swimmable contract.
    }
}
