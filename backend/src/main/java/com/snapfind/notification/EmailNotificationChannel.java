package com.snapfind.notification;

import com.snapfind.guest.GuestSession;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

/**
 * Email channel via SendGrid's v3 Mail Send API. Requires
 * app.notifications.sendgrid.api-key to be set; if it isn't, this channel
 * logs the message instead of sending (safe default for local dev/demos).
 */
@Component
@Slf4j
public class EmailNotificationChannel implements NotificationChannel {

    private final RestClient sendGridClient = RestClient.builder()
            .baseUrl("https://api.sendgrid.com/v3")
            .build();

    @Value("${app.notifications.sendgrid.api-key:}")
    private String apiKey;

    @Value("${app.notifications.sendgrid.from-email:notifications@snapfind.ai}")
    private String fromEmail;

    @Value("${app.notifications.sendgrid.from-name:SnapFind AI}")
    private String fromName;

    @Override
    public boolean supports(GuestSession session) {
        return session.getEmail() != null && !session.getEmail().isBlank();
    }

    @Override
    public void send(GuestSession session, int newPhotoCount, String galleryUrl) {
        String subject = "You have " + newPhotoCount + " new photo" + (newPhotoCount == 1 ? "" : "s") + " waiting";
        String body = "New photos of you were just added to the event gallery. View them here: " + galleryUrl;

        if (apiKey == null || apiKey.isBlank()) {
            log.info("[DEV MODE — no SENDGRID key set] Would email {}: \"{}\" — {}", session.getEmail(), subject, body);
            return;
        }

        try {
            Map<String, Object> payload = Map.of(
                    "personalizations", List.of(Map.of(
                            "to", List.of(Map.of("email", session.getEmail())),
                            "subject", subject
                    )),
                    "from", Map.of("email", fromEmail, "name", fromName),
                    "content", List.of(Map.of("type", "text/plain", "value", body))
            );

            sendGridClient.post()
                    .uri("/mail/send")
                    .header("Authorization", "Bearer " + apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .toBodilessEntity();

            log.info("Sent new-photo email to {} ({} new photos)", session.getEmail(), newPhotoCount);
        } catch (Exception e) {
            log.error("Failed to send SendGrid email to {}", session.getEmail(), e);
        }
    }
}
