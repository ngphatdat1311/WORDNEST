# WordNest v3.0 — Hồ Sơ Chỉ Đạo Bắt Buộc Cho Mọi Phiên AI (Master AI Brief)

> **MỌI PHIÊN AI LÀM VIỆC TRÊN DỰ ÁN WORDNEST BẮT BUỘC ĐỌC FILE NÀY VÀ `docs/launch-playbook/SESSION_HANDOFF.md` TRƯỚC KHI VIẾT BẤT KỲ DÒNG CODE HOẶC TẠO NỘI DUNG NÀO.**

## 1. Mục tiêu Cốt lõi & Chiến lược Đã Khóa (KHÔNG TỰ Ý THAY ĐỔI)
- **Ngày ra mắt Đợt 1 (Soft Launch Founders):** **30/01/2027** (giới hạn 300 suất Early-Bird: `Gói Tự Học 119k/năm`, `Gia Sư Pro 49k/tháng`).
- **Ngày ra mắt Đợt 2 (Grand Launch mùa thi HK2):** **18/02/2027** (giá chuẩn 4 Level: `Trải Nghiệm 0đ` · `Tự Học 149k/năm` · `Gia Sư Pro 59k/th hoặc 149k/3th` · `Lớp Học B2B 39k/HV/th`).
- **Ngân sách khởi điểm của dự án:** **Đúng 5.000.000 VNĐ** (chi phí 5 tài khoản AI hỗ trợ phát triển tính riêng hoàn toàn).
- **Tên miền chính thức ĐÃ CHỐT:** **`wordnest.vn`** (Landing Page), **`app.wordnest.vn`** (Web App thương mại), **`media.wordnest.vn`** (Cloudflare R2 Audio/Ảnh), Email: `support@wordnest.vn` & `no-reply@wordnest.vn`.
- **Cổng thanh toán VietQR ĐÃ CHỐT:** **PayOS (`payos.vn`)** — dùng duy nhất PayOS API & Webhook, không cần viết code dự phòng cho cổng khác.
- **Lịch chia 2 giai đoạn ĐÃ CHỐT (cập nhật 25/12/2026):**
  - **Giai đoạn Tinh chỉnh Sản phẩm (25/12/2026 – 31/12/2026):** Chủ dự án trực tiếp trải nghiệm và yêu cầu chỉnh sửa app cho thật đúng ý (tính năng, luồng học, giao diện, kết nối Từ vựng ↔ Đề thi). Trong 7 ngày này, AI **CHỈ** sửa đúng những gì Chủ dự án chỉ định, chưa triển khai setup đa tài khoản/thanh toán.
  - **Giai đoạn Setup Nhiều Người Dùng, Nhiều Tài Khoản & Quảng Bá (01/01/2027 – 30/01/2027):** Bắt đầu chạy lịch setup thương mại đa người dùng, đa tài khoản, thanh toán PayOS, tên miền `wordnest.vn`, mở rộng kho Đề Thực Chiến, test thật 10 ngày cuối và quảng bá ra mắt ngày **30/01/2027** (chi tiết xem `docs/launch-playbook/LICH_SETUP_MULTIUSER_VA_QUANG_BA_2027.md`).
- **Chiến thuật bắt buộc — WEB-FIRST (`app.wordnest.vn`):**
  - Ưu tiên tuyệt đối cho bản Web chạy mượt 100% trên cả máy tính & điện thoại (0 giây cài đặt) để né chi phí chứng chỉ ký số Desktop (~7,1 triệu) ở giai đoạn đầu.
  - Bản Desktop Electron vẫn build sạch (`COMMERCIAL_BUILD=true`) làm tùy chọn tải thêm; chứng chỉ ký số sẽ được mua bằng tiền lãi vào Tháng 3/2027.
  - Mọi dịch vụ hạ tầng phải ưu tiên **Free Tier 0đ**: Cloudflare Workers, Cloudflare D1 (5GB), Cloudflare R2 (10GB, 0đ egress), Resend (3.000 mail/tháng), Sentry Free, PostHog Free, PayOS VietQR (0đ phí tháng).
