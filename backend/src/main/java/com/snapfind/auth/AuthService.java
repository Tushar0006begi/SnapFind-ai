package com.snapfind.auth;

import com.snapfind.admin.Admin;
import com.snapfind.admin.AdminRepository;
import com.snapfind.admin.AdminRole;
import com.snapfind.auth.dto.AuthDtos;
import com.snapfind.common.DuplicateResourceException;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final AdminRepository adminRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final OtpStore otpStore;

    private static final SecureRandom RANDOM = new SecureRandom();

    @Transactional
    public AuthDtos.AuthResponse register(AuthDtos.RegisterRequest request) {
        if (adminRepository.findByEmail(request.email()).isPresent()) {
            throw new DuplicateResourceException("An account with this email already exists");
        }

        Admin admin = Admin.builder()
                .name(request.name())
                .email(request.email())
                .passwordHash(passwordEncoder.encode(request.password()))
                .role(AdminRole.ADMIN)
                .build();
        admin = adminRepository.save(admin);

        return toAuthResponse(admin);
    }

    public AuthDtos.AuthResponse login(AuthDtos.LoginRequest request) {
        Admin admin = adminRepository.findByEmail(request.email())
                .orElseThrow(() -> new BadCredentialsException("Invalid email or password"));

        if (!passwordEncoder.matches(request.password(), admin.getPasswordHash())) {
            throw new BadCredentialsException("Invalid email or password");
        }

        return toAuthResponse(admin);
    }

    /**
     * Generates and stores a 6-digit OTP for the given email.
     * Always returns a generic message to avoid account enumeration.
     */
    public AuthDtos.MessageResponse forgotPassword(AuthDtos.ForgotPasswordRequest request) {
        Optional<Admin> adminOpt = adminRepository.findByEmail(request.email());
        if (adminOpt.isPresent()) {
            String code = String.format("%06d", RANDOM.nextInt(1_000_000));
            otpStore.put(request.email(), code);
            // In dev: log to console. Real email sending is out of scope.
            System.out.println("[OTP] Code for " + request.email() + ": " + code);
        }
        return new AuthDtos.MessageResponse("OTP sent if account exists");
    }

    /**
     * Verifies the OTP and updates the password if valid.
     * Throws BadCredentialsException (→ 400) when OTP is invalid or expired.
     */
    @Transactional
    public AuthDtos.MessageResponse verifyOtp(AuthDtos.VerifyOtpRequest request) {
        OtpStore.OtpEntry entry = otpStore.get(request.email());

        if (entry == null || !entry.code().equals(request.otp()) || Instant.now().isAfter(entry.expiry())) {
            throw new BadCredentialsException("Invalid or expired OTP");
        }

        Admin admin = adminRepository.findByEmail(request.email())
                .orElseThrow(() -> new BadCredentialsException("Invalid or expired OTP"));

        admin.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        adminRepository.save(admin);
        otpStore.invalidate(request.email());

        return new AuthDtos.MessageResponse("Password reset successful");
    }

    private AuthDtos.AuthResponse toAuthResponse(Admin admin) {
        String token = jwtService.generateToken(admin.getId(), admin.getEmail(), admin.getRole().name());
        return new AuthDtos.AuthResponse(token, admin.getId(), admin.getName(), admin.getEmail(), admin.getRole().name());
    }
}

