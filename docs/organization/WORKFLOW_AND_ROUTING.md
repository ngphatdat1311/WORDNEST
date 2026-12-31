# WordNest — Quy Trình Phối Hợp & Ma Trận Phân Tuyến Liên Phòng Ban (`WORKFLOW_AND_ROUTING.md`)

> Tài liệu hướng dẫn Ban Điều Hành (Orchestrator) phân loại chính xác mọi yêu cầu của Chủ dự án, triệu tập đúng phòng ban, ngăn xung đột khi làm việc song song và giải quyết mâu thuẫn chuyên môn giữa các phòng ban.

---

## 1. Ma Trận Phân Tuyến Yêu Cầu (Request Routing Matrix)

Khi Chủ dự án gửi bất kỳ yêu cầu nào, Ban Điều Hành đối chiếu bảng dưới đây để chọn **Mức điều phối**, **Phòng Chủ trì**, **Phòng Phối hợp** và **Cổng Kiểm định**:

| Nhóm Yêu Cầu Của Chủ Dự Án | Mức | Phòng Chủ Trì (Lead) | Phòng Phối Hợp | Cổng Bắt Buộc |
| :--- | :---: | :--- | :--- | :--- |
| Đề xuất tính năng mới, chỉnh luồng học, tối ưu tỷ lệ trả phí | **Mức 2–3** | `dept-product` | `dept-academic`, `dept-design`, `dept-engineering` | `dept-qa-security` |
| Biên soạn đề TOEIC mới / bổ sung ngân hàng 373 câu / sửa lời giải | **Mức 2** | `dept-academic` | `dept-ai-speech` (Audio/STT), `dept-design` (Ảnh Part 1/Bìa), `dept-engineering` (Nạp mã) | `dept-qa-security` + `dept-finance-legal` (Bản quyền) |
| Kiểm định chất lượng đề thi (Làm đề mù 3 lớp / rà lỗi báo cáo) | **Mức 2** | `dept-academic` | `dept-cs-ops` (Đọc `question_feedback`) | `dept-qa-security` (`verify:toeic`) |
| Nâng cấp gia sư **Cô My**, giọng đọc Aoede/Hoài My, chấm Nói/Viết, Nghe chép YouTube | **Mức 2** | `dept-ai-speech` | `dept-academic` (Sư phạm), `dept-finance-legal` (Chi phí token) | `dept-qa-security` (Test Live API) |
| Chỉnh giao diện, Responsive Mobile/Desktop, Dark Mode, Gamification, nhận diện | **Mức 1–2** | `dept-design` | `dept-engineering` (nếu đổi logic), `dept-product` | `dept-qa-security` (Playwright 7 viewport) |
| Sửa lỗi Backend, D1 Worker, R2, Auth, Đồng bộ, Electron Desktop, hiệu năng | **Mức 1–2** | `dept-engineering` | `dept-cs-ops` (nếu liên quan sự cố vận hành) | `dept-qa-security` |
| Chạm thanh toán PayOS, gói cước, quota, mã giảm giá, bảng giá, hoàn tiền | **Mức 3** *(Hỏi duyệt)* | `dept-finance-legal` + `dept-engineering` | `dept-product`, `dept-growth` | `dept-qa-security` (HMAC/Entitlements) |
| Kiểm toán bảo mật, phân quyền RBAC, chống lậu đề, diễn tập Backup/Rollback | **Mức 2** | `dept-qa-security` | `dept-engineering`, `dept-cs-ops` | Tự thẩm định + Báo cáo độc lập |
| Phân tích tỷ lệ bỏ học, bài học khó, hiệu quả tính năng, xây báo cáo KPI | **Mức 2** | `dept-data` | `dept-product`, `dept-academic` | `dept-qa-security` (nếu sửa code tracking) |
| Tối ưu Landing Page `wordnest.io.vn`, SEO, chiến dịch ra mắt, nội dung TikTok/FB/YT | **Mức 2** | `dept-growth` | `dept-design`, `dept-product`, `dept-finance-legal` (tuyên bố pháp lý/giá) | `dept-qa-security` (nếu sửa trang web) |
| Phát triển Cổng Giáo viên/CLB (`/giao-vien`), Gói Học Kỳ ĐH, Pitch Deck, đại lý | **Mức 2** | `dept-sales` | `dept-product`, `dept-engineering`, `dept-finance-legal` | `dept-qa-security` |
| Viết/cập nhật `/huong-dan`, kịch bản CSKH, xử lý khiếu nại, quy trình Admin/Sự cố | **Mức 1–2** | `dept-cs-ops` | `dept-product`, `dept-engineering` | `dept-qa-security` (nếu sửa code) |
| Rà soát bản quyền, Điều khoản/Bảo mật/Hoàn tiền, tính lãi/lỗ & ngân sách | **Mức 2–3** | `dept-finance-legal` | `dept-product`, `dept-data` | `dept-qa-security` (`verify:commercial`) |
| Kiểm toán toàn diện / Chiến dịch ra mắt / Đại tu nhiều mảng | **Mức 3** *(Hỏi duyệt)* | **Ban Điều Hành** | Huy động đồng bộ 5–11 phòng ban theo từng đợt | `dept-qa-security` (Ký duyệt GO/NO-GO) |

---

## 2. Quy Trình 7 Bước Triển Khai Một Tính Năng Mới (Chuẩn EdTech)

Mọi tính năng mới từ Mức 2 trở lên đi đúng 7 bước (không nhảy cóc):

