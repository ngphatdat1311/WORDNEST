# WORDNEST — Deep Security Audit Report (Prompt 8/10)

**Audit Date:** 2026-12-30
**Repository Root:** `/home/nguyendat/.gemini/antigravity/scratch/WORDNEST`
**Branch / HEAD:** `main` @ `b184673504a83dd5de6e1051c95de06c769501cd` (uncommitted local working tree containing Prompts 1–8 fixes; `0` commits made since `b184673`; all 4 `wordnest-social-*` directories untouched).
*(Note: The Prompt 7 final report informally referred to a "clean local working tree" — corrected here: the working tree is intentionally dirty/uncommitted because commits are forbidden until Owner approval.)*

---

## 1. Audit Scope & Methodology
Audited the full Next.js API surface (`src/app/api/**`), Cloudflare D1 Worker (`cloudflare/d1-worker/src/*`), authentication/session/RBAC layer (`src/lib/auth-session.server.ts`), security headers & CSP (`next.config.ts`, `src/proxy.ts`), Electron IPC/preload/capture-server (`electron/*.js`), PWA Service Worker (`public/sw.js`), secrets/bundle hygiene, and supply chain (`npm audit --omit=dev`).

---

## 2. Security Findings & Remediation (`SEC-001` .. `SEC-007`)

| ID | Priority | Surface | Root Cause | Status & Fix |
|---|---|---|---|---|
| **SEC-001** | **P1** | Teacher / Club Portal Authorization (`src/lib/auth-session.server.ts`) | `requireTeacherOrAdminUser` checked `role` (`admin` / `teacher` / `club_leader`) but never verified `resolveEffectivePlanTier(auth.user) === 'club'` for `club_leader` accounts, allowing expired Club Leaders to keep creating/managing classes indefinitely. | **FIXED** — Enforced `resolveEffectivePlanTier(auth.user) === 'club'` for `club_leader` (returns `403 PLAN_EXPIRED_RENEW_REQUIRED` with `upgradeUrl: '/bang-gia'`). |
| **SEC-002** | **P1** | Kill-Switch Parity (`cloudflare/d1-worker/src/chat-routes.ts`, `src/app/api/chat/**/route.ts`, `src/app/api/auth/register/verify/route.ts`) | Worker `/public/chat/*` bypassed `system_config_v1.featureFlags.enableCommunityChat`; Next.js chat message/friend-request routes & `/api/auth/register/verify` also skipped `enableCommunityChat` / `enableSelfSignup`. | **FIXED** — Enforced `enableCommunityChat` on Worker `/public/chat/*` (with Admin bypass) and Next.js chat message/friend mutation routes (`503 CHAT_DISABLED`), and `enableSelfSignup` on `/api/auth/register/verify` (`503 SIGNUP_DISABLED`). |
| **SEC-003** | **P2** | Public Info Disclosure (`cloudflare/d1-worker/src/public-routes.ts`) | Unauthenticated `GET /public/system-status` returned raw `system_config_v1` JSON (exposing `updatedBy`, `limits`, `maintenanceMode.allowAdminBypass`). Non-`ProgressPayloadError` catch at line 138 echoed `err.message`. | **FIXED** — Projected only public `maintenanceMode` (`enabled`, `message`), `systemBanner`, and `featureFlags`; replaced raw `err.message` fallback with static Vietnamese string. |
| **SEC-004** | **P2** | Prototype-Chain `in` Lookups & Unbounded `req.json()` (`export-csv`, `custom-exam/assemble`, `exams/[id]/grade`, `admin/ai-keys/check`) | `rawResource in RESOURCE_SCOPES` and `t in VOCAB_TOPIC_MAP` / `g in GRAMMAR_PATTERN_MAP` accepted `Object.prototype` keys (`constructor`, `toString`); 3 routes parsed unbounded `req.json()`. | **FIXED** — Replaced `in` with `Object.hasOwn(...)` and enforced `readRequestTextWithByteLimit` (`64KB`, `256KB`, `16KB`). |
| **SEC-005** | **P2** | Worker Admin Audit & JSON Safety (`cloudflare/d1-worker/src/admin-routes.ts`) | `DELETE /api/users/:id` wrote no audit log on success; 4 bare `await request.json()` calls threw HTTP `500` instead of `400` on malformed JSON. | **FIXED** — Recorded `admin_delete_user` via `writeAuditLogSafe` when `deleted === true`; wrapped `request.json()` calls to return `400 Invalid JSON body`. |
| **SEC-006** | **P2** | Raw Internal Error Leakage (`TD-004`) across 18 Next.js API routes (24 catch blocks: 12 Admin, 2 Teacher, 4 Auth) | Catch blocks echoed raw `err.message` (SQLite/D1/FS/network/stack/JSON parse errors) and logged raw `err` objects (`2fa`, `d1-config`). | **FIXED** — Added zero-dependency `src/lib/safe-api-error.server.ts` (`resolveSafeApiError`) blocking SQL/stack/path/secret leaks while preserving safe Vietnamese domain messages and 4xx `CloudGatewayHttpError`; logged only `safe.errorName`. |
| **SEC-007** | **P2** | Rate-Limit Coverage (`api-rate-limit.server.ts`, `exam-pack-asset`, `auth/google/{start,callback}`, `admin/export-{all,csv}`, `billing/payos/webhook`) | Uncovered high-cost/abuse-sensitive endpoints lacked Next.js-side rate limits. | **FIXED** — Added `examPackAssetRead` (120/min), `oauthFlow` (20/5m), `adminExport` (15/5m), and `payosWebhook` (120/min IP flood guard). |

