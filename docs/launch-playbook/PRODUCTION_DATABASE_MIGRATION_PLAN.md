# WordNest v3.4.0 — Production D1 Database Migration Plan

**Target Production DB:** `wordnest-db` (`20dd9b84-efe0-415e-a7c5-df4c22466609`)  
**Guarded Runner:** `scripts/d1-safe-migrate.mjs` (`npm run db:migrate:safe`)  
**Policy:** NEVER run Production migrations without a verified backup checkpoint + Time Travel bookmark + explicit Owner approval.

---

## 1. Migration Classification (`0002` → `0014`)

| File | Operation | Idempotent? | Hazard / Downtime Risk |
| :--- | :--- | :---: | :--- |
| `0002_commercial_v3.sql` | `CREATE TABLE IF NOT EXISTS` (8 tables) | Yes | Low |
| `0003_subscriptions_source_order_unique.sql` | `CREATE UNIQUE INDEX IF NOT EXISTS` | Yes* | Low (*fails if duplicate non-NULL `source_order_id` exists) |
| `0004_coupon_redemptions.sql` | `CREATE TABLE` (2) + unique index | Yes* | Low (*fails if duplicate pending `(user_id, coupon_code)` exists) |
| `0005_expand_user_roles.sql` | **Table rebuild (`users` → `users_new` → `DROP` → `RENAME`)** | **NO** | **HIGH — drops `admin_scopes` if run after `0009`/Worker cold-start!** Auto-blocked by `d1-safe-migrate.mjs` if `admin_scopes` exists. |
| `0006_teacher_portal.sql` | `CREATE TABLE IF NOT EXISTS` (3) | Yes | Low |
| `0007_in_app_chat.sql` | `CREATE TABLE IF NOT EXISTS` (5) | Yes | Low |
| `0008_chat_friends.sql` | `CREATE TABLE IF NOT EXISTS` (2) | Yes | Low |
| `0009_admin_scopes.sql` | `ALTER TABLE users ADD COLUMN admin_scopes` | **One-shot** | Low (auto-skipped by `d1-safe-migrate.mjs` if column exists) |
| `0010_admin_idempotency.sql` | `CREATE TABLE IF NOT EXISTS` | Yes | Low |
| `0011_operational_indexes.sql` | `CREATE INDEX IF NOT EXISTS` (4) | Yes | Low |
| `0012_hardening_parity.sql` | `CREATE TABLE IF NOT EXISTS` (2) | Yes | Low |
| `0013_waitlist_note.sql` | `ALTER TABLE waitlist ADD COLUMN note` | **One-shot** | Low (auto-skipped by `d1-safe-migrate.mjs` if column exists) |
| `0014_parity_indexes.sql` | `CREATE INDEX IF NOT EXISTS` (1) | Yes | Low |

---

## 2. Exact Zero-Mistake Production Migration Procedure (Prompt 9 Only)

1. **Capture Time Travel Bookmark (Zero-Downtime Checkpoint):**
   ```bash
   npx wrangler d1 time-travel info wordnest-db -c cloudflare/d1-worker/wrangler.toml
   ```
   Record the returned `bookmark` before touching anything.
2. **Capture Verified Offline SQL Snapshot (Maintenance Window — briefly pauses queries):**
   ```bash
   npm run db:backup:verify -- --env production --confirm-production-export
   ```
3. **Run Read-Only Dry-Run Plan First:**
   ```bash
   npm run db:migrate:safe -- --env production --database-id 20dd9b84-efe0-415e-a7c5-df4c22466609 --confirm-production-migration
   ```
4. **Apply Guarded Migrations (Only After Owner Approval):**
   ```bash
   npm run db:migrate:safe -- --env production --database-id 20dd9b84-efe0-415e-a7c5-df4c22466609 --confirm-production-migration --apply
   ```
5. **Post-Migration Verification:** `d1-safe-migrate.mjs` automatically runs `PRAGMA integrity_check` (`ok`). Deploy Production Worker immediately afterward and verify `GET /health` returns `db: "ok"`.
6. **Failure / Rollback Strategy:** Prefer **roll-forward** for additive DDL; for any data corruption or failed rebuild, immediately restore via Cloudflare D1 Time Travel (`wrangler d1 time-travel restore wordnest-db --bookmark=<PRE_MIGRATION_BOOKMARK>`).
