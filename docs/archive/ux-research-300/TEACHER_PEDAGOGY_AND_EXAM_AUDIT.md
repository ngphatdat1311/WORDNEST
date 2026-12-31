# Báo Cáo Thẩm Định Sư Phạm, Kho Đề Thi & Định Hướng B2B/CLB Từ 60 Giáo Viên & Lãnh Đạo Đào Tạo (`U241–U300`)

> **Nguồn dữ liệu:** Tổng hợp chuyên sâu từ **60 chuyên gia giáo dục & lãnh đạo đào tạo** — gồm **30 Giáo viên luyện thi TOEIC & Chuyên gia thẩm định đề** ([cohort-09.md](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/docs/ux-research-300/cohort-09.md): `U241–U270`) và **30 Giảng viên Tiếng Anh Đại học, Chủ nhiệm CLB Tiếng Anh & Chủ trung tâm/L&D** ([cohort-10.md](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/docs/ux-research-300/cohort-10.md): `U271–U300`), tương ứng **300 góp ý chuyên môn đủ 3 vế** đối chiếu trực tiếp trên mã nguồn và học liệu thật của **WordNest v3.1.0**.

---

## 1. Bảng Điểm Tổng Quan Từ Hội Đồng 60 Giáo Viên & Lãnh Đạo Đào Tạo

| Nhóm thẩm định | Quy mô | Điểm hài lòng TB | NPS ước tính | Sẵn sàng khuyến nghị / Đưa vào lớp | Sẵn sàng trả tiền / Hợp tác B2B |
|---|---:|---:|---:|---:|---:|
| **Cohort 9:** Giáo viên TOEIC & Chuyên gia khảo thí (`U241–U270`) | 30 | **7,71 / 10** | **+23** | **82,6%** *(khuyến nghị SV tự học)* | **59,8%** *(dùng kèm lớp)* |
| **Cohort 10:** Giảng viên ĐH, Chủ nhiệm CLB & Chủ trung tâm (`U271–U300`) | 30 | **7,81 / 10** | **+33** | **85,3%** *(khi có Teacher/Club Portal)* | **74,7%** *(ký gói 39k hoặc Affiliate)* |
| **Tổng Hội đồng Chuyên gia (`U241–U300`)** | **60** | **7,76 / 10** | **+28** | **84,0%** | **67,3%** |

### Chấm Điểm 5 Trụ Cột Sư Phạm & Học Thuật (Cohort 9 — Thang 10)

| Trụ cột | Điểm TB | Đánh giá cốt lõi |
|---|---:|---|
| **1. Kiến trúc & Sư phạm Gia sư 1-1 Cô My** | **8,1 / 10** | Tách 2 nhịp Lượt 1 / Lượt 2+, giọng `Aoede` + `<en>...</en>`, chống Prompt Injection (`UNTRUSTED_STUDENT_INPUT`) rất bài bản; cần vá lỗi `Socratic` hay mớm đáp án và lỗi `trigger: 'review'` lặp khung 3 mục. |
| **2. Độ sát chuẩn ETS của 5 Bộ Đề (1.000 câu)** | **7,6 / 10** | 100% sạch bản quyền, đáp án cân (`maxSameStreak = 2`), đủ 30 ảnh Part 1, 4 giọng US/UK/AU/CA & 295 đoạn transcript mốc giây; cần bổ sung Tag Question Part 2, sửa 0 đoạn 3 người ở `600-t2-lc` và giảm bài tính toán kế toán quá nặng ở `850-t1-rc`. |
| **3. Độ tăng tiến 4 bậc (`450 → 600 → 750 → 850`)** | **7,2 / 10** | Tốc độ audio LC tăng tuyến tính rõ (`-4% → +6%`), từ vựng phân tầng tốt; **điểm gãy lớn nhất là `600-t2-rc` Part 7 dài `4.304 từ`** (vượt xa `750` và `850`) làm hỏng bài đo tiến bộ Pre-test → Post-test. |
| **4. Chất lượng 1.000 Lời giải tĩnh JSON** | **6,8 / 10** | 100% đủ 3 trường cơ bản (`explanationVi`, `evidenceQuote`, `trapNoteVi`); nhưng **61,4% không giải thích vì sao đáp án nhiễu sai**, chỉ **15%** có công thức, **92 câu `< 90` ký tự**, thiếu dịch nguyên câu — khiến học viên phải đốt lượt Cô My cho các câu hỏi bề mặt. |
| **5. Ngân hàng 300 câu "Đi chợ" & Ôn nhanh Warmup** | **6,4 / 10** | Ý tưởng rất hay nhưng dính **2 lỗ hổng nặng**: đáp án 300 câu lệch cực đoan (**D chỉ chiếm 0,67% = 2/300 câu**) và **không đảo đáp án**; từ vựng Warmup bộ Free `450-t1-rc` chỉ khớp **3/18 từ (17%)** với đề thật. |

