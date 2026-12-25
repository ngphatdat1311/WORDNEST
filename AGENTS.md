# WordNest — Quy Ước Bắt Buộc Cho Mọi Phiên AI (Antigravity)

> File này lưu lại toàn bộ quy chuẩn cố định của chủ dự án WordNest để mọi phiên làm việc sau tự động tuân thủ ngay lập tức.

## 1. Quy Trình Tự Động Khi Chủ Dự Án Gửi Link Đề / Bộ Đề Mới

Chỉ cần người dùng gửi **link Google Drive** hoặc **file đề thi mới** (TOEIC / IELTS), AI trong phiên phải **tự động thực hiện trọn gói từ đầu đến cuối** (không hỏi vòng vo, không tạo tool upload cho người dùng cuối):

1. **Không dùng API Gemini để gen đề:**
   - API Gemini **chỉ** dùng cho **Cô My** chat và chỉ bài 1-1 trong phòng thi.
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
   - Nạp sẵn Transcript JSON có mốc thời gian (`{ examId, totalDurationSec, segments: [{ qStart, qEnd, part, startSec, endSec, text }] }`) để khi đang phát tới bất kỳ mốc nào (VD: `14:30`), **Cô My** biết ngay khúc đó đang nói gì mà không cần đợi gen.
5. **Cập nhật phiên bản Kho Đề (tách riêng với phiên bản App):**
   - Tăng `catalogVersion`, `updatedAt`, `totalExams`, `highlights` đồng thời ở cả `src/lib/exam-catalog-version.ts` và `public/exams-manifest.json`.
6. **Kiểm thử, Build, Commit & Push lên GitHub (`origin main`):**
   - Chạy `npx tsc --noEmit && npm run lint && npm test && npm run build:electron`.
   - `git add -A && git commit ... && git push origin main`.
   - Khởi động lại server production (nếu đang chạy local) để người dùng F5 kiểm tra ngay.

## 2. Quy Ước Cố Định Về Giáo Viên & Giao Diện

- **Tên giáo viên & Giọng giảng:** Luôn là **Cô My** — giọng nữ mặc định **`gemini-aoede-co-my`** (`Aoede` qua `gemini-3.8-flash-lite-tts` tự nhiên như người thật, tự động dự phòng về Hoài My Tươi Sáng `+5Hz` + Ava `-10%`; lời giảng `<voice>` gọn thẳng trọng tâm 3–4 câu ~18–25 giây, cấm các câu đệm kiểu AI như "vâng", "chúc bạn học tốt", "tuyệt vời"), đồng thời giữ giọng đọc từ vựng chuẩn tại `/api/tts`.
- **Trải nghiệm Phòng Thi chuẩn UX:**
  - **Nút loa từng câu Listening:** Mỗi câu trong đề Listening (khi có Transcript mốc giờ, ở chế độ Học kèm AI / Xem lại) hiển thị nút loa nhảy & phát đúng mốc `startSec` của câu/đoạn đó.
  - **Chọn chữ tự nhiên như Word & Thanh công cụ nổi chống khuất:** **Không** tự động dịch khi bấm đúp (`dblclick`); chỉ khi người dùng bôi đen chọn chữ mới hiện Floating Selection Toolbar tự né mép viewport (flip/clamp) với các nút Tra từ/Dịch nhanh, Hỏi Cô My, Tô sáng, Sao chép.
  - **Hiệu ứng nhẹ nhàng 60fps:** Có màn hình chào "Chúc bạn thi tốt" ngắn gọn khi mở đề + micro-animations GPU-accelerated (tôn trọng `prefers-reduced-motion`), tuyệt đối không gây nặng/giật lag.
- **Quyền thêm/xóa đề:** Chỉ Admin (qua chat với Antigravity) mới thêm/xóa đề thư viện; **không** hiện nút upload PDF hay nút xóa trên đề thư viện cho người dùng cuối.
- **Tài liệu chi tiết:** Xem thêm `docs/EXAM_INTEGRATION_GUIDE.md`.

## 3. Quy Ước Bắt Buộc Về Test Live (Mọi Đợt Rà Soát / Sửa Lỗi — KHÔNG Cần Nhắc Lại)

