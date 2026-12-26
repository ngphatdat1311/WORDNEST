# Báo Cáo Kiểm Định Mù 3 Lớp — Toàn Bộ 1.000 Câu Đề Thực Chiến TOEIC (Đợt 27 / 30)

- **Ngày kiểm định:** 26/12/2026
- **Phạm vi:** Toàn bộ **5 Bộ Đề Thực Chiến TOEIC Độc Quyền WordNest** (`10 đề LC/RC = 1.000 câu hỏi`), **1.000 lời giải tĩnh tiếng Việt**, **30 ảnh Part 1**, **5 file Audio MP3 4 giọng (US/UK/AU/CA)**, **295 đoạn Transcript mốc từng giây**, và **300 câu Ngân hàng "Đi chợ Tự lắp đề"** (tổng cộng **1.300 câu hỏi**).
- **Quy chuẩn áp dụng:** [`AI_BLIND_REVIEW_PROMPT.md`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/docs/launch-playbook/AI_BLIND_REVIEW_PROMPT.md).

---

## 1. Kết Quả Tổng Hợp Theo 3 Lớp Kiểm Định

| Bộ đề TOEIC | Số câu | Lớp 1A (Giải mù độc lập Q7–Q200) | Lớp 1B (Soi ảnh Part 1 Q1–Q6) | Lớp 1C (LaTeX · Đáp án · Lời giải · MP3 · Transcript) | Trạng thái sau xử lý |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **TOEIC 450–550 · Bộ 1** | 200 | **194 / 194 (100%)** | **6 / 6 khớp 100%** | 200/200 lời giải · `2.758,1s` MP3 · 59 đoạn | **ĐẠT 100%** |
| **TOEIC 600–700 · Bộ 1** | 200 | **194 / 194 (100%)** | **6 / 6 khớp 100%** | 200/200 lời giải · `2.367,2s` MP3 · 59 đoạn | **ĐẠT 100%** |
| **TOEIC 600–700 · Bộ 2** | 200 | **194 / 194 (100%)** | **6 / 6 khớp 100%** *(đã thay ảnh Q6)* | 200/200 lời giải · `2.611,1s` MP3 · 59 đoạn | **ĐẠT 100%** |
| **TOEIC 750–850 · Bộ 1** | 200 | **194 / 194 (100%)** | **6 / 6 khớp 100%** | 200/200 lời giải · `2.470,5s` MP3 · 59 đoạn | **ĐẠT 100%** |
| **TOEIC 850–990 · Bộ 1** | 200 | **194 / 194 (100%)** | **6 / 6 khớp 100%** | 200/200 lời giải · `2.543,3s` MP3 · 59 đoạn | **ĐẠT 100%** |
| **Ngân hàng "Đi chợ"** | 300 | 0 trùng đề · 0 trùng đáp án | N/A | 300/300 lời giải + công thức + 0 markdown thô | **ĐẠT 100%** |

- **Tổng tỷ lệ khớp giải mù độc lập (5 phiên AI tách biệt không nhìn đáp án):** **970 / 970 câu (100,00%)** — **0 câu lệch đáp án gốc!**
- **Chuỗi đáp án giống nhau liên tiếp tối đa:** **2 câu** trên toàn bộ 10 bài thi (phân bổ `A / B / C / D` cân bằng tự nhiên).

---

## 2. Danh Sách 7 Điểm Nhỏ Đã Bắt Được & Sửa Triệt Để Ngay Trong Đợt 27

1. **[Cờ Đỏ · Lớp 1B — Ảnh Part 1]** `public/exam-images/toeic-ai-600-t2-lc-q6.jpg`: Ảnh gốc đầu bếp mặc áo sơ mi kẻ caro không đeo tạp dề, trong khi đáp án đúng `(D)` mô tả *"A man is wearing an apron while cooking at a griddle"*. → **Đã tạo lại ảnh thực tế mới** đúng 1 đầu bếp nam đeo tạp dề tối màu rõ nét đang nấu trên chảo phẳng (không dính chi tiết nhiễu bồn rửa/bàn ăn) và kiểm tra bằng mắt thường đạt 100%.
2. **[Cờ Đỏ · Lớp 1A — Ngữ pháp C1]** `toeic-ai-850-t1-rc.tex` **Câu 125**: Cụm sau chỗ trống dùng dạng phân từ thiếu động từ chia thì (*"while occasional travelers lamenting..."*). → **Đã viết lại chuẩn mệnh đề hoàn chỉnh song song** (*"frequent business flyers have praised faster upgrades, ___ occasional travelers have lamented higher redemption thresholds"*) và đồng bộ lời giải tĩnh `exam-explanations/toeic-ai-850-t1-rc.json`.
3. **[Cờ Vàng · Lớp 1A — Siết chặt phương án nhiễu]** `toeic-ai-750-t1-rc.tex` **Câu 141**: Phương án nhiễu `(C) free` hơi gần nghĩa với đáp án đúng `(D) clear` trong cụm *"clear of housekeeping carts"*. → **Đã thay `(C)` thành `hollow`** để `(D) clear` là đáp án duy nhất chuẩn tuyệt đối.
4. **[Cờ Vàng · Lớp 1A — Định dạng LaTeX]** `toeic-ai-750-t1-lc.tex` **Câu 67** (`$25` → `\$25`) và `toeic-ai-750-t1-rc.tex` **Câu 157 & 181–183** (`$750` → `\$750`, `Oak & Loom` → `Oak \& Loom`). → **Đã chuẩn hóa sạch 100%**.
5. **[Cờ Vàng · Lớp 1A — Chính tả gạch nối]** `toeic-ai-600-t1-rc.tex` **Câu 146**: Bổ sung gạch nối chuẩn Anh–Mỹ (`in \blank[146]-September` → `in mid-September`).
6. **[Cờ Vàng · Lớp 1A — Làm rõ biểu phí]** `toeic-ai-850-t1-rc.tex` **Câu 183 (Document 1)**: Ghi rõ `business-day demurrage charges (Monday--Friday)` để khớp toán học 100% với email đối chiếu ở Document 2.
7. **[Cờ Vàng · Lớp 1A — Nhãn người nói Transcript]** `public/exams-transcripts/toeic-ai-450-t1-lc.json`: Chuẩn hóa lại nhãn `[speaker1]` / `[speaker2]` trên 11 đoạn hội thoại 2 người của Part 3 để học viên đọc Transcript theo dõi mượt hơn.

---

## 3. Khóa Chặt Chất Lượng Tự Động (CI Regression Guard)

- Đã bổ sung bộ kiểm thử vĩnh viễn [`tests/phase27-exam-qa-1000.test.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/tests/phase27-exam-qa-1000.test.ts) chạy tự động trong `npm test`: mọi lần sửa đề về sau đều tự kiểm tra đủ 1.000 câu, 1.000 lời giải, 30 ảnh Part 1, 5 file MP3, 295 đoạn Transcript, 300 câu Đi chợ và 0 lỗi thương hiệu/markdown.
