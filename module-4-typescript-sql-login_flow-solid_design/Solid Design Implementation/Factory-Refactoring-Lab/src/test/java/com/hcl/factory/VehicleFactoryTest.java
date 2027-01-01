package com.hcl.factory;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class VehicleFactoryTest {

    private final VehicleFactory factory = new VehicleFactory();

    @Test
    void createsCarBikeAndAutoThroughCommonVehicleContract() {
        assertEquals(120.00, factory.createVehicle("car").fare());
        assertEquals(60.00, factory.createVehicle("bike").fare());
        assertEquals(90.00, factory.createVehicle("auto").fare());
    }

    @Test
    void acceptsRideTypeWithoutChangingFactoryCreationLogic() {
        factory.register("scooter", ElectricScooter::new);

        Vehicle scooter = factory.createVehicle("SCOOTER");

        assertEquals("Electric Scooter", scooter.name());
        assertEquals(45.00, scooter.fare());
    }

    @Test
    void throwsClearExceptionForUnknownRideType() {
        IllegalArgumentException exception = assertThrows(
                IllegalArgumentException.class,
                () -> factory.createVehicle("helicopter"));

        assertTrue(exception.getMessage().contains("Unknown vehicle type: 'helicopter'"));
        assertTrue(exception.getMessage().contains("Supported types"));
    }

    @Test
    void rejectsNullAndBlankRideTypes() {
        assertThrows(IllegalArgumentException.class, () -> factory.createVehicle(null));
        assertThrows(IllegalArgumentException.class, () -> factory.createVehicle("  "));
    }

    @Test
    void rejectsDuplicateRegistration() {
        assertThrows(IllegalArgumentException.class, () -> factory.register("car", Car::new));
    }
}
