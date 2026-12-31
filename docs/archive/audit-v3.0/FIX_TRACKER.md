# LỘ TRÌNH 30 ĐỢT FIX & TỐI ƯU — WORDNEST v3.0.0 -> v3.1.0 PRODUCTION HARDENED

> **Nguồn đầu vào:** 133 phát hiện có bằng chứng (`26 P0`, `60 P1`, `37 P2`, `10 P3`) từ `docs/audit/AUDIT_REPORT.md` (10 Đợt Test độc lập ngày 26/12/2026).  
> **Nhánh triển khai:** `audit/wordnest-v3-40-rounds`  
> **Quy tắc vận hành (Orchestrator – Worker):**
> 1. Chạy **tuần tự từng đợt một** (`1 -> 30`), mỗi đợt xong **1 commit riêng**, bắt buộc pass `npx tsc --noEmit && npm run lint && npm test` (và kiểm chứng bổ sung theo cột Verify).
> 2. Dừng checkpoint báo cáo sau **mỗi nhóm 5 đợt** (cuối Đợt 5, 10, 15, 20, 25, 30) để Chủ dự án duyệt nhanh và tự trải nghiệm thử.
> 3. Tuyệt đối giữ toàn vẹn dữ liệu người dùng (FSRS v5, lịch sử thi, streak), giữ nguyên quy ước Cô My & thương hiệu trong `AGENTS.md`.

---

## TIẾN ĐỘ TỔNG QUAN (30 / 30 DONE — READY FOR v3.1.0 GO-LIVE)

| Nhóm | Phạm vi | Đợt | Trạng thái |
| :---: | :--- | :---: | :---: |
| **Nhóm 1** | **Khóa Van An Toàn P0** — PayOS, Auth, Admin, Bản quyền & Go-Live Env | Đợt 1 – 5 | `5 / 5 (DONE)` |
| **Nhóm 2** | **Khóa Quỹ AI, Entitlements & Chống Mất Dữ Liệu** (Store/Sync/Desktop) | Đợt 6 – 10 | `5 / 5 (DONE)` |
| **Nhóm 3** | **Tái Cấu Trúc "Gỡ Rối Nùi"** — Tách Siêu God Files & Dọn Dead Code | Đợt 11 – 15 | `5 / 5 (DONE)` |
| **Nhóm 4** | **Gia Cố Lõi Học Tập** — Phòng Thi, Cô My, Dictation, FSRS & Game | Đợt 16 – 20 | `5 / 5 (DONE)` |
| **Nhóm 5** | **Ổn Định Đa Nền Tảng & Chuẩn Hóa UI/UX Mobile-First** | Đợt 21 – 25 | `5 / 5 (DONE)` |
| **Nhóm 6** | **Hiệu Năng, SEO/Pháp Lý, Observability, Test Toàn Diện & Go-Live** | Đợt 26 – 30 | `5 / 5 (DONE)` |

---

## NHÓM 1 (ĐỢT 1–5): KHÓA VAN AN TOÀN P0 — PAYOS, AUTH, ADMIN, BẢN QUYỀN & ENV

### Đợt Fix 1/30 — Khóa Chặt Bảo Mật Thanh Toán PayOS, Atomic Fulfillment & Coupon/Club Race Condition
- **Trạng thái:** `DONE` *(Commit sắp tạo · Verify: `tsc` 0 lỗi, `eslint` 0 lỗi, `264/264` unit & concurrency tests PASS)*
- **Mã lỗi đóng:** `T7-01`, `T7-02`, `T7-03`, `T7-22`, `T7-23` (phần orders), `T8-05`
- **File dự kiến sửa:** `src/lib/payos.server.ts`, `src/lib/commercial-db.server.ts`, `src/app/api/billing/payos/webhook/route.ts`, `src/app/api/billing/orders/[orderCode]/route.ts`, `src/app/api/billing/sandbox-confirm/route.ts`, `cloudflare/d1-worker/src/index.ts`
- **Nội dung chính:**
  - Chuyển đổi trạng thái `orders` sang SQL atomic `WHERE order_code = ? AND status = 'pending'` + kiểm tra `meta.changes === 1` (và lock tương đương ở `local_file`) chống cộng dồn 2x–10x gói.
  - Atomic redeem coupon/mã CLB (`WHERE code = ? AND active = 1 AND used_count < max_uses`) + check `meta.changes === 1`; xử lý coupon 100% redeem trước khi kích hoạt.
  - Bắt buộc verify `body.data.code === '00'`, `paidAmountVnd >= existing.finalAmountVnd`, chặn đơn `cancelled`/`expired`/`refunded`.
  - Xóa cache D1/CloudMe trong `commercialGrantSubscription`; khóa `sandbox-confirm` bằng cờ `WORDNEST_ENABLE_BILLING_SANDBOX=1` + role Admin; thêm rate-limit & trả đồng nhất `404` cho `GET /api/billing/orders/[orderCode]`.
- **Tiêu chí Verify:** `tsc + lint + npm test` + viết test concurrency `Promise.all` cho double-webhook & redeem 1-use coupon.

### Đợt Fix 2/30 — Vá Bảo Mật Auth, Chặn Bypass Admin 2FA, OTP Brute-Force, Devices & Seed Production
- **Trạng thái:** `DONE` *(Verify: `tsc` root & worker 0 lỗi, `eslint` 0 lỗi, `272/272` tests PASS)*
- **Mã lỗi đóng:** `T7-04`, `T7-09`, `T7-13`, `T7-14`, `T7-16`, `T7-19`, `T7-21`, `T7-23` (phần forgot-password), `T7-24`
- **File dự kiến sửa:** `src/app/api/auth/google/callback/route.ts`, `src/lib/auth-self-signup.server.ts`, `src/lib/auth-db.server.ts`, `src/lib/auth-session.server.ts`, `src/app/api/auth/register/verify/route.ts`, `src/app/api/auth/forgot-password/*`, `src/app/api/auth/profile/route.ts`, `src/lib/email-resend.server.ts`, `cloudflare/d1-worker/src/index.ts`
- **Nội dung chính:**
  - Chặn Admin đăng nhập/auto-link bỏ qua 2FA qua Google OAuth (bắt buộc challenge 2FA hoặc từ chối OAuth cho Admin).
  - Sửa `dbIsDeviceActive` fail-closed; giữ nguyên `deviceId` (`did`) khi đổi mật khẩu; sửa PK `user_devices` thành `(user_id, id)`.
  - Thêm rate-limit & atomic OTP `attempts`/`consumed_at` check `meta.changes === 1` cho `register/verify` và `forgot-password/reset`; ẩn user enumeration ở `forgot-password/request-otp`.
  - Tắt auto-seed `hocvien1..3` và mật khẩu mặc định `WordNest@2026` ở `NODE_ENV=production`; tách riêng & fail-fast `WORDNEST_SESSION_SECRET`; fix Cookie `Secure` sau HTTPS proxy; escape HTML trong email Resend (`displayName`/`clubName`); bỏ side-effect ghi DB trên `GET /api/auth/profile`.
- **Tiêu chí Verify:** `tsc + lint + npm test` + unit test chặn Admin OAuth 2FA bypass, OTP concurrency & HTML escaping.

