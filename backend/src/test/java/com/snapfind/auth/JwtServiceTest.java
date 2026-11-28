package com.snapfind.auth;

import io.jsonwebtoken.Claims;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.UUID;

import static org.assertj.core.api.Assertions.*;

@DisplayName("JwtService Unit Tests")
class JwtServiceTest {

    private static final String SECRET = "supersecretkey1234567890supersecretkey1234567890"; // ≥ 32 chars
    private static final long EXPIRATION_MS = 3_600_000L; // 1 hour

    private JwtService jwtService;

    @BeforeEach
    void setUp() {
        jwtService = new JwtService(SECRET, EXPIRATION_MS);
    }

    @Test
    @DisplayName("generateToken returns non-blank JWT")
    void generateToken_returnsNonBlank() {
        UUID adminId = UUID.randomUUID();
        String token = jwtService.generateToken(adminId, "test@example.com", "ADMIN");
        assertThat(token).isNotBlank();
        assertThat(token.split("\\.")).hasSize(3); // header.payload.signature
    }

    @Test
    @DisplayName("parseClaims extracts correct subject and claims")
    void parseClaims_correctClaims() {
        UUID adminId = UUID.randomUUID();
        String email = "alice@test.com";
        String role = "ADMIN";

        String token = jwtService.generateToken(adminId, email, role);
        Claims claims = jwtService.parseClaims(token);

        assertThat(claims.getSubject()).isEqualTo(adminId.toString());
        assertThat(claims.get("email", String.class)).isEqualTo(email);
        assertThat(claims.get("role", String.class)).isEqualTo(role);
    }

    @Test
    @DisplayName("getAdminId extracts correct UUID from token")
    void getAdminId_returnsCorrectUuid() {
        UUID adminId = UUID.randomUUID();
        String token = jwtService.generateToken(adminId, "x@y.com", "ADMIN");
        assertThat(jwtService.getAdminId(token)).isEqualTo(adminId);
    }

    @Test
    @DisplayName("isValid returns true for a fresh valid token")
    void isValid_returnsTrueForValidToken() {
        String token = jwtService.generateToken(UUID.randomUUID(), "v@valid.com", "ADMIN");
        assertThat(jwtService.isValid(token)).isTrue();
    }

    @Test
    @DisplayName("isValid returns false for a tampered / garbage token")
    void isValid_returnsFalseForGarbageToken() {
        assertThat(jwtService.isValid("not.a.jwt")).isFalse();
        assertThat(jwtService.isValid("")).isFalse();
    }

    @Test
    @DisplayName("isValid returns false for an expired token")
    void isValid_returnsFalseForExpiredToken() {
        JwtService shortLived = new JwtService(SECRET, -1L); // already expired
        String token = shortLived.generateToken(UUID.randomUUID(), "e@e.com", "ADMIN");
        assertThat(jwtService.isValid(token)).isFalse();
    }

    @Test
    @DisplayName("Token signed with different secret fails validation")
    void token_signedWithDifferentSecret_isInvalid() {
        JwtService other = new JwtService("totallydifferentsecretkey00000000000000000000", EXPIRATION_MS);
        String token = other.generateToken(UUID.randomUUID(), "z@z.com", "ADMIN");
        assertThat(jwtService.isValid(token)).isFalse();
    }
}

