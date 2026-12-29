-- WordNest v3.4 D1 Migration 0014: Parity Index for Paid Orders Reporting
-- Synchronizes `migrations/` with `schema.sql` and `src/schema.ts`.
-- Safe to re-run (100% idempotent via IF NOT EXISTS).
-- Apply via:
--   npx wrangler d1 execute wordnest-db --remote -c cloudflare/d1-worker/wrangler.toml --file=./cloudflare/d1-worker/migrations/0014_parity_indexes.sql

CREATE INDEX IF NOT EXISTS idx_orders_paid_at ON orders(status, paid_at);
