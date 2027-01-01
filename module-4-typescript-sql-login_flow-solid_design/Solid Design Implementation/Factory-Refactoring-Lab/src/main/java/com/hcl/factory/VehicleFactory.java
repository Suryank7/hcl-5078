package com.hcl.factory;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Supplier;

/**
 * Creates Vehicle objects from a registry of Suppliers.
 * Adding another vehicle requires registration, not a change to this factory's
 * creation logic.
 */
public final class VehicleFactory {

    private final Map<String, Supplier<? extends Vehicle>> creators = new LinkedHashMap<>();

    public VehicleFactory() {
        register("car", Car::new);
        register("bike", Bike::new);
        register("auto", Auto::new);
    }

    /** Registers a vehicle creator under a case-insensitive ride type. */
    public void register(String type, Supplier<? extends Vehicle> creator) {
        String key = normalize(type);
        Objects.requireNonNull(creator, "Vehicle creator must not be null.");

        if (creators.containsKey(key)) {
            throw new IllegalArgumentException("Vehicle type is already registered: '" + key + "'.");
        }
        creators.put(key, creator);
    }

    /** Creates the requested vehicle or throws a descriptive exception. */
    public Vehicle createVehicle(String type) {
        String key = normalize(type);
        Supplier<? extends Vehicle> creator = creators.get(key);

        if (creator == null) {
            throw new IllegalArgumentException(
                    "Unknown vehicle type: '" + type + "'. Supported types: " + supportedTypes() + ".");
        }

        return Objects.requireNonNull(
                creator.get(), "The registered creator for '" + key + "' returned null.");
    }

    /** Returns a read-only view of the currently registered ride types. */
    public Set<String> supportedTypes() {
        return Collections.unmodifiableSet(creators.keySet());
    }

    private static String normalize(String type) {
        if (type == null || type.isBlank()) {
            throw new IllegalArgumentException("Vehicle type must not be null or blank.");
        }
        return type.trim().toLowerCase(Locale.ROOT);
    }
}
