package com.snapfind.photo;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface PhotoRepository extends JpaRepository<Photo, UUID> {

    Page<Photo> findByEventIdAndCategory_Id(UUID eventId, UUID categoryId, Pageable pageable);

    Page<Photo> findByEventId(UUID eventId, Pageable pageable);

    List<Photo> findByIdIn(List<UUID> ids);

    long countByEventId(UUID eventId);

    long countByEventIdAndProcessingStatus(UUID eventId, ProcessingStatus status);
}
