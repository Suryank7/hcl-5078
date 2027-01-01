package com.hcl.singleton;

/**
 * Thread-safe, lazily initialized singleton configuration.
 *
 * The initialization-on-demand holder idiom relies on the JVM's class
 * initialization guarantee. The Holder class is initialized once, when
 * getInstance() is first called. All fields are final, so the configuration
 * is immutable after construction.
 */
public final class CollegeConfig {

    private final String collegeName;
    private final String environment;
    private final String apiBaseUrl;

    private CollegeConfig() {
        this.collegeName = System.getProperty("college.name", "Demo College");
        this.environment = System.getProperty("app.environment", "development");
        this.apiBaseUrl = System.getProperty(
                "college.api.base-url",
                "http://localhost:8080/api"
        );
    }

    /** Returns the one shared CollegeConfig instance. */
    public static CollegeConfig getInstance() {
        return Holder.INSTANCE;
    }

    /** The nested class is not initialized until getInstance() is called. */
    private static final class Holder {
        private static final CollegeConfig INSTANCE = new CollegeConfig();
    }

    public String getCollegeName() {
        return collegeName;
    }

    public String getEnvironment() {
        return environment;
    }

    public String getApiBaseUrl() {
        return apiBaseUrl;
    }

    @Override
    public String toString() {
        return "CollegeConfig{" +
                "collegeName='" + collegeName + '\'' +
                ", environment='" + environment + '\'' +
                ", apiBaseUrl='" + apiBaseUrl + '\'' +
                '}';
    }
}
