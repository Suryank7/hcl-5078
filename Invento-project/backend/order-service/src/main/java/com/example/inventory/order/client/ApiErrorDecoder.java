package com.example.inventory.order.client;

import com.example.inventory.commons.api.BusinessException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import feign.Response;
import feign.Util;
import feign.codec.ErrorDecoder;
import org.springframework.http.HttpStatus;

import java.nio.charset.StandardCharsets;

/**
 * Turns a downstream error body into the same BusinessException the caller would raise
 * locally, so the order service can react to INSUFFICIENT_STOCK and still return a
 * consistent error contract.
 */
public class ApiErrorDecoder implements ErrorDecoder {

    private final ObjectMapper objectMapper;
    private final ErrorDecoder fallback = new ErrorDecoder.Default();

    public ApiErrorDecoder(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @Override
    public Exception decode(String methodKey, Response response) {
        if (response.body() != null) {
            try {
                String body = Util.toString(response.body().asReader(StandardCharsets.UTF_8));
                JsonNode node = objectMapper.readTree(body);
                String code = node.path("code").asText(null);
                if (code != null) {
                    String message = node.path("message").asText("Downstream request failed.");
                    Object details = objectMapper.convertValue(node.path("details"), Object.class);
                    HttpStatus status = HttpStatus.resolve(response.status());
                    return new BusinessException(status == null ? HttpStatus.BAD_REQUEST : status, code, message,
                            details);
                }
            } catch (Exception ignored) {
                // Fall through to the default decoder below.
            }
        }
        return fallback.decode(methodKey, response);
    }
}
