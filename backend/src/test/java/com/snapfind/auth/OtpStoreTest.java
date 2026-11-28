package com.snapfind.auth;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.*;

@DisplayName("OtpStore Unit Tests")
class OtpStoreTest {

    private OtpStore otpStore;

    @BeforeEach
    void setUp() {
        otpStore = new OtpStore();
    }

    @Test
    @DisplayName("put and get round-trips an OTP entry correctly")
    void putAndGet_roundTrip() {
        otpStore.put("user@example.com", "123456");
        OtpStore.OtpEntry entry = otpStore.get("user@example.com");

        assertThat(entry).isNotNull();
        assertThat(entry.code()).isEqualTo("123456");
        assertThat(entry.email()).isEqualTo("user@example.com");
        // expiry should be ~5 minutes in the future
        assertThat(entry.expiry()).isAfter(java.time.Instant.now());
    }

    @Test
    @DisplayName("get is case-insensitive on email")
    void get_caseInsensitive() {
        otpStore.put("User@Example.COM", "654321");
        OtpStore.OtpEntry lower = otpStore.get("user@example.com");
        OtpStore.OtpEntry upper = otpStore.get("USER@EXAMPLE.COM");

        assertThat(lower).isNotNull();
        assertThat(upper).isNotNull();
        assertThat(lower.code()).isEqualTo("654321");
    }

    @Test
    @DisplayName("get returns null for unknown email")
    void get_returnsNullForUnknown() {
        assertThat(otpStore.get("nobody@example.com")).isNull();
    }

    @Test
    @DisplayName("invalidate removes the entry")
    void invalidate_removesEntry() {
        otpStore.put("remove@test.com", "000000");
        assertThat(otpStore.get("remove@test.com")).isNotNull();

        otpStore.invalidate("remove@test.com");
        assertThat(otpStore.get("remove@test.com")).isNull();
    }

    @Test
    @DisplayName("put overwrites existing entry with new OTP")
    void put_overwritesExistingEntry() {
        otpStore.put("over@test.com", "111111");
        otpStore.put("over@test.com", "999999");

        OtpStore.OtpEntry entry = otpStore.get("over@test.com");
        assertThat(entry.code()).isEqualTo("999999");
    }

    @Test
    @DisplayName("invalidate is idempotent - no error on missing key")
    void invalidate_idempotent() {
        assertThatCode(() -> otpStore.invalidate("ghost@test.com")).doesNotThrowAnyException();
    }
}

