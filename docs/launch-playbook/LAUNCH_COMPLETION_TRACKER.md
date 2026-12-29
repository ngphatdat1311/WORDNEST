# WordNest Launch Completion Tracker — v3.4.0 (29/12/2026)

> **Phiên bản mã nguồn hiện tại:** `v3.4.0` · **Tên miền chính thức:** `wordnest.io.vn` (`media.wordnest.io.vn`, `api.wordnest.io.vn`) · **Bảng giá & Hạn mức SSOT:** Phương án 1 (`shared-payos-core.ts` & `shared-entitlements-core.ts`) · **Backup rollback:** `backup/pre-wave2b`.

## 1. Hạng Mục Kỹ Thuật & Nội Dung Trong Mã Nguồn (Engineering — Đã Hoàn Tất)

| Đợt | Hạng mục | Trạng thái | Kết quả kiểm chứng |
| :--- | :--- | :---: | :--- |
| **Phase 1** | Thu gom 9 worktree về 1 thư mục `WORDNEST`, xóa nhánh tạm, backup tài liệu nháp | `DONE` | 1 workspace gọn sạch, giải phóng ~9,4 GB, giữ nguyên `.env*` cục bộ |
| **Phase 2A** | Chuẩn hóa 2.400/2.400 `evidenceQuote` nguyên văn tiếng Anh & lời giải tĩnh 4 lớp cho 12 bộ đề TOEIC | `DONE` | `verify-toeic-validity --strict` PASS 2.400/2.400 câu |
| **Phase 2B** | Chuẩn bị đủ 12 `drafts/*-lc-script.json` & trộn phân bố đáp án `A/B/C/D` tự nhiên chuẩn ETS cho 24/24 đề | `DONE` | `24/24` đề PASS phân bố đáp án (0/24 cảnh báo) |
| **Phase 2C** | Build lại Audio MP3 4 giọng (US/UK/AU/CA) + Transcript mốc từng giây cho 12/12 đề LC (`<= 44:00`) | `DONE` | `12/12` file Audio + Transcript khớp từng giây (`<= 2640s`) |
| **Phase 3** | Khóa sạch bản quyền (`COMMERCIAL_BUILD=true`), tách 2 kho R2 Public/Private, D1 migrations `0002`–`0011`, `preflight:prod`, `verify:commercial`, `verify:bundle` | `DONE` | 0 đề bản quyền ngoài & 0 đáp án lộ trong client JS bundle; `npm run preflight:prod` PASS |
| **Phase 4 (v3.4.0 Hardening)** | Chốt & đồng bộ **Phương án 1** (`Pro 69k/th · 179k/3th · Học kỳ 149k/4th`; `Pro 300 text / 80 Aoede / 10 S&W`), tên miền `wordnest.io.vn`, hardening bảo mật auth/billing/sync/Worker, thêm `GET /api/health`, đồng bộ toàn bộ Launch Playbooks & Monitoring/DR Runbook | `DONE` | `npx tsc --noEmit`, `npm run lint`, toàn bộ unit tests & `tests/s03-health-and-docs.test.ts` PASS |

## 2. Danh Sách Việc Go-Live Ngoài Mã Nguồn (Chờ Chủ Dự Án Thao Tác Trực Tiếp)

> Các bước dưới đây thuộc tài khoản/hạ tầng thật đứng tên Chủ dự án (AI không tự ý chạm tài khoản bên ngoài). Chi tiết từng nút bấm nằm trong `docs/launch-playbook/FOUNDER_LAUNCH_HANDBOOK.md` và `docs/launch-playbook/ENV_PRODUCTION_TEMPLATE.md`.

| STT | Hạng mục Go-Live thực tế | Trạng thái | Phụ thuộc / Ghi chú |
| :---: | :--- | :---: | :--- |
| **1** | Trỏ DNS `wordnest.io.vn`, `media.wordnest.io.vn`, `api.wordnest.io.vn` trên Cloudflare | `OWNER_ACTION` | Theo Phần 1 — Bước 1 của `FOUNDER_LAUNCH_HANDBOOK.md` |
| **2** | Tạo Cloudflare D1 `wordnest-db`, điền `database_id` vào `wrangler.toml`, mở binding `EXAM_ASSETS`, chạy `schema.sql` (hoặc migrations `0002`→`0011`) & đẩy media lên 2 bucket R2 (`npm run upload:r2:all`) | `OWNER_ACTION` | Theo Phần 1 — Bước 2 |
| **3** | Nạp đủ 13 Worker secrets bắt buộc (`WORKER_SECRET`, `SESSION_SECRET`, `SECRETS_ENC_KEY`, `CRON_SECRET`, `APP_ORIGIN`, `APP_RECONCILE_URL`, `PAYOS_*`, `PAYOS_RETURN_BASE_URL`, `RESEND_API_KEY`, `WORDNEST_EMAIL_FROM`, `GEMINI_API_KEY`) & chạy `wrangler deploy` | `OWNER_ACTION` | Đối chiếu bảng trong `ENV_PRODUCTION_TEMPLATE.md` |
| **4** | Xác thực DNS **SPF / DKIM / DMARC** cho `wordnest.io.vn` trên Resend + tạo Google OAuth Client (`https://wordnest.io.vn/api/auth/google/callback`) + gắn Webhook PayOS | `OWNER_ACTION` | Theo Phần 1 — Bước 3 & Phần 4 mục 4 |
| **5** | Deploy Production Web trên Vercel/VPS với `COMMERCIAL_BUILD=true` & `NEXT_PUBLIC_COMMERCIAL_BUILD=true`, xác nhận `https://wordnest.io.vn/api/health` trả `200 OK` | `OWNER_ACTION` | Theo Phần 1 — Bước 4 |
| **6** | Chạy bài **Test sống 2.000đ PayOS thật** rồi đặt `WORDNEST_ENABLE_2K_TEST_SKU=0` | `OWNER_ACTION` | Theo Phần 1 — Bước 5 |
| **7** | Cài Uptime monitor (`/api/health` + Worker `/health`), Sentry Free, PostHog Free & **đặt trần chi tiêu cứng Google Cloud Billing** trước ngày tăng giá Aoede **01/01/2027** | `OWNER_ACTION` | Theo Phần 4 — mục 1, 2, 3 |
| **8** | Chủ dự án xác nhận mức giảm cụ thể của **mã Early-Bird Founders** trên nền giá Phương án 1 (`149k` Tự Học / `69k` Pro) trước khi phát mã cho đợt Soft Launch `30/01/2027` | `OWNER_DECISION` | Xem lưu ý tại `MASTER_AI_BRIEF.md` mục 1 |
