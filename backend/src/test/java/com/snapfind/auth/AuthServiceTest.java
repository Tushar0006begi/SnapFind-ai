package com.snapfind.auth;

import com.snapfind.admin.Admin;
import com.snapfind.admin.AdminRepository;
import com.snapfind.admin.AdminRole;
import com.snapfind.auth.dto.AuthDtos;
import com.snapfind.common.DuplicateResourceException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.*;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("AuthService Unit Tests")
class AuthServiceTest {

    @Mock AdminRepository adminRepository;
    @Mock PasswordEncoder passwordEncoder;
    @Mock JwtService jwtService;
    @Mock OtpStore otpStore;

    @InjectMocks AuthService authService;

    private Admin sampleAdmin;

    @BeforeEach
    void setUp() {
        sampleAdmin = Admin.builder()
                .id(UUID.randomUUID())
                .name("Alice")
                .email("alice@example.com")
                .passwordHash("$2a$10$hashedpw")
                .role(AdminRole.ADMIN)
                .build();
    }

    // ── register ──────────────────────────────────────────────────────────────

    @Test
    @DisplayName("register: success creates admin and returns token")
    void register_success() {
        when(adminRepository.findByEmail("alice@example.com")).thenReturn(Optional.empty());
        when(passwordEncoder.encode("secret123")).thenReturn("$2a$10$hashedpw");
        when(adminRepository.save(any(Admin.class))).thenReturn(sampleAdmin);
        when(jwtService.generateToken(any(), anyString(), anyString())).thenReturn("jwt.token.here");

        AuthDtos.RegisterRequest req = new AuthDtos.RegisterRequest("Alice", "alice@example.com", "secret123");
        AuthDtos.AuthResponse resp = authService.register(req);

        assertThat(resp.token()).isEqualTo("jwt.token.here");
        assertThat(resp.email()).isEqualTo("alice@example.com");
        verify(adminRepository).save(any(Admin.class));
    }

    @Test
    @DisplayName("register: duplicate email throws DuplicateResourceException")
    void register_duplicateEmail_throws() {
        when(adminRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(sampleAdmin));

        AuthDtos.RegisterRequest req = new AuthDtos.RegisterRequest("Alice", "alice@example.com", "secret123");
        assertThatThrownBy(() -> authService.register(req))
                .isInstanceOf(DuplicateResourceException.class);

        verify(adminRepository, never()).save(any());
    }

    // ── login ─────────────────────────────────────────────────────────────────

    @Test
    @DisplayName("login: correct credentials returns token")
    void login_success() {
        when(adminRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(sampleAdmin));
        when(passwordEncoder.matches("secret123", "$2a$10$hashedpw")).thenReturn(true);
        when(jwtService.generateToken(any(), anyString(), anyString())).thenReturn("valid.jwt");

        AuthDtos.LoginRequest req = new AuthDtos.LoginRequest("alice@example.com", "secret123");
        AuthDtos.AuthResponse resp = authService.login(req);

        assertThat(resp.token()).isEqualTo("valid.jwt");
    }

    @Test
    @DisplayName("login: unknown email throws BadCredentialsException")
    void login_unknownEmail_throws() {
        when(adminRepository.findByEmail("ghost@example.com")).thenReturn(Optional.empty());

        AuthDtos.LoginRequest req = new AuthDtos.LoginRequest("ghost@example.com", "pw");
        assertThatThrownBy(() -> authService.login(req))
                .isInstanceOf(BadCredentialsException.class)
                .hasMessageContaining("Invalid email or password");
    }

    @Test
    @DisplayName("login: wrong password throws BadCredentialsException")
    void login_wrongPassword_throws() {
        when(adminRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(sampleAdmin));
        when(passwordEncoder.matches("wrongpw", "$2a$10$hashedpw")).thenReturn(false);

        AuthDtos.LoginRequest req = new AuthDtos.LoginRequest("alice@example.com", "wrongpw");
        assertThatThrownBy(() -> authService.login(req))
                .isInstanceOf(BadCredentialsException.class);
    }

