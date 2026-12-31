import type { D1Database } from './types.ts';

// Per-database ready flags & in-flight DDL promise deduplication (prevents cold-start DDL races
// while still allowing clean retry if a transient D1 error occurs).
const users2faColumnsReadyDbs = new WeakSet<D1Database>();
const users2faInFlight = new WeakMap<D1Database, Promise<void>>();

const commercialTablesReadyDbs = new WeakSet<D1Database>();
const commercialTablesInFlight = new WeakMap<D1Database, Promise<void>>();

const aiKeysTableReadyDbs = new WeakSet<D1Database>();
const aiKeysInFlight = new WeakMap<D1Database, Promise<void>>();

const aiUsageTableReadyDbs = new WeakSet<D1Database>();
const aiUsageInFlight = new WeakMap<D1Database, Promise<void>>();

const appSettingsTableReadyDbs = new WeakSet<D1Database>();
const appSettingsInFlight = new WeakMap<D1Database, Promise<void>>();

const examAiCacheTableReadyDbs = new WeakSet<D1Database>();
const examAiCacheInFlight = new WeakMap<D1Database, Promise<void>>();

const securityTablesReadyDbs = new WeakSet<D1Database>();
const securityTablesInFlight = new WeakMap<D1Database, Promise<void>>();

const adminIdempotencyReadyDbs = new WeakSet<D1Database>();
const adminIdempotencyInFlight = new WeakMap<D1Database, Promise<void>>();

const chatTablesReadyDbs = new WeakSet<D1Database>();
const chatTablesInFlight = new WeakMap<D1Database, Promise<void>>();

const fullSchemaReadyDbs = new WeakSet<D1Database>();
const fullSchemaInFlight = new WeakMap<D1Database, Promise<void>>();

async function runSchemaOnce(
  db: D1Database,
  readySet: WeakSet<D1Database>,
  inFlightMap: WeakMap<D1Database, Promise<void>>,
  task: () => Promise<void>
): Promise<void> {
  if (readySet.has(db)) return;
  const existing = inFlightMap.get(db);
  if (existing) return existing;

  const promise = (async () => {
    try {
      await task();
      readySet.add(db);
    } finally {
      inFlightMap.delete(db);
    }
  })();

  inFlightMap.set(db, promise);
  return promise;
}

export async function ensureUsers2faColumns(db: D1Database): Promise<void> {
  return runSchemaOnce(db, users2faColumnsReadyDbs, users2faInFlight, async () => {
    const { results } = await db.prepare('PRAGMA table_info(users)').all<{ name?: string }>();
    const existing = new Set(results.map((r) => String(r.name || '')));
    if (!existing.has('totp_enabled')) {
      await db.prepare('ALTER TABLE users ADD COLUMN totp_enabled INTEGER NOT NULL DEFAULT 0').run();
    }
    if (!existing.has('totp_secret')) {
      await db.prepare('ALTER TABLE users ADD COLUMN totp_secret TEXT').run();
    }
    if (!existing.has('totp_recovery_hashes')) {
      await db.prepare('ALTER TABLE users ADD COLUMN totp_recovery_hashes TEXT').run();
    }
    if (!existing.has('email')) {
      await db.prepare('ALTER TABLE users ADD COLUMN email TEXT').run();
    }
    if (!existing.has('email_verified')) {
      await db.prepare('ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0').run();
    }
    if (!existing.has('google_sub')) {
      await db.prepare('ALTER TABLE users ADD COLUMN google_sub TEXT').run();
    }
    if (!existing.has('plan_tier')) {
      await db.prepare("ALTER TABLE users ADD COLUMN plan_tier TEXT NOT NULL DEFAULT 'free'").run();
    }
    if (!existing.has('plan_expires_at')) {
      await db.prepare('ALTER TABLE users ADD COLUMN plan_expires_at TEXT').run();
    }
    if (!existing.has('club_name')) {
      await db.prepare('ALTER TABLE users ADD COLUMN club_name TEXT').run();
    }
    if (!existing.has('admin_scopes')) {
      await db.prepare('ALTER TABLE users ADD COLUMN admin_scopes TEXT').run();
    }
    await db.batch([
      db.prepare('CREATE INDEX IF NOT EXISTS idx_users_username ON users(username)'),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_users_lower_username ON users(LOWER(username))'),
      db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_unique ON users(email) WHERE email IS NOT NULL'),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_users_lower_email ON users(LOWER(email)) WHERE email IS NOT NULL'),
      db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_sub_unique ON users(google_sub) WHERE google_sub IS NOT NULL'),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_users_plan_tier ON users(plan_tier)'),
    ]);
  });
}

