-- WordNest v3.2.x Non-Destructive Local Migration (0004)
-- Per-user coupon & B2B/Club activation code redemption ledger (MR-22 / MR-23).
-- Prevents the same user from redeeming the same coupon or club activation code more than once.
--
-- LOCAL ONLY:
--   Do NOT apply this migration to live production D1 until the deployment gate is approved.
--
-- Safety & Schema Boundaries:
--   - Idempotent (`CREATE TABLE IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS`).
--   - Composite `PRIMARY KEY (code, user_id)` enforces per-user uniqueness at the SQLite/D1 engine level.
--   - `order_id` is NULL for `club_activation` redemptions and populated with `orders.id` for order checkouts.
--   - Indexed on `user_id` for fast per-user history & tenant deletion lookups.

CREATE TABLE IF NOT EXISTS coupon_redemptions (
  code TEXT NOT NULL,
  user_id TEXT NOT NULL,
  order_id TEXT,
  redeemed_at TEXT NOT NULL,
  PRIMARY KEY (code, user_id)
);

CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_user_id
  ON coupon_redemptions(user_id);

-- R2-MED-1: Prevent concurrent pending discounted orders from bypassing per-user coupon restrictions.
-- Partial unique index enforces at most one `pending` order per `(user_id, coupon_code)` at a time;
-- cancelled/expired orders release the slot, while paid orders are permanently recorded in `coupon_redemptions`.
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_pending_user_coupon
  ON orders(user_id, coupon_code)
  WHERE status = 'pending' AND coupon_code IS NOT NULL;

-- R2-CRIT-1: Atomic per-turn Aoede TTS clause deduplication ledger (prevents concurrent multi-clause double deduction).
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

CREATE INDEX IF NOT EXISTS idx_quota_turn_dedup_created
  ON quota_turn_dedup(created_at);
