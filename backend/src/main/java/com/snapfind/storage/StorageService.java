package com.snapfind.storage;

import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;

/**
 * Object storage abstraction. Swap {@link LocalDiskStorageService} for an
 * S3/MinIO/Cloudinary-backed implementation in production — nothing else in
 * the codebase should need to change since callers only depend on this
 * interface.
 */
public interface StorageService {

    /**
     * Stores the file under the given key and returns a URL (or path) that
     * can be used to retrieve it.
     */
    StoredObject store(String key, MultipartFile file) throws IOException;

    /** Stores raw bytes (e.g. a generated thumbnail) under the given key. */
    StoredObject store(String key, byte[] bytes) throws IOException;

    /** Opens a stream to read back a previously stored object (used for ZIP packaging). */
    InputStream retrieve(String storageKey) throws IOException;

    record StoredObject(String storageKey, String publicUrl) {}
}
