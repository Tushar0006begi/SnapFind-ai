package com.snapfind.reel.dto;

import com.snapfind.reel.HighlightReel;
import com.snapfind.reel.ReelStatus;

import java.util.UUID;

public record ReelResponse(UUID reelId, ReelStatus status, String videoUrl) {
    public static ReelResponse from(HighlightReel reel) {
        return new ReelResponse(reel.getId(), reel.getStatus(), reel.getVideoUrl());
    }
}
