-- WordNest D1 Migration 0015: Additive Query & Foreign-Key Indexes (ARCH-014)
-- 100% additive, idempotent (CREATE INDEX IF NOT EXISTS), zero table rebuilds, zero data loss.
-- Eliminates full-table scans + temp B-tree sorts on Admin lists, commercial dashboards,
-- and user deletion cascades.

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
