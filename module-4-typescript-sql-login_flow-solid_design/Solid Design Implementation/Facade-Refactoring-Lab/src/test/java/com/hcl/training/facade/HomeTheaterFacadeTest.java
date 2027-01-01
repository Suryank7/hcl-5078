package com.hcl.training.facade;

import com.hcl.training.facade.subsystem.MediaPlayer;
import com.hcl.training.facade.subsystem.Projector;
import com.hcl.training.facade.subsystem.SoundSystem;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class HomeTheaterFacadeTest {

    @Test
    void watchMovieStartsSubsystemsInRequiredOrder() {
        List<String> events = new ArrayList<>();
        HomeTheaterFacade facade = facadeWith(events);

        facade.watchMovie();

        assertEquals(List.of("projector-on", "sound-on", "play"), events);
    }

    @Test
    void endMovieStopsSubsystemsInReverseOrder() {
        List<String> events = new ArrayList<>();
        HomeTheaterFacade facade = facadeWith(events);

        facade.endMovie();

        assertEquals(List.of("stop", "sound-off", "projector-off"), events);
    }

    @Test
    void completeMovieSessionHasCorrectStartAndShutdownSequence() {
        List<String> events = new ArrayList<>();
        HomeTheaterFacade facade = facadeWith(events);

        facade.watchMovie();
        facade.endMovie();

        assertEquals(List.of(
                "projector-on", "sound-on", "play",
                "stop", "sound-off", "projector-off"
        ), events);
    }

    @Test
    void constructorRejectsNullSubsystems() {
        assertThrows(NullPointerException.class,
                () -> new HomeTheaterFacade(null, new SoundSystem(), new MediaPlayer()));
        assertThrows(NullPointerException.class,
                () -> new HomeTheaterFacade(new Projector(), null, new MediaPlayer()));
        assertThrows(NullPointerException.class,
                () -> new HomeTheaterFacade(new Projector(), new SoundSystem(), null));
    }

    private HomeTheaterFacade facadeWith(List<String> events) {
        Projector projector = new Projector() {
            @Override public void turnOn() { events.add("projector-on"); }
            @Override public void turnOff() { events.add("projector-off"); }
        };
        SoundSystem sound = new SoundSystem() {
            @Override public void turnOn() { events.add("sound-on"); }
            @Override public void turnOff() { events.add("sound-off"); }
        };
        MediaPlayer player = new MediaPlayer() {
            @Override public void play() { events.add("play"); }
            @Override public void stop() { events.add("stop"); }
        };
        return new HomeTheaterFacade(projector, sound, player);
    }
}
