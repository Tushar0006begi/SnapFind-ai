# SnapFind AI Face & Reel Service (Python 3.12 + InsightFace + FAISS + FFmpeg)
FROM python:3.12-slim
WORKDIR /app

# System dependencies for OpenCV, InsightFace, and MoviePy/FFmpeg
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    libgl1 \
    libglib2.0-0 \
    build-essential \
    g++ \
    curl \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app

RUN mkdir -p /app/storage/faiss_indexes /app/storage/reels

EXPOSE 8000

# Single worker so in-memory FAISS indexes stay consistent across requests
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
