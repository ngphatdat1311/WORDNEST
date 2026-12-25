# WordNest v3.0 — Sổ Bàn Giao Ca Giữa Các Phiên AI (Session Handoff Log)

> **Quy tắc bắt buộc:**
> - **Đầu phiên mới:** AI đọc file này để biết chính xác phiên trước đã làm tới đâu, tránh làm lại hoặc làm lệch nhánh.
> - **Cuối phiên:** AI BẮT BUỘC thêm 1 mục nhật ký mới lên **TRÊN CÙNG** (dưới dòng phân cách) trước khi báo cáo cho Chủ dự án.

---

## Phiên Tinh Chỉnh App #2 — 25/12/2026 (Khuya) — Sửa Cô My Hết Lặp & Khóa Quy Chuẩn Gen Đề Cho Mọi Phiên Sau
- **Nhiệm vụ đã hoàn thành:**
  - [x] Sửa triệt để lỗi Cô My lặp lại bài giải cũ & câu sáo rỗng Part 1 khi học viên hỏi nối tiếp: tách chế độ **Lượt 1 (giải gọn 3 mục sạch chữ, không chêm tiếng Anh trần)** vs **Lượt 2+ (đối thoại nối tiếp tự nhiên, nhớ 6 lượt gần nhất theo đúng `questionId`, trả lời thẳng 1–3 câu nói & 3–6 dòng chữ, không lặp khung 3 mục)**.
  - [x] Gửi đầy đủ `customExamContext` cho đề **Đi chợ Tự lắp đề** để hỏi Cô My hoạt động 100% (hết lỗi 404).
  - [x] Ghi khóa toàn bộ quy chuẩn gen đề (2 kiểu đề: **Đề Thực Chiến Full** + **Ngân hàng Đi chợ Tự lắp đề**, bắt buộc kèm **Ôn nhanh từ vựng/bẫy trước khi thi**, **ẩn sách bản quyền ngoài**, **bỏ chữ AI khỏi tên đề**, **lệnh chạy local không đăng nhập**) vào `AGENTS.md` (Mục 4) để mọi phiên AI sau tự hiểu ngay khi Chủ dự án yêu cầu gen đề!
- **Các file chính đã sửa:** `src/app/api/exam-tutor/route.ts`, `src/components/exam/ExamStudio.tsx`, `src/types/exam.ts`, `AGENTS.md`, `docs/launch-playbook/SESSION_HANDOFF.md`.
- **Kết quả tự kiểm chứng (Self-Test):**
  - `tsc --noEmit`: 0 lỗi · `eslint`: 0 lỗi, 0 cảnh báo · `npm test`: **179/179 PASS**.
  - Test Live API thật (`/api/exam-tutor` 3 lượt liên tiếp trên Q1 Nghe + 1 lượt trên đề Đi Chợ + `/api/tutor-tts` giọng Aoede HTTP 200 356KB WAV): **PASS 100%**, giọng & chữ tự nhiên, không lặp lại.
- **Ghi chú cho phiên kế tiếp:**
  - Đang ở giai đoạn **25/12 – 31/12 (Chủ dự án tự tinh chỉnh App)** — tiếp tục làm đúng các chỉnh sửa hoặc gen thêm đề (hỏi ngắn 1 câu nếu chưa rõ gen Đề Full 200 câu hay bổ sung câu cho Đi chợ Tự lắp đề).
  - Server local không đăng nhập chạy bằng: `WORDNEST_AUTH_MODE=local_file WORDNEST_D1_WORKER_URL="" WORDNEST_D1_API_SECRET="" WORDNEST_CLOUD_URL="" WORDNEST_DEV_AUTO_LOGIN=1 npm run dev`.

---

## Phiên Tinh Chỉnh App #1 — 25/12/2026 (Tối) — Tự Tinh Chỉnh Sản Phẩm (Trước 01/01)
- **Nhiệm vụ đã hoàn thành:**
  - [x] Ẩn toàn bộ 59 đề sách nạp bên ngoài có bản quyền (ETS / Hackers / YBM / Sinagong / Cambridge) khỏi giao diện người dùng (chỉ giữ lại kho **Đề Thực Chiến WordNest** sạch bản quyền, đổi sạch tên bỏ chữ "AI" khỏi tên đề).
  - [x] Xây tính năng **Ôn nhanh Từ vựng & Dạng câu trước khi thi (`ExamWarmupModal`)**: xem từ vựng trọng tâm + loa phát âm + nghĩa + ví dụ + nút lưu 1 chạm vào **Kho Từ Vựng FSRS v5**, kèm tab **Dạng câu & Bẫy thường gặp** (mở được ngay từ thẻ đề, màn hình chào và thanh công cụ phòng thi).
  - [x] Xây không gian **Đi chợ Tự lắp đề & Trộn ngẫu nhiên (`CustomExamBuilderPanel`)** chạy từ ngân hàng **48 câu hỏi thực chiến tạo sẵn (`custom-question-bank.ts`)** gồm 6 chủ đề từ vựng (*Ăn uống & Nấu ăn*, *Xây dựng & Kỹ thuật*, *Nghề nghiệp & Văn phòng*, *Du lịch & Khách sạn*, *Tài chính & Mua sắm*, *Y tế & Dịch vụ*) và 5 dạng cấu trúc ngữ pháp + bẫy đề thật.
  - [x] Nâng cấp Phòng thi: thêm hộp **Giải thích chi tiết Tiếng Việt + Công thức + Cảnh báo bẫy** ngay dưới từng câu (`InlineAnswerDock`) và thanh lọc **Luyện từng phần (`Part 1..7`)** trong `WordPaperEditor`.
  - [x] Chạy local dev **không cần đăng nhập** tại `http://localhost:3000` (`WORDNEST_DEV_AUTO_LOGIN=1`).
- **Các file chính đã tạo / chỉnh sửa:**
  - `src/types/exam.ts`, `src/lib/ai-generated-exams.ts`, `src/lib/exam-warmup-data.ts`, `src/lib/custom-question-bank.ts`
  - `src/components/ExamView.tsx`, `src/components/exam/ExamWarmupModal.tsx`, `src/components/exam/CustomExamBuilderPanel.tsx`, `src/components/exam/ExamStudio.tsx`, `src/components/exam/InlineAnswerDock.tsx`, `src/components/exam/WordPaperEditor.tsx`, `src/components/exam/ExamRoadmapMindMap.tsx`, `src/components/dictation/AudioUploadModal.tsx`
  - `tests/custom-exam-builder.test.ts`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `tsc --noEmit / eslint / npm test`: **PASS 100%** (179/179 unit tests xanh).
  - Test Live Playwright Desktop (`1440×900`) & Mobile (`390×844`): **PASS 100%** (0 lỗi console, 0 lỗi page, 0 tràn ngang, 0 đề bản quyền bên ngoài lộ ra, FSRS lưu +12 từ thành công, Đi chợ lắp đề & xem giải thích mượt).
- **Ghi chú bàn giao:** Vẫn đang trong giai đoạn **25/12 – 31/12 Chủ dự án tự tinh chỉnh App**; tiếp tục nghe góp ý và chỉnh đúng chỗ Chủ dự án muốn.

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
