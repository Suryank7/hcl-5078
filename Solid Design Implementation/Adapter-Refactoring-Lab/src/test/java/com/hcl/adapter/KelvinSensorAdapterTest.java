package com.hcl.adapter;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class KelvinSensorAdapterTest {
    @Test
    void convertsKelvinReadingsToCelsius() {
        assertEquals(0.0, new KelvinSensorAdapter(new KelvinSensor(273.15)).celsius(), 0.000001);
        assertEquals(20.0, new KelvinSensorAdapter(new KelvinSensor(293.15)).celsius(), 0.000001);
        assertEquals(100.0, new KelvinSensorAdapter(new KelvinSensor(373.15)).celsius(), 0.000001);
    }
}
