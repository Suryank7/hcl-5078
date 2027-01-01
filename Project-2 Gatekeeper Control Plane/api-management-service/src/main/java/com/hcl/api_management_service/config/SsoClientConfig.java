package com.hcl.api_management_service.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.registration.ClientRegistrations;
import org.springframework.security.oauth2.client.registration.InMemoryClientRegistrationRepository;

@Configuration
public class SsoClientConfig {

    @Bean
    @ConditionalOnExpression("'${gatekeeper.sso.client-id:}'.trim().length() > 0")
    public ClientRegistrationRepository clientRegistrationRepository(
            @Value("${gatekeeper.sso.client-id}") String clientId,
            @Value("${gatekeeper.sso.client-secret:}") String clientSecret,
            @Value("${gatekeeper.sso.issuer-uri:}") String issuerUri,
            @Value("${gatekeeper.sso.redirect-uri:{baseUrl}/login/oauth2/code/gatekeeper}") String redirectUri) {
        ClientRegistration registration = ClientRegistrations.fromIssuerLocation(issuerUri)
                .registrationId("gatekeeper")
                .clientId(clientId)
                .clientSecret(clientSecret)
                .scope("openid", "profile", "email")
                .redirectUri(redirectUri)
                .build();
        return new InMemoryClientRegistrationRepository(registration);
    }
}
