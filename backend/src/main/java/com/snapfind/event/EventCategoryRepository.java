package com.snapfind.event;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface EventCategoryRepository extends JpaRepository<EventCategory, UUID> {

    Optional<EventCategory> findByEvent_IdAndNameIgnoreCase(UUID eventId, String name);
}
