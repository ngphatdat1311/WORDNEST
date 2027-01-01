-- WordNest v3.0 Commercial Cloudflare D1 Database Schema (5GB Free, Never Pauses)
-- Synchronized 100% with `cloudflare/d1-worker/src/schema.ts` (T8-09).
-- Apply fresh DB via:
--   npx wrangler d1 execute wordnest-db --remote --file=./schema.sql
-- Upgrade existing DB safely without data loss via:
--   npx wrangler d1 execute wordnest-db --remote --file=./migrations/0002_commercial_v3.sql
--   npx wrangler d1 execute wordnest-db --remote --file=./migrations/0003_subscriptions_source_order_unique.sql
--   npx wrangler d1 execute wordnest-db --remote --file=./migrations/0004_coupon_redemptions.sql
--   npx wrangler d1 execute wordnest-db --remote --file=./migrations/0005_expand_user_roles.sql
--   npx wrangler d1 execute wordnest-db --remote --file=./migrations/0006_teacher_portal.sql
--   npx wrangler d1 execute wordnest-db --remote --file=./migrations/0007_in_app_chat.sql
--   npx wrangler d1 execute wordnest-db --remote --file=./migrations/0008_chat_friends.sql
--   npx wrangler d1 execute wordnest-db --remote --file=./migrations/0009_admin_scopes.sql
--   npx wrangler d1 execute wordnest-db --remote --file=./migrations/0010_admin_idempotency.sql
--   npx wrangler d1 execute wordnest-db --remote --file=./migrations/0011_operational_indexes.sql
--   npx wrangler d1 execute wordnest-db --remote --file=./migrations/0012_hardening_parity.sql
--   npx wrangler d1 execute wordnest-db --remote --file=./migrations/0013_waitlist_note.sql
--   npx wrangler d1 execute wordnest-db --remote --file=./migrations/0014_parity_indexes.sql
--   npx wrangler d1 execute wordnest-db --remote --file=./migrations/0015_query_indexes.sql
--   npx wrangler d1 execute wordnest-db --remote --file=./migrations/0016_chat_image_reply_refs.sql
--   npx wrangler d1 execute wordnest-db --remote --file=./migrations/0017_sre_indexes_and_class_lifecycle.sql

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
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
  admin_scopes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_login_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_lower_username ON users(LOWER(username));
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_unique ON users(email) WHERE email IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_users_lower_email ON users(LOWER(email)) WHERE email IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_sub_unique ON users(google_sub) WHERE google_sub IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_users_plan_tier ON users(plan_tier);

CREATE TABLE IF NOT EXISTS user_progress (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  payload_json TEXT NOT NULL,
  words_count INTEGER NOT NULL DEFAULT 0,
  exams_count INTEGER NOT NULL DEFAULT 0,
  lessons_count INTEGER NOT NULL DEFAULT 0,
  streak_count INTEGER NOT NULL DEFAULT 0,
  payload_bytes INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  detail TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);

