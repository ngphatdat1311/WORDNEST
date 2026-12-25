# WordNest — Lịch Trình Setup Đa Người Dùng, Nhiều Tài Khoản & Quảng Bá Ra Mắt (01/01/2027 → 30/01/2027)

> **Lưu ý quan trọng:**
> - **Giai đoạn trước 01/01 (25/12 – 31/12/2026):** Toàn quyền dành cho **Chủ dự án tự trải nghiệm & tinh chỉnh app** cho thật đúng ý (luồng học, giao diện, đề thi, từ vựng, Cô My). Khi nào app chạy thật ưng ý thì mới khóa mốc và bước sang lịch bên dưới vào ngày **01/01/2027**.
> - **Từ 01/01/2027 trở đi:** Chạy nối tiếp các ca AI (10 tiếng/ngày nếu muốn tăng tốc) để biến app từ bản dùng cá nhân thành **hệ thống thương mại chạy mượt cho hàng trăm/ngàn tài khoản học viên**, sẵn sàng ra mắt ngày **30/01/2027** (có trọn **10 ngày cuối 20/01 – 29/01** để test thực tế).

---

## TỔNG QUAN 4 CHẶNG (01/01 → 30/01/2027)

| Chặng | Thời gian | Trọng tâm chính | Kết quả đầu ra dễ kiểm tra |
| :--- | :--- | :--- | :--- |
| **Chặng 0 (Hiện tại)** | **25/12 – 31/12/2026** | **Tinh chỉnh App đúng ý Chủ dự án** | App chạy mượt, bố cục & trải nghiệm đúng ý bạn 100% |
| **Chặng 1** | **01/01 – 07/01/2027** | **Setup Đa Người Dùng & Nhiều Tài Khoản** | Bất kỳ ai cũng tự đăng ký, đăng nhập (Email OTP / Google), lưu tiến độ riêng trên đám mây, chống chia sẻ quá 2 máy, mở app trực tiếp tại `app.wordnest.vn` |
| **Chặng 2** | **08/01 – 14/01/2027** | **Phân Cấp 4 Gói · Thanh Toán PayOS · Kho Đề Sạch** | Tự chuyển khoản QR PayOS mở gói sau 5 giây; phân đúng 4 Level (`Trải Nghiệm` · `Tự Học` · `Gia Sư Pro` · `Lớp Học`); tách sạch đề bản quyền ngoài; hoàn thiện bộ **Đề Thực Chiến WordNest** + lời giải 200/200 câu |
| **Chặng 3** | **15/01 – 19/01/2027** | **Trang Giới Thiệu `wordnest.vn` & Bật Quảng Bá** | Website giới thiệu sản phẩm + bảng giá + nhận danh sách chờ (Waitlist); chạy nội dung TikTok/Facebook & kết nối CLB Tiếng Anh trường đại học |
| **Chặng 4 (10 ngày Test)** | **20/01 – 29/01/2027** | **Thử Nghiệm Thực Tế Với 50–100 Sinh Viên & Vá Lỗi** | Mở Closed Beta miễn phí cho nhóm test thật (nhiều tài khoản đăng nhập cùng lúc), kiểm tra tải hệ thống, sửa sạch lỗi vặt & chuẩn bị đếm ngược |
| **NGÀY RA MẮT** | **30/01/2027** | **Mở Bán Chính Thức Đợt 1 (300 suất Founders)** | Mở cổng đăng ký & thanh toán công khai trên `wordnest.vn`, hỗ trợ khách đầu tiên & đo doanh thu |

---

## CHI TIẾT TỪNG GIAI ĐOẠN (AI LÀM GÌ ↔ BẠN LÀM GÌ)

### CHẶNG 1: Setup Hệ Thống Cho Nhiều Người Dùng & Nhiều Tài Khoản (01/01 – 07/01/2027)

**Mục tiêu:** Biến app đang chạy cá nhân thành hệ thống phục vụ hàng trăm/hàng ngàn tài khoản độc lập, không bị lẫn dữ liệu của nhau và không bị dùng chùa API.

1. **Tách sạch dữ liệu theo từng tài khoản (Cloudflare D1):**
   - Tạo đủ bảng lưu tài khoản, gói đang dùng, lịch sử đơn hàng, hạn mức gọi Cô My theo tháng, danh sách thiết bị đăng nhập, mã OTP email, báo lỗi câu hỏi.
   - Đảm bảo Học viên A đăng nhập máy khác vẫn giữ nguyên kho từ vựng FSRS, sổ tay lỗi sai và lịch sử làm đề; Học viên A tuyệt đối không nhìn thấy dữ liệu Học viên B.
