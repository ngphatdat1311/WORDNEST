# 📚 Quy Chuẩn Tích Hợp Bộ Đề Thi Mới Vào WordNest (Admin-Only Guide)

> **Nguyên tắc:** Người dùng cuối **không** tự nạp đề PDF (tránh sai sót định dạng, lệch đáp án và khó đồng bộ). Mọi bộ đề chính thức trong phòng thi được Admin (hoặc AI trong phiên làm việc mới) tích hợp trực tiếp vào mã nguồn theo quy chuẩn dưới đây.

---

## 1. Kiến Trúc Kho Đề & Stream Trực Tiếp (Zero Repo Bloat)

| Thành phần | Đường dẫn | Vai trò |
| :--- | :--- | :--- |
| **Danh mục tài nguyên gốc** | `src/lib/exam-resource-library.ts` | Lưu danh sách link Google Drive thư mục bộ sách (ETS, YBM, Hackers, Sinagong, Cambridge/Mindset IELTS). |
| **Kho đề thi chính thức** | `src/lib/drive-exam-catalog.ts` | Chứa toàn bộ **49 bộ đề thật** (`DRIVE_LIBRARY_EXAMS`) + bảng allowlist `ALLOWED_DRIVE_MEDIA` (1.140+ file PDF & Audio MP3 thật). |
| **Streaming Proxy chuẩn Range** | `src/app/api/drive-media/route.ts` | Stream trực tiếp PDF (`application/pdf`) và Audio MP3 (`audio/mpeg`) từ Google Drive có hỗ trợ `HTTP 206 Partial Content / Accept-Ranges: bytes` (mở sách 350MB trong ~1–2s và phát Audio liên tục 1 lèo + tua mượt). Chỉ cho phép file ID nằm trong `ALLOWED_DRIVE_MEDIA`. |
| **Phòng thi & Audio liên tục** | `src/components/exam/PdfExamViewer.tsx`, `InlineAnswerDock.tsx`, `ExamStudio.tsx` | Chọn đáp án trực tiếp ngay trên đề, phát Audio MP3 liên tục 1 lèo (tự nối sang track tiếp theo), gửi mốc thời gian đang nghe (`MM:SS`) & chữ trên trang đề cho **Thầy Tấn Tài** ở cột chat bên phải. |

---

## 2. Quy Trình Khi Admin Có Bộ Đề Mới Ở Phiên Sau

Khi bạn có thêm link thư mục Google Drive (hoặc file PDF + Audio MP3) mới, chỉ cần gửi cho AI kèm câu:
> *"Tích hợp bộ đề mới này vào WordNest theo đúng chuẩn trong `docs/EXAM_INTEGRATION_GUIDE.md`"*

AI sẽ tự động thực hiện đúng 5 bước sau:

1. **Thêm link thư mục vào `src/lib/exam-resource-library.ts`** với đúng `category` (`toeic_tests` hoặc `ielts`), `group` (`ETS`, `YBM`, `Hackers`, `Sinagong`, `Cambridge`...), `level`, `track`.
2. **Quét danh sách file công khai trong thư mục Drive** (qua `https://drive.google.com/embeddedfolderview?id=<FOLDER_ID>#list`, đệ quy qua thư mục con `AUDIO`, `Test`...) để thu thập toàn bộ:
   - File PDF đề **Listening (LC)** và **Reading (RC)** (hoặc sách tổng hợp).
   - File PDF **Transcript / Script** và **Key / Answer**.
   - Danh sách file **Audio MP3 gốc** (sắp xếp tự nhiên `Test 1 -> Test 2 -> ...`).
3. **Cập nhật `src/lib/drive-exam-catalog.ts`:**
   - Đăng ký mọi Google Drive File ID hợp lệ vào `ALLOWED_DRIVE_MEDIA` (`{ mime: 'application/pdf' | 'audio/mpeg', name }`).
   - Thêm mục tương ứng vào `RAW_DRIVE_EXAMS`:
     - Đề Listening: `skill: 'listening'`, gắn `pdfUrl`, `audioUrl` (track đầu tiên), `audioTracks` (toàn bộ danh sách MP3 để phát liên tục 1 lèo), `transcriptPdfUrl`, `answerKeyPdfUrl`.
     - Đề Reading: `skill: 'reading'`, gắn `pdfUrl`, `answerKeyPdfUrl`.
   - Tuyệt đối **không** tạo đề mẫu giả lập nếu đã có đề thật từ thư viện.