### Đợt Fix 3/30 — Khóa Chặt Admin Portal, 2FA Overwrite, Mã Hóa Secrets, Chống SSRF & CSV/Spam Abuse
- **Trạng thái:** `DONE` *(Verify: `tsc` root & worker 0 lỗi, `eslint` 0 lỗi, `281/281` tests PASS)*
- **Mã lỗi đóng:** `T7-08`, `T7-10`, `T7-11`, `T7-12`, `T7-15`, `T7-17`, `T7-18`, `T7-20`
- **File dự kiến sửa:** `src/app/api/admin/2fa/route.ts`, `src/app/api/admin/d1-config/route.ts`, `src/app/api/exam-tutor/route.ts`, `src/app/api/exam-updates/route.ts`, `src/app/api/question-reports/route.ts`, `src/lib/gemini-key-pool.server.ts`, `src/lib/admin-commercial.server.ts`, `src/components/admin/AdminCommercialCockpit.tsx`, `src/lib/server-cache.ts`, `next.config.ts`, `cloudflare/d1-worker/src/index.ts`
- **Nội dung chính:**
  - Chặn ghi đè Admin 2FA đang bật ở `setup`/`enable`; thêm rate-limit & replay guard cho `disable`/`regenerate_codes`.
  - Mã hóa at-rest `ai_keys.api_key` & `totp_secret` (AES-256-GCM) và không trả raw secret ra khỏi D1 Worker cho Admin Bearer JWT.
  - Khóa `d1-config` chỉ chạy Electron + chặn SSRF/newline `.env` injection; khóa `localEndpoint` loopback SSRF ở `POST /api/exam-tutor` trong production.
  - Thêm `requireAdminUser` cho `POST /api/exam-updates`; thêm CSRF + byte-limit + rate-limit cho `POST /api/question-reports`; chặn CSV Formula Injection (`= + - @`); thống nhất `getClientIp` chống IP spoof & `'direct-client'` global DoS; bỏ bare `https:` thừa trong CSP `next.config.ts`.
- **Tiêu chí Verify:** `tsc + lint + npm test` + test CSV sanitizer, `POST /api/exam-updates` 401/403, `POST /api/question-reports` rate-limit.

### Đợt Fix 4/30 — Cắt Đứt 100% Rò Rỉ Bản Quyền (Client JS Bundle, `public/`, Electron, Proxy & CI)
- **Trạng thái:** `DONE` *(Verify: `tsc` 0 lỗi, `eslint` 0 lỗi, `285/285` tests PASS, `build:commercial` PASS, `0` leaks trên 64 client chunks, `255` third-party assets scrubbed)*
- **Mã lỗi đóng:** `T1-02`, `T4-03`, `T4-04`, `T7-07`, `T8-03`, `T10-02`
- **File dự kiến sửa:** `src/components/ExamView.tsx`, `src/lib/ai-generated-exams.ts`, `src/lib/exam-answer-keys.ts`, `src/app/api/drive-media/route.ts`, `src/app/api/exam-pack-asset/route.ts`, `src/app/api/exam-updates/route.ts`, `src/app/api/exam-tutor/route.ts`, `package.json`, `scripts/prepare-electron.mjs`, `scripts/after-pack.cjs`, `scripts/verify-commercial-clean.mjs`, `.github/workflows/ci.yml`, `.github/workflows/build.yml`
- **Nội dung chính:**
  - Gỡ hoàn toàn static import `DRIVE_LIBRARY_EXAMS` & answer keys sách ngoài khỏi `ExamView.tsx` (giảm ngay **~203 KB** client chunk & 0 chuỗi ETS/Drive trong `.next/static/chunks/`!).
  - Đổi `/api/drive-media` & `exam-tutor` sang khóa mặc định theo `!isExternalCopyrightedExamsEnabled()`; gắn `isCommercialBuild()` guard cho `/api/exam-pack-asset` & `/api/exam-updates`.
  - Cập nhật `build:electron`, `prepare-electron.mjs`, `after-pack.cjs`, `ci.yml`, `build.yml` chạy `COMMERCIAL_BUILD=true` + `verify:commercial` + scrub sạch `.next/standalone/public` (và phương án tách sạch tài sản ngoài khỏi `public/` khi deploy Vercel).
- **Tiêu chí Verify:** `npm run build:commercial` + grep `ETS TOEIC` / `/api/drive-media` trong `.next/static/chunks/` trả **0 kết quả** + `npm run verify:commercial` PASS.

### Đợt Fix 5/30 — Đồng Bộ Biến Môi Trường Go-Live, Cron Đối Soát PayOS & Sửa `e2e-verify.mjs` Cho CI
- **Trạng thái:** `DONE` *(Verify: `tsc` root & worker 0 lỗi, `eslint` 0 lỗi, `288/288` tests PASS, `npm run test:e2e` 9/9 Playwright suites PASS)*
- **Mã lỗi đóng:** `T10-01`, `T10-03`, `T10-14`
- **File dự kiến sửa:** `docs/launch-playbook/ENV_PRODUCTION_TEMPLATE.md`, `docs/launch-playbook/FOUNDER_LAUNCH_HANDBOOK.md`, `scripts/e2e-verify.mjs`, `cloudflare/d1-worker/wrangler.toml`, `cloudflare/d1-worker/src/index.ts`, `tests/phase30-launch-readiness.test.ts`
- **Nội dung chính:**
  - Đồng bộ chính xác 100% tên biến môi trường (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `WORDNEST_EMAIL_FROM`, `GEMINI_API_KEYS`, `TRUSTED_PROXY_HEADER`, `WORDNEST_ENABLE_2K_TEST_SKU`, `WORKER_SECRET`, `database_id`) giữa code, template và Handbook; thêm test tự động đối chiếu chéo.
  - Cập nhật `scripts/e2e-verify.mjs` theo đúng v3.0.0 TOEIC-First thương mại để CI & Release xanh 100%.
  - Thêm cấu hình Cron Trigger 5 phút (`*/5 * * * *`) đối soát đơn PayOS treo.
- **Tiêu chí Verify:** `tsc + lint + npm test` + chạy thật `npm run test:e2e` PASS.

---

## NHÓM 2 (ĐỢT 6–10): KHÓA QUỸ AI, ENTITLEMENTS TOÀN HỆ THỐNG & CHỐNG MẤT DỮ LIỆU

### Đợt Fix 6/30 — Vá Toàn Diện Paywall Gói Free (5 Điểm Bypass Lời Giải/Đề + 100 Từ FSRS + 5 Bài Dictation)
- **Trạng thái:** `DONE` *(Verify: `tsc` 0 lỗi, `eslint` 0 lỗi, `293/293` tests PASS, `verify:commercial` PASS — 10 file lời giải đã chuyển server-only)*
- **Mã lỗi đóng:** `T3-01`, `T4-01`, `T4-07`, `T4-09` (phần entitlements), `T6-01`, `T7-06` (phần exam/progress/assets)
- **File dự kiến sửa:** `src/components/exam/ExamRoadmapMindMap.tsx`, `src/components/ExamView.tsx`, `src/components/exam/ExamStudio.tsx`, `src/components/exam/InlineAnswerDock.tsx`, `src/components/exam/CustomExamBuilderPanel.tsx`, `src/components/DictationView.tsx`, `src/store/useWordNestStore.ts`, `src/app/api/exam-explanations/route.ts` (mới), `src/app/api/exam-pack-asset/route.ts`, `src/app/api/auth/progress/route.ts`
- **Nội dung chính:**
  - Chuyển 10 file `public/exam-explanations/*.json` ra server-only + tạo API `GET /api/exam-explanations?examId=...` kiểm tra gói (cắt đúng 15 câu đầu cho `free`, trả `403` cho bộ 2–5).
  - Khóa `canAccessExam` ở cả tab Lộ trình (`ExamRoadmapMindMap`), `ExamStudio`, `/api/exam-pack-asset`, `/api/exam-tutor`; không render text lời giải bị khóa vào DOM (cả cột trái `InlineAnswerDock` lẫn cột phải) và không copy vào `examMistakes`.
  - Sửa bug prefix `wn-custom-`/`wn-mistake-` (`T4-07`) không khóa nhầm đề tự lắp; enforce thật `canAddFsrsWord` (100 từ) & `canAddCustomLesson` (5 bài) ở cả Store/UI lẫn `PUT /api/auth/progress`.
