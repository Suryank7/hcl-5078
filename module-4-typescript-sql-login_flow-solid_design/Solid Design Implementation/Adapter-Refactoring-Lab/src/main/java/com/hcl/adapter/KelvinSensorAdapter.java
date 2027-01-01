package com.hcl.adapter;

import java.util.Objects;

/** Adapts KelvinSensor readings to the application's Celsius interface. */
public final class KelvinSensorAdapter implements TemperatureSensor {
    private static final double KELVIN_OFFSET = 273.15;

    private final KelvinSensor kelvinSensor;

    public KelvinSensorAdapter(KelvinSensor kelvinSensor) {
        this.kelvinSensor = Objects.requireNonNull(kelvinSensor, "kelvinSensor must not be null");
    }

    @Override
    public double celsius() {
        return kelvinSensor.readKelvin() - KELVIN_OFFSET;
    }
}
