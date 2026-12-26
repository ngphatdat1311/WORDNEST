# BÁO CÁO KIỂM TOÁN TOÀN DIỆN 10 ĐỢT — WORDNEST v3.0.0

> **Ngày kiểm toán:** 26/12/2026  
> **Phiên bản cơ sở:** `WordNest v3.0.0` (commit `cb3a96c` sau 30 đợt phát triển)  
> **Nhánh kiểm toán:** `audit/wordnest-v3-40-rounds`  
> **Nguyên tắc:** 100% Chỉ-Đọc (không chỉnh sửa mã nguồn sản phẩm trong suốt 10 đợt test), mọi lỗi đều có bằng chứng thật (`file:line`, output lệnh, hoặc kết quả Playwright).

---

## BƯỚC 0: BASELINE HIỆN TRẠNG (v3.0.0)

- **TypeScript (`npx tsc --noEmit`):** PASS (`0` lỗi)
- **ESLint (`npm run lint`):** PASS (`0` lỗi, `0` cảnh báo)
- **Unit Tests (`npm test`):** PASS (`259 / 259` tests, `44` suites, `124` top-level tests)
- **Quy mô codebase:** ~120.000+ dòng code trên 5 bề mặt: Next.js 16 Web/PWA (`54` API routes), Electron 43 Desktop, Cloudflare D1 Worker, Supabase Cloud Sync, và Chrome Extension.
- **Trạng thái tổng hợp:** **HOÀN TẤT 10 / 10 ĐỢT TEST ĐỘC LẬP** (`0` file code sản phẩm bị chỉnh sửa, `30` ảnh chụp Playwright Desktop + Mobile tại `docs/audit/screenshots/`).

### Bảng Thống Kê Tổng Lỗi Theo 10 Đợt Test

| Đợt Test | Phạm vi | P0 | P1 | P2 | P3 | Tổng |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: |
| **1** | Kiến trúc, God Files & Vibe-Code Debt | 2 | 4 | 3 | 1 | **10** |
| **2** | UI Visual & Responsive (Playwright Live Desktop + Mobile) | 0 | 3 | 2 | 1 | **6** |
| **3** | UX, Hành trình người học & Điều hướng SPA | 1 | 4 | 4 | 1 | **10** |
| **4** | Phòng luyện đề TOEIC/IELTS, LaTeX, Audio, R2 & Bản quyền | 4 | 7 | 3 | 1 | **15** |
| **5** | Gia sư AI Cô My, Speaking/Writing 1-1, Voice TTS/STT & Quota | 4 | 7 | 3 | 1 | **15** |
| **6** | Dictation YouTube, FSRS v5, Mindmap & Không Chiến Từ Vựng | 2 | 7 | 3 | 1 | **13** |
| **7** | Bảo mật toàn diện — PayOS, Auth, Admin & 54 API Routes | 7 | 11 | 5 | 1 | **24** |
| **8** | Hạ tầng Đa nền tảng — Cloudflare D1, R2, Sync, Electron, Extension | 3 | 5 | 6 | 2 | **16** |
| **9** | Hiệu năng, Bundle Size, Memory Leaks & Service Worker | 0 | 6 | 3 | 1 | **10** |
| **10** | SEO, Pháp lý, Observability, CI/CD & Độ phủ Test | 3 | 6 | 5 | 0 | **14** |
| **TỔNG** | **Toàn hệ thống WordNest v3.0.0** | **26** *(~15 nguyên nhân gốc sau gộp trùng)* | **60** | **37** | **10** | **133** |

> **Lưu ý kiểm duyệt chéo của Orchestrator:** Một số lỗ hổng P0 mang tính hệ thống được phát hiện đồng thời từ nhiều góc nhìn độc lập (VD: rò `drive-exam-catalog.ts` vào client chunk `T1-02`/`T4-03`; `build:electron` + CI chưa scrub bản quyền `T4-04`/`T8-03`/`T10-02`; Worker `/public/ai/gemini` bỏ qua quota `T5-01`/`T7-05`/`T8-01`; Desktop Cloud Gateway crash 403/500 `T5-02`/`T8-02`; bypass paywall tab Lộ trình `T3-01`/`T4-01`; 6+ API AI quên quota guard `T5-01`/`T6-02`/`T7-06`). Toàn bộ 133 mã lỗi đã được gom nhóm gọn gàng, không trùng việc, vào **30 Đợt Fix** tại `docs/audit/FIX_TRACKER.md`.

---

## ĐỢT TEST 10/10: SEO, PHÁP LÝ, OBSERVABILITY, CI/CD & ĐỘ PHỦ TEST (PRODUCTION READINESS)

- **Tổng phát hiện Đợt 10:** `3 P0` · `6 P1` · `5 P2` · `0 P3` (Tổng **14 lỗi: `T10-01` → `T10-14`**)

| Mã | Mức | Nhóm | Tóm tắt lỗi | Vị trí bằng chứng |
| :--- | :---: | :--- | :--- | :--- |
| **T10-01** | **P0** | Go-Live / Env | Lệch tên biến môi trường giữa `ENV_PRODUCTION_TEMPLATE.md` & code thật (`GOOGLE_OAUTH_CLIENT_ID` vs `GOOGLE_CLIENT_ID`, `RESEND_FROM_EMAIL` vs `WORDNEST_EMAIL_FROM`, thiếu `WORKER_SECRET`, `database_id`, `GEMINI_API_KEYS`, `TRUSTED_PROXY_HEADER`, `WORDNEST_ENABLE_2K_TEST_SKU`) → hỏng 100% Google OAuth & D1 deploy nếu làm theo Handbook | `docs/launch-playbook/ENV_PRODUCTION_TEMPLATE.md:21,32,36-37`; `src/app/api/auth/google/start/route.ts:17-18`; `src/lib/email-resend.server.ts:74,234`; `cloudflare/d1-worker/wrangler.toml:1,16` |
| **T10-02** | **P0** | CI/CD & Bản quyền | CI & Electron Release (`build.yml`) không bật `COMMERCIAL_BUILD=true` và không chạy `verify:commercial` → đóng gói nguyên kho đề bản quyền ETS/Hackers/YBM/Sinagong/Cambridge vào bộ cài Desktop; trên Vercel, `public/` gốc vẫn phục vụ công khai file `.tex`/ảnh ngoài; `after-pack.cjs:63` xung đột trực tiếp với `verify-commercial-clean.mjs` | `.github/workflows/ci.yml:39-49`; `.github/workflows/build.yml:110-124`; `scripts/prepare-electron.mjs:31`; `scripts/after-pack.cjs:63`; `package.json:26` |
| **T10-03** | **P0** | CI/CD & E2E | `scripts/e2e-verify.mjs` (đang gắn vào cả `ci.yml` & `build.yml`) lỗi thời so với v3.0.0 (assert cấm nút Đăng ký, tìm đề ETS 2024 & tab IELTS Speaking) → chắc chắn FAIL CI khi push/release | `scripts/e2e-verify.mjs:141-145,258-303`; `.github/workflows/ci.yml:49`; `.github/workflows/build.yml:118` |
| **T10-04** | **P1** | Pricing & Pháp lý | 6 điểm mâu thuẫn trực tiếp về giá/quyền lợi giữa `/bang-gia`, `/dieu-khoan`, `opengraph-image.tsx` và runtime `plan-entitlements.ts` (20 lượt Free vs 3 lượt/ngày; 1 máy vs 2 máy; 1 lượt IELTS SW vs 0; 2 bộ đề vs 1 bộ; 119k/năm trên OG vs 149k/năm) | `src/components/marketing/PricingInteractive.tsx:41-45,318-324`; `src/lib/plan-entitlements.ts:29-67`; `src/app/dieu-khoan/page.tsx:18,32`; `src/app/opengraph-image.tsx:141` |
| **T10-05** | **P1** | Pháp lý | Thiếu thông tin chủ thể vận hành/địa chỉ/hotline bắt buộc khi bán hàng trực tuyến (NĐ 52/2013 & NĐ 13/2023); Footer ghi `© 2027` lệch ngày hiệu lực `26/12/2026`; `/huong-dan:296` chỉ sai mục xóa khóa Gemini ("Kết quả học" thay vì "Hồ sơ & Cài đặt") | `src/components/marketing/MarketingChrome.tsx:225-242`; `src/app/chinh-sach-bao-mat/page.tsx:62,95`; `src/app/huong-dan/page.tsx:88,296` |
| **T10-06** | **P1** | Observability | Sentry client tự viết dùng endpoint legacy `/store/`, `sendBeacon` plain-text, mất sạch stack trace, không gắn vào `error.tsx`/`ErrorBoundary.tsx`; CSP `connect-src` không khớp `*.ingest.us.sentry.io` nhưng lại mở bare `https:` | `src/lib/observability.client.ts:16-87`; `src/app/error.tsx:13-15`; `src/components/ErrorBoundary.tsx:29-31`; `next.config.ts:14-16` |
| **T10-07** | **P1** | Observability | `sanitizeTelemetryMessage` để lọt PII/secret (email, JWT, key `sk-`/`gsk_`, PayOS key, `context` tags); 0% server-side error tracking trên 54 API routes; PostHog mới chỉ bắn `$pageview` | `src/lib/observability.client.ts:33-38,68-71`; `src/components/ObservabilityProvider.tsx:32-35` |
| **T10-08** | **P1** | Độ phủ Test | 0/54 Next.js API Route Handlers được test ở tầng HTTP boundary (PayOS webhook, checkout, auth OTP/Google, admin auth, quota header) | `tests/*.test.ts` vs `src/app/api/**/route.ts` |
| **T10-09** | **P1** | Độ phủ Test | 0% độ phủ test cho 20 nhánh Production `cloudflare_d1` trong `commercial-db.server.ts` (mọi test đều ép `local_file`) | `src/lib/commercial-db.server.ts:237-912`; `tests/phase21..26*.test.ts` |
| **T10-10** | **P1** | Độ phủ Test | Thiếu hoàn toàn test concurrency (`Promise.all`) cho 4 luồng tài chính/bảo mật (`fulfillPaidOrderOnce`, `redeemClubActivationCode`, `checkAndConsumeTutorQuota`, `commercialVerifyOtp`) | `tests/phase22..25*.test.ts` |
| **T10-11** | **P2** | SEO & UX | Thiếu `src/app/not-found.tsx` và `src/app/global-error.tsx` (`error.tsx` không bắt được lỗi xảy ra trong `RootLayout`) | `src/app/`; `src/app/error.tsx:6-12` |
| **T10-12** | **P2** | SEO | Thiếu JSON-LD Structured Data (`Organization`, `SoftwareApplication`, `FAQPage`, `Offer`) và thiếu `alternates.canonical` trên mọi trang công khai (nguy cơ duplicate content giữa `wordnest.vn` & `app.wordnest.vn`) | `src/app/layout.tsx:23-60`; `src/app/gioi-thieu/page.tsx:23-27`; `src/app/bang-gia/page.tsx:9-13` |
| **T10-13** | **P2** | SEO / OG | `opengraph-image.tsx` gọi mạng ngoài `fonts.googleapis.com` lúc runtime (timeout 2.5s → rơi về tiếng Việt mất dấu) và hardcode domain/giá `119k/năm` | `src/app/opengraph-image.tsx:10-29,96-98,140-143` |
| **T10-14** | **P2** | Vận hành & Test | Chưa có Cron Trigger đối soát PayOS 5 phút trong repo (`wrangler.toml`/`vercel.json`) dù `/chinh-sach-hoan-tien:25` cam kết; test Phase 28–30 nặng hình thức (tự assert chuỗi sai `GOOGLE_OAUTH_CLIENT_ID`) | `cloudflare/d1-worker/wrangler.toml:1-17`; `src/app/chinh-sach-hoan-tien/page.tsx:25`; `tests/phase30-launch-readiness.test.ts:27-40` |

