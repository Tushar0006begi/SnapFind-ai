package com.snapfind.event;

import com.snapfind.common.DuplicateResourceException;
import com.snapfind.common.ResourceNotFoundException;
import com.snapfind.event.dto.EventRequest;
import com.snapfind.event.dto.EventResponse;
import com.snapfind.photo.PhotoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class EventService {

    private final EventRepository eventRepository;
    private final PhotoRepository photoRepository;
    private final QrCodeService qrCodeService;

    @Value("${app.public-base-url}")
    private String publicBaseUrl;

    @Transactional
    public EventResponse createEvent(UUID adminId, EventRequest request) {
        if (eventRepository.existsByCustomUrl(request.customUrl())) {
            throw new DuplicateResourceException("Custom URL '" + request.customUrl() + "' is already taken");
        }

        Event event = Event.builder()
                .adminId(adminId)
                .name(request.name())
                .eventType(request.eventType())
                .description(request.description())
                .coverImageUrl(request.coverImageUrl())
                .customUrl(request.customUrl())
                .eventDate(request.eventDate())
                .expiryDate(request.expiryDate())
                .status(EventStatus.ACTIVE)
                .build();

        if (request.categories() != null) {
            List<EventCategory> categories = request.categories().stream()
                    .map(name -> EventCategory.builder().event(event).name(name).build())
                    .collect(Collectors.toList());
            event.setCategories(categories);
        }

        Event saved = eventRepository.save(event);

        String guestUrl = publicBaseUrl + "/event/" + saved.getCustomUrl();
        String qrPath = qrCodeService.generateAndStore(saved.getCustomUrl(), guestUrl);
        saved.setQrCodeUrl(qrPath);

        return EventResponse.from(eventRepository.save(saved), publicBaseUrl, 0L);
    }

    @Transactional(readOnly = true)
    public EventResponse getEvent(UUID id) {
        Event event = findByIdOrThrow(id);
        long photoCount = photoRepository.countByEventId(event.getId());
        return EventResponse.from(event, publicBaseUrl, photoCount);
    }

    @Transactional(readOnly = true)
    public EventResponse getEventByCustomUrl(String customUrl) {
        Event event = eventRepository.findByCustomUrl(customUrl)
                .orElseThrow(() -> new ResourceNotFoundException("Event not found: " + customUrl));
        long photoCount = photoRepository.countByEventId(event.getId());
        return EventResponse.from(event, publicBaseUrl, photoCount);
    }

    @Transactional(readOnly = true)
    public List<EventResponse> listEventsForAdmin(UUID adminId) {
        return eventRepository.findByAdminIdOrderByCreatedAtDesc(adminId).stream()
                .map(e -> EventResponse.from(e, publicBaseUrl, photoRepository.countByEventId(e.getId())))
                .collect(Collectors.toList());
    }

    @Transactional
    public EventResponse updateEvent(UUID id, EventRequest request) {
        Event event = findByIdOrThrow(id);

        if (!event.getCustomUrl().equals(request.customUrl())
                && eventRepository.existsByCustomUrl(request.customUrl())) {
            throw new DuplicateResourceException("Custom URL '" + request.customUrl() + "' is already taken");
        }

        event.setName(request.name());
        event.setEventType(request.eventType());
        event.setDescription(request.description());
        event.setCoverImageUrl(request.coverImageUrl());
        event.setCustomUrl(request.customUrl());
        event.setEventDate(request.eventDate());
        event.setExpiryDate(request.expiryDate());

        if (request.categories() != null) {
            event.getCategories().clear();
            request.categories().forEach(name ->
                    event.getCategories().add(EventCategory.builder().event(event).name(name).build()));
        }

        long photoCount = photoRepository.countByEventId(event.getId());
        return EventResponse.from(eventRepository.save(event), publicBaseUrl, photoCount);
    }

    @Transactional
    public void deleteEvent(UUID id) {
        Event event = findByIdOrThrow(id);
        eventRepository.delete(event);
    }

    @Transactional
    public void expireOutdatedEvents() {
        LocalDate today = LocalDate.now();
        eventRepository.findAll().stream()
                .filter(e -> e.getStatus() == EventStatus.ACTIVE && e.getExpiryDate().isBefore(today))
                .forEach(e -> e.setStatus(EventStatus.EXPIRED));
    }

    private Event findByIdOrThrow(UUID id) {
        return eventRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Event not found: " + id));
    }
}
