package com.hcl.training.facade.subsystem;

import org.springframework.stereotype.Component;

@Component
public class Projector {
    public void turnOn() {
        System.out.println("Projector: ON");
    }

    public void turnOff() {
        System.out.println("Projector: OFF");
    }
}
