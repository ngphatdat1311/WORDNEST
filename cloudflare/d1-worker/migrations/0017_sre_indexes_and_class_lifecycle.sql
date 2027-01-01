-- WordNest D1 Migration 0017: SRE Cron/TTL Indexes & Teacher Class Lifecycle Columns
-- Adds 3 composite/range indexes used by scheduled cleanup cron & TTL queries
-- (eliminates full-table scans on user_devices, chat_friend_requests, exam_ai_cache)
-- and adds lifecycle tracking columns (`expires_at`, `status`) to `teacher_classes`.
-- Note: `ALTER TABLE ... ADD COLUMN` is one-shot on SQLite; apply once on legacy DBs
-- (fresh DBs already include these columns & indexes via `schema.sql`).

CREATE TABLE IF NOT EXISTS exam_ai_cache (
  cache_key TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_user_devices_last_active
  ON user_devices(last_active_at);

CREATE INDEX IF NOT EXISTS idx_chat_friend_req_status_updated
  ON chat_friend_requests(status, updated_at);

CREATE INDEX IF NOT EXISTS idx_exam_ai_cache_updated
  ON exam_ai_cache(updated_at);

ALTER TABLE teacher_classes ADD COLUMN expires_at TEXT;
ALTER TABLE teacher_classes ADD COLUMN status TEXT NOT NULL DEFAULT 'active';