- **Tiêu chí Verify:** `tsc + lint + npm test` + test gói `free` chỉ nhận 15 câu lời giải Bộ 1, bị chặn Bộ 2–5, và tôn trọng giới hạn 100 từ / 5 bài.

### Đợt Fix 7/30 — Khóa Chặt Quỹ AI Toàn Hệ Thống (6 Route AI + Worker `/public/ai/gemini` + Chống Global Aoede DoS)
- **Trạng thái:** `DONE` *(Verify: `tsc` root & worker 0 lỗi, `eslint` 0 lỗi, `298/298` tests PASS)*
- **Mã lỗi đóng:** `T5-01`, `T5-03`, `T5-04`, `T5-05`, `T5-06`, `T6-02`, `T7-05`, `T7-06` (phần AI), `T8-01`, `T8-04`
- **File dự kiến sửa:** `src/lib/ai-quota-guard.server.ts`, `src/app/api/exam-tutor/route.ts`, `src/app/api/tutor-tts/route.ts`, `src/app/api/tutor-companion/route.ts`, `src/app/api/tutor-stt/route.ts`, `src/app/api/ai-coach/route.ts`, `src/app/api/translate/route.ts`, `src/app/api/lookup/route.ts`, `src/app/api/youtube/transcript/route.ts`, `src/app/api/ai/verify-key/route.ts`, `src/components/PersonalGeminiKeyWizard.tsx`, `src/components/exam/ExamStudio.tsx`, `src/components/exam/TeacherControlPanel.tsx`, `cloudflare/d1-worker/src/index.ts`
- **Nội dung chính:**
  - Gắn quota guard & tier check (gồm `swGradeLimit` = 0 Free / 15 Pro) cho đủ 6 route AI còn thiếu và ngay trong Worker `POST /public/ai/gemini` (kèm model allowlist + payload cap). Khóa `PUT /public/cache/exam-knowledge` chỉ cho server/admin.
  - Sửa Global Circuit Breaker DoS (`T5-03`): không kích hoạt circuit breaker hệ thống khi lỗi đến từ BYOK `x-gemini-key` của client.
  - Enforce `spec.canUsePersonalGeminiKey` + kiểm tra định dạng key + atomic SQL increment chống TOCTOU; sửa trừ oan quota trước validate, sửa trừ 2–5x `aoede_turns` theo clause (dùng `turnId`), đồng bộ `dayKey`/`monthKey`; truyền `x-gemini-key` tới `/api/tutor-tts` và tách cache key `gemini-tts` vs `edge-neural`.
- **Tiêu chí Verify:** `tsc + lint + npm test` + test 1 user Free không tắt được Aoede server & không gọi chùa được S/W hoặc `/public/ai/gemini`.

### Đợt Fix 8/30 — Sửa Crash 100% Desktop Cloud Gateway (Zero-Secret Mode)
- **Trạng thái:** `DONE` *(Verify: `tsc` root & worker 0 lỗi, `eslint` 0 lỗi, `299/299` tests PASS — gồm integration test SQLite thật ở Zero-Secret Cloud Gateway Mode)*
- **Mã lỗi đóng:** `T5-02`, `T8-02`
- **File dự kiến sửa:** `cloudflare/d1-worker/src/index.ts`, `src/lib/commercial-db.server.ts`, `src/lib/auth-db.server.ts`
- **Nội dung chính:**
  - Bổ sung các route user-scoped dưới `/public/*` trên D1 Worker (`/public/commercial/quota`, `/public/devices`, `/public/account/profile`, `/public/feedback`, `/public/billing/*`) xác thực bằng `authenticateBearerUser` và ràng buộc chặt `auth.user.id`.
  - Nâng cấp `POST /public/auth/login` hỗ trợ đăng nhập bằng `email` và thực thi giới hạn 2 thiết bị `user_devices`.
  - Định tuyến `commercial-db.server.ts` & `auth-db.server.ts` sang `/public/*` khi chạy ở Desktop Zero-Secret Cloud Gateway Mode.
- **Tiêu chí Verify:** `tsc + lint + npm test` + thêm integration test giả lập Cloud Gateway Mode (không có `WORKER_SECRET`) gọi Cô My, TTS, đổi mật khẩu, xem thiết bị thành công với tài khoản `learner`.

### Đợt Fix 9/30 — Sửa Mất Dữ Liệu Store (`partialize`/`importBackup`) & Chống Xóa Trắng Cloud Sync
- **Trạng thái:** `DONE` *(Verify: `tsc` root & worker 0 lỗi, `eslint` 0 lỗi, `309/309` tests PASS)*
- **Mã lỗi đóng:** `T1-01`, `T6-06`, `T8-06`, `T8-10`
- **File dự kiến sửa:** `src/store/useWordNestStore.ts`, `src/lib/sync-merge.ts`, `src/lib/offline-sync-queue.ts`, `src/lib/cloud-sync.ts`, `cloudflare/d1-worker/src/index.ts`
- **Nội dung chính:**
  - Bổ sung đủ 6 field bị thiếu (`dailyMinutes`, `studyGoalTrack`, `placementProfile`, `roadmapProgress`, `seenTours`, `starterChecklistDismissed`) vào `partialize()` và đủ 5 field (gồm `swGradingHistory`) vào `importBackup()` + `mergeWordNestBackups()`.
  - Sanitize chặt `dictationProgress` & `streak.history` trong `importBackup` (chống crash `ProgressView`).
  - Sửa `syncAuthProgressConflictFree` **abort ngay** khi `GET /api/auth/progress` trả 5xx/429 (không bao giờ đẩy local rỗng ghi đè xóa trắng Cloud); bổ sung optimistic concurrency (`expectedUpdatedAt` / `409 Conflict`) + tombstone xóa cho `savedExamIds`/`examMistakes` + `settingsUpdatedAt`; bỏ lưu token Supabase plaintext vào `localStorage`.
- **Tiêu chí Verify:** `tsc + lint + npm test` + viết round-trip test persist/rehydrate, export/import, và test 500 GET không ghi đè Cloud.

### Đợt Fix 10/30 — Chống Prompt Injection Toàn Diện & Khóa Lỗ Hổng Shared Cache
- **Trạng thái:** `DONE` *(Verify: `tsc` 0 lỗi, `eslint` 0 lỗi, `316/316` tests PASS)*
- **Mã lỗi đóng:** `T5-08`, `T5-12`, `T5-13`, `T5-15`
- **File dự kiến sửa:** `src/app/api/tutor-companion/route.ts`, `src/app/api/exam-tutor/route.ts`, `src/app/api/lookup/route.ts`, `src/app/api/ai/verify-key/route.ts`, `src/lib/ai-models.ts`, `src/lib/tutor-stream-parser.ts`
- **Nội dung chính:**
  - Bổ sung `systemInstruction` cứng + bọc JSON `UNTRUSTED_LEARNER_SUBMISSION` cho `speaking_eval`, `shadowing_coach`, `lookup`; tra đề Writing/Speaking từ catalog server; đưa `pdfPageText`/`clientDbSnapshot`/`learnerProfile` vào khối untrusted; tuyệt đối không lưu `replyText` chat người dùng vào shared D1 cache và không cache global kết quả từ BYOK key.
  - Sửa xoay key pool khi gặp 429 + backoff 503; đưa `gemini-3.5-flash` lên đầu `GEMINI_DEEP_MODELS`; đổi `/api/ai/verify-key` sang header `x-goog-api-key`; báo lỗi rõ khi BYOK key bị 401/403; sửa edge case lặp text ở `SpeechFirstStreamParser`.
- **Tiêu chí Verify:** `tsc + lint + npm test` + test prompt-injection payloads & 429 key rotation.

---

