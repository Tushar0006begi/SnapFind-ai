package com.snapfind.auth;

import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;

/**
 * In-memory OTP store. Singleton bean — entries expire after 5 minutes.
 * Not persisted across restarts; suitable for dev/MVP.
 */
@Component
public class OtpStore {

    record OtpEntry(String code, Instant expiry, String email) {}

    private final ConcurrentHashMap<String, OtpEntry> store = new ConcurrentHashMap<>();

    /** Store an OTP for the given email, overwriting any previous entry. */
    public void put(String email, String code) {
        store.put(email.toLowerCase(), new OtpEntry(code, Instant.now().plusSeconds(300), email));
    }

    /** Returns the entry, or null if none exists. */
    public OtpEntry get(String email) {
        return store.get(email.toLowerCase());
    }

    /** Remove the entry (invalidate after successful use). */
    public void invalidate(String email) {
        store.remove(email.toLowerCase());
    }
}
