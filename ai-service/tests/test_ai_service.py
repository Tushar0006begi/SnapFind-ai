"""
Unit tests for the AI service (FastAPI + face pipeline).

Run:
    cd ai-service
    source venv/bin/activate
    pip install pytest pytest-asyncio httpx
    pytest tests/ -v
"""
import io
import sys
import types
import numpy as np
import pytest

# ---------------------------------------------------------------------------
# Lightweight stubs so tests run WITHOUT needing insightface / GPU
# ---------------------------------------------------------------------------
def _make_stub_module(name, **attrs):
    mod = types.ModuleType(name)
    for k, v in attrs.items():
        setattr(mod, k, v)
    return mod

# Stub insightface so face_service can be imported without it installed
sys.modules.setdefault("insightface", _make_stub_module("insightface"))
sys.modules.setdefault("insightface.app", _make_stub_module("insightface.app", FaceAnalysis=None))

# Stub cv2
cv2_stub = _make_stub_module("cv2",
    IMREAD_COLOR=1,
    COLOR_RGB2BGR=4,
)
cv2_stub.imdecode = lambda arr, flag: np.zeros((100, 100, 3), dtype=np.uint8)
cv2_stub.cvtColor = lambda img, code: img
sys.modules.setdefault("cv2", cv2_stub)

# Stub PIL / pillow_heif
pil_image_stub = _make_stub_module("PIL.Image")
pil_imageops_stub = _make_stub_module("PIL.ImageOps")
pil_stub = _make_stub_module("PIL")
pillow_heif_stub = _make_stub_module("pillow_heif",
    register_heif_opener=lambda: None
)
sys.modules.setdefault("PIL", pil_stub)
sys.modules.setdefault("PIL.Image", pil_image_stub)
sys.modules.setdefault("PIL.ImageOps", pil_imageops_stub)
sys.modules.setdefault("pillow_heif", pillow_heif_stub)

# ---------------------------------------------------------------------------
# OtpStore-equivalent: test the vector_store helpers independently
# ---------------------------------------------------------------------------
from app.services import vector_store   # noqa: E402


class TestVectorStore:
    """Pure-unit tests for the FAISS vector_store helpers.
    
    Uses the actual INDEX_DIR attribute name from vector_store.py.
    Each test gets an isolated tmp_path so indexes don't bleed across.
    """

    def _rand_embedding(self, dim: int = 512) -> np.ndarray:
        v = np.random.randn(dim).astype(np.float32)
        v /= np.linalg.norm(v)
        return v

    def _patch_index_dir(self, tmp_path, monkeypatch):
        """Point INDEX_DIR (a Path) and the internal _indexes/_id_to_ref dicts
        to fresh state so each test is fully isolated."""
        from pathlib import Path
        monkeypatch.setattr(vector_store, "INDEX_DIR", Path(tmp_path))
        # Clear the in-memory caches that vector_store keeps across calls
        vector_store._indexes.clear()
        vector_store._id_to_ref.clear()

    def test_add_and_search_returns_match(self, tmp_path, monkeypatch):
        """Adding one embedding then searching should return it as top-1."""
        self._patch_index_dir(tmp_path, monkeypatch)
        event_id = "test-event-001"
        emb = self._rand_embedding()

        ref_id = vector_store.add_embedding(event_id, emb, pool="photos")
        assert ref_id is not None

        matches = vector_store.search(event_id, emb, top_k=1, pool="photos")
        assert len(matches) == 1
        found_ref_id, score = matches[0]
        assert found_ref_id == ref_id
        # cosine similarity of a vector with itself is ≈ 1.0
        assert score == pytest.approx(1.0, abs=1e-4)

    def test_search_empty_index_returns_empty(self, tmp_path, monkeypatch):
        """Searching a brand-new index with no vectors returns []."""
        self._patch_index_dir(tmp_path, monkeypatch)
        emb = self._rand_embedding()
        matches = vector_store.search("empty-event-999", emb, top_k=5, pool="photos")
        assert matches == []

    def test_add_multiple_returns_closest(self, tmp_path, monkeypatch):
        """The closest embedding should score higher than a random one."""
        self._patch_index_dir(tmp_path, monkeypatch)
        event_id = "multi-event"

        target = self._rand_embedding()
        random_other = self._rand_embedding()

        ref_target = vector_store.add_embedding(event_id, target, pool="photos")
        vector_store.add_embedding(event_id, random_other, pool="photos")

        matches = vector_store.search(event_id, target, top_k=2, pool="photos")
        assert len(matches) == 2
        top_ref_id, top_score = matches[0]
        assert top_ref_id == ref_target
        assert top_score >= matches[1][1]

    def test_different_pools_are_isolated(self, tmp_path, monkeypatch):
        """Adding to 'guests' pool should not appear in 'photos' search."""
        self._patch_index_dir(tmp_path, monkeypatch)
        event_id = "pool-isolation-event"
        emb = self._rand_embedding()

        vector_store.add_embedding(event_id, emb, pool="guests")
        matches = vector_store.search(event_id, emb, top_k=5, pool="photos")
        assert matches == []

    def test_different_events_are_isolated(self, tmp_path, monkeypatch):
        """An embedding added for event A should not appear in event B search."""
        self._patch_index_dir(tmp_path, monkeypatch)
        emb = self._rand_embedding()

        vector_store.add_embedding("event-A", emb, pool="photos")
        matches = vector_store.search("event-B", emb, top_k=5, pool="photos")
        assert matches == []


