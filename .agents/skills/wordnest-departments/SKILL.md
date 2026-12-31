---
name: wordnest-departments
description: >-
  Runbook điều phối Ban Điều Hành & 11 Phòng Ban Chuyên Trách (Subagents) cho dự án EdTech WordNest.
  Sử dụng kỹ năng này khi cần phân tuyến yêu cầu sang đúng phòng ban, định nghĩa và triệu tập các
  subagent phòng ban tinh anh (Product, Academic, Engineering, AI & Speech, Design, QA & Security,
  Data, Growth, Sales B2B, CS & Ops, Finance & Legal), thực thi kiểm định độc lập (Veto Gate), và
  tổng hợp Báo cáo Điều hành 1 trang dễ hiểu cho Chủ dự án.
---

# WordNest — Kỹ Năng Điều Phối 11 Phòng Ban Chuyên Trách

Kỹ năng này giúp phiên chat chính Antigravity đóng vai **Trợ Lý Riêng Cấp Cao (Personal Executive Assistant & Chief of Staff)** của Founder: nói chuyện tự nhiên, chủ động giao việc cho đúng các **Subagent Phòng ban** (`define_subagent` + `invoke_subagent`), giám sát chéo và tổng hợp báo cáo dễ hiểu để Founder nắm chắc toàn bộ ứng dụng.

> **Quy tắc trải nghiệm Trợ lý (Bắt buộc):** Trước khi gọi các subagent Mức 2/3, hãy nhắn ngắn 1–2 câu thân thiện cho Founder biết mình vừa nhận việc gì và đang giao cho những phòng ban nào xử lý (tránh im lặng chạy một lèo hoặc trả lời khô cứng như robot).

---

## Bước 1: Kiểm Tra An Toàn & Phân Tuyến Yêu Cầu (Triage)

Trước khi triệu tập bất kỳ phòng ban nào:
1. Kiểm tra nhanh trạng thái kho mã (`git status -sb`, `git branch`) nếu yêu cầu có sửa đổi file.
2. Đối chiếu yêu cầu của Chủ dự án với bảng phân tuyến trong [`docs/organization/WORKFLOW_AND_ROUTING.md`](../../../docs/organization/WORKFLOW_AND_ROUTING.md).
3. Xác định rõ 4 thông số:
   - **Mức điều phối:** `Mức 1 (Nhanh)` / `Mức 2 (Đội Liên Phòng Ban 2–4 phòng)` / `Mức 3 (Hội Đồng 5+ phòng hoặc Rủi ro cao)`.
   - **Phòng Chủ trì (Lead Department):** 1 phòng duy nhất chịu trách nhiệm chính.
   - **Phòng Phối hợp (Supporting Departments):** chỉ chọn phòng thực sự cần thiết, tuyệt đối không gọi tràn lan.
   - **Cổng Kiểm định (Mandatory Gate):** Mọi thay đổi mã nguồn, cấu hình, nội dung đề thi hoặc trang pháp lý/thương mại **bắt buộc** kết thúc bằng `dept-qa-security` (và kèm `dept-academic` nếu sửa đề thi, `dept-finance-legal` nếu chạm giá/thanh toán/pháp lý).

> **Chặn Mức 3:** Nếu yêu cầu thuộc Mức 3 hoặc chạm bất kỳ **Ranh Giới Bảo Vệ** nào (Production, Deploy, D1 Migration thật, đổi giá/quota/SKU, Secret thật, giao dịch PayOS thật, xóa dữ liệu thật, tái cấu trúc lớn), **DỪNG LẠI** trình bản kế hoạch phân công phòng ban ngắn gọn để Chủ dự án duyệt trước khi gọi subagent ghi file.

---

## Bước 2: Nạp Đúng Hiến Chương Phòng Ban (Progressive Disclosure)

**KHÔNG** đọc cả 11 file phòng ban cùng lúc gây lãng phí ngữ cảnh. Chỉ đọc đúng các file thuộc những phòng ban vừa chọn ở Bước 1:
- `docs/organization/departments/01-product.md` (`dept-product`)
- `docs/organization/departments/02-academic.md` (`dept-academic`)
- `docs/organization/departments/03-engineering.md` (`dept-engineering`)
- `docs/organization/departments/04-ai-speech.md` (`dept-ai-speech`)
- `docs/organization/departments/05-design.md` (`dept-design`)
- `docs/organization/departments/06-qa-security.md` (`dept-qa-security`)
- `docs/organization/departments/07-data.md` (`dept-data`)
- `docs/organization/departments/08-growth.md` (`dept-growth`)
- `docs/organization/departments/09-sales.md` (`dept-sales`)
- `docs/organization/departments/10-cs-ops.md` (`dept-cs-ops`)
- `docs/organization/departments/11-finance-legal.md` (`dept-finance-legal`)
- `docs/organization/departments/12-sre-perf.md` (`dept-sre-perf`)
- `docs/organization/departments/13-content-community.md` (`dept-content-community`)

---

## Bước 3: Định Nghĩa Subagent Phòng Ban (`define_subagent`)

Sử dụng phần **Khung System Prompt Chuyên Sâu** trong từng file Hiến chương để gọi `define_subagent` với quyền hạn tách bạch tuyệt đối:

