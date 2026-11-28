package com.snapfind.photo;

import com.snapfind.analytics.AnalyticsService;
import com.snapfind.event.EventRepository;
import com.snapfind.face.AiServiceClient;
import com.snapfind.face.AiServiceDtos;
import com.snapfind.face.Face;
import com.snapfind.face.FaceRepository;
import com.snapfind.guest.GuestPhotoMatch;
import com.snapfind.guest.GuestPhotoMatchRepository;
import com.snapfind.guest.GuestSession;
import com.snapfind.guest.GuestSessionRepository;
import com.snapfind.notification.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Runs face detection/embedding for one photo on the `aiProcessingExecutor`
 * pool (see config/AsyncConfig.java) instead of the HTTP request thread, so
 * a folder upload of thousands of photos returns immediately with
 * PENDING/PROCESSING photos, and processing finishes in the background.
 * Poll GET /api/admin/events/{id}/photos/stats to watch it complete.
 *
 * Also implements Phase 8 (notifications): each detected face is checked
 * against the event's "guests" FAISS pool (opted-in guests' stored
 * selfies) by the AI service; any match here means "this new photo has
 * someone who asked to be notified" -> create the GuestPhotoMatch and fire
 * a notification.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class PhotoProcessingService {

    private final PhotoRepository photoRepository;
    private final FaceRepository faceRepository;
    private final AiServiceClient aiServiceClient;
    private final AnalyticsService analyticsService;
    private final GuestSessionRepository guestSessionRepository;
    private final GuestPhotoMatchRepository guestPhotoMatchRepository;
    private final NotificationService notificationService;
    private final EventRepository eventRepository;

    @Async("aiProcessingExecutor")
    public void processAsync(UUID eventId, UUID photoId, byte[] fileBytes, String filename) {
        try {
            process(eventId, photoId, fileBytes, filename);
        } catch (Exception e) {
            log.error("Async face processing failed for photo {}", photoId, e);
            markFailed(photoId);
        }
    }

    @Transactional
    public void process(UUID eventId, UUID photoId, byte[] fileBytes, String filename) {
        Photo photo = photoRepository.findById(photoId).orElse(null);
        if (photo == null) {
            log.warn("Photo {} no longer exists, skipping AI processing", photoId);
            return;
        }

        AiServiceDtos.DetectFacesResponse detected =
                aiServiceClient.detectAndIndexFaces(eventId, photoId, fileBytes, filename);

        List<Face> faces = detected.faces().stream()
                .map(f -> Face.builder()
                        .photoId(photoId)
                        .eventId(eventId)
                        .vectorRefId(f.vectorRefId())
                        .bboxX(f.bbox().x())
                        .bboxY(f.bbox().y())
                        .bboxWidth(f.bbox().width())
                        .bboxHeight(f.bbox().height())
                        .detectionConfidence(BigDecimal.valueOf(f.detectionConfidence()))
                        .build())
                .toList();
        faceRepository.saveAll(faces);

        photo.setProcessingStatus(ProcessingStatus.DONE);
        photoRepository.save(photo);

        notifyMatchedGuests(eventId, photo, detected);

        analyticsService.recordPhotoProcessed(eventId, photoId, faces.size());
        log.info("photo_id={} event_id={} faces_found={}", photoId, eventId, faces.size());
    }

    /** Phase 8: any face in this photo that matched an opted-in guest's selfie triggers their notification. */
    private void notifyMatchedGuests(UUID eventId, Photo photo, AiServiceDtos.DetectFacesResponse detected) {
        Map<UUID, Integer> newPhotoCountBySession = new HashMap<>();

        for (AiServiceDtos.DetectedFaceDto face : detected.faces()) {
            for (AiServiceDtos.GuestMatchDto guestMatch : face.guestMatches()) {
                guestSessionRepository.findBySelfieVectorRefId(guestMatch.guestVectorRefId()).ifPresent(session -> {
                    if (!session.isNotifyOptIn()) return;
                    if (guestPhotoMatchRepository.existsByGuestSessionIdAndPhotoId(session.getId(), photo.getId())) return;

                    guestPhotoMatchRepository.save(GuestPhotoMatch.builder()
                            .guestSessionId(session.getId())
                            .photoId(photo.getId())
                            .similarityScore(BigDecimal.valueOf(guestMatch.similarityScore()))
                            .build());

                    newPhotoCountBySession.merge(session.getId(), 1, Integer::sum);
                });
            }
        }

        if (newPhotoCountBySession.isEmpty()) return;

        eventRepository.findById(eventId).ifPresent(event ->
                newPhotoCountBySession.forEach((sessionId, count) ->
                        guestSessionRepository.findById(sessionId).ifPresent(session ->
                                notificationService.notifyNewPhoto(session, event.getCustomUrl(), count))));
    }

    @Transactional
    void markFailed(UUID photoId) {
        photoRepository.findById(photoId).ifPresent(p -> {
            p.setProcessingStatus(ProcessingStatus.FAILED);
            photoRepository.save(p);
        });
    }
}
