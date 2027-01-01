-- WordNest D1 Migration 0017: Data Moat Psychometrics & Anonymized Learning Telemetry
-- 100% additive & idempotent (CREATE TABLE/INDEX IF NOT EXISTS), zero table rebuilds, zero data loss.
-- Privacy (ND 13/2023): 5 community analytics tables contain ZERO PII columns;
-- `skill_mastery_snapshot` enforces ON DELETE CASCADE on `users(id)`.

-- 1. Community item-level psychometric aggregates (IRT / Classical Test Theory, 0 PII)
CREATE TABLE IF NOT EXISTS item_psychometrics (
  exam_id TEXT NOT NULL,
  question_number INTEGER NOT NULL,
  part INTEGER,
  attempts_total INTEGER NOT NULL DEFAULT 0,
  correct_total INTEGER NOT NULL DEFAULT 0,
  choice_a_count INTEGER NOT NULL DEFAULT 0,
  choice_b_count INTEGER NOT NULL DEFAULT 0,
  choice_c_count INTEGER NOT NULL DEFAULT 0,
  choice_d_count INTEGER NOT NULL DEFAULT 0,
  avg_time_ms INTEGER NOT NULL DEFAULT 0,
  p_value REAL,
  point_biserial REAL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (exam_id, question_number)
);
CREATE INDEX IF NOT EXISTS idx_item_psychometrics_updated
  ON item_psychometrics(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_item_psychometrics_exam_part
  ON item_psychometrics(exam_id, part);

-- 2. Community listening audio hotspot aggregates (replay/pause/slowdown density, 0 PII)
CREATE TABLE IF NOT EXISTS audio_hotspot_stats (
  exam_id TEXT NOT NULL,
  bucket_sec INTEGER NOT NULL,
  part INTEGER,
  replay_count INTEGER NOT NULL DEFAULT 0,
  pause_count INTEGER NOT NULL DEFAULT 0,
  slowdown_count INTEGER NOT NULL DEFAULT 0,
  transcript_peek_count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (exam_id, bucket_sec)
);
CREATE INDEX IF NOT EXISTS idx_audio_hotspot_exam_replays
  ON audio_hotspot_stats(exam_id, replay_count DESC);

-- 3. Community Vietnamese learner vocabulary difficulty & FSRS lapse aggregates (0 PII)
CREATE TABLE IF NOT EXISTS vocab_vn_difficulty (
  lemma TEXT NOT NULL,
  cefr_level TEXT,
  pos TEXT,
  reviews_total INTEGER NOT NULL DEFAULT 0,
  lapses_total INTEGER NOT NULL DEFAULT 0,
  again_count INTEGER NOT NULL DEFAULT 0,
  hard_count INTEGER NOT NULL DEFAULT 0,
  good_count INTEGER NOT NULL DEFAULT 0,
  easy_count INTEGER NOT NULL DEFAULT 0,
  avg_stability_days REAL,
  vn_difficulty_score REAL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (lemma)
);
CREATE INDEX IF NOT EXISTS idx_vocab_vn_difficulty_score
  ON vocab_vn_difficulty(vn_difficulty_score DESC);
CREATE INDEX IF NOT EXISTS idx_vocab_vn_difficulty_cefr
  ON vocab_vn_difficulty(cefr_level, vn_difficulty_score DESC);

-- 4. Per-learner skill mastery snapshot (cascades cleanly on account deletion)
CREATE TABLE IF NOT EXISTS skill_mastery_snapshot (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill_code TEXT NOT NULL,
  domain TEXT NOT NULL,
  mastery_score REAL NOT NULL DEFAULT 0,
  confidence REAL NOT NULL DEFAULT 0,
  sample_size INTEGER NOT NULL DEFAULT 0,
  last_practiced_at TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, skill_code)
);
CREATE INDEX IF NOT EXISTS idx_skill_mastery_user_domain
  ON skill_mastery_snapshot(user_id, domain);
CREATE INDEX IF NOT EXISTS idx_skill_mastery_updated
  ON skill_mastery_snapshot(updated_at DESC);

-- 5. Community Co My AI tutor pedagogical efficacy aggregates (0 PII)
CREATE TABLE IF NOT EXISTS tutor_efficacy_stats (
  exam_id TEXT NOT NULL,
  question_number INTEGER NOT NULL,
  skill_code TEXT NOT NULL DEFAULT '',
  turns_total INTEGER NOT NULL DEFAULT 0,
  helpful_votes INTEGER NOT NULL DEFAULT 0,
  unhelpful_votes INTEGER NOT NULL DEFAULT 0,
  followup_correct_count INTEGER NOT NULL DEFAULT 0,
  followup_total_count INTEGER NOT NULL DEFAULT 0,
  avg_ttft_ms INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (exam_id, question_number, skill_code)
);
CREATE INDEX IF NOT EXISTS idx_tutor_efficacy_updated
  ON tutor_efficacy_stats(updated_at DESC);

-- 6. Anonymized telemetry event spool (rotating quarterly HMAC hash only, 0 PII)
CREATE TABLE IF NOT EXISTS telemetry_event_spool (
  id TEXT PRIMARY KEY,
  anon_learner_hash TEXT NOT NULL,
  salt_epoch TEXT NOT NULL,
  event_type TEXT NOT NULL,
  exam_id TEXT,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  flushed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_telemetry_spool_unflushed
  ON telemetry_event_spool(flushed_at, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_telemetry_spool_event_created
  ON telemetry_event_spool(event_type, created_at DESC);
