package com.hcl.analytics_service.service;

import com.hcl.analytics_service.document.AccessEvent;
import com.hcl.analytics_service.dto.dtoResponse.OrganizationAnalyticsResponse;
import com.hcl.analytics_service.dto.dtoResponse.RouteAnalyticsResponse;
import com.hcl.analytics_service.dto.dtoResponse.StatusCodeCountResponse;
import com.hcl.analytics_service.dto.dtoResponse.SummaryResponse;
import com.hcl.analytics_service.dto.dtoResponse.TimeSeriesPointResponse;
import com.hcl.analytics_service.repository.AccessEventRepository;
import org.bson.Document;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.data.mongodb.core.aggregation.AggregationOperation;
import org.springframework.data.mongodb.core.aggregation.AggregationOperationContext;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;

@Service
public class AnalyticsService {

    private static final String COLLECTION = "access_events";

    private final MongoTemplate mongoTemplate;
    private final AccessEventRepository accessEventRepository;

    public AnalyticsService(MongoTemplate mongoTemplate, AccessEventRepository accessEventRepository) {
        this.mongoTemplate = mongoTemplate;
        this.accessEventRepository = accessEventRepository;
    }

    /**
     * Returns the effective response status, preferring responseStatus (new schema)
     * and falling back to statusCode (old schema) for backward compatibility.
     */
    private Document responseStatusExpr() {
        return new Document("$ifNull", List.of("$responseStatus", "$statusCode"));
    }

    public SummaryResponse getSummary(Long organizationId, Instant from, Instant to) {
        TimeRange range = resolveRange(from, to);

        Document group = new Document("_id", null)
                .append("totalRequests", sum(1))
                .append("successRequests", sum(condition(
                        statusCodeBetweenExpr(200, 400), 1, 0)))
                .append("clientErrorRequests", sum(condition(
                        statusCodeBetweenExpr(400, 500), 1, 0)))
                .append("serverErrorRequests", sum(condition(
                        statusCodeBetweenExpr(500, 600), 1, 0)))
                .append("rateLimitedRequests", sum(condition(
                        new Document("$eq", List.of("$rateLimited", true)), 1, 0)))
                .append("averageLatencyMs", new Document("$avg", "$durationMs"));

        List<Document> results = runAggregation(
                tenantCriteria(organizationId, range), stage("$group", group));

        if (results.isEmpty()) {
            return new SummaryResponse(0L, 0L, 0L, 0L, 0L, 0L, 0.0, 0.0, 0.0);
        }

        Document result = results.get(0);

        long total = longValue(result, "totalRequests");
        long success = longValue(result, "successRequests");
        long clientErrors = longValue(result, "clientErrorRequests");
        long serverErrors = longValue(result, "serverErrorRequests");
        long failed = clientErrors + serverErrors;
        long rateLimited = longValue(result, "rateLimitedRequests");
        double avgLatency = doubleValue(result, "averageLatencyMs");
        double successRate = total > 0 ? (success * 100.0 / total) : 0.0;
        double errorRate = total > 0 ? (failed * 100.0 / total) : 0.0;

        return new SummaryResponse(total, success, failed, clientErrors, serverErrors,
                rateLimited, avgLatency, successRate, errorRate);
    }

    public List<RouteAnalyticsResponse> getRouteAnalytics(Long organizationId, Instant from,
                                                          Instant to) {
        TimeRange range = resolveRange(from, to);

        Document group = new Document("_id", "$routeId")
                .append("totalRequests", sum(1))
                .append("averageLatencyMs", new Document("$avg", "$durationMs"));

        Aggregation aggregation = Aggregation.newAggregation(
                Aggregation.match(tenantCriteria(organizationId, range)),
                stage("$group", group),
                stage("$sort", new Document("totalRequests", -1)));

        List<RouteAnalyticsResponse> responses = new ArrayList<RouteAnalyticsResponse>();

        for (Document result : aggregate(aggregation)) {
            responses.add(new RouteAnalyticsResponse(
                    result.getString("_id"),
                    longValue(result, "totalRequests"),
                    doubleValue(result, "averageLatencyMs")));
        }

        return responses;
    }