---

## ĐỢT TEST 6/10: STUDIO NGHE CHÉP YOUTUBE, FSRS v5, MINDMAP & KHÔNG CHIẾN TỪ VỰNG 2.0

- **Tổng phát hiện Đợt 6:** `2 P0` · `7 P1` · `3 P2` · `1 P3` (Tổng **13 lỗi: `T6-01` → `T6-13`**)

| Mã | Mức | Nhóm | Tóm tắt lỗi | Vị trí bằng chứng |
| :--- | :---: | :--- | :--- | :--- |
| **T6-01** | **P0** | Paywall / Entitlements | Giới hạn gói Free (`5 bài Nghe YouTube` & `100 từ FSRS`) là **dead code**: `canAddCustomLesson` & `canAddFsrsWord` không được gọi ở bất kỳ component/store/API nào → user Free dùng không giới hạn | `src/lib/plan-entitlements.ts:48-49,198-226`; `src/components/DictationView.tsx:254-376`; `src/store/useWordNestStore.ts:354-510,1091-1119` |
| **T6-02** | **P0** | Quỹ AI / Chi phí | `/api/youtube/transcript?forceAi=1`, `/api/translate`, `/api/lookup`, `/api/tutor-companion` bỏ qua hoàn toàn `ai-quota-guard` (chỉ gắn ở `exam-tutor`); gói Free vẫn gửi được `x-gemini-key` dù `canUsePersonalGeminiKey = false` | `src/app/api/youtube/transcript/route.ts:451-504,844-877`; `src/app/api/translate/route.ts:373-504`; `src/app/api/lookup/route.ts:262-299`; `src/app/api/tutor-companion/route.ts:339`; `src/components/ProgressView.tsx:998-1056` |
| **T6-03** | **P1** | Dictation YouTube | `YT.Player` thiếu callback `onError` → video bị tắt nhúng (`101/150/153`) hoặc riêng tư chỉ hiện màn đen, không thông báo hướng dẫn | `src/components/dictation/DictationPlayerStudio.tsx:70-98,569-592` |
| **T6-04** | **P1** | Mindmap Perf | Mindmap mở toàn bộ nhánh không virtualization/memo, kéo pan re-render 60fps gây đơ với 500–2000 từ; Export PNG `scale=2` vượt giới hạn canvas (`>60.000px`) ra ảnh trắng nhưng vẫn toast thành công | `src/components/mindmap/XMindCanvas.tsx:187-195,249-277,452-629`; `src/components/wordlist/VocabMindMap.tsx:54-163` |
| **T6-05** | **P1** | Memory Leak | `arcade-sfx.ts` gắn `window.addEventListener('pointerdown'/'keydown')` vĩnh viễn không `{ once: true }` và không bao giờ gỡ | `src/lib/arcade-sfx.ts:205-222` |
| **T6-06** | **P1** | Stability / Crash | `importBackup` thiếu validate `dictationProgress` & `streak.history` → file backup lỗi cấu trúc làm crash trắng `ProgressView` (`TypeError` / `NaN%`) | `src/store/useWordNestStore.ts:1372-1385,1417-1419`; `src/components/ProgressView.tsx:88-95,130-131` |
| **T6-07** | **P1** | Dictation / IDB | Tab ẩn danh/chặn IndexedDB bị retry `indexedDB.open()` liên tục (timeout 1.5s), không dọn cache cũ khi `QuotaExceededError`; thay transcript không abort request dịch Vietsub cũ → race condition ghi đè | `src/lib/vietsub-cache.ts:38-112,137-177`; `src/components/dictation/DictationPlayerStudio.tsx:365-369,456-460,1408-1411` |
| **T6-08** | **P1** | Shadowing AI / iOS | `ShadowingPanel.tsx` gọi thẳng `AbortSignal.any()` không fallback (vỡ trên iOS/Safari <17.4) và tắt mic track trước `MediaRecorder.onstop` (mất âm cuối/blob rỗng trên WebKit) | `src/components/ShadowingPanel.tsx:146-158,441-458` |
| **T6-09** | **P1** | Mobile Game UI | Vỡ hiển thị & cảm ứng trên mobile 360px ở `AirCombatView` (overlay `justify-center` cắt đỉnh không cuộn được, thiếu chạm đổi mục tiêu, tràn ngang thanh Tap), `MatchRushGame` (chữ ~5.8px), `VocabBossBattleGame` & `WordBombGame` (méo tỷ lệ >2x) | `src/components/AirCombatView.tsx:825-844,1017-1018,1122-1146`; `src/components/game/MatchRushGame.tsx:802-806`; `VocabBossBattleGame.tsx:794-797`; `WordBombGame.tsx:613-616` |
| **T6-10** | **P2** | FSRS v5 & Timezone | Edge cases `computeRetrievability(NaN)` → `NaN`, `addDaysToDateKey(..., 1e9)` → `"NaN-NaN-NaN"`, `invalid-date` đóng băng streak; di trú SM-2 `reps=0` mất lịch sử; `localDateKey()` lệch UTC+7 với server khi sync khác múi giờ | `src/lib/srs.ts:3-22,81-86,110-122,189,446-448` |
| **T6-11** | **P2** | Vietnamese IME | `DictationPlayerStudio` & `AddWordView` bỏ qua `cursorOffsetDelta` làm nhảy con trỏ về cuối; `vietnamese-ime-guard` chỉ map Telex nên bộ gõ VNI biến số `1` thành `s` (`top1` → `tops`) | `src/components/dictation/DictationPlayerStudio.tsx:897-899,965-967`; `src/components/AddWordView.tsx:219-224`; `src/lib/vietnamese-ime-guard.ts:14-20,246-262` |
| **T6-12** | **P2** | Lifecycle / State | 6 bug vòng đời: `onEnded` setTimeout không clear (`DictationPlayerStudio:1744`), 3 nút AI nghe lại ép mở modal thừa, `triggerEmpBlast` quên cập nhật `g.wave`, `FlashcardView` đánh dấu `seen` khi lướt làm gắn sai nhãn "Hay quên", session trống sau nạp Starter Pack, game không pause rAF/timer khi chuyển tab | `DictationPlayerStudio.tsx:1515,1744`; `AirCombatView.tsx:381-417`; `FlashcardView.tsx:53-55,123-128`; `QuizView.tsx:74-76`; `SpellingView.tsx:62-64`; `src/components/game/*.tsx` |
| **T6-13** | **P3** | Polish / A11y | Mindmap `touch-none` nhảy vị trí khi chạm 2 ngón; `SpellingView` highlight đỏ oan nếu dư khoảng trắng đầu; nhiều `setTimeout` nhỏ không clear khi unmount | `src/components/mindmap/XMindCanvas.tsx:171-200`; `src/components/SpellingView.tsx:464-532`; `FlashcardView.tsx:179`; `AirCombatView.tsx:378,441` |

---

## ĐỢT TEST 1/10: KIẾN TRÚC, SIÊU GOD FILES & ĐỘ RỐI NÙI CODEBASE (VIBE-CODE DEBT)

- **Tổng quy mô:** **230 file mã nguồn** (`122.029` dòng; `27` file vượt 1.000 dòng; `.next/static/chunks/` nặng `4.0 MB`).
- **Tổng phát hiện Đợt 1:** `2 P0` · `4 P1` · `3 P2` · `1 P3` (Tổng **10 lỗi: `T1-01` → `T1-10`**)

