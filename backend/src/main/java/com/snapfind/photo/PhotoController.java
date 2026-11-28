package com.snapfind.photo;

import com.snapfind.photo.dto.BatchUploadResponse;
import com.snapfind.photo.dto.PhotoResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin/events/{eventId}/photos")
@RequiredArgsConstructor
@Tag(name = "Photos", description = "Phase 3 — admin photo upload + AI processing status")
public class PhotoController {

    private final PhotoService photoService;

    @PostMapping(consumes = "multipart/form-data")
    @Operation(summary = "Batch/folder-upload photos for an event, tagged with a category (e.g. Mehendi)")
    public ResponseEntity<BatchUploadResponse> uploadBatch(
            @PathVariable UUID eventId,
            @RequestParam String category,
            @RequestParam("files") List<MultipartFile> files) {
        return ResponseEntity.ok(photoService.uploadBatch(eventId, category, files));
    }

    @GetMapping
    @Operation(summary = "List uploaded photos for an event (paginated, optionally filtered by category)")
    public ResponseEntity<Page<PhotoResponse>> listPhotos(
            @PathVariable UUID eventId,
            @RequestParam(required = false) UUID categoryId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "40") int size) {
        return ResponseEntity.ok(photoService.listByEvent(eventId, categoryId, page, size));
    }

    @GetMapping("/stats")
    @Operation(summary = "Upload + AI processing status counts, for the admin dashboard")
    public ResponseEntity<PhotoService.PhotoUploadStats> getStats(@PathVariable UUID eventId) {
        return ResponseEntity.ok(photoService.getUploadStats(eventId));
    }
}
