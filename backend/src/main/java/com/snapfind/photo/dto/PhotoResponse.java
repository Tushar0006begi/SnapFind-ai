package com.snapfind.photo.dto;

import com.snapfind.photo.Photo;
import com.snapfind.photo.ProcessingStatus;
import com.snapfind.storage.SignedUrlService;

import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.UUID;

public record PhotoResponse(
        UUID id,
        UUID eventId,
        String category,
        String thumbnailUrl,
        String fullUrl,
        Integer width,
        Integer height,
        ProcessingStatus processingStatus,
        OffsetDateTime uploadedAt
) {
    /** Admin views get a longer-lived signed URL (they're already behind JWT auth). */
    private static final Duration ADMIN_URL_TTL = Duration.ofHours(12);

    public static PhotoResponse from(Photo photo, SignedUrlService signedUrlService) {
        String thumbKey = photo.getThumbnailStorageKey() != null ? photo.getThumbnailStorageKey() : photo.getStorageKey();
        return new PhotoResponse(
                photo.getId(),
                photo.getEvent().getId(),
                photo.getCategory() != null ? photo.getCategory().getName() : null,
                signedUrlService.sign(thumbKey, ADMIN_URL_TTL),
                signedUrlService.sign(photo.getStorageKey(), ADMIN_URL_TTL),
                photo.getWidth(),
                photo.getHeight(),
                photo.getProcessingStatus(),
                photo.getUploadedAt()
        );
    }
}
