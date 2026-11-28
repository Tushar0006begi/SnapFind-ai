package com.snapfind.notification;

import com.snapfind.guest.GuestSession;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;

/**
 * SMS channel via Twilio's Messages API. Requires
 * app.notifications.twilio.account-sid / auth-token / from-number; falls
 * back to logging when not configured. WhatsApp (mentioned as a "future"
 * channel in the plan) can reuse this same client — Twilio's WhatsApp API
 * just prefixes the to/from numbers with "whatsapp:".
 */
@Component
@Slf4j
public class SmsNotificationChannel implements NotificationChannel {

    @Value("${app.notifications.twilio.account-sid:}")
    private String accountSid;

    @Value("${app.notifications.twilio.auth-token:}")
    private String authToken;

    @Value("${app.notifications.twilio.from-number:}")
    private String fromNumber;

    @Override
    public boolean supports(GuestSession session) {
        return session.getPhone() != null && !session.getPhone().isBlank();
    }

    @Override
    public void send(GuestSession session, int newPhotoCount, String galleryUrl) {
        String body = "SnapFind AI: you have " + newPhotoCount + " new photo"
                + (newPhotoCount == 1 ? "" : "s") + " — " + galleryUrl;

        if (accountSid == null || accountSid.isBlank()) {
            log.info("[DEV MODE — no Twilio credentials set] Would SMS {}: \"{}\"", session.getPhone(), body);
            return;
        }

        try {
            RestClient client = RestClient.builder()
                    .baseUrl("https://api.twilio.com/2010-04-01/Accounts/" + accountSid)
                    .requestInterceptor((request, bytes, execution) -> {
                        request.getHeaders().setBasicAuth(accountSid, authToken);
                        return execution.execute(request, bytes);
                    })
                    .build();

            MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
            form.add("To", session.getPhone());
            form.add("From", fromNumber);
            form.add("Body", body);

            client.post()
                    .uri("/Messages.json")
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .toBodilessEntity();

            log.info("Sent new-photo SMS to {} ({} new photos)", session.getPhone(), newPhotoCount);
        } catch (Exception e) {
            log.error("Failed to send Twilio SMS to {}", session.getPhone(), e);
        }
    }
}
