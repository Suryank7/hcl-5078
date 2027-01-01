package com.hcl.api_management_service.service;

import com.hcl.api_management_service.exception.ApiException;
import org.junit.jupiter.api.Test;

import java.net.URI;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class UpstreamPolicyTest {

    @Test
    void auditModeAllowsMetadataTargetButReportsViolation() {
        UpstreamPolicy policy = new UpstreamPolicy("AUDIT", "", "");

        assertFalse(policy.isEnforce());
        assertTrue(policy.evaluate(URI.create("http://169.254.169.254/latest/meta-data/"))
                .stream().anyMatch(v -> v.contains("blocked address")));
        assertDoesNotThrow(() -> policy.validateTarget("http://169.254.169.254/latest/meta-data/"));
    }

    @Test
    void enforceModeRequiresNonEmptyAllowlist() {
        assertThrows(IllegalStateException.class, () -> new UpstreamPolicy("ENFORCE", "", ""));
        assertThrows(IllegalStateException.class, () -> new UpstreamPolicy("ENFORCE", " , ", "80"));
        assertDoesNotThrow(() -> new UpstreamPolicy("ENFORCE", "api-management", ""));
        assertDoesNotThrow(() -> new UpstreamPolicy("AUDIT", "", ""));
    }

    @Test
    void enforceModeRejectsMetadataAndLoopbackTargets() {
        UpstreamPolicy policy = new UpstreamPolicy("ENFORCE",
                "169.254.169.254,127.0.0.1,::1,metadata.google.internal", "");

        assertThrows(ApiException.class,
                () -> policy.validateTarget("http://169.254.169.254/latest/meta-data/"));
        assertThrows(ApiException.class,
                () -> policy.validateTarget("http://127.0.0.1:8080/"));
        assertThrows(ApiException.class,
                () -> policy.validateTarget("http://[::1]:8080/"));
        assertThrows(ApiException.class,
                () -> policy.validateTarget("http://metadata.google.internal/"));
    }

    @Test
    void allowlistMatchesHostsWildcardsAndCidrs() {
        UpstreamPolicy policy = new UpstreamPolicy("ENFORCE",
                "api-management,*.internal.example.com,10.0.0.0/8", "8081,443");

        assertDoesNotThrow(() -> policy.validateTarget("http://api-management:8081/health"));
        assertDoesNotThrow(() -> policy.validateTarget("https://orders.internal.example.com/"));
        assertDoesNotThrow(() -> policy.validateTarget("http://10.20.30.40:8081/"));
    }

    @Test
    void allowlistRejectsUnlistedHostAndPort() {
        UpstreamPolicy policy = new UpstreamPolicy("ENFORCE",
                "api-management,*.internal.example.com,10.0.0.0/8", "8081,443");

        assertThrows(ApiException.class,
                () -> policy.validateTarget("http://api-management:9090/"));
        assertThrows(ApiException.class,
                () -> policy.validateTarget("http://192.0.2.10/"));
        assertThrows(ApiException.class,
                () -> policy.validateTarget("https://example.com/"));
    }

    @Test
    void credentialsInTargetAreAlwaysRejected() {
        UpstreamPolicy audit = new UpstreamPolicy("AUDIT", "", "");
        UpstreamPolicy enforce = new UpstreamPolicy("ENFORCE", "api-management", "");

        assertThrows(ApiException.class,
                () -> audit.validateTarget("http://user:pass@api-management:8081/"));
        assertThrows(ApiException.class,
                () -> enforce.validateTarget("http://user:pass@api-management:8081/"));
    }

    @Test
    void enforceBlockListStillAppliesToAllowlistedHosts() {
        UpstreamPolicy policy = new UpstreamPolicy("ENFORCE", "api-management,100.100.100.200", "");

        assertDoesNotThrow(() -> policy.validateTarget("http://api-management:8081/"));
        assertThrows(ApiException.class,
                () -> policy.validateTarget("http://100.100.100.200/"));
    }
}