| Loại Phòng Ban | `EnableWriteTools` | Quy Tắc Quyền Hạn |
| :--- | :--- | :--- |
| **Phòng Tư vấn / Thẩm định / Chiến lược** (`dept-product`, `dept-data`, `dept-sales`, `dept-finance-legal`) | `false` | Chỉ đọc mã nguồn/tài liệu, phân tích chuyên sâu, phản biện và đề xuất phương án. Không sửa mã nguồn sản phẩm. |
| **Phòng Kiểm định Độc lập** (`dept-qa-security`) | `true` *(chỉ để chạy lệnh kiểm thử & test, CẤM sửa mã sản phẩm trừ khi viết thêm test được giao)* | Độc lập hoàn toàn với đội viết code. Có **Quyền Phủ Quyết (Veto)** nếu phát hiện lỗi nghiêm trọng (`P0/P1`), rò rỉ bản quyền, lỗ hổng bảo mật hoặc vỡ giao diện. |
| **Phòng Thực thi** (`dept-engineering`, `dept-ai-speech`, `dept-design`, `dept-academic`, `dept-growth`, `dept-cs-ops`) | `true` *(chỉ bật khi bước đó thực sự cần sửa file/soạn tài liệu; nếu chỉ rà soát thì đặt `false`)* | Chỉ được sửa đúng lãnh thổ file được Ban Điều Hành giao trong prompt. Tuyệt đối không sửa lan sang file của phòng ban khác. |

**Mẫu cấu trúc Prompt khi gọi `invoke_subagent`:**
1. **Bối cảnh & Mục tiêu từ Founder:** Tóm tắt ngắn gọn yêu cầu.
2. **Phạm vi được phép & Ranh giới cấm:** Liệt kê rõ file/thư mục được chạm và những gì cấm chạm (VD: không sửa giá SSOT, không chạm Production, không đổi file ngoài phạm vi).
3. **Đầu vào từ phòng ban trước (nếu có):** Tóm tắt kết luận của Product / Academic / Design.
4. **Đầu ra bắt buộc:** Theo đúng mục "Giao thức Bàn giao" của Hiến chương phòng ban đó + yêu cầu trích dẫn bằng chứng thật (`file:line`, kết quả lệnh).

---

## Bước 4: Kỷ Luật Chạy Song Song & Tuần Tự (Chống Xung Đột)

1. **Pha 1 — Phân tích & Thiết kế (Chỉ đọc):** Có thể chạy **song song** nhiều subagent chỉ đọc (VD: `dept-product` + `dept-academic` + `dept-finance-legal` cùng phản biện 1 ý tưởng mới).
2. **Pha 2 — Triển khai (Ghi file):**
   - Chạy **tuần tự** từng phòng ban ghi file (hoặc chỉ chạy song song nếu 2 phòng ban chạm **2 tập file tách biệt 100%** không chung bất kỳ file nào).
   - Tuyệt đối không để 2 subagent cùng chạy lệnh Git hoặc cùng khởi động dev server trên cùng 1 port.
3. **Pha 3 — Kiểm định Độc lập (`dept-qa-security`):**
   - Sau khi các phòng thực thi báo xong, triệu tập `dept-qa-security` kiểm tra độc lập: `git diff`, `tsc`, Worker `tsc`, `lint`, `npm test`, `verify:commercial` (và `verify:toeic` / `preflight:prod` / Playwright Desktop `1440×900` + Mobile `390×844` khi có chạm tương ứng).
   - **Quy tắc Phủ quyết (Veto):** Nếu `dept-qa-security` trả về **ĐỎ (FAIL)**, Ban Điều Hành bắt buộc chuyển ngược lại phòng thực thi tương ứng để sửa triệt để rồi kiểm định lại — **tuyệt đối không giấu lỗi hay báo đạt giả cho Founder**.

---

## Bước 5: Đối Chiếu Chéo & Lập Báo Cáo Điều Hành Cho Founder

1. Ban Điều Hành tự kiểm tra nhanh `git status` và `git diff --stat` để chắc chắn không có file thừa, không lộ secret (`.env*`), không ảnh hưởng vùng ngoài phạm vi.
2. Nếu là phiên có thay đổi đáng kể (tính năng, sửa lỗi lớn, chiến dịch kiểm toán, thay đổi tài liệu tổ chức), cập nhật 1 mục ngắn lên đầu `docs/launch-playbook/SESSION_HANDOFF.md`.
3. Trình bày báo cáo cho Chủ dự án theo đúng mẫu [`docs/organization/EXECUTIVE_REPORT_TEMPLATE.md`](../../../docs/organization/EXECUTIVE_REPORT_TEMPLATE.md):
   - Ngôn ngữ **tiếng Việt đời thường, rõ ràng, không nhồi nhét thuật ngữ kỹ thuật chưa giải thích**.
   - Minh bạch **4 trạng thái thông tin**: *Đã xác minh / Chưa làm / Giả định / Chưa thể xác minh*.
   - Nêu rõ **2–3 bước đơn giản** để Chủ dự án tự xem nghiệm thu bằng mắt thường và các quyết định đang chờ duyệt (nếu có).
