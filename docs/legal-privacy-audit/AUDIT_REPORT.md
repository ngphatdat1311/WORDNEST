# Báo Cáo Kiểm Toán Toàn Diện: Quyền Riêng Tư · Bản Quyền · Pháp Lý TMĐT · Bảo Mật (WordNest)

- **Ngày kiểm toán:** 31/12/2026
- **Người điều phối (Orchestrator):** Quản lý Dự án & Review Độc lập
- **Phương pháp:** 4 chuyên gia kiểm toán Chỉ-Đọc (Read-only) đối chiếu trực tiếp mã nguồn thật với:
  - Luật Bảo vệ Dữ liệu Cá nhân số 91/2025/QH15 (hiệu lực 01/01/2026) & Nghị định 13/2023/NĐ-CP
  - Nghị định 52/2013/NĐ-CP, Nghị định 85/2021/NĐ-CP (TMĐT) & Luật Bảo vệ Quyền lợi Người tiêu dùng 2023
  - Luật Sở hữu Trí tuệ Việt Nam (sửa đổi 2022) & Nghị định 17/2023/NĐ-CP
  - Chuẩn Bảo mật Ứng dụng Web/Cloud/Electron (OWASP & Defense-in-Depth)

---

## 1. Bức Tranh Tổng Quan (30 Phát Hiện Đã Xác Minh Bằng Code Thật)

| Mức độ | Số lượng | Ý nghĩa |
| :---: | :---: | :--- |
| **P0 — Khẩn cấp (Đỏ)** | **6** | Rủi ro pháp lý / bản quyền trực tiếp; **bắt buộc đóng trước khi bán thương mại rộng rãi** |
| **P1 — Quan trọng (Cam)** | **11** | Mâu thuẫn giữa văn bản pháp lý và code chạy thật, hoặc thiếu nghĩa vụ luật định quan trọng |
| **P2 — Nên làm (Vàng)** | **10** | Gia cố phòng thủ chiều sâu, UX thanh toán, bảo mật headers/Electron & quy tắc thương hiệu |
| **P3 — Tối ưu (Xám)** | **3** | Tinh chỉnh chi tiết kỹ thuật & giấy phép mã nguồn |

> **Điểm nền tảng đã làm rất tốt:** Giá 3 gói trả phí, giới hạn thiết bị (`2/3`), hạn mức Cô My, khóa tài sản đề trả phí ở `src/proxy.ts`, Security Headers ở `next.config.ts`, Electron `contextIsolation`/`sandbox`/`safeStorage`, và Service Worker không cache `/api/*` đều đạt chuẩn cao.

---

## 2. Nhóm P0 — Khẩn Cấp (6 Hạng Mục Bắt Buộc Xử Lý)

| Mã | Mảng | Vấn đề thực tế trong code | Vị trí chính |
| :--- | :--- | :--- | :--- |
| **COPY-01** | Bản quyền | Đang lưu tĩnh & đóng gói vào Electron **lời bài hát bản quyền** (Queen, Dua Lipa, Ed Sheeran), MrBeast và **11 TED Talks (CC BY-NC-ND 4.0 cấm thương mại)** | `src/lib/curated-lessons-meta.ts`, `public/lessons/*.json`, `scripts/after-pack.cjs` |
| **PRIV-01** | Quyền riêng tư | Thiếu hoàn toàn **checkbox đồng ý (không tick sẵn)** & lưu dấu thời gian chấp thuận khi đăng ký (OTP / Google OAuth), thanh toán và Waitlist | `RegisterOtpForm.tsx`, `LoginPasswordForm.tsx`, `BillingCheckoutModal.tsx`, `EarlyBirdWaitlistCard.tsx` |
| **PRIV-02** | Quyền riêng tư | Cam kết xóa dữ liệu trong 48h nhưng **không có nút tự xóa tài khoản**, Admin bị chặn `409` nếu user có đơn hàng/lớp học, và khi xóa vẫn **sót PII ở 6 bảng** (`ai_usage_logs`, `question_feedback`, `waitlist`, `email_otps`, `audit_logs`, `teacher_class_members`) | `AccountProfileModal.tsx`, `cloudflare/d1-worker/src/admin-routes.ts:584-656` |
| **PRIV-03** | Quyền riêng tư | Chính sách bảo mật thiếu các mục bắt buộc theo **Luật 91/2025/QH15 & NĐ 13/2023**: phân loại dữ liệu cơ bản/nhạy cảm, thời hạn lưu trữ, chuyển dữ liệu xuyên biên giới, bảo vệ người dưới 16 tuổi, thông tin DPO | `src/app/chinh-sach-bao-mat/page.tsx`, `src/lib/app-config.ts` |
| **LEGAL-01** | Pháp lý TMĐT | Thông tin đơn vị vận hành đang dùng giá trị mẫu (`Nhóm Phát Triển...`, `Quận 1`, không có SĐT, không có MST/ĐKKD, chưa có vị trí liên kết Thông báo Bộ Công Thương) | `src/lib/app-config.ts:31-41`, `MarketingChrome.tsx`, 3 trang pháp lý |
| **LEGAL-02** | Pháp lý TMĐT | Modal thanh toán PayOS thiếu **khung tóm tắt đơn hàng (số ngày thực cấp, không tự gia hạn, tổng tiền cuối)** và **checkbox đồng ý Điều khoản & Hoàn tiền** trước khi tạo mã VietQR | `src/components/BillingCheckoutModal.tsx:1399-1544` |

