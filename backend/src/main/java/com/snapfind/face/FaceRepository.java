package com.snapfind.face;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface FaceRepository extends JpaRepository<Face, UUID> {

    List<Face> findByVectorRefIdIn(List<String> vectorRefIds);

    List<Face> findByPhotoId(UUID photoId);
}
