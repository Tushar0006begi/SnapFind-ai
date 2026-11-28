"""
Face detection + embedding generation.

Uses InsightFace's `buffalo_l` model pack, which bundles:
  - RetinaFace for detection (+ 5-point landmarks)
  - ArcFace (ResNet100) for 512-d face embeddings

The FaceAnalysis app is loaded once per process (models are large) and reused
across requests.
"""
from __future__ import annotations

import logging
from typing import List, Tuple

import numpy as np

logger = logging.getLogger("snapfind.face_service")

_APP = None  # lazily-initialized insightface.app.FaceAnalysis instance


def _get_app():
    """Lazily load the InsightFace model pack (expensive, so do it once)."""
    global _APP
    if _APP is None:
        from insightface.app import FaceAnalysis

        _APP = FaceAnalysis(name="buffalo_l", providers=["CPUExecutionProvider"])
        _APP.prepare(ctx_id=0, det_size=(640, 640))
        logger.info("InsightFace buffalo_l model pack loaded")
    return _APP


class DetectedFace:
    def __init__(self, embedding: np.ndarray, bbox: Tuple[int, int, int, int], confidence: float):
        self.embedding = embedding  # 512-d, L2-normalized
        self.bbox = bbox  # (x, y, width, height)
        self.confidence = confidence


def detect_and_embed(image_bgr: np.ndarray) -> List[DetectedFace]:
    """
    Run detection + embedding extraction on a single image.

    Args:
        image_bgr: OpenCV-style BGR numpy array.

    Returns:
        One DetectedFace per face found in the image.
    """
    app = _get_app()
    faces = app.get(image_bgr)

    results: List[DetectedFace] = []
    for face in faces:
        x1, y1, x2, y2 = [int(v) for v in face.bbox]
        width, height = max(0, x2 - x1), max(0, y2 - y1)

        embedding = face.normed_embedding.astype(np.float32)  # already L2-normalized, 512-d
        confidence = float(face.det_score)

        results.append(DetectedFace(embedding=embedding, bbox=(x1, y1, width, height), confidence=confidence))

    return results


def embed_single_face(image_bgr: np.ndarray) -> DetectedFace | None:
    """
    Convenience helper for the guest selfie flow: expects (and returns) a
    single dominant face. If multiple faces are found, the highest-confidence
    one is used (guests sometimes have someone in the background).
    """
    faces = detect_and_embed(image_bgr)
    if not faces:
        return None
    return max(faces, key=lambda f: f.confidence)
