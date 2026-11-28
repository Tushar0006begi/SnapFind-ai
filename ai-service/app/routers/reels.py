import logging

from fastapi import APIRouter, HTTPException

from app.models.reel_schemas import GenerateReelRequest, GenerateReelResponse
from app.services import reel_service

logger = logging.getLogger("snapfind.reel_router")
router = APIRouter(prefix="/reels", tags=["Highlight Reels"])


@router.post("/generate", response_model=GenerateReelResponse)
async def generate_reel(request: GenerateReelRequest):
    """
    Phase 9 (optional): builds a short MP4 slideshow from a guest's best
    matched photos. This runs synchronously and can take tens of seconds for
    ~25 photos — the backend should call this from a background job/queue,
    not from a request a guest is actively waiting on (see
    reel/ReelService.java on the Spring side).
    """
    try:
        video_path, duration = reel_service.generate_reel(request)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except Exception as e:
        logger.exception("Highlight reel generation failed for guest_session=%s", request.guest_session_id)
        raise HTTPException(status_code=500, detail=f"Reel generation failed: {e}")

    return GenerateReelResponse(
        guest_session_id=request.guest_session_id,
        video_path=video_path,
        duration_seconds=round(duration, 2),
        photo_count=min(len(request.photos), request.max_photos),
    )