2. **Luồng Tự Đăng Ký / Đăng Nhập mượt cho người mới:**
   - Đăng ký bằng Email + mã xác nhận 6 số (gửi qua Resend miễn phí 3.000 mail/tháng).
   - Nút **Đăng nhập nhanh bằng Google** (1 chạm trên Web & điện thoại).
   - Luồng **Quên mật khẩu** tự cấp lại qua email (không cần Admin ngồi reset tay).
3. **Chống chia sẻ tài khoản & Bảo mật đa người dùng:**
   - Giới hạn **tối đa 2 thiết bị đăng nhập cùng lúc** (đăng nhập máy thứ 3 sẽ tự đá máy thứ 1).
   - Chặn spam đăng ký/gọi API quá tốc độ (Rate Limit) để bảo vệ túi tiền API của bạn.
4. **Đưa Web App lên tên miền thật (`app.wordnest.vn`) & Kho Media (`media.wordnest.vn`):**
   - Đẩy toàn bộ file nghe MP3 & ảnh đề thi lên Cloudflare R2 (miễn phí 10GB, không giới hạn lượt nghe).
   - Cắm cờ `COMMERCIAL_BUILD=true` để bản Web công khai sạch 100% bản quyền (không chứa đề sách lậu).
5. **Việc bạn cần chuẩn bị trong tuần này:**
   - Mua tên miền **`wordnest.vn`** (~450k–600k/năm) và gửi quyền trỏ Cloudflare.
   - Đăng ký tài khoản miễn phí **Resend** (gửi email OTP) và bật **Cloudflare R2**.
   - Nộp hồ sơ **Hộ Kinh Doanh (HKD)** online để kịp duyệt mở cổng PayOS tuần sau.

---

### CHẶNG 2: Phân Cấp 4 Gói · Thanh Toán PayOS · Kho Đề Thực Chiến (08/01 – 14/01/2027)

**Mục tiêu:** Người dùng bấm nâng cấp → quét mã QR chuyển khoản → **sau 5 giây tài khoản tự lên gói**, hệ thống tự chia đúng quyền lợi và không bị lỗ tiền API.

1. **Khóa đúng 4 Level tài khoản (từ ngữ dễ hiểu, không dùng thuật ngữ kỹ thuật):**
   - **Level 1 — `Trải Nghiệm` (0đ):** 2 bộ đề mẫu (1 TOEIC + 1 IELTS), xem lời giải tiếng Việt 15 câu đầu (từ câu 16 làm mờ mời nâng cấp), 3 lượt hỏi Cô My/ngày, tối đa 100 từ FSRS.
   - **Level 2 — `Tự Học` (119k Early-Bird / 149k/năm):** Mở 100% kho Đề Thực Chiến + 100% lời giải chi tiết 200/200 câu + không giới hạn FSRS/YouTube/Game + tùy chọn tự dán khóa cá nhân (hướng dẫn 60 giây có hình).
   - **Level 3 — `Gia Sư Pro` (49k Early-Bird / 59k/tháng · 149k/3 tháng):** Full quyền lợi Tự Học + **600 lượt hỏi Cô My/tháng** (200 lượt đầu giọng Aoede tự nhiên, lượt 201–600 tự chuyển mượt giọng Hoài My 0đ) + **15 lượt chấm IELTS Speaking/Writing/tháng**.
   - **Level 4 — `Lớp Học / CLB` (39k/HV/tháng từ 20 người):** Bảng tạo mã kích hoạt hàng loạt cho CLB Đại học & lớp học.
2. **Tích hợp thanh toán VietQR tự động qua PayOS:**
   - Chọn gói → Hiện mã QR ngân hàng đúng số tiền & nội dung → Khách chuyển khoản xong là hệ thống tự xác nhận, tự cộng ngày sử dụng, gửi email biên lai.
   - Có trang Quản trị (Admin) cho bạn xem doanh thu trong ngày, danh sách khách hàng, tạo mã giảm giá (`FOUNDER300`, mã CLB...) và nút **bật gói tay 1 chạm** phòng trường hợp ngân hàng nghẽn.
3. **Hoàn thiện Kho Đề Thực Chiến WordNest (sạch bản quyền, không gắn chữ AI vào tên đề):**
   - Đổi sạch giao diện sang tên **`Đề Thực Chiến WordNest`** (giữ chữ AI riêng cho Cô My).
   - Biên soạn & kiểm định 3 lớp (AI làm đề mù) các bộ đề TOEIC đủ 4 mức điểm + IELTS mẫu, kèm lời giải chi tiết 200/200 câu & nút **Ôn nhanh từ vựng trước khi thi** nối vào FSRS.
