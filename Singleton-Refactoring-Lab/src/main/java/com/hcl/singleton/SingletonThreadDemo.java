package com.hcl.singleton;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

/** Obtains CollegeConfig concurrently from two different threads. */
public final class SingletonThreadDemo {

    private SingletonThreadDemo() {
    }

    private record InstanceResult(String threadName, CollegeConfig instance) {
    }

    public static void main(String[] args) throws Exception {
        ExecutorService executor = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);

        try {
            Future<InstanceResult> firstFuture = executor.submit(
                    () -> getInstanceAfterStartSignal(ready, start)
            );
            Future<InstanceResult> secondFuture = executor.submit(
                    () -> getInstanceAfterStartSignal(ready, start)
            );

            // Wait until both worker threads are ready, then release both.
            ready.await();
            start.countDown();

            InstanceResult first = firstFuture.get();
            InstanceResult second = secondFuture.get();

            System.out.println(first.threadName() + " identityHashCode: "
                    + System.identityHashCode(first.instance()));
            System.out.println(second.threadName() + " identityHashCode: "
                    + System.identityHashCode(second.instance()));
            System.out.println("Same instance using == : "
                    + (first.instance() == second.instance()));
            System.out.println("College configuration: " + first.instance());
        } finally {
            executor.shutdownNow();
        }
    }

    private static InstanceResult getInstanceAfterStartSignal(
            CountDownLatch ready,
            CountDownLatch start
    ) throws InterruptedException {
        ready.countDown();
        start.await();
        return new InstanceResult(
                Thread.currentThread().getName(),
                CollegeConfig.getInstance()
        );
    }
}
