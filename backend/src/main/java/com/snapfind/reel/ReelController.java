package com.snapfind.reel;

import com.snapfind.reel.dto.ReelResponse;
import com.snapfind.storage.SignedUrlService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/guest/reel")
@RequiredArgsConstructor
@Tag(name = "Highlight Reels", description = "Phase 9 (optional) — per-guest AI-generated video slideshow")
public class ReelController {

    private final ReelService reelService;
    private final SignedUrlService signedUrlService;

    @Value("${app.storage.reels-dir:./storage/reels}")
    private String reelsDir;

    @PostMapping
    @Operation(summary = "Kick off highlight reel generation for a guest session (runs in the background)")
    public ResponseEntity<ReelResponse> requestReel(@RequestParam String sessionToken) {
        HighlightReel reel = reelService.requestReel(sessionToken);
        return ResponseEntity.accepted().body(ReelResponse.from(reel));
    }

    @GetMapping("/{reelId}")
    @Operation(summary = "Poll reel generation status; videoUrl is populated once status is DONE")
    public ResponseEntity<ReelResponse> getReel(@PathVariable UUID reelId) {
        return ResponseEntity.ok(ReelResponse.from(reelService.getReel(reelId)));
    }

    @GetMapping("/file/{filename}")
    @Operation(summary = "Stream a generated reel video (requires a valid signed URL)")
    public ResponseEntity<Resource> streamReel(
            @PathVariable String filename,
            @RequestParam(required = false) Long exp,
            @RequestParam(required = false) String sig) {
        if (exp == null || sig == null || !signedUrlService.isValid(filename, exp, sig)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        Resource file = new FileSystemResource(reelsDir + "/" + filename);
        if (!file.exists()) return ResponseEntity.notFound().build();
        return ResponseEntity.ok().header("Content-Type", "video/mp4").body(file);
    }
}