## NHÓM 3 (ĐỢT 11–15): "GỠ RỐI NÙI" — TÁCH CÁC SIÊU GOD FILES & DỌN KIẾN TRÚC

### Đợt Fix 11/30 — Dọn Dead Code (~2.700 L), Chuẩn Hóa Config & Tách Dữ Liệu Tĩnh Khổng Lồ Khỏi Client
- **Trạng thái:** `DONE` *(Verify: `tsc` 0 lỗi, `eslint` 0 lỗi, `320/320` tests PASS, `build:commercial` & `verify:commercial` PASS, `.next/static/chunks/` giảm 4.0M → 3.7M)*
- **Mã lỗi đóng:** `T1-05`, `T1-07`, `T1-08`, `T1-09`, `T1-10`
- **File dự kiến sửa:** Xóa `ProtectedVaultCard.tsx`, `exam-resource-library.ts`, `api/admin/commercial-health`; tạo `src/lib/teacher-defaults.ts`, `src/lib/ai-exam-levels.ts`, `src/lib/app-config.ts`, `src/lib/format.ts`, `src/types/window.d.ts`; cập nhật `package.json`, `useWordNestStore.ts`, `ExamView.tsx`, `AdminAiPromptPanel.tsx`
- **Nội dung chính:**
  - Xóa dead code & tách `DEFAULT_TEACHER_SETTINGS` / `AI_EXAM_LEVELS` để cắt **~700 KB** dữ liệu tĩnh (`exam-catalog`, `exam-warmup-data`, `custom-question-bank`) khỏi client chunks bị kéo sớm.
  - Gom toàn bộ URL/repo/email/year hardcode về `src/lib/app-config.ts`; gom `formatVnd`/`formatBytes` về `src/lib/format.ts`; chuyển `electron-updater` ra khỏi web `dependencies`; thêm `src/types/window.d.ts` dọn 18 cast `as unknown as`.
- **Tiêu chí Verify:** `tsc + lint + npm test` + kiểm tra kích thước `.next/static/chunks/` giảm rõ rệt.

### Đợt Fix 12/30 — Tái Cấu Trúc `useWordNestStore.ts` (1.833 L) Theo Slice Pattern & Tách Secret Khỏi Blob
- **Trạng thái:** `DONE` *(Verify: `tsc` 0 lỗi, `eslint` 0 lỗi, `325/325` tests PASS — `useWordNestStore.ts` rút từ 2.221L xuống 313L với 6 slices + `secret-storage.ts`)*
- **Mã lỗi đóng:** `T1-03` (Store), `T1-04`, `T9-09` (phần `AppShell` selector)
- **File dự kiến sửa:** `src/store/useWordNestStore.ts` → tách thành `src/store/slices/{vocabSlice,examSlice,dictationSlice,roadmapSlice,settingsSlice,uiSlice}.ts` + tách secret `geminiApiKey`/tokens khỏi blob học tập; sửa selector `srsDueCount` ở `AppShell.tsx`
- **Tiêu chí Verify:** `tsc + lint + npm test` + kiểm chứng tương thích ngược 100% key `wordnest-v2-storage` cũ.

### Đợt Fix 13/30 — Tách Siêu God File `ExamStudio.tsx` (3.994 L) & `PdfExamViewer.tsx` (2.177 L)
- **Trạng thái:** `DONE` *(Verify: `tsc` 0 lỗi, `eslint` 0 lỗi, `335/335` tests PASS — `ExamStudio.tsx` 4.025 → 1.373L, `PdfExamViewer.tsx` 2.177 → 1.003L, cô lập `blinking`/`chatInput`, `React.memo` `InlineQuestionAnswerControls`, gỡ `pagesMeta` khỏi render deps)*
- **Mã lỗi đóng:** `T1-03` (`ExamStudio`, `PdfExamViewer`), `T9-04`, `T9-09` (phần `PdfExamViewer`)
- **File dự kiến sửa:** Tách `ExamStudio.tsx` thành các hooks (`useExamTimer`, `useExamDraft`, `useTutorVoice`, `useTutorChat`, `useExamAnnotations`) và sub-components (`ExamHeader`, `TutorDrawer`, `EducatorPortrait` cô lập state `blinking`, `QuickExplanationCard`); tách `PdfExamViewer` thành hooks/layers + sửa effect `pagesMeta` & bọc `React.memo` cho `InlineQuestionAnswerControls`.
- **Tiêu chí Verify:** `tsc + lint + npm test` + kiểm tra React re-render không phá `React.memo`.

### Đợt Fix 14/30 — Tách `AdminPortalShell.tsx` (3.504 L), `AdminCommercialCockpit.tsx` (1.103 L), `AppShell.tsx` (1.883 L) & `LoginGate.tsx` (1.407 L)
- **Trạng thái:** `DONE` *(Verify: `tsc` 0 lỗi, `eslint` 0 lỗi, `340/340` tests PASS — `AdminPortalShell` 3.500→1.078L, `AdminCommercialCockpit` 1.106→283L, `LoginGate` 1.408→451L, `AppShell` 1.871→619L + `<ErrorBoundary>` toàn diện)*
- **Mã lỗi đóng:** `T1-03` (Admin/AppShell/LoginGate), `T3-07`
- **File dự kiến sửa:** Chia `AdminPortalShell` & `AdminCommercialCockpit` thành các tab lazy-loaded (`next/dynamic`) theo domain (Overview, Revenue/Orders, Coupons/Club, Feedback, Waitlist, Users, AI Keys, System Health); tách `LoginGate` thành sub-forms (Login, RegisterOtp, ForgotOtp, TwoFactor); tách sync/shortcut/extension effects khỏi `AppShell.tsx` và bọc `<ErrorBoundary>` cho cả `AdminPortalShell`, `LoginGate` & cụm modals.
- **Tiêu chí Verify:** `tsc + lint + npm test`.

### Đợt Fix 15/30 — Tách `DictationPlayerStudio.tsx` (2.838 L), `api/exam-tutor/route.ts` (1.716 L), `auth-db.server.ts` (2.037 L) & Shared Auth Core
- **Trạng thái:** `DONE` *(Verify: `tsc` root & worker 0 lỗi, `eslint` 0 lỗi, `346/346` tests PASS — `auth-db.server` 2.405→749L, `exam-tutor` 2.064→702L, `DictationPlayerStudio` 2.810→1.003L + `shared-auth-core.ts` 100% Web-standard)*
- **Mã lỗi đóng:** `T1-03` (Dictation/ExamTutor/AuthDb), `T1-06`
- **File dự kiến sửa:** Trích xuất `src/lib/shared-auth-core.ts` (PBKDF2/HMAC/TOTP/mappers dùng chung giữa Next.js và Cloudflare D1 Worker — xóa Dual-Brain Debt); tách `api/exam-tutor` thành `tutor-prompt.server.ts`, `tutor-stream.server.ts`, `tutor-offline.server.ts`; tách `DictationPlayerStudio` thành hooks (YouTube player, Vietsub pipeline, input modes) & sub-views; tách `auth-db.server.ts` theo domain (storage, session, users, devices).
- **Tiêu chí Verify:** `tsc + lint + npm test`.

---

## NHÓM 4 (ĐỢT 16–20): GIA CỐ LÕI HỌC TẬP — PHÒNG THI, CÔ MY, DICTATION, FSRS & GAME