| Mã | Mức | Nhóm | Tóm tắt lỗi | Vị trí bằng chứng |
| :--- | :---: | :--- | :--- | :--- |
| **T1-01** | **P0** | Store / Mất dữ liệu | `partialize()` bỏ sót 6 field (`dailyMinutes`, `studyGoalTrack`, `placementProfile`, `roadmapProgress`, `seenTours`, `starterChecklistDismissed`) → **F5 mất trắng Placement Test & Roadmap**; `importBackup()` & `sync-merge.ts` bỏ sót 5 field (gồm `swGradingHistory`) | `src/store/useWordNestStore.ts:1325-1566,1706-1820`; `src/lib/sync-merge.ts` |
| **T1-02** | **P0** | Bản quyền / Client Bundle | `ExamView.tsx:32` static import `DRIVE_LIBRARY_EXAMS` (240.9 KB sách ETS/Hackers/YBM/IELTS) thẳng vào Client Chunk `.next/static/chunks/1nw9lhe43ce_s.js` (**203 KB**) ngay cả khi `COMMERCIAL_BUILD=true`; `public/` còn 254 file sách ngoài (~12 MB) | `src/components/ExamView.tsx:32,305-312`; `src/lib/drive-exam-catalog.ts:1-6776`; `scripts/verify-commercial-clean.mjs` |
| **T1-03** | **P1** | 15 Siêu God Files | 15+ God Files từ 1.103–3.994 dòng trộn lẫn 5–9 trách nhiệm/file (`ExamStudio` 3.994L/52 useState, `AdminPortalShell` 3.504L/22 fetch, `DictationPlayerStudio` 2.838L, `d1-worker/index.ts` 2.369L, `PdfExamViewer` 2.177L, `electron/main.js` 2.077L, `auth-db.server.ts` 2.037L, `AppShell` 1.883L, `useWordNestStore` 1.833L, `exam-tutor/route.ts` 1.716L, `SpeakingWritingStudio` 1.671L, `LoginGate` 1.407L, `ExamView` 1.400L, `WordlistView` 1.316L, `AdminCommercialCockpit` 1.103L) | 15 file liệt kê trong báo cáo chi tiết Đợt 1 |
| **T1-04** | **P1** | Store Coupling & Secrets | 1 mega-store ôm 8 domain (28 slices, 37 file consumer, 243 calls), serialize cả state vào 1 blob JSON mỗi lần đổi nhỏ; persist plaintext `cloudSync` (chứa `geminiApiKey`, `accessToken`, `refreshToken`) chung với dữ liệu học tập | `src/store/useWordNestStore.ts:68-207,1798-1823`; `src/types/wordnest.ts:162-175` |
| **T1-05** | **P1** | Client Bundle Bloat | ~700 KB dữ liệu tĩnh rò vào client chunks: `custom-question-bank` + `bank-expansion` (**278 KB** chunk), dead `EXAM_CATALOG` (**77 KB** chunk dính vào mọi trang do top-level side-effect ở `exam-catalog.ts:900-915`), `exam-warmup-data` bị nhân bản thành **2 chunks 55 KB**; `AdminPortalShell` static import cả 4 sub-panel | `ExamView.tsx:31`; `useWordNestStore.ts:34`; `exam-catalog.ts:900-915`; `ai-generated-exams.ts:11-21`; `AdminPortalShell.tsx:48-51` |
| **T1-06** | **P1** | Dual-Brain Duplication | Nhân bản toàn bộ crypto PBKDF2, HMAC session, Base32 TOTP/Recovery, rate-limit và mappers giữa `auth-db.server.ts` và `cloudflare/d1-worker/src/index.ts` → dễ drift bảo mật | `src/lib/auth-db.server.ts:255-286,790-1039`; `cloudflare/d1-worker/src/index.ts:137-373,615-820` |
| **T1-07** | **P2** | Dead Code (~2.700+L) | `ProtectedVaultCard.tsx` (570L, 0 import) kéo theo 8 IPC Vault chết + `backup-vault.js`; `exam-resource-library.ts` (731L chứa link Drive sách lậu); `EXAM_CATALOG` (~850L chết ở UI); `/api/admin/commercial-health` (0 caller) | `src/components/ProtectedVaultCard.tsx`; `src/lib/exam-resource-library.ts`; `src/lib/exam-catalog.ts:69-915`; `src/app/api/admin/commercial-health/route.ts` |
| **T1-08** | **P2** | Hardcode Infra / URL | Hardcode `wordnest-phatdat.workers.dev`, `ngphatdat1311/WORDNEST-releases` (5 file), `© 2027 WordNest` + `app.wordnest.vn` cứng trong email Resend, port loopback rải rác ở 7 file | `electron/main.js:34,770`; `src/lib/email-resend.server.ts:54,203,209`; `src/lib/exam-ota-store.server.ts:19` |
| **T1-09** | **P2** | Dependencies & Helpers | `electron-updater` đặt nhầm trong `dependencies` web; `framer-motion` nặng chỉ dùng 7 file; trùng lặp `formatVnd` & `formatBytes` | `package.json:30-31`; `AdminCommercialCockpit.tsx:57`; `BillingCheckoutModal.tsx:76`; `AdminPortalShell.tsx:162` |
| **T1-10** | **P3** | Types & Lint Hygiene | Thiếu `src/types/window.d.ts` gây 18 cast `as unknown as`; 5 chỗ tắt `react-hooks/exhaustive-deps` ở các studio nhạy cảm *(Điểm cộng: 0 `any`, 0 `@ts-ignore`, 0 circular dep)* | `ExamStudio.tsx:621,2260,2586`; `AppShell.tsx:721,1106`; `DictationPlayerStudio.tsx:613` |

---

## ĐỢT TEST 8/10: HẠ TẦNG ĐA NỀN TẢNG (CLOUDFLARE D1, R2, CLOUD SYNC, ELECTRON & CHROME EXTENSION)

- **Tổng phát hiện Đợt 8:** `3 P0` · `5 P1` · `6 P2` · `2 P3` (Tổng **16 lỗi: `T8-01` → `T8-16`**)

