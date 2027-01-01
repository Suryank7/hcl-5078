package com.hcl.singleton;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

/** Dependency-free verification runner used by verify.sh and verify.bat. */
public final class SingletonVerification {

    private SingletonVerification() {
    }

    public static void main(String[] args) throws Exception {
        verifyRepeatedCalls();
        verifyTwoThreads();
        verifyHolderClassConfiguration();
        verifyEnumAlternative();
        System.out.println("ALL SINGLETON VERIFICATION CHECKS PASSED");
    }

    private static void verifyRepeatedCalls() {
        CollegeConfig first = CollegeConfig.getInstance();
        CollegeConfig second = CollegeConfig.getInstance();
        check(first == second, "Repeated calls must return the same object.");
        System.out.println("PASS: repeated getInstance() calls return the same object.");
    }

    private static void verifyTwoThreads() throws Exception {
        ExecutorService executor = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);

        try {
            Future<CollegeConfig> first = executor.submit(() -> getAfterRelease(ready, start));
            Future<CollegeConfig> second = executor.submit(() -> getAfterRelease(ready, start));
            ready.await();
            start.countDown();

            CollegeConfig firstInstance = first.get();
            CollegeConfig secondInstance = second.get();
            check(firstInstance == secondInstance,
                    "Both threads must receive the exact same object by ==.");
            check(System.identityHashCode(firstInstance)
                            == System.identityHashCode(secondInstance),
                    "The identity hash codes should match for the same reference.");
            System.out.println("PASS: two threads received the same reference using ==.");
            System.out.println("      Thread A identityHashCode: "
                    + System.identityHashCode(firstInstance));
            System.out.println("      Thread B identityHashCode: "
                    + System.identityHashCode(secondInstance));
        } finally {
            executor.shutdownNow();
        }
    }

    private static CollegeConfig getAfterRelease(
            CountDownLatch ready,
            CountDownLatch start
    ) throws InterruptedException {
        ready.countDown();
        start.await();
        return CollegeConfig.getInstance();
    }

    private static void verifyHolderClassConfiguration() {
        CollegeConfig config = CollegeConfig.getInstance();
        check(config.getCollegeName() != null && !config.getCollegeName().isBlank(),
                "College name must be available.");
        check(config.getEnvironment() != null && !config.getEnvironment().isBlank(),
                "Environment must be available.");
        check(config.getApiBaseUrl() != null && !config.getApiBaseUrl().isBlank(),
                "API base URL must be available.");
        System.out.println("PASS: holder-class singleton exposes initialized configuration.");
    }

    private static void verifyEnumAlternative() {
        check(EnumCollegeConfig.INSTANCE == EnumCollegeConfig.valueOf("INSTANCE"),
                "Enum singleton must expose one INSTANCE constant.");
        System.out.println("PASS: enum singleton alternative has one INSTANCE constant.");
    }

    private static void check(boolean condition, String message) {
        if (!condition) {
            throw new AssertionError(message);
        }
    }
}
