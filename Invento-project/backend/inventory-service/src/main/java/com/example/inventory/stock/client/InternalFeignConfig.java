package com.example.inventory.stock.client;

import feign.RequestInterceptor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;

/**
 * Adds the shared service key to internal calls. The key is a service credential, not a
 * user credential; it is never sent to the browser.
 */
public class InternalFeignConfig {

    @Bean
    public RequestInterceptor internalKeyInterceptor(@Value("${app.internal.key:dev-internal-key}") String key) {
        return template -> template.header("X-Internal-Key", key);
    }
}
