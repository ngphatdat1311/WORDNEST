# WordNest v3.2+ — Hồ Sơ Chỉ Đạo Bắt Buộc Cho Mọi Phiên AI (Master AI Brief)

> **MỌI PHIÊN AI LÀM VIỆC TRÊN DỰ ÁN WORDNEST BẮT BUỘC ĐỌC FILE NÀY VÀ `docs/launch-playbook/SESSION_HANDOFF.md` TRƯỚC KHI VIẾT BẤT KỲ DÒNG CODE HOẶC TẠO NỘI DUNG NÀO.**
> *(Cập nhật đồng bộ hiện trạng thực tế v3.2+: 28/12/2026 — giữ nguyên toàn bộ chiến lược giá, ngân sách và bản quyền đã khóa.)*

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
2. **Kho Đề Thương Mại 30/01/2027 (12 Bộ Đề Thực Chiến Độc Quyền WordNest · 2.400 Câu — Sạch 100% Bản Quyền):**
   - **QUY TẮC ĐẶT TÊN THƯƠNG HIỆU BẮT BUỘC (KHÔNG gắn chữ "AI" vào tên đề thi!):**
     - Tên mục thư viện: **`Đề Thực Chiến WordNest`** (KHÔNG viết "Đề AI biên soạn").
     - Tên từng bộ đề: **`WordNest TOEIC 450–550 · Bộ 1`** (KHÔNG viết "WordNest AI TOEIC...").
     - Badge thẻ đề: **`WORDNEST · 450–550 LC`**.
     - Chỉ dùng từ "AI" cho **Gia sư 1-1 Cô My**; kho đề luôn giới thiệu là **Bộ đề tự biên soạn độc quyền bởi WordNest — sát 100% cấu trúc & 4 giọng đọc đề thi thật, kiểm định 3 lớp nghiêm ngặt**.
   - Đủ 4 mức TOEIC (tổng 12 bộ / 24 file LC+RC / 2.400 câu): `450–550` (2 bộ: Bộ 1–2), `600–700` (4 bộ: Bộ 1–4), `750–850` (3 bộ: Bộ 1–3), `850–990` (3 bộ: Bộ 1–3). Nhánh **IELTS hiện đang ẩn (`SHOW_IELTS_TRACK = false`)** trong đợt mở bán thương mại đầu tiên để tập trung 100% chất lượng vào TOEIC.
   - Bộ 1 TOEIC (`450–550`, gồm cả LC & RC) mở **MIỄN PHÍ** làm phễu trải nghiệm; 11 bộ còn lại mở khóa cho gói trả phí (`Tự Học / Gia Sư Pro / Lớp Học CLB`).
   - Toàn bộ MP3 & ảnh media của đề thương mại phải lưu & stream qua **Cloudflare R2** (hỗ trợ HTTP Range 206 cho nút loa từng câu), **không** phụ thuộc Google Drive.
   - **Kiến trúc Chữa Bài 2 Tầng (Chuẩn cho người mất gốc, tiết kiệm 70% API):**
     - **Tầng 1 (Tĩnh · 0 token · Không giới hạn):** Mọi bộ đề gốc BẮT BUỘC xuất kèm **Lời giải chi tiết Tiếng Việt + Dịch nghĩa + Chỉ bẫy cho 100% (200/200 câu)** lưu tĩnh sẵn. Học viên bấm vào bất kỳ câu nào sau khi làm bài đều xem ngay giải thích mà **không tốn lượt AI**.
     - **Tầng 2 (Hỏi sâu 1-1 Cô My AI):** Khi học viên đọc lời giải tĩnh xong vẫn muốn hỏi vặn lại/giảng sâu thêm bằng giọng nói thì mới gọi Cô My AI và trừ 1 lượt quota.
   - **Hành trình 6 Chặng (Game) + Luyện theo Chủ đề ("Đi Chợ Tự Lắp Đề") + Từ Vựng FSRS v5 (Đã triển khai sẵn ở v3.2+):**
     - **Hành trình 6 Chặng:** Đưa người học đi theo 4 ải mỗi chặng (*Bài học ngắn + kiểm tra hiểu bài 3 câu → Nghe phản xạ → Luyện 10 câu → Boss 10 câu ≥ 70% để mở chặng sau*), nối thẳng tới 4 mốc Đề TOEIC chuẩn (450–990). Người trình độ cao có thể xuất phát từ chặng cao hơn mà không tạo sao/XP ảo cho các chặng trước.
     - **Ôn nhanh trước khi thi (Pre-Exam Warm-up):** Trước khi bấm làm mỗi bộ đề, hiển thị bảng từ vựng & cấu trúc hay bẫy có nút 1 chạm lưu vào FSRS v5.
     - **Luyện theo chủ đề & Ngữ pháp (373 câu ngân hàng gắn Tag):** Gói Trải Nghiệm tự lắp tối đa 15 câu/lần; gói trả phí mở không giới hạn (20–30 câu + Mini-Listening). Kết nối trực tiếp với Sổ tay lỗi sai để luyện lại và tự động đánh dấu Đã khắc phục khi làm đúng 2 lần.
