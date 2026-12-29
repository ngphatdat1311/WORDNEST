# WordNest v3.4.0 — Hồ Sơ Chỉ Đạo Bắt Buộc Cho Mọi Phiên AI (Master AI Brief)

> **MỌI PHIÊN AI LÀM VIỆC TRÊN DỰ ÁN WORDNEST BẮT BUỘC ĐỌC FILE NÀY VÀ `docs/launch-playbook/SESSION_HANDOFF.md` TRƯỚC KHI VIẾT BẤT KỲ DÒNG CODE HOẶC TẠO NỘI DUNG NÀO.**
> *(Cập nhật đồng bộ SSOT v3.4.0 — 29/12/2026: đã khóa tên miền chính thức `wordnest.io.vn` và Mô hình Giá + Hạn mức Phương án 1 đồng bộ 100% với `src/lib/app-config.ts`, `src/lib/shared-payos-core.ts`, `src/lib/shared-entitlements-core.ts`.)*

## 1. Mục tiêu Cốt lõi & Chiến lược Đã Khóa (KHÔNG TỰ Ý THAY ĐỔI)
- **Ngày ra mắt Đợt 1 (Soft Launch Founders):** **30/01/2027** (giới hạn 300 suất ưu đãi Early-Bird phát qua hệ thống mã giảm giá `coupons`).
  - **LƯU Ý BẮT BUỘC VỀ MÃ GIẢM GIÁ FOUNDERS DƯỚI PHƯƠNG ÁN 1:** Từ 29/12/2026, giá niêm yết gói Gia Sư Pro đã được chốt theo **Phương án 1 (`69.000đ/tháng` · `179.000đ/3 tháng`)** để bảo toàn biên lợi nhuận khi Google tăng giá giọng Aoede gấp đôi từ 01/01/2027. Do đó, **mức giảm cụ thể của mã Early-Bird Founders (theo % hay số tiền cố định trên nền giá `149k` Tự Học / `69k` Pro) BẮT BUỘC phải được Chủ dự án xác nhận lại trước khi tạo và phát mã** — AI không được tự ý dùng lại con số cũ (`49k/tháng`) hay phát mã khi chưa chốt.
- **Ngày ra mắt Đợt 2 (Grand Launch mùa thi HK2):** **18/02/2027** (áp dụng đầy đủ bảng giá chuẩn Phương án 1 đã khóa trong mã nguồn SSOT):
  - **`Trải Nghiệm` (`free`):** **0đ** (trọn đời, không cần thẻ).
  - **`Tự Học` (`self_study_year`):** **149.000đ/năm** (~12.400đ/tháng, 365 ngày).
  - **`Gia Sư Pro` (`pro_month` / `pro_quarter`):** **69.000đ/tháng** (30 ngày) hoặc **179.000đ/3 tháng** (~59.600đ/tháng, tiết kiệm 14%, 90 ngày).
  - **`Lớp Học / CLB` (`club`):** Từ **39.000đ/HV/tháng** (CLB từ 20 HV) · Nhóm Bạn 3–5 người **49.000đ/người/tháng** · Lớp Kèm Nhỏ 10–19 HV **45.000đ/HV/tháng** · **Gói Học Kỳ Đại Học** (từ 15 SV · 4 tháng) **149.000đ/SV/4 tháng** (~37.000đ/tháng).
- **Ngân sách khởi điểm của dự án:** **Đúng 5.000.000 VNĐ** (chi phí 5 tài khoản AI hỗ trợ phát triển tính riêng hoàn toàn).
- **Tên miền chính thức ĐÃ CHỐT (`src/lib/app-config.ts`):**
  - **`wordnest.io.vn`** (Landing Page + Web App thương mại thống nhất tại `https://wordnest.io.vn`).
  - **`media.wordnest.io.vn`** (Cloudflare R2 công khai phục vụ ảnh bìa & audio đề mẫu).
  - **`api.wordnest.io.vn`** (Custom Domain khuyến nghị cho Cloudflare Worker `wordnest-d1-api`).
  - **Email chính thức:** `support@wordnest.io.vn` (hỗ trợ & khiếu nại) và `WordNest <no-reply@wordnest.io.vn>` (gửi OTP 6 số & biên lai thanh toán qua Resend).
