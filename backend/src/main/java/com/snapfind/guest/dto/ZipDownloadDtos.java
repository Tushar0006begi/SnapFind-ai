package com.snapfind.guest.dto;

import java.util.List;
import java.util.UUID;

public class ZipDownloadDtos {

    public record ZipDownloadRequest(List<UUID> photoIds) {}

    public record ZipDownloadResponse(String downloadUrl) {}

    private ZipDownloadDtos() {}
}
