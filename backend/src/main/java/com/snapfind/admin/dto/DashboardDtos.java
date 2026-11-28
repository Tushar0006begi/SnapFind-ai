package com.snapfind.admin.dto;

import java.time.OffsetDateTime;
import java.util.List;

public class DashboardDtos {

    public record PhotoManagementStats(long totalPhotos, long processed, long pending, long failed) {}

    public record AnalyticsSummary(
            long totalPhotos,
            long totalGuests,
            long totalSearches,
            long totalDownloads,
            long totalNotificationsSent
    ) {}

    public record NotificationHistoryEntry(OffsetDateTime sentAt, int newPhotoCount) {}

    public record EventDashboardResponse(
            PhotoManagementStats photoManagement,
            AnalyticsSummary analytics,
            List<NotificationHistoryEntry> recentNotifications
    ) {}

    private DashboardDtos() {}
}
