package com.snapfind.storage;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

/**
 * Writes uploaded files to local disk under {@code app.storage.photos-dir}.
 * Good enough for local dev and demos; replace with an S3/MinIO client for
 * production (same interface, so callers don't change).
 */
@Service
public class LocalDiskStorageService implements StorageService {

    @Value("${app.storage.photos-dir:./storage/photos}")
    private String photosDir;

    @Value("${app.storage.public-url-base:http://localhost:8080/files}")
    private String publicUrlBase;

    @Override
    public StoredObject store(String key, MultipartFile file) throws IOException {
        Path target = Path.of(photosDir, key);
        Files.createDirectories(target.getParent());
        file.transferTo(target);

        String publicUrl = publicUrlBase + "/" + key;
        return new StoredObject(key, publicUrl);
    }

    @Override
    public StoredObject store(String key, byte[] bytes) throws IOException {
        Path target = Path.of(photosDir, key);
        Files.createDirectories(target.getParent());
        Files.write(target, bytes);

        String publicUrl = publicUrlBase + "/" + key;
        return new StoredObject(key, publicUrl);
    }

    @Override
    public java.io.InputStream retrieve(String storageKey) throws IOException {
        return Files.newInputStream(Path.of(photosDir, storageKey));
    }
}