- **Phạm vi đóng băng (Scope Lock):** **CẤM** tự ý vẽ thêm tính năng ngoài danh sách phiên (không thêm mini-game mới, không làm app iOS/Android native, không refactor đại trà làm vỡ tính năng đang chạy tốt).

## 2. Yêu cầu Bắt buộc Về Sản phẩm & Bản quyền
1. **Tách sạch 59 đề sách bản quyền (`ETS / Hackers / YBM / Sinagong / Cambridge`):**
   - Bắt buộc thêm cờ `COMMERCIAL_BUILD=true` để bản Web Production, bản Desktop Public và gói OTA công khai **KHÔNG chứa bất kỳ 1 đề sách bản quyền ngoài nào**.
2. **Kho Đề Thương Mại 30/01/2027 (6+1 Bộ Đề Thực Chiến Độc Quyền WordNest — Sạch 100% Bản Quyền):**
   - **QUY TẮC ĐẶT TÊN THƯƠNG HIỆU BẮT BUỘC (KHÔNG gắn chữ "AI" vào tên đề thi!):**
     - Tên mục thư viện: **`Đề Thực Chiến WordNest`** (KHÔNG viết "Đề AI biên soạn").
     - Tên từng bộ đề: **`WordNest TOEIC 450–550 · Bộ 1`** (KHÔNG viết "WordNest AI TOEIC...").
     - Badge thẻ đề: **`WORDNEST · 450–550 LC`**.
     - Chỉ dùng từ "AI" cho **Gia sư 1-1 Cô My**; kho đề luôn giới thiệu là **Bộ đề tự biên soạn độc quyền bởi WordNest — sát 100% cấu trúc & 4 giọng đọc đề thi thật, kiểm định 3 lớp nghiêm ngặt**.
   - Đủ 4 mức TOEIC: `450–550` (Bộ 1 đã có + Bộ 2), `600–700` (Bộ 1 + Bộ 2), `750–850` (Bộ 1), `850–990` (Bộ 1) + `IELTS Academic` (Bộ 1).
   - Bộ 1 TOEIC (`450–550`) & Bộ 1 IELTS mở **MIỄN PHÍ** làm phễu hút người dùng; 5 bộ còn lại mở khóa cho gói trả phí (`BYOK / Pro / B2B`).
   - Toàn bộ MP3 & ảnh media của đề thương mại phải lưu & stream qua **Cloudflare R2** (hỗ trợ HTTP Range 206 cho nút loa từng câu), **không** phụ thuộc Google Drive.
   - **Kiến trúc Chữa Bài 2 Tầng (Chuẩn cho người mất gốc, tiết kiệm 70% API):**
     - **Tầng 1 (Tĩnh · 0 token · Không giới hạn):** Mọi bộ đề AI gốc BẮT BUỘC xuất kèm **Lời giải chi tiết Tiếng Việt + Dịch nghĩa + Chỉ bẫy cho 100% (200/200 câu)** lưu tĩnh sẵn. Học viên bấm vào bất kỳ câu nào sau khi làm bài đều xem ngay giải thích mà **không tốn lượt AI**.
     - **Tầng 2 (Hỏi sâu 1-1 Cô My AI):** Khi học viên đọc lời giải tĩnh xong vẫn muốn hỏi vặn lại/giảng sâu thêm bằng giọng nói thì mới gọi Cô My AI và trừ 1 lượt quota.
   - **Hỗ trợ tách luyện riêng từng Part (Part 1–7) & Kết nối Vòng Tròn Khép Kín Với Từ Vựng FSRS v5:**
     - **Bắt buộc gắn sẵn Metadata Tag cho mọi câu hỏi khi biên soạn đề:** Mỗi câu hỏi (và bộ đề) đều lưu sẵn `topic` (chủ đề từ vựng: Văn phòng, Ăn uống, Xây dựng, Du lịch, Tài chính, Nhân sự, Y tế, Mua sắm...), `grammar` (điểm ngữ pháp: Tenses, Word Form, Relative Clause...) và `keyVocab` (danh sách từ vựng lõi kèm nghĩa).
     - **Tính năng có ngay ở `v3.0` (30/01/2027):** Trước khi bấm làm mỗi bộ đề, hiển thị bảng **"Ôn nhanh Từ vựng & Dạng câu trong đề"** (Pre-Exam Warm-up) có nút 1 chạm *"Lưu từ chưa thuộc vào FSRS v5"* để người mất gốc làm quen trước khi thi.
     - **Tính năng Độc quyền Gia Sư Pro ở `v3.1` (Grand Launch 18/02/2027):** **"Đi Chợ Tự Lắp Đề Thực Chiến"** — học viên tick chọn chủ đề từ vựng + cấu trúc ngữ pháp + số câu → hệ thống lọc & lắp ghép tức thì (0 token AI!) từ ngân hàng câu hỏi đã gắn Tag, nối liền trực tiếp từ bộ từ vựng FSRS học viên vừa ôn!