---

## 2. Kiểm Toán Chi Tiết 5 Bộ Đề Thực Chiến (1.000 Câu) & 1.000 Lời Giải Tĩnh

### A. Soi Chi Tiết 5 Bộ Đề (`public/exams-latex/toeic-ai-*.tex` & `public/exams-transcripts/*.json`)

| Bộ đề | LC Thời lượng & Điểm cần sửa | RC Part 7 (số từ) & Điểm cần sửa | Mức ưu tiên sửa |
|---|---|---|---|
| **`450–550 · Bộ 1`** *(Mở Free)* | `45p58s` (-4%, rất hợp mất gốc). Cần kiểm lại 20 câu giải ngắn `< 90` ký tự; bổ sung ít nhất 2 câu Tag Question ở Part 2. | `3.169 từ` (vừa sức A2+–B1). **Cần sửa gấp:** `TOEIC_450_T1_RC_WARMUP` hiện chỉ khớp **3/18 từ (17%)** và `LC_WARMUP` khớp **6/12 (50%)** với đề thật! | **P0 (Khẩn — là phễu hút khách Free)** |
| **`600–700 · Bộ 1`** | **`39p27s`** — ngắn hơn chuẩn ETS (~45 phút) khoảng 5 phút; cần rà soát khoảng nghỉ giữa các câu Part 2/3/4 để không làm học viên hụt nhịp thở. | `3.552 từ` (chuẩn đẹp). Warmup khớp 100%. Câu điền câu Part 6 cần nâng độ nhiễu 3 đáp án sai cho đỡ quá lộ. | **P1** |
| **`600–700 · Bộ 2`** | `43p31s`, **nhưng có `0` đoạn hội thoại 3 người** (4 bộ kia đều có 2 đoạn) và lệch format nhãn speaker `[W · US]`/`[M · AU]` thay vì `[speaker1/2]`. | **`4.304 từ` — dài bất thường** (nhiều hơn Bộ 1 tới 752 từ và dài hơn cả bộ 750 & 850!), lại lệch cú pháp LaTeX (`\quad` xếp ngang ở Part 5, thiếu `\textbf` ở Part 7). | **P0 (Phải cân bằng độ khó Pre/Post-test)** |
| **`750–850 · Bộ 1`** | `41p11s` (+3%). Rất chất ở ngữ cảnh công sở B2; cần bổ sung Tag Question & câu hỏi phủ định Part 2. | `3.753 từ`. Bài SLA ApexCloud (`Q186–190`) rất thực tế; cần sửa các ký tự `$` / `&` escape LaTeX lẻ và nâng độ khó phương án nhiễu câu chèn câu Part 6. | **P1** |
| **`850–990 · Bộ 1`** | `42p23s` (+6%). Bẫy Part 2 hơi nặng thuật ngữ pháp lý thay vì tăng tỷ lệ câu trả lời gián tiếp (indirect response) kiểu ETS; cần bổ sung câu Tag/Negative. | `3.770 từ`. Bài kiểm toán CAM (`Q186–190`) và Demurrage (`Q191–195`) cực hay nhưng có câu tính toán kế toán dây chuyền hơi nặng (`Q188–189, Q194`), có câu Yes/No ở Part 7 (`Q200`), chỉ có 1 câu `NOT` & 0–1 câu `closest in meaning`; Warmup khớp 9/14 từ (64%). | **P1** |

