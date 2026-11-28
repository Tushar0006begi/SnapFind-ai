import logging

import cv2
import numpy as np
from fastapi import APIRouter, File, HTTPException, Request, UploadFile

from app.models.schemas import BoundingBox, DetectFacesResponse, DetectedFace, GuestMatch
from app.services import face_service, vector_store

logger = logging.getLogger("snapfind.faces")
router = APIRouter(prefix="/faces", tags=["Faces"])


def _read_image(file_bytes: bytes) -> np.ndarray:
    try:
        from PIL import Image, ImageOps
        import pillow_heif
        pillow_heif.register_heif_opener()
        import io
        pil_img = Image.open(io.BytesIO(file_bytes))
        pil_img = ImageOps.exif_transpose(pil_img)
        pil_img = pil_img.convert("RGB")
        return cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)
    except Exception as e:
        logger.warning("PIL image read fallback to cv2: %s", e)
        arr = np.frombuffer(file_bytes, dtype=np.uint8)
        image = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if image is None:
            raise HTTPException(status_code=400, detail="Could not decode image")
        return image


@router.post("/detect-and-index", response_model=DetectFacesResponse)
async def detect_and_index_faces(
    request: Request,
    event_id: str,
    photo_id: str,
):
    content_type = request.headers.get("content-type", "")
    image_bytes = None

    if "multipart/form-data" in content_type.lower():
        try:
            form = await request.form()
            file_item = form.get("file") or form.get("photo")
            if file_item and hasattr(file_item, "read"):
                res = file_item.read()
                image_bytes = await res if hasattr(res, "__await__") else res
        except Exception as e:
            logger.warning("Failed to parse form data: %s", e)

    if not image_bytes:
        try:
            image_bytes = await request.body()
        except Exception as e:
            logger.warning("Failed to read raw body: %s", e)

    if not image_bytes:
        raise HTTPException(status_code=400, detail="Missing photo image payload")

    image = _read_image(image_bytes)

    detected = face_service.detect_and_embed(image)

    faces_out = []
    for face in detected:
        vector_ref_id = vector_store.add_embedding(event_id, face.embedding, pool="photos")

        guest_matches_raw = vector_store.search(event_id, face.embedding, top_k=5, pool="guests")
        guest_matches = [
            GuestMatch(guest_vector_ref_id=ref_id, similarity_score=round(score, 5))
            for ref_id, score in guest_matches_raw
            if score >= 0.55
        ]

        x, y, w, h = face.bbox
        faces_out.append(
            DetectedFace(
                vector_ref_id=vector_ref_id,
                bbox=BoundingBox(x=x, y=y, width=w, height=h),
                detection_confidence=round(face.confidence, 4),
                guest_matches=guest_matches,
            )
        )

    logger.info("event_id=%s photo_id=%s detected_faces=%d", event_id, photo_id, len(faces_out))
    return DetectFacesResponse(
        photo_id=photo_id,
        faces=faces_out,
    )
