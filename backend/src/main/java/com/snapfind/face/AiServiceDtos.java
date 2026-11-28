package com.snapfind.face;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

public class AiServiceDtos {

    public record BoundingBox(int x, int y, int width, int height) {}

    public record GuestMatchDto(
            @JsonProperty("guest_vector_ref_id") String guestVectorRefId,
            @JsonProperty("similarity_score") double similarityScore) {}

    public record DetectedFaceDto(
            @JsonProperty("vector_ref_id") String vectorRefId,
            @JsonProperty("bbox") BoundingBox bbox,
            @JsonProperty("detection_confidence") double detectionConfidence,
            @JsonProperty("guest_matches") List<GuestMatchDto> guestMatches) {}

    public record DetectFacesResponse(
            @JsonProperty("photo_id") String photoId,
            @JsonProperty("faces") List<DetectedFaceDto> faces) {}

    public record SimilarityMatchDto(
            @JsonProperty("vector_ref_id") String vectorRefId,
            @JsonProperty("similarity_score") double similarityScore,
            @JsonProperty("photo_id") String photoId) {}

    public record SearchSimilarResponse(
            @JsonProperty("query_vector_ref_id") String queryVectorRefId,
            @JsonProperty("matches") List<SimilarityMatchDto> matches,
            @JsonProperty("guest_vector_ref_id") String guestVectorRefId) {}

    public record ReelPhotoInput(
            @JsonProperty("photo_id") String photoId,
            @JsonProperty("image_url") String imageUrl,
            @JsonProperty("detection_confidence") Double detectionConfidence) {}

    public record GenerateReelRequest(
            @JsonProperty("guest_session_id") String guestSessionId,
            @JsonProperty("photos") List<ReelPhotoInput> photos,
            @JsonProperty("max_photos") int maxPhotos,
            @JsonProperty("seconds_per_photo") double secondsPerPhoto) {}

    public record GenerateReelResponse(
            @JsonProperty("guest_session_id") String guestSessionId,
            @JsonProperty("video_path") String videoPath,
            @JsonProperty("duration_seconds") double durationSeconds,
            @JsonProperty("photo_count") int photoCount) {}

    private AiServiceDtos() {}
}
