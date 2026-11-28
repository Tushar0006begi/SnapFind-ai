package com.snapfind.event.dto;

import com.snapfind.event.EventType;
import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;

public record EventRequest(

        @NotBlank(message = "Event name is required")
        @Size(max = 200)
        String name,

        @NotNull(message = "Event type is required")
        EventType eventType,

        @Size(max = 2000)
        String description,

        String coverImageUrl,

        @NotBlank(message = "Custom URL slug is required")
        @Size(max = 100)
        String customUrl,

        @NotNull(message = "Event date is required")
        LocalDate eventDate,

        @NotNull(message = "Expiry date is required")
        @Future(message = "Expiry date must be in the future")
        LocalDate expiryDate,

        List<String> categories
) {
}
