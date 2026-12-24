# WordNest — Cẩm Nang & Bộ Prompt Sản Xuất Đề TOEIC Chuẩn Form Bằng Antigravity (Quy Trình 5 Đợt)

> Tài liệu này định nghĩa **chuẩn biên soạn 100% giống form đề thi ETS TOEIC thật** (đủ 7 Part, 4 chất giọng Mỹ·Anh·Úc·Canada, có 4 mức Level, xuất PDF in ấn để duyệt trước khi phát hành) dành riêng cho quy trình **chủ dự án tạo phiên Antigravity mới để gen đề offline và xuất bản vào mục "Đề AI biên soạn"**.

---

## 1. Thang 4 Mức Level Chuẩn TOEIC (`targetLevel`)

| Mã Level | Nhãn hiển thị trên App | CEFR | Tốc độ đọc Audio | Đặc trưng từ vựng, ngữ pháp & độ khó bẫy |
|---|---|---|---|---|
| `450-550` | **450–550 · Nền tảng** | A2+ – B1 | `-4%` (chậm rõ) | Từ vựng công sở cơ bản, câu trực diện, Part 2 ít câu trả lời gián tiếp (≤20%), Part 5 tập trung từ loại & thì cơ bản, Part 7 câu hỏi tìm thông tin trực tiếp (`detail`). |
| `600-700` | **600–700 · Trung cấp** | B1 – B1+ | `+0%` (chuẩn) | Chuẩn đề thi thật mức phổ biến: Part 2 có 35–40% câu trả lời gián tiếp & bẫy đồng âm, Part 3–4 có 2 câu biểu đồ, Part 5–6 đủ mệnh đề quan hệ/bị động/giới từ, Part 7 có 20% paraphrase. |
| `750-850` | **750–850 · Khá–Giỏi** | B2 | `+3%` (tự nhiên) | Chuẩn độ khó ETS mới nhất: Part 2 ≥50% gián tiếp/hàm ý, Part 3–4 có 3 câu biểu đồ + 3–4 câu *implied meaning* (`"What does the speaker mean when..."`), Part 6 có 4 câu điền nguyên câu, Part 7 có ≥40% paraphrase & câu hỏi NOT/Inference/Cross-text. |
| `850-990` | **850–990 · Chuyên sâu** | C1 | `+6%` (nhanh tự nhiên) | Dành cho mục tiêu 900+: từ vựng thương mại–tài chính–pháp lý nâng cao, bẫy suy luận chéo 3 văn bản (Triple Passages), câu hỏi từ vựng theo ngữ cảnh khó, giọng đọc tự nhiên có nối âm & câu trả lời cực kỳ gián tiếp. |

---

## 2. Cấu Trúc Chuẩn Form Đề Thi ETS TOEIC (Tách 2 Đề LC + RC Chung 1 Bộ)

Mỗi bộ đề AI biên soạn (VD: **`WordNest AI TOEIC 750–850 · Bộ 1`**) được tách thành **2 đề riêng gom chung `bookGroup`** giống hệt chuẩn ETS hiện tại:

### A. Đề Listening (`LC` — 100 câu · 45 phút · ID: `toeic-ai-<level>-t<n>-lc`)
| Part | Câu số | Số lượng | Yêu cầu chuẩn form ETS |
|---|---:|---:|---|
| **Part 1: Photographs** | 1–6 | 6 câu | **6 ảnh chụp đen trắng/thực tế sắc nét** tạo bằng `image-generator` (tả người làm hành động, 2 người tương tác, khung cảnh không người). Mỗi câu có 4 phát biểu `(A)–(D)` chỉ đọc trong Audio (trên đề chỉ in ảnh + `(A) (B) (C) (D)`). |
| **Part 2: Question–Response** | 7–31 | 25 câu | 25 câu hỏi ngắn + 3 phản hồi `(A)–(C)` chỉ có trong Audio (trên đề in *"Mark your answer on your answer sheet."*). Phải đủ tỷ lệ Wh-questions, Yes/No, Tag/Negative, Choice, Statement & Indirect responses theo đúng Level. |
| **Part 3: Conversations** | 32–70 | 39 câu (13 đoạn × 3) | Hội thoại 2 người (10–11 đoạn) & **3 người** (2–3 đoạn!). Có **2–3 đoạn kèm biểu đồ/lịch trình/sơ đồ** (`\begin{tabular}` hoặc ảnh minh họa) và **2–3 câu hỏi hàm ý** (`What does the woman mean when she says, "..."?`). |
| **Part 4: Talks** | 71–100 | 30 câu (10 bài × 3) | Độc thoại: thông báo nội bộ, tin nhắn thoại, quảng cáo radio, hướng dẫn tour, giới thiệu diễn giả, phát thanh sân bay/tàu. Có **2–3 bài kèm biểu đồ/bảng biểu** và **2–3 câu hỏi hàm ý**. |

