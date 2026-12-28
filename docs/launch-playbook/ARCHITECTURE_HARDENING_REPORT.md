# WordNest — Báo Cáo Khảo Sát & Đánh Giá Kiến Trúc Nền Móng (Đợt 1 — 28/12/2026)

> **Phạm vi khảo sát:** Đọc trực tiếp toàn bộ mã nguồn (`src/`, `electron/`, `cloudflare/d1-worker/`, `public/sw.js`, `.github/workflows/`, `scripts/`, `tests/` — tổng `174.312` dòng mã, `59` tuyến API, `125` thành phần giao diện, `122` tệp kiểm thử). Không sửa mã nguồn trong Đợt 1.

---

## 1. Kết luận dễ hiểu: Nền móng hiện ở mức nào và có phát triển tiếp được không?

- **Đánh giá chung:** **Nền móng lõi đang ở mức KHÁ TỐT — ĐỦ SỨC phát triển thành hệ sinh thái học tiếng Anh lâu dài**, KHÔNG cần đập đi viết lại từ đầu.
- **Điểm mạnh đã xác minh trong mã nguồn:**
  - Luồng thanh toán PayOS trên Cloudflare Worker (`cloudflare/d1-worker/src/payos-routes.ts`) rất chắc chắn (xác thực chữ ký hằng thời gian, xử lý atomic 1 lô chống cộng dồn 2 lần, có Cron 5 phút đối soát đơn treo).
  - Ranh giới bảo vệ kho đề trả phí & đóng gói thương mại (`src/proxy.ts`, `scripts/verify-commercial-clean.mjs`, `scripts/verify-client-bundle-clean.mjs`, `electron/offline-sealer-bridge.js`) làm bài bản.
  - Bộ lọc che thông tin nhạy cảm (`src/lib/observability-core.ts`) và bộ kiểm định nội dung TOEIC (`scripts/verify-toeic-validity.mjs`) đã hoàn thiện (`0/24` lỗi thống kê, `2.400/2.400` dẫn chứng chuẩn, `12/12` file MP3 đạt chuẩn `<= 44:00`).
- **Nhưng còn những vết nứt nền móng NGHIÊM TRỌNG cần vá NGAY trước khi mở rộng sang Giáo viên/CLB, IELTS và hàng nghìn người học:**
  1. **Mất/ghi đè dữ liệu trên máy người dùng khi khởi động:** App Desktop mở khóa phân vùng tài khoản nhưng quên nạp lại kho Zustand (`rehydrate`), và bản Web có thể chạy đồng bộ server trước khi IndexedDB kịp tải xong.
  2. **Phân hệ Giáo viên & CLB đang gãy trên môi trường Cloud D1:** D1 chặn vai trò `teacher`/`club_leader` ngay từ bảng `users` & xác thực JWT; dữ liệu lớp học mới lưu ở file JSON cục bộ không có khóa chống ghi đè, còn cho gắn nhầm tài khoản người khác theo email (IDOR) và tự tạo gói `club` vĩnh viễn.
  3. **Kẽ hở bảo vệ chi phí AI & hạn mức gói miễn phí:** Proxy AI trên Worker cho phép người dùng tự gửi `quotaScope: "util"` để gọi model nặng `gemini-3.5-flash`; Worker `PUT /public/progress` chưa kiểm trần 100 từ FSRS của gói Free; Custom Question Bank chưa khóa `mini_listening` & giới hạn chống quét cho gói Free.
  4. **Chấm TOEIC Speaking & Writing bị lệch thang IELTS 9.0** (do giao diện chưa gửi `promptId`/`track`).
  5. **Vận hành lâu dài:** D1 chưa có dọn dẹp tự động các bảng log/OTP/dedup; nút duyệt đơn tay Admin (Mode A) bị chặn trên Web production; `build.yml` phát hành bản nháp công khai trước khi build xong.

---

## 2. Bản đồ các thành phần và đường đi dữ liệu

