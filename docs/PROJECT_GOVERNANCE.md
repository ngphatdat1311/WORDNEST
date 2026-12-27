# WordNest — Quy Ước Quản Trị & Phối Hợp Dự Án (`PROJECT_GOVERNANCE.md`)

> Tài liệu hướng dẫn làm việc lâu dài cho dự án **WordNest**. Mọi phiên làm việc mới của **Antigravity** bắt buộc đọc tài liệu này trước khi thực hiện bất kỳ thao tác phân tích, sửa mã nguồn hay vận hành nào để duy trì thống nhất mô hình phối hợp 3 vai trò giữa **Chủ dự án**, **ChatGPT** và **Antigravity**.

---

## 1. Vai trò

- **Chủ dự án (Founder / Product Owner):** Người quyết định mục tiêu, định hướng sản phẩm, mức độ ưu tiên thương mại và phê duyệt cuối cùng cho mọi thay đổi quan trọng (kiến trúc, nghiệp vụ, từng Phase triển khai, dữ liệu production).
- **ChatGPT (Product Architect / Tech Lead / Reviewer):** Phụ trách phân tích yêu cầu, phản biện phương án, thiết kế giải pháp và kiến trúc, xây dựng prompt triển khai chi tiết theo từng Phase, review báo cáo của Antigravity, đánh giá rủi ro và nghiệm thu đầu ra.
- **Antigravity (Developer):** Trực tiếp đọc mã nguồn thực tế, kiểm chứng hiện trạng hệ thống, triển khai đúng phạm vi được phê duyệt, viết và chạy kiểm thử, tự review diff trước khi bàn giao và báo cáo trung thực kèm bằng chứng cụ thể.

---

## 2. Quy trình phối hợp

Mọi đầu việc triển khai, nâng cấp hoặc kiểm toán lớn phải vận hành theo vòng lặp 7 bước:

1. **Chủ dự án** trao đổi mục tiêu, nhu cầu và bài toán với **ChatGPT**.
2. **ChatGPT** phân tích, phản biện, chốt thiết kế và soạn prompt triển khai cụ thể (nêu rõ phạm vi, tiêu chí nghiệm thu và ranh giới cấm).
3. **Chủ dự án** chuyển prompt triển khai cho **Antigravity**.
4. **Antigravity** thực hiện đúng phạm vi được duyệt, chạy kiểm chứng thực tế, tự review diff và lập báo cáo kèm bằng chứng.
5. **Chủ dự án** gửi báo cáo của Antigravity cho **ChatGPT**.
6. **ChatGPT** review độc lập, phản biện các điểm còn rủi ro/thiếu sót và đề xuất bước tiếp theo (duyệt qua Phase mới, yêu cầu sửa lỗi trước khi duyệt, hoặc dừng điều chỉnh thiết kế).
7. **Chủ dự án** đưa ra quyết định phê duyệt chính thức cho bước tiếp theo.

---

## 3. Nguyên tắc phê duyệt

- **Không tự chuyển Phase** khi chưa có phê duyệt rõ ràng từ Chủ dự án.
- **Hoàn thành một Phase không đồng nghĩa được phép bắt đầu Phase tiếp theo.** Kết thúc mỗi Phase phải dừng lại, báo cáo đầy đủ và chờ phê duyệt.
- **Phê duyệt kiến trúc không đồng nghĩa phê duyệt triển khai.** Khi mới chốt hướng kiến trúc hoặc bản kế hoạch, tuyệt đối chưa được sửa mã nguồn.
- **Phê duyệt code local không đồng nghĩa cho phép migration production hoặc deploy.** Mọi thao tác trên môi trường local/test tách biệt hoàn toàn với môi trường thật.
- **Phê duyệt riêng bắt buộc cho mọi thao tác rủi ro cao:**
  - Thao tác trên môi trường production.
  - Chạy migration hoặc câu lệnh ghi/sửa/xóa cơ sở dữ liệu thật (Cloudflare D1, R2...).
  - Deploy hoặc rollback Worker / ứng dụng web / bản phát hành.
  - Đọc, tạo, nạp hoặc thay đổi secrets, API keys, mật khẩu, token.
  - Thực hiện giao dịch thanh toán thật hoặc thay đổi cấu hình cổng thanh toán (PayOS).
  - Truy cập hoặc chỉnh sửa dữ liệu người dùng thật.
- **Nếu phạm vi không rõ hoặc có xung đột giữa các yêu cầu:** Dừng lại và hỏi Chủ dự án xác nhận, tuyệt đối không tự suy diễn rồi triển khai.

---

## 4. Nguyên tắc kỹ thuật

