from pydantic import BaseModel, Field
from typing import List, Optional


class BoundingBox(BaseModel):
    x: int
    y: int
    width: int
    height: int


class GuestMatch(BaseModel):
    """A face in a newly-uploaded photo matched an opted-in guest's stored selfie (Phase 8 notifications)."""
    guest_vector_ref_id: str
    similarity_score: float = Field(..., ge=0.0, le=1.0)


class DetectedFace(BaseModel):
    vector_ref_id: str
    bbox: BoundingBox
    detection_confidence: float
    guest_matches: List[GuestMatch] = Field(default_factory=list)


class DetectFacesResponse(BaseModel):
    photo_id: str
    faces: List[DetectedFace]


class IndexFaceRequest(BaseModel):
    event_id: str
    photo_id: str


class SimilarityMatch(BaseModel):
    vector_ref_id: str
    similarity_score: float = Field(..., ge=0.0, le=1.0)
    photo_id: Optional[str] = None  # resolved by the backend, not by this service


class SearchSimilarResponse(BaseModel):
    query_vector_ref_id: str
    matches: List[SimilarityMatch]
    guest_vector_ref_id: Optional[str] = None  # set when persist_selfie=True, for later notification matching


class SearchSimilarRequest(BaseModel):
    event_id: str
    top_k: int = 50
    min_similarity: float = 0.55