### Đợt Fix 16/30 — Gia Cố Exam Engine: Đồng Hồ Chuẩn `Date.now()`, LaTeX `\multicolumn`, Auto-Save Đầy Đủ & UX Phòng Thi
- **Trạng thái:** `DONE` *(Verify: `tsc` 0 lỗi, `eslint` 0 lỗi, `354/354` tests PASS — đóng P0 cuối cùng `T4-02` [26/26 P0 CLOSED], 0 `\multicolumn` thô trên 4 đề LC, auto-save annotations/highlights/struckOpts, hiển thị đủ 4 chặng MindMap)*
- **Mã lỗi đóng:** `T4-02`, `T4-06`, `T4-09` (phần `gap_fill` & `bulkAddWords`), `T4-10`, `T4-12`, `T4-13`, `T4-14`, `T4-15`
- **File dự kiến sửa:** `ExamStudio` (timer/draft hooks), `src/lib/exam-draft-storage.ts`, `src/lib/latex-exam.ts`, `src/components/exam/WordPaperEditor.tsx`, `src/components/exam/PdfExamViewer.tsx`, `src/components/exam/ExamWarmupModal.tsx`, `src/components/exam/ExamRoadmapMindMap.tsx`, `src/lib/ai-generated-exams.ts`
- **Nội dung chính:**
  - Sửa `ExamCountdownTimer` tính theo `deadlineAt = Date.now() + ...` + `visibilitychange`.
  - Hỗ trợ parse & render `\multicolumn` cho 4/5 bộ đề Listening; hỗ trợ `touchend`/`selectionchange` cho floating toolbar Mobile; thêm fallback `onError` ảnh Part 1; lưu `wordAnnotations`/`studentHighlights`/`userStruckOpts` vào draft + flush trên `pagehide`.
  - Sửa `gap_fill` dùng `isQuestionAnswerCorrect`; sửa truyền `folderId` vào `bulkAddWords`; không tải đáp án/lời giải khi `mode === 'mock'`; sửa nhãn `Câu 101/100`, bỏ auto-burn quota khi click review, sửa Chặng 4 bị mất trên MindMap, xóa chữ `"ETS"` thừa; thêm màu `blue` cho PDF & dọn dead modal LaTeX.
- **Tiêu chí Verify:** `tsc + lint + npm test` + kiểm chứng render sạch 4 đề LC không còn `\multicolumn`.

### Đợt Fix 17/30 — Ổn Định Listening Audio (iOS Safari, Error Retry), Streaming Range 206 & Mini-Listening Đi Chợ Đề
- **Trạng thái:** `DONE` *(Verify: `tsc` 0 lỗi, `eslint` 0 lỗi, `359/359` tests PASS — `exam-pack-asset` async `ReadableStream` + Range 206/416/HEAD/2MB cap, iOS Safari audio seek/retry + audio-coordinator, 19 câu `mini_listening` có `audioScript` & đúng 3 đáp án A–C)*
- **Mã lỗi đóng:** `T4-05`, `T4-08`, `T4-11`
- **File dự kiến sửa:** `src/components/exam/InlineAnswerDock.tsx`, `src/app/api/exam-pack-asset/route.ts`, `src/lib/bank-expansion/*`, `src/lib/custom-question-bank.ts`
- **Nội dung chính:**
  - Thêm `onError` + nút "Thử lại" cho `ListeningAudioBar`; sửa seek trước `loadedmetadata` & unlock `<audio>` đồng bộ trên iOS Safari; release audio channel khi unmount & đi qua `claimAudioChannel` khi gọi `speakEnglish`.
  - Viết lại `/api/exam-pack-asset` dùng `fs.createReadStream` (async Web `ReadableStream`), trả chuẩn `416`, hỗ trợ suffix-range & `HEAD`, cap chunk 2 MB.
  - Bổ sung `audioScript` & nút nghe chuẩn cho dạng `mini_listening` trong Đi chợ Tự lắp đề.
- **Tiêu chí Verify:** `tsc + lint + npm test` + test HTTP Range `206` / `416` / `HEAD` trên `/api/exam-pack-asset`.

### Đợt Fix 18/30 — Ổn Định NDJSON Stream Cô My, Speaking/Writing 1-1 (Auto-Save, Mic Leak, Multipart Guard & Voice Thật)
- **Trạng thái:** `DONE` *(Verify: `tsc` 0 lỗi, `eslint` 0 lỗi, `371/371` tests PASS — NDJSON `interrupted` + UTF-8 flush + question-switch abort, S/W auto-save theo `promptId`, mic cleanup + cap thời lượng + chunked multipart `413` OOM guard, giọng Cô My `/api/tutor-tts` thật & `TeacherControlPanel` `AbortController` + revoke Blob URL)*
- **Mã lỗi đóng:** `T5-07`, `T5-09`, `T5-10`, `T5-11`, `T5-14`, `T9-07` (phần `TeacherControlPanel`)
- **File dự kiến sửa:** `src/app/api/exam-tutor/route.ts`, `src/app/api/tutor-companion/route.ts`, `src/app/api/tutor-stt/route.ts`, `src/components/exam/ExamStudio.tsx`, `src/components/exam/SpeakingWritingStudio.tsx`, `src/components/exam/TeacherControlPanel.tsx`
- **Nội dung chính:**
  - Sửa đứt stream gửi `{ type: 'error', interrupted: true }` thay vì nối bậy Offline Coach; flush `decoder.decode()`; hiển thị banner rõ khi fallback offline; abort stream & tắt giọng khi đổi câu.
  - Auto-save bản nháp Writing/Speaking theo `promptId` vào `localStorage`; sửa rò đèn mic khi lỗi/double-click/đổi đề; thêm giới hạn thời lượng ghi âm client và byte-limit stream parser chống OOM multipart chunked ở server.
  - Nối nút nghe Cô My nhận xét trong `SpeakingWritingStudio` sang `/api/tutor-tts` thật (bỏ fallback robot); thêm `AbortController` cho `TeacherControlPanel` audition voice.
- **Tiêu chí Verify:** `tsc + lint + npm test`.

### Đợt Fix 19/30 — Ổn Định Studio Nghe Chép YouTube, Vietsub IndexedDB, Shadowing iOS & Bộ Gõ IME
- **Trạng thái:** `DONE` *(Verify: `tsc` 0 lỗi, `eslint` 0 lỗi, `385/385` tests PASS — `YT.Player` `onError` overlay + mở YouTube/TTS, `vietsub-cache` `idbUnavailable` + tự dọn 50% `QuotaExceededError`, abort Vietsub race, `ShadowingPanel` fallback `AbortSignal.any` + dừng mic trong `onstop`, IME `cursorOffsetDelta` & VNI số an toàn, dọn `onEnded` timer + Shared Key Pool)*
- **Mã lỗi đóng:** `T6-03`, `T6-07`, `T6-08`, `T6-11`, `T6-12` (phần Dictation)
- **File dự kiến sửa:** `src/components/dictation/DictationPlayerStudio.tsx`, `src/lib/vietsub-cache.ts`, `src/components/ShadowingPanel.tsx`, `src/lib/vietnamese-ime-guard.ts`, `src/components/AddWordView.tsx`
- **Nội dung chính:**
  - Thêm `onError` cho `YT.Player` (xử lý video tắt nhúng/riêng tư kèm nút mở YouTube).
  - Khắc phục vòng lặp mở IndexedDB ở tab ẩn danh (`idbUnavailable`), tự dọn 50% cache khi `QuotaExceededError`, abort toàn bộ `activeViAbortsRef` khi đổi transcript.
  - Sửa `ShadowingPanel` thêm fallback cho `AbortSignal.any()` (iOS < 17.4) và dừng mic trong `recorder.onstop`; khôi phục vị trí con trỏ `cursorOffsetDelta` & hỗ trợ gõ số/VNI; sửa `onEnded` timeout leak & nút "AI nghe lại" gọi thẳng Shared Key Pool.
- **Tiêu chí Verify:** `tsc + lint + npm test`.