    public List<StatusCodeCountResponse> getStatusCodeCounts(Long organizationId, Instant from,
                                                             Instant to) {
        TimeRange range = resolveRange(from, to);

        Document group = new Document("_id", responseStatusExpr())
                .append("count", sum(1));

        Aggregation aggregation = Aggregation.newAggregation(
                Aggregation.match(tenantCriteria(organizationId, range)),
                stage("$group", group),
                stage("$sort", new Document("_id", 1)));

        List<StatusCodeCountResponse> responses = new ArrayList<StatusCodeCountResponse>();

        for (Document result : aggregate(aggregation)) {
            Number statusCode = result.get("_id") instanceof Number number
                    ? number : null;

            if (statusCode != null) {
                responses.add(new StatusCodeCountResponse(statusCode.intValue(),
                        longValue(result, "count")));
            }
        }

        return responses;
    }

    public List<TimeSeriesPointResponse> getTimeSeries(Long organizationId, Instant from,
                                                       Instant to, String interval) {
        TimeRange range = resolveRange(from, to);

        String unit = interval == null || interval.isBlank()
                ? "hour" : interval.toLowerCase(Locale.ENGLISH);

        if (!"hour".equals(unit) && !"day".equals(unit)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "interval must be hour or day");
        }

        Document dateTrunc = new Document("$dateTrunc",
                new Document("date", "$occurredAt").append("unit", unit));

        Document group = new Document("_id", dateTrunc)
                .append("count", sum(1));

        Aggregation aggregation = Aggregation.newAggregation(
                Aggregation.match(tenantCriteria(organizationId, range)),
                stage("$group", group),
                stage("$sort", new Document("_id", 1)));

        List<TimeSeriesPointResponse> responses = new ArrayList<TimeSeriesPointResponse>();

        for (Document result : aggregate(aggregation)) {
            Instant bucket = toInstant(result.get("_id"));

            if (bucket != null) {
                responses.add(new TimeSeriesPointResponse(bucket,
                        longValue(result, "count")));
            }
        }

