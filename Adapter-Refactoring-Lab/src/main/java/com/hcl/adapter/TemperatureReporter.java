package com.hcl.adapter;

import java.io.PrintStream;
import java.util.List;
import java.util.Objects;

/** Client code: works only with the target interface, not concrete sensors. */
public final class TemperatureReporter {
    private TemperatureReporter() {
    }

    public static void printReadings(List<TemperatureSensor> sensors, PrintStream output) {
        Objects.requireNonNull(sensors, "sensors must not be null");
        Objects.requireNonNull(output, "output must not be null");

        for (int index = 0; index < sensors.size(); index++) {
            TemperatureSensor sensor = Objects.requireNonNull(
                    sensors.get(index), "sensor at index " + index + " must not be null");
            output.printf("Sensor %d: %.2f C%n", index + 1, sensor.celsius());
        }
    }
}
