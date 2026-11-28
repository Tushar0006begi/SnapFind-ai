package com.snapfind.event;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface EventRepository extends JpaRepository<Event, UUID> {

    Optional<Event> findByCustomUrl(String customUrl);

    boolean existsByCustomUrl(String customUrl);

    java.util.List<Event> findByAdminIdOrderByCreatedAtDesc(UUID adminId);
}
