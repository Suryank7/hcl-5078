package com.hcl.adapter;

import java.io.ByteArrayOutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.List;

/** Dependency-free checks used by verify.bat and verify.sh. */
public final class VerificationRunner {
    private static int passed;

    private VerificationRunner() {
    }

    public static void main(String[] args) {
        check("32°F converts to 0°C", close(new OldSensorAdapter(new OldSensor(32)).celsius(), 0.0));
        check("68°F converts to 20°C", close(new OldSensorAdapter(new OldSensor(68)).celsius(), 20.0));
        check("212°F converts to 100°C", close(new OldSensorAdapter(new OldSensor(212)).celsius(), 100.0));
        check("273.15 K converts to 0°C", close(new KelvinSensorAdapter(new KelvinSensor(273.15)).celsius(), 0.0));
        check("293.15 K converts to 20°C", close(new KelvinSensorAdapter(new KelvinSensor(293.15)).celsius(), 20.0));
        check("373.15 K converts to 100°C", close(new KelvinSensorAdapter(new KelvinSensor(373.15)).celsius(), 100.0));

        List<TemperatureSensor> sensors = List.of(
                new OldSensorAdapter(new OldSensor(32)),
                new KelvinSensorAdapter(new KelvinSensor(293.15))
        );
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (PrintStream output = new PrintStream(bytes, true, StandardCharsets.UTF_8)) {
            TemperatureReporter.printReadings(sensors, output);
        }
        String report = bytes.toString(StandardCharsets.UTF_8);
        check("common reporter prints Fahrenheit-adapted sensor", report.contains("Sensor 1: 0.00 C"));
        check("common reporter prints Kelvin-adapted sensor", report.contains("Sensor 2: 20.00 C"));
        check("both adapters implement the target interface",
                sensors.get(0) instanceof TemperatureSensor && sensors.get(1) instanceof TemperatureSensor);
        check("legacy OldSensor remains a separate, unmodified API",
                !java.util.Arrays.asList(OldSensor.class.getInterfaces()).contains(TemperatureSensor.class));

        System.out.println("\nVerification result: " + passed + "/10 checks passed.");
    }

    private static boolean close(double actual, double expected) {
        return Math.abs(actual - expected) < 0.000001;
    }

    private static void check(String description, boolean condition) {
        if (!condition) {
            throw new AssertionError("FAIL: " + description);
        }
        passed++;
        System.out.println("PASS: " + description);
    }
}
