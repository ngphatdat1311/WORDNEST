-- WordNest D1 Migration 0005 — Expand users.role CHECK Constraint to 4 Ecosystem Roles
-- Synchronized with `src/lib/shared-auth-core.ts` (`SharedUserRole`: 'admin' | 'teacher' | 'club_leader' | 'learner')
-- and `cloudflare/d1-worker/schema.sql`.
--
-- IMPORTANT (SQLite / Cloudflare D1):
-- SQLite cannot ALTER a column CHECK constraint in place; upgrading an existing production D1 database
-- created before 2026-12-28 requires rebuilding the `users` table with foreign_keys temporarily disabled.
-- ALWAYS capture a D1 Time Travel bookmark + export snapshot BEFORE running on production:
--   npx wrangler d1 time-travel info wordnest-db
--   npx wrangler d1 execute wordnest-db --remote --file=./migrations/0005_expand_user_roles.sql

PRAGMA foreign_keys = OFF;

CREATE TABLE users_new (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'teacher', 'club_leader', 'learner')),
  password_hash TEXT NOT NULL,
  disabled INTEGER NOT NULL DEFAULT 0,
  must_change_password INTEGER NOT NULL DEFAULT 0,
  totp_enabled INTEGER NOT NULL DEFAULT 0,
  totp_secret TEXT,
  totp_recovery_hashes TEXT,
  email TEXT,
  email_verified INTEGER NOT NULL DEFAULT 0,
  google_sub TEXT,
  plan_tier TEXT NOT NULL DEFAULT 'free' CHECK (plan_tier IN ('free', 'self_study', 'pro', 'club')),
  plan_expires_at TEXT,
  club_name TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_login_at TEXT
);

INSERT INTO users_new (
  id, username, display_name, role, password_hash, disabled, must_change_password,
  totp_enabled, totp_secret, totp_recovery_hashes, email, email_verified, google_sub,
  plan_tier, plan_expires_at, club_name, created_at, updated_at, last_login_at
)
SELECT
  id, username, display_name, role, password_hash, disabled, must_change_password,
  totp_enabled, totp_secret, totp_recovery_hashes, email, email_verified, google_sub,
  plan_tier, plan_expires_at, club_name, created_at, updated_at, last_login_at
FROM users;

DROP TABLE users;
ALTER TABLE users_new RENAME TO users;

CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_lower_username ON users(LOWER(username));
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_unique ON users(email) WHERE email IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_users_lower_email ON users(LOWER(email)) WHERE email IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_sub_unique ON users(google_sub) WHERE google_sub IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_users_plan_tier ON users(plan_tier);

PRAGMA foreign_keys = ON;
