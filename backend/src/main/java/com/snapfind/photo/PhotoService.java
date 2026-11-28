package com.snapfind.photo;

import com.snapfind.common.ResourceNotFoundException;
import com.snapfind.event.Event;
import com.snapfind.event.EventCategory;
import com.snapfind.event.EventCategoryRepository;
import com.snapfind.event.EventRepository;
import com.snapfind.photo.dto.BatchUploadResponse;
import com.snapfind.photo.dto.PhotoResponse;
import com.snapfind.storage.SignedUrlService;
import com.snapfind.storage.StorageService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Handles Phase 3 (Photo Upload):
 *   1. Admin batch/folder-uploads photos, tagged with a category
 *   2. Each photo is stored (local disk here; swap for S3 in prod) and a
 *      `photos` row is written with status PENDING
 *   3. Face detection/embedding is handed off to PhotoProcessingService on a
 *      background thread pool (see config/AsyncConfig.java) so the upload
 *      request returns immediately even for large batches
 *   4. processingStatus flips PENDING -> PROCESSING -> DONE/FAILED as each
 *      photo finishes; poll /photos/stats to watch progress
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class PhotoService {

    private final PhotoRepository photoRepository;
    private final EventRepository eventRepository;
    private final EventCategoryRepository categoryRepository;
    private final StorageService storageService;
    private final PhotoProcessingService photoProcessingService;
    private final ThumbnailService thumbnailService;
    private final SignedUrlService signedUrlService;

    @Transactional
    public BatchUploadResponse uploadBatch(UUID eventId, String categoryName, List<MultipartFile> files) {
        Event event = eventRepository.findById(eventId)
                .orElseThrow(() -> new ResourceNotFoundException("Event not found: " + eventId));

        EventCategory category = resolveCategory(event, categoryName);

        List<PhotoResponse> stored = new ArrayList<>();
        List<String> errors = new ArrayList<>();

        for (MultipartFile file : files) {
            try {
                stored.add(PhotoResponse.from(ingestSinglePhoto(event, category, file), signedUrlService));
            } catch (Exception e) {
                log.error("Failed to store photo '{}' for event {}", file.getOriginalFilename(), eventId, e);
                errors.add(file.getOriginalFilename() + ": " + e.getMessage());
            }
        }

        return new BatchUploadResponse(files.size(), stored.size(), errors.size(), stored, errors);
    }

    /** Stores the file + a thumbnail, writes the `photos` row, then hands off AI processing to the async pool. */
    private Photo ingestSinglePhoto(Event event, EventCategory category, MultipartFile file) throws IOException {
        byte[] fileBytes = file.getBytes(); // captured now — MultipartFile isn't safe to read from a background thread

        String storageKey = event.getId() + "/" + category.getName() + "/" + UUID.randomUUID() + "-" + file.getOriginalFilename();
        StorageService.StoredObject stored = storageService.store(storageKey, file);

        int[] dimensions = readDimensions(fileBytes);
        String thumbnailStorageKey = thumbnailService.generateAndStoreKey(storageKey, fileBytes).orElse(null);

        Photo photo = Photo.builder()
                .event(event)
                .category(category)
                .storageKey(stored.storageKey())
                .thumbnailStorageKey(thumbnailStorageKey) // falls back to the full image key if thumbnailing failed
                .originalFilename(file.getOriginalFilename())
                .width(dimensions[0])
                .height(dimensions[1])
                .fileSizeBytes(file.getSize())
                .processingStatus(ProcessingStatus.PENDING)
                .build();
        photo = photoRepository.save(photo);

        final UUID photoId = photo.getId();
        final String originalFilename = file.getOriginalFilename();
        if (org.springframework.transaction.support.TransactionSynchronizationManager.isActualTransactionActive()) {
            org.springframework.transaction.support.TransactionSynchronizationManager.registerSynchronization(
                    new org.springframework.transaction.support.TransactionSynchronization() {
                        @Override
                        public void afterCommit() {
                            photoProcessingService.processAsync(event.getId(), photoId, fileBytes, originalFilename);
                        }
                    }
            );
        } else {
            photoProcessingService.processAsync(event.getId(), photoId, fileBytes, originalFilename);
        }

        return photo;
    }

    private EventCategory resolveCategory(Event event, String categoryName) {
        return categoryRepository.findByEvent_IdAndNameIgnoreCase(event.getId(), categoryName)
                .orElseGet(() -> categoryRepository.save(
                        EventCategory.builder().event(event).name(categoryName).build()));
    }

    private int[] readDimensions(byte[] fileBytes) {
        try (InputStream in = new ByteArrayInputStream(fileBytes)) {
            BufferedImage image = ImageIO.read(in);
            if (image == null) return new int[]{0, 0};
            return new int[]{image.getWidth(), image.getHeight()};
        } catch (IOException e) {
            return new int[]{0, 0};
        }
    }

    @Transactional(readOnly = true)
    public Page<PhotoResponse> listByEvent(UUID eventId, UUID categoryId, int page, int size) {
        Page<Photo> photos = categoryId != null
                ? photoRepository.findByEventIdAndCategory_Id(eventId, categoryId, PageRequest.of(page, size))
                : photoRepository.findByEventId(eventId, PageRequest.of(page, size));
        return photos.map(photo -> PhotoResponse.from(photo, signedUrlService));
    }

    @Transactional(readOnly = true)
    public PhotoUploadStats getUploadStats(UUID eventId) {
        long total = photoRepository.countByEventId(eventId);
        long done = photoRepository.countByEventIdAndProcessingStatus(eventId, ProcessingStatus.DONE);
        long failed = photoRepository.countByEventIdAndProcessingStatus(eventId, ProcessingStatus.FAILED);
        long pending = total - done - failed;
        return new PhotoUploadStats(total, done, pending, failed);
    }

    public record PhotoUploadStats(long total, long done, long pending, long failed) {}
}