4. **Việc bạn cần chuẩn bị trong tuần này:**
   - Hoàn tất tài khoản **PayOS** (khi có giấy HKD) và gửi 3 mã kết nối cho AI cắm vào hệ thống.
   - Thử chuyển khoản thật **2.000đ** để tự mắt thấy tài khoản tự động lên Pro sau 5 giây.

---

### CHẶNG 3: Trang Giới Thiệu `wordnest.vn` & Chiến Dịch Quảng Bá (15/01 – 19/01/2027)

**Mục tiêu:** Khi mọi người tìm kiếm hoặc bấm link từ TikTok/Facebook, họ thấy ngay trang web uy tín, đẹp mắt, xem được video demo Cô My, xem bảng giá rõ ràng và đăng ký giữ suất ra mắt.

1. **Dựng Trang Giới Thiệu `wordnest.vn`:**
   - Giới thiệu rõ 3 điểm ăn tiền nhất: *Ôn Từ Vựng FSRS ⇄ Luyện Đề Thực Chiến*, *Lời giải 200/200 câu tiếng Việt cho người mất gốc*, *Gia sư 1-1 Cô My giảng bằng giọng nói*.
   - Bảng so sánh 4 gói minh bạch + Nút **"Dùng thử miễn phí ngay"** dẫn thẳng vào `app.wordnest.vn` + Form nhận email ưu đãi 300 suất Early-Bird.
   - Đủ trang Chính sách bảo mật, Điều khoản sử dụng, Hướng dẫn thanh toán & Liên hệ hỗ trợ.
2. **Kích hoạt Quảng bá trên Mạng Xã Hội & CLB Trường Đại Học:**
   - **TikTok / Reels (1 video ngắn/ngày):** Quay màn hình thật cảnh bấm vào đề, xem giải thích tiếng Việt, Cô My gạch dẫn chứng bằng giọng nói (kịch bản đã chuẩn bị sẵn trong gói quảng bá).
   - **Facebook Group sinh viên (TOEIC / IELTS / các trường ĐH):** Chia sẻ tài liệu ôn từ vựng + tặng 50–100 suất test sớm miễn phí có quà tặng gói Tự Học/Pro.
   - **Liên hệ 5–10 CLB Tiếng Anh Đại học:** Dùng bộ **Slide Trình Chiếu Đối Tác** đã làm sẵn (`WordNest_Partner_Pitch_Deck_Final_2027.pptx`) để mời hợp tác: *Miễn phí 100% tài khoản cho Ban Chủ Nhiệm CLB + Tặng buổi thi thử online cho thành viên*.

---

### CHẶNG 4: 10 Ngày Test Thực Tế Nhiều Người Dùng & Ra Mắt (20/01 – 30/01/2027)

1. **20/01 – 25/01 (Closed Beta 50–100 sinh viên thật):**
   - Mời bạn bè, thành viên CLB vào đăng ký tài khoản thật, làm đề thật, gọi Cô My thật trên cả điện thoại (iPhone/Android) lẫn máy tính.
   - Thu thập toàn bộ báo lỗi câu hỏi / lỗi giao diện qua nút "Báo lỗi" trong app và cho AI vá sạch ngay trong ngày.
   - Theo dõi chi phí API thực tế trên 100 người dùng để chắc chắn biên lợi nhuận an toàn.
2. **26/01 – 29/01 (Tổng duyệt & Đếm ngược Ra mắt):**
   - Dọn dữ liệu rác, khóa bản ổn định, kiểm tra lại cổng PayOS & email OTP lần cuối.
   - Đăng bài đếm ngược 3 ngày trên TikTok, Facebook, gửi email nhắc toàn bộ danh sách chờ (Waitlist) về ưu đãi **300 suất Founders ngày 30/01**.
3. **30/01/2027 — NGÀY RA MẮT CHÍNH THỨC (SOFT LAUNCH):**
   - Mở công khai toàn bộ hệ thống trên `wordnest.vn` & `app.wordnest.vn`.
   - Trực hỗ trợ tin nhắn khách hàng mới, theo dõi đơn hàng PayOS tự động về tài khoản và ghi nhận phản hồi để chuẩn bị bùng nổ tiếp Đợt 2 (18/02/2027 — mùa thi HK2).
