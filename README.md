# SnapFind AI — Full-Stack Implementation

A complete, working implementation of the SnapFind AI plan: database,
backend, AI service, and guest-facing frontend. Every phase in the original
plan has real, running code behind it — see the table below for what maps
where.

## What's implemented — mapped to your original plan's phases

| Phase | What's built |
|---|---|
| 1 — Planning | This scaffold: schema, architecture, all three services |
| 2 — Event Management | `Event` CRUD, custom URL slugs, QR generation (ZXing), JWT-protected admin API |
| 3 — Photo Upload | Batch/folder upload, **async** AI processing (doesn't block the request), thumbnail generation |
| 4 — AI Processing | InsightFace (RetinaFace + ArcFace) detect -> embed -> FAISS index, per-event pools |
| 5 — Guest Experience | Selfie upload -> similarity search, no login required |
| 6 — Personalized Gallery | Category filters, infinite scroll, lightbox — React frontend |
| 7 — Download | Single photo + ZIP download, both via signed URLs |
| 8 — Notifications | Opted-in guests' selfies are matched against *every new upload*; email (SendGrid) + SMS (Twilio) channels, dev-mode logging when no API keys are set |
| 9 — Highlight Reel (optional) | MoviePy/FFmpeg slideshow generation on the AI service, triggered async from a guest's best-matched photos |
| 10 — Privacy | Signed, time-limited URLs for every photo/ZIP/reel link; event expiry; guest session absolute + inactivity expiry; per-request download cap |
| 11 — Admin Dashboard | One aggregated endpoint: photo processing status, analytics totals, notification history |

**Auth:** full JWT flow (`/api/auth/register`, `/api/auth/login`), `SecurityConfig` protecting `/api/admin/**`, guest/public routes open.

**Intentionally left as follow-ups** (called out in code comments where relevant):
- Real object storage (`LocalDiskStorageService` -> swap for an S3/MinIO implementation of `StorageService`, no other code changes needed)
- A cumulative (not just per-request) download cap, backed by `analytics_events`
- Refresh tokens / logout / password reset for admin auth
- WhatsApp channel (Twilio's WhatsApp API is a one-line change from the existing `SmsNotificationChannel`)
- A proper image-quality model for highlight reel photo selection (currently ranks by face-detection confidence)

## Layout

```
database/       PostgreSQL schema — events, photos, faces, guest sessions, matches, analytics, admins, highlight reels
backend/        Spring Boot 3 (Java 21) — everything except face ML and video generation
ai-service/     FastAPI + InsightFace + FAISS + MoviePy/FFmpeg — face detect/embed/search + highlight reels
frontend/       React + Vite + Tailwind — the guest-facing gallery (post-QR-scan)
```

Backend package map, if you're navigating cold:
```
event/          Phase 2 — Event, EventCategory, QR generation
photo/          Phase 3 — Photo, batch upload, async processing, thumbnails
face/           Phase 4 bridge — AiServiceClient + DTOs matching the FastAPI contract
guest/          Phase 5-8 — GuestSession, GuestPhotoMatch, search/gallery/download/notify
notification/   Phase 8 — email + SMS channels
reel/           Phase 9 — HighlightReel + generation orchestration
storage/        Phase 10 — StorageService, SignedUrlService, FileServingController
auth/           JWT auth for admin routes
admin/          Admin entity + Phase 11 dashboard
analytics/      Write-side event log backing the dashboard
```

## Running locally

**Database**
```bash
createdb snapfind
psql snapfind -f database/schema.sql
```

**Backend** (needs Java 21, Maven, Postgres running)
```bash
cd backend
mvn spring-boot:run
# Swagger UI: http://localhost:8080/swagger-ui.html
```

**AI service** (needs Python 3.10+ and the `ffmpeg` binary on PATH; first run downloads the InsightFace model pack)
```bash
cd ai-service
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
# Docs: http://localhost:8000/docs
```

**Frontend**
```bash
cd frontend
npm install
npm run dev
# http://localhost:5173/event/RP2027  (use a customUrl that exists in your DB)
```

**Note on shared storage:** `PhotoProcessingService` and `ReelService` assume the backend and AI service can both read/write the same `storage/` directory (typical with a shared Docker volume). If you run them on separate machines, point `app.storage.*` (backend) and `SNAPFIND_INDEX_DIR`/`SNAPFIND_REEL_OUTPUT_DIR` (AI service) at a real shared filesystem or move to S3.

## Getting a first admin account + testing the flow

```bash
# 1. Register an admin
curl -X POST http://localhost:8080/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Admin","email":"admin@example.com","password":"changeme123"}'
# -> returns a JWT in `token`

# 2. Create an event (use the token from step 1)
curl -X POST http://localhost:8080/api/admin/events \
  -H "Authorization: Bearer <token>" -H "Content-Type: application/json" \
  -d '{"name":"Wedding of Rahul & Priya","eventType":"WEDDING","customUrl":"RP2027","eventDate":"2026-08-01","expiryDate":"2026-12-01","categories":["Mehendi","Haldi","Reception"]}'

# 3. Upload photos (batch, tagged with a category)
curl -X POST "http://localhost:8080/api/admin/events/<eventId>/photos?category=Mehendi" \
  -H "Authorization: Bearer <token>" \
  -F "files=@photo1.jpg" -F "files=@photo2.jpg"

# 4. Open the guest gallery
open http://localhost:5173/event/RP2027
```
