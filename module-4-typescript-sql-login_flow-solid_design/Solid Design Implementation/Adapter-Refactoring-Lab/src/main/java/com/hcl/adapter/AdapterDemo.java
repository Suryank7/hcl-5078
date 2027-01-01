package com.hcl.adapter;

import java.util.List;

/** Runs Fahrenheit and Kelvin sensors through the same application interface. */
public final class AdapterDemo {
    private AdapterDemo() {
    }

    public static void main(String[] args) {
        List<TemperatureSensor> sensors = List.of(
                new OldSensorAdapter(new OldSensor(32.0)),
                new OldSensorAdapter(new OldSensor(68.0)),
                new OldSensorAdapter(new OldSensor(212.0)),
                new KelvinSensorAdapter(new KelvinSensor(273.15)),
                new KelvinSensorAdapter(new KelvinSensor(293.15))
        );

        TemperatureReporter.printReadings(sensors, System.out);
    }
}
