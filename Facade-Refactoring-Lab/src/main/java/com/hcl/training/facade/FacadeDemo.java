package com.hcl.training.facade;

import com.hcl.training.facade.subsystem.MediaPlayer;
import com.hcl.training.facade.subsystem.Projector;
import com.hcl.training.facade.subsystem.SoundSystem;

/** Demonstrates that the client needs only two calls to the facade. */
public final class FacadeDemo {
    private FacadeDemo() {
    }

    public static void main(String[] args) {
        HomeTheaterFacade homeTheater = new HomeTheaterFacade(
                new Projector(),
                new SoundSystem(),
                new MediaPlayer()
        );

        homeTheater.watchMovie();
        homeTheater.endMovie();
    }
}