### B. Đề Reading (`RC` — 100 câu · 75 phút · ID: `toeic-ai-<level>-t<n>-rc`)
| Part | Câu số | Số lượng | Yêu cầu chuẩn form ETS |
|---|---:|---:|---|
| **Part 5: Incomplete Sentences** | 101–130 | 30 câu | Bắt buộc có `\blank[N]` đúng vị trí trong câu. Phân bổ chuẩn: ~12 câu từ loại/ngữ pháp, ~12 câu từ vựng theo ngữ cảnh, ~6 câu liên từ/giới từ/đại từ/thì. |
| **Part 6: Text Completion** | 131–146 | 16 câu (4 văn bản × 4) | 4 văn bản thương mại (Email, Thông báo, Thư, Bài báo), mỗi văn bản có đủ 4 chỗ trống `\blank[N]` — trong đó **mỗi văn bản có đúng 1 câu điền cả câu hoàn chỉnh** (sentence insertion). |
| **Part 7: Reading Comprehension** | 147–200 | 54 câu | **10 Single Passages** (29 câu: tin nhắn chat nhiều người, email, bài báo, hóa đơn, web page, bảng biểu `\begin{tabular}` — gồm 2 câu chèn câu `[1][2][3][4]`) + **2 Double Passages** (10 câu: Q176–185) + **3 Triple Passages** (15 câu: Q186–200, bắt buộc có câu hỏi đối chiếu chéo 2–3 văn bản!). |

### C. Tiêu Chuẩn Giọng Đọc & Nhịp Audio (4 Chất Giọng Quốc Tế Chuẩn ETS)
Bắt buộc sử dụng `scripts/build-toeic-audio.mjs` với đầy đủ **4 chất giọng chuẩn đề thi thật**:
- **Mỹ (`US`):** `en-US-GuyNeural` (Nam / Narrator), `en-US-ChristopherNeural` (Nam 2), `en-US-JennyNeural` (Nữ), `en-US-AriaNeural` (Nữ 2)
- **Anh (`UK`):** `en-GB-RyanNeural` (Nam), `en-GB-ThomasNeural` (Nam 2), `en-GB-SoniaNeural` (Nữ), `en-GB-LibbyNeural` (Nữ 2)
- **Úc (`AU`):** `en-AU-WilliamNeural` (Nam), `en-AU-NatashaNeural` (Nữ)
- **Canada (`CA`):** `en-CA-LiamNeural` (Nam), `en-CA-ClaraNeural` (Nữ)
- **Tỷ lệ phân bổ chuẩn:** ~40% Mỹ (`US`), ~25% Anh (`UK`), ~20% Úc (`AU`), ~15% Canada (`CA`). Mỗi đoạn Part 3 phải đổi vai rõ ràng (Nam–Nữ hoặc khác giọng vùng miền) để thí sinh dễ phân biệt.
- **Khoảng nghỉ chuẩn thi thật:** Part 1 (`5000ms` sau câu), Part 2 (`5000ms`), Part 3 & 4 (`8000ms` sau mỗi câu hỏi đọc xong).

---

## 3. Quy Trình Sản Xuất 5 Đợt Bắt Buộc (Để Đề Chuẩn & Không Quá Tải)

Khi chủ dự án mở phiên Antigravity mới để gen 1 bộ đề AI (LC + RC), AI **bắt buộc chia làm 5 đợt** và dừng báo cáo ngắn gọn ở các mốc kiểm tra:

