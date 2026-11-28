"""
Phase 9 (optional): "AI creates a short video for each guest."

    120 Photos -> Choose Best 25 -> Add Music -> Generate Reel

Picking the "best" shots here is a simple heuristic (highest face-detection
confidence = sharpest, most front-facing shot of the guest) rather than a
full aesthetic-quality model — swap `pick_best_photos` for something fancier
(NIMA/aesthetic scoring, blur detection, etc.) if you want a stronger cut.

Requires the `ffmpeg` binary to be available on PATH (moviepy shells out to
it). On Debian/Ubuntu: `apt-get install ffmpeg`.
"""
from __future__ import annotations

import logging
import os
import tempfile
import uuid
from pathlib import Path
from typing import List

import httpx

from app.models.reel_schemas import GenerateReelRequest, ReelPhotoInput

logger = logging.getLogger("snapfind.reel")

OUTPUT_DIR = Path(os.environ.get("SNAPFIND_REEL_OUTPUT_DIR", "./storage/reels"))


def pick_best_photos(photos: List[ReelPhotoInput], max_photos: int) -> List[ReelPhotoInput]:
    if len(photos) <= max_photos:
        return photos
    ranked = sorted(photos, key=lambda p: p.detection_confidence or 0.0, reverse=True)
    return ranked[:max_photos]


def _download_image(url: str, dest_dir: Path) -> Path:
    dest = dest_dir / f"{uuid.uuid4()}.jpg"
    with httpx.stream("GET", url, timeout=30.0) as response:
        response.raise_for_status()
        with open(dest, "wb") as f:
            for chunk in response.iter_bytes():
                f.write(chunk)
    return dest


def generate_reel(request: GenerateReelRequest) -> tuple[str, float]:
    """Builds an MP4 slideshow from the guest's best photos. Returns (video_path, duration_seconds)."""
    from moviepy.editor import ImageClip, concatenate_videoclips, AudioFileClip, CompositeAudioClip

    photos = pick_best_photos(request.photos, request.max_photos)
    if not photos:
        raise ValueError("No photos supplied for highlight reel")

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory() as tmp:
        tmp_path = Path(tmp)
        local_paths = [_download_image(p.image_url, tmp_path) for p in photos]

        clips = [
            ImageClip(str(path)).set_duration(request.seconds_per_photo).crossfadein(0.4)
            for path in local_paths
        ]
        video = concatenate_videoclips(clips, method="compose", padding=-0.4)

        if request.music_track and Path(request.music_track).exists():
            audio = AudioFileClip(request.music_track).subclip(0, video.duration)
            video = video.set_audio(CompositeAudioClip([audio]))

        output_path = OUTPUT_DIR / f"{request.guest_session_id}-{uuid.uuid4().hex[:8]}.mp4"
        video.write_videofile(
            str(output_path),
            fps=24,
            codec="libx264",
            audio_codec="aac" if request.music_track else None,
            logger=None,  # suppress moviepy's proglog spam in server logs
        )

        duration = video.duration
        video.close()
        for clip in clips:
            clip.close()

        logger.info("Generated highlight reel for guest_session=%s photos=%d duration=%.1fs",
                    request.guest_session_id, len(photos), duration)

        return str(output_path), duration
