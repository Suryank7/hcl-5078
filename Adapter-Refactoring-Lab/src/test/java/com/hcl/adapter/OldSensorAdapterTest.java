package com.hcl.adapter;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

class OldSensorAdapterTest {
    @Test
    void convertsFreezingPointAndTypicalFahrenheitReadings() {
        assertEquals(0.0, new OldSensorAdapter(new OldSensor(32.0)).celsius(), 0.000001);
        assertEquals(20.0, new OldSensorAdapter(new OldSensor(68.0)).celsius(), 0.000001);
        assertEquals(100.0, new OldSensorAdapter(new OldSensor(212.0)).celsius(), 0.000001);
    }

    @Test
    void adapterCanBeUsedAsTemperatureSensor() {
        TemperatureSensor sensor = new OldSensorAdapter(new OldSensor(32.0));
        assertNotNull(sensor);
        assertEquals(0.0, sensor.celsius(), 0.000001);
    }
}