CREATE TABLE IF NOT EXISTS ai_keys (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  api_key TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  last_status TEXT NOT NULL DEFAULT 'unknown',
  last_latency_ms INTEGER,
  last_error TEXT,
  last_checked_at TEXT,
  usage_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_usage_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  username TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  model TEXT NOT NULL,
  prompt_tokens INTEGER NOT NULL DEFAULT 0,
  completion_tokens INTEGER NOT NULL DEFAULT 0,
  total_tokens INTEGER NOT NULL DEFAULT 0,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_created_at ON ai_usage_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_usage_user_id ON ai_usage_logs(user_id);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS exam_ai_cache (
  cache_key TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_exam_ai_cache_updated ON exam_ai_cache(updated_at);

-- ═════════════════════════════════════════════════════════════════════════════
-- WORDNEST v3.0 COMMERCIAL TABLES (8 TABLES)
-- ═════════════════════════════════════════════════════════════════════════════

-- 1. Email OTP codes for self-signup, email verification & password reset
CREATE TABLE IF NOT EXISTS email_otps (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('register', 'reset_password', 'verify_email')),
  code_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  consumed_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_email_otps_email_purpose ON email_otps(email, purpose, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_otps_created_at ON email_otps(created_at);

-- 2. Active devices per user (enforces max 2 concurrent devices; composite PK prevents cross-tenant overwrite)
CREATE TABLE IF NOT EXISTS user_devices (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_label TEXT NOT NULL,
  browser TEXT NOT NULL,
  os TEXT NOT NULL,
  session_version TEXT,
  last_active_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, id)
);
CREATE INDEX IF NOT EXISTS idx_user_devices_user_active ON user_devices(user_id, last_active_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_devices_last_active ON user_devices(last_active_at);
CREATE INDEX IF NOT EXISTS idx_user_devices_revoked_at ON user_devices(revoked_at) WHERE revoked_at IS NOT NULL;

-- 3. Commercial subscriptions ledger per user
CREATE TABLE IF NOT EXISTS subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_tier TEXT NOT NULL CHECK (plan_tier IN ('free', 'self_study', 'pro', 'club')),
  status TEXT NOT NULL CHECK (status IN ('active', 'expired', 'cancelled')),
  started_at TEXT NOT NULL,
  expires_at TEXT,
  source_order_id TEXT,
  club_name TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_status ON subscriptions(user_id, status, expires_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_subscriptions_source_order_unique ON subscriptions(source_order_id) WHERE source_order_id IS NOT NULL;

-- 4. PayOS & manual orders ledger (idempotent by order_code)
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_code TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_tier TEXT NOT NULL CHECK (plan_tier IN ('self_study', 'pro', 'club')),
  duration_days INTEGER NOT NULL DEFAULT 30,
  amount_vnd INTEGER NOT NULL,
  discount_vnd INTEGER NOT NULL DEFAULT 0,
  final_amount_vnd INTEGER NOT NULL,
  coupon_code TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending', 'paid', 'cancelled', 'expired', 'refunded')),
  payment_provider TEXT NOT NULL DEFAULT 'payos' CHECK (payment_provider IN ('payos', 'manual', 'coupon_100')),
  provider_tx_id TEXT,
  checkout_url TEXT,
  qr_code TEXT,
  paid_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_user_created ON orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status_created ON orders(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_paid_at ON orders(status, paid_at);
CREATE INDEX IF NOT EXISTS idx_orders_status_provider_updated ON orders(status, payment_provider, updated_at ASC, created_at ASC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_pending_user_coupon ON orders(user_id, coupon_code) WHERE status = 'pending' AND coupon_code IS NOT NULL;

-- 5. Discount coupons & B2B/Club activation codes
CREATE TABLE IF NOT EXISTS coupons (
  code TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('percent', 'fixed_vnd', 'club_activation')),
  discount_value INTEGER NOT NULL DEFAULT 0,
  grant_plan_tier TEXT CHECK (grant_plan_tier IS NULL OR grant_plan_tier IN ('self_study', 'pro', 'club')),
  grant_duration_days INTEGER,
  club_name TEXT,
  max_uses INTEGER NOT NULL DEFAULT 1,
  used_count INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  expires_at TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- 5b. Per-user coupon & club activation redemption ledger (MR-22 / MR-23)
CREATE TABLE IF NOT EXISTS coupon_redemptions (
  code TEXT NOT NULL,
  user_id TEXT NOT NULL,
  order_id TEXT,
  redeemed_at TEXT NOT NULL,
  PRIMARY KEY (code, user_id)
);
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_user_id ON coupon_redemptions(user_id);

-- 6. Daily & monthly AI quota counters per user (protects Gemini & Aoede TTS budget)
CREATE TABLE IF NOT EXISTS quota_counters (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  period_key TEXT NOT NULL,
  metric TEXT NOT NULL CHECK (metric IN ('tutor_turns', 'aoede_turns', 'sw_grades')),
  used_count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, period_key, metric)
);
CREATE INDEX IF NOT EXISTS idx_quota_counters_period ON quota_counters(period_key, metric);

-- 6b. Per-turn atomic Aoede TTS clause deduplication ledger (R2-CRIT-1 / D4)
CREATE TABLE IF NOT EXISTS quota_turn_dedup (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  period_key TEXT NOT NULL,
  metric TEXT NOT NULL CHECK (metric IN ('tutor_turns', 'aoede_turns', 'sw_grades')),
  turn_id TEXT NOT NULL,
  clause_count INTEGER NOT NULL DEFAULT 1,
  first_req_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, period_key, metric, turn_id)
);
CREATE INDEX IF NOT EXISTS idx_quota_turn_dedup_created ON quota_turn_dedup(created_at);

-- 7. Learner question error reports & content QA feedback
CREATE TABLE IF NOT EXISTS question_feedback (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  username TEXT NOT NULL DEFAULT 'anonymous',
  exam_id TEXT NOT NULL,
  exam_title TEXT,
  question_id TEXT,
  question_number INTEGER NOT NULL DEFAULT 0,
  reason TEXT NOT NULL CHECK (reason IN ('wrong_answer', 'typo_display', 'audio_image_mismatch', 'other')),
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  resolved_by TEXT,
  resolved_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_question_feedback_status ON question_feedback(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_question_feedback_exam ON question_feedback(exam_id, question_number);

-- 8. Founders waitlist & early-access signups
CREATE TABLE IF NOT EXISTS waitlist (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  target_track TEXT NOT NULL DEFAULT 'toeic_600',
  source TEXT NOT NULL DEFAULT 'landing',
  note TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_waitlist_created ON waitlist(created_at DESC);

-- ═════════════════════════════════════════════════════════════════════════════
-- WORKER CROSS-ISOLATE SECURITY PERSISTENCE TABLES (T8-09)
-- ═════════════════════════════════════════════════════════════════════════════

-- 9. TOTP 2FA replay protection persisted across Cloudflare Worker isolates (with TTL)
CREATE TABLE IF NOT EXISTS used_totp_codes (
  user_id TEXT NOT NULL,
  step INTEGER NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, step)
);
CREATE INDEX IF NOT EXISTS idx_used_totp_codes_expires ON used_totp_codes(expires_at);

-- 10. Persistent rate-limit counters for auth / 2FA / OTP / order polling / club redeem
CREATE TABLE IF NOT EXISTS rate_limit_counters (
  rate_key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  reset_at INTEGER NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rate_limit_reset_at ON rate_limit_counters(reset_at);

-- 11. Teacher & Club Portal classrooms, seats, and homework assignments (Migration 0006)
CREATE TABLE IF NOT EXISTS teacher_classes (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  name TEXT NOT NULL,
  club_name TEXT NOT NULL,
  join_code TEXT NOT NULL UNIQUE,
  seat_limit INTEGER NOT NULL DEFAULT 30,
  expires_at TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_teacher_classes_owner ON teacher_classes(owner_user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS teacher_class_members (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES teacher_classes(id) ON DELETE CASCADE,
  student_code TEXT NOT NULL,
  display_name TEXT NOT NULL,
  email TEXT NOT NULL,
  username TEXT,
  user_id TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  seat_assigned_at TEXT NOT NULL,
  reallocated_from TEXT,
  granted_club_entitlement INTEGER NOT NULL DEFAULT 0,
  granted_by_class_id TEXT,
  predicted_toeic_score INTEGER NOT NULL DEFAULT 450,
  weekly_fsrs_cards INTEGER NOT NULL DEFAULT 0,
  weekly_assignments_done INTEGER NOT NULL DEFAULT 0,
  streak_days INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_teacher_members_class ON teacher_class_members(class_id, status);
CREATE INDEX IF NOT EXISTS idx_teacher_members_user ON teacher_class_members(user_id, status);
CREATE INDEX IF NOT EXISTS idx_teacher_members_email ON teacher_class_members(email, status);
CREATE INDEX IF NOT EXISTS idx_teacher_members_lower_email ON teacher_class_members(LOWER(email), status);

CREATE TABLE IF NOT EXISTS teacher_assignments (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES teacher_classes(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  exam_id TEXT NOT NULL,
  target_label TEXT NOT NULL,
  due_at TEXT NOT NULL,
  anti_tab_switch INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_teacher_assignments_class ON teacher_assignments(class_id, created_at DESC);

-- 12. In-App Learning Chat Foundation (Migration 0007)
CREATE TABLE IF NOT EXISTS chat_conversations (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('direct', 'support', 'class_group')),
  direct_key TEXT,
  class_id TEXT REFERENCES teacher_classes(id) ON DELETE SET NULL,
  title TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_message_id TEXT,
  last_message_preview TEXT NOT NULL DEFAULT '',
  last_message_sender_id TEXT,
  last_message_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_chat_conversations_direct_key
  ON chat_conversations(direct_key) WHERE direct_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_chat_conversations_updated
  ON chat_conversations(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_conversations_class_id
  ON chat_conversations(class_id) WHERE class_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS chat_participants (
  conversation_id TEXT NOT NULL REFERENCES chat_conversations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  member_role TEXT NOT NULL DEFAULT 'member' CHECK (member_role IN ('member', 'teacher', 'admin')),
  last_read_message_id TEXT,
  last_read_at TEXT,
  joined_at TEXT NOT NULL,
  left_at TEXT,
  PRIMARY KEY (conversation_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_chat_participants_user_active
  ON chat_participants(user_id, left_at, conversation_id);

CREATE TABLE IF NOT EXISTS chat_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES chat_conversations(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  client_msg_id TEXT,
  ref_type TEXT CHECK (ref_type IS NULL OR ref_type IN ('word', 'exam', 'exam_question', 'image', 'reply')),
  ref_id TEXT,
  ref_title TEXT,
  ref_meta_json TEXT,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_chat_messages_client_dedup
  ON chat_messages(conversation_id, sender_id, client_msg_id)
  WHERE client_msg_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_chat_messages_conv_created
  ON chat_messages(conversation_id, created_at ASC, id ASC);

CREATE TABLE IF NOT EXISTS chat_user_blocks (
  blocker_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);
CREATE INDEX IF NOT EXISTS idx_chat_user_blocks_blocked
  ON chat_user_blocks(blocked_id, blocker_id);

CREATE TABLE IF NOT EXISTS chat_reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reported_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  conversation_id TEXT REFERENCES chat_conversations(id) ON DELETE SET NULL,
  message_id TEXT REFERENCES chat_messages(id) ON DELETE SET NULL,
  reason TEXT NOT NULL CHECK (reason IN ('spam', 'harassment', 'inappropriate', 'scam', 'other')),
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'dismissed')),
  reviewed_by TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_chat_reports_status_created
  ON chat_reports(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_reports_reported_user
  ON chat_reports(reported_user_id, created_at DESC);

-- 13. In-App Chat Friend Requests & Direct Friendships (Migration 0008)
CREATE TABLE IF NOT EXISTS chat_friend_requests (
  id TEXT PRIMARY KEY,
  pair_key TEXT NOT NULL,
  requester_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  addressee_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled')),
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  responded_at TEXT,
  updated_at TEXT NOT NULL,
  CHECK (requester_id <> addressee_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_chat_friend_requests_pending_pair
  ON chat_friend_requests(pair_key) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_chat_friend_requests_addressee_status
  ON chat_friend_requests(addressee_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_friend_requests_requester_status
  ON chat_friend_requests(requester_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_friend_req_status_updated
  ON chat_friend_requests(status, updated_at);

CREATE TABLE IF NOT EXISTS chat_friendships (
  pair_key TEXT PRIMARY KEY,
  user_low_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_high_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  CHECK (user_low_id < user_high_id)
);
CREATE INDEX IF NOT EXISTS idx_chat_friendships_low
  ON chat_friendships(user_low_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_friendships_high
  ON chat_friendships(user_high_id, created_at DESC);

-- Distributed Admin Idempotency Keys (prevents duplicate manual plan grants / club code batches across serverless instances)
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

-- 14. Additive Query & Foreign-Key Indexes (Migration 0015 — ARCH-014)
CREATE INDEX IF NOT EXISTS idx_users_created_at
  ON users(created_at ASC);
CREATE INDEX IF NOT EXISTS idx_orders_created_at
  ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_subscriptions_created_at
  ON subscriptions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_question_feedback_created_at
  ON question_feedback(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_conversations_created_by_kind
  ON chat_conversations(created_by, kind);
CREATE INDEX IF NOT EXISTS idx_chat_reports_reporter
  ON chat_reports(reporter_id);
CREATE INDEX IF NOT EXISTS idx_admin_idempotency_actor
  ON admin_idempotency_keys(actor_id);
CREATE INDEX IF NOT EXISTS idx_admin_idempotency_expires
  ON admin_idempotency_keys(expires_at);
CREATE INDEX IF NOT EXISTS idx_teacher_classes_created
  ON teacher_classes(created_at DESC);
