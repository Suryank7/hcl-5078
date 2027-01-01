package com.hcl.training.facade;

import com.hcl.training.facade.subsystem.MediaPlayer;
import com.hcl.training.facade.subsystem.Projector;
import com.hcl.training.facade.subsystem.SoundSystem;
import org.springframework.stereotype.Service;

import java.util.Objects;

/**
 * Provides one simple API for coordinating the home-theater subsystem.
 * Startup follows projector -> sound -> play; shutdown reverses that order.
 */
@Service
public class HomeTheaterFacade {
    private final Projector projector;
    private final SoundSystem soundSystem;
    private final MediaPlayer mediaPlayer;

    public HomeTheaterFacade(Projector projector,
                             SoundSystem soundSystem,
                             MediaPlayer mediaPlayer) {
        this.projector = Objects.requireNonNull(projector, "projector must not be null");
        this.soundSystem = Objects.requireNonNull(soundSystem, "soundSystem must not be null");
        this.mediaPlayer = Objects.requireNonNull(mediaPlayer, "mediaPlayer must not be null");
    }

    public void watchMovie() {
        projector.turnOn();
        soundSystem.turnOn();
        mediaPlayer.play();
    }

    public void endMovie() {
        mediaPlayer.stop();
        soundSystem.turnOff();
        projector.turnOff();
    }
}