export async function ensureCommercialTables(db: D1Database): Promise<void> {
  return runSchemaOnce(db, commercialTablesReadyDbs, commercialTablesInFlight, async () => {
    await ensureUsers2faColumns(db);
    await db.batch([
      db.prepare(
        `CREATE TABLE IF NOT EXISTS email_otps (
           id TEXT PRIMARY KEY,
           email TEXT NOT NULL,
           purpose TEXT NOT NULL CHECK (purpose IN ('register', 'reset_password', 'verify_email')),
           code_hash TEXT NOT NULL,
           expires_at TEXT NOT NULL,
           attempts INTEGER NOT NULL DEFAULT 0,
           consumed_at TEXT,
           created_at TEXT NOT NULL
         )`
      ),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_email_otps_email_purpose ON email_otps(email, purpose, created_at DESC)'),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_email_otps_created_at ON email_otps(created_at)'),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS user_devices (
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
         )`
      ),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_user_devices_user_active ON user_devices(user_id, last_active_at DESC)'),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_user_devices_last_active ON user_devices(last_active_at)'),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_user_devices_revoked_at ON user_devices(revoked_at) WHERE revoked_at IS NOT NULL'),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS subscriptions (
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
         )`
      ),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_subscriptions_user_status ON subscriptions(user_id, status, expires_at DESC)'),
      // Non-order grants (manual / club) MUST store source_order_id = NULL (never '') to avoid colliding here
      db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS idx_subscriptions_source_order_unique ON subscriptions(source_order_id) WHERE source_order_id IS NOT NULL'),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS orders (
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
         )`
      ),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_orders_user_created ON orders(user_id, created_at DESC)'),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_orders_status_created ON orders(status, created_at DESC)'),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_orders_paid_at ON orders(status, paid_at)'),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_orders_status_provider_updated ON orders(status, payment_provider, updated_at ASC, created_at ASC)'),
      db.prepare(
        "CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_pending_user_coupon ON orders(user_id, coupon_code) WHERE status = 'pending' AND coupon_code IS NOT NULL"
      ),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS coupons (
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
         )`
      ),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS coupon_redemptions (
           code TEXT NOT NULL,
           user_id TEXT NOT NULL,
           order_id TEXT,
           redeemed_at TEXT NOT NULL,
           PRIMARY KEY (code, user_id)
         )`
      ),
      db.prepare(
        'CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_user_id ON coupon_redemptions(user_id)'
      ),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS quota_counters (
           user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
           period_key TEXT NOT NULL,
           metric TEXT NOT NULL CHECK (metric IN ('tutor_turns', 'aoede_turns', 'sw_grades')),
           used_count INTEGER NOT NULL DEFAULT 0,
           updated_at TEXT NOT NULL,
           PRIMARY KEY (user_id, period_key, metric)
         )`
      ),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_quota_counters_period ON quota_counters(period_key, metric)'),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS quota_turn_dedup (
           user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
           period_key TEXT NOT NULL,
           metric TEXT NOT NULL CHECK (metric IN ('tutor_turns', 'aoede_turns', 'sw_grades')),
           turn_id TEXT NOT NULL,
           clause_count INTEGER NOT NULL DEFAULT 1,
           first_req_id TEXT NOT NULL,
           created_at TEXT NOT NULL,
           PRIMARY KEY (user_id, period_key, metric, turn_id)
         )`
      ),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_quota_turn_dedup_created ON quota_turn_dedup(created_at)'),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS question_feedback (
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
         )`
      ),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_question_feedback_status ON question_feedback(status, created_at DESC)'),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_question_feedback_exam ON question_feedback(exam_id, question_number)'),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS waitlist (
           id TEXT PRIMARY KEY,
           email TEXT NOT NULL UNIQUE,
           full_name TEXT NOT NULL DEFAULT '',
           target_track TEXT NOT NULL DEFAULT 'toeic_600',
           source TEXT NOT NULL DEFAULT 'landing',
           note TEXT,
           created_at TEXT NOT NULL
         )`
      ),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_waitlist_created ON waitlist(created_at DESC)'),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS teacher_classes (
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
         )`
      ),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_teacher_classes_owner ON teacher_classes(owner_user_id, created_at DESC)'),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS teacher_class_members (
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
         )`
      ),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_teacher_members_class ON teacher_class_members(class_id, status)'),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_teacher_members_user ON teacher_class_members(user_id, status)'),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_teacher_members_email ON teacher_class_members(email, status)'),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_teacher_members_lower_email ON teacher_class_members(LOWER(email), status)'),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS teacher_assignments (
           id TEXT PRIMARY KEY,
           class_id TEXT NOT NULL REFERENCES teacher_classes(id) ON DELETE CASCADE,
           title TEXT NOT NULL,
           exam_id TEXT NOT NULL,
           target_label TEXT NOT NULL,
           due_at TEXT NOT NULL,
           anti_tab_switch INTEGER NOT NULL DEFAULT 0,
           created_at TEXT NOT NULL
         )`
      ),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_teacher_assignments_class ON teacher_assignments(class_id, created_at DESC)'),
    ]);

    // Backwards-compatible idempotent column upgrades for waitlist (`note`) and teacher_class_members (`granted_club_entitlement`, `granted_by_class_id`)
    const waitlistCols = await db.prepare('PRAGMA table_info(waitlist)').all<{ name?: string }>();
    const existingWaitlistCols = new Set(waitlistCols.results.map((c) => String(c.name || '')));
    if (!existingWaitlistCols.has('note')) {
      await db.prepare('ALTER TABLE waitlist ADD COLUMN note TEXT').run();
    }

    const memberCols = await db
      .prepare('PRAGMA table_info(teacher_class_members)')
      .all<{ name?: string }>();
    const existingMemberCols = new Set(memberCols.results.map((c) => String(c.name || '')));
    if (!existingMemberCols.has('granted_club_entitlement')) {
      await db
        .prepare(
          'ALTER TABLE teacher_class_members ADD COLUMN granted_club_entitlement INTEGER NOT NULL DEFAULT 0'
        )
        .run();
    }
    if (!existingMemberCols.has('granted_by_class_id')) {
      await db
        .prepare('ALTER TABLE teacher_class_members ADD COLUMN granted_by_class_id TEXT')
        .run();
    }

    const classCols = await db
      .prepare('PRAGMA table_info(teacher_classes)')
      .all<{ name?: string }>();
    const existingClassCols = new Set(classCols.results.map((c) => String(c.name || '')));
    if (!existingClassCols.has('expires_at')) {
      await db.prepare('ALTER TABLE teacher_classes ADD COLUMN expires_at TEXT').run();
    }
    if (!existingClassCols.has('status')) {
      await db
        .prepare("ALTER TABLE teacher_classes ADD COLUMN status TEXT NOT NULL DEFAULT 'active'")
        .run();
    }

    // Backwards-compatible migration for legacy D1 databases where `user_devices` had single-column PK `id`
    const devCols = await db.prepare('PRAGMA table_info(user_devices)').all<{ name?: string; pk?: number }>();
    const userIdCol = devCols.results.find((c) => String(c.name || '') === 'user_id');
    if (userIdCol && Number(userIdCol.pk || 0) === 0) {
      await db.batch([
        db.prepare('DROP TABLE IF EXISTS user_devices_v2'),
        db.prepare(
          `CREATE TABLE user_devices_v2 (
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
           )`
        ),
        db.prepare(
          `INSERT OR IGNORE INTO user_devices_v2 (id, user_id, device_label, browser, os, session_version, last_active_at, revoked_at, created_at)
           SELECT id, user_id, device_label, browser, os, session_version, last_active_at, revoked_at, created_at FROM user_devices`
        ),
        db.prepare('DROP TABLE user_devices'),
        db.prepare('ALTER TABLE user_devices_v2 RENAME TO user_devices'),
        db.prepare('CREATE INDEX IF NOT EXISTS idx_user_devices_user_active ON user_devices(user_id, last_active_at DESC)'),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_user_devices_last_active ON user_devices(last_active_at)'),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_user_devices_revoked_at ON user_devices(revoked_at) WHERE revoked_at IS NOT NULL'),
      ]);
    }
  });
}