| Mã | Mức | Nhóm | Tóm tắt lỗi | Vị trí bằng chứng |
| :--- | :---: | :--- | :--- | :--- |
| **T8-01** | **P0** | Cloudflare D1 / Chi phí AI | `POST /public/ai/gemini` trên Public Cloud Gateway cho phép **bất kỳ user Free nào** proxy thẳng payload tùy ý tới bất kỳ model Gemini nào (kể cả `gemini-2.5-pro`) bằng pool key trả phí của Admin — **0 kiểm tra gói, 0 trừ quota, 0 rate-limit** | `cloudflare/d1-worker/src/index.ts:110,1156-1268`; `electron/main.js:770` |
| **T8-02** | **P0** | Desktop / Cloud Gateway | **Toàn bộ tính năng Thương mại v3.0 & Cô My CRASH 401/403/500 trên Electron Desktop** (Zero-Secret Cloud Gateway Mode): `commercial-db.server.ts` gọi route `/api/commercial/*` vốn yêu cầu Admin/Worker-Secret; `POST /public/auth/login` không hỗ trợ email và bỏ qua giới hạn 2 thiết bị | `cloudflare/d1-worker/src/index.ts:897,1371-1374,1862-2357`; `src/lib/commercial-db.server.ts:237-945`; `src/app/api/exam-tutor/route.ts:716`; `src/app/api/tutor-tts/route.ts:322` |
| **T8-03** | **P0** | Electron / Bản quyền | `build:electron` / `dist` không bật `COMMERCIAL_BUILD=true` và không scrub `.next/standalone/public` → đóng gói 255 tệp sách bản quyền ETS/Hackers/YBM/Cambridge lên GitHub Releases công khai; `after-pack.cjs:63` còn ép phải tồn tại PDF IELTS mẫu | `package.json:15,21-22,72-91`; `scripts/prepare-electron.mjs:30-31`; `scripts/after-pack.cjs:63` |
| **T8-04** | **P1** | Cloudflare D1 / AI Poisoning | `PUT /public/cache/exam-knowledge` cho phép bất kỳ user Free nào ghi đè (`ON CONFLICT DO UPDATE`) cache kiến thức/transcript đề thi dùng chung (64KB) → đầu độc đáp án & Prompt Injection toàn hệ thống | `cloudflare/d1-worker/src/index.ts:1308-1356` |
| **T8-05** | **P1** | Cloudflare D1 / Race Condition | `POST /api/commercial/coupons/:code/redeem` & `otps/verify` **không kiểm tra `meta.changes === 1`** → race condition dùng 1 mã CLB nhiều lần / replay OTP; `commercialGrantSubscription` nhánh D1 quên xóa cache 15s (trả tiền xong vẫn hiện gói Free) | `cloudflare/d1-worker/src/index.ts:1918-1943,2211-2230`; `src/lib/commercial-db.server.ts:330-336` |
| **T8-06** | **P1** | Cloud Sync / Mất dữ liệu | `syncAuthProgressConflictFree` khi `GET /api/auth/progress` trả 5xx/429 **không abort** mà đẩy thẳng `freshLocal` lên `PUT` → **xóa trắng toàn bộ tiến độ Cloud** nếu đăng nhập trên máy mới; thiếu optimistic locking (`version`/`If-Match`) gây lost update khi 2 máy sync | `src/lib/offline-sync-queue.ts:157-188`; `cloudflare/d1-worker/src/index.ts:1096-1153`; `src/lib/cloud-sync.ts:561-601` |
| **T8-07** | **P1** | Electron / Sidecar Security | Port Squatting trên cổng cố định `127.0.0.1:41938` (tin `/health` mù quáng, gửi `BRIDGE_SESSION_TOKEN` cho tiến trình lạ); `antigravity-tutor-bridge.py` fail-open khi thiếu token và mở CORS cho mọi `localhost:*` | `electron/ai-tutor-bridge.js:107-111`; `scripts/antigravity-tutor-bridge.py:26,70-86`; `src/app/api/exam-tutor/route.ts:1108-1112` |
| **T8-08** | **P1** | Chrome Extension | `extension/manifest.json` thiếu `https://wordnest.vn/*` & `https://app.wordnest.vn/*` (hỏng hoàn toàn trên production); đồng thời rò rỉ lịch sử từ + `pageUrl` cho bất kỳ trang `localhost:*` nào gắn thẻ `<meta name="wordnest-app">`; Desktop `:51789/capture` nhận từ mọi extension không cần token | `extension/manifest.json:24-39`; `extension/content-bridge.js:5-15`; `electron/main.js:532-539` |
| **T8-09** | **P2** | Cloudflare D1 / Scale & Drift | 7 vấn đề D1: thống kê doanh thu Admin lệch khi >300 đơn (`LIMIT 300`); full-table scan `users` kèm `password_hash`/`totp_secret` mỗi 15s; đổi mật khẩu trên Direct D1 bị đá 401; fail-open `dbListUserDevices` khi D1 timeout; rate-limit & TOTP replay chỉ nằm trong RAM isolate; cold-start DDL race; lệch return value Local vs D1 | `src/lib/auth-db.server.ts:1042-1079,1841-2030`; `cloudflare/d1-worker/src/index.ts:120-121,376-411,2105`; `src/lib/admin-commercial.server.ts:110-120` |
| **T8-10** | **P2** | Sync Merge & Supabase Token | `savedExamIds`/`examMistakes`/`examHistory` thiếu tombstone (xóa máy A sống lại ở máy B); `teacherSettings`/`dailyGoal` luôn ưu tiên local không so timestamp; `cloud-sync.ts` lưu token Supabase plaintext vào `localStorage` | `src/lib/sync-merge.ts:54-63,435,588-598`; `src/lib/cloud-sync.ts:250-258` |
| **T8-11** | **P2** | Cloudflare R2 | `upload-media-to-r2.mjs` gắn `immutable` 1 năm cho URL không version, thiếu thiết lập CORS bucket (chặn Web Audio/Canvas/SW fetch), thiếu retry; `media-url.ts` không parse bằng `new URL()` và cho phép `http://` | `scripts/upload-media-to-r2.mjs:59-89`; `src/lib/media-url.ts:14-19` |
| **T8-12** | **P2** | Electron Lifecycle | `stopEmbeddedServer`/`stopBridge` dùng `unref()` timer trước khi `app.exit(0)` → `SIGKILL` không kịp chạy, để lại zombie/orphan process Next.js & Python; thiếu handler `SIGINT`/`SIGTERM` | `electron/main.js:989-1015,1608-1664,2037-2076`; `electron/ai-tutor-bridge.js:179-202` |
| **T8-13** | **P2** | Chrome Extension Permissions | Content script inject trên mọi `http://*/*` & `https://*/*` (ngân hàng/email); `background.js` tin `msg.pageUrl` thay vì `sender.tab?.url` | `extension/manifest.json:25-29`; `extension/background.js:43-53` |
| **T8-14** | **P2** | Electron UX / Vault Bug | Đăng ký 2 listener `before-input-event` trùng lặp gây nhảy zoom kép trên Win/Linux; `backup-vault.js:508` đọc sai tên field `sealedDataKey` thay vì `runtimeSealedKey` | `electron/main.js:1134-1150,1206-1227`; `electron/backup-vault.js:506-511,580` |
| **T8-15** | **P3** | Self-Updater Defense | `installLinuxDebPackage` & `MAC_PRIVILEGED_ZIP_SWAP_SCRIPT` fail-open nếu caller truyền `expectedSpec=null`; `cp -f` thiếu `-P` phòng symlink | `electron/self-updater.js:434,499-521,674-684` |
| **T8-16** | **P3** | Worker Log / IPC Limit | `POST /public/ai/usage` cho client tự chọn `id` (`INSERT OR REPLACE`); IPC `storage-set` / `pdf-exams-save` thiếu giới hạn dung lượng JSON | `cloudflare/d1-worker/src/index.ts:1279-1303`; `electron/main.js:148-174,286-320` |

---

## ĐỢT TEST 4/10: PHÒNG LUYỆN ĐỀ TOEIC/IELTS, LATEX, AUDIO, R2 MEDIA & BẢN QUYỀN KHO ĐỀ

- **Tổng phát hiện Đợt 4:** `4 P0` · `7 P1` · `3 P2` · `1 P3` (Tổng **15 lỗi: `T4-01` → `T4-15`**)

| Mã | Mức | Nhóm | Tóm tắt lỗi | Vị trí bằng chứng |
| :--- | :---: | :--- | :--- | :--- |
| **T4-01** | **P0** | Paywall Bypass (5 điểm) | Paywall gói Free bị qua mặt hoàn toàn ở 5 chỗ: (1) tab Lộ trình `ExamRoadmapMindMap` mở thẳng 4/5 bộ đề trả phí không check `canAccessExam`; (2) `InlineAnswerDock` cột trái hiện 100/100 lời giải không check paywall; (3) cột phải chỉ blur bằng CSS (text thật vẫn trong DOM); (4) 10 file `public/exam-explanations/*.json` tải công khai không cần login; (5) `examMistakes` copy nguyên lời giải câu 16+ | `ExamRoadmapMindMap.tsx:346-364`; `InlineAnswerDock.tsx:113-117,390-489`; `ExamStudio.tsx:582-622,3525-3584`; `public/exam-explanations/*.json`; `exam-catalog.ts:1064` |
| **T4-02** | **P0** | Exam Timer | `ExamCountdownTimer` dùng `setInterval(prev => prev - 1, 1000)` không tính theo `Date.now()` deadline → đồng hồ bị đóng băng/trôi khi chuyển tab hoặc sleep máy | `src/components/exam/ExamStudio.tsx:353-404` |
| **T4-03** | **P0** | Bản quyền / JS Bundle | Client chunk `.next/static/chunks/1nw9lhe43ce_s.js` (203 KB) chứa 1.173 link `/api/drive-media?id=...`, 70 mã `toeic-ets-*`, tên 59 sách bản quyền & 4.900 đáp án dù đã bật `COMMERCIAL_BUILD=true` | `src/components/ExamView.tsx:32`; `src/lib/drive-exam-catalog.ts`; `src/lib/exam-answer-keys.ts:18-78` |
| **T4-04** | **P0** | Bản quyền / Unauth Write | `build:electron`/`dist` đóng gói nguyên 255 file sách ngoài; `api/exam-pack-asset` không check `isCommercialBuild()`; `POST /api/exam-updates` **không có xác thực** (khách ẩn danh kích hoạt ghi đĩa OTA); `exams-manifest.json` vẫn báo `totalExams: 69` | `package.json:14-26`; `scripts/prepare-electron.mjs:30-31`; `scripts/after-pack.cjs:63`; `src/app/api/exam-pack-asset/route.ts:88-147`; `src/app/api/exam-updates/route.ts:137-162` |
| **T4-05** | **P1** | Listening Audio / iOS | `<audio>` thiếu `onError` & nút thử lại khi R2/mạng lỗi; nhánh 1 file MP3 seek `currentTime` & `play()` trong `useEffect` (bị iOS Safari chặn/nhảy về `00:00`); unmount quên `releaseAudioChannel`; `speakEnglish` có thể phát chồng lên băng nghe | `src/components/exam/InlineAnswerDock.tsx:145-159,573-629,697-758`; `src/lib/audio-coordinator.ts:43-81` |
| **T4-06** | **P1** | LaTeX Parser | 4/5 bộ đề Listening độc quyền (`600-t1`, `600-t2`, `750-t1`, `850-t1`) bị lộ mã LaTeX thô `\multicolumn{3}{|c|}{...}` & vỡ bảng sơ đồ Part 3–4 | `src/lib/latex-exam.ts:451-470`; `public/exams-latex/toeic-ai-{600-t1,600-t2,750-t1,850-t1}-lc.tex` |
| **T4-07** | **P1** | Custom Exam Paywall Bug | Sai prefix check (`custom-`/`mistake-` thay vì `wn-custom-`/`wn-mistake-drill-`) làm khóa nhầm lời giải câu 16–30 của đề "Đi chợ Tự lắp đề" & "Ôn lỗi sai" | `src/components/exam/ExamStudio.tsx:3567-3573`; `src/lib/custom-question-bank.ts:1764,1842` |
| **T4-08** | **P1** | Mini-Listening Bank | Dạng "Mini-Listening · Phản xạ" trong Đi chợ Tự lắp đề không có trường `audioScript` (hiện chữ trần, không có nút nghe) và sai số đáp án Part 2 (4 đáp án thay vì 3) | `src/lib/bank-expansion/types.ts:20-52`; `src/lib/custom-question-bank.ts:1864-1883` |
| **T4-09** | **P1** | Grading & Vocab Save | `ExamStudio` chấm `gap_fill` lệch với `isQuestionAnswerCorrect`; `ExamWarmupModal` & `ExamStudio` gọi `bulkAddWords(items)` quên truyền tham số thứ 2 `folderId` → thư mục tạo ra bị rỗng; `CustomExamBuilderPanel` không check `unlimitedCustomBuilder` | `ExamStudio.tsx:2784-2795,3498-3500`; `ExamWarmupModal.tsx:92-103`; `useWordNestStore.ts:387,414`; `CustomExamBuilderPanel.tsx` |
| **T4-10** | **P1** | Auto-Save / F5 Loss | `ExamDraftRecord` bỏ sót `wordAnnotations` (tô sáng 4 màu, ghi chú), `studentHighlights` và `userStruckOpts` → F5 mất sạch; không flush trên `pagehide`/định kỳ (khôi phục sai giờ); draft đề tự lắp `wn-custom-*` thành rác không resume được | `src/components/exam/ExamStudio.tsx:954-989`; `src/lib/exam-draft-storage.ts:1-12`; `src/components/ExamView.tsx:545-549` |
| **T4-11** | **P1** | Range 206 Streaming | `/api/exam-pack-asset` không trả `416` khi Range vượt kích thước, sai suffix-range `bytes=-500`, thiếu `HEAD`, dùng `fs.readFileSync` đồng bộ cho file MP3 15 MB làm nghẽn event loop | `src/app/api/exam-pack-asset/route.ts:49-86` |
| **T4-12** | **P2** | LaTeX Editor Mobile UX | Thanh công cụ nổi chỉ bắt `onMouseUp` (hỏng trên Mobile/Touch); `replayMissingAnnotations` dùng `flat.indexOf` nhảy sai vị trí từ trùng; nút Lưu ghi chú tạo note rỗng; ảnh Part 1 thiếu `onError` fallback | `src/components/exam/WordPaperEditor.tsx:132,212,545-601,1703,1717` |
| **T4-13** | **P2** | Mock Leak & Patterns | Chế độ Thi thử (`mock`) vẫn load sẵn 100 `correctAnswer` + fetch `exam-explanations/*.json` ngay lúc bắt đầu; đáp án các đề WordNest 750/850 lặp chu kỳ (`ABC` 8 lần, `ACDB` 7 lần); còn sót chữ `"ETS"` trong mô tả thương mại | `ExamStudio.tsx:582-592`; `src/lib/exam-answer-keys.ts:68-77`; `src/lib/ai-generated-exams.ts:54` |
| **T4-14** | **P2** | Exam & Roadmap UX | Đề Reading hiện `"Câu 101 / 100"`; click câu ở `review` tự đốt quota `/api/exam-tutor`; tính sai `durationSec` khi nộp từ Draft; nút Nộp bài không hỏi xác nhận & không dừng Audio; Chặng 4 (850→950+) biến mất trên MindMap do khớp nhầm `id.includes('850')` | `ExamStudio.tsx:2174,2387-2395,3073-3081,3433`; `ExamRoadmapMindMap.tsx:65-75` |
| **T4-15** | **P3** | PDF & LaTeX Dead Code | `PdfExamViewer` thiếu màu tô thứ 4 (`blue`); `WordPaperEditor` còn ~82 dòng dead code `showLatexModal` | `PdfExamViewer.tsx:100,1457`; `WordPaperEditor.tsx:891-892,1739-1820` |