- **Bắt buộc chạy Test Live thật trước khi báo cáo hoặc phát hành:** Mọi đợt kiểm tra, rà soát, nâng cấp AI hay chỉnh giao diện **không được chỉ chạy `tsc` / unit test tĩnh**, mà **phải khởi chạy server thật và kiểm thử live toàn diện**:
  1. **Test Live API & AI thật:** Gọi trực tiếp endpoint (`/api/exam-tutor`, `/api/ai-coach`, `/api/tutor-companion`, `/api/lookup`, `/api/translate`, `/api/tts`, ...) với API Key thực tế để kiểm chứng HTTP 200, model thật (`⚡ Flash` / `🧠 Pro`), tốc độ TTFT, streaming NDJSON, lọc `part.thought`, và chất lượng nội dung trả lời (không âm thầm rơi về Offline).
  2. **Test Live Giao diện & Tương tác trên trình duyệt thật (Playwright Chromium):** Kiểm tra cả Desktop (`1440×900`) và Mobile (`390×844`), chụp ảnh màn hình thực tế để soi trực tiếp lỗi hiển thị, tràn ngang, nút trùng lặp, chữ bị cắt, markdown thô (`*...*`), ảnh bìa/ảnh Part 1 (`naturalWidth > 0`), 0 lỗi console & 0 lỗi page.
  3. **Test Toàn vẹn Kho Đề `.tex`:** Đảm bảo 0 lỗi trộn 2 cột OCR, 0 trùng lặp `(A)`/đáp án 8 nút, 0 trùng `Directions:`, đủ ảnh Part 1 và khớp `qSpec` 100%.

## 4. Quy Trình Khi Chủ Dự Án Yêu Cầu Gen Đề Thực Chiến & Ngân Hàng "Đi Chợ Tự Lắp Đề"

> **QUY ƯỚC THƯƠNG HIỆU & BẢN QUYỀN BẮT BUỘC (Cập nhật 25/12/2026):**
> - **Ẩn sạch sách bản quyền bên ngoài (`official_book` — ETS / Hackers / YBM / Sinagong / Cambridge):** Mặc định `ExamView.tsx` chỉ hiển thị kho đề độc quyền của WordNest (`SHOW_EXTERNAL_COPYRIGHTED_EXAMS = false`), tuyệt đối KHÔNG làm lộ đề bản quyền ngoài.
> - **KHÔNG gắn chữ "AI" vào tên đề / thẻ đề / ảnh bìa:** Tên thư viện là **`Đề Thực Chiến WordNest`**, tên bộ đề là **`WordNest TOEIC <Level> · Bộ <N>`** (hoặc `WordNest IELTS ...`), badge là **`WORDNEST · <Level> LC/RC`**, `sourceGroup: 'WordNest'` (vẫn giữ mã nội bộ `examOrigin: 'ai_generated'` để tương thích code). Chỉ dùng chữ "AI" cho gia sư 1-1 **Cô My**.
> - **Hỗ trợ đầy đủ 2 kiểu đề theo ý Chủ dự án:**
>   1. **Kiểu 1 — Đề Thực Chiến Full (Trộn tổng hợp như thi thật):** Theo 4 mức Level (`450-550`, `600-700`, `750-850`, `850-990`), tách `LC 100 câu · 45p` & `RC 100 câu · 75p`, khai báo tại `src/lib/ai-generated-exams.ts`, **BẮT BUỘC kèm dữ liệu Ôn nhanh trước khi thi** (`topicTags`, `grammarTags`, `vocabHighlights` 12–20 từ có IPA/nghĩa/ví dụ để lưu 1 chạm vào FSRS v5, và `preExamStructures` chỉ rõ cấu trúc + bẫy đề) trong `src/lib/exam-warmup-data.ts`.
>   2. **Kiểu 2 — Ngân hàng câu hỏi cho "Đi chợ Tự lắp đề" (`src/lib/custom-question-bank.ts`):** Khi chủ dự án yêu cầu thêm câu hỏi hoặc thêm chủ đề từ vựng mới (hiện có 6 chủ đề: `dining_food` Ăn uống & Nấu ăn, `construction_tech` Xây dựng & Kỹ thuật, `office_hr` Nghề nghiệp & Văn phòng, `travel_hotel` Du lịch & Khách sạn, `finance_shopping` Tài chính & Mua sắm, `health_service` Y tế & Dịch vụ; và 5 dạng ngữ pháp: `tenses`, `word_form`, `prepositions_conj`, `relative_clauses`, `conditionals_passive`), mọi câu thêm vào BẮT BUỘC có đủ: `topic`, `grammar`, `level`, 4 đáp án A–D có bẫy chuẩn thi thật, `correctAnswer`, `explanationVi`, `trapNoteVi`, `theoryTitle`, `theoryFormula`, `socraticHintVi`, và `vocabItems` (tự gom vào bảng Ôn trước khi thi & FSRS v5).
> - **Khi chủ dự án hỏi "gen đề" mà chưa nói rõ kiểu nào:** Hỏi ngắn 1 câu dễ hiểu xem bạn muốn gen **Đề Full 200 câu (Kiểu 1)** hay **bổ sung câu hỏi theo Chủ đề/Ngữ pháp cho mục Đi chợ Tự lắp đề (Kiểu 2)**, kèm Level/Chủ đề mong muốn!

