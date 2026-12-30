# WordNest v3.4.0 — System Architecture & Module Map

**Last Verified:** 2026-12-30 (`main` @ `b184673`)
**Runtime Stack:** Next.js 16.4.6 (App Router, React 19.3.1, TypeScript 6, Tailwind CSS v4) · Zustand 5 · Cloudflare Workers + D1 (SQLite) + R2 · Electron 43 · PayOS VietQR · Resend · Google Gemini API · Chrome Extension MV3.

---

## 1. Deployment & Runtime Modes

| Mode | Storage / Auth Backend | Primary Use Case |
| :--- | :--- | :--- |
| **`cloudflare_d1` (Direct D1)** | Next.js Server → Cloudflare Worker (`X-WordNest-Worker-Secret`) → D1 + Private R2 | Production Web (`https://www.wordnest.io.vn`) & Staging (`https://staging.wordnest.io.vn`) |
| **`cloudflare_d1` (Cloud Gateway)** | Embedded Next.js Server (Electron) → Cloudflare Worker (`Authorization: Bearer <jwt>`) → D1 + Private R2 | Packaged Electron Desktop App (Windows / macOS / Linux) |
| **`local_file`** | Local JSON files under `.wordnest-data/` (`wordnest-auth-db.json`, `teacher-portal-db.json`, `wordnest-chat-db.json`, `wordnest-commercial-db.json`) | Isolated Local Dev & Automated Unit/E2E Testing |

---

## 2. Core Product Modules & End-to-End Data Flows

### 2.1 Authentication, Sessions & Device Isolation
- **Frontend:** `src/components/LoginGate.tsx`, `src/components/shell/useCloudAuthSync.ts`, `src/components/AccountModal.tsx`
- **Next.js API:** `src/app/api/auth/{login,login/verify-2fa,logout,me,profile,progress,providers,devices,register/*,forgot-password/*,google/*}/route.ts`
- **Server Core:** `src/lib/auth-session.server.ts`, `src/lib/auth-db.server.ts`, `src/lib/shared-auth-core.ts`, `src/lib/admin-totp.server.ts`
- **Worker:** `cloudflare/d1-worker/src/auth-routes.ts`, `public-routes.ts`, `helpers.ts`
- **DB Tables:** `users`, `user_devices`, `user_progress`, `email_otps`, `revoked_sessions` / `sessions`
- **Security Controls:** `HttpOnly; Secure; SameSite=Lax` signed JWT cookies (`wn_session`), rotated `wn_device` cookie, distributed D1 rate limiting (`POST /api/security/rate-limit`), Admin TOTP 2FA (RFC 6238), Admin Google OAuth & OTP reset blocked, same-origin CSRF (`verifySameOriginRequest`).

### 2.2 TOEIC Exam Engine & Custom Exam ("Đi Chợ Tự Lắp Đề")
- **Frontend:** `src/components/ExamView.tsx`, `src/components/exam/{ExamStudio,WordPaperEditor,SpeakingWritingStudio,InlineTeacherCoachButton}.tsx`
- **Next.js API:** `src/app/api/exam-catalog/route.ts`, `/api/exams/[id]/{grade,keys}/route.ts`, `/api/exam-explanations/route.ts`, `/api/exam-pack-asset/route.ts`, `/api/custom-exam/assemble/route.ts`, `/api/question-reports/route.ts`
- **Server Core & Static Protection:** `src/proxy.ts` (blocks unauthenticated static access to 22 paid exams, `exam-explanations`, and 50 `mini-lc-*.mp3`), `src/lib/{ai-generated-exams,exam-answer-keys,exam-grading-client,custom-question-bank.server,latex-exam,exam-warmup-data}.ts`
- **Worker:** `cloudflare/d1-worker/src/asset-routes.ts` (Private R2 `EXAM_ASSETS` with JWT/tier check + HTTP Range 206)
- **Content:** 12 exclusive WordNest TOEIC sets (24 LC/RC exams · 2,400 questions · 72 Part 1 images · 12 multi-accent audio MP3s with second-accurate JSON transcripts · 100% 4-layer Vietnamese static explanations) + 373-question custom bank.

### 2.3 Cô My AI Tutor & Companion (Speaking / Writing / STT / TTS)
- **Frontend:** `ExamStudio.tsx`, `SpeakingWritingStudio.tsx`, `TeacherControlPanel.tsx`, `src/lib/bilingual-speech.ts`, `src/lib/tutor-stream-parser.ts`
- **Next.js API:** `src/app/api/{exam-tutor,tutor-companion,tutor-tts,tutor-stt,ai-coach,lookup,translate,tts,ai/verify-key}/route.ts`
- **Worker:** `cloudflare/d1-worker/src/ai-routes.ts`, `commercial-routes.ts` (atomic quota check/consume + idempotent refund `POST /api/commercial/quota/refund`)
- **Quota SSOT:** `src/lib/shared-entitlements-core.ts` (Plan 1: Free 3/day + 1 Aoede; Tự Học 3/day Hoài My; Gia Sư Pro 300/mo + 80 Aoede + 10 S/W grades; CLB 150/mo + 30 Aoede + 5 S/W grades).

