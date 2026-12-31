# WordNest v3.4.0 — Backend Module Index

Scannable domain-by-domain map of Next.js API routes (`src/app/api/`), server libraries (`src/lib/`), Cloudflare D1 Worker handlers (`cloudflare/d1-worker/src/`), and Electron main/IPC modules (`electron/`).

> **Runtime Entrypoints:** Next.js edge/request guard `src/proxy.ts` · Worker router `cloudflare/d1-worker/src/index.ts` · Worker schema `cloudflare/d1-worker/src/schema.ts` · Worker shared helpers/types `cloudflare/d1-worker/src/{helpers,types}.ts`.

---

## 1. Auth, Sessions & Admin RBAC

- **Next.js Auth API (`src/app/api/auth/`):**
  - `login/route.ts`, `login/verify-2fa/route.ts`, `logout/route.ts`, `me/route.ts`, `profile/route.ts`, `progress/route.ts`, `providers/route.ts`, `devices/route.ts`
  - `register/{request-otp,verify}/route.ts`, `forgot-password/{request-otp,reset}/route.ts`, `google/{start,callback}/route.ts`
- **Next.js Admin & Ops API (`src/app/api/admin/` + ops):**
  - `overview`, `users`, `users/[id]`, `users/[id]/devices`, `users/[id]/data`, `2fa`, `ai-keys`, `ai-keys/[id]`, `ai-keys/check`, `audit-logs`, `chat/reports`, `chat/reports/[id]`, `d1-config`, `export-all`, `export-csv`, `system-config`, `system-health`, `telemetry`
  - Ops: `src/app/api/{health,system-status}/route.ts`
- **Server Modules (`src/lib/`):**
  - `auth-session.server.ts`, `auth-db.server.ts`, `auth-self-signup.server.ts`, `shared-auth-core.ts`
  - `auth/auth-storage.server.ts` *(barrel facade)* → `auth/{d1-client,local-auth-db,offline-auth,cloud-gateway,distributed-rate-limit}.server.ts`, `auth/{auth-types,auth-crypto.server,auth-devices.server,auth-progress.server,offline-sealer-client.server}.ts`
  - `admin-rbac.ts`, `admin-totp.server.ts`, `admin-idempotency.server.ts`, `system-config.server.ts`
  - `api-rate-limit.server.ts`, `email-resend.server.ts`, `safe-api-error.server.ts`, `observability.server.ts`, `telemetry.server.ts`
- **Cloudflare D1 Worker (`cloudflare/d1-worker/src/`):**
  - `auth-routes.ts`, `public-routes.ts`, `admin-routes.ts`, `helpers.ts`

---

## 2. Billing, PayOS & Commercial Entitlements

- **Next.js Billing API (`src/app/api/billing/` + waitlist + admin commercial):**
  - `checkout/route.ts`, `orders/[orderCode]/route.ts`, `payos/webhook/route.ts`, `reconcile/route.ts`, `redeem/route.ts`, `sandbox-confirm/route.ts`
  - `src/app/api/waitlist/route.ts`
  - `src/app/api/admin/commercial/{dashboard,coupons,feedback,orders/manual-activate}/route.ts`
- **Server Modules (`src/lib/`):**
  - `shared-entitlements-core.ts` *(Pricing & Quota SSOT)*, `shared-payos-core.ts` *(PayOS SKU/signature SSOT)*, `app-config.ts`
  - `payos.server.ts`, `commercial-db.server.ts`, `admin-commercial.server.ts`
- **Cloudflare D1 Worker (`cloudflare/d1-worker/src/`):**
  - `payos-routes.ts` *(barrel facade)* → `payos/{payos-shared,payos-fulfill,payos-checkout,payos-webhook,payos-reconcile}.ts`
  - `commercial-routes.ts`, `cron.ts` *(5-min order reconciliation)*

---

## 3. AI Tutor (Cô My), Speech & Media

- **Next.js AI & Media API (`src/app/api/`):**
  - `exam-tutor/route.ts`, `tutor-companion/route.ts`, `tutor-tts/route.ts`, `tutor-stt/route.ts`, `ai-coach/route.ts`, `ai/verify-key/route.ts`
  - `lookup/route.ts`, `translate/route.ts`, `tts/route.ts`, `youtube/transcript/route.ts`, `drive-media/route.ts`
