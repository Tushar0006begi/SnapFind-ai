package com.snapfind.event;

import com.snapfind.common.DuplicateResourceException;
import com.snapfind.common.ResourceNotFoundException;
import com.snapfind.event.dto.EventRequest;
import com.snapfind.event.dto.EventResponse;
import com.snapfind.photo.PhotoRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import static org.mockito.Mockito.lenient;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.*;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDate;
import java.util.*;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("EventService Unit Tests")
class EventServiceTest {

    @Mock EventRepository eventRepository;
    @Mock PhotoRepository photoRepository;
    @Mock QrCodeService qrCodeService;

    @InjectMocks EventService eventService;

    private UUID adminId;
    private Event sampleEvent;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(eventService, "publicBaseUrl", "https://snapfind.test");
        adminId = UUID.randomUUID();

        sampleEvent = Event.builder()
                .id(UUID.randomUUID())
                .adminId(adminId)
                .name("Wedding Day")
                .eventType(EventType.WEDDING)
                .customUrl("wedding-day-2024")
                .eventDate(LocalDate.of(2024, 6, 15))
                .expiryDate(LocalDate.of(2024, 7, 15))
                .status(EventStatus.ACTIVE)
                .build();
    }

    private EventRequest buildRequest(String customUrl) {
        return new EventRequest(
                "Wedding Day", EventType.WEDDING, "Description",
                null, customUrl,
                LocalDate.of(2024, 6, 15), LocalDate.of(2024, 7, 15),
                List.of("Ceremony", "Reception")
        );
    }

    // ── createEvent ───────────────────────────────────────────────────────────

    @Test
    @DisplayName("createEvent: success saves event and generates QR code")
    void createEvent_success() {
        when(eventRepository.existsByCustomUrl("wedding-day-2024")).thenReturn(false);
        when(eventRepository.save(any(Event.class))).thenReturn(sampleEvent);
        when(qrCodeService.generateAndStore(anyString(), anyString())).thenReturn("/qr/wedding-day-2024.png");
        // lenient: countByEventId is called only for the second save response
        lenient().when(photoRepository.countByEventId(any())).thenReturn(0L);

        EventResponse resp = eventService.createEvent(adminId, buildRequest("wedding-day-2024"));

        assertThat(resp.name()).isEqualTo("Wedding Day");
        verify(qrCodeService).generateAndStore(eq("wedding-day-2024"), contains("wedding-day-2024"));
        verify(eventRepository, times(2)).save(any(Event.class)); // first save + qr update
    }

    @Test
    @DisplayName("createEvent: duplicate customUrl throws DuplicateResourceException")
    void createEvent_duplicateUrl_throws() {
        when(eventRepository.existsByCustomUrl("taken-url")).thenReturn(true);

        assertThatThrownBy(() -> eventService.createEvent(adminId, buildRequest("taken-url")))
                .isInstanceOf(DuplicateResourceException.class)
                .hasMessageContaining("taken-url");

        verify(eventRepository, never()).save(any());
    }

    // ── getEvent ──────────────────────────────────────────────────────────────

    @Test
    @DisplayName("getEvent: found returns EventResponse")
    void getEvent_found() {
        when(eventRepository.findById(sampleEvent.getId())).thenReturn(Optional.of(sampleEvent));
        when(photoRepository.countByEventId(sampleEvent.getId())).thenReturn(5L);

        EventResponse resp = eventService.getEvent(sampleEvent.getId());

        assertThat(resp.name()).isEqualTo("Wedding Day");
        assertThat(resp.photoCount()).isEqualTo(5L);
    }

    @Test
    @DisplayName("getEvent: not found throws ResourceNotFoundException")
    void getEvent_notFound_throws() {
        UUID missing = UUID.randomUUID();
        when(eventRepository.findById(missing)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> eventService.getEvent(missing))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    // ── getEventByCustomUrl ───────────────────────────────────────────────────

    @Test
    @DisplayName("getEventByCustomUrl: found returns EventResponse")
    void getEventByCustomUrl_found() {
        when(eventRepository.findByCustomUrl("wedding-day-2024")).thenReturn(Optional.of(sampleEvent));
        when(photoRepository.countByEventId(any())).thenReturn(0L);

        EventResponse resp = eventService.getEventByCustomUrl("wedding-day-2024");
        assertThat(resp.customUrl()).isEqualTo("wedding-day-2024");
    }

    @Test
    @DisplayName("getEventByCustomUrl: unknown url throws ResourceNotFoundException")
    void getEventByCustomUrl_notFound_throws() {
        when(eventRepository.findByCustomUrl("missing")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> eventService.getEventByCustomUrl("missing"))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    // ── listEventsForAdmin ────────────────────────────────────────────────────

    @Test
    @DisplayName("listEventsForAdmin: returns all events for admin")
    void listEventsForAdmin_returnsList() {
        when(eventRepository.findByAdminIdOrderByCreatedAtDesc(adminId))
                .thenReturn(List.of(sampleEvent));
        when(photoRepository.countByEventId(any())).thenReturn(2L);

        List<EventResponse> list = eventService.listEventsForAdmin(adminId);
        assertThat(list).hasSize(1);
        assertThat(list.get(0).photoCount()).isEqualTo(2L);
    }

    // ── deleteEvent ───────────────────────────────────────────────────────────

    @Test
    @DisplayName("deleteEvent: found event is deleted")
    void deleteEvent_success() {
        when(eventRepository.findById(sampleEvent.getId())).thenReturn(Optional.of(sampleEvent));

        assertThatCode(() -> eventService.deleteEvent(sampleEvent.getId())).doesNotThrowAnyException();
        verify(eventRepository).delete(sampleEvent);
    }

    @Test
    @DisplayName("deleteEvent: missing event throws ResourceNotFoundException")
    void deleteEvent_notFound_throws() {
        UUID missing = UUID.randomUUID();
        when(eventRepository.findById(missing)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> eventService.deleteEvent(missing))
                .isInstanceOf(ResourceNotFoundException.class);
        verify(eventRepository, never()).delete(any());
    }

    // ── expireOutdatedEvents ──────────────────────────────────────────────────

    @Test
    @DisplayName("expireOutdatedEvents: marks past events as EXPIRED")
    void expireOutdatedEvents_setsExpiredStatus() {
        Event pastEvent = Event.builder()
                .id(UUID.randomUUID())
                .adminId(adminId)
                .name("Old Event")
                .eventType(EventType.WEDDING)
                .customUrl("old-event")
                .eventDate(LocalDate.of(2023, 1, 1))
                .expiryDate(LocalDate.of(2023, 2, 1))
                .status(EventStatus.ACTIVE)
                .build();

        when(eventRepository.findAll()).thenReturn(List.of(pastEvent));

        eventService.expireOutdatedEvents();

        assertThat(pastEvent.getStatus()).isEqualTo(EventStatus.EXPIRED);
    }
}