Khi chủ dự án yêu cầu biên soạn **Đề Thực Chiến Full 200 câu (Kiểu 1)**, AI bắt buộc đọc `docs/AI_EXAM_GENERATION_PLAYBOOK.md` và làm đúng **5 đợt**:
1. **Đợt 1 (Blueprint):** Lập ma trận chủ đề 200 câu (tách riêng `LC 100 câu · 45p` & `RC 100 câu · 75p` gom chung `bookGroup`), đúng độ khó Level, cân bằng đáp án `A/B/C/D` (22–28%) → trình chủ dự án duyệt nhanh.
2. **Đợt 2 (LaTeX + Đáp án + Ảnh Part 1 + Dữ liệu Ôn nhanh trước khi thi):** Soạn 2 file nháp `drafts/<id>-lc.tex` & `drafts/<id>-rc.tex` chuẩn cú pháp WordNest LaTeX, tạo **6 ảnh chụp thực tế Part 1** + **ảnh bìa KHÔNG có chữ AI** bằng `image-generator`, xuất bảng đáp án `drafts/<id>-answers.json`, và soạn bộ từ vựng + dạng câu/bẫy (`vocabHighlights` & `preExamStructures`) + lời giải chi tiết tiếng Việt.
3. **Đợt 3 (Audio 4 Giọng US/UK/AU/CA + Transcript mốc giây):** Soạn kịch bản đa giọng Mỹ (`US`), Anh (`UK`), Úc (`AU`), Canada (`CA`) đổi vai nam/nữ chuẩn nhịp thi thật, chạy `node scripts/build-toeic-audio.mjs` để tạo file MP3 liền mạch + Transcript JSON chuẩn từng giây.
4. **Đợt 4 (Xuất PDF để Chủ Dự Án Xem Duyệt):** Chạy `node --experimental-strip-types scripts/render-exam-pdf.mjs` xuất PDF in ấn (kèm trang kiểm duyệt đáp án ở cuối) gửi chủ dự án xem PDF & nghe thử MP3. **KHÔNG push trước khi chủ dự án duyệt.**
5. **Đợt 5 (Xuất Bản vào "Đề Thực Chiến WordNest" & Phát Hành OTA Độc Lập Cho Mọi Máy):** Sau khi chủ dự án duyệt, nạp tĩnh `.tex`, ảnh Part 1, ảnh bìa, transcript JSON, audio MP3 vào `public/`, thêm đáp án vào `src/lib/exam-answer-keys.ts`, nạp dữ liệu ôn nhanh vào `src/lib/exam-warmup-data.ts`, khai báo vào `AI_GENERATED_EXAM_SPECS` trong `src/lib/ai-generated-exams.ts`, tăng `catalogVersion` trong `src/lib/exam-catalog-version.ts` & `public/exams-manifest.json`, chạy `tsc + lint + test` + Test Live Playwright, rồi:
   - **Luồng cập nhật ĐỀ THI (OTA — 5 giây, KHÔNG cần build lại App, KHÔNG tốn phút GitHub Actions, KHÔNG cần mở Public):** Chạy `npm run publish:exams` (`node --experimental-strip-types scripts/publish-exam-pack.mjs --upload`) để đẩy gói đề mới lên `WORDNEST-releases@exam-catalog-latest` + `git commit && git push origin main`. Mọi máy Desktop (Win/Mac/Linux) bấm **⟳ / Tải ngay** là nhận đề mới tức thì!
   - **Luồng cập nhật ỨNG DỤNG (CHỈ khi có sửa code/UI):** Bump `version` trong `package.json`, cập nhật `CHANGELOG.md`, `git tag vX.Y.Z && git push origin main --tags`. Nếu repo `WORDNEST` đang ở chế độ **Private** và chạm trần 2,000 phút Actions/tháng, nhắc chủ dự án tạm chuyển sang **Public** trước khi push tag, build xong chuyển lại **Private**. (Luôn đảm bảo `.env*` không bị track trong git trước khi mở Public.)

