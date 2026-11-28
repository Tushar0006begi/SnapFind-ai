package com.snapfind.photo;

import com.snapfind.storage.StorageService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import javax.imageio.ImageIO;
import java.awt.Image;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Optional;

/**
 * Generates a resized JPEG thumbnail so the guest gallery's grid view
 * (Phase 6) doesn't ship full-resolution photographer originals for every
 * tile. Uses plain java.awt/ImageIO to avoid extra dependencies — swap for
 * a proper image pipeline (e.g. Thumbnailator, or a Lambda/Cloud Function)
 * if you need faster or higher-quality resizing at scale.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class ThumbnailService {

    private static final int MAX_DIMENSION = 480;
    private static final float JPEG_QUALITY_PLACEHOLDER = 0.82f; // documented intent; ImageIO's default writer is used below

    private final StorageService storageService;

    public Optional<String> generateAndStoreKey(String originalStorageKey, byte[] originalBytes) {
        try {
            BufferedImage original = ImageIO.read(new ByteArrayInputStream(originalBytes));
            if (original == null) return Optional.empty();

            BufferedImage resized = resize(original, MAX_DIMENSION);

            ByteArrayOutputStream out = new ByteArrayOutputStream();
            ImageIO.write(resized, "jpg", out);

            String thumbKey = originalStorageKey.replaceFirst("(\\.[^.]+)?$", "") + "-thumb.jpg";
            StorageService.StoredObject stored = storageService.store(thumbKey, out.toByteArray());
            return Optional.of(stored.storageKey());
        } catch (IOException e) {
            log.warn("Thumbnail generation failed for {}, falling back to full image", originalStorageKey, e);
            return Optional.empty();
        }
    }

    private BufferedImage resize(BufferedImage original, int maxDimension) {
        int width = original.getWidth();
        int height = original.getHeight();
        double scale = Math.min(1.0, (double) maxDimension / Math.max(width, height));

        int targetWidth = (int) Math.round(width * scale);
        int targetHeight = (int) Math.round(height * scale);

        Image scaledInstance = original.getScaledInstance(targetWidth, targetHeight, Image.SCALE_SMOOTH);
        BufferedImage resized = new BufferedImage(targetWidth, targetHeight, BufferedImage.TYPE_INT_RGB);
        resized.getGraphics().drawImage(scaledInstance, 0, 0, null);
        return resized;
    }
}
