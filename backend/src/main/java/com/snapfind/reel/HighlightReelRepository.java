package com.snapfind.reel;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface HighlightReelRepository extends JpaRepository<HighlightReel, UUID> {

    List<HighlightReel> findByGuestSessionIdOrderByCreatedAtDesc(UUID guestSessionId);
}