1. **Đợt 1 — Lập Ma Trận Đề & Bối Cảnh Chủ Đề (Blueprint):**
   - Thiết kế bảng chủ đề cho 100 câu LC & 100 câu RC theo đúng `targetLevel` (tránh lặp chủ đề, đảm bảo đủ bối cảnh: văn phòng, bán lẻ, du lịch, nhân sự, tài chính, sản xuất, y tế, sự kiện).
   - Quy hoạch trước bảng phân bổ đáp án chuẩn (mỗi phương án `A / B / C / D` chiếm **22%–28%**, không quá 3 đáp án giống nhau liên tiếp).
2. **Đợt 2 — Biên Soạn LaTeX (`.tex`), Đáp Án Chính Thức & Tạo Ảnh Part 1/Bìa:**
   - Viết đầy đủ 2 file nháp `drafts/<id>-lc.tex` và `drafts/<id>-rc.tex` (đúng cú pháp WordNest LaTeX: `\badge`, `\title`, `\subtitle`, `\section*`, `\subsection*`, `\begin{exambox}`, `\begin{tabular}`, `\begin{enumerate}`, `\item[N.]`, `\blank[N]`, `\includegraphics`).
   - Dùng subagent `image-generator` tạo **6 ảnh chụp đen trắng chuẩn TOEIC Part 1** (`640×450`, phong cách ảnh chụp đời thực rõ chi tiết hành động khớp 100% đáp án đúng và 3 bẫy sai) + **1 ảnh bìa bộ đề** (`360×480`, `< 30KB`).
   - Viết bộ đáp án `drafts/<id>-answers.json` (100 câu LC + 100 câu RC) và tự kiểm tra bằng `parseLatexExamDocument()`.
3. **Đợt 3 — Soạn Kịch Bản Đa Giọng US/UK/AU/CA & Dựng Audio MP3 + Transcript JSON:**
   - Soạn kịch bản `drafts/<id>-lc-script.json` đầy đủ lời thoại Part 1–4 (có nhãn `accent: US|UK|AU|CA`, `gender: M|F`, `pauseAfterMs`).
   - Chạy lệnh dựng Audio liền mạch & tự động xuất Transcript chuẩn mốc từng giây:
     ```bash
     node scripts/build-toeic-audio.mjs drafts/<id>-lc-script.json drafts/<id>-lc.mp3 drafts/<id>-lc-transcript.json
     ```
4. **Đợt 4 — Xuất File PDF In Ấn Để Chủ Dự Án Duyệt & Kiểm Định Tự Động:**
   - Chạy lệnh xuất PDF sắc nét kèm trang tổng hợp đáp án & tỷ lệ A/B/C/D cho chủ dự án xem trực tiếp:
     ```bash
     node --experimental-strip-types scripts/render-exam-pdf.mjs drafts/<id>-lc.tex drafts/<id>-lc-review.pdf --answers-json=drafts/<id>-lc-answers.json
     node --experimental-strip-types scripts/render-exam-pdf.mjs drafts/<id>-rc.tex drafts/<id>-rc-review.pdf --answers-json=drafts/<id>-rc-answers.json
     ```
   - Trình bày đường dẫn 2 file PDF + 1 file MP3 cho chủ dự án xem, nghe thử và **DUYỆT** (hoặc yêu cầu chỉnh sửa câu nào chưa ưng ý).
5. **Đợt 5 — Nạp Vào Kho "Đề AI Biên Soạn", Test Live & Push GitHub (CHỈ SAU KHI CHỦ DỰ ÁN DUYỆT):**
   - Chủ dự án upload file MP3 (và PDF nếu muốn) lên Google Drive và gửi lại Drive ID (nếu chưa có).
   - Antigravity chuyển file chính thức vào:
     - `public/exams-latex/<id>-lc.tex` & `<id>-rc.tex`
     - `public/exam-images/<id>-q1..q6.jpg` & `public/exam-covers/<id>.jpg`
     - `public/exams-transcripts/<id>-lc.json`
     - Đăng ký Drive ID vào `ALLOWED_DRIVE_MEDIA`, thêm đáp án vào `src/lib/exam-answer-keys.ts`, khai báo 2 đề vào `AI_GENERATED_EXAM_SPECS` trong `src/lib/ai-generated-exams.ts` (với `targetLevel` đúng chuẩn để xuất hiện ở mục **"Đề AI biên soạn"**!).
     - Cập nhật `catalogVersion` trong `src/lib/exam-catalog-version.ts` & `public/exams-manifest.json`.
   - Chạy trọn bộ kiểm định (`npx tsc --noEmit && npm run lint && npm test && npm run build:electron && npm run test:e2e`) + Test Live Playwright mở đề mới & hỏi Thầy Tấn Tài → `git add -A && git commit && git push origin main`.

