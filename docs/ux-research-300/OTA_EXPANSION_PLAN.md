# Kế Hoạch Sản Xuất OTA Mở Rộng Kho Đề Thực Chiến WordNest (Bộ 2 cho 450–550, 750–850, 850–990)

> **Mục tiêu (`UX-504`):** Nhân đôi kho đề độc quyền WordNest từ **5 bộ (1.000 câu)** lên **8 bộ (1.600 câu)** để học viên mọi trình độ đều có đủ ít nhất **2 bộ đề chuẩn Pre-test & Post-test**, đặc biệt giữ chân nhóm mục tiêu cao `750–990` (tránh làm hết đề sau 2 tuần).
> **Cơ chế phát hành:** Phát hành độc lập qua **OTA 5 giây (`npm run publish:exams`)** lên `WORDNEST-releases@exam-catalog-latest` — **không cần build lại App**, không tốn phút GitHub Actions.

---

## 1. Lộ Trình 3 Bộ Đề Mới (600 Câu Thực Chiến + 600 Lời Giải 4 Lớp + 18 Ảnh Part 1 + 3 Audio 4 Giọng)

| Thứ tự | Mã Bộ Đề | Mục Tiêu Level | Trọng Tâm Nội Dung & Cân Bằng Độ Khó | Thời Gian Sản Xuất |
|---|---|---|---|---|
| **Đợt A** | `toeic-ai-750-t2-lc` & `toeic-ai-750-t2-rc` | **750–850 · Bộ 2** | Ưu tiên số 1 (giữ chân gói Gia Sư Pro & Tự Học mục tiêu công sở/FDI). Part 7 dài `3.700–3.850 từ`, tăng bài đọc SLA/Hợp đồng/Bảng đối chiếu 3 văn bản; LC tốc độ `+3%`, 2 đoạn Part 3 ba người nói, ≥3 câu Tag/Negative Part 2. | 2 phiên làm việc (5 đợt/bộ) |
| **Đợt B** | `toeic-ai-850-t2-lc` & `toeic-ai-850-t2-rc` | **850–990 · Bộ 2** | Nâng trần luyện thi điểm cao (`850–990`). Part 2 tăng tỷ lệ hồi đáp gián tiếp (indirect response) lên 45% + ≥3 câu Tag/Negative; Part 7 dài `3.750–3.900 từ`, tối thiểu 3 câu `NOT`, 2 câu `closest in meaning`, cân bằng toán tài chính (không dây chuyền quá 2 bước). | 2 phiên làm việc (5 đợt/bộ) |
| **Đợt C** | `toeic-ai-450-t2-lc` & `toeic-ai-450-t2-rc` | **450–550 · Bộ 2** | Bộ Post-test chuẩn cho học viên mất gốc sau 30 ngày học thử Bộ 1 (Free). LC tốc độ `-4%`, Part 7 dài `3.150–3.300 từ`, mở khóa cho gói Tự Học (`149k/năm`) để tạo động lực nâng cấp tự nhiên từ Bộ 1 Free. | 2 phiên làm việc (5 đợt/bộ) |

---

## 2. Quy Trình Kiểm Định 5 Đợt + Tiêu Chuẩn CI Bắt Buộc Trước Khi Push OTA

Mỗi bộ đề mới trước khi chạy `npm run publish:exams` bắt buộc vượt qua **100% cổng CI tự động** (đã tích hợp sẵn trong `tests/phase27-exam-qa-1000.test.ts` & `tests/batch5-ux-upgrades.test.ts`):

1. **Đợt 1 (Blueprint):** Ma trận chủ đề 200 câu, phân bổ đáp án A/B/C/D trong khoảng `22–28%`, `maxSameStreak <= 3`, Part 2 không bao giờ có đáp án `D`, có ≥2 câu Tag Question & ≥2 câu Negative Question.
2. **Đợt 2 (LaTeX + Ảnh + Warmup + Lời giải 4 lớp):**
   - 0 lỗi `\$`/`\&`/`\0`, đồng nhất cú pháp 4 dòng `\\ \textbf{(A)}...` và `\textbf{...}` câu hỏi Part 7.
   - 6 ảnh Part 1 chân thực (`image-generator`) + 1 ảnh bìa `WORDNEST` sạch thương hiệu (0 chữ "AI").
   - Warmup `vocabHighlights` trích trực tiếp từ `.tex`/transcript với **CI test bắt buộc khớp ≥ 90%** + gắn `appearsInQuestions`.
   - 200 lời giải tĩnh đủ **4 lớp** (`translationVi`, `explanationVi >= 90 ký tự`, `distractorAnalysisVi`, `evidenceQuote`, `trapNoteVi`, `theoryTitle/Formula`, 2 `vocabItems` lưu 1 chạm FSRS).
3. **Đợt 3 (Audio 4 Giọng US/UK/AU/CA + Transcript `[speaker1/2/3]`):** Sinh bằng `scripts/build-toeic-audio.mjs`, có tối thiểu 2 đoạn Part 3 ba người nói (`[speaker1/2/3]`), chuẩn nhịp thở ETS `42–45 phút`.
4. **Đợt 4 (Xuất PDF Duyệt Tay):** Xuất PDF bằng `scripts/render-exam-pdf.mjs` để Chủ dự án duyệt đề & nghe thử MP3.
5. **Đợt 5 (Xuất Bản OTA):** Tăng `catalogVersion` trong `src/lib/exam-catalog-version.ts` & `public/exams-manifest.json`, chạy `npm test`, rồi phát hành tức thì bằng `npm run publish:exams`.
