package com.snapfind.guest;

import com.snapfind.guest.dto.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.UUID;

/**
 * Guest-facing API — no authentication, matching the plan's "no login
 * required" requirement (Phase 5). Rate-limit this in production, since it's
 * the one set of endpoints reachable directly by anyone who scans a QR code.
 */
@RestController
@RequestMapping("/api/guest")
@RequiredArgsConstructor
@Tag(name = "Guest", description = "Phases 5-8 — selfie search, personalized gallery, downloads, notifications")
public class GuestController {

    private final GuestService guestService;
    private final com.snapfind.storage.SignedUrlService signedUrlService;

    @org.springframework.beans.factory.annotation.Value("${app.storage.downloads-dir:./storage/downloads}")
    private String downloadsDir;

    @GetMapping("/events/{customUrl}/photos")
    @Operation(summary = "Get all event photos for initial gallery showcase")
    public ResponseEntity<java.util.List<GuestPhotoDto>> getPublicEventPhotos(@PathVariable String customUrl) {
        return ResponseEntity.ok(guestService.getPublicEventPhotos(customUrl));
    }

    @PostMapping(value = "/search", consumes = "multipart/form-data")
    @Operation(summary = "Upload a selfie and get back matching photos for this event")
    public ResponseEntity<SearchResponse> search(
            @RequestParam UUID eventId,
            @RequestParam("selfie") MultipartFile selfie,
            @RequestParam(required = false) String category) {
        return ResponseEntity.ok(guestService.searchByFace(eventId, selfie, category));
    }

    @GetMapping("/gallery")
    @Operation(summary = "Paginated gallery of a guest's matched photos, optionally filtered by category")
    public ResponseEntity<GalleryPageResponse> gallery(
            @RequestParam String sessionToken,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String cursor) {
        return ResponseEntity.ok(guestService.getGalleryPage(sessionToken, category, cursor));
    }

    @PostMapping("/download/zip")
    @Operation(summary = "Package the given photos into a ZIP and return a download link")
    public ResponseEntity<ZipDownloadDtos.ZipDownloadResponse> downloadZip(
            @RequestParam String sessionToken,
            @RequestBody ZipDownloadDtos.ZipDownloadRequest request) {
        String url = guestService.buildZipDownload(sessionToken, request.photoIds());
        return ResponseEntity.ok(new ZipDownloadDtos.ZipDownloadResponse(url));
    }

    @GetMapping("/download/file/{filename}")
    @Operation(summary = "Stream a previously-built ZIP file (requires a valid signed URL)")
    public ResponseEntity<Resource> downloadFile(
            @PathVariable String filename,
            @RequestParam(required = false) Long exp,
            @RequestParam(required = false) String sig) {
        if (exp == null || sig == null || !signedUrlService.isValid(filename, exp, sig)) {
            return ResponseEntity.status(org.springframework.http.HttpStatus.FORBIDDEN).build();
        }
        Resource file = new FileSystemResource(downloadsDir + "/" + filename);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .body(file);
    }

    @PostMapping("/notifications/opt-in")
    @Operation(summary = "Save a guest's email/phone so they get notified when new matching photos are added")
    public ResponseEntity<Void> optIn(@RequestBody NotifyOptInRequest request) {
        guestService.saveNotificationPreference(request.sessionToken(), request.email(), request.phone());
        return ResponseEntity.ok().build();
    }
}