---

## 3. Nhóm P1 — Quan Trọng (11 Hạng Mục)

| Mã | Mảng | Vấn đề thực tế trong code | Vị trí chính |
| :--- | :--- | :--- | :--- |
| **COPY-02** | Bản quyền | Lọt chuỗi `"ETS 2026"` & `"(chuẩn ETS)"` vào Client Bundle / `exams-manifest.json`; bộ lọc `verify-commercial-clean.mjs` chưa bắt 2 mẫu này | `exam-catalog.ts:640`, `exam-catalog-version.ts`, `exams-manifest.json`, `verify-commercial-clean.mjs` |
| **COPY-03** | Nhãn hiệu | Thiếu **Tuyên bố miễn trừ nhãn hiệu** cho `TOEIC®` (ETS), `IELTS®`, `YouTube™`, `Google Gemini™`, `PayOS` ở `/dieu-khoan` và Footer | `dieu-khoan/page.tsx`, `MarketingChrome.tsx` |
| **COPY-04** | Bản quyền UGC | Tính năng YouTube Dictation chưa có điều khoản miễn trừ & nhắc nhở trách nhiệm bản quyền của người dùng khi dán link YouTube / tải MP3-SRT | `DictationView.tsx`, `AudioUploadModal.tsx`, `dieu-khoan/page.tsx` |
| **COPY-05** | Sở hữu trí tuệ | Thiếu quy trình **Báo cáo & Gỡ bỏ vi phạm bản quyền (DMCA / Notice & Takedown)** theo Luật SHTT 2022 và thiếu điều khoản cấm reverse-engineer / huấn luyện AI | `dieu-khoan/page.tsx:56-77` |
| **PRIV-04** | Quyền riêng tư | Chưa công bố 5 bên thứ ba nhận dữ liệu (Vercel, Resend, Google OAuth, Sentry, PostHog) + dữ liệu ghi âm giọng nói (`tutor-stt`) & tin nhắn chat | `chinh-sach-bao-mat/page.tsx`, `observability.client.ts` |
| **PRIV-05** | Quyền riêng tư | Cổng Giáo viên import CSV thiếu checkbox cam kết giáo viên có quyền hợp lệ cung cấp Email/MSSV sinh viên; lưu vĩnh viễn PII học viên cũ và dán tên+MSSV người cũ vào `reallocatedFrom` | `TeacherClubPortal.tsx`, `teacher-portal-db.server.ts:754`, `teacher-routes.ts` |
| **PRIV-06** | Quyền riêng tư | Chính sách bảo mật cam kết học viên tự xuất dữ liệu JSON bất cứ lúc nào nhưng `AccountProfileModal` chưa có nút & API xuất dữ liệu | `chinh-sach-bao-mat/page.tsx:66`, `AccountProfileModal.tsx` |
| **LEGAL-03** | Pháp lý TMĐT | **Mâu thuẫn chính sách vs code:** Code không cộng dồn ngày cũ khi đổi sang hạng gói khác (`PA3/BE-04`), nhưng trang `/chinh-sach-hoan-tien` và `/dieu-khoan` chưa công bố quy tắc này | `chinh-sach-hoan-tien/page.tsx:51`, `shared-payos-core.ts:195-212` |
| **LEGAL-04** | Pháp lý TMĐT | Quảng cáo `"Không giới hạn Nghe chép video"` nhưng code chặn cứng hạn mức AI YouTube (`1/2/5/3 lượt/ngày`) và AI tiện ích (`15/40/150/100 lượt/ngày`) | `billing-catalog.ts:261`, `dieu-khoan/page.tsx:59`, `shared-entitlements-core.ts:48-62` |
| **LEGAL-05** | Pháp lý TMĐT | Quảng cáo `"Hóa đơn VAT"` khi chưa có pháp nhân/MST công ty; email biên lai âm thầm bỏ qua nếu lỗi Resend và thiếu lịch sử đơn hàng/biên lai trong tài khoản | `PricingInteractive.tsx:490`, `billing-catalog.ts:84`, `payos-shared.ts` |
| **LEGAL-06** | Pháp lý TMĐT | Tiêu đề `"Hoàn tiền 100% trong 7 ngày đầu"` mâu thuẫn với điều kiện thực tế và bỏ trống tiêu chí hoàn tiền cho gói **Tự Học (1 năm)** & **Pro 3 tháng** | `chinh-sach-hoan-tien/page.tsx:64-65,96`, `bang-gia/page.tsx:114` |

---

