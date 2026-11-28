package com.snapfind.storage;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Serves photos from local disk storage. Requests must carry a valid,
 * unexpired signature from {@link SignedUrlService} — see Phase 10 ("Signed
 * URLs prevent direct sharing of image links"). Swap this out entirely when
 * you move to S3/CloudFront/MinIO, which can issue their own signed URLs
 * natively instead of proxying through the backend.
 */
@RestController
@RequiredArgsConstructor
public class FileServingController {

    private final SignedUrlService signedUrlService;

    @Value("${app.storage.photos-dir:./storage/photos}")
    private String photosDir;

    @GetMapping("/files/{*key}")
    public ResponseEntity<Resource> serve(
            @PathVariable String key,
            @RequestParam(required = false) Long exp,
            @RequestParam(required = false) String sig) {

        String storageKey = key.startsWith("/") ? key.substring(1) : key;

        if (exp == null || sig == null || !signedUrlService.isValid(storageKey, exp, sig)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }

        Resource file = new FileSystemResource(photosDir + "/" + storageKey);
        if (!file.exists()) {
            return ResponseEntity.notFound().build();
        }
        org.springframework.http.MediaType mediaType = org.springframework.http.MediaTypeFactory
                .getMediaType(file)
                .orElse(org.springframework.http.MediaType.APPLICATION_OCTET_STREAM);

        return ResponseEntity.ok()
                .contentType(mediaType)
                .body(file);
    }

    @Value("${app.storage.qr-output-dir:./storage/qr}")
    private String qrOutputDir;

    @GetMapping("/api/events/{customUrl}/qr")
    public ResponseEntity<Resource> serveQr(@PathVariable String customUrl) {
        Resource file = new FileSystemResource(qrOutputDir + "/" + customUrl + ".png");
        if (!file.exists()) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok()
                .contentType(org.springframework.http.MediaType.IMAGE_PNG)
                .body(file);
    }
}
