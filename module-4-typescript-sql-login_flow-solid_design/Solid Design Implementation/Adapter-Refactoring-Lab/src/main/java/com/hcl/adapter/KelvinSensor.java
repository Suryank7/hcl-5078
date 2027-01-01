package com.hcl.adapter;

/** Second legacy sensor. Its original API returns a value in Kelvin. */
public final class KelvinSensor {
    private final double kelvin;

    public KelvinSensor(double kelvin) {
        this.kelvin = kelvin;
    }

    public double readKelvin() {
        return kelvin;
    }
}