---

## ĐỢT TEST 5/10: GIA SƯ AI CÔ MY, SPEAKING/WRITING 1-1, VOICE TTS/STT & BỘ BẢO VỆ QUỸ AI

- **Tổng phát hiện Đợt 5:** `4 P0` · `7 P1` · `3 P2` · `1 P3` (Tổng **15 lỗi: `T5-01` → `T5-15`**)

| Mã | Mức | Nhóm | Tóm tắt lỗi | Vị trí bằng chứng |
| :--- | :---: | :--- | :--- | :--- |
| **T5-01** | **P0** | Quỹ AI / Chi phí | 6 route gọi Gemini (`tutor-companion` S/W/Shadowing, `tutor-stt`, `ai-coach`, `translate`, `lookup`, `youtube/transcript?forceAi=1`) + Worker `/public/ai/gemini` **quên gắn quota guard**; `swGradeLimit` (0 cho Free, 15 cho Pro) là dead code → user Free chấm S/W & dùng Gemini không giới hạn | `tutor-companion/route.ts:326-863`; `tutor-stt/route.ts:38-184`; `ai-coach/route.ts:251-342`; `translate/route.ts:373-527`; `lookup/route.ts:348-493`; `plan-entitlements.ts:47` |
| **T5-02** | **P0** | Desktop Crash 500 | Trên Electron Desktop (Zero-Secret Cloud Gateway), mọi học viên không phải Admin gọi Cô My hoặc Aoede đều **crash HTTP 500** vì `commercial-db` gọi `/api/commercial/quota` (Worker chặn 403 non-admin) | `auth-db.server.ts:481-498`; `commercial-db.server.ts:746-775`; `exam-tutor/route.ts:716`; `tutor-tts/route.ts:322` |
| **T5-03** | **P0** | Global Voice DoS | `tutor-voice-resilience.ts` dùng 1 `circuitState` global duy nhất: **1 user Free gửi 1 request với `x-gemini-key` giả** sẽ kích hoạt cooldown 5 phút, **tắt toàn bộ giọng Aoede của cả server (kể cả Pro/Club)** | `src/app/api/tutor-tts/route.ts:98-102,129-136,320-326`; `src/lib/tutor-voice-resilience.ts:15-64` |
| **T5-04** | **P0** | BYOK Bypass & TOCTOU | `ai-quota-guard` không check `spec.canUsePersonalGeminiKey` (user Free bypass BYOK); `x-gemini-key` chỉ check `length >= 20` (không check format); check-then-increment tách 2 bước gây TOCTOU vượt quota khi gửi song song | `ai-quota-guard.server.ts:81-136,180-211`; `exam-tutor/route.ts:715-718`; `PersonalGeminiKeyWizard.tsx:22-24` |
| **T5-05** | **P1** | Trừ Oan Quota | `exam-tutor` trừ quota trước khi validate/offline (không hoàn khi fail); `tutor-tts` trừ `+1 aoede_turns` cho **mỗi clause** (1 câu Cô My bắn 2–5 req → hụt hơn nửa quota Aoede của khách Pro!); `getUserLiveTutorQuotaSummary` lệch `monthKey` vs `dayKey` | `exam-tutor/route.ts:716-745,956-980`; `tutor-tts/route.ts:320-358`; `ExamStudio.tsx:1326-1341`; `ai-quota-guard.server.ts:66-69` |
| **T5-06** | **P1** | Voice Cache Poisoning | `ExamStudio` & `TeacherControlPanel` quên gửi `x-gemini-key` tới `/api/tutor-tts`; `tutorTtsCache` dùng chung cache key cho `gemini-tts` và `edge-neural` → user hết quota tạo audio Edge làm **khách Pro nghe nhầm giọng Edge** | `ExamStudio.tsx:1196-1205`; `TeacherControlPanel.tsx:116-124`; `tutor-tts/route.ts:285-312,408-412` |
| **T5-07** | **P1** | NDJSON Stream & Abort | Đứt stream giữa chừng nối bậy Offline Coach vào đuôi câu Gemini; quên `decoder.decode()` UTF-8 cuối; treo UI im lặng không báo `fallbackReason`; chuyển câu `selectQuestionRow` không abort stream & không tắt giọng cũ | `exam-tutor/route.ts:1363-1368,1544-1580`; `ExamStudio.tsx:1685-1811,1941-1945,2370-2398` |
| **T5-08** | **P1** | Prompt Injection & Cache Poison | `speaking_eval`/`shadowing_coach` thiếu untrusted guardrail và nhận thẳng đề từ client; `exam-tutor` đặt `pdfPageText`/`clientDbSnapshot`/`learnerProfile` ngoài khối untrusted và lưu `replyText` vào **shared D1 cache**; `lookup` nội suy `"${word}"` & cache global 12h | `tutor-companion/route.ts:558-561,681-735,769-817`; `exam-tutor/route.ts:558-580,1523-1529`; `lookup/route.ts:279-280,371` |
| **T5-09** | **P1** | Mất Bài Writing | `SpeakingWritingStudio` lưu `essay` chỉ trong `useState` → bấm Back/F5 mất trắng bài luận 40 phút; đổi đề không lưu/reset làm dính nháp sang đề mới | `src/components/exam/SpeakingWritingStudio.tsx:116,273-278` |
| **T5-10** | **P1** | Mic Leak & Multipart OOM | Lỗi `MediaRecorder` hoặc double-click `getUserMedia` làm rò đèn mic vĩnh viễn; đổi đề không dừng mic/abort; thiếu giới hạn thời lượng ghi client; `tutor-companion` & `tutor-stt` không chặn `Transfer-Encoding: chunked` OOM khi parse multipart | `SpeakingWritingStudio.tsx:263-278,317-392`; `ExamStudio.tsx:2633-2725`; `tutor-companion/route.ts:352-376`; `tutor-stt/route.ts:69-87` |
| **T5-11** | **P1** | Broken S/W Voice | Nút "Nghe Cô My nhận xét" trong `SpeakingWritingStudio` gọi `BilingualVoicePlayer` vốn đã bị hardcode `return null` → rơi thẳng về Web Speech robot / im lặng | `SpeakingWritingStudio.tsx:183,245-261`; `src/lib/bilingual-speech.ts:536-552` |
| **T5-12** | **P2** | Pool Rotation & Routing | 4 route AI chỉ gọi `resolveSharedGeminiApiKey()` 1 lần ngoài loop (gặp 429 không đổi sang key khỏe khác, thiếu backoff 503); `GEMINI_DEEP_MODELS[0]` vẫn là `gemini-3.5-flash-lite` nên mọi tác vụ Deep đều chạy Flash Lite | `exam-tutor/route.ts:1227,1381-1433`; `tutor-companion/route.ts:264-296`; `src/lib/ai-models.ts:9-28` |
| **T5-13** | **P2** | BYOK Storage & URL Key | BYOK key lưu plaintext trong `wordnest-v2-storage`; `/api/ai/verify-key` gửi key trên query string `?key=...` thay vì header `x-goog-api-key` | `useWordNestStore.ts:1819`; `src/app/api/ai/verify-key/route.ts:53-55` |
| **T5-14** | **P2** | Audition Audio Race | `TeacherControlPanel` nghe thử giọng thiếu `AbortController` → đổi giọng nhanh hoặc đóng modal vẫn phát audio đè nhau và leak blob URL | `src/components/exam/TeacherControlPanel.tsx:108-142` |
| **T5-15** | **P3** | Parser & Status Edge | `SpeechFirstStreamParser` có thể lặp đoạn mở đầu trước `<reply>`; HTTP 400 bị retry vô ích; BYOK 401/403 rơi âm thầm về offline thay vì báo key hỏng | `src/lib/tutor-stream-parser.ts:68-92`; `src/lib/ai-models.ts:109-111`; `exam-tutor/route.ts:1422-1426` |