---

## 4. Mẫu Prompt Copy–Paste Cho Phiên Antigravity Mới

> Chỉ cần mở một phiên Antigravity mới trong workspace `WORDNEST`, dán đúng mẫu prompt dưới đây (chỉ thay **`[LEVEL]`** và **`[TEST_NUMBER]`**):

### Mẫu A — Gen Full 1 Bộ Đề TOEIC AI (Cả Listening 100 câu + Reading 100 câu)

```text
Bạn hãy đóng vai Chuyên gia khảo thí ETS TOEIC & Biên tập viên đề thi chuẩn quốc tế.
Đọc kỹ docs/AI_EXAM_GENERATION_PLAYBOOK.md và AGENTS.md (Mục 4), sau đó biên soạn giúp tôi 1 BỘ ĐỀ TOEIC AI MỚI hoàn chỉnh gồm:
- Mức độ (targetLevel): [750-850]  (chọn 1 trong: 450-550 | 600-700 | 750-850 | 850-990)
- Số thứ tự bộ đề: Bộ [1] (ID đề: toeic-ai-750-t1-lc và toeic-ai-750-t1-rc)
- Cấu trúc: Tách 2 đề LC (100 câu · 45 phút) và RC (100 câu · 75 phút), đủ 7 Part chuẩn 100% form đề thi ETS thật, cân bằng đáp án A/B/C/D (22–28% mỗi phương án), không lặp chủ đề, không lộ đáp án lên đề thi.

Thực hiện nghiêm túc theo Quy trình 5 Đợt trong Playbook:
- Đợt 1: Lập ma trận chủ đề, dạng câu hỏi, bẫy nhiễu & bảng phân bổ đáp án cho đủ 200 câu → dừng cho tôi duyệt nhanh.
- Đợt 2: Soạn hoàn chỉnh 2 file LaTeX (.tex), bộ đáp án chính thức, tạo 6 ảnh chụp thực tế Part 1 bằng image-generator + ảnh bìa bộ đề.
- Đợt 3: Soạn kịch bản Audio đa giọng (4 chất giọng chuẩn Mỹ US · Anh UK · Úc AU · Canada CA, nam/nữ đổi vai từng hội thoại, nhịp nghỉ chuẩn thi thật) rồi chạy scripts/build-toeic-audio.mjs để xuất MP3 + Transcript JSON mốc từng giây.
- Đợt 4: Chạy scripts/render-exam-pdf.mjs để xuất 2 file PDF đẹp (kèm bảng đáp án kiểm duyệt ở cuối) gửi tôi xem trực tiếp và nghe thử MP3.
- Đợt 5: CHỈ sau khi tôi xác nhận duyệt (và gửi link Drive MP3 nếu cần), bạn mới nạp vào mục "Đề AI biên soạn" (src/lib/ai-generated-exams.ts), test live toàn diện rồi commit & push lên GitHub.

Bắt đầu ngay Đợt 1 nhé!
```

### Mẫu B — Chỉ Gen Riêng 1 Đề Reading (100 câu) hoặc Listening (100 câu)

```text
Đọc kỹ docs/AI_EXAM_GENERATION_PLAYBOOK.md và AGENTS.md (Mục 4).
Hãy biên soạn cho tôi 1 đề TOEIC [Reading 100 câu / Listening 100 câu] do AI tạo:
- Level mục tiêu: [600-700]
- ID đề: [toeic-ai-600-t1-rc]
- Tuân thủ nghiêm quy trình 5 đợt, kiểm tra không lỗi LaTeX/cân bằng đáp án A-D, xuất file PDF để tôi xem duyệt (và MP3 4 giọng US/UK/AU/CA nếu là đề Listening) trước khi nạp vào mục "Đề AI biên soạn" và push lên GitHub. Bắt đầu Đợt 1!
```
