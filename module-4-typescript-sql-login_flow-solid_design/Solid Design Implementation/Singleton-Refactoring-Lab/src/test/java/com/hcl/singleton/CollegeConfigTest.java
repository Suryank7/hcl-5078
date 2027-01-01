package com.hcl.singleton;

import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertSame;

class CollegeConfigTest {

    @Test
    void repeatedCallsReturnTheSameObject() {
        CollegeConfig first = CollegeConfig.getInstance();
        CollegeConfig second = CollegeConfig.getInstance();

        assertSame(first, second);
    }

    @Test
    void concurrentThreadsReceiveTheSameObject() throws Exception {
        var executor = Executors.newFixedThreadPool(8);
        try {
            List<Callable<CollegeConfig>> tasks = new ArrayList<>();
            for (int i = 0; i < 32; i++) {
                tasks.add(CollegeConfig::getInstance);
            }

            List<Future<CollegeConfig>> results = executor.invokeAll(tasks);
            CollegeConfig expected = results.get(0).get();
            for (Future<CollegeConfig> result : results) {
                assertSame(expected, result.get());
            }
        } finally {
            executor.shutdownNow();
        }
    }

    @Test
    void configurationIsAvailable() {
        CollegeConfig config = CollegeConfig.getInstance();

        assertNotNull(config.getCollegeName());
        assertNotNull(config.getEnvironment());
        assertNotNull(config.getApiBaseUrl());
    }

    @Test
    void enumAlternativeUsesOneConstant() {
        assertSame(EnumCollegeConfig.INSTANCE, EnumCollegeConfig.valueOf("INSTANCE"));
        assertNotNull(EnumCollegeConfig.INSTANCE.getCollegeName());
        assertNotNull(EnumCollegeConfig.INSTANCE.getEnvironment());
    }
}