---

## ĐỢT TEST 2/10: UI VISUAL & RESPONSIVE (PLAYWRIGHT THỰC TẾ — DESKTOP 1440×900 & MOBILE 390×844)

- **Kiểm chứng thực tế:** Chạy server standalone độc lập trên cổng `3099` (không ảnh hưởng cổng `3000`, đã tắt sạch sau test), lưu **30 ảnh chụp màn hình** vào `docs/audit/screenshots/`.
- **Điểm đạt:** `0px` tràn ngang trên toàn bộ 18 màn hình Desktop & Mobile, `0` lỗi console / page error / hydration mismatch, `0` ảnh vỡ (`naturalWidth > 0`), `0` markdown thô, Form Waitlist (`POST /api/waitlist` → 201) hoạt động chuẩn.
- **Tổng phát hiện Đợt 2:** `0 P0` · `3 P1` · `2 P2` · `1 P3` (Tổng **6 lỗi: `T2-01` → `T2-06`**)

| Mã | Mức | Nhóm | Tóm tắt lỗi | Vị trí bằng chứng |
| :--- | :---: | :--- | :--- | :--- |
| **T2-01** | **P1** | Trang 404 | Truy cập `/khong-ton-tai-404` hiện trang mặc định trắng đen tiếng Anh `404 \| This page could not be found.` của Next.js, mất header/footer và đường quay về | Thiếu `src/app/not-found.tsx`; ảnh `t2-404-not-found-{desktop,mobile}.png` |
| **T2-02** | **P1** | Modal Overlay Bug | Lớp nền tối `BillingCheckoutModal` trên `/bang-gia` **bị hở dải trắng 40px ở cạnh đáy viewport** (cả Desktop & Mobile) do `<main className="space-y-10">` áp `margin-bottom: 40px` lên modal vì không render qua `createPortal` | `src/app/bang-gia/page.tsx:24`; `PricingInteractive.tsx:108-361`; `BillingCheckoutModal.tsx:303-310`; ảnh `t2-bang-gia-checkout-modal-*.png` |
| **T2-03** | **P1** | Mobile Tap Targets | Mobile `390×844` dày đặc nút nhỏ `< 40px`: `ExamStudio` có **516 tap target < 40px** (Back `32×32`, Nộp bài `90×28`, đáp án `h=32px`, loa `28×28`); Mobile header `36×36`; Home checkbox `24×24`; `MarketingHeader` CTA `h=32px`, nav `h=24px`; `PricingInteractive` CTA `h=38px` | `AppShell.tsx:1551-1623`; `ExamStudio.tsx:2937-3078`; `InlineAnswerDock.tsx:202-380`; `MarketingChrome.tsx:106,126` |
| **T2-04** | **P2** | Mobile Exam Space | Trên Mobile `390×844` ở `ExamStudio`, cụm header + tab + bút tô + lọc phần (`PART 4` bị khuất mép phải) + Audio (`1.0x` rớt hàng 2) + Bottom Nav chiếm **>55% chiều cao màn hình**, chỉ chừa ~280px đọc đề | `ExamStudio.tsx:2924-3091`; `InlineAnswerDock.tsx:687-915`; `AppShell.tsx:1500-1823`; ảnh `t2-app-exam-studio-mobile.png` |
| **T2-05** | **P2** | WCAG Contrast | Chữ `--wood` trên nền `--wood-soft` chỉ đạt **3.97:1** và trên `--bg` đạt **4.14:1** (dưới chuẩn WCAG AA `4.5:1` cho chữ nhỏ 11–12px) ở badge trên `/gioi-thieu`, `/bang-gia`, `VocabHubView`, `DictationView` | `src/app/globals.css`; `PricingInteractive.tsx:184-189`; `DictationView.tsx`; `VocabHubView.tsx` |
| **T2-06** | **P3** | Text Truncation | Cắt chữ ở tiêu đề modal checkout Mobile (`"Nâng cấp WordNest · Viet..."`), placeholder Login Mobile, sidebar Admin Desktop (`"Khóa Gemini dùng ch..."`), chip gợi ý Cô My (`"Câu này có bẫy tranh kh..."`) | `BillingCheckoutModal.tsx:333`; `LoginGate.tsx:933`; `AdminPortalShell.tsx`; `ExamStudio.tsx:3790` |

---

## ĐỢT TEST 3/10: UX, HÀNH TRÌNH NGƯỜI HỌC & ĐIỀU HƯỚNG SPA

- **Tổng phát hiện Đợt 3:** `1 P0` · `4 P1` · `4 P2` · `1 P3` (Tổng **10 lỗi: `T3-01` → `T3-10`**)

| Mã | Mức | Nhóm | Tóm tắt lỗi | Vị trí bằng chứng |
| :--- | :---: | :--- | :--- | :--- |
| **T3-01** | **P0** | Paywall Bypass UI | Nút `Học kèm AI` / `Thi thử` trong tab `Lộ trình` (`ExamRoadmapMindMap`) không kiểm tra `canAccessExam` → user gói Free mở làm hết 5/5 bộ đề trả phí (và còn sót chữ `"Học kèm AI"`) | `src/components/exam/ExamRoadmapMindMap.tsx:347-364`; `src/components/ExamView.tsx:679-686` |
| **T3-02** | **P1** | Cam kết Thương mại | `/bang-gia` vẫn quảng cáo quyền lợi `Chấm điểm IELTS Nói & Viết` (1 lượt Free / 15 lượt Pro) trong khi `SHOW_IELTS_TRACK = false` đã ẩn hoàn toàn tính năng này; còn sót copy IELTS ở `DictationView` & `HomeView` | `PricingInteractive.tsx:323`; `DictationView.tsx:499,931`; `HomeView.tsx:576` |
| **T3-03** | **P1** | Chống Bấm Nhầm | Nút `Nộp bài (0/100)` trong `ExamStudio` nộp ngay sau **1 click không hỏi xác nhận** (rất dễ bấm nhầm trên mobile); nút Quay lại không hỏi xác nhận khi đang thi thử & thiếu `beforeunload` | `src/components/exam/ExamStudio.tsx:2169-2218,2929-2936,3072-3081` |
| **T3-04** | **P1** | Điều hướng SPA / F5 | `ExamStudio`, `shelfMode` (`Đi chợ Tự lắp đề`), và `VocabHubView` `decksOpen` chỉ lưu `useState` → F5 văng ra ngoài phòng thi / bật về tab đầu, nút Back trình duyệt lệch ngữ cảnh; `/?tab=admin` ở Learner mode ra trang trắng | `ExamView.tsx:111-160`; `VocabHubView.tsx:75,131-135`; `AppShell.tsx:755-854,1694-1700` |
| **T3-05** | **P1** | Modal & Fallback Sai | `AccountProfileModal` khi đang load/offline hiển thị fallback cứng **`Gia Sư Pro` / badge `PRO` / `600/600`** cho cả user Free; nhấn `Escape` trong `BillingCheckoutModal` đóng sập luôn cả `AccountProfileModal` cha | `src/components/AccountProfileModal.tsx:150-158,285,372-428,895-908`; `BillingCheckoutModal.tsx:140-147` |
| **T3-06** | **P2** | Modal State Stale | `BillingCheckoutModal` không sync props `initialTab`/`initialSku` và không reset `activeOrder`/`error`/`paidSuccess` khi `open` chuyển `false → true` | `src/components/BillingCheckoutModal.tsx:89-105` |
| **T3-07** | **P2** | Error Boundary | `<ErrorBoundary>` cục bộ chỉ bọc `<main>` Learner; `AdminPortalShell`, `LoginGate` và 6 modal toàn cục nằm ngoài; 6 sub-tab `VocabHubView` dùng chung `key` không tự reset | `src/components/AppShell.tsx:1207,1229,1694-1831` |
| **T3-08** | **P2** | Admin / Delete Confirm | Trong `AdminCommercialCockpit`, bấm `Duyệt mở gói` tiền thật hoặc `Hạ về Trải Nghiệm` chạy ngay 1 click không hỏi xác nhận; `WordlistView` xóa thư mục 1 click không confirm | `AdminCommercialCockpit.tsx:168-218,579-588,680-692`; `WordlistView.tsx:1066-1076` |
| **T3-09** | **P2** | Brand Consistency | Còn sót nhãn vi phạm `AGENTS.md` (gắn chữ "AI" vào đề thi): `"Đề AI biên soạn"`, `"do AI tạo"`, `"Xuất bản mục AI"` trong `AdminAiPromptPanel` & `"Học kèm AI"` trong `ExamRoadmapMindMap` | `src/components/admin/AdminAiPromptPanel.tsx:48-81,325`; `ExamRoadmapMindMap.tsx:354` |
| **T3-10** | **P3** | Loading Skeleton | Toàn bộ fallback tải tab động & Admin cockpit chỉ dùng 1 spinner nhỏ `Loader2` gây giật layout thay vì Skeleton theo khung | `AppShell.tsx:59-66`; `ExamView.tsx:52-59`; `VocabHubView.tsx:20-27`; `AdminCommercialCockpit.tsx:365-372` |