### Đợt Fix 20/30 — Gia Cố FSRS v5, Mindmap (500–2000 Từ), Không Chiến 2.0 & Mini-Games Mobile
- **Trạng thái:** `DONE` *(Verify: `tsc` 0 lỗi, `eslint` 0 lỗi, `398/398` tests PASS — FSRS `NaN`/invalid-date/SM-2/UTC+7, Mindmap auto-collapse >80 node + pan ref 60fps + PNG cap + 2-finger guard, `arcade-sfx` `{ once: true }` cleanup, AirCombat & Mini-Games Mobile/touch/`visibilitychange` pause, Flashcard/Quiz/Spelling lifecycle)*
- **Mã lỗi đóng:** `T6-04`, `T6-05`, `T6-09`, `T6-10`, `T6-12` (phần Flashcard/Game), `T6-13`, `T9-07` (phần `arcade-sfx`)
- **File dự kiến sửa:** `src/lib/srs.ts`, `src/lib/arcade-sfx.ts`, `src/components/mindmap/XMindCanvas.tsx`, `src/components/wordlist/VocabMindMap.tsx`, `src/components/AirCombatView.tsx`, `src/components/game/*.tsx`, `src/components/FlashcardView.tsx`, `src/components/QuizView.tsx`, `src/components/SpellingView.tsx`
- **Nội dung chính:**
  - Chặn `NaN`/`Infinity`/invalid-date trong `srs.ts`, sửa di trú SM-2 giữ lịch sử, chuẩn hóa múi giờ UTC+7.
  - Tối ưu Mindmap (auto-collapse >80 node, memo/ref pan 60fps, cap canvas PNG export < 12.000px, chặn nhảy 2 ngón).
  - Gỡ listener vĩnh viễn ở `arcade-sfx.ts`; sửa Mobile/Touch cho `AirCombatView` (scroll overlay, tap-to-lock, `g.wave` EMP), `MatchRushGame`, `VocabBossBattleGame`, `WordBombGame`; tạm dừng rAF/timer khi chuyển tab; sửa `markWordSeen` ở `FlashcardView` & session init sau nạp Starter Pack & `SpellingView` highlight.
- **Tiêu chí Verify:** `tsc + lint + npm test` (bổ sung test edge cases `NaN`/invalid-date cho `srs.ts`).

---

## NHÓM 5 (ĐỢT 21–25): ỔN ĐỊNH ĐA NỀN TẢNG & CHUẨN HÓA UI/UX MOBILE-FIRST

### Đợt Fix 21/30 — Tái Cấu Trúc & Tối Ưu Cloudflare D1 Worker + R2 Media Layer
- **Trạng thái:** `DONE` *(Verify: `tsc` root & worker 0 lỗi, `eslint` 0 lỗi, `405/405` tests PASS — `d1-worker/src/index.ts` 3.613→86L [9 modules], `/api/commercial/orders/stats` không giới hạn 300 đơn, `/api/users/lookup` & `/api/admin/export-snapshot` diệt O(N) & N+1, persist TOTP replay/rate-limit trên D1, server-side UUID `/public/ai/usage`, R2 CORS + `https:` strict `new URL()`)*
- **Mã lỗi đóng:** `T1-03` (`d1-worker`), `T8-09`, `T8-11`, `T8-16` (phần Worker), `T9-05`
- **File dự kiến sửa:** Tách `cloudflare/d1-worker/src/index.ts` (2.369 L) thành modules (`auth.ts`, `commercial.ts`, `admin.ts`, `ai.ts`, `schema.ts`); `cloudflare/d1-worker/schema.sql`, `src/lib/auth-db.server.ts`, `src/lib/admin-commercial.server.ts`, `scripts/upload-media-to-r2.mjs`, `src/lib/media-url.ts`
- **Nội dung chính:**
  - Thêm SQL aggregate `/api/commercial/orders/stats` (fix lệch doanh thu >300 đơn), thêm `/api/users/by-*` (diệt full-table scan O(N)) & batch export (diệt N+1 504 timeout); đồng bộ bảng thiếu vào `schema.sql`; fix `refreshedSessionToken` trên Direct D1; đồng bộ return value Local vs D1; sinh `id` phía Worker ở `/public/ai/usage`.
  - Cập nhật `upload-media-to-r2.mjs` (CORS config cho `wordnest.vn`, đổi `Cache-Control` an toàn hoặc versioned URL, retry 3 lần); parse `media-url.ts` chặt bằng `new URL()` + ép `https:`.
- **Tiêu chí Verify:** `tsc + lint + npm test` + kiểm tra TypeScript/build bên trong `cloudflare/d1-worker/`.

### Đợt Fix 22/30 — Bảo Mật, Tách Gọn Electron Desktop & Khắc Phục Chrome Extension
- **Trạng thái:** `DONE` *(Verify: `node --check` & `py_compile` 0 lỗi, `tsc` 0 lỗi, `eslint` 0 lỗi, `414/414` tests PASS — `electron/main.js` 2.078→305L [6 modules], ephemeral port + HMAC challenge `/health` + fail-closed Python sidecar, clean child shutdown `SIGINT`/`SIGTERM`, `runtimeSealedKey`, `self-updater` fail-closed + `cp -fP`, IPC byte limits, Extension `wordnest.vn` + `activeTab` + `X-WordNest-Capture-Token`)*
- **Mã lỗi đóng:** `T1-03` (`electron/main.js`), `T8-07`, `T8-08`, `T8-12`, `T8-13`, `T8-14`, `T8-15`, `T8-16` (phần IPC)
- **File dự kiến sửa:** Tách `electron/main.js` (2.077 L) thành modules (`ipc-storage.js`, `ipc-exams.js`, `capture-server.js`, `window.js`, `updater-bridge.js`); `electron/ai-tutor-bridge.js`, `scripts/antigravity-tutor-bridge.py`, `electron/self-updater.js`, `electron/backup-vault.js`, `extension/manifest.json`, `extension/background.js`, `extension/content-bridge.js`
- **Nội dung chính:**
  - Chống port squatting `41938` bằng cổng động ngẫu nhiên + fail-closed `BRIDGE_TOKEN` ở Python sidecar; đảm bảo diệt sạch child process Next.js/Python trước `app.exit(0)` + bắt `SIGINT`/`SIGTERM`; gộp 2 zoom listener trùng; sửa `runtimeSealedKey` ở `backup-vault.js`; fail-closed `expectedSpec` + `cp -fP` ở `self-updater.js`; giới hạn kích thước IPC JSON.
  - Thêm `https://wordnest.vn/*` & `https://app.wordnest.vn/*` vào `extension/manifest.json`, siết quyền & chặn rò rỉ dữ liệu trên mọi trang `localhost:*` và yêu cầu pairing token cho Desktop `:51789/capture`.
- **Tiêu chí Verify:** `tsc + lint + npm test` + kiểm tra cú pháp toàn bộ file JS trong `electron/` & `extension/`.

### Đợt Fix 23/30 — Sửa Triệt Để UI Responsive Mobile (390px), Modal Portal, Tap Targets & Contrast WCAG
- **Trạng thái:** `DONE` *(Verify: `tsc` 0 lỗi, `eslint` 0 lỗi, `419/419` tests PASS — `createPortal` cho Billing/Account modals, `--wood: #7A4F2B` đạt WCAG AA 6.20:1 trên `--bg` & 5.95:1 trên `--wood-soft`, ẩn `MobileBottomNav` + fix `flexBasis` Mobile trong `ExamStudio`, tap targets >= 40–44px, sửa 4 lỗi cắt chữ `T2-06`)*
- **Mã lỗi đóng:** `T2-02`, `T2-03`, `T2-04`, `T2-05`, `T2-06`
- **File dự kiến sửa:** `src/components/BillingCheckoutModal.tsx`, `src/components/exam/ExamStudio.tsx`, `src/components/exam/InlineAnswerDock.tsx`, `src/components/AppShell.tsx`, `src/components/marketing/MarketingChrome.tsx`, `src/components/marketing/PricingInteractive.tsx`, `src/components/LoginGate.tsx`, `src/app/globals.css`
- **Nội dung chính:**
  - Render `BillingCheckoutModal` qua `createPortal(..., document.body)` xóa dứt điểm dải hở trắng 40px dưới đáy `/bang-gia`.
  - Nâng toàn bộ nút tương tác quan trọng trên Mobile (Back, Nộp bài, đáp án, Header icons, CTA bảng giá, nav links) lên chuẩn tap target `>= 40–44px`.
  - Giải phóng không gian đọc đề trên Mobile `ExamStudio` (ẩn Bottom Nav / gom toolbar phụ khi đang làm bài, đưa `1.0x` cùng hàng `Script`).
  - Đậm hóa token `--wood` trên `--wood-soft`/`--bg` đạt WCAG AA `>= 4.5:1`; sửa 4 chỗ cắt chữ `truncate` xấu.