### Quy Chuẩn Cô My & Chạy Local Test Nhanh (Không Đăng Nhập)
- **Cô My trò chuyện tự nhiên như người thật (`src/app/api/exam-tutor/route.ts`):** Bắt buộc giữ tách biệt **Lượt 1** (giải gọn 3 mục, không chêm tiếng Anh trần, không câu kết sáo rỗng kiểu "Part 1 cứ nhìn tay...") và **Lượt 2+ hỏi nối tiếp** (nhớ 6 lượt gần nhất cùng `questionId`, trả lời thẳng câu hỏi mới trong 1–3 câu nói & 3–6 dòng chữ, tuyệt đối KHÔNG lặp lại bài giải cũ hay khung 3 mục!). Mọi đề tự lắp ("Đi chợ") đều phải gửi đủ `customExamContext` từ `ExamStudio.tsx`.
- **Lệnh chạy local test nhanh KHÔNG cần đăng nhập** (khi Chủ dự án bảo chạy local không đăng nhập):
  `WORDNEST_AUTH_MODE=local_file WORDNEST_D1_WORKER_URL="" WORDNEST_D1_API_SECRET="" WORDNEST_CLOUD_URL="" WORDNEST_DEV_AUTO_LOGIN=1 npm run dev` (mở `http://localhost:3000`).

## 5. Quy Ước Chạy Ca Nối Tiếp Hướng Tới Ra Mắt 30/01/2027 (Bắt Buộc Mọi Phiên AI)

Chủ dự án vận hành theo chế độ **2 ca nối tiếp/ngày (mỗi ca tối đa 3–5 task, cuối ca tự kiểm chứng & bàn giao)** theo chiến lược **Vốn 5 triệu · Web-First (`wordnest.vn` & `app.wordnest.vn`) · Thanh toán PayOS · Kiểm định đề 3 lớp 0đ**. Khi chủ dự án gửi lệnh bắt đầu một phiên (`S01`, `S02`...):

1. **Đọc ngay 2 file não bộ trước khi làm:**
   - `docs/launch-playbook/MASTER_AI_BRIEF.md` (toàn bộ chiến lược, phạm vi, quy tắc thương mại & cách nói chuyện).
   - `docs/launch-playbook/SESSION_HANDOFF.md` (nhật ký bàn giao của phiên ngay trước đó).
   - *(Nếu là phiên kiểm định đề thi, đọc thêm `docs/launch-playbook/AI_BLIND_REVIEW_PROMPT.md`.)*
2. **Giao tiếp thân thiện, dễ hiểu cho người không chuyên kỹ thuật:**
   - Luôn giải thích bằng **tiếng Việt đời thường, ngắn gọn, đi thẳng vào việc**. Không nhồi nhét từ chuyên ngành kỹ thuật khó hiểu; nếu cần chủ dự án lấy mã/key hoặc thao tác cài đặt, phải hướng dẫn từng nút bấm cụ thể.
3. **Bắt buộc Tự Kiểm Chứng & Bàn Giao Cuối Mỗi Phiên:**
   - Hoàn thành tối đa **3–5 task** của phiên đó, không tự ý mở rộng làm lan man ngoài danh sách.
   - Cuối phiên bắt buộc chạy kiểm thử thật (`npx tsc --noEmit && npm run lint && npm test` + Test Live API/Playwright Desktop & Mobile).
   - Cập nhật nhật ký ca vào đầu file `docs/launch-playbook/SESSION_HANDOFF.md`.
   - Trình bày báo cáo cuối phiên theo đúng 3 phần: **(1) Hôm nay đã làm xong gì**, **(2) AI đã tự kiểm tra đạt chưa**, **(3) Hướng dẫn 2–3 bước đơn giản để Chủ dự án tự xem nghiệm thu bằng mắt thường**.


<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