export async function ensureAiKeysTable(db: D1Database): Promise<void> {
  return runSchemaOnce(db, aiKeysTableReadyDbs, aiKeysInFlight, async () => {
    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS ai_keys (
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
         )`
      )
      .run();
  });
}

export async function ensureAiUsageTable(db: D1Database): Promise<void> {
  return runSchemaOnce(db, aiUsageTableReadyDbs, aiUsageInFlight, async () => {
    await db.batch([
      db.prepare(
        `CREATE TABLE IF NOT EXISTS ai_usage_logs (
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
         )`
      ),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_ai_usage_created_at ON ai_usage_logs(created_at DESC)'),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_ai_usage_user_id ON ai_usage_logs(user_id)'),
    ]);
  });
}

export async function ensureAppSettingsTable(db: D1Database): Promise<void> {
  return runSchemaOnce(db, appSettingsTableReadyDbs, appSettingsInFlight, async () => {
    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS app_settings (
           key TEXT PRIMARY KEY,
           value_json TEXT NOT NULL,
           updated_at TEXT NOT NULL
         )`
      )
      .run();
  });
}

export async function ensureExamAiCacheTable(db: D1Database): Promise<void> {
  return runSchemaOnce(db, examAiCacheTableReadyDbs, examAiCacheInFlight, async () => {
    await db.batch([
      db.prepare(
        `CREATE TABLE IF NOT EXISTS exam_ai_cache (
           cache_key TEXT PRIMARY KEY,
           kind TEXT NOT NULL,
           payload_json TEXT NOT NULL,
           updated_at TEXT NOT NULL
         )`
      ),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_exam_ai_cache_updated ON exam_ai_cache(updated_at)'),
    ]);
  });
}