```text
[Trình duyệt Web/PWA] hoặc [App Desktop Electron (preload + ipc-storage + offline-sealer-bridge)]
        │
        ├─ Lưu cục bộ: Zustand (IndexedDB trên Web / users/<uidHash>/storage/*.json trên Desktop)
        │              + Service Worker (public/sw.js) + Hàng đợi offline (offline-sync-queue.ts)
        ▼
[Máy chủ Next.js 16 — 59 API Routes + Proxy chặn tài sản tĩnh (src/proxy.ts)]
        ├─ Xác thực & Đồng bộ: /api/auth/* -> src/lib/auth/*
        ├─ Kho đề & Chấm bài: /api/exam-catalog, /api/exam-pack-asset, /api/exams/[id]/grade, /api/exam-explanations
        ├─ Tự lắp đề: /api/custom-exam/assemble -> src/lib/custom-question-bank.server.ts
        ├─ Gia sư Cô My & S&W: /api/exam-tutor, /api/tutor-companion, /api/tutor-tts, /api/ai-coach
        ├─ Giáo viên & CLB: /api/teacher/classes/* -> src/lib/teacher-portal-db.server.ts (hiện còn JSON cục bộ!)
        ├─ Thanh toán & Quản trị: /api/billing/*, /api/admin/* -> src/lib/payos.server.ts, commercial-db.server.ts
        ▼
[Cloudflare Worker (cloudflare/d1-worker/src/*) — Cổng dữ liệu & Bảo vệ khóa thật]
        ├─ Cloudflare D1 (SQLite): users, user_progress (1 JSON blob <= 900KB), user_devices, orders,
        │                          subscriptions, coupons, coupon_redemptions, quota_counters, ai_usage_logs...
        ├─ Cloudflare R2: bucket công khai (wordnest-media) + bucket riêng tư (wordnest-exam-assets-private)
        ├─ Cron 5 phút (cron.ts): đối soát PayOS + dọn bảng tạm
        └─ Dịch vụ ngoài: PayOS VietQR, Google Gemini API, Resend Email, Google OAuth, Sentry/PostHog
```

---

## 3. Bảng đánh giá theo từng mảng

| Mảng kiến trúc | Mức độ | Độ tin cậy | Căn cứ xác minh chính |
| :--- | :---: | :---: | :--- |
| **1. Giao diện & kiến trúc tổng thể** | `Cần cải thiện` | Cao (xác minh mã) | Cấu trúc App Router rõ ràng, nhưng có 10+ tệp phình lớn >1.500 dòng (`SpeakingWritingStudio.tsx`, `useCloudAuthSync.ts`, `auth-storage.server.ts`, `drive-exam-catalog.ts`). |
| **2. Đăng nhập, phân quyền & ranh giới dữ liệu** | `Rủi ro cao` | Cao (xác minh mã) | Auth học viên/admin tốt, nhưng `teacher`/`club_leader` bị chặn trên D1 (`schema.sql:14`, `helpers.ts:885,1002`), Teacher Portal có IDOR email & tự cấp gói `club` (`teacher-portal-db.server.ts:268-337`), Custom Bank & Worker progress thiếu khóa Free. |
| **3. Lưu trữ, đồng bộ, sao lưu & phục hồi** | `Rủi ro cao` | Cao (xác minh mã) | Cơ chế CAS + tombstones thiết kế tốt, nhưng có 2 lỗi P0 lúc mở app (Desktop thiếu `rehydrate()` ở `useCloudAuthSync.ts:865-876`; Web thiếu chờ `hydrated` ở `:1088-1128`), blob 900KB chứa mảng không giới hạn. |
| **4. Mất mạng, lỗi dịch vụ & chống gửi trùng** | `Cần cải thiện` | Cao (xác minh mã) | `dedupeExamHistoryByAttemptId` viết sẵn nhưng chưa gọi (`examSlice.ts:18`); pending mutations không tự đẩy khi reload online; BroadcastChannel gây đồng bộ trùng đa tab. |
| **5. Bảo mật, khóa bí mật, rate limit & webhook** | `Cần cải thiện` | Cao (xác minh mã) | PayOS Worker webhook & Electron sealer rất tốt; nhưng Worker `/public/ai/gemini` chưa khóa model theo `quotaScope`; rate limit trên Next.js Web còn nằm trên RAM từng instance. |
| **6. AI Cô My, nội dung & kiểm soát chi phí** | `Cần cải thiện` | Cao (xác minh mã) | Kho 24 đề TOEIC & 12 MP3 đạt 100% kiểm định; nhưng `SpeakingWritingStudio` chấm TOEIC theo thang IELTS, `tutor-tts` trừ quota trước khi kiểm cache, và khóa cứng chặt vào định dạng REST của Gemini ở 8 tuyến API. |
| **7. Kiểm thử, giám sát lỗi & phát hành/rollback** | `Cần cải thiện` | Cao (xác minh mã) | 122 tệp test (671/671 pass), nhưng `e2e-verify.mjs` còn gán cứng đáp án cũ, `OBSERVABILITY_RELEASE` kẹt ở `3.1.0`, `build.yml` mở release công khai trước khi build xong, OTA chưa gắn mã băm `sha256`. |
| **8. Điểm nghẽn khi tăng trưởng người dùng/lớp học** | `Cần cải thiện` | Cao (xác minh mã) | D1 `cron.ts` chưa dọn 5 bảng vận hành phình dần; `user_progress` gom mọi thứ vào 1 JSON 900KB; Admin export tải toàn bộ DB vào RAM 1 lần. |
| **9. Khả năng mở rộng đa lộ trình (IELTS / Giao tiếp / Lớp học)** | `Cần cải thiện` | Cao (xác minh mã) | Kiểu dữ liệu `src/types/exam.ts` & `register-approved-exam.mjs` gắn chặt TOEIC; danh sách bài giao ở `TeacherClubPortal.tsx` gán cứng 7 đề. |
| **10. Vận hành môi trường thật (Cloudflare / PayOS / Resend / Ký số)** | `Chưa xác minh` | Trung bình | Chưa kết nối tên miền/tài khoản dịch vụ thật trong đợt khảo sát này. |

