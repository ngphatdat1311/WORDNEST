-- WordNest Security Hardening Parity (Forward Migration 0012 — 100% Idempotent)
-- Safe to run on both freshly bootstrapped `schema.sql` databases and legacy `0002..0011` upgrades.
-- Ensures full schema parity for cross-isolate TOTP 2FA replay protection & distributed rate limiting.

-- 1. TOTP 2FA replay protection persisted across Cloudflare Worker isolates (with TTL)
CREATE TABLE IF NOT EXISTS used_totp_codes (
  user_id TEXT NOT NULL,
  step INTEGER NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, step)
);
CREATE INDEX IF NOT EXISTS idx_used_totp_codes_expires ON used_totp_codes(expires_at);

-- 2. Persistent rate-limit counters for auth / 2FA / OTP / order polling / club redeem
CREATE TABLE IF NOT EXISTS rate_limit_counters (
  rate_key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  reset_at INTEGER NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rate_limit_reset_at ON rate_limit_counters(reset_at);
