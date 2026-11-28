package com.snapfind.guest.dto;

import java.util.UUID;

/** Matches the shape the React frontend expects (see frontend/src/api/client.js). */
public record GuestPhotoDto(
        UUID photoId,
        String thumbnailUrl,
        String fullUrl,
        String category,
        double similarity
) {
}
