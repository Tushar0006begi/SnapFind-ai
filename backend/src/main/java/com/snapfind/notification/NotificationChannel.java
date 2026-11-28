package com.snapfind.notification;

import com.snapfind.guest.GuestSession;

/**
 * A single delivery channel for "You have N new photos" alerts (Phase 8).
 * Implementations should fail soft (log + return) rather than throw, since a
 * notification failure should never break photo processing.
 */
public interface NotificationChannel {

    boolean supports(GuestSession session);

    void send(GuestSession session, int newPhotoCount, String galleryUrl);
}
