package com.snapfind.guest.dto;

import java.util.List;

public record SearchResponse(
        String sessionToken,
        List<GuestPhotoDto> matches
) {
}
