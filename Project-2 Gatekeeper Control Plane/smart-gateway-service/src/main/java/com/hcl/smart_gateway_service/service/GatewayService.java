package com.hcl.smart_gateway_service.service;

import com.hcl.smart_gateway_service.dto.responseDto.CachedResponse;
import com.hcl.smart_gateway_service.dto.responseDto.CompiledRoute;
import com.hcl.smart_gateway_service.dto.responseDto.GatewayErrorResponse;
import com.hcl.smart_gateway_service.dto.responseDto.GatewayRoute;
import com.hcl.smart_gateway_service.dto.responseDto.HeaderRule;
import com.hcl.smart_gateway_service.event.AccessEvent;
import com.hcl.smart_gateway_service.event.AccessEventPublisher;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.Base64;
import java.util.Enumeration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Service
public class GatewayService {
    private static final Logger LOGGER = LoggerFactory.getLogger(GatewayService.class);

    private static final String SCHEMA_VERSION = "1.0";

    private static final Set<String> REQUEST_HOP_BY_HOP_HEADERS = Set.of(
            "host", "content-length", "connection", "keep-alive", "transfer-encoding",
            "upgrade", "proxy-authenticate", "proxy-authorization", "te", "trailer", "expect");

    private static final Set<String> RESPONSE_HOP_BY_HOP_HEADERS = Set.of(
            "content-length", "connection", "keep-alive", "transfer-encoding",
            "upgrade", "proxy-authenticate", "proxy-authorization", "te", "trailer");

    private final RouteRegistry routeRegistry;
    private final ObjectMapper objectMapper;
    private final RateLimitService rateLimitService;
    private final IdempotencyService idempotencyService;
    private final AccessEventPublisher accessEventPublisher;
    private final UpstreamPolicy upstreamPolicy;
    private final JwtDecoder routeJwtDecoder;
    private final HttpClient httpClient;
    private final com.hcl.smart_gateway_service.client.ManagementApiClient managementApiClient;