- **Cổng thanh toán VietQR ĐÃ CHỐT:** **PayOS (`payos.vn`)** — dùng duy nhất PayOS API & Webhook tập trung trên Cloudflare Worker, không cần viết code dự phòng cho cổng khác.
- **Lịch chia 2 giai đoạn ĐÃ CHỐT (cập nhật 25/12/2026):**
  - **Giai đoạn Tinh chỉnh Sản phẩm (25/12/2026 – 31/12/2026):** Chủ dự án trực tiếp trải nghiệm và yêu cầu chỉnh sửa app cho thật đúng ý (tính năng, luồng học, giao diện, kết nối Từ vựng ↔ Đề thi). Trong giai đoạn này, AI **CHỈ** sửa đúng những gì Chủ dự án chỉ định.
  - **Giai đoạn Setup Nhiều Người Dùng, Nhiều Tài Khoản & Quảng Bá (01/01/2027 – 30/01/2027):** Triển khai hạ tầng thương mại thật trên `wordnest.io.vn`, thanh toán PayOS, kiểm thử thật 10 ngày cuối và quảng bá ra mắt ngày **30/01/2027** (chi tiết xem `docs/launch-playbook/LICH_SETUP_MULTIUSER_VA_QUANG_BA_2027.md`).
- **Chiến thuật bắt buộc — WEB-FIRST (`https://wordnest.io.vn`):**
  - Ưu tiên tuyệt đối cho bản Web chạy mượt 100% trên cả máy tính & điện thoại (0 giây cài đặt) để né chi phí chứng chỉ ký số Desktop (~7,1 triệu) ở giai đoạn đầu.
  - Bản Desktop Electron vẫn build sạch (`COMMERCIAL_BUILD=true`) làm tùy chọn tải thêm; chứng chỉ ký số sẽ được mua bằng tiền lãi vào Tháng 3/2027.
  - Mọi dịch vụ hạ tầng phải ưu tiên **Free Tier 0đ**: Cloudflare Workers, Cloudflare D1 (5GB), Cloudflare R2 (10GB, 0đ egress), Resend (3.000 mail/tháng), Sentry Free, PostHog Free, PayOS VietQR (0đ phí tháng), UptimeRobot / Better Stack Free giám sát `https://wordnest.io.vn/api/health`.
- **Phạm vi đóng băng (Scope Lock):** **CẤM** tự ý vẽ thêm tính năng ngoài danh sách phiên (không thêm mini-game mới, không làm app iOS/Android native, không refactor đại trà làm vỡ tính năng đang chạy tốt).

## 2. Yêu cầu Bắt buộc Về Sản phẩm & Bản quyền
1. **Tách sạch 59 đề sách bản quyền (`ETS / Hackers / YBM / Sinagong / Cambridge`):**
   - Bắt buộc bật cờ `COMMERCIAL_BUILD=true` và `NEXT_PUBLIC_COMMERCIAL_BUILD=true` để bản Web Production, bản Desktop Public và gói OTA công khai **KHÔNG chứa bất kỳ 1 đề sách bản quyền ngoài nào**, đồng thời kiểm định bằng `npm run verify:commercial` và `npm run verify:bundle`.
