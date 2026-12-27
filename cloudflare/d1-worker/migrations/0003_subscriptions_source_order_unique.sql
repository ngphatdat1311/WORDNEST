-- WordNest v3.2.x Non-Destructive Migration (0003)
-- Enforces DB-level idempotency so a single paid order (`source_order_id`) can NEVER
-- mint duplicate subscription records, and accelerates `EXISTS` checks in atomic fulfillment.
--
-- Safety & Schema Boundaries:
--   - Does NOT touch `users` or `coupons` table structures.
--   - Uses a Partial Unique Index (`WHERE source_order_id IS NOT NULL`) so manual grants
--     and Club/B2B activation codes remain unrestricted.
--   - CRITICAL NULL DISCIPLINE: Callers creating non-order subscriptions MUST store
--     `source_order_id = NULL` (NEVER empty string `''`, because `'' IS NOT NULL` and
--     would collide on the second non-order grant).
--
-- Pre-Apply Check (MUST return 0 rows before running):
--   SELECT source_order_id, COUNT(*) AS cnt
--     FROM subscriptions
--    WHERE source_order_id IS NOT NULL
--    GROUP BY source_order_id
--   HAVING cnt > 1;
--
-- Deployment Order:
--   1. Run the pre-apply duplicate check above.
--   2. Apply this migration FIRST on D1:
--        npx wrangler d1 execute wordnest-db --remote --file=./cloudflare/d1-worker/migrations/0003_subscriptions_source_order_unique.sql
--   3. Verify index exists (`PRAGMA index_list(subscriptions);`), THEN deploy Worker.
--
-- Rollback Order:
--   - Rolling back ONLY the Worker deployment is 100% compatible with keeping this index.
--   - If explicitly dropping the index is required, rollback the Worker deployment FIRST
--     (otherwise `ensureCommercialTables()` on cold start will re-create it), THEN run:
--        DROP INDEX IF EXISTS idx_subscriptions_source_order_unique;

CREATE UNIQUE INDEX IF NOT EXISTS idx_subscriptions_source_order_unique
  ON subscriptions(source_order_id)
  WHERE source_order_id IS NOT NULL;
