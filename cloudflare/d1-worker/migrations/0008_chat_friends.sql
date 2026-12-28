-- Migration 0008: Friend Requests & Direct Friendships for Self-Study Learners in WordNest Chat
-- 100% additive and non-destructive: safe to run on existing Cloudflare D1 production databases
-- without modifying or deleting any existing tables or rows.
--
-- Prerequisite: Migrations 0005, 0006, 0007 (`users`, `teacher_classes`, `chat_*`).
-- Apply manually ONLY when ready for production rollout (after taking a D1 Time Travel bookmark):
--   npx wrangler d1 time-travel info wordnest-db
--   npx wrangler d1 execute wordnest-db --remote --file=./migrations/0008_chat_friends.sql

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