    public GatewayService(RouteRegistry routeRegistry, ObjectMapper objectMapper,
                          RateLimitService rateLimitService,
                          IdempotencyService idempotencyService,
                          AccessEventPublisher accessEventPublisher,
                          UpstreamPolicy upstreamPolicy,
                          com.hcl.smart_gateway_service.client.ManagementApiClient managementApiClient,
                          @org.springframework.beans.factory.annotation.Value("${GATEKEEPER_ROUTE_JWT_SECRET:}") String routeJwtSecret) {
        this.routeRegistry = routeRegistry;
        this.objectMapper = objectMapper;
        this.rateLimitService = rateLimitService;
        this.idempotencyService = idempotencyService;
        this.accessEventPublisher = accessEventPublisher;
        this.upstreamPolicy = upstreamPolicy;
        this.managementApiClient = managementApiClient;
        if (routeJwtSecret != null && !routeJwtSecret.trim().isEmpty()
                && routeJwtSecret.trim().getBytes(java.nio.charset.StandardCharsets.UTF_8).length >= 32) {
            javax.crypto.spec.SecretKeySpec key = new javax.crypto.spec.SecretKeySpec(
                    routeJwtSecret.trim().getBytes(java.nio.charset.StandardCharsets.UTF_8), "HmacSHA256");
            this.routeJwtDecoder = NimbusJwtDecoder.withSecretKey(key)
                    .macAlgorithm(MacAlgorithm.HS256).build();
        } else {
            this.routeJwtDecoder = null;
        }
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5))
                .followRedirects(HttpClient.Redirect.NEVER)
                .build();
    }

    public ResponseEntity<byte[]> handle(HttpServletRequest request) {
        long startedAt = System.nanoTime();

        String correlationId = correlationId(request);

        Optional<CompiledRoute> matchedRoute = routeRegistry.find(request.getRequestURI());

        if (!matchedRoute.isPresent()) {
            return finish(null, null, request, correlationId, startedAt, "ROUTE_NOT_FOUND",
                    HttpStatus.NOT_FOUND.value(), false, null, null,
                    error(HttpStatus.NOT_FOUND, "No active route matches this request",
                            correlationId, null));
        }

        CompiledRoute compiledRoute = matchedRoute.get();
        GatewayRoute route = compiledRoute.getGatewayRoute();

        if (!route.getAllowedMethods().contains(request.getMethod())) {
            HttpHeaders headers = new HttpHeaders();
            headers.set(HttpHeaders.ALLOW, String.join(", ", route.getAllowedMethods()));

            return finish(route, null, request, correlationId, startedAt, "METHOD_NOT_ALLOWED",
                    HttpStatus.METHOD_NOT_ALLOWED.value(), false, null, null,
                    error(HttpStatus.METHOD_NOT_ALLOWED, "HTTP method is not allowed for this route",
                            correlationId, headers));
        }

        String authMode = route.getAuthMode();
        if (authMode == null || authMode.isBlank()) {
            authMode = route.isApiKeyRequired() ? "API_KEY" : "NONE";
        }
        authMode = authMode.trim().toUpperCase();

        if (!"NONE".equals(authMode)) {
            String apiKey = request.getHeader("X-API-Key");
            String authHeader = request.getHeader(HttpHeaders.AUTHORIZATION);
            boolean apiKeyPresent = apiKey != null && !apiKey.trim().isEmpty();
            boolean jwtPresent = authHeader != null && authHeader.startsWith("Bearer ");

            boolean needsApiKey = "API_KEY".equals(authMode) || ("API_KEY_OR_JWT".equals(authMode) && apiKeyPresent);
            boolean needsJwt = "JWT".equals(authMode) || ("API_KEY_OR_JWT".equals(authMode) && !apiKeyPresent);

            if (needsApiKey) {
                if (!apiKeyPresent) {
                    return finish(route, null, request, correlationId, startedAt, "API_KEY_MISSING",
                            HttpStatus.UNAUTHORIZED.value(), false, null, null,
                            error(HttpStatus.UNAUTHORIZED, "API key is required for this route",
                                    correlationId, null));
                }
                String keyHash = sha256Hex(apiKey.trim());
                if (!hasValidApiKey(route, keyHash)) {
                    return finish(route, null, request, correlationId, startedAt, "API_KEY_INVALID",
                            HttpStatus.UNAUTHORIZED.value(), false, null, null,
                            error(HttpStatus.UNAUTHORIZED, "API key is not valid for this route",
                                    correlationId, null));
                }
                if (managementApiClient != null) {
                    java.util.concurrent.CompletableFuture.runAsync(() -> {
                        try {
                            managementApiClient.recordApiKeyUsage(keyHash);
                        } catch (Exception ignored) {
                        }
                    });
                }
            } else if (needsJwt) {
                if (!jwtPresent) {
                    return finish(route, null, request, correlationId, startedAt, "JWT_MISSING",
                            HttpStatus.UNAUTHORIZED.value(), false, null, null,
                            error(HttpStatus.UNAUTHORIZED, "Bearer token is required for this route",
                                    correlationId, null));
                }
                String token = authHeader.substring("Bearer ".length()).trim();
                if (routeJwtDecoder == null) {
                    return finish(route, null, request, correlationId, startedAt, "JWT_NOT_CONFIGURED",
                            HttpStatus.SERVICE_UNAVAILABLE.value(), false, null, null,
                            error(HttpStatus.SERVICE_UNAVAILABLE, "JWT validation is not configured",
                                    correlationId, null));
                }
                try {
                    routeJwtDecoder.decode(token);
                } catch (Exception exception) {
                    return finish(route, null, request, correlationId, startedAt, "JWT_INVALID",
                            HttpStatus.UNAUTHORIZED.value(), false, null, null,
                            error(HttpStatus.UNAUTHORIZED, "Bearer token is not valid for this route",
                                    correlationId, null));
                }
            } else if (!apiKeyPresent && !jwtPresent && "API_KEY_OR_JWT".equals(authMode)) {
                return finish(route, null, request, correlationId, startedAt, "CREDENTIALS_MISSING",
                        HttpStatus.UNAUTHORIZED.value(), false, null, null,
                        error(HttpStatus.UNAUTHORIZED, "API key or Bearer token is required for this route",
                                correlationId, null));
            }
        }

        // Checking Rate Limiting
        RateLimitResult rateLimit;
        try {
            rateLimit = rateLimitService.check(route, request.getRemoteAddr());
        } catch (GatewayPolicyException exception) {
            return finish(route, null, request, correlationId, startedAt, "POLICY_ERROR",
                    exception.getStatus().value(), false, null, null,
                    error(exception.getStatus(), exception.getMessage(), correlationId, null));
        }

        HttpHeaders policyHeaders = rateLimitHeaders(rateLimit);

        if (!rateLimit.isAllowed()) {
            policyHeaders.set(HttpHeaders.RETRY_AFTER,
                    String.valueOf(rateLimit.getRetryAfterSeconds()));

            return finish(route, rateLimit, request, correlationId, startedAt, "RATE_LIMITED",
                    HttpStatus.TOO_MANY_REQUESTS.value(), true, null, null,
                    error(HttpStatus.TOO_MANY_REQUESTS, "Rate limit exceeded",
                            correlationId, policyHeaders));
        }

        // Read the request body once so it can be forwarded and hashed for idempotency.
        byte[] requestBody;
        try {
            requestBody = request.getInputStream().readAllBytes();
        } catch (IOException exception) {
            return finish(route, rateLimit, request, correlationId, startedAt, "UPSTREAM_ERROR",
                    HttpStatus.BAD_GATEWAY.value(), false, null, null,
                    error(HttpStatus.BAD_GATEWAY, "Target service is unavailable",
                            correlationId, policyHeaders));
        }

        // Idempotency check for POST requests with an Idempotency-Key header.
        String idempotencyKey = null;
        boolean idempotencyLockHeld = false;
        String idempotencyRequestHash = null;

        if (route.isIdempotencyEnabled() && "POST".equals(request.getMethod())) {
            String header = request.getHeader("Idempotency-Key");
            if (header != null && !header.trim().isEmpty()) {
                idempotencyKey = header.trim();
                idempotencyRequestHash = sha256(requestBody);
                try {
                    CachedResponse cached = null;
                    for (int attempt = 0; attempt < 30; attempt++) {
                        cached = idempotencyService.find(route, idempotencyKey);
                        if (cached != null) {
                            break;
                        }
                        if (idempotencyService.tryLock(route, idempotencyKey)) {
                            idempotencyLockHeld = true;
                            break;
                        }
                        try {
                            Thread.sleep(100);
                        }
                        catch (InterruptedException interrupted) {
                            Thread.currentThread().interrupt();
                            return finish(route, rateLimit, request, correlationId, startedAt,
                                    "POLICY_ERROR", HttpStatus.SERVICE_UNAVAILABLE.value(), false,
                                    null, null,
                                    error(HttpStatus.SERVICE_UNAVAILABLE,
                                            "Idempotency check was interrupted",
                                            correlationId, policyHeaders));
                        }
                    }

                    if (cached != null) {
                        if (cached.getRequestHash() != null
                                && !cached.getRequestHash().equals(idempotencyRequestHash)) {
                            return finish(route, rateLimit, request, correlationId, startedAt,
                                    "IDEMPOTENCY_MISMATCH", HttpStatus.CONFLICT.value(), false,
                                    null, null,
                                    error(HttpStatus.CONFLICT,
                                            "Idempotency-Key was already used with a different request body",
                                            correlationId, policyHeaders));
                        }
                        return finish(route, rateLimit, request, correlationId, startedAt,
                                "IDEMPOTENT_REPLAY", cached.getStatus(), false, null, null,
                                cachedResponse(cached, policyHeaders, correlationId));
                    }

                    if (!idempotencyLockHeld) {
                        return finish(route, rateLimit, request, correlationId, startedAt,
                                "IDEMPOTENCY_CONFLICT", HttpStatus.CONFLICT.value(), false,
                                null, null,
                                error(HttpStatus.CONFLICT,
                                        "A request with this Idempotency-Key is in progress",
                                        correlationId, policyHeaders));
                    }
                }
                catch (GatewayPolicyException exception) {
                    return finish(route, rateLimit, request, correlationId, startedAt,
                            "POLICY_ERROR", exception.getStatus().value(), false, null, null,
                            error(exception.getStatus(), exception.getMessage(),
                                    correlationId, policyHeaders));
                }
            }
        }

        try {
            URI targetUri = targetUri(compiledRoute, route, request);

            List<String> policyViolations = upstreamPolicy.evaluate(targetUri);
            if (!policyViolations.isEmpty()) {
                if (upstreamPolicy.isEnforce()) {
                    return finish(route, rateLimit, request, correlationId, startedAt,
                            "UPSTREAM_BLOCKED", HttpStatus.BAD_GATEWAY.value(), false,
                            null, null,
                            error(HttpStatus.BAD_GATEWAY,
                                    "Target service is not allowed by gateway policy",
                                    correlationId, policyHeaders));
                }
                upstreamPolicy.logAudit(correlationId, route.getRouteId(), targetUri,
                        policyViolations);
            }

            HttpRequest builtRequest = buildTargetRequest(route, request, targetUri, correlationId,
                    requestBody);

            HttpResponse<byte[]> targetResponse = httpClient.send(builtRequest,
                    HttpResponse.BodyHandlers.ofByteArray());

            HttpHeaders responseHeaders = responseHeaders(targetResponse, route, policyHeaders,
                    correlationId);

            if (idempotencyKey != null && targetResponse.statusCode() < 500) {
                idempotencyService.store(route, idempotencyKey,
                        cachedResponse(targetResponse.statusCode(), responseHeaders,
                                targetResponse.body(), idempotencyRequestHash));
            }

            String outcome = "SUCCESS";
            return finish(route, rateLimit, request, correlationId, startedAt, outcome,
                    targetResponse.statusCode(), false, null, null,
                    ResponseEntity.status(targetResponse.statusCode())
                            .headers(responseHeaders)
                            .body(targetResponse.body()));
        } catch (HttpTimeoutException exception) {
            return finish(route, rateLimit, request, correlationId, startedAt, "UPSTREAM_TIMEOUT",
                    HttpStatus.GATEWAY_TIMEOUT.value(), false, null, null,
                    error(HttpStatus.GATEWAY_TIMEOUT, "Target service timed out",
                            correlationId, policyHeaders));
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            return finish(route, rateLimit, request, correlationId, startedAt, "UPSTREAM_ERROR",
                    HttpStatus.BAD_GATEWAY.value(), false, null, null,
                    error(HttpStatus.BAD_GATEWAY, "Target request was interrupted",
                            correlationId, policyHeaders));
        } catch (IOException | IllegalArgumentException exception) {
            return finish(route, rateLimit, request, correlationId, startedAt, "UPSTREAM_ERROR",
                    HttpStatus.BAD_GATEWAY.value(), false, null, null,
                    error(HttpStatus.BAD_GATEWAY, "Target service is unavailable",
                            correlationId, policyHeaders));
        }
        finally {
            if (idempotencyLockHeld && idempotencyKey != null) {
                idempotencyService.releaseLock(route, idempotencyKey);
            }
        }
    }

    private CachedResponse cachedResponse(int status, HttpHeaders headers, byte[] body,
                                          String requestHash) {
        Map<String, List<String>> storedHeaders = new LinkedHashMap<String, List<String>>();

        headers.forEach((name, values) -> {
            String lowerName = name.toLowerCase(Locale.ENGLISH);

            if (RESPONSE_HOP_BY_HOP_HEADERS.contains(lowerName)
                    || "content-length".equals(lowerName)
                    || "x-correlation-id".equals(lowerName)) {
                return;
            }

            storedHeaders.put(name, new ArrayList<String>(values));
        });

        return new CachedResponse(status, storedHeaders,
                Base64.getEncoder().encodeToString(body == null ? new byte[0] : body),
                requestHash);
    }

    private String sha256Hex(String value) {
        try {
            return HexFormat.of().formatHex(
                    MessageDigest.getInstance("SHA-256").digest(
                            value.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception exception) {
            throw new IllegalStateException("SHA-256 is not available", exception);
        }
    }

    private boolean hasValidApiKey(GatewayRoute route, String keyHash) {
        if (route.getApiKeyGrants() == null || route.getApiKeyGrants().isEmpty()) {
            return false;
        }
        java.time.Instant now = java.time.Instant.now();
        for (com.hcl.smart_gateway_service.dto.responseDto.ApiKeyGrant grant : route.getApiKeyGrants()) {
            if (grant.getHash() == null || grant.getHash().length() != keyHash.length()) {
                continue;
            }
            if (!java.security.MessageDigest.isEqual(
                    grant.getHash().getBytes(java.nio.charset.StandardCharsets.UTF_8),
                    keyHash.getBytes(java.nio.charset.StandardCharsets.UTF_8))) {
                continue;
            }
            if (grant.getExpiresAt() != null
                    && grant.getExpiresAt().atZone(java.time.ZoneId.systemDefault()).toInstant().isBefore(now)) {
                continue;
            }
            return true;
        }
        return false;
    }

    private String sha256(byte[] body) {
        try {
            return HexFormat.of().formatHex(
                    MessageDigest.getInstance("SHA-256").digest(body == null ? new byte[0] : body));
        } catch (Exception exception) {
            throw new IllegalStateException("SHA-256 is not available", exception);
        }
    }

    private ResponseEntity<byte[]> cachedResponse(CachedResponse cached,
                                                  HttpHeaders policyHeaders,
                                                  String correlationId) {
        HttpHeaders headers = new HttpHeaders();

        if (cached.getHeaders() != null) {
            cached.getHeaders().forEach((name, values) ->
                    headers.addAll(name, new ArrayList<String>(values)));
        }

        headers.remove(HttpHeaders.CONTENT_LENGTH);
        headers.remove(HttpHeaders.TRANSFER_ENCODING);
        policyHeaders.forEach((name, values) ->
                headers.put(name, new ArrayList<String>(values)));
        headers.set("X-Correlation-ID", correlationId);
        headers.set("X-Idempotency-Replayed", "true");

        byte[] body = cached.getBody() == null
                ? new byte[0]
                : Base64.getDecoder().decode(cached.getBody());

        return ResponseEntity.status(cached.getStatus())
                .headers(headers)
                .body(body);
    }

    private ResponseEntity<byte[]> finish(GatewayRoute route, RateLimitResult rateLimit,
                                          HttpServletRequest request,
                                          String correlationId, long startedAt, String outcome,
                                          int statusCode, boolean rateLimited,
                                          Long rateLimitLimitOverride, Long rateLimitRemainingOverride,
                                          ResponseEntity<byte[]> response) {
        try {
            long limit = (rateLimit == null) ? 0 : rateLimit.getLimit();
            long remaining = (rateLimit == null) ? 0 : rateLimit.getRemaining();
            long durationMs = (System.nanoTime() - startedAt) / 1_000_000;

            LOGGER.info("gateway_request correlationId={} method={} path={} organizationId={} "
                            + "routeId={} outcome={} status={} durationMs={}",
                    correlationId, request.getMethod(), request.getRequestURI(),
                    route == null ? null : route.getOrganizationId(),
                    route == null ? null : route.getRouteId(),
                    outcome, statusCode, durationMs);

            AccessEvent event = AccessEvent.builder()
                    .eventId(UUID.randomUUID().toString())
                    .schemaVersion(SCHEMA_VERSION)
                    .occurredAt(Instant.now())
                    .correlationId(correlationId)
                    .organizationId(route == null ? null : route.getOrganizationId())
                    .routeId(route == null ? null : route.getRouteId())
                    .routeName(route == null ? null : route.getName())
                    .configurationVersion(route == null ? null : route.getConfigurationVersion())
                    .requestMethod(request.getMethod())
                    .routePath(request.getRequestURI())
                    .responseStatus(statusCode)
                    .outcome(outcome)
                    .rateLimited(rateLimited)
                    .durationMs(durationMs)
                    .rateLimitLimit(limit > 0 ? String.valueOf(limit) : null)
                    .rateLimitRemaining(limit > 0 ? String.valueOf(remaining) : null)
                    .build();

            accessEventPublisher.publish(event);
        } catch (Exception exception) {
            LOGGER.warn("Could not publish gateway access event for correlationId {}",
                    correlationId, exception);
        }

        return response;
    }

    private URI targetUri(CompiledRoute compiledRoute, GatewayRoute route,
                          HttpServletRequest request) {
        String requestPath = request.getRequestURI();
        String sourcePrefix = compiledRoute.getSourcePathPrefix();

        String remainder = requestPath.length() > sourcePrefix.length()
                ? requestPath.substring(sourcePrefix.length())
                : "";

        String targetPrefix = route.getTargetPathPrefix();
        String targetPath;

        if (remainder.isEmpty()) {
            targetPath = targetPrefix;
        } else if (targetPrefix.endsWith("/") && remainder.startsWith("/")) {
            targetPath = targetPrefix + remainder.substring(1);
        } else if (!targetPrefix.endsWith("/") && !remainder.startsWith("/")) {
            targetPath = targetPrefix + "/" + remainder;
        } else {
            targetPath = targetPrefix + remainder;
        }

        String baseUrl = route.getTargetBaseUrl();
        if (baseUrl.endsWith("/")) {
            baseUrl = baseUrl.substring(0, baseUrl.length() - 1);
        }

        String query = request.getQueryString();
        String uri = baseUrl + targetPath + (query == null || query.isEmpty() ? "" : "?" + query);

        return URI.create(uri);
    }

    private HttpRequest buildTargetRequest(GatewayRoute route, HttpServletRequest request,
                                           URI targetUri, String correlationId, byte[] body) throws IOException {
        Map<String, List<String>> headers = new LinkedHashMap<String, List<String>>();
        Map<String, String> headerNames = new LinkedHashMap<String, String>();

        Enumeration<String> requestHeaderNames = request.getHeaderNames();
        if (requestHeaderNames != null) {
            while (requestHeaderNames.hasMoreElements()) {
                String headerName = requestHeaderNames.nextElement();
                String lowerName = headerName.toLowerCase(Locale.ENGLISH);

                if (REQUEST_HOP_BY_HOP_HEADERS.contains(lowerName)
                        || "x-correlation-id".equals(lowerName)) {
                    continue;
                }

                List<String> values = new ArrayList<String>();
                Enumeration<String> headerValues = request.getHeaders(headerName);
                while (headerValues.hasMoreElements()) {
                    values.add(headerValues.nextElement());
                }

                headers.put(lowerName, values);
                headerNames.put(lowerName, headerName);
            }
        }

        for (HeaderRule rule : route.getHeaderRules()) {
            if (!"REQUEST".equalsIgnoreCase(rule.getDirection())) {
                continue;
            }

            String lowerName = rule.getHeaderName().toLowerCase(Locale.ENGLISH);

            if ("REMOVE".equalsIgnoreCase(rule.getAction())) {
                headers.remove(lowerName);
                headerNames.remove(lowerName);
            } else if ("ADD".equalsIgnoreCase(rule.getAction())) {
                List<String> values = new ArrayList<String>();
                values.add(rule.getHeaderValue());
                headers.put(lowerName, values);
                headerNames.put(lowerName, rule.getHeaderName());
            }
        }

        headers.put("x-correlation-id", List.of(correlationId));
        headerNames.put("x-correlation-id", "X-Correlation-ID");

        HttpRequest.Builder builder = HttpRequest.newBuilder(targetUri);

        int timeoutMs = route.getResponseTimeoutMs() == null ? 30000 : route.getResponseTimeoutMs();
        builder.timeout(Duration.ofMillis(timeoutMs));

        for (Map.Entry<String, List<String>> entry : headers.entrySet()) {
            String name = headerNames.get(entry.getKey());
            for (String value : entry.getValue()) {
                builder.header(name, value);
            }
        }

        if (body == null || body.length == 0) {
            builder.method(request.getMethod(), HttpRequest.BodyPublishers.noBody());
        } else {
            builder.method(request.getMethod(), HttpRequest.BodyPublishers.ofByteArray(body));
        }

        return builder.build();
    }

    private HttpHeaders responseHeaders(HttpResponse<?> targetResponse, GatewayRoute route,
                                        HttpHeaders policyHeaders, String correlationId) {
        HttpHeaders headers = new HttpHeaders();

        policyHeaders.forEach((name, values) -> headers.addAll(name, values));

        for (Map.Entry<String, List<String>> entry : targetResponse.headers().map().entrySet()) {
            String lowerName = entry.getKey().toLowerCase(Locale.ENGLISH);

            if (RESPONSE_HOP_BY_HOP_HEADERS.contains(lowerName)
                    || "x-correlation-id".equals(lowerName)) {
                continue;
            }

            headers.addAll(entry.getKey(), entry.getValue());
        }

        for (HeaderRule rule : route.getHeaderRules()) {
            if (!"RESPONSE".equalsIgnoreCase(rule.getDirection())) {
                continue;
            }

            if ("REMOVE".equalsIgnoreCase(rule.getAction())) {
                headers.remove(rule.getHeaderName());
            } else if ("ADD".equalsIgnoreCase(rule.getAction())) {
                headers.set(rule.getHeaderName(), rule.getHeaderValue());
            }
        }

        headers.set("X-Correlation-ID", correlationId);

        return headers;
    }

    private String correlationId(HttpServletRequest request) {
        String correlationId = request.getHeader("X-Correlation-ID");

        if (correlationId == null || correlationId.trim().isEmpty()) {
            return UUID.randomUUID().toString();
        }
        return correlationId;
    }

    private HttpHeaders rateLimitHeaders(RateLimitResult result) {
        HttpHeaders headers = new HttpHeaders();
        if (result.getLimit() > 0) {
            headers.set("X-RateLimit-Limit", String.valueOf(result.getLimit()));
            headers.set("X-RateLimit-Remaining", String.valueOf(result.getRemaining()));
        }
        return headers;
    }

    private ResponseEntity<byte[]> error(HttpStatus status,
                                         String message,
                                         String correlationId,
                                         HttpHeaders additionalHeaders) {

        GatewayErrorResponse response = new GatewayErrorResponse(status.value(), message,
                correlationId, LocalDateTime.now());

        HttpHeaders headers = additionalHeaders == null ? new HttpHeaders() : additionalHeaders;

        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("X-Correlation-ID", correlationId);

        return ResponseEntity.status(status).headers(headers)
                .body(objectMapper.writeValueAsString(response).getBytes(StandardCharsets.UTF_8));
    }
}
