package com.snapfind.notification;

import com.snapfind.analytics.AnalyticsService;
import com.snapfind.guest.GuestSession;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Phase 8: "Find Matching Guests -> Send Notification -> 'You have 15 new
 * photos.'" Fans a single new-photo event out across every channel the
 * guest is eligible for (email if they gave an email, SMS if a phone).
 */
@Service
@RequiredArgsConstructor
public class NotificationService {

    private final List<NotificationChannel> channels; // Spring injects all NotificationChannel beans
    private final AnalyticsService analyticsService;

    @Value("${app.public-base-url}")
    private String publicBaseUrl;

    public void notifyNewPhoto(GuestSession session, String eventCustomUrl, int newPhotoCount) {
        if (!session.isNotifyOptIn() || newPhotoCount <= 0) return;

        String galleryUrl = publicBaseUrl + "/event/" + eventCustomUrl;

        for (NotificationChannel channel : channels) {
            if (channel.supports(session)) {
                channel.send(session, newPhotoCount, galleryUrl);
            }
        }

        analyticsService.recordNotificationSent(session.getEventId(), session.getId(), newPhotoCount);
    }
}
