package com.hcl.analytics_service.repository;

import com.hcl.analytics_service.document.AccessEvent;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface AccessEventRepository extends MongoRepository<AccessEvent, String> {

    boolean existsByEventId(String eventId);

    java.util.Optional<AccessEvent> findByEventId(String eventId);
}
