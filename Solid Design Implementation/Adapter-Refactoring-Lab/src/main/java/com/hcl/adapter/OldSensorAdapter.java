package com.hcl.adapter;

import java.util.Objects;

/** Adapts the legacy OldSensor Fahrenheit API to TemperatureSensor. */
public final class OldSensorAdapter implements TemperatureSensor {
    private final OldSensor oldSensor;

    public OldSensorAdapter(OldSensor oldSensor) {
        this.oldSensor = Objects.requireNonNull(oldSensor, "oldSensor must not be null");
    }

    @Override
    public double celsius() {
        double fahrenheit = oldSensor.readFahrenheit();
        return (fahrenheit - 32.0) * 5.0 / 9.0;
    }
}
