package com.hcl.smart_gateway_service.client;

import com.hcl.smart_gateway_service.dto.responseDto.GatewayRoute;
import com.hcl.smart_gateway_service.dto.responseDto.LoginRequest;
import com.hcl.smart_gateway_service.dto.responseDto.LoginResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@Component
public class ManagementApiClient {
    private final RestClient restClient;
    private final String username;
    private final String password;
    private String token;
    private Instant expiresAt;

    public ManagementApiClient(@Value("${management.api.base-url}") String baseUrl,
                               @Value("${management.api.username}") String username,
                               @Value("${management.api.password}") String password) {
        this.restClient = RestClient.builder().baseUrl(baseUrl).build();
        this.username = username;
        this.password = password;
    }

    public List<GatewayRoute> fetchActiveRoutes() {
        ensureToken();
        try {
            return requestRoutes();
        }
        catch(HttpClientErrorException exception) {
            if(exception.getStatusCode() != HttpStatus.UNAUTHORIZED) {
                throw exception;
            }
            authenticate();
            return requestRoutes();
        }
    }

    private synchronized void ensureToken() {
        if(token == null || expiresAt == null ||
                Instant.now().plusSeconds(30).isAfter(expiresAt)) {
            authenticate();
        }
    }

    private synchronized void authenticate() {
        LoginResponse response = restClient.post()
                .uri("/api/auth/login")
                .body(new LoginRequest(username, password))
                .retrieve()
                .body(LoginResponse.class);

        if(response == null || response.getToken() == null ||
                !"GATEWAY_SERVICE".equals(response.getRole())) {
            throw new IllegalStateException("API Management did not return a GATEWAY_SERVICE token");
        }

        token = response.getToken();
        expiresAt = Instant.now().plusSeconds(response.getExpiresInSeconds());
    }

    private List<GatewayRoute> requestRoutes() {
        return restClient.get()
                .uri("/api/gateway/routes")
                .header("Authorization", "Bearer " + token)
                .retrieve()
                .body(new ParameterizedTypeReference<List<GatewayRoute>>() { });
    }

    public void recordApiKeyUsage(String keyHash) {
        try {
            ensureToken();
            restClient.post()
                    .uri("/api/gateway/api-keys/touch")
                    .header("Authorization", "Bearer " + token)
                    .body(Map.of("hash", keyHash))
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception exception) {
            // Usage tracking is best-effort and must not affect gateway requests.
        }
    }
}