---

## 3. Verified Clean Attack Surfaces (Zero P0/P1 Found)
- **XSS / HTML / Markdown:** Zero `eval(`, `new Function`, `outerHTML`, or `javascript:` sinks; all `dangerouslySetInnerHTML` usages render static JSON-LD or static theme-init script.
- **SQL Injection:** Zero string-interpolated user values in SQL across Next.js and Worker; all queries use parameterized `?` bindings or hardcoded allowlists.
- **SSRF:** `admin/d1-config`, `youtube/transcript`, `drive-media`, and `updates` enforce strict protocol/host allowlists and `redirect: 'error'` where applicable.
- **Path Traversal & R2 Authorization:** `exam-pack-asset` and Worker `asset-routes.ts` enforce strict `SAFE_REL_PATH_RE` / `SAFE_ASSET_KEY_RE`, block `..` / `//` / `exam-explanations/`, and gate paid assets behind verified tier checks.
- **Electron IPC & Sandbox:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webviewTag: false`, all 34 IPC handlers verify `isTrustedIpcSender(event)`, `capture-server.js` binds `127.0.0.1` with `timingSafeEqual` pairing token.
- **Security Headers & Cookies:** `poweredByHeader: false`, `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, production HSTS, `HttpOnly`/`SameSite=Lax`/`Secure` cookies, and `Cache-Control: private, no-store, max-age=0` on all sensitive endpoints.

---

## 4. Supply Chain (`npm audit --omit=dev`) & Residual Risks
- **Audit Result:** `0` critical, `0` high, `2` moderate:
  - `electron-updater` (direct optional desktop dependency) → transitive `semver` (Regular Expression Denial of Service in range parsing).
  - **Exploitability Assessment:** Low/not practically exploitable in WORDNEST because `electron-updater` only parses trusted release version tags from the project's own GitHub Releases feed (never untrusted user input). Kept intact to preserve Electron 43 packaging stability.
- **Accepted / Deferred Residual Risks:**
  - Broad CSP wildcards (`https://*.workers.dev`, `https://*.supabase.co`, `https://*.r2.dev`, and Next.js `'unsafe-inline'` in `script-src`) — deferred until production custom domains are finalized.
  - Serverless in-memory rate limiters on non-auth routes (auth/OTP/2FA already use distributed D1 rate limiting) — acceptable for current launch traffic; can migrate to Cloudflare Rate Limiting rules / KV post-launch.
  - `PATCH /api/admin/users/[id]` mandatory reason & idempotency (kept compatible with existing Admin UI quick-toggle workflow; Owner decision if friction is desired).