---

## 4. Top 10 rủi ro lớn nhất (xếp theo ảnh hưởng thực tế)

| # | Mức | Rủi ro & Bằng chứng mã nguồn | Tác động thực tế | Cách giảm rủi ro |
| :---: | :---: | :--- | :--- | :--- |
| **1** | **P0** | **Desktop mở khóa phân vùng nhưng không nạp lại Zustand** (`electron/ipc-storage.js:67,323` + `src/components/shell/useCloudAuthSync.ts:861-876`) | Mở app offline thấy trống dữ liệu; bấm 1 thao tác có thể ghi đè mất dữ liệu thật trên ổ đĩa. | Gọi `await useWordNestStore.persist.rehydrate()` ngay sau `setActivePartition` trong `runWithRemoteGuard`. |
| **2** | **P0** | **Web/PWA chạy đồng bộ trước khi IndexedDB kịp tải xong** (`src/lib/storage-adapter.ts:376,439` + `src/components/shell/useCloudAuthSync.ts:1088-1128`) | Tiến độ học offline cục bộ có thể bị dữ liệu cũ từ server ghi đè mất. | Đợi `hydrated === true` / `persist.hasHydrated()` rồi mới chạy `hydrateUserProgressFromDb`. |
| **3** | **P0** | **D1 Worker chặn vai trò `teacher`/`club_leader`** (`cloudflare/d1-worker/schema.sql:14`, `src/types.ts:83`, `src/helpers.ts:885,1002`) | Giáo viên & chủ nhiệm CLB không đăng nhập/dùng được trên Cloud D1 production. | Thêm migration `0005_expand_user_roles.sql`, đồng bộ `SharedUserRole` từ `shared-auth-core.ts`. |
| **4** | **P0** | **Teacher Portal lưu JSON cục bộ không khóa + IDOR email + tự cấp gói `club` vô hạn** (`src/lib/teacher-portal-db.server.ts:137-469`) | Mất lớp khi deploy serverless, lộ thống kê học viên lạ qua email, và tạo gói trả phí miễn phí vô hạn. | Bọc `withPerFileLock`, cấm tự gắn tài khoản có sẵn qua email (chỉ nhận khi học viên tự tham gia bằng mã), khóa cấp gói & mật khẩu tạm mạnh CSPRNG, rate limit mã lớp. |
| **5** | **P0** | **Worker `/public/ai/gemini` cho phép tự chọn `quotaScope: "util"` để gọi model nặng `gemini-3.5-flash`** (`cloudflare/d1-worker/src/ai-routes.ts:108-129`, `shared-entitlements-core.ts:44-90`) | Tài khoản Free/Tự Học có thể lách trần 3 lượt Cô My/ngày lên 15–80 lượt/ngày bằng model đắt tiền, gây cháy quỹ AI. | Khóa cứng `util` chỉ được gọi model nhẹ (`GEMINI_FAST_MODELS`) + trần `maxOutputTokens`, dùng SSOT từ `src/lib/ai-models.ts`. |
| **6** | **P1** | **Vượt hạn mức gói Free qua Worker `PUT /public/progress` & Custom Bank** (`cloudflare/d1-worker/src/public-routes.ts:71-257`, `src/app/api/custom-exam/assemble/route.ts:52-93`, `src/app/api/exams/[id]/grade/route.ts:115-298`) | Tài khoản Free có thể lưu vô hạn từ FSRS và quét sạch 373 câu + 50 bài nghe trả phí. | Bổ sung kiểm trần FSRS/bài nghe trên Worker `PUT /public/progress`, chặn `mini_listening` & giới hạn chống quét cho Free. |
| **7** | **P1** | **Nút Admin duyệt đơn tay Mode A lỗi trên Web Production & Logout Desktop không dọn OTA server-side** (`src/app/api/admin/commercial/orders/manual-activate/route.ts:31`, `src/app/api/auth/logout/route.ts:27-34`) | Admin không cứu được đơn chuyển nhầm nội dung trên Web; đăng xuất Desktop có thể để sót gói đề trả phí trên ổ đĩa. | Thêm tuyến Admin Worker `manual-fulfill` 1-batch atomic; trích `uid` đúng từ cache/token để dọn OTA khi logout. |
| **8** | **P1** | **Lệch đồng bộ & trùng lặp luồng học cốt lõi** (`examSlice.ts:18`, `useCloudAuthSync.ts:729,1206`, `useWordNestStore.ts:308`, `public/sw.js:17-34`) | Ghi trùng bài thi khi có mạng lại, mất đồng bộ offline sau reload, bão đồng bộ đa tab, chạm trần 900KB không tự gọn được, SW đẩy nhầm JS bundle. | Gọi `dedupeExamHistoryByAttemptId`, tự đẩy pending mutations lúc khởi động, chống vòng lặp BroadcastChannel, tự gọn payload + báo lỗi 413 rõ, tách cache tĩnh SW. |
| **9** | **P1** | **Chấm TOEIC S&W sai thang IELTS 9.0 + TTS trừ quota khi trúng cache + AI routes lặp 4× khi Worker 429** (`SpeakingWritingStudio.tsx:814-901`, `tutor-companion/route.ts:835-1025`, `tutor-tts/route.ts:366-388`) | Chấm sai điểm/rubric TOEIC S&W, trừ oan quota giọng Aoede khi trúng cache, tăng tải dư khi hết lượt. | Gửi `promptId`/`track` & tách rubric TOEIC vs IELTS; kiểm cache TTS trước khi trừ quota; dừng sớm khi Worker 429 `quotaExceeded`. |
| **10** | **P1** | **Vận hành dài hạn: D1 phình bảng log/OTP, release không phải draft, OTA thiếu `sha256`, tag Sentry cũ `3.1.0`, E2E kẹt đáp án cũ** (`cron.ts:8-21`, `build.yml:22-78`, `publish-exam-pack.mjs:63`, `observability-core.ts:9`, `e2e-verify.mjs:593`) | D1 phình dữ liệu theo thời gian, có thể tung release lỗi nửa vời, khó truy vết lỗi thật trên v3.2.0. | Thêm dọn bảng định kỳ trong `cron.ts`, đổi `build.yml` sang draft->publish, gắn `sha256` OTA, đồng bộ version observability, sửa `e2e-verify.mjs` đọc đáp án động. |

