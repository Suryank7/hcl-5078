package com.hcl.solid;

import com.hcl.solid.birds.*;
import com.hcl.solid.machines.*;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class BirdAndMachineTest {
    @Test
    void onlyBirdsThatCanFlyImplementFlyable() {
        Bird sparrow = new Sparrow();
        Bird penguin = new Penguin();

        assertInstanceOf(Flyable.class, sparrow);
        assertInstanceOf(Swimmable.class, penguin);
        assertFalse(penguin instanceof Flyable);
    }

    @Test
    void machinesImplementOnlyCapabilitiesTheySupport() {
        Printable basicPrinter = new BasicPrinter();
        OfficeMultifunctionMachine officeMachine = new OfficeMultifunctionMachine();

        assertFalse(basicPrinter instanceof Scannable);
        assertInstanceOf(Printable.class, basicPrinter);
        assertAll(
                () -> assertInstanceOf(Printable.class, officeMachine),
                () -> assertInstanceOf(Scannable.class, officeMachine),
                () -> assertInstanceOf(Faxable.class, officeMachine));
    }
}
