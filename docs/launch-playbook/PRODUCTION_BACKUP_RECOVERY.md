# WordNest v3.4.0 — Production Backup & Disaster Recovery Runbook

**RPO (Recovery Point Objective):** `<= 1 minute` via Cloudflare D1 Time Travel (7 days on Free, 30 days on Paid); `<= 24 hours` for off-Cloudflare SQL snapshots.  
**RTO (Recovery Time Objective):** `< 15 minutes` for Worker/Vercel rollback or D1 Time Travel restore; `< 45 minutes` for full R2 asset re-sync from Git/local archive.

---

## 1. Live Backup & Disposable Restore Drill Evidence (Executed 2026-12-29)

Executed `npm run db:backup:verify` against dedicated Staging D1 (`wordnest-db-staging`, `db1873b6-8fab-49bc-9717-81c20d449872`) — **Production `wordnest-db` was NOT touched:**
- **Exported Snapshot:** `.backups/d1-staging-2026-12-29T13-04-26-893Z.sql` (gitignored)
- **SHA-256 Checksum:** `02975e60d4620f27097b1bd2594fedb2ed7b5489d39127c8c8428c7d45f065c7`
- **Total Size:** `15,846 bytes` | **Max SQL Statement:** `231 bytes` (`mr15Warn: false`, `mr15RequiresTimeTravelRestore: false`)
- **Disposable SQLite Restore Verification:**
  - `PRAGMA integrity_check` → **`ok`**
  - `PRAGMA foreign_key_check` → **`0` violations**
  - **Restored Schema:** **30 tables, 49 indexes** (100% parity with `schema.sql`)

---

## 2. Backup Layers & Retention Policy

1. **Primary Point-in-Time Recovery (Zero-Downtime):** Cloudflare D1 Time Travel (continuous per-minute bookmarks; 7-day retention on Free, 30-day on Workers Paid).
2. **Weekly Verified Off-Cloudflare D1 Export:**
   ```bash
   npm run db:backup:verify -- --env production --confirm-production-export
   ```
   *(Note: `wrangler d1 export --remote` briefly pauses D1 queries — schedule during low-traffic 02:00–04:00 ICT window. Store `.backups/*.sql` encrypted offline; `.backups/` is gitignored and never committed.)*
   - **MR-15 100 KB SQLite Ceiling:** If `d1-backup-verify.mjs` flags `mr15RequiresTimeTravelRestore: true` (any row > 95 KB `user_progress`), **always use Cloudflare D1 Time Travel** for restoration rather than `wrangler d1 execute --file=...`.
3. **R2 Media & Paid Exam Assets (`wordnest-media`, `wordnest-exam-assets-private`):**
   - Authoritative source lives in the private Git repo + local archive (`public/` + `src/server-data/exam-assets/`).
   - Full recovery command:
     ```bash
     R2_BUCKET=wordnest-media R2_PRIVATE_BUCKET=wordnest-exam-assets-private npm run upload:r2:all
     ```
4. **Secret Recovery:** Never store secrets in Git. Maintain an offline encrypted password-manager vault (1Password/Bitwarden/KeePassXC) holding the 4 shared crypto secrets, PayOS, Resend, Google OAuth, and Gemini keys. Note that rotating `SECRETS_ENC_KEY` requires re-encrypting stored `ai_keys` & admin `totp_secret`.

---

## 3. Safe Restoration Procedure (Never Overwrite Live DB Accidentally)

1. **Test First in Disposable Target:** Always validate the backup file in `scripts/d1-backup-verify.mjs` (in-memory SQLite) or restore into `wordnest-db-staging` first.
2. **Production Point-in-Time Restore (Time Travel):**
   ```bash
   # 1. Inspect bookmark right before the incident timestamp (UTC)
   npx wrangler d1 time-travel info wordnest-db -c cloudflare/d1-worker/wrangler.toml --timestamp="YYYY-MM-DDTHH:MM:SSZ"
   # 2. Restore (only after explicit Owner sign-off)
   npx wrangler d1 time-travel restore wordnest-db -c cloudflare/d1-worker/wrangler.toml --bookmark="<BOOKMARK>"
   ```
3. **Verify Post-Restore:** Check `GET /health` (`db: "ok"`), verify `users`, `orders`, `subscriptions` row counts, and run `POST /api/billing/reconcile` so any PayOS payments settled during the window are reconciled cleanly.