2. **Kho Đề Thương Mại 30/01/2027 (12 Bộ Đề Thực Chiến Độc Quyền WordNest · 2.400 Câu — Sạch 100% Bản Quyền):**
   - **QUY TẮC ĐẶT TÊN THƯƠNG HIỆU BẮT BUỘC (KHÔNG gắn chữ "AI" vào tên đề thi!):**
     - Tên mục thư viện: **`Đề Thực Chiến WordNest`** (KHÔNG viết "Đề AI biên soạn").
     - Tên từng bộ đề: **`WordNest TOEIC 450–550 · Bộ 1`** (KHÔNG viết "WordNest AI TOEIC...").
     - Badge thẻ đề: **`WORDNEST · 450–550 LC`**.
     - Chỉ dùng từ "AI" cho **Gia sư 1-1 Cô My**; kho đề luôn giới thiệu là **Bộ đề tự biên soạn độc quyền bởi WordNest — sát 100% cấu trúc & 4 giọng đọc đề thi thật, kiểm định 3 lớp nghiêm ngặt**.
   - Đủ 4 mức TOEIC (tổng 12 bộ / 24 file LC+RC / 2.400 câu): `450–550` (2 bộ: Bộ 1–2), `600–700` (4 bộ: Bộ 1–4), `750–850` (3 bộ: Bộ 1–3), `850–990` (3 bộ: Bộ 1–3). Nhánh **IELTS hiện đang ẩn (`SHOW_IELTS_TRACK = false`)** trong đợt mở bán thương mại đầu tiên để tập trung 100% chất lượng vào TOEIC.
   - Bộ 1 TOEIC (`450–550`, gồm cả LC & RC) mở **MIỄN PHÍ** làm phễu trải nghiệm; 11 bộ còn lại mở khóa cho gói trả phí (`Tự Học / Gia Sư Pro / Lớp Học CLB`) qua Private R2 + Worker entitlement gate.
   - Toàn bộ MP3 & ảnh media của đề thương mại lưu & stream qua **Cloudflare R2** (`media.wordnest.io.vn` công khai cho mẫu + `wordnest-exam-assets-private` riêng tư cho 11 bộ trả phí, hỗ trợ HTTP Range 206 cho nút loa từng câu), **không** phụ thuộc Google Drive.
   - **Kiến trúc Chữa Bài 2 Tầng (Chuẩn cho người mất gốc, tiết kiệm 70% API):**
     - **Tầng 1 (Tĩnh · 0 token · Không giới hạn cho gói trả phí):** Mọi bộ đề gốc xuất kèm **Lời giải chi tiết Tiếng Việt 4 lớp + Dịch nghĩa + Chỉ bẫy + Trích dẫn nguyên văn cho 100% (200/200 câu)** lưu tĩnh phía server. Học viên bấm vào bất kỳ câu nào sau khi làm bài đều xem ngay giải thích mà **không tốn lượt AI**.
     - **Tầng 2 (Hỏi sâu 1-1 Cô My AI):** Khi học viên đọc lời giải tĩnh xong vẫn muốn hỏi vặn lại/giảng sâu thêm bằng giọng nói thì mới gọi Cô My AI và trừ 1 lượt quota.
   - **Hành trình 6 Chặng (Game) + Luyện theo Chủ đề ("Đi Chợ Tự Lắp Đề") + Từ Vựng FSRS v5 (Đã hoàn thiện ở v3.4.0):**
     - **Hành trình 6 Chặng:** Đưa người học đi theo 4 ải mỗi chặng (*Bài học ngắn + kiểm tra hiểu bài 3 câu → Nghe phản xạ → Luyện 10 câu → Boss 10 câu ≥ 70% để mở chặng sau*), nối thẳng tới 4 mốc Đề TOEIC chuẩn (450–990). Người trình độ cao có thể xuất phát từ chặng cao hơn mà không tạo sao/XP ảo cho các chặng trước.
     - **Ôn nhanh trước khi thi (Pre-Exam Warm-up):** Trước khi bấm làm mỗi bộ đề, hiển thị bảng từ vựng & cấu trúc hay bẫy có nút 1 chạm lưu vào FSRS v5.
     - **Luyện theo chủ đề & Ngữ pháp (373 câu ngân hàng gắn Tag + 50 Mini-Listening MP3):** Gói Trải Nghiệm tự lắp tối đa 15 câu/lần; gói trả phí mở không giới hạn (20–30 câu + Mini-Listening). Kết nối trực tiếp với Sổ tay lỗi sai để luyện lại và tự động đánh dấu Đã khắc phục khi làm đúng 2 lần.
3. **Kiểm định chất lượng đề 3 lớp — 0 đồng tiền mặt:**
   - **Lớp 1:** Phiên AI độc lập chạy **Làm Đề Mù (Blind Solving)** theo `docs/launch-playbook/AI_BLIND_REVIEW_PROMPT.md` (giải đề trắng không nhìn đáp án + kiểm ảnh Part 1 bằng Vision + kiểm ngược MP3 bằng STT). Mọi câu lệch đáp án hoặc phân vân bắt buộc viết lại!
   - **Lớp 2:** Nút "Báo lỗi câu hỏi" ngay trên đề + thống kê câu lỗi trong đợt Closed Beta 50–100 sinh viên.
   - **Lớp 3:** Ghi rõ minh bạch trên Landing Page là *đề chuẩn form ETS được kiểm định 3 lớp & bảo hành cập nhật OTA tức thì* (KHÔNG ghi sai sự thật là do giáo viên ETS ký duyệt khi chưa thuê GV).
