package com.snapfind.admin;

import com.snapfind.admin.dto.DashboardDtos;
import com.snapfind.analytics.AnalyticsAction;
import com.snapfind.analytics.AnalyticsEvent;
import com.snapfind.analytics.AnalyticsEventRepository;
import com.snapfind.guest.GuestSessionRepository;
import com.snapfind.photo.PhotoService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

/**
 * Phase 11: "Event Management / Photo Management / Analytics / Notification
 * history" — one aggregated read model for the admin dashboard so the
 * frontend doesn't need four separate round trips.
 */
@Service
@RequiredArgsConstructor
public class DashboardService {

    private final PhotoService photoService;
    private final GuestSessionRepository guestSessionRepository;
    private final AnalyticsEventRepository analyticsEventRepository;

    @Transactional(readOnly = true)
    public DashboardDtos.EventDashboardResponse getDashboard(UUID eventId) {
        PhotoService.PhotoUploadStats photoStats = photoService.getUploadStats(eventId);
        var photoManagement = new DashboardDtos.PhotoManagementStats(
                photoStats.total(), photoStats.done(), photoStats.pending(), photoStats.failed());

        long totalGuests = guestSessionRepository.countByEventId(eventId);
        long totalSearches = analyticsEventRepository.countByEventIdAndEventAction(eventId, AnalyticsAction.SEARCH);
        long totalDownloads = analyticsEventRepository.countByEventIdAndEventAction(eventId, AnalyticsAction.DOWNLOAD_ZIP)
                + analyticsEventRepository.countByEventIdAndEventAction(eventId, AnalyticsAction.DOWNLOAD_SINGLE);
        long totalNotifications = analyticsEventRepository.countByEventIdAndEventAction(eventId, AnalyticsAction.NOTIFICATION_SENT);

        var analytics = new DashboardDtos.AnalyticsSummary(
                photoStats.total(), totalGuests, totalSearches, totalDownloads, totalNotifications);

        List<DashboardDtos.NotificationHistoryEntry> recentNotifications = analyticsEventRepository
                .findByEventIdAndEventActionOrderByCreatedAtDesc(eventId, AnalyticsAction.NOTIFICATION_SENT, PageRequest.of(0, 20))
                .stream()
                .map(this::toNotificationEntry)
                .toList();

        return new DashboardDtos.EventDashboardResponse(photoManagement, analytics, recentNotifications);
    }

    private DashboardDtos.NotificationHistoryEntry toNotificationEntry(AnalyticsEvent event) {
        int newPhotoCount = 0;
        Object raw = event.getMetadata() != null ? event.getMetadata().get("newPhotoCount") : null;
        if (raw instanceof Number n) newPhotoCount = n.intValue();
        return new DashboardDtos.NotificationHistoryEntry(event.getCreatedAt(), newPhotoCount);
    }
}