- **Server Modules (`src/lib/`):**
  - `ai-models.ts`, `ai-quota-guard.server.ts`, `gemini-key-pool.server.ts`, `gemini-runner.server.ts`, `multipart-limit.server.ts`, `drive-media-allowlist.server.ts`, `http-cache.server.ts`
  - `tutor-companion/offline-graders.ts`, `tutor-companion/eval-helpers.server.ts`
  - `youtube/transcript-fetcher.server.ts`
- **Cloudflare D1 Worker (`cloudflare/d1-worker/src/`):**
  - `ai-routes.ts` *(Cloud Gateway Gemini proxy + quota enforcement/refund)*
- **Electron Sidecar / Bridge (`electron/`):**
  - `ai-tutor-bridge.js`

---

## 4. TOEIC Exams, Answer Keys & Custom Question Bank

- **Next.js Exam API (`src/app/api/`):**
  - `exam-catalog/route.ts`, `exam-updates/route.ts`, `exam-pack-asset/route.ts`, `exam-explanations/route.ts`
  - `exams/[id]/grade/route.ts`, `exams/[id]/keys/route.ts`, `custom-exam/assemble/route.ts`, `question-reports/route.ts`
- **Server & Shared Exam Modules (`src/lib/`):**
  - `ai-generated-exams.ts`, `ai-generated-exams-meta.ts`, `ai-exam-levels.ts`, `ai-exam-answer-keys.ts`, `ai-exam-answer-keys.server.ts`, `generated-exams-registry.ts`
  - `exam-answer-keys.ts`, `exam-catalog.ts`, `exam-catalog-version.ts`, `exam-grading-client.ts`, `exam-knowledge.server.ts`, `exam-ota-store.server.ts`, `exam-sample-catalog.ts`, `exam-static-explanations.ts`, `exam-warmup-data.ts`, `drive-exam-catalog.ts`
  - `custom-question-bank.ts`, `custom-question-bank.server.ts`, `custom-question-bank-meta.ts`, `custom-bank-history.ts`, `bank-expansion/bank-core-48.ts`
- **Cloudflare D1 Worker (`cloudflare/d1-worker/src/`):**
  - `asset-routes.ts` *(Private R2 `EXAM_ASSETS` streaming with JWT/tier check & HTTP Range 206)*
- **Electron Exam IPC (`electron/`):**
  - `ipc-exams.js`

---

## 5. Teacher Portal, CLB & Community Chat

- **Next.js Teacher & Learner API (`src/app/api/`):**
  - `teacher/classes/route.ts`, `teacher/classes/[id]/route.ts`, `learner/assignments/route.ts`
- **Next.js Chat API (`src/app/api/chat/`):**
  - `conversations/route.ts`, `conversations/[id]/messages/route.ts`, `conversations/[id]/read/route.ts`
  - `contacts/route.ts`, `friends/route.ts`, `friends/lookup/route.ts`, `friends/requests/route.ts`, `friends/requests/[id]/route.ts`
  - `blocks/route.ts`, `reports/route.ts`
- **Server Modules (`src/lib/`):**
  - `teacher-portal-db.server.ts`, `chat-db.server.ts`, `async-json-store.server.ts`
- **Cloudflare D1 Worker (`cloudflare/d1-worker/src/`):**
  - `teacher-routes.ts`
  - `chat-routes.ts` *(router facade)* → `chat/{chat-shared,chat-conversations,chat-messages,chat-moderation,chat-friends}.ts`

---

## 6. Core Learning, Sync, Updates & Electron Desktop

- **Next.js Updates API (`src/app/api/`):**
  - `updates/route.ts`
- **Client/Shared Storage & Sync (`src/lib/`):**
  - `storage-adapter.ts`, `sync-merge.ts`, `sync-coordinator.ts`, `cloud-sync.ts`, `exam-draft-storage.ts`
- **Electron Desktop Main & IPC (`electron/`):**
  - Lifecycle & Server: `main.js`, `window.js`, `preload.js`, `embedded-server.js`, `standalone-bootstrap.cjs`
  - Durable Storage & Vault: `durable-storage.js`, `durability-qualification.js` *(V3.11 / C-2 JCS & 10-state qualification machine)*, `ipc-storage.js`, `backup-vault.js`, `secret-store.js`, `offline-sealer-bridge.js`, `legacy-quarantine.js`
  - Updates & Extension Capture: `self-updater.js`, `updater-bridge.js`, `capture-server.js`
