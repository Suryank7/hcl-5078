package com.hcl.training.facade.subsystem;

import org.springframework.stereotype.Component;

@Component
public class SoundSystem {
    public void turnOn() {
        System.out.println("Sound system: ON");
    }

    public void turnOff() {
        System.out.println("Sound system: OFF");
    }
}
