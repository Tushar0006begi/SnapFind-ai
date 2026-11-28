package com.snapfind.event.dto;

import com.snapfind.event.Event;
import com.snapfind.event.EventStatus;
import com.snapfind.event.EventType;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

public record EventResponse(
        UUID id,
        String name,
        EventType eventType,
        String description,
        String coverImageUrl,
        String customUrl,
        String guestUrl,
        LocalDate eventDate,
        LocalDate expiryDate,
        String qrCodeUrl,
        EventStatus status,
        List<String> categories,
        Long photoCount,
        OffsetDateTime createdAt
) {
    public static EventResponse from(Event event, String publicBaseUrl, long photoCount) {
        return new EventResponse(
                event.getId(),
                event.getName(),
                event.getEventType(),
                event.getDescription(),
                event.getCoverImageUrl(),
                event.getCustomUrl(),
                publicBaseUrl + "/event/" + event.getCustomUrl(),
                event.getEventDate(),
                event.getExpiryDate(),
                publicBaseUrl + "/api/events/" + event.getCustomUrl() + "/qr",
                event.getStatus(),
                event.getCategories().stream().map(c -> c.getName()).collect(Collectors.toList()),
                photoCount,
                event.getCreatedAt()
        );
    }

    public static EventResponse from(Event event, String publicBaseUrl) {
        return from(event, publicBaseUrl, 0L);
    }
}