---

## 5. Những điều CHỈ môi trường thật hoặc tài khoản dịch vụ mới xác minh được

1. **Hạ tầng Cloudflare thật:** Chạy migration thật (`0002`→`0005`) lên D1 production, bật Cloudflare R2 & đẩy 19 file công khai + 160 file trả phí riêng tư, kiểm khớp bí mật `WORDNEST_SESSION_SECRET === Worker SESSION_SECRET`, đo thực tế giới hạn `wrangler d1 export` (D9).
2. **Thanh toán PayOS thật:** Xác minh PayOS chấp nhận `returnUrl`/`cancelUrl` trên `workers.dev` (hay cần domain riêng `api.wordnest.vn`), test sống chuyển thật 2.000đ kiểm webhook + mở gói + biên lai Resend.
3. **Dịch vụ bên thứ ba thật:** Resend xác thực DNS tên miền `wordnest.vn`, Google OAuth callback domain thật, hạn mức thực tế Gemini API keys, cảnh báo Sentry/PostHog live.
4. **Hệ điều hành thật cho bản Desktop:** Test chạy thực tế bộ cài `.exe`/`.dmg`, khóa hệ thống Windows/macOS Keychain và chứng chỉ ký số (khi mở rộng bản Desktop).

---

## 6. Chương trình 5 Phiên Củ Cố Tự Động (chạy ngay sau Đợt 1)

