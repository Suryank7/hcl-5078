package com.hcl.training.facade;

import com.hcl.training.facade.subsystem.MediaPlayer;
import com.hcl.training.facade.subsystem.Projector;
import com.hcl.training.facade.subsystem.SoundSystem;

import java.util.ArrayList;
import java.util.List;

/** Dependency-free verification runner used when Maven is not installed. */
public final class FacadeVerificationRunner {
    private static int passed;

    private FacadeVerificationRunner() {
    }

    public static void main(String[] args) {
        test("watchMovie order", List.of("projector-on", "sound-on", "play"), true);
        test("endMovie reverse order", List.of("stop", "sound-off", "projector-off"), false);
        test("complete session order", List.of(
                "projector-on", "sound-on", "play",
                "stop", "sound-off", "projector-off"
        ), true, true);
        testNullValidation();
        System.out.println("Verification complete: " + passed + "/4 checks passed.");
    }

    private static void test(String label, List<String> expected, boolean watch) {
        List<String> events = new ArrayList<>();
        HomeTheaterFacade facade = facadeWith(events);
        if (watch) facade.watchMovie(); else facade.endMovie();
        check(label, expected.equals(events), "expected " + expected + " but got " + events);
    }

    private static void test(String label, List<String> expected, boolean watch, boolean end) {
        List<String> events = new ArrayList<>();
        HomeTheaterFacade facade = facadeWith(events);
        if (watch) facade.watchMovie();
        if (end) facade.endMovie();
        check(label, expected.equals(events), "expected " + expected + " but got " + events);
    }

    private static void testNullValidation() {
        boolean passedAll = false;
        try {
            new HomeTheaterFacade(null, new SoundSystem(), new MediaPlayer());
        } catch (NullPointerException expected) {
            passedAll = true;
        }
        check("null dependency rejected", passedAll, "constructor should reject null dependencies");
    }

    private static HomeTheaterFacade facadeWith(List<String> events) {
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

    private static void check(String label, boolean condition, String failureMessage) {
        if (!condition) throw new AssertionError(label + " failed: " + failureMessage);
        passed++;
        System.out.println("PASS: " + label);
    }
}
