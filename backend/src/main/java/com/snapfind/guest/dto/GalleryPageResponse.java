package com.snapfind.guest.dto;

import java.util.List;

public record GalleryPageResponse(
        List<GuestPhotoDto> photos,
        String nextCursor  // null when there are no more pages
) {
}
