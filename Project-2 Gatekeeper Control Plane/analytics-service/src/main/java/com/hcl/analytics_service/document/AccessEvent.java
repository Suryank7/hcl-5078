package com.hcl.analytics_service.document;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.CompoundIndexes;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document(collection = "access_events")
@CompoundIndexes({
        @CompoundIndex(name = "organizationId_occurredAt_idx",
                def = "{'organizationId': 1, 'occurredAt': -1}"),
        @CompoundIndex(name = "organizationId_routeId_occurredAt_idx",
                def = "{'organizationId': 1, 'routeId': 1, 'occurredAt': -1}")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AccessEvent {

    @Id
    private String id;

    @Indexed(unique = true)
    private String eventId;

    private String schemaVersion;
    private Instant occurredAt;
    private String correlationId;
    private Long organizationId;
    private String routeId;
    private String routeName;
    private Long configurationVersion;
    private String requestMethod;
    private String routePath;
    private Integer responseStatus;
    private String outcome;
    private Boolean rateLimited;
    private Long durationMs;
    private String rateLimitLimit;
    private String rateLimitRemaining;
}