## 4. Nhóm P2–P3 — Củng Cố Chiều Sâu & Kỹ Thuật (13 Hạng Mục)

| Mã | Mức | Tóm tắt | Vị trí chính |
| :--- | :---: | :--- | :--- |
| **COPY-06** | P2 | `build:electron` chưa chạy `verify:bundle`; `embedded-server.js` nên ép cứng `COMMERCIAL_BUILD=true` khi `app.isPackaged` | `package.json:15`, `electron/embedded-server.js`, `scripts/prepare-electron.mjs` |
| **COPY-07** | P2 | Offline Coach & `AntigravityConnectionModal` còn dùng chữ `"Gemini API Key miễn phí"` (mâu thuẫn gói Free không dùng khóa cá nhân) | `src/lib/exam-catalog.ts:631-647`, `AntigravityConnectionModal.tsx` |
| **LEGAL-07** | P2 | Chưa công bố thời hạn QR (15p) / tự hủy đơn treo (72h) & hướng dẫn chuyển khoản nhầm sau khi hết hạn | `chinh-sach-hoan-tien/page.tsx`, `BillingCheckoutModal.tsx` |
| **LEGAL-08** | P2 | Miễn trừ trách nhiệm AI Cô My cần bao phủ sai sót giải thích (hallucination) & không cam kết điểm thi thật | `dieu-khoan/page.tsx:68`, khung chat Cô My |
| **LEGAL-09** | P2 | Bổ sung cam kết bảo lưu dữ liệu khi hết hạn gói, Luật áp dụng & Giải quyết tranh chấp (NĐ 52/2013), thống nhất SLA phản hồi | `dieu-khoan/page.tsx`, `chinh-sach-hoan-tien/page.tsx`, `app-config.ts` |
| **PRIV-07** | P2 | Cổng Giáo viên xuất file CSV chứa mật khẩu tạm plaintext cần cảnh báo xóa file sau khi bàn giao & nút ẩn nhanh | `src/components/TeacherClubPortal.tsx:387-409` |
| **SEC-A01** | P2 | Thu hẹp CSP `connect-src` trong `next.config.ts:39` (bỏ `https://*.supabase.co` thừa nếu không sử dụng) | `next.config.ts:39` |
| **SEC-A02** | P2 | Bổ sung `Cache-Control: no-store` & `Strict-Transport-Security` mặc định trên phản hồi JSON của Cloudflare Worker | `cloudflare/d1-worker/src/helpers.ts:116` |
| **SEC-A03** | P2 | Không in trực tiếp `sent.error` ra `console.error` ở `forgot-password/request-otp/route.ts:108` (tránh lộ chi tiết nhà cung cấp email/PII) | `src/app/api/auth/forgot-password/request-otp/route.ts:108` |
| **LEGAL-10** | P3 | Thêm ghi chú đồng ý bảo mật ở form Waitlist & Báo giá B2B | `EarlyBirdWaitlistCard.tsx`, `PricingInteractive.tsx` |
| **PRIV-08** | P3 | Sửa mô tả thuật toán băm mật khẩu từ `scrypt` thành `scrypt / PBKDF2` cho khớp Cloudflare Worker | `src/app/chinh-sach-bao-mat/page.tsx:43` |
| **COPY-08** | P3 | Đổi `"license": "MIT"` thành `"license": "UNLICENSED"` trong `package.json:7` để bảo vệ mã nguồn thương mại | `package.json:7` |
| **SEC-A04** | P3 | Ghi nhận `'unsafe-inline'` trong CSP `script-src` (đặc thù Next.js App Router không nonce; theo dõi dài hạn) | `next.config.ts:33` |

---

## 5. Việc Thuộc Chủ Dự Án (Thông Tin Pháp Lý Thật & Thủ Tục Ngoài Code)

Các mục dưới đây AI sẽ chuẩn bị sẵn khung biến môi trường & giao diện, nhưng **Chủ dự án cần điền thông tin thật** trước khi chạy thương mại diện rộng:
1. Điền biến môi trường thật trên Vercel Production (`NEXT_PUBLIC_OPERATOR_LEGAL_NAME`, `NEXT_PUBLIC_OPERATOR_TAX_ID`, `NEXT_PUBLIC_OPERATOR_ADDRESS`, `NEXT_PUBLIC_OPERATOR_HOTLINE`, `NEXT_PUBLIC_OPERATOR_REPRESENTATIVE`, `NEXT_PUBLIC_MOIT_URL`).
2. Đăng ký thông báo website TMĐT bán hàng tại `online.gov.vn` (Bộ Công Thương) khi có ĐKKD / Hộ kinh doanh.
3. Nộp Hồ sơ đánh giá tác động xử lý dữ liệu cá nhân (DPIA) & chuyển dữ liệu ra nước ngoài (TIA) tới Cục A05 (Bộ Công an) trong vòng 60 ngày kể từ ngày vận hành thương mại chính thức theo NĐ 13/2023 & Luật 91/2025/QH15.