### B. Tiêu Chuẩn Nâng Cấp 1.000 Lời Giải Tĩnh (Tầng 1 — 0đ Token AI)
Giáo viên Cohort 9 chỉ ra một **nghịch lý kinh tế cực quan trọng (`U270`)**: vì lời giải tĩnh hiện tại hơi mỏng (TB 108–153 ký tự, **61,4%** không loại trừ phương án nhiễu, chỉ **2,8%** loại trừ tường minh ≥ 2 đáp án sai, không có dịch trọn câu), học viên buộc phải bấm hỏi Cô My AI chỉ để hỏi *"dịch hộ câu B"* — vừa làm người Free hết 3 lượt sau 10 phút, vừa đốt chi phí API Gemini & Aoede không đáng có ở gói Pro.

**Khung chuẩn 4 lớp bắt buộc cho toàn bộ 1.000 lời giải tĩnh:**
1. **Dịch trọn câu / Mini-transcript (A)–(D)** (rút gọn, tự nhiên, không cần mở tab Script đối chiếu qua lại ở Part 1–2).
2. **Lý do chọn đáp án đúng** + chỉ rõ cụm paraphrase (`từ trong đề` = `từ trong đáp án`) và tự động highlight `evidenceQuote` lên mặt đề bên trái.
3. **Loại trừ nhanh 3 phương án nhiễu `(A)/(B)/(C)/(D)`** (chỉ thẳng bẫy đồng âm, sai từ loại, sai chủ ngữ, thông tin không có trong bài).
4. **Công thức/Mẹo rút gọn (`theoryFormula`) cho cả Part 1–7** (không chỉ 150 câu Part 5) + **2–3 từ vựng lõi có nút `+ Lưu FSRS` 1 chạm**.

---

## 3. Kiểm Toán Ngân Hàng 300 Câu "Đi Chợ", Hệ Thống Warmup & Sư Phạm Cô My

### A. Ngân Hàng 300 Câu "Đi Chợ Tự Lắp Đề" (`src/lib/custom-question-bank.ts`)
- **Lỗi khảo thí P0 (Bắt buộc sửa ngay):** Đáp án gốc 300 câu phân bổ **`A = 102 (34%), B = 119 (39,7%), C = 77 (25,7%), D = 2 (0,67%)`** mà `assembleCustomExamPaper()` **KHÔNG đảo vị trí 4 phương án A/B/C/D**! Học sinh làm vài bài sẽ nhận ra mẹo "không bao giờ chọn D", phá vỡ hoàn toàn tính khách quan của bài luyện.
- **Lỗ hổng cấu trúc dạng bài:**
  - `Part 5`: 239 câu (79,7%) — ổn.
  - `Part 6 Cloze`: 42 câu (14%) — thực tế đang là các câu 2 dòng đơn lẻ chứ chưa phải cụm đoạn văn 4 chỗ trống liền mạch chuẩn Part 6.
  - `Mini-Listening`: 19 câu (6,3%) — quá ít để lắp đề 20–30 câu và **đang in thẳng câu hỏi tiếng Anh lên màn hình** (biến bài Nghe thành bài Đọc!). Cần ẩn text câu hỏi khi chưa chọn đáp án và mở rộng lên ≥ 60 câu có audio MP3 chuẩn.
  - `Part 7`: **0 câu** — cần bổ sung tối thiểu 30–50 câu Mini-Part 7 (đoạn email/thông báo/chat ngắn 2–3 câu hỏi) chia đều cho 6 chủ đề công sở.

### B. Hệ Thống Ôn Nhanh Trước Khi Thi (`ExamWarmupModal.tsx`)
- Khắc phục triệt để độ lệch từ vựng bằng **CI test tự động kiểm tra ≥ 90% từ vựng `vocabHighlights` phải xuất hiện thực tế trong file `.tex`/transcript** của chính bộ đề đó, gắn kèm số câu xuất hiện (`Xuất hiện ở Câu 104, 147`).
- Chuyển từ **đọc danh sách thụ động** sang **Mini-Quiz Active Recall 60 giây** (5 câu nối nghĩa nhanh từ chính danh sách Warmup) + hiện rõ nhãn xanh `Đã có trong Sổ từ` và nút `Lưu X từ chưa có vào FSRS`.