3. **Kiểm định chất lượng đề 3 lớp — 0 đồng tiền mặt:**
   - **Lớp 1:** Phiên AI độc lập chạy **Làm Đề Mù (Blind Solving)** theo `docs/launch-playbook/AI_BLIND_REVIEW_PROMPT.md` (giải đề trắng không nhìn đáp án + kiểm ảnh Part 1 bằng Vision + kiểm ngược MP3 bằng STT). Mọi câu lệch đáp án hoặc phân vân bắt buộc viết lại!
   - **Lớp 2:** Nút "Báo lỗi câu hỏi" ngay trên đề + thống kê câu lỗi trong đợt Closed Beta 50–100 sinh viên.
   - **Lớp 3:** Ghi rõ minh bạch trên Landing Page là *đề chuẩn form ETS được kiểm định 3 lớp & bảo hành cập nhật OTA tức thì* (KHÔNG ghi sai sự thật là do giáo viên ETS ký duyệt khi chưa thuê GV).
4. **Hệ thống Thương mại & Chống lỗ API:**
   - Tự đăng ký bằng Email + OTP 6 số (Resend) + Quên mật khẩu + Đăng nhập Google (Web).
   - CSDL D1 đầy đủ bảng: `subscriptions`, `orders`, `coupons`, `quota_counters`, `user_devices`, `email_otps`, `question_feedback`, `waitlist`.
   - Cổng thanh toán **VietQR tự động qua PayOS** có kiểm tra chữ ký HMAC + chống cộng dồn 2 lần + đối soát dự phòng Cron 5 phút + nút Admin kích hoạt tay 1 chạm.
   - **Phân quyền 4 Level Sản Phẩm (KHÔNG dùng từ "BYOK" khó hiểu trên giao diện cho sinh viên!):**
     - **Level 0 — `Trải Nghiệm` (Miễn phí · `free`):** 2 bộ đề mẫu (1 TOEIC + 1 IELTS), chấm điểm + báo Đúng/Sai; **Lời giải chi tiết Tiếng Việt chỉ mở 15 câu đầu (185 câu sau làm mờ + hiện ổ khóa mời nâng cấp)**; tối đa **3 lượt hỏi Cô My/ngày**; FSRS giới hạn 100 từ; 5 bài Nghe chép YouTube.
     - **Level 1 — `Tự Học` (`byok_annual` · 149k/năm · Founders 119k):** Mở **100% kho Đề Thực Chiến WordNest** + đề mới hàng tuần + **100% Lời giải chi tiết 200/200 câu không giới hạn** + không giới hạn FSRS/YouTube/6 Mini-game; Cô My chạy qua Key Google miễn phí sinh viên tự dán (60s) với **giọng đọc cơ bản Hoài My/Ava** (KHÔNG mở giọng Aoede & chấm IELTS S/W).
     - **Level 2 — `Gia Sư Pro` (`pro_monthly` 59k/th · `pro_quarterly` 149k/3th · Founders 49k/th):** Gồm 100% quyền lợi Level 1 — bấm học ngay KHÔNG cần cài Key; **600 lượt hỏi sâu 1-1 Cô My/tháng** (200 lượt đầu **độc quyền giọng Aoede siêu tự nhiên**, lượt 201–600 tự chuyển mượt Hoài My 0đ) + **độc quyền 15 lượt chấm IELTS Speaking/Writing 4 tiêu chí/tháng** + Thống kê điểm yếu theo 7 Part; hết 600 lượt gợi ý cắm tạm Key miễn phí không khóa chết.
     - **Level 3 — `Lớp Học / CLB` (`b2b` · 39k/HV/th từ 20 HV):** Full quyền lợi Gia Sư Pro + Bảng xếp hạng lớp & Giấy chứng nhận in Logo CLB (bản `v3.0` Admin bật tay, bản `v3.1` Tháng 3 mở giao diện quản lý lớp).
     - **Chống share tài khoản:** Tối đa **2 thiết bị đăng nhập đồng thời** (đăng nhập máy 3 tự đăng xuất máy 1).
   - **Wizard nạp API Key BYOK trong 60 giây:** Có ảnh minh họa từng nút bấm + nút "Kiểm tra Key ngay" báo xanh/đỏ thật dễ hiểu cho sinh viên không rành IT.