    // ── forgotPassword ─────────────────────────────────────────────────────────

    @Test
    @DisplayName("forgotPassword: existing email stores OTP and returns generic message")
    void forgotPassword_existingEmail_storesOtp() {
        when(adminRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(sampleAdmin));

        AuthDtos.ForgotPasswordRequest req = new AuthDtos.ForgotPasswordRequest("alice@example.com");
        AuthDtos.MessageResponse resp = authService.forgotPassword(req);

        assertThat(resp.message()).isEqualTo("OTP sent if account exists");
        verify(otpStore).put(eq("alice@example.com"), anyString());
    }

    @Test
    @DisplayName("forgotPassword: unknown email still returns generic message (no enumeration)")
    void forgotPassword_unknownEmail_returnsSameMessage() {
        when(adminRepository.findByEmail("ghost@x.com")).thenReturn(Optional.empty());

        AuthDtos.ForgotPasswordRequest req = new AuthDtos.ForgotPasswordRequest("ghost@x.com");
        AuthDtos.MessageResponse resp = authService.forgotPassword(req);

        assertThat(resp.message()).isEqualTo("OTP sent if account exists");
        verify(otpStore, never()).put(anyString(), anyString());
    }

    // ── verifyOtp ──────────────────────────────────────────────────────────────

    @Test
    @DisplayName("verifyOtp: valid OTP resets password and invalidates entry")
    void verifyOtp_success() {
        OtpStore.OtpEntry entry = new OtpStore.OtpEntry("123456", Instant.now().plusSeconds(300), "alice@example.com");
        when(otpStore.get("alice@example.com")).thenReturn(entry);
        when(adminRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(sampleAdmin));
        when(passwordEncoder.encode("newpass1")).thenReturn("$2a$10$newhash");

        AuthDtos.VerifyOtpRequest req = new AuthDtos.VerifyOtpRequest("alice@example.com", "123456", "newpass1");
        AuthDtos.MessageResponse resp = authService.verifyOtp(req);

        assertThat(resp.message()).isEqualTo("Password reset successful");
        verify(adminRepository).save(sampleAdmin);
        verify(otpStore).invalidate("alice@example.com");
    }

    @Test
    @DisplayName("verifyOtp: null entry throws BadCredentialsException")
    void verifyOtp_nullEntry_throws() {
        when(otpStore.get("alice@example.com")).thenReturn(null);

        AuthDtos.VerifyOtpRequest req = new AuthDtos.VerifyOtpRequest("alice@example.com", "111111", "newpass1");
        assertThatThrownBy(() -> authService.verifyOtp(req))
                .isInstanceOf(BadCredentialsException.class)
                .hasMessageContaining("Invalid or expired OTP");
    }

    @Test
    @DisplayName("verifyOtp: wrong OTP code throws BadCredentialsException")
    void verifyOtp_wrongCode_throws() {
        OtpStore.OtpEntry entry = new OtpStore.OtpEntry("654321", Instant.now().plusSeconds(300), "alice@example.com");
        when(otpStore.get("alice@example.com")).thenReturn(entry);

        AuthDtos.VerifyOtpRequest req = new AuthDtos.VerifyOtpRequest("alice@example.com", "000000", "newpass1");
        assertThatThrownBy(() -> authService.verifyOtp(req))
                .isInstanceOf(BadCredentialsException.class);
    }

    @Test
    @DisplayName("verifyOtp: expired OTP throws BadCredentialsException")
    void verifyOtp_expiredOtp_throws() {
        OtpStore.OtpEntry entry = new OtpStore.OtpEntry("123456", Instant.now().minusSeconds(1), "alice@example.com");
        when(otpStore.get("alice@example.com")).thenReturn(entry);

        AuthDtos.VerifyOtpRequest req = new AuthDtos.VerifyOtpRequest("alice@example.com", "123456", "newpass1");
        assertThatThrownBy(() -> authService.verifyOtp(req))
                .isInstanceOf(BadCredentialsException.class);
    }
}