---

## ĐỢT TEST 9/10: HIỆU NĂNG (PERFORMANCE), BUNDLE SIZE, MEMORY LEAKS & SERVICE WORKER

- **Số liệu đo thực tế từ bản build `.next/` v3.0.0:**
  - Initial JS bundle `/`: **1.132,3 KB raw | 351,3 KB gzip** (15 files) + CSS `112,4 KB raw | 17,2 KB gzip`.
  - Tổng `.next/static/chunks/`: **4.0 MB**; tổng `public/`: **87 MB** (71 MB audio + 8.7 MB 216 JPG + 1.3 MB `pdf.worker.min.mjs`).
  - Tổng tải thực tế những giây đầu tại `/`: ~**3 MB** (Initial 1.13 MB + Idle prefetch >534 KB + SW precache `pdf.worker` 1.3 MB).
- **Tổng phát hiện Đợt 9:** `0 P0` · `6 P1` · `3 P2` · `1 P3` (Tổng **10 lỗi: `T9-01` → `T9-10`**)

| Mã | Mức | Nhóm | Tóm tắt lỗi | Vị trí bằng chứng |
| :--- | :---: | :--- | :--- | :--- |
| **T9-01** | **P1** | Initial Bundle | Initial JS `/` nặng **1.132,3 KB raw (351,3 KB gz)** do kéo `framer-motion` (143.2+ KB), `exam-catalog`+`toeic-analytics` (76.8 KB chỉ vì 1 hằng số `DEFAULT_TEACHER_SETTINGS`), `core-js` (110 KB) ngay First Load | `AppShell.tsx:6`; `SplashIntro.tsx:4`; `useWordNestStore.ts:34` |
| **T9-02** | **P1** | Code Splitting | `ExamView` static import `custom-question-bank` (277 KB) + `drive-exam-catalog` (202 KB) + duplicate `exam-warmup-data` (2×55 KB); `AppShell` idle-prefetch ép tải >534 KB JS ngay tại `/`; `PdfExamViewer`, 6 game Arcade & `AdminCommercialCockpit` chưa `dynamic()` | `ExamView.tsx:31-32,194-198`; `AppShell.tsx:889-903`; `ExamStudio.tsx:90-94`; `VocabArcadeView.tsx:41-46`; `AdminPortalShell.tsx:51` |
| **T9-03** | **P1** | Service Worker | Chưa bump `CACHE_NAME` (`wordnest-v2-offline-v7`) khi lên v3.0.0; mọi route điều hướng (`/bang-gia`, `/dieu-khoan`...) ghi đè HTML lên cache key `'/'`; precache cưỡng bức `pdf.worker.min.mjs` (1.3 MB); SWR thừa trên `/_next/static/` immutable | `public/sw.js:1,2-8,101-110,162-183` |
| **T9-04** | **P1** | React Re-renders | Timer chớp mắt `blinking` (mỗi 3–5.8s) + `chatInput` trên root `ExamStudio` + 6 inline callbacks phá vỡ hoàn toàn `React.memo` của `WordPaperEditor` & `PdfExamViewer`; 100–200 `<InlineQuestionAnswerControls>` re-render đồng loạt mỗi lần chọn 1 đáp án | `ExamStudio.tsx:1048-1049,1353-1368,2477-2530,3270-3307`; `InlineAnswerDock.tsx:81` |
| **T9-05** | **P1** | D1 Full Scan & N+1 | Mọi `dbFindUserBy*` kéo full table `SELECT * FROM users` về RAM O(N) & mỗi lần login xóa cache; `dbExportFullSnapshot` gây **N+1 HTTP/D1 queries** (dễ timeout 504) | `auth-db.server.ts:1042-1079,1104,1746-1763`; `cloudflare/d1-worker/src/index.ts:1381,1608-1611` |
| **T9-06** | **P1** | Sync I/O & OOM | `fs.readFileSync`/`fs.writeFileSync`/`fs.readSync` đồng bộ nghẽn Event Loop dưới tải đồng thời ở `exam-pack-asset`, `auth-db`, `commercial-db`, `telemetry`, `exam-knowledge`; `exam-pack-asset` cấp phát Buffer toàn file MP3 gây nguy cơ OOM | `api/exam-pack-asset/route.ts:26-76`; `auth-db.server.ts:413,458`; `commercial-db.server.ts:164,197`; `telemetry.server.ts:310,330` |
| **T9-07** | **P2** | Memory Leaks | `TeacherControlPanel` audition voice thiếu `AbortController` rò Blob URL & phát đè sau khi đóng modal; `arcade-sfx.ts` gắn `pointerdown`/`keydown` vĩnh viễn trên `window` | `TeacherControlPanel.tsx:107-143`; `src/lib/arcade-sfx.ts:220-221` |
| **T9-08** | **P2** | Media & Images | `public/` nặng 87 MB (71 MB audio + 8.7 MB 216 JPG), `images: { unoptimized: true }` và 0 dùng `next/image`/WebP | `next.config.ts:28-30`; `public/` |
| **T9-09** | **P2** | Selector & PDF Perf | `AppShell` chạy `for (const w of s.words)` ngay trong Zustand selector trên mọi mutation; `PdfExamViewer` gọi `setPagesMeta` trong effect phụ thuộc `pagesMeta` làm hủy/restart debounce 80ms liên tục | `AppShell.tsx:218-230`; `PdfExamViewer.tsx:755-761,807` |
| **T9-10** | **P3** | HTTP Caching | `/api/exam-catalog` và `/api/auth/providers` trả `Cache-Control: no-store` dù là dữ liệu bán tĩnh/tĩnh | `api/exam-catalog/route.ts:27`; `api/auth/providers/route.ts:15-24` |

---

## ĐỢT TEST 7/10: BẢO MẬT TOÀN DIỆN — THANH TOÁN PAYOS, AUTH, ENTITLEMENTS, ADMIN PORTAL & 54 API ROUTES

- **Phạm vi:** Rà soát thủ công **54/54 API routes**, `src/lib/*.server.ts`, `cloudflare/d1-worker/src/index.ts`, `next.config.ts` CSP và giao diện Admin/Billing.
- **Điểm đạt an toàn:** 17/17 Admin API đều gọi `requireAdminUser` + Same-Origin CSRF; `orders`/`progress`/`profile`/`devices` không bị cross-user IDOR; PayOS HMAC-SHA256 dùng `timingSafeEqual`; Google OAuth có `state` HttpOnly & không open redirect; Path traversal được khóa chặt; Frontend chỉ có 1 `dangerouslySetInnerHTML` cho hằng tĩnh `THEME_INIT_SCRIPT`.
- **Tổng phát hiện Đợt 7:** `7 P0` · `11 P1` · `5 P2` · `1 P3` (Tổng **24 lỗi: `T7-01` → `T7-24`**)