4. **Hệ thống Thương mại & Chống lỗ API (Phương án 1 — SSOT `shared-entitlements-core.ts`):**
   - Tự đăng ký bằng Email + OTP 6 số (Resend) + Quên mật khẩu + Đăng nhập Google (Web).
   - CSDL D1 đầy đủ bảng (`schema.sql` + migrations `0002`–`0011`): `users`, `user_progress`, `subscriptions`, `orders`, `coupons`, `coupon_redemptions`, `quota_counters`, `quota_turn_dedup`, `user_devices`, `email_otps`, `question_feedback`, `waitlist`, `teacher_classes`, `chat_conversations`, `chat_friendships`, `audit_logs`, `admin_idempotency_keys`.
   - Cổng thanh toán **VietQR tự động qua PayOS** có kiểm tra chữ ký HMAC-SHA256 + chống cộng dồn 2 lần + đối soát dự phòng Cron 5 phút trên Cloudflare Worker + nút Admin kích hoạt tay 1 chạm.
   - **Phân quyền 4 Level Sản Phẩm (KHÔNG dùng từ "BYOK" khó hiểu trên giao diện cho sinh viên!):**
     - **Level 0 — `Trải Nghiệm` (Miễn phí · `free`):** 1 bộ đề mẫu TOEIC 450–550 (LC+RC), chấm điểm + báo Đúng/Sai; **Lời giải chi tiết Tiếng Việt mở 15 câu đầu (từ câu 16 mời nâng cấp)**; **3 lượt hỏi Cô My/ngày + 1 lượt giọng Aoede/ngày** (trải nghiệm thử chất giọng); AI tiện ích `util` 15 lượt/ngày; Nghe chép AI YouTube 1 video/ngày; FSRS giới hạn 100 từ; tối đa 5 bài Nghe chép riêng; hỗ trợ **2 thiết bị đăng nhập đồng thời**.
     - **Level 1 — `Tự Học` (`self_study_year` · 149.000đ/năm):** Mở **100% 12 bộ Đề Thực Chiến WordNest (2.400 câu)** + **100% Lời giải chi tiết 200/200 câu không giới hạn** + không giới hạn FSRS/Nghe chép riêng/6 Mini-game/Tự lắp đề 373 câu; **3 lượt hỏi Cô My/ngày bằng giọng Hoài My 0đ (0 lượt Aoede hệ thống)** + tùy chọn gắn khóa Gemini cá nhân trong 60 giây; AI tiện ích `util` 40 lượt/ngày; Nghe chép AI YouTube 2 video/ngày; hỗ trợ **3 thiết bị đăng nhập đồng thời**.
     - **Level 2 — `Gia Sư Pro` (`pro_month` 69.000đ/tháng · `pro_quarter` 179.000đ/3 tháng):** Gồm 100% quyền lợi Level 1 — bấm học ngay KHÔNG cần cài khóa; **300 lượt hỏi sâu 1-1 Cô My/tháng** (**80 lượt giọng Aoede siêu tự nhiên/tháng**, lượt 81–300 tự chuyển mượt sang giọng Hoài My 0đ) + **10 lượt chấm TOEIC Nói/Viết/tháng** + AI tiện ích `util` 150 lượt/ngày + Nghe chép AI YouTube 5 video/ngày + Thống kê điểm yếu theo 7 Part; hỗ trợ **3 thiết bị đăng nhập đồng thời**.
     - **Level 3 — `Lớp Học / CLB` (`club` · từ 39.000đ/HV/tháng từ 20 HV · Gói Học Kỳ 149.000đ/4 tháng):** Full 12 bộ đề + Cổng quản lý lớp học `/giao-vien` (tạo lớp, mã tham gia, nhập CSV, giao bài chống chuyển tab, chuyển suất học viên, bảng xếp hạng, giấy chứng nhận CLB, phòng chat nhóm lớp) + **150 lượt hỏi Cô My/tháng** (**30 lượt giọng Aoede/tháng**) + **5 lượt chấm Nói/Viết/tháng** + AI tiện ích `util` 100 lượt/ngày + Nghe chép AI YouTube 3 video/ngày; hỗ trợ **3 thiết bị đăng nhập đồng thời**.
     - **Chống chia sẻ tài khoản:** Gói Trải Nghiệm giới hạn **2 thiết bị đồng thời**; các gói trả phí (`Tự Học`, `Gia Sư Pro`, `Lớp Học CLB`) hỗ trợ **3 thiết bị đồng thời** (đăng nhập vượt hạn mức tự đăng xuất máy cũ nhất).
     - **Tin nhắn & Cộng đồng học tập:** Hỗ trợ kết bạn theo mã mời/tìm kiếm, nhắn tin 1-1 (giữa bạn bè, giáo viên–học viên cùng lớp, hoặc hỗ trợ Admin), phòng chat nhóm lớp, đính kèm câu hỏi/đề thi/từ vựng, chặn và báo cáo vi phạm.
   - **Wizard nạp khóa Gemini cá nhân trong 60 giây:** Có ảnh minh họa từng nút bấm + nút "Kiểm tra Key ngay" báo xanh/đỏ thật dễ hiểu cho sinh viên không rành IT.

