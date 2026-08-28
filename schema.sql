-- Mostakim Movie Collection — D1 (SQLite) schema
-- Run with: wrangler d1 execute mmc_db --remote --file=./schema.sql

CREATE TABLE IF NOT EXISTS users (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    telegram_id INTEGER NOT NULL UNIQUE,
    username    TEXT,
    first_name  TEXT,
    photo_url   TEXT,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS videos (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    title             TEXT NOT NULL,
    category          TEXT NOT NULL DEFAULT 'General',
    thumbnail_file_id TEXT NOT NULL,
    video_file_id     TEXT NOT NULL,
    views             INTEGER NOT NULL DEFAULT 0,
    created_by        INTEGER,
    created_at        TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at        TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_videos_category ON videos(category);

CREATE TABLE IF NOT EXISTS clicks (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    video_id    INTEGER NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
    telegram_id INTEGER NOT NULL,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Multi-step admin conversation state (add/edit video, edit welcome, broadcast)
CREATE TABLE IF NOT EXISTS admin_states (
    admin_id       INTEGER PRIMARY KEY,
    state          TEXT NOT NULL,
    edit_video_id  INTEGER,
    temp_thumbnail TEXT,
    temp_title     TEXT,
    temp_category  TEXT,
    temp_data      TEXT,  -- generic JSON scratch space
    updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 24h re-click lock per (user, video)
CREATE TABLE IF NOT EXISTS video_locks (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    telegram_id  INTEGER NOT NULL,
    video_id     INTEGER NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
    locked_until TEXT NOT NULL,
    UNIQUE (telegram_id, video_id)
);

-- Floating-button redirect links (singleton row)
CREATE TABLE IF NOT EXISTS app_settings (
    id            INTEGER PRIMARY KEY CHECK (id = 1),
    telegram_link TEXT,
    plus18_link   TEXT
);
INSERT OR IGNORE INTO app_settings (id, telegram_link, plus18_link) VALUES (1, NULL, NULL);

-- Auto-delete queue: sent chat messages to remove after AUTO_DELETE_MINUTES
CREATE TABLE IF NOT EXISTS sent_messages (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    chat_id     INTEGER NOT NULL,
    message_id  INTEGER NOT NULL,
    video_id    INTEGER,
    delete_at   TEXT NOT NULL,
    deleted     INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_sent_messages_due ON sent_messages(deleted, delete_at);

-- Editable /start welcome media (photo or video) + text + up to 2 buttons
CREATE TABLE IF NOT EXISTS welcome_message (
    id            INTEGER PRIMARY KEY CHECK (id = 1),
    media_type    TEXT CHECK (media_type IN ('photo','video')),
    media_file_id TEXT,
    text          TEXT,
    btn1_text     TEXT,
    btn1_url      TEXT,
    btn2_text     TEXT,
    btn2_url      TEXT,
    updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
INSERT OR IGNORE INTO welcome_message (id) VALUES (1);

-- Broadcast jobs + per-recipient queue (processed in batches by the cron trigger)
CREATE TABLE IF NOT EXISTS broadcasts (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    admin_id      INTEGER NOT NULL,
    text          TEXT,
    media_type    TEXT CHECK (media_type IN ('photo','video')),
    media_file_id TEXT,
    total_users   INTEGER NOT NULL DEFAULT 0,
    sent_count    INTEGER NOT NULL DEFAULT 0,
    failed_count  INTEGER NOT NULL DEFAULT 0,
    status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','running','done')),
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS broadcast_recipients (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    broadcast_id INTEGER NOT NULL REFERENCES broadcasts(id) ON DELETE CASCADE,
    telegram_id  INTEGER NOT NULL,
    status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sent','failed'))
);
CREATE INDEX IF NOT EXISTS idx_broadcast_recipients_pending ON broadcast_recipients(broadcast_id, status);