### C. Sư Phạm Gia Sư 1-1 Cô My (`src/lib/exam-tutor/tutor-prompt.server.ts`)
1. **Vá lỗi hỏng mạch Lượt 2+ ở `Review`:** Sửa điều kiện `isFollowUpTurn` trong `src/app/api/exam-tutor/route.ts` để nhận diện hội thoại nối tiếp cả khi `trigger === 'review'` (không chỉ `student_ask`).
2. **Tách thật chế độ `Socratic` (Gợi mở 3 nấc):** Khi `pedagogy === 'socratic'` và học viên chưa xin chốt đáp án, **không dùng khung `<reply>` có dòng cứng `- **Đáp án: (X)**`** — thay bằng 3 nấc gợi mở (Nấc 1: Khoanh vùng dấu hiệu ngữ pháp/từ khóa → Nấc 2: Gợi ý loại 2 đáp án sai → Nấc 3: Chốt đáp án & câu kiểm tra hiểu CCQ 1 dòng).
3. **Phân hóa trình độ & Error Taxonomy:** Dùng `learnerProfile.level` để điều chỉnh độ sâu giải thích (mức A2 giải thích đời thường, tránh thuật ngữ "ngoại động từ/từ hạn định"; mức C1 đi thẳng sắc thái từ & paraphrase 2 tầng), đồng thời truyền thêm `sessionMistakePattern` (3 lỗi gần nhất vừa mắc trong phiên thi hiện tại) để Cô My nhắc đúng thói quen sai lặp lại của học viên.
4. **Cảnh báo trung thực khi không có đáp án gốc (`hasAnswerKey === false`):** Chuyển sang chế độ tự kiểm chứng (Self-Verification) thay vì ép khẳng định chắc chắn 100% trên đề PDF người dùng tự tải.

---

## 4. Định Hướng Chiến Lược Sản Phẩm, Hệ Sinh Thái Giáo Viên / B2B / CLB & Wave 2 (Từ Cohort 10)

### A. Kết Quả Biểu Quyết Hướng Đi Wave 2 (n = 30 Lãnh Đạo Đào Tạo)
1. **TOEIC 4 Kỹ Năng (Speaking & Writing) — 12/30 phiếu (40,0%) [KHUYẾN NGHỊ SỐ 1]:** Tận dụng ngay **2.172 dòng code `SpeakingWritingStudio.tsx` đã viết sẵn** (chỉ đổi prompt & thang điểm 0–200 ETS cho 11 câu Speaking + 8 câu Writing), đánh trúng nhu cầu chuẩn đầu ra 4 kỹ năng của ĐH Bách Khoa, UEH, Luật, Ngân hàng và doanh nghiệp FDI — đồng thời **né hoàn toàn cuộc chiến đốt tiền quảng cáo với Prep / IELTS Fighter ở mảng IELTS**.
2. **Mở rộng sâu TOEIC L&R (10–12 Bộ đề) + Hệ sinh thái Teacher/CLB — 9/30 phiếu (30,0%) [NỀN TẢNG SONG HÀNH]:** Kỷ luật tuyệt đối với vốn 5 triệu — củng cố chiều sâu kho đề 600–990 và mở dòng tiền B2B/CLB trước khi dàn trải.
3. **Tiếng Anh Giao tiếp Công sở (Business English) — 5/30 phiếu (16,7%) [WAVE 3 — NỐI DÀI LTV]:** Giữ chân khách hàng sau khi đã đậu chứng chỉ TOEIC bằng kịch bản nhập vai họp/phỏng vấn/email với Cô My `Aoede` và bán gói L&D cho doanh nghiệp IT/FDI.
4. **IELTS Academic — 4/30 phiếu (13,3%) [WAVE 3+]:** Chỉ nên mở sau khi đã thắng áp đảo ở TOEIC; trước mắt phải **ẩn sạch toàn bộ dấu vết IELTS** (8 bộ từ IELTS, Boss IELTS 9.0, bài nghe Steve Jobs IELTS, dropdown Onboarding) khỏi Wave 1 để giữ thông điệp thương hiệu sắc bén.

