# WORDNEST v3.4.0 — Rollback, Backup & Disaster Recovery Plan (Prompt 9/10)

**Last Updated:** 2026-12-30
**Target Objectives (Recommended):**
- **RPO (Recovery Point Objective):** `<= 5 minutes` via Cloudflare D1 Time Travel (30-day point-in-time recovery on paid plan / 7-day free) + `<= 24 hours` via daily offline encrypted SQL exports (`npm run db:backup:verify`).
- **RTO (Recovery Time Objective):** `<= 15 minutes` for Frontend/Worker rollback; `<= 30 minutes` for D1 Time Travel restore.

---

## 1. Backup & Restore Verification Status

| Procedure | Status | Evidence / Owner Requirement |
|---|---|---|
| **Local Disposable SQLite Restore Drill (`verifySqlDumpInDisposableSqlite`)** | **TESTED (PASS)** | Verified in `tests/p9-launch-simulation-dr.test.ts` (`REL-002`): restored `schema.sql` + `0015_query_indexes.sql` + sample commercial rows → `PRAGMA integrity_check = ok`, `0` FK violations, `0` MR-15 `>95KB` oversize statements, `50+` indexes verified. |
| **Live Production D1 Read-Only Export (`npm run db:backup:verify -- --env production --confirm-production-export`)** | **DOCUMENTED — OWNER ACTION REQUIRED** | Requires Owner Cloudflare Wrangler credentials; strictly read-only export to `.backups/` with SHA-256 checksum & disposable SQLite integrity verification. |
| **Cloudflare D1 Time Travel Restore (`wrangler d1 time-travel restore`)** | **DOCUMENTED — OWNER APPROVAL REQUIRED** | Requires Owner Cloudflare account; **never** run during testing. |

### Backup Policy Recommendations
- **Frequency:** Daily automated read-only SQL export + mandatory pre-release backup checkpoint before any D1 migration.
- **Retention:** Keep 7 daily backups + 4 weekly backups + 3 monthly backups in encrypted private storage (outside Git).
- **Restore Verification:** Run `npm run db:backup:verify` weekly on staging/exported dumps to catch MR-15 (`>95KB` single-statement) growth early.

---

## 2. Component-by-Component Rollback Procedures

### A. Vercel Frontend Rollback (`< 2 minutes`, Zero Data Loss) **[OWNER ACTION]**
1. Open Vercel Dashboard → Project `WORDNEST` → **Deployments**.
2. Locate the last known-good Production deployment (e.g., `3hv95AiqU2bzEX5bK6rEzR98L86Q` / commit `b184673`).
3. Click **Instant Rollback** → verify `https://www.wordnest.io.vn/api/health` returns `200`.

### B. Cloudflare D1 Worker Rollback (`< 2 minutes`, Zero Data Loss) **[OWNER ACTION]**
1. List recent Worker deployments:
   ```bash
   npx wrangler deployments list -c cloudflare/d1-worker/wrangler.toml
   ```
2. Roll back to the previous healthy Worker version ID (e.g., `0cedb0cb-14d6-457b-992c-25b9645a4f11`):
   ```bash
   npx wrangler rollback <PREVIOUS_VERSION_ID> -c cloudflare/d1-worker/wrangler.toml
   ```
3. Verify `GET https://wordnest-d1-api.wordnest-phatdat.workers.dev/health` returns `200 { ok: true, db: "ok", r2Bound: true }`.

### C. Database Migration Rollback Limitations (Honest Assessment)
- **Migration `0015_query_indexes.sql` (Prompt 2/8):** **Fully reversible** with zero data loss — simply leave the indexes in place (recommended, backward-compatible) or drop them via `DROP INDEX IF EXISTS idx_users_created_at; ...` if ever needed.
- **Earlier table-rebuild / column migrations (`0005`, `0009`, `0013`):** **NOT reversible via SQL `DROP COLUMN` / down-migrations.** If a future destructive migration ever corrupts data, restore via **Cloudflare D1 Time Travel** to the pre-migration bookmark (`wrangler d1 time-travel restore wordnest-db --bookmark=<BOOKMARK>`), which requires explicit Owner approval and briefly halts writes (enable Admin Maintenance Mode first).

### D. Cloudflare R2 Asset Recovery
- Private exam assets (`wordnest-exam-assets-private`, 160 files) are reproducible from the local repository source via `npm run upload:r2:private`. Never delete R2 objects during rollback.

### E. PWA Service Worker & Cache Rollback
- `/sw.js` is served with `Cache-Control: no-cache, no-store, must-revalidate`. Rolling back the Vercel deployment immediately restores the previous `/sw.js`; clients pick it up on the next navigation.

### F. Electron Desktop Rollback
- Electron Desktop releases are distributed via GitHub Releases (`WORDNEST-releases`). If a bad Desktop release is published, mark the GitHub Release as **Pre-release / Draft** or publish a hotfix patch tag (`vX.Y.(Z+1)`) so `electron-updater` stops offering the faulty version. Existing installed clients cannot be silently downgraded without a higher semver tag.
