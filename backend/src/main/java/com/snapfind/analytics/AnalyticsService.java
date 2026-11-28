package com.snapfind.analytics;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.UUID;

/**
 * Thin write-side wrapper around `analytics_events`. Kept intentionally
 * simple (no batching/async) since these are low-volume, non-blocking
 * writes; move to an async/queued writer if search or download volume ever
 * makes this a bottleneck.
 */
@Service
@RequiredArgsConstructor
public class AnalyticsService {

    private final AnalyticsEventRepository repository;

    @Transactional
    public void recordPhotoProcessed(UUID eventId, UUID photoId, int facesFound) {
        save(eventId, null, AnalyticsAction.PHOTO_PROCESSED, Map.of("photoId", photoId.toString(), "facesFound", facesFound));
    }

    @Transactional
    public void recordSearch(UUID eventId, UUID guestSessionId, int matchCount) {
        save(eventId, guestSessionId, AnalyticsAction.SEARCH, Map.of("matchCount", matchCount));
    }

    @Transactional
    public void recordDownload(UUID eventId, UUID guestSessionId, boolean isZip, int photoCount) {
        save(eventId, guestSessionId,
                isZip ? AnalyticsAction.DOWNLOAD_ZIP : AnalyticsAction.DOWNLOAD_SINGLE,
                Map.of("photoCount", photoCount));
    }

    @Transactional
    public void recordNotificationSent(UUID eventId, UUID guestSessionId, int newPhotoCount) {
        save(eventId, guestSessionId, AnalyticsAction.NOTIFICATION_SENT, Map.of("newPhotoCount", newPhotoCount));
    }

    private void save(UUID eventId, UUID guestSessionId, AnalyticsAction action, Map<String, Object> metadata) {
        repository.save(AnalyticsEvent.builder()
                .eventId(eventId)
                .guestSessionId(guestSessionId)
                .eventAction(action)
                .metadata(metadata)
                .build());
    }
}
