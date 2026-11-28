package com.snapfind.analytics;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.UUID;

public interface AnalyticsEventRepository extends JpaRepository<AnalyticsEvent, UUID> {

    long countByEventIdAndEventAction(UUID eventId, AnalyticsAction action);

    @Query("select count(distinct a.guestSessionId) from AnalyticsEvent a where a.eventId = :eventId and a.eventAction = 'SEARCH'")
    long countDistinctGuestsByEventId(@Param("eventId") UUID eventId);

    org.springframework.data.domain.Page<AnalyticsEvent> findByEventIdAndEventActionOrderByCreatedAtDesc(
            UUID eventId, AnalyticsAction action, org.springframework.data.domain.Pageable pageable);
}
