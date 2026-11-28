import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import faces, search, reels

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")

app = FastAPI(
    title="SnapFind AI - Face Service",
    description="Face detection, embedding, and similarity search for SnapFind AI",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # tighten to the Spring Boot backend's origin in production
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(faces.router)
app.include_router(search.router)
app.include_router(reels.router)


@app.get("/health")
def health():
    return {"status": "ok"}
