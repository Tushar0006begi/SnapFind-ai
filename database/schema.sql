-- ============================================================
-- SnapFind AI - PostgreSQL Schema
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- ADMIN / AUTH
-- ============================================================
CREATE TABLE admins (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name            VARCHAR(150) NOT NULL,
    email           VARCHAR(150) UNIQUE NOT NULL,
    password_hash   VARCHAR(255) NOT NULL,
    role            VARCHAR(30)  NOT NULL DEFAULT 'ADMIN', -- ADMIN, SUPER_ADMIN
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- EVENTS
-- ============================================================
CREATE TABLE events (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    admin_id        UUID NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
    name            VARCHAR(200) NOT NULL,             -- "Wedding of Rahul & Priya"
    event_type      VARCHAR(50)  NOT NULL,              -- WEDDING, BIRTHDAY, CORPORATE...
    description     TEXT,
    cover_image_url TEXT,
    custom_url      VARCHAR(100) UNIQUE NOT NULL,       -- RP2027
    event_date      DATE NOT NULL,
    expiry_date     DATE NOT NULL,
    qr_code_url     TEXT,
    status          VARCHAR(20) NOT NULL DEFAULT 'ACTIVE', -- ACTIVE, EXPIRED, ARCHIVED
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_events_custom_url ON events(custom_url);
CREATE INDEX idx_events_admin_id ON events(admin_id);

-- ============================================================
-- EVENT CATEGORIES (Mehendi, Haldi, Reception, etc.)
-- ============================================================
CREATE TABLE event_categories (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id    UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    name        VARCHAR(100) NOT NULL,   -- Mehendi, Haldi, Reception, Sangeet, Party
    sort_order  INT NOT NULL DEFAULT 0,
    UNIQUE (event_id, name)
);

-- ============================================================
-- PHOTOS
-- ============================================================
CREATE TABLE photos (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id            UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    category_id         UUID REFERENCES event_categories(id) ON DELETE SET NULL,
    storage_key         TEXT NOT NULL,       -- S3/MinIO object key
    thumbnail_storage_key TEXT,               -- object key of the resized thumbnail
    original_filename   VARCHAR(255),
    thumbnail_url        TEXT,   -- legacy/unused; signed URLs are generated at read time
    full_url            TEXT,   -- legacy/unused; signed URLs are generated at read time
    width               INT,
    height               INT,
    file_size_bytes     BIGINT,
    processing_status   VARCHAR(20) NOT NULL DEFAULT 'PENDING', -- PENDING, PROCESSING, DONE, FAILED
    uploaded_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_photos_event_id ON photos(event_id);
CREATE INDEX idx_photos_category_id ON photos(category_id);
CREATE INDEX idx_photos_processing_status ON photos(processing_status);

-- ============================================================
-- FACES (one row per detected face within a photo)
-- The actual embedding vector lives in the vector DB (FAISS/Qdrant/Milvus);
-- this table stores the metadata + a reference id used to look it up there.
-- ============================================================
CREATE TABLE faces (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    photo_id            UUID NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
    event_id            UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    vector_ref_id        VARCHAR(100) NOT NULL, -- id of the embedding in the vector DB
    bbox_x              INT NOT NULL,
    bbox_y              INT NOT NULL,
    bbox_width          INT NOT NULL,
    bbox_height         INT NOT NULL,
    detection_confidence NUMERIC(5,4),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_faces_photo_id ON faces(photo_id);
CREATE INDEX idx_faces_event_id ON faces(event_id);
CREATE INDEX idx_faces_vector_ref_id ON faces(vector_ref_id);

-- ============================================================
-- GUEST SEARCH SESSIONS (guest scans QR, uploads a selfie)
-- No login required -> identified by a session token stored client-side.
-- ============================================================
CREATE TABLE guest_sessions (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id        UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    session_token   VARCHAR(100) UNIQUE NOT NULL,
    selfie_vector_ref_id VARCHAR(100),
    email           VARCHAR(150),
    phone           VARCHAR(30),
    notify_opt_in   BOOLEAN NOT NULL DEFAULT false,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_active_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at      TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_guest_sessions_event_id ON guest_sessions(event_id);
CREATE INDEX idx_guest_sessions_token ON guest_sessions(session_token);

-- ============================================================
-- GUEST <-> PHOTO MATCHES (cached results of similarity search)
-- ============================================================
CREATE TABLE guest_photo_matches (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    guest_session_id    UUID NOT NULL REFERENCES guest_sessions(id) ON DELETE CASCADE,
    photo_id            UUID NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
    similarity_score    NUMERIC(6,5) NOT NULL,
    matched_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    notified            BOOLEAN NOT NULL DEFAULT false,
    UNIQUE (guest_session_id, photo_id)
);

CREATE INDEX idx_guest_photo_matches_session ON guest_photo_matches(guest_session_id);
CREATE INDEX idx_guest_photo_matches_photo ON guest_photo_matches(photo_id);

-- ============================================================
-- DOWNLOAD / ANALYTICS EVENTS
-- ============================================================
CREATE TABLE analytics_events (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id        UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    guest_session_id UUID REFERENCES guest_sessions(id) ON DELETE SET NULL,
    event_action    VARCHAR(50) NOT NULL, -- SEARCH, DOWNLOAD_SINGLE, DOWNLOAD_ZIP, NOTIFICATION_SENT
    metadata        JSONB,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_analytics_event_id ON analytics_events(event_id);
CREATE INDEX idx_analytics_action ON analytics_events(event_action);

-- ============================================================
-- HIGHLIGHT REELS (optional feature)
-- ============================================================
CREATE TABLE highlight_reels (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    guest_session_id UUID NOT NULL REFERENCES guest_sessions(id) ON DELETE CASCADE,
    video_url       TEXT,
    status          VARCHAR(20) NOT NULL DEFAULT 'PENDING', -- PENDING, PROCESSING, DONE, FAILED
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