        return responses;
    }

    public List<OrganizationAnalyticsResponse> getOrganizationAnalytics(Instant from,
                                                                         Instant to) {
        TimeRange range = resolveRange(from, to);

        Criteria criteria = Criteria.where("occurredAt").gte(range.from()).lte(range.to())
                .and("organizationId").exists(true).ne(null);

        Document group = new Document("_id", "$organizationId")
                .append("totalRequests", sum(1))
                .append("successRequests", sum(condition(
                        statusCodeBetweenExpr(200, 400), 1, 0)))
                .append("clientErrorRequests", sum(condition(
                        statusCodeBetweenExpr(400, 500), 1, 0)))
                .append("serverErrorRequests", sum(condition(
                        statusCodeBetweenExpr(500, 600), 1, 0)))
                .append("rateLimitedRequests", sum(condition(
                        new Document("$eq", List.of("$rateLimited", true)), 1, 0)))
                .append("averageLatencyMs", new Document("$avg", "$durationMs"));

        Aggregation aggregation = Aggregation.newAggregation(
                Aggregation.match(criteria),
                stage("$group", group),
                stage("$sort", new Document("_id", 1)));

        List<OrganizationAnalyticsResponse> responses =
                new ArrayList<OrganizationAnalyticsResponse>();

        for (Document result : aggregate(aggregation)) {
            Number organizationId = result.get("_id") instanceof Number number
                    ? number : null;

            if (organizationId != null) {
                responses.add(new OrganizationAnalyticsResponse(
                        organizationId.longValue(),
                        longValue(result, "totalRequests"),
                        longValue(result, "successRequests"),
                        longValue(result, "clientErrorRequests"),
                        longValue(result, "serverErrorRequests"),
                        longValue(result, "rateLimitedRequests"),
                        doubleValue(result, "averageLatencyMs")));
            }
        }

        return responses;
    }

    public Page<AccessEvent> getRequests(Long organizationId, Instant from, Instant to,
                                        String routeId, String method, Integer status,
                                        String outcome, Boolean rateLimited,
                                        int page, int size) {
        TimeRange range = resolveRange(from, to);

        Criteria criteria = Criteria.where("organizationId").is(organizationId)
                .and("occurredAt").gte(range.from()).lte(range.to());

        if (routeId != null && !routeId.isBlank()) {
            criteria = criteria.and("routeId").is(routeId);
        }
        if (method != null && !method.isBlank()) {
            criteria = criteria.and("requestMethod").is(method.toUpperCase());
        }
        if (status != null) {
            criteria = criteria.and("responseStatus").is(status);
        }
        if (outcome != null && !outcome.isBlank()) {
            criteria = criteria.and("outcome").is(outcome);
        }
        if (rateLimited != null) {
            criteria = criteria.and("rateLimited").is(rateLimited);
        }

        Pageable pageable = PageRequest.of(page, size,
                Sort.by(Sort.Direction.DESC, "occurredAt"));

        Query query = new Query(criteria).with(pageable);
        List<AccessEvent> content = mongoTemplate.find(query, AccessEvent.class, COLLECTION);
        long total = mongoTemplate.count(new Query(criteria), AccessEvent.class, COLLECTION);

        return new PageImpl<AccessEvent>(content, pageable, total);
    }

    public AccessEvent getRequestDetails(Long organizationId, String eventId) {
        AccessEvent event = accessEventRepository.findByEventId(eventId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Access event not found"));

        if (organizationId != null && !organizationId.equals(event.getOrganizationId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Access to this event is not allowed");
        }

        return event;
    }

    private TimeRange resolveRange(Instant from, Instant to) {
        Instant end = to == null ? Instant.now() : to;
        Instant start = from == null ? end.minus(Duration.ofHours(24)) : from;

        if (start.isAfter(end)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "from must be before or equal to to");
        }

        return new TimeRange(start, end);
    }

    private Criteria tenantCriteria(Long organizationId, TimeRange range) {
        return Criteria.where("organizationId").is(organizationId)
                .and("occurredAt").gte(range.from()).lte(range.to());
    }

    private Document statusCodeBetweenExpr(int lowerInclusive, int upperExclusive) {
        Document expr = responseStatusExpr();
        return new Document("$and", List.of(
                new Document("$gte", List.of(expr, lowerInclusive)),
                new Document("$lt", List.of(expr, upperExclusive))
        ));
    }

    private Document sum(Object expression) {
        return new Document("$sum", expression);
    }

    private Document condition(Document condition, Object thenValue, Object otherwiseValue) {
        return new Document("$cond", List.of(condition, thenValue, otherwiseValue));
    }

    private AggregationOperation stage(String operator, Document body) {
        return new AggregationOperation() {
            @Override
            public Document toDocument(AggregationOperationContext context) {
                return new Document(operator, body);
            }
        };
    }

    private List<Document> runAggregation(Criteria criteria, AggregationOperation groupStage) {
        return aggregate(Aggregation.newAggregation(Aggregation.match(criteria), groupStage));
    }

    private List<Document> aggregate(Aggregation aggregation) {
        return mongoTemplate.aggregate(aggregation, COLLECTION, Document.class)
                .getMappedResults();
    }

    private long longValue(Document document, String key) {
        Object value = document.get(key);
        return value instanceof Number number ? number.longValue() : 0L;
    }

    private double doubleValue(Document document, String key) {
        Object value = document.get(key);
        if (value instanceof Number number) {
            return Math.round(number.doubleValue() * 100.0) / 100.0;
        }
        return 0.0;
    }

    private Instant toInstant(Object value) {
        if (value instanceof Date date) {
            return date.toInstant();
        }
        if (value instanceof Instant instant) {
            return instant;
        }
        return null;
    }

    private record TimeRange(Instant from, Instant to) {
    }
}
