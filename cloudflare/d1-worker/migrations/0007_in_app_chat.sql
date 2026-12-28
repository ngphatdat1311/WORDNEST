-- Migration 0007: In-App Learning Chat Foundation (Direct 1-1, Admin Support, Safety & Extensible Class Groups)
-- 100% additive and non-destructive: safe to run on existing Cloudflare D1 production databases
-- without modifying or deleting any existing tables or rows.
--
-- Apply manually ONLY when ready for production rollout (after taking a D1 Time Travel bookmark):
--   npx wrangler d1 time-travel info wordnest-db
--   npx wrangler d1 execute wordnest-db --remote --file=./migrations/0007_in_app_chat.sql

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
  ref_type TEXT CHECK (ref_type IS NULL OR ref_type IN ('word', 'exam', 'exam_question')),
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
