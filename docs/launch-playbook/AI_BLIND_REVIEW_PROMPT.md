# Quy Trình AI Độc Lập Kiểm Định Mù Đề Thi 3 Lớp (Tiết Kiệm 100% Chi Phí CTV Ban Đầu)

> Dùng tài liệu này cho các phiên **Kiểm định Mù (Blind Review)** bộ đề AI TOEIC/IELTS mới sinh ra.
> **NGUYÊN TẮC TỐI THƯỢNG:** Phiên AI kiểm định BẮT BUỘC phải là một **phiên chat hoàn toàn mới** (không dùng chung phiên vừa tạo đề) và **KHÔNG ĐƯỢC đọc file đáp án (`*-answers.json`) trước khi tự giải xong 200 câu!**

## Lớp 1A — Giải Đề Mù (Blind Solving) Cho Đề Trắng
1. Đọc duy nhất 2 file đề trắng (`drafts/<id>-lc.tex` + kịch bản lời thoại `drafts/<id>-lc-script.json` **đã che cột đáp án** + `drafts/<id>-rc.tex`).
2. Tự giải lần lượt từ Câu 1 đến Câu 200 như một chuyên gia TOEIC 990, với mỗi câu xuất JSON:
   - `q`: số câu
   - `chosen`: `A|B|C|D`
   - `confidence`: `100%` | `medium` | `ambiguous`
   - `evidence`: trích nguyên văn câu dẫn chứng trong bài/lời thoại
   - `flagReason`: nếu thấy câu có 2 đáp án đều có lý, ngữ pháp gượng, hoặc bẫy sai logic → ghi rõ lý do!
3. Chỉ SAU KHI giải xong toàn bộ 200 câu mới mở `drafts/<id>-answers.json` để so sánh tự động:
   - **Mọi câu lệch đáp án (`chosen !== official`)** → **CỜ ĐỎ BẮT BUỘC VIẾT LẠI!**
   - **Mọi câu `confidence !== '100%'` hoặc có `flagReason`** → **CỜ VÀNG BẮT BUỘC SIẾT CHẶT!**

## Lớp 1B — Kiểm Ngược 6 Ảnh Part 1 Bằng AI Vision
1. Mở trực tiếp từng file ảnh `drafts/<id>-q1.jpg` ... `q6.jpg` bằng công cụ đọc ảnh.
2. Đối chiếu với 4 câu thoại `(A)–(D)` của từng câu Part 1:
   - Câu đúng có **nhìn thấy rõ 100%** trên ảnh thật không?
   - 3 câu sai có câu nào **vô tình cũng đúng** do AI vẽ thêm chi tiết nền thừa không?
   - Nếu sai lệch → sửa câu thoại cho khớp 100% ảnh thật hoặc vẽ lại ảnh đó!

## Lớp 1C — Kiểm Ngược Audio MP3 Thành Phẩm & Thống Kê Kỹ Thuật
1. Chạy kiểm tra tự động:
   - Đủ 100 câu LC + 100 câu RC, không trùng lặp số câu, không dính lỗi LaTeX `\0` hoặc lộ đáp án.
   - Tỷ lệ phân bổ `A / B / C / D` mỗi phương án nằm trong **22% – 28%**, không quá 3 đáp án liên tiếp giống nhau.
   - Mọi segment trong `*-lc-transcript.json` có `startSec < endSec` tăng dần đều, không âm, khớp tổng thời lượng file MP3 (`ffprobe`).
   - Nghe/kiểm ngược ít nhất các đoạn có số tiền, mã sản phẩm, ngày giờ và tên riêng để đảm bảo TTS không đọc sai.

## Tiêu chuẩn Nghiệm thu Để Được Phép Xuất Bản OTA
- **0 câu Cờ Đỏ**, **0 câu Cờ Vàng chưa xử lý**, **6/6 ảnh Part 1 khớp ảnh thật 100%**, **0 lỗi transcript/audio**.
- Ghi kết quả kiểm định vào `docs/launch-playbook/SESSION_HANDOFF.md` và báo cáo ngắn gọn cho Chủ dự án.
