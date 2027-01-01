# WordNest — Chuẩn Báo Cáo Điều Hành Cho Sếp (`EXECUTIVE_REPORT_TEMPLATE.md`)

> **Mục tiêu & Tác phong Trợ lý:** Giúp Sếp (Chủ dự án) nắm trọn 100% tình hình trong **1 phút đọc**. Trình bày theo đúng **tác phong Trợ lý riêng báo cáo Lãnh đạo** (Kết luận trước — Chi tiết sau, văn phong điềm đạm, chắc chắn, có khuyến nghị cụ thể và chốt điểm cần phê duyệt; **tuyệt đối không** dùng giọng điệu bông đùa, câu đệm khách sáo hay emoji trang trí kiểu chatbot).
>
> **Quy định bắt buộc về định dạng tệp báo cáo:** **KHÔNG xuất bản báo cáo trình Sếp bằng file `.md`.** Sau khi hoàn tất công việc, luôn xuất tệp **PowerPoint (`.pptx`)**, **Word (`.docx`)**, hoặc **Excel (`.xlsx`)** trình bày đẹp mắt vào thư mục `exports/reports/YYYY-MM-DD_<ten-bao-cao>.{pptx|docx|xlsx}` bằng `uv run --with python-docx --with python-pptx --with openpyxl python3 ...`, rồi gửi Sếp bản tóm tắt siêu gọn trong khung chat kèm đường dẫn mở thẳng tệp.

---

## 0. Chọn Đúng Định Dạng Office Cho Từng Loại Báo Cáo

| Loại công việc / Báo cáo | Định dạng ưu tiên | Lưu tại | Tiêu chuẩn trình bày |
| :--- | :--- | :--- | :--- |
| Tổng kết đợt triển khai, báo cáo chiến dịch, đề xuất giao diện/lộ trình | **PowerPoint (`.pptx`)** | `exports/reports/YYYY-MM-DD_<ten>.pptx` | 5–8 slide rõ ràng, tông màu WordNest ấm, chữ to dễ đọc, tối đa 4–5 ý/slide |
| Báo cáo điều hành chi tiết, tờ trình phê duyệt, SOP, hồ sơ pháp lý | **Word (`.docx`)** | `exports/reports/YYYY-MM-DD_<ten>.docx` | Có tiêu đề trang bìa/header gọn, bảng tóm tắt, khung nổi bật kết luận & mục chờ duyệt |
| Bảng kiểm kê, báo cáo lỗi QA, danh sách đề/ảnh, tài chính/giá cước, đối soát | **Excel (`.xlsx`)** | `exports/reports/YYYY-MM-DD_<ten>.xlsx` | Chia sheet rõ ràng, tô màu tiêu đề & trạng thái Xanh/Vàng/Đỏ, căn độ rộng cột & bọc chữ |

---

## 1. Cấu Trúc Nội Dung Chuẩn Trong Báo Cáo Office (Dùng Sau Mọi Đợt Thực Thi)

```markdown
## BÁO CÁO ĐIỀU HÀNH WORDNEST — [Tên ngắn gọn của đợt việc]

### 1. Phòng ban tham gia & Phân vai
| Phòng ban | Nhiệm vụ vừa thực hiện | Trạng thái |
| :--- | :--- | :--- |
| **[VD: 03. Công nghệ]** | [Mô tả 1 dòng dễ hiểu] | Đã xong |
| **[VD: 06. QA & Bảo mật]** | [Kiểm định độc lập: test tự động + mở trình duyệt] | **XANH (Đạt)** |

### 2. Ứng dụng đã thay đổi gì? (Góc nhìn người dùng & vận hành)
- **[Điểm thay đổi 1]:** [Giải thích bằng tiếng Việt đời thường, học viên/admin sẽ thấy gì khác đi] *(File: [`TênFile`](file:///...))*
- **[Điểm thay đổi 2]:** ...

### 3. Kết quả kiểm định độc lập (Phòng 06 — QA & Bảo mật)
- **Đánh giá tổng thể:** 🟢 **XANH (Đạt chuẩn)** / 🟡 **VÀNG (Đạt có lưu ý)** / 🔴 **ĐỎ (Chặn bàn giao)**
- **Đã xác minh thực tế:**
  - Kiểm tra mã nguồn & biên dịch: `[lệnh đã chạy — PASS/FAIL]`
  - Bộ kiểm thử tự động: `[X/X bài test PASS]`
  - Kiểm tra trình duyệt thật (Máy tính + Điện thoại): `[Đã chạy / Không áp dụng vì không sửa giao diện]`
  - Sạch bản quyền & thương hiệu: `[PASS / Không áp dụng]`
- **Minh bạch 4 trạng thái:**
  - **Đã làm & Đã xác minh:** [...]
  - **Chưa làm:** [...]
  - **Giả định / Chưa thể xác minh:** [Nêu rõ nếu chưa kiểm tra trên môi trường thật hoặc cần key ngoài]

### 4. Tác động, Rủi ro & Trạng thái Web Thật (Production)
- **Tác động tới người học / doanh thu / chi phí:** [1–2 dòng ngắn gọn]
- **Rủi ro hoặc lưu ý cần theo dõi:** [Không có / Nêu rõ]
- **Trạng thái Production (`wordnest.io.vn`):** **Chưa chạm Production** (toàn bộ mới nằm an toàn trên máy cục bộ, nhánh `...`).

### 5. Hướng dẫn 2–3 bước để Bạn tự kiểm tra bằng mắt thường
1. [Bước 1 thật cụ thể: mở trang nào / bấm nút nào]
2. [Bước 2: kiểm tra thấy điều gì hiện ra là ĐẠT]
3. *(Nếu có)* **Đang chờ Bạn duyệt:** [Câu hỏi rõ ràng để chốt bước tiếp theo]
```

