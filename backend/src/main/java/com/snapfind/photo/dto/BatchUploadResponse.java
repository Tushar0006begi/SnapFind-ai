package com.snapfind.photo.dto;

import java.util.List;

public record BatchUploadResponse(
        int totalFiles,
        int succeeded,
        int failed,
        List<PhotoResponse> photos,
        List<String> errors
) {
}
