package com.hcl.training.facade.subsystem;

import org.springframework.stereotype.Component;

@Component
public class MediaPlayer {
    public void play() {
        System.out.println("Movie: PLAYING");
    }

    public void stop() {
        System.out.println("Movie: STOPPED");
    }
}