- **Không tự ý refactor diện rộng** ngoài phạm vi đầu việc/finding đã được phê duyệt.
- **Không tự thay đổi kiến trúc, nghiệp vụ hoặc chính sách sản phẩm** (ví dụ: giá bán, SKU, chính sách cộng dồn hạn gói, cơ chế phân quyền, luồng thanh toán) ngoài phạm vi được giao.
- **Ưu tiên cao nhất cho bảo toàn dữ liệu, tương thích ngược (backward compatibility) và khả năng rollback rõ ràng** ở cả tầng code, tầng deployment và tầng cơ sở dữ liệu.
- **Không coi test pass là bằng chứng duy nhất về tính đúng đắn.** Cần kiểm chứng hành vi thực tế, ca biên (edge cases), dữ liệu độc lập (golden vectors/kịch bản thật), khả năng fail-closed khi lỗi mạng/dữ liệu xấu, và tính nhất quán giữa các runtime (ví dụ: Next.js Node runtime vs Cloudflare Worker Web Crypto).
- **Mọi kết luận phải đi kèm bằng chứng kiểm chứng được:** đường dẫn file, vị trí dòng code, lệnh đã chạy, kết quả test/lint/typecheck, log thực tế hoặc kết quả truy vấn chỉ đọc.
- **Phân biệt rạch ròi 4 trạng thái thông tin trong mọi báo cáo:**
  1. **Đã làm / Đã xác minh** (có bằng chứng trực tiếp).
  2. **Chưa làm** (nằm ngoài phạm vi Phase hoặc đang chờ duyệt).
  3. **Giả định** (chưa được chứng minh thực nghiệm).
  4. **Chưa thể xác minh** (thiếu quyền truy cập, thiếu dữ liệu thật hoặc cần kiểm tra trên Dashboard/môi trường ngoài).

---

## 5. Mục tiêu sản phẩm

WordNest tập trung phục vụ **sinh viên tự học tiếng Anh**, bắt đầu từ **TOEIC**.

- **Sứ mệnh cốt lõi:** Xây dựng một hệ thống tự học có khả năng **hướng dẫn, cá nhân hóa, đánh giá và chứng minh năng lực thực chất**, giúp người học giảm tối đa sự phụ thuộc vào trung tâm luyện thi và giáo viên kèm cặp truyền thống.
- **Vai trò của AI:** AI trong WordNest là **nền tảng hỗ trợ học tập dài hạn** (phân tích năng lực, phát hiện lỗ hổng kiến thức, thích ứng lộ trình, giải thích và đồng hành 1-1), **không chỉ là một chatbot hỏi-đáp đơn lẻ**.
- Mọi quyết định kỹ thuật, thiết kế dữ liệu và giao diện đều phải phục vụ mục tiêu học tập thực chất và vận hành bền vững lâu dài của sản phẩm.

---

## 6. Quy tắc khi mở phiên Antigravity mới

Trước khi bắt đầu công việc ở bất kỳ phiên mới nào, Antigravity bắt buộc thực hiện theo đúng trình tự sau:

1. **Đọc tài liệu này (`docs/PROJECT_GOVERNANCE.md`) trước tiên** để nắm vững vai trò, ranh giới phê duyệt và chuẩn báo cáo.
2. **Đọc các tài liệu bối cảnh liên quan** trong repository (như `AGENTS.md`, `docs/launch-playbook/MASTER_AI_BRIEF.md`, `docs/launch-playbook/SESSION_HANDOFF.md`, tài liệu kiến trúc/kế hoạch triển khai và báo cáo tiến độ của hạng mục đang làm).
3. **Kiểm tra trạng thái thực tế của repository:** chạy các lệnh chỉ đọc (`git status`, `git branch`, `git log -n 5`) để biết chính xác nhánh hiện tại, các thay đổi đang có và mốc commit gần nhất.
4. **Không giả định trạng thái công việc từ phiên trước** (code đã sửa, migration đã chạy, Worker đã deploy hay test đã pass) nếu chưa trực tiếp kiểm chứng lại từ file, git hoặc truy vấn chỉ đọc.
5. **Nếu phát hiện yêu cầu chưa được duyệt hoặc thiếu ngữ cảnh:** dừng lại và hỏi Chủ dự án thay vì tự quyết định hay tự mở rộng phạm vi.
6. **Khi phát sinh quyết định về sản phẩm, chính sách thương mại hoặc kiến trúc vượt phạm vi đã duyệt:** trình bày rõ vấn đề, rủi ro và các phương án lựa chọn, đồng thời **đề nghị Chủ dự án trao đổi thống nhất với ChatGPT trước** khi giao lệnh triển khai.

---

## 7. Báo cáo bắt buộc

Mỗi khi hoàn thành một Phase (hoặc một đợt fix/review), Antigravity bắt buộc báo cáo đầy đủ **8 mục sau**:

1. **Phạm vi được duyệt:** Tóm tắt chính xác những gì được phép làm và ranh giới bị cấm trong Phase.
2. **File tạo / sửa / xóa:** Danh sách chính xác từng file kèm đường dẫn và vị trí dòng thay đổi trọng yếu (phân tách rõ với các file có sẵn từ trước trong `git status` nếu có).
3. **Những gì đã thực hiện:** Mô tả ngắn gọn từng đầu việc/finding đã hoàn thành, gắn thẳng với bằng chứng code.
4. **Test và kết quả:** Lệnh kiểm thử đã chạy (`tsc`, `lint`, unit/integration tests...), số lượng pass/fail trước và sau thay đổi, cùng những gì test thực sự kiểm chứng được (phân biệt test hành vi với kiểm tra tĩnh).
5. **Rủi ro / phát hiện chưa xử lý:** Các edge cases, giới hạn kỹ thuật, điểm cần lưu ý ở Phase sau hoặc vấn đề phát sinh ngoài phạm vi hiện tại.
6. **Những gì chưa làm:** Nêu rõ các hạng mục thuộc Phase sau hoặc chưa được phép thực hiện.
7. **Trạng thái production:** Xác nhận tường minh không/đã thực hiện những gì liên quan đến D1 production, migration, Worker deployment, secrets và dữ liệu người dùng thật.
8. **Quyết định tiếp theo đang chờ:** Nêu rõ điều kiện/câu hỏi cụ thể đang chờ Chủ dự án và ChatGPT review, phê duyệt trước khi bước tiếp.