| Phiên | Trọng tâm | Chạy | Ranh giới tệp chính | Cách xác nhận hoàn thành |
| :---: | :--- | :---: | :--- | :--- |
| **Phiên A** | An toàn dữ liệu, phân quyền D1 4 vai trò, khóa AI proxy `util`, Teacher Portal, Custom Bank & Admin manual-fulfill | Song song với B | `cloudflare/d1-worker/*` (trừ `cron.ts`), `src/lib/ai-models.ts`, `teacher-portal-db.server.ts`, `api/teacher/*`, `api/custom-exam/*`, `api/exams/[id]/grade`, `api/auth/logout`, `api/admin/.../manual-activate`, `api/billing/orders/*`, `commercial-db.server.ts` | `tsc`, `lint`, bộ test auth/worker/payos/commercial/teacher pass |
| **Phiên B** | Ổn định luồng học cốt lõi: Desktop rehydrate, Web hydration race, dedupe bài thi, đẩy offline lúc mở app, chống bão đa tab, gọn payload 900KB & tách cache SW | Song song với A | `useCloudAuthSync.ts`, `useWordNestStore.ts`, `examSlice.ts`, `exam-grading-client.ts`, `sync-merge.ts`, `exam-draft-storage.ts`, `public/sw.js` | `tsc`, `lint`, bộ test sync/offline/isolation/sw pass |
| **Phiên C** | Chuẩn hóa AI & S&W đa lộ trình (rubric TOEIC vs IELTS, cache TTS trước quota, dừng sớm 429) + sửa `e2e-verify.mjs` & viết bộ test bảo vệ toàn bộ Phiên A–D | Song song với D, E | `SpeakingWritingStudio.tsx`, `api/tutor-companion`, `api/tutor-tts`, `api/ai-coach`, `api/tutor-stt`, `api/lookup`, `telemetry.server.ts`, `scripts/e2e-verify.mjs`, `tests/arch-hardening-foundation.test.ts` | `tsc`, `lint`, `npm test`, `npm run test:e2e` 9/9 pass |
| **Phiên D** | Vận hành & phát hành: dọn bảng D1 trong `cron.ts`, đồng bộ version Sentry + gắn `captureServerError`, `build.yml` draft→publish, `ci.yml` gates & OTA `sha256` | Song song với C, E | `cloudflare/d1-worker/src/cron.ts`, `observability-core.ts`, `next.config.ts`, `api/auth/progress`, `api/billing/reconcile`, `.github/workflows/*`, `scripts/publish-exam-pack.mjs` | `tsc`, `lint`, `verify:commercial`, `verify:bundle`, `build:commercial` pass |
| **Phiên E** | Sẵn sàng mở rộng đa lộ trình: nới lỏng kiểu `src/types/exam.ts`, tải động danh sách đề giao bài ở `TeacherClubPortal.tsx`, bảo vệ parity `register-approved-exam.mjs` | Song song với C, D | `src/types/exam.ts`, `src/components/TeacherClubPortal.tsx`, `scripts/register-approved-exam.mjs` | `tsc`, `lint`, `npm test` 100% pass |
