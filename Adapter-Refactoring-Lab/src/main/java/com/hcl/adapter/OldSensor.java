package com.hcl.adapter;

/**
 * Existing/legacy Fahrenheit sensor. This class intentionally exposes its
 * original API and is not changed to implement TemperatureSensor.
 */
public final class OldSensor {
    private final double fahrenheit;

    public OldSensor(double fahrenheit) {
        this.fahrenheit = fahrenheit;
    }

    public double readFahrenheit() {
        return fahrenheit;
    }
}
