from pydantic import BaseModel
from typing import List, Optional


class ReelPhotoInput(BaseModel):
    photo_id: str
    image_url: str          # signed URL the AI service can fetch
    detection_confidence: Optional[float] = None  # used to help pick the "best" shots


class GenerateReelRequest(BaseModel):
    guest_session_id: str
    photos: List[ReelPhotoInput]
    max_photos: int = 25
    seconds_per_photo: float = 2.0
    music_track: Optional[str] = None  # path/URL to a royalty-free track bundled on the AI service


class GenerateReelResponse(BaseModel):
    guest_session_id: str
    video_path: str          # local path on the AI service; the backend copies/uploads it to storage
    duration_seconds: float
    photo_count: int
