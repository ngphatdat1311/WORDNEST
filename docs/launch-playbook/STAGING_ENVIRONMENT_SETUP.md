# WordNest v3.4.0 — Isolated Staging Environment Setup & Rollback Runbook

**Date:** 2026-12-29 (Updated Prompt 7 — Staging Worker Hardened & Redeployed, R2 CORS Configured, Vercel Copyright/SEO Guards Added)  
**Purpose:** Isolated Staging environment (`staging.wordnest.io.vn`) that **never touches** production D1 (`wordnest-db`), production R2 (`wordnest-media` / `wordnest-exam-assets-private`), or live customer payments.

> **Hard Isolation Rule:** `scripts/preflight-prod-check.mjs` automatically fails if `[env.staging]` in `cloudflare/d1-worker/wrangler.toml` shares `database_id`, `database_name`, R2 buckets, or Production URLs with production.

---

## 0. Provisioned Live Cloudflare STAGING Resources (Verified 2026-12-29)

| Resource | Name | Identifier / URL | Status |
| :--- | :--- | :--- | :---: |
| **Staging D1 Database** | `wordnest-db-staging` | `db1873b6-8fab-49bc-9717-81c20d449872` (APAC) | **PROVISIONED & MIGRATED** (`schema.sql`: 30 tables, 49 indexes) |
| **Staging R2 Public** | `wordnest-media-staging` | R2 bucket (Standard, CORS configured incl. `https://staging.wordnest.io.vn`) | **PROVISIONED & CORS CONFIGURED** |
| **Staging R2 Private** | `wordnest-exam-assets-staging` | Bound as `EXAM_ASSETS` | **PROVISIONED & ACL VERIFIED** (`unauth=401, free=403, pro=200`) |
| **Staging Worker** | `wordnest-d1-api-staging` | `https://wordnest-d1-api-staging.wordnest-phatdat.workers.dev` (Version `bb710d9b-287d-4285-a1d7-09a1a7b4e354`) | **DEPLOYED & SMOKE-VERIFIED** (`npm run smoke:staging`: 4/4 PASS, `/public/billing/return` HTTP 200) |
| **Core Staging Secrets** | `WORKER_SECRET`, `SESSION_SECRET`, `SECRETS_ENC_KEY`, `CRON_SECRET` | Synchronized identically between Cloudflare Worker (`--env staging`) & Vercel Preview (`integration/wordnest-production-readiness`) | **SYNCHRONIZED & VERIFIED** |
| **External Provider Staging Secrets** | `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, `RESEND_API_KEY`, `GEMINI_API_KEY` + `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` | All 9 secrets verified on `wordnest-d1-api-staging`; `RESEND_API_KEY`, `GEMINI_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` configured on Vercel Preview (`integration/wordnest-production-readiness`); PayOS Staging channel Webhook pointed to Staging Worker | **CONFIGURED & LIVE-VERIFIED** |
| **Staging Web Frontend** | `https://staging.wordnest.io.vn` (Vercel Preview, branch `integration/wordnest-production-readiness`, Inspect `6cSw9UbuU8Ttyv7D5ggsGsff4oEX`) | HTTPS Valid, `X-Robots-Tag: noindex, nofollow`, `/robots.txt` `Disallow: /`, 253 third-party files scrubbed (`404`), `/api/auth/providers` → `googleEnabled: true, resendConfigured: true` | **DEPLOYED & LIVE-VERIFIED (6/6)** |

---

## 1. Create Dedicated Cloudflare Staging Resources (Already Completed in Prompt 6)

```bash
# 1. Create isolated Staging D1 database (NEVER reuse `wordnest-db`)
npx wrangler d1 create wordnest-db-staging
# Copy the returned `database_id` into [env.staging] -> [[env.staging.d1_databases]] in `cloudflare/d1-worker/wrangler.toml`

# 2. Create isolated Staging R2 buckets
npx wrangler r2 bucket create wordnest-media-staging
npx wrangler r2 bucket create wordnest-exam-assets-staging
# Uncomment [[env.staging.r2_buckets]] in `cloudflare/d1-worker/wrangler.toml`
```

## 2. Apply Staging D1 Schema (Fresh Staging DB)

```bash
npx wrangler d1 execute wordnest-db-staging --remote --env staging \
  -c cloudflare/d1-worker/wrangler.toml \
  --file=cloudflare/d1-worker/schema.sql
```

*(If testing an upgrade path from an older staging DB instead of fresh `schema.sql`, apply `0002` through `0014` in strict numerical order before `wrangler deploy --env staging`.)*

## 3. Upload Staging R2 Assets

```bash
R2_BUCKET=wordnest-media-staging \
R2_PRIVATE_BUCKET=wordnest-exam-assets-staging \
npm run upload:r2:all
```

## 4. Set Staging Worker Secrets & Deploy Worker (`--env staging`)

Generate **brand-new random 64-char secrets** distinct from production:

```bash
cd cloudflare/d1-worker
npx wrangler secret put WORKER_SECRET --env staging
npx wrangler secret put SESSION_SECRET --env staging
npx wrangler secret put SECRETS_ENC_KEY --env staging
npx wrangler secret put CRON_SECRET --env staging
npx wrangler secret put APP_ORIGIN --env staging              # https://staging.wordnest.io.vn
npx wrangler secret put APP_RECONCILE_URL --env staging       # https://staging.wordnest.io.vn/api/billing/reconcile
npx wrangler secret put PAYOS_CLIENT_ID --env staging         # PayOS Sandbox / Test Channel ONLY
npx wrangler secret put PAYOS_API_KEY --env staging
npx wrangler secret put PAYOS_CHECKSUM_KEY --env staging
npx wrangler secret put PAYOS_RETURN_BASE_URL --env staging   # https://staging.wordnest.io.vn
npx wrangler secret put RESEND_API_KEY --env staging          # Test/staging Resend key
npx wrangler secret put WORDNEST_EMAIL_FROM --env staging     # WordNest Staging <no-reply@wordnest.io.vn>
npx wrangler secret put GEMINI_API_KEY --env staging
npx wrangler deploy --env staging
```

## 5. Staging Web App Environment Variables (Vercel Preview / Staging Project)

- `COMMERCIAL_BUILD=true`
- `NEXT_PUBLIC_COMMERCIAL_BUILD=true`
- `NEXT_PUBLIC_SITE_URL=https://staging.wordnest.io.vn`
- `NEXT_PUBLIC_APP_URL=https://staging.wordnest.io.vn`
- `NEXT_PUBLIC_MEDIA_BASE_URL=https://media-staging.wordnest.io.vn`
- `WORDNEST_AUTH_MODE=cloudflare_d1`
- `WORDNEST_D1_WORKER_URL=https://wordnest-d1-api-staging.wordnest-phatdat.workers.dev`
- `WORDNEST_D1_API_SECRET=<staging WORKER_SECRET>`
- `WORDNEST_SESSION_SECRET=<staging SESSION_SECRET>`
- `WORDNEST_SECRETS_ENC_KEY=<staging SECRETS_ENC_KEY>`
- `WORDNEST_CRON_SECRET=<staging CRON_SECRET>`
- `WORDNEST_ENABLE_2K_TEST_SKU=1` *(Staging ONLY — must be `0` in Production)*
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` *(add `https://staging.wordnest.io.vn/api/auth/google/callback` to Authorized Redirect URIs)*
- `RESEND_API_KEY` *(controlled test addresses only — never mass email)*
- `GEMINI_API_KEY` *(dedicated Staging key with budget cap)*
- **Vercel Project Settings:** Node.js Version = **22.x**, Framework = **Next.js**, Build Command = `npm run build:commercial` (auto-scrubs `public/` third-party files on Vercel and injects `X-Robots-Tag: noindex, nofollow` + `robots.txt` `Disallow: /`).

## 6. Mandatory Staging Smoke Tests (After Deploy)

Run automated non-destructive smoke verification:
```bash
# Worker-only smoke (already verified PASS 4/4):
npm run smoke:staging

# Full Worker + Staging Web Frontend smoke (after Vercel Staging deploy):
STAGING_WEB_URL=https://staging.wordnest.io.vn npm run smoke:staging
```

1. **Worker Health & Bindings:**
   `curl -s https://wordnest-d1-api-staging.wordnest-phatdat.workers.dev/health`
   → Expect HTTP `200` with `{"ok":true,"engine":"cloudflare-d1","db":"ok","r2Bound":true,...}`
2. **Web Health:**
   `curl -s https://staging.wordnest.io.vn/api/health` → Expect HTTP `200` with `{"ok":true,"commercialBuild":true,...}`
3. **Auth, Email & OAuth:** Register synthetic test account → verify OTP email link uses `staging.wordnest.io.vn` → verify login/logout + Google OAuth callback.
4. **Private R2 Paid Exam Gate:** Free synthetic user gets `403` on Set 2 `.tex`/`.mp3`/Part 1 `.jpg`; upgraded synthetic user gets `200`/`206` with `Cache-Control: private, no-store, max-age=0`.
5. **PayOS Sandbox Test:** Create test order → verify HMAC webhook → replay duplicate webhook (`alreadyPaid: true`) → verify subscription & quotas activated → verify receipt email CTA links to `https://staging.wordnest.io.vn`.
6. **AI Quota Refund (Direct-D1):** Trigger failed Gemini call (invalid key or timeout) → confirm `POST /api/commercial/quota/refund` restores `used_count` cleanly.

## 7. Staging Rollback & Recovery Commands

- **Rollback Staging Worker:** `cd cloudflare/d1-worker && npx wrangler rollback --env staging`
- **Backup Staging D1:** `npx wrangler d1 export wordnest-db-staging --remote --env staging -c cloudflare/d1-worker/wrangler.toml --output=staging-backup-$(date +%F).sql`
- **Restore Staging D1 via Time Travel:**
  `npx wrangler d1 time-travel info wordnest-db-staging --env staging -c cloudflare/d1-worker/wrangler.toml --timestamp="YYYY-MM-DDTHH:MM:SSZ"`
  `npx wrangler d1 time-travel restore wordnest-db-staging --env staging -c cloudflare/d1-worker/wrangler.toml --bookmark=<BOOKMARK>`
- **Rollback Vercel Staging:** Vercel Dashboard → Deployments → Promote previous green preview deployment.
