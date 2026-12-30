# WORDNEST v3.4.0 — Production Deployment Runbook (Prompt 9/10)

> **STRICT RULE:** Never include real secrets in this document. Every step marked **[OWNER ACTION]** requires explicit Owner authorization and execution.

---

## Phase 1 — Pre-Release Verification (Local / CI)

1. **[OWNER ACTION] Review & Commit Approved Changes:**
   - Inspect `git status` and `git diff --stat` on `main` (verify `wordnest-social-*` remains untracked/excluded).
   - Commit verified Prompt 1–9 changes to a release branch or `main` and push to `origin`.
2. **Run Full Automated Quality & Security Gates:**
   ```bash
   npx tsc --noEmit
   npx tsc -p cloudflare/d1-worker/tsconfig.json --noEmit
   npm run lint
   npm test
   npm run verify:commercial
   npm run verify:toeic
   npm run preflight:prod
   npm run build:commercial
   npm run build:electron
   COMMERCIAL_BUILD=true NEXT_PUBLIC_COMMERCIAL_BUILD=true npm run test:e2e
   ```
3. **[OWNER ACTION] Confirm Production Environment Variables & Secrets:**
   - **Vercel Production:** `COMMERCIAL_BUILD=true`, `NEXT_PUBLIC_COMMERCIAL_BUILD=true`, `WORDNEST_D1_WORKER_URL`, `WORDNEST_D1_API_SECRET`, `WORDNEST_SESSION_SECRET`, `WORDNEST_SECRETS_ENC_KEY`, `WORDNEST_CRON_SECRET`, `PAYOS_*`, `RESEND_API_KEY`, `GEMINI_API_KEY(S)`, `NEXT_PUBLIC_OPERATOR_*`, optional `GOOGLE_CLIENT_ID/SECRET`.
   - **Cloudflare Worker (`wordnest-d1-api`):** Confirm secrets match Vercel (`API_SECRET`, `SESSION_SECRET`, `PAYOS_*`, `RESEND_API_KEY`, `GEMINI_API_KEY`).
4. **[OWNER ACTION] Capture Pre-Release Production D1 Backup Checkpoint (Read-Only):**
   ```bash
   npm run db:backup:verify -- --env production --confirm-production-export
   ```
   - Record the emitted SHA-256 checksum, D1 Time Travel bookmark, and confirm `integrity_check = ok` and `0` FK violations.

---

## Phase 2 — Staging Dry-Run (Recommended Before Production)

1. **[OWNER ACTION] Apply Migration `0015_query_indexes.sql` to Staging D1:**
   ```bash
   # Dry-run first (read-only)
   npm run db:migrate:safe -- --env staging --database-id db1873b6-8fab-49bc-9717-81c20d449872
   # Apply after reviewing plan
   npm run db:migrate:safe -- --env staging --database-id db1873b6-8fab-49bc-9717-81c20d449872 --apply
   ```
2. **[OWNER ACTION] Deploy Staging Worker & Run Staging Smoke:**
   ```bash
   npx wrangler deploy -c cloudflare/d1-worker/wrangler.toml --env staging
   npm run smoke:staging
   ```

---

## Phase 3 — Production Release Sequence (Exact Dependency Order)

> **Why this order matters:** Migration `0015_query_indexes.sql` is purely additive (`CREATE INDEX IF NOT EXISTS`) and backward-compatible with both old and new Workers. Deploying **D1 indexes → Worker → Vercel Frontend** guarantees zero schema/API mismatch during rollout.

1. **[OWNER ACTION] Step 1 — Apply Additive D1 Migration `0015_query_indexes.sql`:**
   ```bash
   # Dry-run plan verification
   npm run db:migrate:safe -- --env production --database-id 20dd9b84-efe0-415e-a7c5-df4c22466609 --confirm-production-migration
   # Apply additive indexes
   npm run db:migrate:safe -- --env production --database-id 20dd9b84-efe0-415e-a7c5-df4c22466609 --confirm-production-migration --apply
   ```
2. **[OWNER ACTION] Step 2 — Deploy Cloudflare D1 Worker (`wordnest-d1-api`):**
   ```bash
   npx wrangler deploy -c cloudflare/d1-worker/wrangler.toml
   ```
   - Immediately verify `GET https://wordnest-d1-api.wordnest-phatdat.workers.dev/health` returns `200 { ok: true, db: "ok", r2Bound: true }`.
3. **[OWNER ACTION] Step 3 — Deploy Vercel Production (`https://www.wordnest.io.vn`):**
   - Trigger Vercel Production deployment from `main` (runs `vercel.json` `buildCommand: "npm run build:commercial"`).
   - Verify `GET https://www.wordnest.io.vn/api/health` returns `200 { ok: true, version: "3.4.0" }`.
4. **[OWNER ACTION] Step 4 — Post-Deployment Smoke Verification:**
   - Public pages (`/gioi-thieu`, `/bang-gia`, `/huong-dan`, legal pages) return `200` with `0` console errors.
   - `GET /public/system-status` returns only public fields (no `updatedBy`/`limits`).
   - Test learner login → open free TOEIC sample (`toeic-ai-450-t1-rc`) → verify `/api/exam-pack-asset` denies paid assets for Free tier (`403`).
   - Admin login → verify Overview, Commercial Dashboard, System Health (`status: "ok"`), Audit Logs, and CSV Export.
   - Verify PWA `/sw.js` registers cleanly and serves `Cache-Control: no-cache, no-store, must-revalidate`.
5. **[OWNER ACTION] Step 5 (Optional) — Electron Desktop Release:**
   - Only if releasing a new Desktop binary: bump `package.json` version, tag `vX.Y.Z`, publish via GitHub Releases (`WORDNEST-releases`), and verify auto-updater metadata endpoint `/api/updates`.

---

## Phase 4 — Post-Release Monitoring Window (First 24 Hours)
- **T+15 min:** Inspect Cloudflare Worker Observability traces (error rate `< 0.5%`, p95 latency) and Vercel Runtime Logs.
- **T+1 hour:** Confirm 5-minute PayOS reconcile Cron (`*/5 * * * *`) completed cleanly with `0` unhandled exceptions.
- **T+24 hours:** Verify daily automated D1 backup export & reconcile any pending orders in Admin Commercial Cockpit.
