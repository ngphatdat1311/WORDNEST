-- WordNest Operational & Cron Indexes (Forward Migration 0011 — 100% Idempotent)
-- Safe to run on both freshly bootstrapped `schema.sql` databases and legacy `0002..0010` upgrades.
-- Never modifies prior published migration history (`0005`, `0009`).
--
-- Eliminates full-table scans on:
--  1. 5-minute cron cleanup of expired OTPs (`email_otps.created_at`)
--  2. 5-minute cron cleanup of revoked devices (`user_devices.revoked_at`)
--  3. 5-minute PayOS reconciliation aging scan (`orders(status, payment_provider, updated_at, created_at)`)
--  4. Case-insensitive email lookup for teacher rosters (`teacher_class_members(LOWER(email), status)`)

CREATE INDEX IF NOT EXISTS idx_email_otps_created_at
  ON email_otps(created_at);

CREATE INDEX IF NOT EXISTS idx_user_devices_revoked_at
  ON user_devices(revoked_at)
  WHERE revoked_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_orders_status_provider_updated
  ON orders(status, payment_provider, updated_at ASC, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_teacher_members_lower_email
  ON teacher_class_members(LOWER(email), status);