export async function ensureSecurityStateTables(db: D1Database): Promise<void> {
  return runSchemaOnce(db, securityTablesReadyDbs, securityTablesInFlight, async () => {
    await db.batch([
      db.prepare(
        `CREATE TABLE IF NOT EXISTS used_totp_codes (
           user_id TEXT NOT NULL,
           step INTEGER NOT NULL,
           expires_at TEXT NOT NULL,
           created_at TEXT NOT NULL,
           PRIMARY KEY (user_id, step)
         )`
      ),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_used_totp_codes_expires ON used_totp_codes(expires_at)'),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS rate_limit_counters (
           rate_key TEXT PRIMARY KEY,
           count INTEGER NOT NULL DEFAULT 0,
           reset_at INTEGER NOT NULL,
           updated_at TEXT NOT NULL
         )`
      ),
      db.prepare('CREATE INDEX IF NOT EXISTS idx_rate_limit_reset_at ON rate_limit_counters(reset_at)'),
    ]);
  });
}

export async function ensureChatTables(db: D1Database): Promise<void> {
  return runSchemaOnce(db, chatTablesReadyDbs, chatTablesInFlight, async () => {
    await db.batch([
      db.prepare(
        `CREATE TABLE IF NOT EXISTS chat_conversations (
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
         )`
      ),
      db.prepare(
        'CREATE UNIQUE INDEX IF NOT EXISTS idx_chat_conversations_direct_key ON chat_conversations(direct_key) WHERE direct_key IS NOT NULL'
      ),
      db.prepare(
        'CREATE INDEX IF NOT EXISTS idx_chat_conversations_updated ON chat_conversations(updated_at DESC)'
      ),
      db.prepare(
        'CREATE INDEX IF NOT EXISTS idx_chat_conversations_class_id ON chat_conversations(class_id) WHERE class_id IS NOT NULL'
      ),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS chat_participants (
           conversation_id TEXT NOT NULL REFERENCES chat_conversations(id) ON DELETE CASCADE,
           user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
           member_role TEXT NOT NULL DEFAULT 'member' CHECK (member_role IN ('member', 'teacher', 'admin')),
           last_read_message_id TEXT,
           last_read_at TEXT,
           joined_at TEXT NOT NULL,
           left_at TEXT,
           PRIMARY KEY (conversation_id, user_id)
         )`
      ),
      db.prepare(
        'CREATE INDEX IF NOT EXISTS idx_chat_participants_user_active ON chat_participants(user_id, left_at, conversation_id)'
      ),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS chat_messages (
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
         )`
      ),
      db.prepare(
        'CREATE UNIQUE INDEX IF NOT EXISTS idx_chat_messages_client_dedup ON chat_messages(conversation_id, sender_id, client_msg_id) WHERE client_msg_id IS NOT NULL'
      ),
      db.prepare(
        'CREATE INDEX IF NOT EXISTS idx_chat_messages_conv_created ON chat_messages(conversation_id, created_at ASC, id ASC)'
      ),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS chat_user_blocks (
           blocker_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
           blocked_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
           created_at TEXT NOT NULL,
           PRIMARY KEY (blocker_id, blocked_id),
           CHECK (blocker_id <> blocked_id)
         )`
      ),
      db.prepare(
        'CREATE INDEX IF NOT EXISTS idx_chat_user_blocks_blocked ON chat_user_blocks(blocked_id, blocker_id)'
      ),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS chat_reports (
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
         )`
      ),
      db.prepare(
        'CREATE INDEX IF NOT EXISTS idx_chat_reports_status_created ON chat_reports(status, created_at DESC)'
      ),
      db.prepare(
        'CREATE INDEX IF NOT EXISTS idx_chat_reports_reported_user ON chat_reports(reported_user_id, created_at DESC)'
      ),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS chat_friend_requests (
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
         )`
      ),
      db.prepare(
        "CREATE UNIQUE INDEX IF NOT EXISTS idx_chat_friend_requests_pending_pair ON chat_friend_requests(pair_key) WHERE status = 'pending'"
      ),
      db.prepare(
        'CREATE INDEX IF NOT EXISTS idx_chat_friend_requests_addressee_status ON chat_friend_requests(addressee_id, status, updated_at DESC)'
      ),
      db.prepare(
        'CREATE INDEX IF NOT EXISTS idx_chat_friend_requests_requester_status ON chat_friend_requests(requester_id, status, updated_at DESC)'
      ),
      db.prepare(
        'CREATE INDEX IF NOT EXISTS idx_chat_friend_req_status_updated ON chat_friend_requests(status, updated_at)'
      ),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS chat_friendships (
           pair_key TEXT PRIMARY KEY,
           user_low_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
           user_high_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
           created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
           created_at TEXT NOT NULL,
           CHECK (user_low_id < user_high_id)
         )`
      ),
      db.prepare(
        'CREATE INDEX IF NOT EXISTS idx_chat_friendships_low ON chat_friendships(user_low_id, created_at DESC)'
      ),
      db.prepare(
        'CREATE INDEX IF NOT EXISTS idx_chat_friendships_high ON chat_friendships(user_high_id, created_at DESC)'
      ),
    ]);
  });
}

export async function ensureAdminIdempotencyTable(db: D1Database): Promise<void> {
  return runSchemaOnce(db, adminIdempotencyReadyDbs, adminIdempotencyInFlight, async () => {
    await db.batch([
      db.prepare(
        `CREATE TABLE IF NOT EXISTS admin_idempotency_keys (
           composite_key TEXT PRIMARY KEY,
           actor_id TEXT NOT NULL,
           scope TEXT NOT NULL,
           state TEXT NOT NULL CHECK (state IN ('in_flight', 'completed')),
           status_code INTEGER,
           body_json TEXT,
           expires_at TEXT NOT NULL,
           created_at TEXT NOT NULL,
           updated_at TEXT NOT NULL
         )`
      ),
      db.prepare(
        'CREATE INDEX IF NOT EXISTS idx_admin_idempotency_expires ON admin_idempotency_keys(expires_at)'
      ),
    ]);
  });
}

/**
 * Unified schema bootstrap with per-DB in-flight promise deduplication.
 * Ensures every core, commercial, AI, cache, chat, and security table exists before cold-start queries.
 */
export async function ensureSchema(db: D1Database): Promise<void> {
  return runSchemaOnce(db, fullSchemaReadyDbs, fullSchemaInFlight, async () => {
    await ensureCommercialTables(db);
    await Promise.all([
      ensureAiKeysTable(db),
      ensureAiUsageTable(db),
      ensureAppSettingsTable(db),
      ensureExamAiCacheTable(db),
      ensureSecurityStateTables(db),
      ensureAdminIdempotencyTable(db),
      ensureChatTables(db),
    ]);
  });
}
