# WordNest v3.4.0 — Final Operational Handover (Day-2 Owner Guide)

**Live Production URL:** `https://www.wordnest.io.vn` (apex `https://wordnest.io.vn` redirects `308 → www`)  
**Live Staging URL:** `https://staging.wordnest.io.vn` (branch `integration/wordnest-production-readiness`, protected by Vercel Authentication + `noindex`)  
**Production Worker:** `https://wordnest-d1-api.wordnest-phatdat.workers.dev` (`0cedb0cb-14d6-457b-992c-25b9645a4f11`)  
**Staging Worker:** `https://wordnest-d1-api-staging.wordnest-phatdat.workers.dev` (`bb710d9b-287d-4285-a1d7-09a1a7b4e354`)

---

## 1. Routine Operations Commands
- **Check Staging Health:** `npm run smoke:staging`
- **Safe D1 Migration (Dry-Run first):**
  `npm run db:migrate:safe -- --env production --database-id 20dd9b84-efe0-415e-a7c5-df4c22466609 --confirm-production-migration`
- **Weekly Verified D1 Backup (run 02:00–04:00 ICT):**
  `npm run db:backup:verify -- --env production --confirm-production-export`
- **Re-sync R2 Assets (if ever needed):**
  `R2_BUCKET=wordnest-media R2_PRIVATE_BUCKET=wordnest-exam-assets-private npm run upload:r2:all`
- **Instant Rollback (< 1 minute):**
  - Web: Vercel Dashboard → Deployments → previous green deployment → **Instant Rollback**
  - Worker: `cd cloudflare/d1-worker && npx wrangler rollback`
  - D1: `npx wrangler d1 time-travel restore wordnest-db --bookmark=<BOOKMARK>`

---

## 2. Optional Post-Launch Owner Actions (Zero Engineering Blockers)
1. **Enable Google Login on Production (Optional):** Create a dedicated **Production** OAuth Client in Google Cloud Console with Redirect URI `https://www.wordnest.io.vn/api/auth/google/callback` (never reuse Staging client), then add `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET` to Vercel **Production** and redeploy.
2. **Fill Real Legal Operator Details (Before Heavy Commercial Marketing):** Set `NEXT_PUBLIC_OPERATOR_LEGAL_NAME`, `NEXT_PUBLIC_OPERATOR_ADDRESS`, and `NEXT_PUBLIC_OPERATOR_HOTLINE` on Vercel **Production** (Decree 52/2013 & 13/2023).
3. **Set Google Cloud Billing Budget Alert:** Configure `500k–1M VND/month` alert + `60 RPM` cap in Google Cloud / AI Studio before `01/01/2027` Aoede TTS pricing change.
4. **External Uptime Monitors (0 VND):** Add `https://www.wordnest.io.vn/api/health` and `https://wordnest-d1-api.wordnest-phatdat.workers.dev/health` to UptimeRobot / BetterStack Free (5-minute interval).
5. **Confirm `WORDNEST_ENABLE_2K_TEST_SKU=0` on Vercel Production:** Production Worker already omits `WORDNEST_ENABLE_2K_TEST_SKU` (effective value `0`) and `/bang-gia` does not display the 2,000đ test SKU; keep it disabled in Production.
