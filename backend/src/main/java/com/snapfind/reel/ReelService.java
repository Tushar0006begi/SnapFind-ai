package com.snapfind.reel;

import com.snapfind.common.ResourceNotFoundException;
import com.snapfind.face.AiServiceClient;
import com.snapfind.face.AiServiceDtos;
import com.snapfind.guest.GuestPhotoMatch;
import com.snapfind.guest.GuestPhotoMatchRepository;
import com.snapfind.guest.GuestSession;
import com.snapfind.guest.GuestSessionRepository;
import com.snapfind.photo.Photo;
import com.snapfind.photo.PhotoRepository;
import com.snapfind.storage.SignedUrlService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.file.Path;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Phase 9 (optional): "AI creates a short video for each guest. 120 Photos
 * -> Choose Best 25 -> Add Music -> Generate Reel."
 *
 * Generation happens on a background thread (it can take tens of seconds)
 * via the AI service's MoviePy/FFmpeg pipeline. Assumes the backend and AI
 * service share a `storage/reels` volume (typical for a docker-compose
 * deployment) — the AI service writes the MP4 there and the backend serves
 * it directly via a signed URL, with no extra upload/copy step.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class ReelService {

    private static final int MAX_PHOTOS = 25;
    private static final double SECONDS_PER_PHOTO = 2.0;
    private static final Duration SOURCE_PHOTO_URL_TTL = Duration.ofMinutes(15); // just needs to outlive generation
    private static final Duration REEL_URL_TTL = Duration.ofHours(6);

    private final HighlightReelRepository highlightReelRepository;
    private final GuestSessionRepository guestSessionRepository;
    private final GuestPhotoMatchRepository guestPhotoMatchRepository;
    private final PhotoRepository photoRepository;
    private final AiServiceClient aiServiceClient;
    private final SignedUrlService signedUrlService;

    @Value("${app.storage.reels-dir:./storage/reels}")
    private String reelsDir;

    @Transactional
    public HighlightReel requestReel(String sessionToken) {
        GuestSession session = guestSessionRepository.findBySessionToken(sessionToken)
                .orElseThrow(() -> new ResourceNotFoundException("Guest session not found or expired"));

        HighlightReel reel = highlightReelRepository.save(
                HighlightReel.builder().guestSessionId(session.getId()).status(ReelStatus.PENDING).build());

        generateAsync(reel.getId(), session.getId());
        return reel;
    }

    @Async("aiProcessingExecutor")
    public void generateAsync(UUID reelId, UUID guestSessionId) {
        try {
            generate(reelId, guestSessionId);
        } catch (Exception e) {
            log.error("Highlight reel generation failed for reel {}", reelId, e);
            markFailed(reelId);
        }
    }

    @Transactional
    public void generate(UUID reelId, UUID guestSessionId) {
        markProcessing(reelId);

        List<GuestPhotoMatch> topMatches = guestPhotoMatchRepository
                .findByGuestSessionIdOrderBySimilarityScoreDesc(guestSessionId, PageRequest.of(0, MAX_PHOTOS))
                .getContent();

        Map<UUID, Photo> photosById = photoRepository
                .findByIdIn(topMatches.stream().map(GuestPhotoMatch::getPhotoId).toList())
                .stream().collect(Collectors.toMap(Photo::getId, p -> p));

        List<AiServiceDtos.ReelPhotoInput> reelPhotos = topMatches.stream()
                .map(match -> {
                    Photo photo = photosById.get(match.getPhotoId());
                    if (photo == null) return null;
                    String signedUrl = signedUrlService.sign(photo.getStorageKey(), SOURCE_PHOTO_URL_TTL);
                    return new AiServiceDtos.ReelPhotoInput(
                            photo.getId().toString(), signedUrl, match.getSimilarityScore().doubleValue());
                })
                .filter(java.util.Objects::nonNull)
                .toList();

        if (reelPhotos.isEmpty()) {
            markFailed(reelId);
            return;
        }

        AiServiceDtos.GenerateReelResponse response = aiServiceClient.generateReel(
                new AiServiceDtos.GenerateReelRequest(
                        guestSessionId.toString(), reelPhotos, MAX_PHOTOS, SECONDS_PER_PHOTO));

        String filename = Path.of(response.videoPath()).getFileName().toString();
        String signedVideoUrl = signedUrlService.sign(filename, REEL_URL_TTL)
                .replaceFirst("/files/", "/api/guest/reel/file/");

        highlightReelRepository.findById(reelId).ifPresent(reel -> {
            reel.setStatus(ReelStatus.DONE);
            reel.setVideoUrl(signedVideoUrl);
            highlightReelRepository.save(reel);
        });

        log.info("Highlight reel {} ready for guest_session={} ({} photos, {}s)",
                reelId, guestSessionId, response.photoCount(), response.durationSeconds());
    }

    @Transactional(readOnly = true)
    public HighlightReel getReel(UUID reelId) {
        return highlightReelRepository.findById(reelId)
                .orElseThrow(() -> new ResourceNotFoundException("Highlight reel not found: " + reelId));
    }

    private void markProcessing(UUID reelId) {
        highlightReelRepository.findById(reelId).ifPresent(r -> {
            r.setStatus(ReelStatus.PROCESSING);
            highlightReelRepository.save(r);
        });
    }

    private void markFailed(UUID reelId) {
        highlightReelRepository.findById(reelId).ifPresent(r -> {
            r.setStatus(ReelStatus.FAILED);
            highlightReelRepository.save(r);
        });
    }
}