- **Tiêu chí Verify:** `tsc + lint + npm test` + chạy Playwright chụp lại Desktop & Mobile xác nhận 0 hở modal, contrast >= 4.5:1, tap targets đạt chuẩn.

### Đợt Fix 24/30 — Nâng Cấp Điều Hướng SPA (Deep-Link / Back / F5), Confirm Dialogs & Modal UX
- **Trạng thái:** `DONE` *(Verify: `tsc` 0 lỗi, `eslint` 0 lỗi, `428/428` tests PASS — `spa-url-state.ts` đồng bộ `shelf`/`paper`/`mode`/`section=decks` & chặn `/?tab=admin`, `ConfirmDialog.tsx` cho Nộp bài/Thoát mock+`beforeunload`/Admin duyệt-hạ gói/Xóa thư mục, `AccountProfileModal` bỏ fallback `PRO` + LIFO Escape stack, `BillingCheckoutModal` reset state khi mở lại, `LoadingSkeleton.tsx`)*
- **Mã lỗi đóng:** `T3-03`, `T3-04`, `T3-05`, `T3-06`, `T3-08`, `T3-10`
- **File dự kiến sửa:** `src/components/AppShell.tsx`, `src/components/ExamView.tsx`, `src/components/VocabHubView.tsx`, `src/components/exam/ExamStudio.tsx`, `src/components/AccountProfileModal.tsx`, `src/components/BillingCheckoutModal.tsx`, `src/components/admin/AdminCommercialCockpit.tsx`, `src/components/WordlistView.tsx`
- **Nội dung chính:**
  - Đồng bộ `shelf`, `paper`, `section=decks` lên URL query + `popstate` để F5/Back không mất ngữ cảnh; chặn `/?tab=admin` ở Learner mode.
  - Thêm hộp thoại xác nhận cho Nộp bài (khi còn câu trống), rời phòng thi thử (`mock` + `beforeunload`), Admin Duyệt đơn / Hạ gói tay, và Xóa thư mục từ.
  - Sửa `AccountProfileModal` không fallback giả sang gói `PRO` khi đang tải/offline (dùng Skeleton + `user.planTier`); sửa xung đột phím `Escape` khi lồng modal; sync/reset state `BillingCheckoutModal` khi mở lại; thay spinner trống bằng Skeleton UI.
- **Tiêu chí Verify:** `tsc + lint + npm test` + test luồng F5/Back/Escape bằng Playwright.

### Đợt Fix 25/30 — Thống Nhất Single Source of Truth Bảng Giá, Pháp Lý & Thương Hiệu TOEIC-First
- **Trạng thái:** `DONE` *(Verify: `tsc` 0 lỗi, `eslint` 0 lỗi, `434/434` tests PASS, `npm run build:commercial` PASS 100% — `billing-catalog.ts` SSOT cho `/bang-gia`, `/dieu-khoan`, `opengraph-image.tsx` & `BillingCheckoutModal`; ẩn quảng cáo IELTS khi `SHOW_IELTS_TRACK = false`; đầy đủ thông tin chủ thể vận hành NĐ 52/13 + `© 2026` + sửa `/huong-dan`; sạch 100% nhãn `"Đề AI"` vi phạm brand)*
- **Mã lỗi đóng:** `T3-02`, `T3-09`, `T10-04`, `T10-05`
- **File dự kiến sửa:** `src/components/marketing/PricingInteractive.tsx`, `src/components/marketing/MarketingChrome.tsx`, `src/app/dieu-khoan/page.tsx`, `src/app/chinh-sach-bao-mat/page.tsx`, `src/app/chinh-sach-hoan-tien/page.tsx`, `src/app/huong-dan/page.tsx`, `src/app/opengraph-image.tsx`, `src/components/admin/AdminAiPromptPanel.tsx`, `src/components/DictationView.tsx`, `src/components/HomeView.tsx`
- **Nội dung chính:**
  - Đọc trực tiếp từ `PLAN_ENTITLEMENTS` & `BILLING_SKUS` làm nguồn chân lý duy nhất cho `/bang-gia`, `/dieu-khoan`, `opengraph-image.tsx` (diệt sạch 6 mâu thuẫn số lượt/thiết bị/giá/IELTS).
  - Bổ sung khối thông tin chủ thể vận hành, địa chỉ, hotline/kênh hỗ trợ trên Footer & 3 trang pháp lý; đồng bộ năm bản quyền; sửa `/huong-dan:296` chỉ đúng mục "Hồ sơ & Cài đặt"; xóa sạch nhãn `"Đề AI"` / `"Học kèm AI"` / IELTS còn sót.
- **Tiêu chí Verify:** `tsc + lint + npm test` + thêm test tự động đối chiếu số liệu `/bang-gia` với `PLAN_ENTITLEMENTS`.

---

## NHÓM 6 (ĐỢT 26–30): HIỆU NĂNG, SEO, OBSERVABILITY, TEST TOÀN DIỆN & GO-LIVE

### Đợt Fix 26/30 — Giảm Mạnh Initial Bundle (`/`), Lazy Loading Toàn Diện & Chống Chặn Event Loop
- **Trạng thái:** `DONE` *(Verify: `tsc` 0 lỗi, `eslint` 0 lỗi, `442/442` tests PASS, `build:commercial` PASS 100% — Modern Initial JS `/` giảm `996.6 → 684.2 KiB` raw / `303.0 → 205.6 KiB` gzip (`-32.1%`), 0 B `framer-motion` ở First Load `/`, 0 idle prefetch storm, `PdfExamViewer` & 6 game Arcade `next/dynamic`, 0 `fs.*Sync` trên 4 local DB nhờ `async-json-store.server.ts` + `mtime` cache)*
- **Mã lỗi đóng:** `T9-01`, `T9-02`, `T9-06`
- **File dự kiến sửa:** `src/components/AppShell.tsx`, `src/components/SplashIntro.tsx`, `src/components/ExamView.tsx`, `src/components/VocabArcadeView.tsx`, `src/lib/auth-db.server.ts`, `src/lib/commercial-db.server.ts`, `src/lib/telemetry.server.ts`, `src/lib/exam-knowledge.server.ts`
- **Nội dung chính:**
  - Gỡ `framer-motion` khỏi First Load `/` (thay `SplashIntro` bằng CSS keyframes / `LazyMotion`); `dynamic()` cho `PdfExamViewer`, 6 mini-game Arcade, `AdminCommercialCockpit`; bỏ idle-prefetch tự tải >534 KB JS không cần thiết tại `/`.
  - Chuyển toàn bộ thao tác I/O local DB (`auth-db`, `commercial-db`, `telemetry`, `exam-knowledge`) sang `fs/promises` + cache theo `mtime` (không block Event Loop).
- **Tiêu chí Verify:** `npm run build:commercial` — đo lại Initial JS bundle `/` giảm từ `1.132 KB` xuống mục tiêu `< 700 KB` raw (`< 220 KB` gzip).