### B. 5 Công Cụ Bắt Buộc Để Mở Khóa Doanh Thu B2B / CLB (`85,3%` Thầy Cô Sẵn Sàng Đưa Vào Lớp)
1. **Vai trò `teacher` / `club_leader` + Cổng Lớp Học `/giao-vien` tối giản (chạy trên Cloudflare D1 sẵn có):**
   - Tạo mã lớp 6 ký tự (VD: `BK-K69-01`, `BEC-2027`), hỗ trợ tạo hàng loạt tài khoản theo CSV `Email + MSSV` (giải bài toán nghẽn giới hạn 3.000 mail OTP/tháng của Resend Free).
   - Bảng điều khiển 4 cột: `Họ tên/MSSV` · `Điểm dự báo 7 Part` · `Thẻ FSRS tuần này` · `Bài tập tuần` + cảnh báo đỏ học viên sắp bỏ cuộc/rớt streak.
   - Quyền **Thu hồi & Chuyển ghế (`Seat Reallocation`)** khi thành viên nghỉ giữa khóa, và chế độ **Giao bài tập có deadline + Chống quay cóp (đếm rời tab)** cho kiểm tra giữa kỳ.
2. **Cấu trúc lại Biểu giá B2B/CLB & Cổng Affiliate 0đ Marketing:**
   - Gỡ nút thắt cứng `CLUB_MIN_MEMBERS = 20` và 1 mức `39k/HV/tháng` bằng 3 bậc thực tế: **Nhóm Bạn / Phòng KTX (3–5 người)** · **Lớp Kèm Nhỏ (10–19 HV)** · **Gói Học Kỳ Đại Học (4 tháng · 129k/SV)** & **Gói Tự Học Trường/CLB Tỉnh (69k–99k/SV/kỳ, không tốn Aoede)**.
   - Sửa CTA thẻ `Lớp Học & CLB` trên `/bang-gia` thành 2 nút rõ ràng: `Đăng ký tư vấn & Báo giá lớp (30 giây)` và `Đã có mã CLB? Nhập ngay`, kèm hỗ trợ xuất **Hóa đơn VAT / Biên lai Đoàn–Hội**.
   - Bổ sung **Cổng Đối Tác Affiliate (hoa hồng 20–30%)** cho Giảng viên, BCN CLB, Admin Group Facebook & KOC TikTok ngay trên hạ tầng `coupons` sẵn có — biến ngân sách marketing 5 triệu thành đòn bẩy tăng trưởng không giới hạn.
3. **Khép kín Vòng Lặp Lan Truyền 0đ (Viral Loop) & Co-branding CLB:**
   - Thực hiện đúng lời hứa bảng giá trong `ShareableResultCardModal.tsx`: in thật **Tên & Logo CLB/Trung tâm** lên Thẻ Chứng Nhận HD + gắn mã QR/link giới thiệu `?ref=...` (tặng 7 ngày Pro cho cả 2 bên).
   - Chế độ **Thi Thử Đồng Loạt (Live Mock Exam Event)** cho CLB tổ chức thi 300–500 SV cuối tháng + **Chế độ Trình chiếu Fullscreen & Daily Seed** cho 6 mini-game trong buổi sinh hoạt CLB.
4. **Nạp học liệu riêng của Lớp & Tương thích mạng nội bộ FDI/Trường học:**
   - Cho phép giáo viên tạo bộ từ vựng riêng của lớp (từ CSV) hoặc bộ đề kiểm tra nội bộ khóa theo mã lớp.
   - Bổ sung **10 bài Nghe chép TOEIC Audio thuần lưu trên Cloudflare R2** (không phụ thuộc YouTube bị chặn trong mạng công ty/nhà máy FDI).
