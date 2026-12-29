# WordNest v3.4.0 — Final Backup & Disaster Recovery Status

**Status:** **VERIFIED & OPERATIONAL** (Checked 2026-12-29)

- **Production D1 (`wordnest-db` — `20dd9b84-efe0-415e-a7c5-df4c22466609`):**
  - **Pre-Launch Time Travel Bookmark (Zero-Downtime):** `00000374-00000002-00005150-423413da790b3f6c1556df0e6b792a50`
  - **Post-Migration Time Travel Bookmark:** `00000375-00000014-00005150-ee57b1013527deeff4f108784d572256`
  - **Verified Local Backup File:** `.backups/d1-production-prelaunch.sql` (gitignored, `733,421 bytes`)
  - **SHA-256 Verified (Re-checked Prompt 10):** `09c3f934e0448656be79e23d0975e9242ed9c7e421330a81bfcdf25b2bd14b19`
  - **Disposable SQLite Restore Check:** `PRAGMA integrity_check = ok`, `0` FK violations, 30 tables / 45 pre-migration indexes (49 post-migration indexes).
  - **MR-15 100 KB Ceiling Note:** Max statement in Production dump is `615,782 bytes` (`user_progress` JSON) → **Production recovery MUST use Cloudflare D1 Time Travel**, never raw SQL file re-import.
- **Staging DR Drill (`wordnest-db-staging`):** Verified live via `npm run db:backup:verify` (`15,846 bytes`, SHA-256 `02975e60d4620f27097b1bd2594fedb2ed7b5489d39127c8c8428c7d45f065c7`, 30 tables / 49 indexes, `integrity_check = ok`).
- **R2 Recovery:** Authoritative assets stored in private Git repo + local archive; recoverable via `R2_BUCKET=wordnest-media R2_PRIVATE_BUCKET=wordnest-exam-assets-private npm run upload:r2:all`.
- **RPO / RTO:** RPO `<= 1 min` (D1 Time Travel), RTO `< 15 min` (Worker/Vercel rollback or D1 Time Travel).