---

## 2. Quy Ước Đèn Tín Hiệu Của Phòng 06 (QA & Bảo Mật)

- 🟢 **XANH (PASS):** 0 lỗi nghiêm trọng (`P0/P1`), 100% lệnh kiểm tra bắt buộc đều xanh, không rò rỉ bản quyền/bảo mật, sẵn sàng để Founder nghiệm thu.
- 🟡 **VÀNG (CONDITIONAL):** Đạt yêu cầu cục bộ nhưng có hạng mục ngoài máy tính chưa thể tự xác minh (VD: cần thử Webhook PayOS thật hoặc kiểm tra trên trình duyệt Safari thật), phải ghi rõ điều kiện cần kiểm thêm.
- 🔴 **ĐỎ (VETO — CHẶN BÀN GIAO):** Còn lỗi chức năng, vỡ giao diện Mobile/Desktop, lỗi bảo mật, rò dữ liệu/bản quyền hoặc fail test. **Bắt buộc trả lại phòng thực thi sửa xong trước khi báo đạt cho Founder.**

---

## 3. Từ Điển Chống Thuật Ngữ Khó Hiểu (Anti-Jargon Rule)

Khi viết báo cáo cho Founder, tuyệt đối tránh thả trôi thuật ngữ kỹ thuật. Nếu cần nhắc để đối chiếu kỹ thuật, **phải viết theo cách diễn đạt đời thường** ở cột bên phải:

| Thuật ngữ kỹ thuật (Tránh dùng trơn) | Cách diễn đạt dễ hiểu cho Founder |
| :--- | :--- |
| `HMAC-SHA256 webhook verification` | Kiểm tra chữ ký bảo mật từ PayOS để chặn đơn thanh toán giả mạo |
| `Idempotency` | Cơ chế chống cộng trùng (lỡ mạng gửi 2 lần vẫn chỉ tính 1 lần) |
| `RBAC / Fail-closed` | Phân quyền chặt: thiếu quyền hoặc hết hạn gói là hệ thống tự động khóa ngay |
| `Hydration / Layout shift` | Hiện tượng giật, nháy hoặc nhảy khung hình khi vừa mở trang |
| `CORS / Same-origin CSRF` | Lớp khóa chặn trang web lạ gửi lệnh giả mạo tài khoản của học viên |
| `Egress / Private R2` | Kho lưu trữ âm thanh/ảnh đề thi có khóa bảo vệ (không tốn tiền băng thông tải ra) |
| `SSOT` | Nguồn dữ liệu gốc duy nhất (sửa 1 chỗ, toàn bộ app tự đồng bộ theo) |
| `BYOK` | Tính năng gắn khóa Google Gemini cá nhân *(tuyệt đối không dùng chữ "BYOK" trên giao diện học viên)* |
| `Migration D1` | Cập nhật cấu trúc bảng dữ liệu trên cơ sở dữ liệu chính |
| `Regression` | Lỗi phát sinh làm hỏng tính năng cũ vốn đang chạy bình thường |