4. **Tăng phiên bản Kho Đề (tách riêng khỏi phiên bản App):**
   - Cập nhật `catalogVersion` (VD: `"2026.12.22-2"`), `updatedAt`, `totalExams`, và `highlights` ở cả 2 file:
     - `public/exams-manifest.json`
     - `src/lib/exam-catalog-version.ts`
   - Hệ thống `/api/exam-updates` sẽ tự động phát hiện bộ đề mới và hiện banner **"Có Bộ Đề Mới"** tách biệt hoàn toàn với thông báo cập nhật App!
5. **Kiểm tra chất lượng & tương thích:**
   - Chạy `npx tsc --noEmit && npm run lint && npm test`.
   - Test `HEAD /api/drive-media?id=<PDF_ID>` và `<AUDIO_ID>` xác nhận trả về `HTTP 200` + `Accept-Ranges: bytes`.
   - Build lại `npm run build:electron` và chạy `npm run test:e2e`.
6. **Commit sạch trên nhánh `main` và khởi động lại server.**

---

## 3. Ghi Chú Về Đề Nghe (TOEIC / IELTS Listening)

- **Phát liên tục 1 lèo:** Trình phát `<audio>` trong `ListeningAudioBar` dùng file MP3 gốc từ bộ đề, tự động chuyển sang file kế tiếp khi nghe hết (`onEnded`), hỗ trợ chỉnh tốc độ `0.85x / 1.0x / 1.15x / 1.25x`.
- **Hỏi Thầy Tấn Tài bất kỳ câu nghe nào:** Khi bấm `Hỏi Thầy câu X` hoặc gõ câu hỏi ở khung chat bên phải, hệ thống tự đính kèm tên file Audio đang phát, mốc thời gian (`MM:SS`) và nội dung trang đề PDF/Transcript đang mở để **Thầy Tấn Tài** giải thích chính xác khúc câu đó nói gì, từ khóa và bẫy đồng âm.

---

## 4. Quy Chuẩn Soạn Đề LaTeX Tĩnh, Ảnh Bìa Sách & Transcript Timecode (Offline — Không Dùng API Gen Đề)

> **Nguyên tắc bắt buộc:** API Gemini **chỉ** dùng cho **Thầy Tấn Tài** trò chuyện và chỉ bài 1-1. Toàn bộ đề LaTeX, ảnh bìa sách, tách Test lẻ và Transcript theo mốc giờ đều do **Antigravity soạn trực tiếp trong phiên làm việc** và nạp sẵn dạng file tĩnh:

1. **Ảnh bìa sách thật (`public/exam-covers/<id>.jpg`):**
   - Cắt trực tiếp từ **Trang 1 PDF** (đã cắt bỏ 8% lề dưới chứa QR/watermark, resize chuẩn `360×480`, dung lượng `< 25KB`).
   - Khai báo trong `REAL_BOOK_COVERS` tại `src/lib/drive-exam-catalog.ts` → hiển thị tự động ở đầu thẻ sách trong `ExamView.tsx`.
2. **Tách từng Test lẻ & Đề LaTeX chuẩn (`public/exams-latex/<id>.tex`):**
   - Nếu 1 cuốn sách có nhiều đề (VD: 10 đề ETS 2024 RC), tách riêng thành `Test 1`..`Test 10` và gom chung `bookGroup` để trong Thư viện đề thi hiện **1 bìa sách + hàng nút chọn `Test 1 .. Test 10`**.
   - Dùng đúng cú pháp học thuật WordNest (`\badge`, `\title`, `\subtitle`, `\section*`, `\begin{exambox}`, `\begin{enumerate}`, `\item[101.]`, `\blank[101]`, `\textbf{(A)}...`), **không** dính watermark, **không** để lộ đáp án/giải thích lên đề thi của học sinh.
3. **Nạp sẵn Transcript Listening theo mốc thời gian (`public/exams-transcripts/<id>.json`):**
   - Cấu trúc `{ examId, totalDurationSec, segments: [{ qStart, qEnd, part, startSec, endSec, text }] }`.
   - Khi học sinh đang nghe ở bất kỳ mốc giờ nào (VD: `14:30`), `ExamStudio.tsx` tự tra đúng đoạn `startSec <= sec <= endSec` đã nạp sẵn và gửi cho **Thầy Tấn Tài** ngay lập tức.
