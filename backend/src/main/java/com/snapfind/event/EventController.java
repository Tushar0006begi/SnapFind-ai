package com.snapfind.event;

import com.snapfind.event.dto.EventRequest;
import com.snapfind.event.dto.EventResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
@Tag(name = "Events", description = "Admin event management + public event lookup")
public class EventController {

    private final EventService eventService;

    // -------- Admin endpoints (JWT protected — see auth/SecurityConfig.java) --------

    @PostMapping("/admin/events")
    @Operation(summary = "Create a new event")
    public ResponseEntity<EventResponse> createEvent(
            Authentication authentication,
            @Valid @RequestBody EventRequest request) {
        EventResponse created = eventService.createEvent(adminId(authentication), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping("/admin/events")
    @Operation(summary = "List all events for the logged-in admin")
    public ResponseEntity<List<EventResponse>> listEvents(Authentication authentication) {
        return ResponseEntity.ok(eventService.listEventsForAdmin(adminId(authentication)));
    }

    @GetMapping("/admin/events/{id}")
    @Operation(summary = "Get event details by ID")
    public ResponseEntity<EventResponse> getEvent(@PathVariable UUID id) {
        return ResponseEntity.ok(eventService.getEvent(id));
    }

    @PutMapping("/admin/events/{id}")
    @Operation(summary = "Update an existing event")
    public ResponseEntity<EventResponse> updateEvent(
            @PathVariable UUID id, @Valid @RequestBody EventRequest request) {
        return ResponseEntity.ok(eventService.updateEvent(id, request));
    }

    @DeleteMapping("/admin/events/{id}")
    @Operation(summary = "Delete an event")
    public ResponseEntity<Void> deleteEvent(@PathVariable UUID id) {
        eventService.deleteEvent(id);
        return ResponseEntity.noContent().build();
    }

    // -------- Public / guest endpoint --------

    @GetMapping("/events/{customUrl}")
    @Operation(summary = "Look up an event by its public custom URL slug (used by the guest gallery)")
    public ResponseEntity<EventResponse> getEventByCustomUrl(@PathVariable String customUrl) {
        return ResponseEntity.ok(eventService.getEventByCustomUrl(customUrl));
    }

    private UUID adminId(Authentication authentication) {
        return UUID.fromString(authentication.getName());
    }
}
