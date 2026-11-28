"""
Per-event FAISS vector index for face embeddings.

MVP design: one flat (IndexIDMap2 + IndexFlatIP) index per (event_id, pool),
kept in memory and periodically persisted to disk. Because embeddings are
L2-normalized, inner product == cosine similarity, so IndexFlatIP gives us
cosine search directly.

Two pools per event:
  - "photos": embeddings of faces found in photographer-uploaded photos
  - "guests": embeddings of guests who opted in to "notify me" (Phase 8) —
    kept separate so future photo uploads can be matched *against* opted-in
    guests without polluting the main photo-search index.

For production scale, swap this module for a managed vector DB (Qdrant/Milvus)
behind the same interface -- routers/services never touch FAISS directly,
only this module.
"""
from __future__ import annotations

import os
import threading
import uuid
from pathlib import Path
from typing import List, Tuple

import faiss
import numpy as np

EMBEDDING_DIM = 512
INDEX_DIR = Path(os.environ.get("SNAPFIND_INDEX_DIR", "./storage/faiss_indexes"))

_lock = threading.Lock()
_indexes: dict[str, faiss.IndexIDMap2] = {}
_id_to_ref: dict[str, dict[int, str]] = {}  # "{event_id}:{pool}" -> {int_id: vector_ref_id}


def _index_key(event_id: str, pool: str) -> str:
    return f"{event_id}:{pool}"


def _index_path(event_id: str, pool: str) -> Path:
    return INDEX_DIR / f"{event_id}-{pool}.faiss"


import json
import logging

logger = logging.getLogger("snapfind.vector_store")


def _ref_map_path(event_id: str, pool: str) -> Path:
    return INDEX_DIR / f"{event_id}-{pool}.json"


def _get_or_create_index(event_id: str, pool: str) -> faiss.IndexIDMap2:
    key = _index_key(event_id, pool)
    with _lock:
        if key not in _indexes:
            INDEX_DIR.mkdir(parents=True, exist_ok=True)
            path = _index_path(event_id, pool)
            _id_to_ref.setdefault(key, {})
            if path.exists():
                base_index = faiss.read_index(str(path))
                index = faiss.IndexIDMap2(base_index) if not isinstance(base_index, faiss.IndexIDMap2) else base_index
                ref_p = _ref_map_path(event_id, pool)
                if ref_p.exists():
                    try:
                        with open(ref_p, "r", encoding="utf-8") as f:
                            data = json.load(f)
                            _id_to_ref[key] = {int(k): v for k, v in data.items()}
                    except Exception as e:
                        logger.warning("Failed to load ref map: %s", e)
            else:
                flat = faiss.IndexFlatIP(EMBEDDING_DIM)
                index = faiss.IndexIDMap2(flat)
            _indexes[key] = index
        return _indexes[key]


def _persist(event_id: str, pool: str) -> None:
    key = _index_key(event_id, pool)
    faiss.write_index(_indexes[key], str(_index_path(event_id, pool)))
    ref_map = _id_to_ref.get(key, {})
    try:
        with open(_ref_map_path(event_id, pool), "w", encoding="utf-8") as f:
            json.dump({str(k): v for k, v in ref_map.items()}, f)
    except Exception as e:
        logger.warning("Failed to save ref map: %s", e)


def add_embedding(event_id: str, embedding: np.ndarray, pool: str = "photos") -> str:
    """Add a single face embedding to the event's index. Returns a vector_ref_id."""
    key = _index_key(event_id, pool)
    index = _get_or_create_index(event_id, pool)
    vector_ref_id = str(uuid.uuid4())
    int_id = abs(hash(vector_ref_id)) % (2**63 - 1)

    vec = embedding.reshape(1, -1).astype(np.float32)
    faiss.normalize_L2(vec)

    with _lock:
        index.add_with_ids(vec, np.array([int_id], dtype=np.int64))
        _id_to_ref[key][int_id] = vector_ref_id
        _persist(event_id, pool)

    return vector_ref_id


def search(event_id: str, query_embedding: np.ndarray, top_k: int = 50, pool: str = "photos") -> List[Tuple[str, float]]:
    """Return up to top_k (vector_ref_id, cosine_similarity) pairs, best first."""
    index = _get_or_create_index(event_id, pool)
    if index.ntotal == 0:
        return []

    vec = query_embedding.reshape(1, -1).astype(np.float32)
    faiss.normalize_L2(vec)

    k = min(top_k, index.ntotal)
    scores, ids = index.search(vec, k)

    ref_map = _id_to_ref.get(_index_key(event_id, pool), {})
    results = []
    for score, int_id in zip(scores[0], ids[0]):
        if int_id == -1:
            continue
        ref_id = ref_map.get(int(int_id))
        if ref_id:
            results.append((ref_id, float(score)))
    return results
