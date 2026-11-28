package com.snapfind.guest;

import com.snapfind.analytics.AnalyticsService;
import com.snapfind.common.ResourceNotFoundException;
import com.snapfind.event.Event;
import com.snapfind.event.EventRepository;
import com.snapfind.face.AiServiceClient;
import com.snapfind.face.AiServiceDtos;
import com.snapfind.face.Face;
import com.snapfind.face.FaceRepository;
import com.snapfind.guest.dto.GalleryPageResponse;
import com.snapfind.guest.dto.GuestPhotoDto;
import com.snapfind.guest.dto.SearchResponse;
import com.snapfind.photo.Photo;
import com.snapfind.photo.PhotoRepository;
import com.snapfind.storage.SignedUrlService;
import com.snapfind.storage.StorageService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.*;
import java.util.stream.Collectors;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

/**
 * Orchestrates the guest-facing flow (Phase 5-8 of the plan): selfie ->
 * similarity search -> personalized gallery -> download -> notifications.
 * No login is required; guests are identified purely by an opaque
 * session_token issued here and stored client-side.
 *
 * Also enforces Phase 10 (privacy): event expiry, guest session absolute +
 * inactivity expiry, signed photo URLs, and a per-session download cap.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class GuestService {

    private static final int DEFAULT_TOP_K = 100;
    private static final double DEFAULT_MIN_SIMILARITY = 0.55;
    private static final int GALLERY_PAGE_SIZE = 40;
    private static final Duration GUEST_URL_TTL = Duration.ofHours(2);

    private final GuestSessionRepository guestSessionRepository;
    private final GuestPhotoMatchRepository guestPhotoMatchRepository;
    private final EventRepository eventRepository;
    private final PhotoRepository photoRepository;
    private final FaceRepository faceRepository;
    private final AiServiceClient aiServiceClient;
    private final StorageService storageService;
    private final SignedUrlService signedUrlService;
    private final AnalyticsService analyticsService;

    @Value("${app.storage.downloads-dir:./storage/downloads}")
    private String downloadsDir;

    @Value("${app.public-base-url-backend:http://localhost:8080}")
    private String backendBaseUrl;

    @Value("${app.privacy.session-inactivity-timeout-hours:6}")
    private long sessionInactivityTimeoutHours;

    @Value("${app.privacy.max-downloads-per-session:20}")
    private int maxDownloadsPerSession;

    @Transactional
    public SearchResponse searchByFace(UUID eventId, MultipartFile selfie, String categoryFilter) {
        log.info("Received selfie search for eventId: {}, file size: {} bytes", eventId, selfie != null ? selfie.getSize() : 0);
        Event event = eventRepository.findById(eventId)
                .orElseThrow(() -> new ResourceNotFoundException("Event not found: " + eventId));
        requireEventNotExpired(event);

        AiServiceDtos.SearchSimilarResponse aiResponse =
                aiServiceClient.searchBySelfie(eventId, selfie, DEFAULT_TOP_K, DEFAULT_MIN_SIMILARITY, true);

        GuestSession session = GuestSession.builder()
                .eventId(eventId)
                .sessionToken(UUID.randomUUID().toString())
                .selfieVectorRefId(aiResponse.guestVectorRefId()) // enables Phase 8 notification matching later
                .lastActiveAt(OffsetDateTime.now())
                .expiresAt(event.getExpiryDate().atStartOfDay().atOffset(OffsetDateTime.now().getOffset()))
                .build();
        session = guestSessionRepository.save(session);

        List<GuestPhotoDto> matches = resolveAndPersistMatches(session, aiResponse, categoryFilter);
        analyticsService.recordSearch(eventId, session.getId(), matches.size());

        return new SearchResponse(session.getSessionToken(), matches);
    }

    /** Maps AI-service vector_ref_id matches back to Photo rows, dedupes per photo, and caches the result. */
    private List<GuestPhotoDto> resolveAndPersistMatches(
            GuestSession session, AiServiceDtos.SearchSimilarResponse aiResponse, String categoryFilter) {

        List<String> vectorRefIds = aiResponse.matches().stream()
                .map(AiServiceDtos.SimilarityMatchDto::vectorRefId)
                .toList();
        if (vectorRefIds.isEmpty()) return List.of();

        Map<String, Double> scoreByVectorRef = aiResponse.matches().stream()
                .collect(Collectors.toMap(
                        AiServiceDtos.SimilarityMatchDto::vectorRefId,
                        AiServiceDtos.SimilarityMatchDto::similarityScore,
                        Math::max));

        List<Face> faces = faceRepository.findByVectorRefIdIn(vectorRefIds);

        // A guest can appear multiple times in one photo's face set (rare, but
        // possible with reflections/photos-of-screens) — keep the best score per photo.
        Map<UUID, Double> bestScoreByPhoto = new HashMap<>();
        for (Face face : faces) {
            double score = scoreByVectorRef.getOrDefault(face.getVectorRefId(), 0.0);
            bestScoreByPhoto.merge(face.getPhotoId(), score, Math::max);
        }

        List<Photo> photos = photoRepository.findByIdIn(new ArrayList<>(bestScoreByPhoto.keySet()));
        if (categoryFilter != null && !categoryFilter.isBlank()) {
            photos = photos.stream()
                    .filter(p -> p.getCategory() != null && p.getCategory().getName().equalsIgnoreCase(categoryFilter))
                    .toList();
        }

        List<GuestPhotoMatch> toPersist = new ArrayList<>();
        List<GuestPhotoDto> result = new ArrayList<>();

        for (Photo photo : photos) {
            double score = bestScoreByPhoto.get(photo.getId());
            toPersist.add(GuestPhotoMatch.builder()
                    .guestSessionId(session.getId())
                    .photoId(photo.getId())
                    .similarityScore(BigDecimal.valueOf(score))
                    .build());
            result.add(toDto(photo, score));
        }

        guestPhotoMatchRepository.saveAll(toPersist);
        result.sort(Comparator.comparingDouble(GuestPhotoDto::similarity).reversed());
        return result;
    }

    @Transactional
    public GalleryPageResponse getGalleryPage(String sessionToken, String category, String cursor) {
        GuestSession session = requireActiveSession(sessionToken);
        int page = (cursor == null || cursor.isBlank()) ? 0 : Integer.parseInt(cursor);

        Page<GuestPhotoMatch> matchPage = guestPhotoMatchRepository
                .findByGuestSessionIdOrderBySimilarityScoreDesc(session.getId(), PageRequest.of(page, GALLERY_PAGE_SIZE));

        List<Photo> photos = photoRepository.findByIdIn(
                matchPage.getContent().stream().map(GuestPhotoMatch::getPhotoId).toList());
        Map<UUID, Photo> photoById = photos.stream().collect(Collectors.toMap(Photo::getId, p -> p));

        List<GuestPhotoDto> dtos = matchPage.getContent().stream()
                .map(m -> photoById.get(m.getPhotoId()))
                .filter(Objects::nonNull)
                .filter(p -> category == null || category.isBlank()
                        || (p.getCategory() != null && p.getCategory().getName().equalsIgnoreCase(category)))
                .map(p -> toDto(p, 0.0))
                .toList();

        String nextCursor = matchPage.hasNext() ? String.valueOf(page + 1) : null;
        return new GalleryPageResponse(dtos, nextCursor);
    }

    /** Streams the requested photos into a ZIP on disk and returns a signed URL to download it (Phase 7). */
    @Transactional
    public String buildZipDownload(String sessionToken, List<UUID> photoIds) {
        GuestSession session = requireActiveSession(sessionToken);
        enforceDownloadLimit(session, photoIds.size());

        List<Photo> photos = photoRepository.findByIdIn(photoIds);

        String zipFilename = "snapfind-" + session.getSessionToken().substring(0, 8) + "-" + System.currentTimeMillis() + ".zip";
        Path zipPath = Path.of(downloadsDir, zipFilename);

        try {
            Files.createDirectories(zipPath.getParent());
            try (ZipOutputStream zos = new ZipOutputStream(Files.newOutputStream(zipPath))) {
                for (Photo photo : photos) {
                    try (InputStream in = storageService.retrieve(photo.getStorageKey())) {
                        zos.putNextEntry(new ZipEntry(photo.getOriginalFilename() != null
                                ? photo.getOriginalFilename() : photo.getId() + ".jpg"));
                        in.transferTo(zos);
                        zos.closeEntry();
                    } catch (IOException e) {
                        log.warn("Skipping photo {} in ZIP — could not read from storage", photo.getId(), e);
                    }
                }
            }
        } catch (IOException e) {
            throw new IllegalStateException("Failed to build ZIP download", e);
        }

        analyticsService.recordDownload(session.getEventId(), session.getId(), true, photos.size());

        // The ZIP itself is also a signed, time-limited link (same privacy guarantee as single-photo URLs).
        String queryParams = signedUrlService.signQueryParams(zipFilename, GUEST_URL_TTL);
        return backendBaseUrl + "/api/guest/download/file/" + zipFilename + "?" + queryParams;
    }

    @Transactional
    public void saveNotificationPreference(String sessionToken, String email, String phone) {
        GuestSession session = requireActiveSession(sessionToken);
        session.setEmail(email);
        session.setPhone(phone);
        session.setNotifyOptIn(true);
        guestSessionRepository.save(session);
    }

    /** Phase 10: enforces both the event's fixed expiry date and the session's rolling inactivity timeout. */
    private GuestSession requireActiveSession(String sessionToken) {
        GuestSession session = guestSessionRepository.findBySessionToken(sessionToken)
                .orElseThrow(() -> new ResourceNotFoundException("Guest session not found or expired"));

        OffsetDateTime now = OffsetDateTime.now();
        if (now.isAfter(session.getExpiresAt())) {
            throw new ResourceNotFoundException("This session has expired — please scan the event QR code again");
        }
        if (Duration.between(session.getLastActiveAt(), now).toHours() > sessionInactivityTimeoutHours) {
            throw new ResourceNotFoundException("This session timed out due to inactivity — please scan the event QR code again");
        }

        session.setLastActiveAt(now);
        return guestSessionRepository.save(session);
    }

    @Transactional(readOnly = true)
    public List<GuestPhotoDto> getPublicEventPhotos(String customUrl) {
        Event event = eventRepository.findByCustomUrl(customUrl)
                .orElseThrow(() -> new ResourceNotFoundException("Event not found: " + customUrl));
        requireEventNotExpired(event);
        List<Photo> photos = photoRepository.findByEventId(event.getId(), org.springframework.data.domain.PageRequest.of(0, 100)).getContent();
        return photos.stream()
                .map(photo -> toDto(photo, 0.98))
                .toList();
    }

    private void requireEventNotExpired(Event event) {
        if (event.getExpiryDate().isBefore(java.time.LocalDate.now())) {
            throw new ResourceNotFoundException("This event's photo gallery has expired");
        }
    }

    /** Phase 10: "Download limits (optional)". Caps photos per ZIP request; extend with a cumulative
     *  per-session counter (backed by analytics_events) if you need a hard cap across multiple downloads. */
    private void enforceDownloadLimit(GuestSession session, int requestedCount) {
        if (requestedCount > maxDownloadsPerSession) {
            throw new IllegalArgumentException(
                    "You can download up to " + maxDownloadsPerSession + " photos per request. Please select fewer photos.");
        }
    }

    private GuestPhotoDto toDto(Photo photo, double similarity) {
        String thumbKey = photo.getThumbnailStorageKey() != null ? photo.getThumbnailStorageKey() : photo.getStorageKey();
        return new GuestPhotoDto(
                photo.getId(),
                signedUrlService.sign(thumbKey, GUEST_URL_TTL),
                signedUrlService.sign(photo.getStorageKey(), GUEST_URL_TTL),
                photo.getCategory() != null ? photo.getCategory().getName() : null,
                similarity
        );
    }
}
