import logging

import cv2
import numpy as np
from fastapi import APIRouter, File, HTTPException, Request, UploadFile

from app.models.schemas import SearchSimilarResponse, SimilarityMatch
from app.services import face_service, vector_store

logger = logging.getLogger("snapfind.search")
router = APIRouter(prefix="/search", tags=["Search"])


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


@router.post("/selfie", response_model=SearchSimilarResponse)
async def search_by_selfie(
    request: Request,
    event_id: str,
    top_k: int = 50,
    min_similarity: float = 0.55,
    persist_selfie: bool = False,
):
    content_type = request.headers.get("content-type", "")
    image_bytes = None

    if "multipart/form-data" in content_type.lower():
        try:
            form = await request.form()
            file_item = form.get("file") or form.get("selfie")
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

    logger.info("search_by_selfie called: content_type=%s, body_len=%d", content_type, len(image_bytes) if image_bytes else 0)

    if not image_bytes:
        raise HTTPException(status_code=400, detail="Missing selfie image payload")

    image = _read_image(image_bytes)

    face = face_service.embed_single_face(image)
    if face is None:
        raise HTTPException(status_code=422, detail="No face detected in selfie. Please try a clearer photo.")

    raw_matches = vector_store.search(event_id, face.embedding, top_k=top_k, pool="photos")

    matches = [
        SimilarityMatch(vector_ref_id=ref_id, similarity_score=round(score, 5))
        for ref_id, score in raw_matches
        if score >= min_similarity
    ]

    guest_vector_ref_id = None
    if persist_selfie:
        guest_vector_ref_id = vector_store.add_embedding(event_id, face.embedding, pool="guests")

    logger.info("event_id=%s selfie_matches=%d (of %d candidates) persisted=%s",
                event_id, len(matches), len(raw_matches), persist_selfie)

    return SearchSimilarResponse(
        query_vector_ref_id="selfie-query",
        matches=matches,
        guest_vector_ref_id=guest_vector_ref_id,
    )
