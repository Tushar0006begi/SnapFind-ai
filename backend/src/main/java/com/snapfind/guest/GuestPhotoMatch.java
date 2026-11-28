package com.snapfind.guest;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "guest_photo_matches", uniqueConstraints = @UniqueConstraint(columnNames = {"guest_session_id", "photo_id"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GuestPhotoMatch {

    @Id
    @GeneratedValue
    private UUID id;

    @Column(name = "guest_session_id", nullable = false)
    private UUID guestSessionId;

    @Column(name = "photo_id", nullable = false)
    private UUID photoId;

    @Column(name = "similarity_score", nullable = false, precision = 6, scale = 5)
    private BigDecimal similarityScore;

    @CreationTimestamp
    @Column(name = "matched_at", updatable = false)
    private OffsetDateTime matchedAt;

    @Column(nullable = false)
    @Builder.Default
    private boolean notified = false;
}