### Đợt Fix 27/30 — Sửa Service Worker v3, Tối Ưu Media/WebP & HTTP Caching
- **Trạng thái:** `DONE` *(Verify: `tsc` 0 lỗi, `eslint` 0 lỗi, `451/451` tests PASS, `verify:commercial` PASS — SW `wordnest-v3-offline-v1` gỡ precache 1.3 MB `pdf.worker.min.mjs`, cache theo pathname, Cache-First cho `/_next/static/`; `ETag`/`304` + `Cache-Control` cho `/api/exam-catalog` & `/api/auth/providers`; nén 35 ảnh độc quyền `-21.2%` + bật `image/avif,image/webp` Web)*
- **Mã lỗi đóng:** `T9-03`, `T9-08`, `T9-10`
- **File dự kiến sửa:** `public/sw.js`, `src/app/api/exam-catalog/route.ts`, `src/app/api/auth/providers/route.ts`, tối ưu ảnh `public/exam-images/` & `public/exam-covers/` (hoặc pipeline R2 + WebP)
- **Nội dung chính:**
  - Bump `CACHE_NAME = 'wordnest-v3-offline-v1'`, gỡ `pdf.worker.min.mjs` (1.3 MB) khỏi precache bắt buộc, sửa lỗi ghi đè trang con lên cache `'/'`, dùng Cache-First cho `/_next/static/`.
  - Thêm `Cache-Control` + `ETag` cho `/api/exam-catalog` và `/api/auth/providers`.
  - Tối ưu kích thước ảnh độc quyền & chuẩn hóa tải media qua R2.
- **Tiêu chí Verify:** `tsc + lint + npm test` + kiểm tra SW install/fetch behavior.

### Đợt Fix 28/30 — Hoàn Thiện `not-found.tsx`, `global-error.tsx`, SEO JSON-LD, Canonical & OG Font Cục Bộ
- **Trạng thái:** `DONE` *(Verify: `tsc` 0 lỗi, `eslint` 0 lỗi, `457/457` tests PASS, `build:commercial` PASS 100% — `not-found.tsx` & `global-error.tsx` tiếng Việt thương hiệu WordNest; `alternates.canonical` đủ 7 layout/trang công khai; `seo-jsonld.ts` (`Organization`, `SoftwareApplication`, `Product`/`Offer` SSOT, `FAQPage`); `opengraph-image.tsx` dùng font `NotoSans` cục bộ 0 network fetch, tạo PNG `1200×630` offline)*
- **Mã lỗi đóng:** `T2-01`, `T10-11`, `T10-12`, `T10-13`
- **File dự kiến sửa:** Tạo `src/app/not-found.tsx`, `src/app/global-error.tsx`; cập nhật `src/app/layout.tsx`, `src/app/gioi-thieu/page.tsx`, `src/app/bang-gia/page.tsx`, `src/app/huong-dan/page.tsx`, 3 trang pháp lý, `src/app/opengraph-image.tsx` + bundle font subset tiếng Việt cục bộ
- **Nội dung chính:**
  - Tạo trang 404 thương hiệu WordNest tiếng Việt & `global-error.tsx` bắt lỗi tầng `RootLayout`.
  - Thêm `alternates.canonical` cho mọi trang công khai (chống duplicate content `wordnest.vn` vs `app.wordnest.vn`) và JSON-LD (`Organization`, `SoftwareApplication`, `FAQPage`, `Offer`).
  - Đọc font tiếng Việt từ file cục bộ trong `opengraph-image.tsx` (0 phụ thuộc mạng ngoài, không bao giờ rớt dấu).
- **Tiêu chí Verify:** `tsc + lint + npm test` + Playwright xác minh `/khong-ton-tai-404` & `/opengraph-image` HTTP 200.

### Đợt Fix 29/30 — Chuẩn Hóa Observability (Sentry Envelope + Server Error Tracking + Funnel) & Phủ Test Thực Chất
- **Trạng thái:** `DONE` *(Verify: `tsc` 0 lỗi, `eslint` 0 lỗi, `477/477` tests PASS [77 suites] — `observability-core.ts` & `observability.server.ts` chuẩn Sentry Envelope API + PII/Secret sanitizer, gắn đủ Error Boundaries & 7 API trọng yếu + PostHog funnel; thêm 20 test thực chất phủ API Route Handlers, toàn bộ nhánh `cloudflare_d1` qua `node:sqlite`, và `Promise.all` concurrency stress trên cả `local_file` & `cloudflare_d1`)*
- **Mã lỗi đóng:** `T10-06`, `T10-07`, `T10-08`, `T10-09`, `T10-10`
- **File dự kiến sửa:** `src/lib/observability.client.ts`, `src/lib/observability.server.ts` (mới), `src/components/ObservabilityProvider.tsx`, `src/app/error.tsx`, `src/app/global-error.tsx`, `src/components/ErrorBoundary.tsx`, `next.config.ts`, và bổ sung bộ test trong `tests/`
- **Nội dung chính:**
  - Nâng cấp Sentry client lên đúng chuẩn `/api/{id}/envelope/` kèm `event_id`, `timestamp`, `exception/stacktrace`, gắn vào `error.tsx`/`global-error.tsx`/`ErrorBoundary.tsx`; mở rộng PII/secret sanitizer (email, JWT, key, `context` tags); thêm `captureServerError` cho API billing/auth/tutor/D1; gắn PostHog funnel events chính.
  - Viết integration test HTTP thật cho các API Route Handlers trọng yếu (PayOS webhook, billing, auth OTP/Google, admin, quota), test toàn bộ 20 nhánh `cloudflare_d1` qua mock Worker + in-memory SQLite, và test concurrency (`Promise.all`) cho 4 luồng tài chính/OTP/quota.
- **Tiêu chí Verify:** `tsc + lint + npm test` (mục tiêu >300 tests pass 100%, phủ cả `local_file` và `cloudflare_d1`!).

### Đợt Fix 30/30 — Tổng Duyệt Pre-Launch Toàn Diện (Web + Electron + D1 + Playwright Desktop/Mobile) & Chốt `v3.1.0`
- **Trạng thái:** `DONE` *(Verify: Root `tsc` 0 lỗi, Worker `tsc` 0 lỗi, Electron/Extension/SW/Bridge syntax 0 lỗi, `eslint` 0 lỗi/0 cảnh báo, `477/477` unit/integration/D1/concurrency tests PASS [77 suites], `build:commercial` & `build:electron` + `verify:commercial` 100% PASS [107 chunks, 0 leaks, 255 third-party assets scrubbed], Playwright E2E `9/9` PASS Desktop 1440px & Mobile 390px [0 page/console errors, 0 overflow, Portal 0px bottom gap, Branded 404, Offline OG PNG, ETag/304, Submit ConfirmDialog] — `0` P0 mở, `0` P1 mở, chốt `WordNest v3.1.0`)*
- **Mã lỗi đóng:** Tổng kiểm tra toàn bộ `T1-01` → `T10-14` (`0` P0 mở, `0` P1 mở)
- **Nội dung chính:**
  - Chạy trọn bộ: `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run verify:commercial`, `npm run build:commercial`, `npm run test:e2e`, kiểm tra bản Electron build sạch bản quyền, và kiểm thử live Playwright chụp lại Desktop + Mobile đối chiếu.
  - Cập nhật `docs/audit/AUDIT_REPORT.md`, `docs/audit/FIX_TRACKER.md`, `CHANGELOG.md` và `SESSION_HANDOFF.md` chốt báo cáo sẵn sàng Go-Live `WordNest v3.1.0`.
- **Tiêu chí Verify:** 100% kiểm chứng xanh, 0 P0/P1 tồn đọng.
