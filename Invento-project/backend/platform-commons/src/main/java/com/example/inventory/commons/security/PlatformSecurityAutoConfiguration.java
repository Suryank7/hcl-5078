package com.example.inventory.commons.security;

import com.example.inventory.commons.api.ApiExceptionHandler;
import com.example.inventory.commons.api.JsonSecurityHandlers;
import com.example.inventory.commons.web.CorrelationIdFilter;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * Beans shared by every service. Registered through the Spring Boot auto-configuration
 * imports file, so services do not need to component-scan the commons package.
 * Each service still declares its own SecurityFilterChain because endpoint
 * permissions differ.
 */
@Configuration
@EnableConfigurationProperties(JwtProperties.class)
public class PlatformSecurityAutoConfiguration {

    @Bean
    public JwtService jwtService(JwtProperties properties) {
        return new JwtService(properties);
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public JsonSecurityHandlers jsonSecurityHandlers(ObjectMapper objectMapper) {
        return new JsonSecurityHandlers(objectMapper);
    }

    @Bean
    public com.example.inventory.commons.web.InternalApiKeyFilter internalApiKeyFilter(
            @org.springframework.beans.factory.annotation.Value("${app.internal.key:dev-internal-key}") String key) {
        return new com.example.inventory.commons.web.InternalApiKeyFilter(key);
    }

    @Bean
    public CorrelationIdFilter correlationIdFilter() {
        return new CorrelationIdFilter();
    }

    @Bean
    public ApiExceptionHandler apiExceptionHandler() {
        return new ApiExceptionHandler();
    }

    @Bean
    public org.springframework.boot.web.servlet.FilterRegistrationBean<CorrelationIdFilter> correlationIdRegistration(
            CorrelationIdFilter filter) {
        // The filter is a bean, so Boot would register it anyway; register explicitly
        // to guarantee that it runs before security so trace ids exist in early logs.
        var registration = new org.springframework.boot.web.servlet.FilterRegistrationBean<>(filter);
        registration.setOrder(Integer.MIN_VALUE);
        registration.addUrlPatterns("/*");
        return registration;
    }
}
