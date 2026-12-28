-- WordNest Migration 0010: Distributed Admin Idempotency Keys
-- Additive & idempotent (safe to re-run with IF NOT EXISTS).
-- Ensures sensitive Admin mutations (manual plan grants, CLB code batches, revocations)
-- remain strictly idempotent across multi-instance Web Serverless deployments (Vercel).

CREATE TABLE IF NOT EXISTS admin_idempotency_keys (
  composite_key TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  scope TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('in_flight', 'completed')),
  status_code INTEGER,
  body_json TEXT,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_idempotency_expires
  ON admin_idempotency_keys(expires_at);
