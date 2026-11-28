package com.snapfind.reel;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.OffsetDateTime;
import java.util.UUID;

/** Phase 9 (optional): a per-guest highlight reel video. */
@Entity
@Table(name = "highlight_reels")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class HighlightReel {

    @Id
    @GeneratedValue
    private UUID id;

    @Column(name = "guest_session_id", nullable = false)
    private UUID guestSessionId;

    @Column(name = "video_url", columnDefinition = "TEXT")
    private String videoUrl;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private ReelStatus status = ReelStatus.PENDING;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private OffsetDateTime createdAt;
}
