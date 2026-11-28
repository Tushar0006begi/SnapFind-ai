package com.snapfind.storage;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;

/**
 * Phase 10 privacy control: "Signed URLs prevent direct sharing of image
 * links". Full-resolution photo URLs handed to guests carry an expiry +
 * HMAC signature; FileServingController rejects requests once the link
 * expires or the signature doesn't match, so a URL copy-pasted outside the
 * gallery stops working after a short window.
 */
@Service
public class SignedUrlService {

    private final Mac mac;
    private final String publicUrlBase;

    public SignedUrlService(
            @Value("${app.jwt.secret}") String secret, // reuse the app secret; a dedicated key is fine too
            @Value("${app.storage.public-url-base}") String publicUrlBase) {
        try {
            this.mac = Mac.getInstance("HmacSHA256");
            this.mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        } catch (Exception e) {
            throw new IllegalStateException("Failed to initialize signed URL HMAC", e);
        }
        this.publicUrlBase = publicUrlBase;
    }

    public String sign(String storageKey, Duration ttl) {
        long expiresAt = Instant.now().plus(ttl).getEpochSecond();
        String signature = computeSignature(storageKey, expiresAt);
        return publicUrlBase + "/" + storageKey + "?exp=" + expiresAt + "&sig=" + signature;
    }

    /** Returns just the "exp=...&sig=..." query string, for callers building their own URL (e.g. ZIP downloads). */
    public String signQueryParams(String key, Duration ttl) {
        long expiresAt = Instant.now().plus(ttl).getEpochSecond();
        String signature = computeSignature(key, expiresAt);
        return "exp=" + expiresAt + "&sig=" + signature;
    }

    public boolean isValid(String storageKey, long expiresAt, String signature) {
        if (Instant.now().getEpochSecond() > expiresAt) return false;
        String expected = computeSignature(storageKey, expiresAt);
        return constantTimeEquals(expected, signature);
    }

    private synchronized String computeSignature(String storageKey, long expiresAt) {
        byte[] raw = mac.doFinal((storageKey + ":" + expiresAt).getBytes(StandardCharsets.UTF_8));
        return Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
    }

    private boolean constantTimeEquals(String a, String b) {
        if (a.length() != b.length()) return false;
        int result = 0;
        for (int i = 0; i < a.length(); i++) {
            result |= a.charAt(i) ^ b.charAt(i);
        }
        return result == 0;
    }
}
