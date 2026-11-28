package com.snapfind.face;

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
 * One row per face detected in a photo. The actual 512-d embedding lives in
 * the AI service's FAISS index; {@link #vectorRefId} is the join key back to
 * it. Keeping the embedding out of Postgres keeps this table light and lets
 * the vector index be swapped independently (see ai-service/app/services/vector_store.py).
 */
@Entity
@Table(name = "faces")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Face {

    @Id
    @GeneratedValue
    private UUID id;

    @Column(name = "photo_id", nullable = false)
    private UUID photoId;

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(name = "vector_ref_id", nullable = false, length = 100)
    private String vectorRefId;

    @Column(name = "bbox_x", nullable = false)
    private Integer bboxX;

    @Column(name = "bbox_y", nullable = false)
    private Integer bboxY;

    @Column(name = "bbox_width", nullable = false)
    private Integer bboxWidth;

    @Column(name = "bbox_height", nullable = false)
    private Integer bboxHeight;

    @Column(name = "detection_confidence", precision = 5, scale = 4)
    private java.math.BigDecimal detectionConfidence;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private OffsetDateTime createdAt;
}
