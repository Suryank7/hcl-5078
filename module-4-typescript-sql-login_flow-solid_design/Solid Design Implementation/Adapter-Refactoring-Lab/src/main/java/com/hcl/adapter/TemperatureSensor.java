package com.hcl.adapter;

/** Target interface consumed by the application. */
public interface TemperatureSensor {
    /** Returns the current reading in degrees Celsius. */
    double celsius();
}