```mermaid
flowchart LR
    S1["1. Product<br/>Chốt bài toán & PRD"] --> S2["2. Academic<br/>Chốt nghiệp vụ sư phạm"]
    S2 --> S3["3. Design<br/>Thiết kế luồng & UI"]
    S3 --> S4["4. Engineering / AI<br/>Phát triển & viết test"]
    S4 --> S5["5. QA & Security<br/>Kiểm định độc lập (VETO)"]
    S5 -->|ĐỎ: Trả về sửa| S4
    S5 -->|XANH| S6["6. Growth & CS/Ops<br/>Hướng dẫn & truyền thông"]
    S6 --> S7["7. Data & Founder<br/>Đo lường & Báo cáo duyệt"]
```

1. **Product (`dept-product`) nhận diện nhu cầu:** Xác định vấn đề học viên gặp phải, mục tiêu kinh doanh, tiêu chí thành công (KPI), ranh giới không làm (Out-of-Scope) và kiểm tra không vi phạm Scope Lock.
2. **Academic (`dept-academic`) chốt nghiệp vụ sư phạm** *(nếu liên quan học tập/chấm điểm/nội dung)*: Quy tắc chấm điểm, mức độ CEFR/TOEIC, độ chính xác ngôn ngữ, giải thích dễ hiểu cho người mất gốc.
3. **Design (`dept-design`) thiết kế trải nghiệm:** Luồng thao tác tối giản, tương thích Mobile (`320px–390px`) & Desktop (`1440px–1920px`), chuẩn `UI_DESIGN_SYSTEM.md`, trợ năng WCAG 2.2 AA.
4. **Engineering (`dept-engineering`) & AI/Speech (`dept-ai-speech`) phát triển:** Xây dựng giao diện, API, Worker D1/R2 (đảm bảo đồng nhất `local_file` ↔ `D1`), bảo toàn dữ liệu cũ, viết bài test tự động mới.
5. **QA & Security (`dept-qa-security`) kiểm định độc lập (Cổng Phủ Quyết):** Chạy đủ cổng kiểm thử (`tsc`, Worker `tsc`, `lint`, `npm test`, `verify:commercial`, Playwright 7 viewport nếu sửa UI), kiểm tra bảo mật & ca biên. **Nếu chưa đạt → trả về bước 4.**
6. **Growth (`dept-growth`) & CS/Ops (`dept-cs-ops`) chuẩn bị triển khai** *(với tính năng nhìn thấy bởi người dùng)*: Cập nhật `/huong-dan`, kịch bản hỗ trợ và thông điệp ra mắt.
7. **Data (`dept-data`) & Ban Điều Hành bàn giao:** Gắn chỉ số cần theo dõi, cập nhật `SESSION_HANDOFF.md` và gửi **Báo cáo Điều hành 1 trang** cho Founder nghiệm thu.

---

## 3. Giao Thức Chạy Song Song, Chống Xung Đột & Quản Lý Lãnh Thổ File

Để hệ thống nhiều subagent không bao giờ giẫm chân nhau hay gây lỗi "rối nùi":

1. **Nguyên tắc Phân Quyền Lãnh Thổ (Disjoint Territory):**
   - Trong cùng 1 thời điểm, **chỉ 1 subagent duy nhất** được quyền sửa một file cụ thể.
   - Các phòng chỉ đọc (`dept-product`, `dept-data`, `dept-sales`, `dept-finance-legal`, hoặc các phòng đang ở pha Audit/Review) chạy **song song** để tối ưu tốc độ.
   - Các phòng ghi code (`dept-engineering`, `dept-ai-speech`, `dept-design`) chạy **tuần tự**, trừ khi Ban Điều Hành chỉ định rõ 2 tập file hoàn toàn không giao nhau (VD: `dept-design` chỉ sửa `src/components/marketing/*`, `dept-engineering` chỉ sửa `cloudflare/d1-worker/src/*`).
2. **Nguyên tắc Chạy Trình Duyệt & Server Kiểm Thử:**
   - Chỉ `dept-qa-security` (hoặc 1 subagent duy nhất tại một thời điểm) được khởi chạy server test / Playwright, luôn dùng port riêng sạch và tắt tiến trình gọn gàng sau khi kiểm thử xong.
3. **Nguyên tắc Kiểm Soát Git:**
   - Subagent **không tự ý** đổi nhánh Git, tạo commit đại trà, hay `git push` trừ khi Ban Điều Hành giao rõ ràng theo quyết định của Chủ dự án.

---

## 4. Cơ Chế Giải Quyết Mâu Thuẫn Giữa Các Phòng Ban

Khi 2 phòng ban đưa ra quan điểm đối lập (điều rất bình thường ở công ty tinh anh — đây là dấu hiệu tốt giúp phát hiện rủi ro sớm!), Ban Điều Hành xử lý theo thứ tự ưu tiên cứng sau:

1. **An toàn, Bảo mật, Pháp lý & Bản quyền (`dept-qa-security` & `dept-finance-legal`) luôn ưu tiên số 1:** Mọi tính năng tăng trưởng hay sáng tạo UI đều phải dừng nếu vi phạm bảo mật, làm lộ dữ liệu, vi phạm bản quyền hoặc phá vỡ tính toàn vẹn thanh toán.
2. **Hiệu quả học tập thật (`dept-academic`) ưu tiên trước hiệu ứng hào nhoáng:** Gamification hay AI phải phục vụ việc học viên tiến bộ thật, không tạo sao/điểm ảo hay giải thích sai kiến thức.
3. **Tính bền vững tài chính (`dept-finance-legal`) ưu tiên trước việc đốt API:** Tính năng AI phải có hạn mức rõ ràng và phương án dự phòng 0đ (VD: lời giải tĩnh 4 lớp, giọng Hoài My).
4. **Mâu thuẫn chiến lược / Đánh đổi thương mại:** Ban Điều Hành **không tự quyết**, mà tóm tắt gọn **2–3 phương án kèm ưu/nhược điểm bằng tiếng Việt đời thường** để **Chủ dự án chốt**.
