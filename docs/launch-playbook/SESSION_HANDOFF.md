# WordNest v3.0 — Sổ Bàn Giao Ca Giữa Các Phiên AI (Session Handoff Log)

> **Quy tắc bắt buộc:**
> - **Đầu phiên mới:** AI đọc file này để biết chính xác phiên trước đã làm tới đâu, tránh làm lại hoặc làm lệch nhánh.
> - **Cuối phiên:** AI BẮT BUỘC thêm 1 mục nhật ký mới lên **TRÊN CÙNG** (dưới dòng phân cách) trước khi báo cáo cho Chủ dự án.

---

## Trạng thái Hiện tại (Cập nhật tối 25/12/2026)
- **Phiên bản mã nguồn hiện tại:** `v2.14.3` (nhánh `main` — chưa đụng vào code thương mại).
- **CHẾ ĐỘ LÀM VIỆC HIỆN TẠI (25/12/2026 → 31/12/2026): CHỦ DỰ ÁN TỰ TINH CHỈNH APP**
  - Chủ dự án cho biết hiện tại app hoạt động chưa đúng ý nên muốn dành toàn bộ giai đoạn **25/12 – 31/12/2026** để trực tiếp dùng thử và chỉ định chỉnh sửa app theo đúng ý muốn.
  - **Quy tắc cho mọi phiên AI từ 25/12 đến 31/12:** Lắng nghe và làm **ĐÚNG** phần tinh chỉnh app mà Chủ dự án yêu cầu trong phiên đó (tuyệt đối KHÔNG tự ý chạy các task setup PayOS/đa tài khoản/thương mại trước ngày 01/01/2027 trừ khi Chủ dự án yêu cầu).
- **Lịch Setup Nhiều Người Dùng, Nhiều Tài Khoản & Quảng Bá (BẮT ĐẦU TỪ 01/01/2027 → 30/01/2027):**
  - Toàn bộ lịch trình setup đa người dùng, đăng ký/đăng nhập, đồng bộ đám mây, phân cấp 4 gói, PayOS, tên miền `wordnest.vn`, kho đề sạch bản quyền, test 10 ngày và quảng bá ra mắt đã được chốt chi tiết tại **`docs/launch-playbook/LICH_SETUP_MULTIUSER_VA_QUANG_BA_2027.md`**.
- **Thông số Chủ dự án ĐÃ CHỐT sẵn cho đợt 01/01/2027:**
  - Tên miền: **`wordnest.vn`** (`app.wordnest.vn` / `media.wordnest.vn`)
  - Cổng thanh toán: **PayOS**
  - Phân cấp 4 gói: `Trải Nghiệm (0đ)` · `Tự Học (119k–149k/năm)` · `Gia Sư Pro (59k/th · 149k/3th)` · `Lớp Học / CLB (39k/HV/th)`
  - Tên kho đề (không gắn chữ AI): **`Đề Thực Chiến WordNest`** (chỉ dùng chữ AI cho Gia sư **Cô My**)
  - Mục tiêu ra mắt chính thức: **30/01/2027**
- **Đầu việc hành chính Chủ dự án chuẩn bị dần từ 01/01/2027:**
  - [ ] Mua tên miền `wordnest.vn` & trỏ về Cloudflare
  - [ ] Tạo tài khoản gửi mail OTP miễn phí (Resend) & kho lưu Audio/Ảnh miễn phí (Cloudflare R2)
  - [ ] Đăng ký Hộ Kinh Doanh (HKD) & tài khoản nhận tiền tự động **PayOS**
  - [ ] Nạp quỹ API Gemini (~1.000.000đ) cho gói Gia Sư Pro
  - [ ] Lập kênh TikTok / Facebook Page WordNest & liên hệ CLB Tiếng Anh sinh viên để quảng bá từ tuần 2 tháng 1/2027

---

### Mẫu Nhật ký Bàn Giao (Mỗi phiên AI copy mẫu này dán lên trên đây sau khi xong việc)

```markdown
## Phiên [Mã Phiên: VD S01] — [Ngày/Giờ] — [Chế độ: High / Medium]
- **Nhiệm vụ đã hoàn thành:**
  - [x] Task 1...
  - [x] Task 2...
- **Các file chính đã tạo / chỉnh sửa:** `...`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `tsc / lint / test`: PASS / FAIL
  - Test Live (API / Playwright Desktop & Mobile): PASS / Chi tiết...
- **Điểm cần Chủ dự án kiểm tra / quyết định:** (Viết dễ hiểu, không dùng từ chuyên ngành khó hiểu)
- **Ghi chú bàn giao cho phiên tiếp theo ([Mã Phiên kế]):** ...
```
