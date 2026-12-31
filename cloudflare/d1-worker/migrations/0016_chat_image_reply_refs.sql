-- WordNest D1 Migration 0016: Expand chat_messages.ref_type CHECK constraint
-- Adds 'image' and 'reply' attachment types for Zalo-style chat while preserving all rows & indexes.

PRAGMA foreign_keys = OFF;

CREATE TABLE chat_messages_new (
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

INSERT INTO chat_messages_new (
  id, conversation_id, sender_id, body, client_msg_id,
  ref_type, ref_id, ref_title, ref_meta_json, created_at
)
SELECT
  id, conversation_id, sender_id, body, client_msg_id,
  ref_type, ref_id, ref_title, ref_meta_json, created_at
FROM chat_messages;

DROP TABLE chat_messages;
ALTER TABLE chat_messages_new RENAME TO chat_messages;

CREATE UNIQUE INDEX IF NOT EXISTS idx_chat_messages_client_dedup
  ON chat_messages(conversation_id, sender_id, client_msg_id)
  WHERE client_msg_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_chat_messages_conv_created
  ON chat_messages(conversation_id, created_at ASC, id ASC);

PRAGMA foreign_keys = ON;
