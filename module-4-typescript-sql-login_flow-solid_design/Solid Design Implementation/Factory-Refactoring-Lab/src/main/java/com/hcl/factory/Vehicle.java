package com.hcl.factory;

/** Common contract for every ride type supported by the booking application. */
public interface Vehicle {

    /** Returns the illustrative fare for this ride type. */
    double fare();

    /** Returns a readable vehicle name for display. */
    String name();
}