3. **Kiểm định chất lượng đề 3 lớp — 0 đồng tiền mặt:**
   - **Lớp 1:** Phiên AI độc lập chạy **Làm Đề Mù (Blind Solving)** theo `docs/launch-playbook/AI_BLIND_REVIEW_PROMPT.md` (giải đề trắng không nhìn đáp án + kiểm ảnh Part 1 bằng Vision + kiểm ngược MP3 bằng STT). Mọi câu lệch đáp án hoặc phân vân bắt buộc viết lại!
   - **Lớp 2:** Nút "Báo lỗi câu hỏi" ngay trên đề + thống kê câu lỗi trong đợt Closed Beta 50–100 sinh viên.
   - **Lớp 3:** Ghi rõ minh bạch trên Landing Page là *đề chuẩn form ETS được kiểm định 3 lớp & bảo hành cập nhật OTA tức thì* (KHÔNG ghi sai sự thật là do giáo viên ETS ký duyệt khi chưa thuê GV).
4. **Hệ thống Thương mại & Chống lỗ API:**
   - Tự đăng ký bằng Email + OTP 6 số (Resend) + Quên mật khẩu + Đăng nhập Google (Web).
   - CSDL D1 đầy đủ bảng: `subscriptions`, `orders`, `coupons`, `quota_counters`, `user_devices`, `email_otps`, `question_feedback`, `waitlist`.
   - Cổng thanh toán **VietQR tự động qua PayOS** có kiểm tra chữ ký HMAC + chống cộng dồn 2 lần + đối soát dự phòng Cron 5 phút + nút Admin kích hoạt tay 1 chạm.
   - **Phân quyền 4 Level Sản Phẩm (KHÔNG dùng từ "BYOK" khó hiểu trên giao diện cho sinh viên!):**
     - **Level 0 — `Trải Nghiệm` (Miễn phí · `free`):** 1 bộ đề mẫu TOEIC 450–550 (LC+RC), chấm điểm + báo Đúng/Sai; **Lời giải chi tiết Tiếng Việt mở 15 câu đầu (từ câu 16 mời nâng cấp)**; tối đa **3 lượt hỏi Cô My/ngày**; FSRS giới hạn 100 từ; tự lắp tối đa 15 câu/lần; 5 bài Nghe chép YouTube; hỗ trợ **2 thiết bị đăng nhập đồng thời**.
     - **Level 1 — `Tự Học` (`byok_annual` · 149k/năm · Founders 119k):** Mở **100% 12 bộ Đề Thực Chiến WordNest** + đề mới hàng tuần + **100% Lời giải chi tiết 200/200 câu không giới hạn** + không giới hạn FSRS/YouTube/6 Mini-game/Tự lắp đề; Cô My chạy qua khóa Google miễn phí học viên tự dán (60s) với **giọng đọc cơ bản Hoài My/Ava**; hỗ trợ **3 thiết bị đăng nhập đồng thời**.
     - **Level 2 — `Gia Sư Pro` (`pro_monthly` 59k/th · `pro_quarterly` 149k/3th · Founders 49k/th):** Gồm 100% quyền lợi Level 1 — bấm học ngay KHÔNG cần cài khóa; **600 lượt hỏi sâu 1-1 Cô My/tháng** (200 lượt đầu **độc quyền giọng Aoede siêu tự nhiên**, lượt 201–600 tự chuyển mượt Hoài My 0đ) + **15 lượt chấm Nói/Viết 4 tiêu chí/tháng** + Thống kê điểm yếu theo 7 Part; hỗ trợ **3 thiết bị đăng nhập đồng thời**.
     - **Level 3 — `Lớp Học / CLB` (`b2b` · 39k/HV/th từ 20 HV):** Full quyền lợi Gia Sư Pro + Cổng quản lý lớp học (đã sẵn sàng trên D1: tạo lớp, mã tham gia, nhập CSV, giao bài chống chuyển tab, chuyển suất học viên, bảng xếp hạng, giấy chứng nhận CLB, phòng chat nhóm lớp); hỗ trợ **3 thiết bị đăng nhập đồng thời**.
     - **Chống chia sẻ tài khoản:** Gói Trải Nghiệm giới hạn **2 thiết bị đồng thời**; các gói trả phí (`Tự Học`, `Gia Sư Pro`, `Lớp Học CLB`) hỗ trợ **3 thiết bị đồng thời** (đăng nhập vượt hạn mức tự đăng xuất máy cũ nhất).
     - **Tin nhắn & Cộng đồng học tập (Đã tích hợp sẵn ở v3.2+):** Hỗ trợ kết bạn theo mã mời/tìm kiếm, nhắn tin 1-1 (giữa bạn bè, giáo viên–học viên cùng lớp, hoặc hỗ trợ Admin), phòng chat nhóm lớp, đính kèm câu hỏi/đề thi/từ vựng, chặn và báo cáo vi phạm.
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
