package com.hcl.api_management_service.service;

import com.hcl.api_management_service.dto.requestDto.HeaderRuleRequest;
import com.hcl.api_management_service.dto.requestDto.RouteRequest;
import com.hcl.api_management_service.dto.requestDto.RouteStatusRequest;
import com.hcl.api_management_service.dto.responseDto.AuditRecordResponse;
import com.hcl.api_management_service.dto.responseDto.RouteResponse;
import com.hcl.api_management_service.dto.responseDto.ApiKeyGrant;
import com.hcl.api_management_service.dto.responseDto.RouteVersionResponse;
import com.hcl.api_management_service.dto.responseDto.TestConnectionResponse;
import com.hcl.api_management_service.entity.ApiRoute;
import com.hcl.api_management_service.entity.ControllerPlaneAuditRecord;
import com.hcl.api_management_service.entity.Organization;
import com.hcl.api_management_service.entity.OrganizationStatus;
import com.hcl.api_management_service.entity.RouteConfigurationVersion;
import com.hcl.api_management_service.entity.RouteHeaderRule;
import com.hcl.api_management_service.exception.ApiException;
import com.hcl.api_management_service.repository.ApiKeyRepository;
import com.hcl.api_management_service.repository.ApiRouteRepository;
import com.hcl.api_management_service.repository.ControlPlaneAuditRecordRepository;
import com.hcl.api_management_service.repository.RouteConfigurationVersionRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class RouteService {

    private static final Logger LOGGER = LoggerFactory.getLogger(RouteService.class);

    private final ApiRouteRepository apiRouteRepository;
    private final ApiKeyRepository apiKeyRepository;
    private final RouteConfigurationVersionRepository versionRepository;
    private final ControlPlaneAuditRecordRepository auditRecordRepository;
    private final TenantContext tenantContext;
    private final AuditService auditService;
    private final ObjectMapper objectMapper;
    private final GatewayConfigurationEventService configurationEventService;
    private final UpstreamPolicy upstreamPolicy;

    public RouteService(ApiRouteRepository apiRouteRepository,
                        ApiKeyRepository apiKeyRepository,
                        RouteConfigurationVersionRepository versionRepository,
                        ControlPlaneAuditRecordRepository auditRecordRepository, TenantContext tenantContext,
                        AuditService auditService, ObjectMapper objectMapper,
                        GatewayConfigurationEventService configurationEventService,
                        UpstreamPolicy upstreamPolicy) {
        this.apiRouteRepository = apiRouteRepository;
        this.apiKeyRepository = apiKeyRepository;
        this.versionRepository = versionRepository;
        this.auditRecordRepository = auditRecordRepository;
        this.tenantContext = tenantContext;
        this.auditService = auditService;
        this.objectMapper = objectMapper;
        this.configurationEventService = configurationEventService;
        this.upstreamPolicy = upstreamPolicy;
    }

    @Transactional
    public RouteResponse create(RouteRequest request) {
        long startedAt = System.nanoTime();

        Organization organization = tenantContext.getOrganization();
        validate(request, organization);

        if(apiRouteRepository.existsByOrganizationIdAndRouteId(organization.getId(), request.getRouteId())) {
            throw new ApiException(HttpStatus.CONFLICT, "Route ID already exists for this organization");
        }

        if(request.isActive()) {
            ensureUniqueActivePath(organization.getId(), request.getPathPattern(), null);
        }

        long nextVersion = versionRepository
                .findAllByOrganizationIdAndRouteIdOrderByVersionNumberDesc(organization.getId(), request.getRouteId())
                .stream()
                .findFirst()
                .map(RouteConfigurationVersion::getVersionNumber)
                .orElse(0L) + 1L;

        ApiRoute route = new ApiRoute();
        route.setOrganization(organization);
        route.setConfigurationVersion(nextVersion);
        route.setCreatedAt(LocalDateTime.now());
        apply(route, request);
        apiRouteRepository.save(route);

        saveVersion(route, "CREATED");

        auditService.record(organization, "CREATE_ROUTE",
                "API_ROUTE", route.getRouteId(), startedAt,
                "Route configuration version " + nextVersion + " created");

        configurationEventService.publish("CREATED", organization.getId(),
                route.getRouteId(), route.getConfigurationVersion());

        return RouteResponse.from(route);
    }

    @Transactional(readOnly = true)
    public List<RouteResponse> findAllForTenant() {
        Organization organization = tenantContext.getOrganization();
        return toResponses(apiRouteRepository.findAllByOrganizationId(organization.getId()));
    }

    @Transactional(readOnly = true)
    public RouteResponse findById(Long id) {
        Organization organization = tenantContext.getOrganization();
        return RouteResponse.from(getOwnedRoute(id, organization.getId()));
    }

    @Transactional
    public RouteResponse update(Long id, RouteRequest request) {
        long startedAt = System.nanoTime();

        Organization organization = tenantContext.getOrganization();
        ApiRoute route = getOwnedRoute(id, organization.getId());

        if(!route.getRouteId().equals(request.getRouteId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "routeId cannot be changed");
        }

        validate(request, organization);

        if(request.isActive()) {
            ensureUniqueActivePath(organization.getId(), request.getPathPattern(), route.getId());
        }

        route.setConfigurationVersion(route.getConfigurationVersion() + 1);

        apply(route, request);

        saveVersion(route, "UPDATED");

        auditService.record(organization, "UPDATE_ROUTE", "API_ROUTE",
                route.getRouteId(), startedAt, "Route configuration version " +
                        route.getConfigurationVersion() + " created");

        configurationEventService.publish("UPDATED", organization.getId(),
                route.getRouteId(), route.getConfigurationVersion());

        return RouteResponse.from(route);
    }

    @Transactional
    public RouteResponse changeStatus(Long id, RouteStatusRequest request) {
        long startedAt = System.nanoTime();

        Organization organization = tenantContext.getOrganization();
        ApiRoute route = getOwnedRoute(id, organization.getId());

        if(request.getActive()) {
            ensureUniqueActivePath(organization.getId(), route.getPathPattern(), route.getId());
        }

        route.setActive(request.getActive());
        route.setConfigurationVersion(route.getConfigurationVersion() + 1);
        route.setUpdatedAt(LocalDateTime.now());

        String changeType = request.getActive() ? "ACTIVATED" : "DEACTIVATED";
        String action = request.getActive() ? "ACTIVATE_ROUTE" : "DEACTIVATE_ROUTE";

        saveVersion(route, changeType);

        auditService.record(organization, action, "API_ROUTE", route.getRouteId(), startedAt,
                "Route configuration version " + route.getConfigurationVersion() + " created");

        configurationEventService.publish(changeType, organization.getId(),
                route.getRouteId(), route.getConfigurationVersion());

        return RouteResponse.from(route);
    }

    @Transactional
    public void delete(Long id) {
        long startedAt = System.nanoTime();

        Organization organization = tenantContext.getOrganization();
        ApiRoute route = getOwnedRoute(id, organization.getId());
        route.setConfigurationVersion(route.getConfigurationVersion() + 1);
        route.setUpdatedAt(LocalDateTime.now());

        saveVersion(route, "DELETED");

        auditService.record(organization, "DELETE_ROUTE", "API_ROUTE", route.getRouteId(), startedAt,
                "Final configuration saved as version " + route.getConfigurationVersion());

        configurationEventService.publish("DELETED", organization.getId(),
                route.getRouteId(), route.getConfigurationVersion());

        apiRouteRepository.delete(route);
    }

    @Transactional(readOnly = true)
    public List<RouteVersionResponse> getVersions(String routeId) {
        Organization organization = tenantContext.getOrganization();

        List<RouteVersionResponse> response = new ArrayList<RouteVersionResponse>();
        List<RouteConfigurationVersion> versions = versionRepository
                .findAllByOrganizationIdAndRouteIdOrderByVersionNumberDesc(organization.getId(), routeId);

        for(RouteConfigurationVersion version : versions) {
            response.add(RouteVersionResponse.from(version));
        }
        return response;
    }

    @Transactional(readOnly = true)
    public List<RouteResponse> findAllActiveForGateway() {
        List<ApiRoute> routes = apiRouteRepository.findAllByActiveTrueAndOrganizationStatus(OrganizationStatus.ACTIVE);
        List<RouteResponse> responses = toResponses(routes);
        for(int i = 0; i < routes.size() && i < responses.size(); i++) {
            ApiRoute route = routes.get(i);
            RouteResponse response = responses.get(i);
            List<ApiKeyGrant> grants = apiKeyRepository
                    .findAllByOrganizationIdAndRouteIdAndRevokedAtIsNull(
                            route.getOrganization().getId(), route.getRouteId())
                    .stream()
                    .map(key -> new ApiKeyGrant(key.getKeyHash(), key.getExpiresAt()))
                    .toList();
            response.setApiKeyGrants(grants);
        }
        return responses;
    }

    private String normalizeAuthMode(String requested, boolean apiKeyRequired) {
        if (requested != null && !requested.isBlank()) {
            return requested.trim().toUpperCase();
        }
        return apiKeyRequired ? "API_KEY" : "NONE";
    }

    private ApiRoute getOwnedRoute(Long id, Long organizationId) {
        return apiRouteRepository.findByIdAndOrganizationId(id, organizationId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Route not found"));
    }

    private void ensureUniqueActivePath(Long organizationId, String pathPattern, Long currentRouteId) {
        List<ApiRoute> activeRoutes = apiRouteRepository
                .findAllByOrganizationIdAndPathPatternAndActiveTrue(organizationId, pathPattern);

        for(ApiRoute other : activeRoutes) {
            if(currentRouteId == null || !other.getId().equals(currentRouteId)) {
                throw new ApiException(HttpStatus.CONFLICT,
                        "Another active route already uses pathPattern " + pathPattern);
            }
        }
    }

    private void apply(ApiRoute route, RouteRequest request) {
        route.setRouteId(request.getRouteId());
        route.setName(request.getName());
        route.setPathPattern(request.getPathPattern());
        route.setTargetBaseUrl(request.getTargetBaseUrl());
        route.setTargetPathPrefix(request.getTargetPathPrefix());
        route.setRequestsPerMinute(request.getRequestsPerMinute());
        route.setResponseTimeoutMs(request.getResponseTimeoutMs());
        route.setIdempotencyEnabled(request.isIdempotencyEnabled());
        route.setApiKeyRequired(request.isApiKeyRequired());
        route.setAuthMode(normalizeAuthMode(request.getAuthMode(), request.isApiKeyRequired()));
        route.setActive(request.isActive());
        route.setUpdatedAt(LocalDateTime.now());
        route.setAllowedMethods(normalizeMethods(request.getAllowedMethods()));

        route.getHeaderRules().clear();
        for(HeaderRuleRequest ruleRequest : request.getHeaderRules()) {
            RouteHeaderRule rule = new RouteHeaderRule();
            rule.setRoute(route);
            rule.setDirection(ruleRequest.getDirection().toUpperCase(Locale.ENGLISH));
            rule.setAction(ruleRequest.getAction().toUpperCase(Locale.ENGLISH));
            rule.setHeaderName(ruleRequest.getHeaderName());
            rule.setHeaderValue(ruleRequest.getHeaderValue());
            rule.setCreatedAt(LocalDateTime.now());
            rule.setUpdatedAt(LocalDateTime.now());
            route.getHeaderRules().add(rule);
        }
    }

    private void validate(RouteRequest request, Organization organization) {
        String tenantPrefix = "/" + organization.getSlug() + "/";

        if(!request.getPathPattern().startsWith(tenantPrefix)) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "pathPattern must start with the tenant prefix " + tenantPrefix);
        }

        if(!request.getTargetPathPrefix().startsWith("/")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "targetPathPrefix must start with /");
        }

        try {
            URI uri = URI.create(request.getTargetBaseUrl());
            if(!"http".equalsIgnoreCase(uri.getScheme()) && !"https".equalsIgnoreCase(uri.getScheme())) {
                throw new IllegalArgumentException();
            }
        }
        catch(IllegalArgumentException exception) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "targetBaseUrl must be a valid HTTP or HTTPS URL");
        }

        upstreamPolicy.validateTarget(request.getTargetBaseUrl());

        normalizeMethods(request.getAllowedMethods());

        for(HeaderRuleRequest rule : request.getHeaderRules()) {
            String direction = rule.getDirection().toUpperCase(Locale.ENGLISH);
            String action = rule.getAction().toUpperCase(Locale.ENGLISH);
            if(!"REQUEST".equals(direction) && !"RESPONSE".equals(direction)) {
                throw new ApiException(HttpStatus.BAD_REQUEST,
                        "Header direction must be REQUEST or RESPONSE");
            }
            if(!"ADD".equals(action) && !"REMOVE".equals(action)) {
                throw new ApiException(HttpStatus.BAD_REQUEST,
                        "Header action must be ADD or REMOVE");
            }
            if("ADD".equals(action) &&
                    (rule.getHeaderValue() == null || rule.getHeaderValue().trim().isEmpty())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "ADD header rules require headerValue");
            }
        }
    }

    private Set<String> normalizeMethods(Set<String> methods) {
        Set<String> normalized = new HashSet<String>();
        for(String method : methods) {
            String value = method.toUpperCase(Locale.ENGLISH);
            try {
                HttpMethod.valueOf(value);
            }
            catch(IllegalArgumentException exception) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Unsupported HTTP method: " + method);
            }
            normalized.add(value);
        }
        return normalized;
    }

    private void saveVersion(ApiRoute route, String changeType) {
        RouteConfigurationVersion version = new RouteConfigurationVersion();
        version.setOrganization(route.getOrganization());
        version.setRouteId(route.getRouteId());
        version.setVersionNumber(route.getConfigurationVersion());
        version.setChangeType(changeType);
        version.setConfigurationSnapshot(objectMapper.writeValueAsString(RouteResponse.from(route)));
        version.setCreatedAt(LocalDateTime.now());
        versionRepository.save(version);
    }

    private List<RouteResponse> toResponses(List<ApiRoute> routes) {
        List<RouteResponse> response = new ArrayList<RouteResponse>();
        for(ApiRoute route : routes) {
            response.add(RouteResponse.from(route));
        }
        return response;
    }

    public TestConnectionResponse testConnection(Long id) {
        long startedAt = System.nanoTime();

        Organization organization = tenantContext.getOrganization();
        ApiRoute route = getOwnedRoute(id, organization.getId());

        String baseUrl = route.getTargetBaseUrl();
        if (baseUrl.endsWith("/")) {
            baseUrl = baseUrl.substring(0, baseUrl.length() - 1);
        }
        String prefix = route.getTargetPathPrefix() == null ? "" : route.getTargetPathPrefix();
        URI uri;
        try {
            uri = URI.create(baseUrl + prefix);
        }
        catch(IllegalArgumentException exception) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "targetBaseUrl must be a valid HTTP or HTTPS URL");
        }

        List<String> violations = upstreamPolicy.evaluate(uri);
        if(!violations.isEmpty() && upstreamPolicy.isEnforce()) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "targetBaseUrl is not allowed by upstream policy: "
                            + String.join("; ", violations));
        }
        if(!violations.isEmpty()) {
            LOGGER.warn("upstream_policy_audit target={} violations=\"{}\" mode=AUDIT action=would_block",
                    uri, String.join("; ", violations));
        }

        int timeoutMs = route.getResponseTimeoutMs() == null ? 5000 : route.getResponseTimeoutMs();
        if(timeoutMs < 100) {
            timeoutMs = 100;
        }

        HttpClient client = HttpClient.newBuilder()
                .connectTimeout(Duration.ofMillis(Math.min(timeoutMs, 5000)))
                .followRedirects(HttpClient.Redirect.NEVER)
                .build();
        HttpRequest request = HttpRequest.newBuilder(uri)
                .timeout(Duration.ofMillis(timeoutMs))
                .header("User-Agent", "Gatekeeper-Test-Connection")
                .GET()
                .build();

        String policyMode = upstreamPolicy.isEnforce() ? "ENFORCE" : "AUDIT";
        TestConnectionResponse response;
        try {
            HttpResponse<Void> targetResponse = client.send(request,
                    HttpResponse.BodyHandlers.discarding());
            long durationMs = (System.nanoTime() - startedAt) / 1_000_000;
            response = new TestConnectionResponse(true, targetResponse.statusCode(),
                    durationMs, "Upstream responded with HTTP " + targetResponse.statusCode(),
                    violations, policyMode);
        }
        catch(HttpTimeoutException exception) {
            long durationMs = (System.nanoTime() - startedAt) / 1_000_000;
            response = new TestConnectionResponse(false, null, durationMs,
                    "Upstream did not respond within " + timeoutMs + " ms",
                    violations, policyMode);
        }
        catch(InterruptedException exception) {
            Thread.currentThread().interrupt();
            long durationMs = (System.nanoTime() - startedAt) / 1_000_000;
            response = new TestConnectionResponse(false, null, durationMs,
                    "Test connection was interrupted", violations, policyMode);
        }
        catch(Exception exception) {
            long durationMs = (System.nanoTime() - startedAt) / 1_000_000;
            response = new TestConnectionResponse(false, null, durationMs,
                    "Could not connect to upstream", violations, policyMode);
        }

        auditService.record(organization, "TEST_ROUTE_CONNECTION", "API_ROUTE",
                route.getRouteId(), startedAt,
                response.isReachable()
                        ? "Upstream responded with HTTP " + response.getStatusCode()
                        : response.getMessage());

        return response;
    }

    @Transactional(readOnly = true)
    public List<AuditRecordResponse> getAuditRecords() {
        Organization organization = tenantContext.getOrganization();

        List<AuditRecordResponse> response = new ArrayList<AuditRecordResponse>();

        List<ControllerPlaneAuditRecord> records = auditRecordRepository
                .findAllByOrganizationIdOrderByCreatedAtDesc(organization.getId());

        for(ControllerPlaneAuditRecord record : records) {
            response.add(AuditRecordResponse.from(record));
        }
        return response;
    }
}