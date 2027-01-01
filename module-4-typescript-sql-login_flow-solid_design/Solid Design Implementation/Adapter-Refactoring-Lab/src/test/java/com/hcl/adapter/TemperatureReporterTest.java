package com.hcl.adapter;

import org.junit.jupiter.api.Test;

import java.io.ByteArrayOutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertTrue;

class TemperatureReporterTest {
    @Test
    void printsDifferentAdaptedSensorsThroughOneCommonInterface() {
        List<TemperatureSensor> sensors = List.of(
                new OldSensorAdapter(new OldSensor(32.0)),
                new KelvinSensorAdapter(new KelvinSensor(293.15))
        );
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (PrintStream output = new PrintStream(bytes, true, StandardCharsets.UTF_8)) {
            TemperatureReporter.printReadings(sensors, output);
        }
        String report = bytes.toString(StandardCharsets.UTF_8);
        assertTrue(report.contains("Sensor 1: 0.00 C"));
        assertTrue(report.contains("Sensor 2: 20.00 C"));
    }
}