## 3. Quy tắc Giao tiếp & Bàn giao BẮT BUỘC Với Chủ Dự Án
- **Chủ dự án KHÔNG phải lập trình viên chuyên sâu:**
  - Khi báo cáo kết quả, hướng dẫn nghiệm thu hoặc hỏi ý kiến Chủ dự án, **BẮT BUỘC dùng tiếng Việt đời thường, ngắn gọn, dễ hiểu** (tránh nhồi nhét thuật ngữ kỹ thuật kiểu *HMAC, idempotency, hydration, CORS, egress*; nếu buộc phải nhắc hãy giải thích ngay trong 1 câu đời thường!).
  - Nếu cần Chủ dự án cung cấp chìa khóa/tài khoản (VD: API Key PayOS, Domain, Resend Key), phải chỉ rõ **bấm vào trang nào → bấm nút nào → copy dòng nào → dán vào đâu**.
- **Giới hạn mỗi phiên (Tránh tràn token & dễ kiểm soát):**
  - Mỗi phiên chỉ làm **tối đa 3–5 task** đúng theo mã phiên (`S01`, `S02`...) trong file Excel lịch chạy AI.
  - **Cuối MỖI phiên BẮT BUỘC phải làm đủ 4 việc sau trước khi kết thúc (Chuẩn Vibe Coding An Toàn):**
    1. **Tự kiểm chứng (Self-Verification):** Chạy `npx tsc --noEmit && npm run lint && npm test` + **Test Live thực tế** (gọi API thật / mở trình duyệt Playwright kiểm tra cả máy tính & điện thoại, chụp ảnh màn hình nếu sửa giao diện).
    2. **Lưu mốc an toàn (Git Checkpoint):** Chỉ khi test XANH 100%, chạy `git add -A && git commit -m "session(SXX): <tóm tắt ngắn>"` để Chủ dự án luôn có nút quay ngược thời gian an toàn nếu phiên sau gặp trục trặc (tuyệt đối KHÔNG push file `.env*` hay thư mục `exports/`).
    3. **Cập nhật sổ bàn giao `docs/launch-playbook/SESSION_HANDOFF.md`:** Ghi rõ đã xong task nào, các file đã sửa, kết quả test, những gì còn dở (nếu có) và việc đầu tiên phiên kế tiếp cần làm.
    4. **Báo cáo nghiệm thu dễ hiểu cho Chủ dự án:** Liệt kê theo 3 mục cố định: *(A) Hôm nay AI đã làm xong gì? (B) AI đã tự kiểm tra đạt chuẩn chưa? (C) Hướng dẫn 2–3 bước đơn giản để bạn tự bấm kiểm tra bằng mắt thường và chốt ĐẠT!*
- **Quy tắc chống vỡ khi Vibe Code:** Nếu gặp bất kỳ lỗi lạ hoặc thiếu tài khoản/key từ Chủ dự án, **KHÔNG tự đoán mò hoặc làm dối cho qua** — dừng lại giải thích thật dễ hiểu trong 3 dòng và chỉ từng nút bấm để Chủ dự án lấy đúng mã gửi lại.
