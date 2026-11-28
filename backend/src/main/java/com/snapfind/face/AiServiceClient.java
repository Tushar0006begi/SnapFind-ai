package com.snapfind.face;

import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestClient;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.UUID;

/**
 * Talks to the Python AI service (ai-service/app/main.py) over HTTP.
 * Keeping this as the single integration point means the Spring Boot side
 * never needs to know anything about InsightFace or FAISS internals.
 */
@Service
@Slf4j
public class AiServiceClient {

    private final RestClient aiServiceRestClient;
    private final String aiServiceBaseUrl;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    public AiServiceClient(
            RestClient aiServiceRestClient,
            @Value("${app.ai-service.base-url:http://localhost:8000}") String aiServiceBaseUrl) {
        this.aiServiceRestClient = aiServiceRestClient;
        this.aiServiceBaseUrl = aiServiceBaseUrl;
        this.objectMapper = new ObjectMapper();
        this.httpClient = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .build();
    }

    /** Byte[]-based variant, safe to call from an async worker thread after the original request has completed. */
    public AiServiceDtos.DetectFacesResponse detectAndIndexFaces(UUID eventId, UUID photoId, byte[] fileBytes, String filename) {
        try {
            String url = String.format("%s/faces/detect-and-index?event_id=%s&photo_id=%s",
                    aiServiceBaseUrl, eventId, photoId);

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .header("Content-Type", "image/jpeg")
                    .POST(HttpRequest.BodyPublishers.ofByteArray(fileBytes != null ? fileBytes : new byte[0]))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());

            if (response.statusCode() >= 400) {
                throw new CustomHttpStatusCodeException(HttpStatus.valueOf(response.statusCode()), response.body());
            }

            return objectMapper.readValue(response.body(), AiServiceDtos.DetectFacesResponse.class);
        } catch (HttpStatusCodeException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalStateException("Failed to communicate with AI service: " + e.getMessage(), e);
        }
    }

    public AiServiceDtos.DetectFacesResponse detectAndIndexFaces(UUID eventId, UUID photoId, MultipartFile photo) {
        try {
            return detectAndIndexFaces(eventId, photoId, photo.getBytes(), photo.getOriginalFilename());
        } catch (IOException e) {
            throw new IllegalStateException("Failed to read uploaded file bytes", e);
        }
    }

    /**
     * Sends a guest's selfie to the AI service and gets back the closest
     * matching face embeddings (by vector_ref_id) within that event.
     * When persistSelfie is true, the AI service also stores the embedding
     * in the event's "guests" pool so future photo uploads can be matched
     * against it for notifications (Phase 8) — see GuestService.
     */
    public AiServiceDtos.SearchSimilarResponse searchBySelfie(
            UUID eventId, MultipartFile selfie, int topK, double minSimilarity, boolean persistSelfie) {
        byte[] bytes;
        try {
            bytes = selfie.getBytes();
            log.info("Sending selfie bytes to AI service: {} bytes", bytes != null ? bytes.length : 0);
        } catch (IOException e) {
            throw new IllegalStateException("Failed to read selfie bytes", e);
        }

        try {
            String contentType = selfie.getContentType();
            if (contentType == null || contentType.isBlank() || contentType.toLowerCase().startsWith("multipart/")) {
                contentType = "image/jpeg";
            }

            String url = String.format(Locale.US, "%s/search/selfie?event_id=%s&top_k=%d&min_similarity=%.2f&persist_selfie=%b",
                    aiServiceBaseUrl, eventId, topK, minSimilarity, persistSelfie);

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .header("Content-Type", contentType)
                    .POST(HttpRequest.BodyPublishers.ofByteArray(bytes != null ? bytes : new byte[0]))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());

            if (response.statusCode() >= 400) {
                throw new CustomHttpStatusCodeException(HttpStatus.valueOf(response.statusCode()), response.body());
            }

            return objectMapper.readValue(response.body(), AiServiceDtos.SearchSimilarResponse.class);
        } catch (HttpStatusCodeException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalStateException("Failed to communicate with AI service: " + e.getMessage(), e);
        }
    }

    /** Phase 9 (optional): asks the AI service to build an MP4 highlight reel from a guest's best photos. */
    public AiServiceDtos.GenerateReelResponse generateReel(AiServiceDtos.GenerateReelRequest request) {
        return aiServiceRestClient.post()
                .uri("/reels/generate")
                .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                .body(request)
                .retrieve()
                .body(AiServiceDtos.GenerateReelResponse.class);
    }

    public static class CustomHttpStatusCodeException extends HttpStatusCodeException {
        public CustomHttpStatusCodeException(HttpStatus statusCode, String statusText) {
            super(statusCode, statusText, statusText.getBytes(StandardCharsets.UTF_8), StandardCharsets.UTF_8);
        }
    }
}
