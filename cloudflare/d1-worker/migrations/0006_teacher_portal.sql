-- Migration 0006: Durable Cloudflare D1 tables for Teacher & Club Portal (/giao-vien)
-- Moves classroom rosters, seat assignments, and teacher homework out of local JSON files
-- so serverless Web deployments (Vercel) and multi-instance environments stay 100% durable.

CREATE TABLE IF NOT EXISTS teacher_classes (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  name TEXT NOT NULL,
  club_name TEXT NOT NULL,
  join_code TEXT NOT NULL UNIQUE,
  seat_limit INTEGER NOT NULL DEFAULT 30,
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
  predicted_toeic_score INTEGER NOT NULL DEFAULT 450,
  weekly_fsrs_cards INTEGER NOT NULL DEFAULT 0,
  weekly_assignments_done INTEGER NOT NULL DEFAULT 0,
  streak_days INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_teacher_members_class ON teacher_class_members(class_id, status);
CREATE INDEX IF NOT EXISTS idx_teacher_members_user ON teacher_class_members(user_id, status);
CREATE INDEX IF NOT EXISTS idx_teacher_members_email ON teacher_class_members(email, status);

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