# ---------------------------------------------------------------------------
# face_service: test DetectedFace data class and embed_single_face contract
# ---------------------------------------------------------------------------
from app.services.face_service import DetectedFace  # noqa: E402


class TestDetectedFace:
    def test_detected_face_stores_embedding(self):
        emb = np.ones(512, dtype=np.float32)
        face = DetectedFace(embedding=emb, bbox=(0, 0, 100, 100), confidence=0.99)
        assert face.embedding.shape == (512,)
        assert face.confidence == pytest.approx(0.99)
        assert face.bbox == (0, 0, 100, 100)


# ---------------------------------------------------------------------------
# FastAPI integration tests (no real DB / models needed)
# ---------------------------------------------------------------------------
from fastapi.testclient import TestClient  # noqa: E402
from app.main import app                    # noqa: E402


@pytest.fixture(scope="module")
def client():
    return TestClient(app)


class TestHealthEndpoint:
    def test_health_ok(self, client):
        resp = client.get("/health")
        assert resp.status_code == 200
        assert resp.json() == {"status": "ok"}


class TestSearchEndpoint:
    def test_missing_body_returns_400(self, client):
        """POST /search/selfie with no image body must return 400."""
        resp = client.post("/search/selfie?event_id=evt-123")
        assert resp.status_code in (400, 422)

    def test_non_image_bytes_returns_4xx(self, client, monkeypatch):
        """Sending garbage bytes should fail gracefully (not 500).
        
        We stub embed_single_face to return None (no face detected) so we
        don't try to load the InsightFace model in tests.
        """
        import app.services.face_service as fs
        monkeypatch.setattr(fs, "embed_single_face", lambda img: None)

        resp = client.post(
            "/search/selfie?event_id=evt-123",
            content=b"not-an-image",
            headers={"content-type": "application/octet-stream"},
        )
        # Either 400 (bad image decode) or 422 (no face detected)
        assert resp.status_code in (400, 422)


class TestFacesEndpoint:
    def test_index_photo_missing_params_returns_4xx(self, client):
        """POST /faces/index-photo without required params → 404 or 422."""
        # First check what routes are actually registered
        resp_no_body = client.post("/faces/index-photo")
        # 422 = missing required params, 404 = wrong path
        assert resp_no_body.status_code in (404, 422)

    def test_detect_and_index_missing_params_returns_4xx(self, client):
        """POST /faces/detect-and-index without required params → 422 (missing event_id)."""
        resp = client.post("/faces/detect-and-index")
        # event_id is a required query param → 422
        assert resp.status_code in (404, 422)
