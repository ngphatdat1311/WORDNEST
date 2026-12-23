# WordNest — Quy Ước Bắt Buộc Cho Mọi Phiên AI (Antigravity)

> File này lưu lại toàn bộ quy chuẩn cố định của chủ dự án WordNest để mọi phiên làm việc sau tự động tuân thủ ngay lập tức.

## 1. Quy Trình Tự Động Khi Chủ Dự Án Gửi Link Đề / Bộ Đề Mới

Chỉ cần người dùng gửi **link Google Drive** hoặc **file đề thi mới** (TOEIC / IELTS), AI trong phiên phải **tự động thực hiện trọn gói từ đầu đến cuối** (không hỏi vòng vo, không tạo tool upload cho người dùng cuối):

1. **Không dùng API Gemini để gen đề:**
   - API Gemini **chỉ** dùng cho **Thầy Tấn Tài** chat và chỉ bài 1-1 trong phòng thi.
   - Toàn bộ đề LaTeX (`.tex`), tách từng Test lẻ, cắt ảnh bìa sách thật, và nạp Transcript Listening theo mốc giờ đều do **chính AI (Antigravity) trong phiên tự xử lý offline và nạp tĩnh vào mã nguồn**.
2. **Tách từng Test riêng & Soạn LaTeX chuẩn (`public/exams-latex/<id>.tex`):**
   - Nếu 1 cuốn sách có nhiều đề (VD: 5 đề hoặc 10 đề), bắt buộc **tách riêng từng Test** (`Test 1`, `Test 2`, ..., `Test N`) và gom cùng `bookGroup` để trong Thư viện đề thi hiện **1 thẻ bìa sách + hàng nút chọn `Test 1..N`**.
   - Dùng đúng cú pháp WordNest LaTeX (`\badge`, `\title`, `\subtitle`, `\section*`, `\begin{exambox}`, `\begin{enumerate}`, `\item[101.]`, `\blank[101]`, `\textbf{(A)}...\textbf{(D)}`, và `\includegraphics[Chú thích]{/exam-images/<ten-anh>.jpg}` cho tranh Part 1 / biểu đồ Part 3–4–7 / IELTS Writing Task 1).
   - Lọc sạch watermark/QR/footer rác, **không** dính lỗi escape `\0`, **không** để lộ đáp án/giải thích lên đề thi của học sinh.
   - Mặc định mở thẳng bản **LaTeX chuẩn** để người dùng vào là làm bài ngay.
3. **Cắt ảnh bìa sách thật (`public/exam-covers/<id>.jpg`):**
   - Cắt trực tiếp từ **Trang 1 PDF** (cắt bỏ lề dưới chứa QR/watermark nếu có, tối ưu `< 25KB`, `360×480`), khai báo trong `REAL_BOOK_COVERS` tại `src/lib/drive-exam-catalog.ts`.
4. **Audio phát liền mạch & Nạp sẵn Transcript theo mốc giờ (`public/exams-transcripts/<id>.json`):**
   - Đăng ký mọi Google Drive PDF/MP3 ID vào `ALLOWED_DRIVE_MEDIA` trong `src/lib/drive-exam-catalog.ts` (stream qua `/api/drive-media` chuẩn HTTP Range 206).
   - Audio Listening phát 1 lèo liên tục.
   - Nạp sẵn Transcript JSON có mốc thời gian (`{ examId, totalDurationSec, segments: [{ qStart, qEnd, part, startSec, endSec, text }] }`) để khi đang phát tới bất kỳ mốc nào (VD: `14:30`), **Thầy Tấn Tài** biết ngay khúc đó đang nói gì mà không cần đợi gen.
5. **Cập nhật phiên bản Kho Đề (tách riêng với phiên bản App):**
   - Tăng `catalogVersion`, `updatedAt`, `totalExams`, `highlights` đồng thời ở cả `src/lib/exam-catalog-version.ts` và `public/exams-manifest.json`.
6. **Kiểm thử, Build, Commit & Push lên GitHub (`origin main`):**
   - Chạy `npx tsc --noEmit && npm run lint && npm test && npm run build:electron`.
   - `git add -A && git commit ... && git push origin main`.
   - Khởi động lại server production (nếu đang chạy local) để người dùng F5 kiểm tra ngay.

## 2. Quy Ước Cố Định Về Giáo Viên & Giao Diện

- **Tên giáo viên:** Luôn là **Thầy Tấn Tài** (không dùng giọng nói TTS cho thầy; chỉ giữ giọng đọc từ vựng chuẩn Google Translate TTS tại `/api/tts`).
- **Quyền thêm/xóa đề:** Chỉ Admin (qua chat với Antigravity) mới thêm/xóa đề thư viện; **không** hiện nút upload PDF hay nút xóa trên đề thư viện cho người dùng cuối.
- **Tài liệu chi tiết:** Xem thêm `docs/EXAM_INTEGRATION_GUIDE.md`.

## 3. Quy Ước Bắt Buộc Về Test Live (Mọi Đợt Rà Soát / Sửa Lỗi — KHÔNG Cần Nhắc Lại)

- **Bắt buộc chạy Test Live thật trước khi báo cáo hoặc phát hành:** Mọi đợt kiểm tra, rà soát, nâng cấp AI hay chỉnh giao diện **không được chỉ chạy `tsc` / unit test tĩnh**, mà **phải khởi chạy server thật và kiểm thử live toàn diện**:
  1. **Test Live API & AI thật:** Gọi trực tiếp endpoint (`/api/exam-tutor`, `/api/ai-coach`, `/api/tutor-companion`, `/api/lookup`, `/api/translate`, `/api/tts`, ...) với API Key thực tế để kiểm chứng HTTP 200, model thật (`⚡ Flash` / `🧠 Pro`), tốc độ TTFT, streaming NDJSON, lọc `part.thought`, và chất lượng nội dung trả lời (không âm thầm rơi về Offline).
  2. **Test Live Giao diện & Tương tác trên trình duyệt thật (Playwright Chromium):** Kiểm tra cả Desktop (`1440×900`) và Mobile (`390×844`), chụp ảnh màn hình thực tế để soi trực tiếp lỗi hiển thị, tràn ngang, nút trùng lặp, chữ bị cắt, markdown thô (`*...*`), ảnh bìa/ảnh Part 1 (`naturalWidth > 0`), 0 lỗi console & 0 lỗi page.
  3. **Test Toàn vẹn Kho Đề `.tex`:** Đảm bảo 0 lỗi trộn 2 cột OCR, 0 trùng lặp `(A)`/đáp án 8 nút, 0 trùng `Directions:`, đủ ảnh Part 1 và khớp `qSpec` 100%.
