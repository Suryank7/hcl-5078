package com.hcl.singleton;

/**
 * Alternative singleton implementation using an enum.
 * The JVM guarantees one enum constant per enum type and safely publishes it.
 */
public enum EnumCollegeConfig {
    INSTANCE;

    private final String collegeName = System.getProperty("college.name", "Demo College");
    private final String environment = System.getProperty("app.environment", "development");
    private final String apiBaseUrl = System.getProperty(
            "college.api.base-url",
            "http://localhost:8080/api"
    );

    public String getCollegeName() {
        return collegeName;
    }

    public String getEnvironment() {
        return environment;
    }

    public String getApiBaseUrl() {
        return apiBaseUrl;
    }
}
