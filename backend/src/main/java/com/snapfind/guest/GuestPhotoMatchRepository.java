package com.snapfind.guest;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface GuestPhotoMatchRepository extends JpaRepository<GuestPhotoMatch, UUID> {

    Page<GuestPhotoMatch> findByGuestSessionIdOrderBySimilarityScoreDesc(UUID guestSessionId, Pageable pageable);

    boolean existsByGuestSessionIdAndPhotoId(UUID guestSessionId, UUID photoId);

    List<GuestPhotoMatch> findByGuestSessionId(UUID guestSessionId);
}
