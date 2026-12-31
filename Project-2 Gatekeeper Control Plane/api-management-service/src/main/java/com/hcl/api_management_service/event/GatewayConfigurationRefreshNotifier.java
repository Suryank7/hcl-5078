package com.hcl.api_management_service.event;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

/**
 * Tells the gateway to refresh its routes right after a configuration change
 * commits. Kafka remains the durable broadcast path; this call removes the
 * Kafka delivery delay from the normal single-gateway deployment.
 */
@Component
public class GatewayConfigurationRefreshNotifier {

    private static final Logger LOGGER =
            LoggerFactory.getLogger(GatewayConfigurationRefreshNotifier.class);

    private final String baseUrl;
    private final String refreshToken;
    private final HttpClient httpClient;

    public GatewayConfigurationRefreshNotifier(
            @Value("${gateway.base-url:}") String baseUrl,
            @Value("${gateway.refresh-token:}") String refreshToken) {
        this.baseUrl = baseUrl;
        this.refreshToken = refreshToken;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(2))
                .build();
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void refreshGateway(GatewayConfigurationChange event) {
        if (baseUrl == null || baseUrl.isBlank()) {
            return;
        }

        String url = baseUrl.endsWith("/")
                ? baseUrl.substring(0, baseUrl.length() - 1)
                : baseUrl;

        try {
            HttpRequest request = HttpRequest.newBuilder(
                            URI.create(url + "/internal/configuration/refresh"))
                    .timeout(Duration.ofSeconds(2))
                    .header("X-Gateway-Refresh-Token", refreshToken == null ? "" : refreshToken)
                    .POST(HttpRequest.BodyPublishers.noBody())
                    .build();

            HttpResponse<Void> response = httpClient.send(request,
                    HttpResponse.BodyHandlers.discarding());

            if (response.statusCode() / 100 != 2) {
                LOGGER.warn("Gateway refresh returned status {} for change {}",
                        response.statusCode(), event.getChangeType());
            }
        }
        catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            LOGGER.warn("Gateway refresh interrupted for change {}", event.getChangeType());
        }
        catch (Exception exception) {
            LOGGER.warn("Direct gateway refresh failed for change {}; Kafka delivery will retry",
                    event.getChangeType());
        }
    }
}
