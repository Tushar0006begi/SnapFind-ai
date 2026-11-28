package com.snapfind.guest;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface GuestSessionRepository extends JpaRepository<GuestSession, UUID> {

    Optional<GuestSession> findBySessionToken(String sessionToken);

    Optional<GuestSession> findBySelfieVectorRefId(String selfieVectorRefId);

    long countByEventId(UUID eventId);
}