## 3. Quy tắc Giao tiếp & Bàn giao BẮT BUỘC Với Chủ Dự Án
- **Chủ dự án KHÔNG phải lập trình viên chuyên sâu:**
  - Khi báo cáo kết quả, hướng dẫn nghiệm thu hoặc hỏi ý kiến Chủ dự án, **BẮT BUỘC dùng tiếng Việt đời thường, ngắn gọn, dễ hiểu** (tránh nhồi nhét thuật ngữ kỹ thuật kiểu *HMAC, idempotency, hydration, CORS, egress*; nếu buộc phải nhắc hãy giải thích ngay trong 1 câu đời thường!).
  - Nếu cần Chủ dự án cung cấp chìa khóa/tài khoản (VD: API Key PayOS, Domain, Resend Key), phải chỉ rõ **bấm vào trang nào → bấm nút nào → copy dòng nào → dán vào đâu**.
- **Giới hạn mỗi phiên (Tránh tràn token & dễ kiểm soát):**
  - Mỗi phiên chỉ làm **tối đa 3–5 task** đúng theo mã phiên (`S01`, `S02`...) trong lịch chạy AI.
  - **Cuối MỖI phiên BẮT BUỘC phải làm đủ 4 việc sau trước khi kết thúc (Chuẩn Vibe Coding An Toàn):**
    1. **Tự kiểm chứng (Self-Verification):** Chạy `npx tsc --noEmit && npm run lint && npm test` + **Test Live thực tế** (gọi API thật / mở trình duyệt Playwright kiểm tra cả máy tính & điện thoại, chụp ảnh màn hình nếu sửa giao diện).
    2. **Lưu mốc an toàn (Git Checkpoint):** Chỉ khi test XANH 100%, chạy `git add -A && git commit -m "session(SXX): <tóm tắt ngắn>"` để Chủ dự án luôn có nút quay ngược thời gian an toàn nếu phiên sau gặp trục trặc (tuyệt đối KHÔNG push file `.env*` hay thư mục `exports/`).
    3. **Cập nhật sổ bàn giao `docs/launch-playbook/SESSION_HANDOFF.md`:** Ghi rõ đã xong task nào, các file đã sửa, kết quả test, những gì còn dở (nếu có) và việc đầu tiên phiên kế tiếp cần làm.
    4. **Báo cáo nghiệm thu dễ hiểu cho Chủ dự án:** Liệt kê theo 3 mục cố định: *(A) Hôm nay AI đã làm xong gì? (B) AI đã tự kiểm tra đạt chuẩn chưa? (C) Hướng dẫn 2–3 bước đơn giản để bạn tự bấm kiểm tra bằng mắt thường và chốt ĐẠT!*
- **Quy tắc chống vỡ khi Vibe Code:** Nếu gặp bất kỳ lỗi lạ hoặc thiếu tài khoản/key từ Chủ dự án, **KHÔNG tự đoán mò hoặc làm dối cho qua** — dừng lại giải thích thật dễ hiểu trong 3 dòng và chỉ từng nút bấm để Chủ dự án lấy đúng mã gửi lại.
