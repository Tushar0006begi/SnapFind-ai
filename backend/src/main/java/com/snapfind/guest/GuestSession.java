package com.snapfind.guest;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * A guest's "no login required" identity for one event: created the moment
 * they submit a selfie, referenced afterwards by an opaque session_token
 * stored client-side (see frontend/src/pages/GuestGalleryPage.jsx).
 */
@Entity
@Table(name = "guest_sessions")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GuestSession {

    @Id
    @GeneratedValue
    private UUID id;

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(name = "session_token", nullable = false, unique = true, length = 100)
    private String sessionToken;

    @Column(name = "selfie_vector_ref_id", length = 100)
    private String selfieVectorRefId;

    private String email;
    private String phone;

    @Column(name = "notify_opt_in", nullable = false)
    @Builder.Default
    private boolean notifyOptIn = false;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private OffsetDateTime createdAt;

    @Column(name = "last_active_at", nullable = false)
    private OffsetDateTime lastActiveAt;

    @Column(name = "expires_at", nullable = false)
    private OffsetDateTime expiresAt;
}