| Mã | Mức | Nhóm | Tóm tắt lỗ hổng | Vị trí bằng chứng |
| :--- | :---: | :--- | :--- | :--- |
| **T7-01** | **P0** | PayOS / Coupon Race | Race condition redeem Coupon/Mã CLB `max_uses=1` trên D1 (`UPDATE` không check `meta.changes === 1`) & `fulfillPaidOrderOnce` bỏ qua lỗi redeem ở luồng coupon 100% | `cloudflare/d1-worker/src/index.ts:2211-2230`; `src/lib/payos.server.ts:252-254,336-358` |
| **T7-02** | **P0** | PayOS Double-Credit | `fulfillPaidOrderOnce` check-then-update không atomic (`UPDATE orders` thiếu `AND status = 'pending'`) → PayOS webhook + polling + reconcile chạy song song có thể **cộng dồn 2x–10x hạn gói** từ 1 đơn | `src/lib/payos.server.ts:219-270`; `cloudflare/d1-worker/src/index.ts:2147-2169`; `api/billing/orders/[orderCode]/route.ts:32-45` |
| **T7-03** | **P0** | PayOS Amount Check | PayOS Webhook & `queryPayosOrderLiveStatus` **KHÔNG đối chiếu `amount`/`amountPaid >= finalAmountVnd`**, thiếu check `body.data.code === '00'` & không chặn đơn đã `cancelled`/`expired`/`refunded` | `src/app/api/billing/payos/webhook/route.ts:59-77`; `src/lib/payos.server.ts:234-236,483-510` |
| **T7-04** | **P0** | Admin 2FA Bypass | Đăng nhập Google OAuth tự liên kết theo `email` & cấp thẳng session `wn_session` mà **bỏ qua hoàn toàn Admin 2FA (TOTP)** | `src/app/api/auth/google/callback/route.ts:95-121`; `src/lib/auth-self-signup.server.ts:108-142` |
| **T7-05** | **P0** | D1 Worker AI & Cache | `POST /public/ai/gemini` bỏ qua hoàn toàn Plan/Quota/Rate-limit; `PUT /public/cache/exam-knowledge` cho phép bất kỳ learner Free nào đầu độc cache dùng chung 64KB | `cloudflare/d1-worker/src/index.ts:1156-1268,1308-1356` |
| **T7-06** | **P0** | API Entitlement Bypass | 9 API bỏ qua kiểm tra gói/quota server-side (`tutor-companion`, `tutor-stt`, `ai-coach`, `youtube/transcript?forceAi=1`, `translate`, `lookup`, `exam-pack-asset`, `exam-tutor`, `auth/progress` + bypass `canUsePersonalGeminiKey: false`) | 9 route handlers & `ai-quota-guard.server.ts:90,180` |
| **T7-07** | **P0** | Bản quyền / Proxy | `/api/drive-media` (1.500+ file ETS/YBM/Hackers) mở mặc định khi thiếu `COMMERCIAL_BUILD=true` thay vì check `!isExternalCopyrightedExamsEnabled()`; `exam-tutor` vẫn tải MP3 Google Drive kể cả khi bật cờ commercial | `src/app/api/drive-media/route.ts:18-24`; `src/lib/feature-flags.ts:17-31`; `src/app/api/exam-tutor/route.ts:766,1027` |
| **T7-08** | **P1** | Unauth OTA Write | `POST /api/exam-updates` không yêu cầu đăng nhập/Admin — ai cũng ép server tải & ghi file OTA xuống ổ đĩa | `src/app/api/exam-updates/route.ts:137-162` |
| **T7-09** | **P1** | Device Cap Bypass | `dbIsDeviceActive` fail-open khi `devices.length === 0` hoặc lỗi D1; đổi mật khẩu tạo token thiếu `did`; `user_devices.id` là PK toàn cục (không phải `(user_id, id)`) | `auth-db.server.ts:1841-1856,2028-2030`; `auth-session.server.ts:73-111`; `d1-worker/src/index.ts:431-434,1973-1983` |
| **T7-10** | **P1** | Admin 2FA Overwrite | `POST /api/admin/2fa` (`setup`/`enable`) cho phép ghi đè TOTP đang bật mà không cần mật khẩu/TOTP cũ; `disable`/`regenerate_codes` thiếu rate-limit & replay guard | `src/app/api/admin/2fa/route.ts:95-247` |
| **T7-11** | **P1** | Plaintext Secrets | Lưu plaintext `ai_keys.api_key` & `users.totp_secret`; D1 Worker `GET /api/ai-keys` trả toàn bộ raw key cho Admin Bearer JWT | `gemini-key-pool.server.ts:125,244-259`; `d1-worker/src/index.ts:550,762-770,1641-1646` |
| **T7-12** | **P1** | SSRF & `.env` Injection | `POST /api/admin/d1-config`: SSRF + `.env` newline injection (`\r\n` vào `wordnest.env`) và không khóa trên web prod; `POST /api/exam-tutor`: Loopback SSRF qua `body.localEndpoint` | `api/admin/d1-config/route.ts:34-46,74-160`; `api/exam-tutor/route.ts:904-906,1167-1190` |
| **T7-13** | **P1** | OTP Brute-Force / Race | `/api/auth/register/verify` & `/api/auth/forgot-password/reset` không có rate-limit; D1 tăng `attempts` sau `SELECT` không atomic | `api/auth/register/verify/route.ts:20-53`; `api/auth/forgot-password/reset/route.ts:10-42`; `d1-worker/src/index.ts:1906-1944` |
| **T7-14** | **P1** | Default Seed Passwords | `buildSeedUsers()` tự nạp mật khẩu cố định `admin/WordNest@2026` và `hocvien1/wordnest123` (gói `pro`) khi D1 trống kể cả ở `NODE_ENV=production` | `src/lib/auth-db.server.ts:350-407,760-788` |
| **T7-15** | **P1** | CSV Formula Injection | `buildWaitlistCsv` & export CSV Waitlist/Club Codes không escape tiền tố `=`, `+`, `-`, `@`, `\t`, `\r` (nguồn từ form public `/api/waitlist`) | `src/lib/admin-commercial.server.ts:271-278`; `AdminCommercialCockpit.tsx:329-352` |
| **T7-16** | **P1** | Email HTML Injection | `displayName` (từ request ẩn danh `register/request-otp`) & `clubName` nội suy thẳng vào HTML email Resend không escape | `src/lib/email-resend.server.ts:17,41,192,198`; `api/auth/register/request-otp/route.ts:57-62` |
| **T7-17** | **P1** | Rate-Limit Flaws | `server-cache.ts` tin `X-Real-IP`/`X-Forwarded-For` (spoof IP bypass); `auth-session.server.ts` fallback `'direct-client'` (Global DoS); toàn bộ rate-limit nằm trong RAM | `server-cache.ts:145-186`; `auth-session.server.ts:166-195`; `api-rate-limit.server.ts:13-79` |
| **T7-18** | **P1** | Public DoS / Spam | `POST /api/question-reports` không auth, không CSRF, không rate-limit, không giới hạn kích thước body → spam cạn hạn mức ghi D1 & đầy ổ đĩa | `src/app/api/question-reports/route.ts:17-65` |
| **T7-19** | **P2** | Cookie `Secure` Flag | 8 route auth/admin check `req.nextUrl.protocol === 'https:'` → tắt cờ `Secure` cho `wn_session` khi chạy sau HTTPS reverse proxy (Nginx/Cloudflare/Docker) | `api/auth/login/route.ts:87,174,182` và 7 route auth/admin |
| **T7-20** | **P2** | Loose CSP | `next.config.ts` đặt bare `https:` và `http://127.0.0.1:* http://localhost:*` trong `connect-src`, bare `https:` trong `media-src`, `'unsafe-inline'` trong `script-src` | `next.config.ts:8-22` |
| **T7-21** | **P2** | Session Secret Reuse | Thiếu `WORDNEST_SESSION_SECRET` ở production dùng chung `WORDNEST_D1_API_SECRET` & chỉ yêu cầu >= 16 ký tự (không fail-fast) | `src/lib/auth-db.server.ts:792-807`; `d1-worker/src/index.ts:168-172` |
| **T7-22** | **P2** | Sandbox Guard | `sandbox-confirm` thiếu cờ opt-in riêng (`WORDNEST_ENABLE_BILLING_SANDBOX=1`) và cho user thường tự confirm khi staging chưa gắn PayOS | `src/app/api/billing/sandbox-confirm/route.ts:15,36` |
| **T7-23** | **P2** | Enumeration & Amplif. | User enumeration ở `forgot-password/request-otp` (response + timing); OrderCode oracle (404 vs 403) & không rate-limit live polling PayOS ở `GET /api/billing/orders/[orderCode]` | `api/auth/forgot-password/request-otp/route.ts:47-87`; `api/billing/orders/[orderCode]/route.ts:17-45` |
| **T7-24** | **P3** | HTTP Semantics / Origin | `GET /api/auth/profile` ghi DB & evict device trên GET; `checkout` & `google/start` fallback `req.nextUrl.origin` khi thiếu `NEXT_PUBLIC_APP_URL` | `api/auth/profile/route.ts:25-35`; `api/billing/checkout/route.ts:30-31`; `api/auth/google/start/route.ts:8-14` |

---

## XÁC NHẬN HOÀN TẤT CHIẾN DỊCH 30 ĐỢT FIX & CHỐT GO-LIVE `WORDNEST v3.1.0` (26/12/2026)

- **Trạng thái xử lý toàn bộ 133 phát hiện (`T1-01` → `T10-14`):**
  - **P0 (Nghiêm trọng):** `26 / 26 ĐÃ ĐÓNG (0 P0 mở)`
  - **P1 (Quan trọng):** `60 / 60 ĐÃ ĐÓNG (0 P1 mở)`
  - **P2 (Trung bình):** `37 / 37 ĐÃ ĐÓNG (0 P2 mở)`
  - **P3 (Cải thiện):** `10 / 10 ĐÃ ĐÓNG (0 P3 mở)`
- **Bằng chứng tổng duyệt Pre-Launch cuối cùng (Đợt 30/30):**
  - **TypeScript Root (`npx tsc --noEmit`):** PASS (`0` lỗi)
  - **TypeScript D1 Worker (`cloudflare/d1-worker/src/index.ts`):** PASS (`0` lỗi)
  - **Syntax đa nền tảng (`electron/*.js`, `extension/*.js`, `public/sw.js`, `scripts/optimize-media-images.mjs`, `scripts/antigravity-tutor-bridge.py`):** PASS (`0` lỗi)
  - **ESLint (`npm run lint`):** PASS (`0` lỗi, `0` cảnh báo)
  - **Automated Test Suite (`npm test`):** PASS **`477 / 477` tests** (`77` suites, `0` fail, `0` skipped — tăng từ `259` baseline; phủ cả `local_file`, `cloudflare_d1` qua `node:sqlite`, HTTP Route Handlers và `Promise.all` concurrency stress)
  - **Commercial Web & Electron Build (`npm run build:commercial` & `npm run build:electron`):** PASS **100%** (`61/61` static pages, `107` client JS chunks audited, `255` third-party assets scrubbed, `COMMERCIAL CLEANLINESS: 100% PASS`, `0` leaks)
  - **Initial JS Bundle `/`:** Modern Browser **`702.5 KiB` raw / `213.4 KiB` gzip** (`0 B framer-motion` trên First Load `/`, giảm mạnh từ `996.6 KiB` raw / `303.0 KiB` gzip baseline)
  - **Playwright Live E2E (`npm run test:e2e`, Desktop `1440×900` & Mobile `390×844`):** PASS **`9 / 9` suites** (`0` page errors, `0` console errors, `0` horizontal overflow — xác minh sống Branded 404, Offline OG PNG `200`, `ETag`/`304`, Canonical + JSON-LD, Portal Modal `0px` bottom gap + `Escape`, Submit `ConfirmDialog`, FSRS v5, Dictation IME & TOEIC 450–550 grading).
- **Kết luận Sign-Off:** **ĐẠT CHUẨN GO-LIVE PRODUCTION (`WordNest v3.1.0`)**.
