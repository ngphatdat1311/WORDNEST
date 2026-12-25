# WordNest v3.0 — Sổ Bàn Giao Ca Giữa Các Phiên AI (Session Handoff Log)

> **Quy tắc bắt buộc:**
> - **Đầu phiên mới:** AI đọc file này để biết chính xác phiên trước đã làm tới đâu, tránh làm lại hoặc làm lệch nhánh.
> - **Cuối phiên:** AI BẮT BUỘC thêm 1 mục nhật ký mới lên **TRÊN CÙNG** (dưới dòng phân cách) trước khi báo cáo cho Chủ dự án.

---

## Trạng thái Hiện tại (Khởi tạo & Chốt thông số ngày 25/12/2026)
- **Phiên bản mã nguồn hiện tại:** `v2.14.3` (nhánh `main`).
- **Thông số Chủ dự án ĐÃ CHỐT:** Tên miền **`wordnest.vn`** (`app.wordnest.vn` / `media.wordnest.vn`) · Cổng thanh toán **PayOS** · AI bắt đầu chạy từ ngày **26/12/2026**.
- **Phiên tiếp theo cần chạy:** **`S01`** (Ngày 26/12/2026 — Ca 1 · Chế độ Mức Cao `High`).
- **Tài khoản / Hạ tầng Chủ dự án đang tiến hành từ 25/12 (xem File Excel `02_Checklist_Viec_Cua_Ban_Founder.xlsx`):**
  - [ ] Tên miền `wordnest.vn` (mua tại nhà đăng ký VN & trỏ Nameserver sang Cloudflare)
  - [ ] Tài khoản Resend Email (Free Tier) & API Key gửi OTP (`no-reply@wordnest.vn`)
  - [ ] Bucket Cloudflare R2 (`wordnest-exam-media` -> `media.wordnest.vn`)
  - [ ] Hồ sơ Hộ Kinh Doanh (HKD) & tài khoản Merchant **PayOS**
  - [ ] Quỹ API Gemini Pay-as-you-go (~1.000.000đ) cho Gói Pro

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
