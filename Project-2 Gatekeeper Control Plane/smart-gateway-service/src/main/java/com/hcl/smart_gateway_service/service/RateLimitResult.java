package com.hcl.smart_gateway_service.service;

public class RateLimitResult {

    private final boolean allowed;
    private final long limit;
    private final long remaining;
    private final long retryAfterSeconds;

    public RateLimitResult(boolean allowed, long limit, long remaining, long retryAfterSeconds) {
        this.allowed = allowed;
        this.limit = limit;
        this.remaining = remaining;
        this.retryAfterSeconds = retryAfterSeconds;
    }

    public static RateLimitResult skipped() {
        return new RateLimitResult(true, 0, 0, 0);
    }

    public boolean isAllowed() {
        return allowed;
    }

    public long getLimit() {
        return limit;
    }

    public long getRemaining() {
        return remaining;
    }

    public long getRetryAfterSeconds() {
        return retryAfterSeconds;
    }
}