### 2.4 Vocabulary FSRS v5, Study Roadmap & YouTube Dictation Studio
- **Frontend:** `src/components/{FlashcardView,QuizView,SpellingView,AirCombatView,WordlistView,AddWordView,ProgressView,DictationView,DictationPlayerStudio,HomeView}.tsx`
- **Store & Sync:** `src/store/useWordNestStore.ts` + slices (`vocabSlice`, `settingsSlice`, `examSlice`, `dictationSlice`, `roadmapSlice`), `src/lib/storage-adapter.ts` (Electron disk → IndexedDB `wordnest-idb` v2 → localStorage), `src/lib/sync-merge.ts`, `src/lib/srs.ts` (FSRS v5)
- **Dictation API:** `src/app/api/youtube/transcript/route.ts`, `src/lib/dictation-engine.ts`, `src/lib/vietsub-align.ts`

### 2.5 Commercial Billing (PayOS VietQR, Coupons & Entitlements)
- **Frontend:** `src/components/BillingCheckoutModal.tsx`, `src/app/bang-gia/page.tsx`
- **Next.js API:** `src/app/api/billing/{checkout,orders/[orderCode],payos/webhook,reconcile,redeem,sandbox-confirm}/route.ts`, `/api/waitlist/route.ts`
- **Server Core:** `src/lib/payos.server.ts`, `src/lib/shared-payos-core.ts`, `src/lib/shared-entitlements-core.ts`
- **Worker:** `cloudflare/d1-worker/src/payos-routes.ts`, `commercial-routes.ts`, `cron.ts` (5-min reconcile)
- **DB Tables:** `subscriptions`, `orders`, `coupons`, `coupon_redemptions`, `quota_counters`, `quota_turn_dedup`, `waitlist`
- **Security Invariants:** Constant-time HMAC-SHA256 webhook verification, atomic 1-batch D1 fulfillment with CAS + CHECK rollback guards, `MEDIUM-5` (automated webhooks never resurrect expired/cancelled orders; only Admin manual-fulfill may rescue).

### 2.6 Teacher Portal, Assignments & Community Chat
- **Frontend:** `src/app/giao-vien/page.tsx`, `src/components/chat/*`
- **Next.js API:** `src/app/api/teacher/classes{/route.ts,/[id]/route.ts}`, `/api/learner/assignments/route.ts`, `/api/chat/{conversations,contacts,friends,blocks,reports}/*`
- **Server Core & Worker:** `src/lib/teacher-portal-db.server.ts`, `cloudflare/d1-worker/src/{teacher-routes,chat-routes}.ts`
- **DB Tables:** `teacher_classes`, `chat_conversations`, `chat_participants`, `chat_messages`, `chat_friendships`, `chat_blocks`, `chat_reports`

### 2.7 Admin Super Control Center
- **Frontend:** `src/components/AdminPortalShell.tsx`, `src/components/admin/{AdminGlobalSearchModal,AdminUserAccountModals,tabs/*}.tsx`
- **Next.js API:** `src/app/api/admin/{overview,users,users/[id],users/[id]/devices,users/[id]/data,2fa,ai-keys,audit-logs,chat/reports,commercial/*,d1-config,export-all,export-csv,system-config,system-health,telemetry}/route.ts`, `/api/system-status/route.ts`
- **RBAC Core:** `src/lib/admin-rbac.ts` (6 scopes: `support`, `class_ops`, `content_ops`, `billing_ops`, `sys_ops`, `owner`), `src/lib/system-config.server.ts`
- **Worker:** `cloudflare/d1-worker/src/admin-routes.ts`

### 2.8 Electron Desktop, OTA Updates & Backup Vault
- **Desktop:** `electron/{main,preload,window,embedded-server,durable-storage,backup-vault,ipc-storage,ipc-exams,self-updater,updater-bridge,secret-store,ai-tutor-bridge,capture-server,legacy-quarantine}.js`
- **OTA & Packaging:** `scripts/{prepare-electron,publish-exam-pack,verify-commercial-clean,verify-client-bundle-clean,verify-toeic-validity,preflight-prod-check,d1-safe-migrate,d1-backup-verify,e2e-verify}.mjs`
- **CI/CD:** `.github/workflows/ci.yml` (push/PR gates), `.github/workflows/build.yml` (tag `v*` 3-OS Electron release with `main`-ancestry guard).
