# WordNest — Kiến Trúc "Hào Thành Dữ Liệu Không Thể Bắt Chước" (Unfair Data Moat Blueprint)

> **Ngày lập:** 01/01/2027 · **Trạng thái:** Hồ sơ Kiến trúc Chiến lược Dài hạn (đã ghi nhận theo chỉ đạo trực tiếp của Founder)  
> **Đơn vị đồng thiết kế:** Phòng 02 (Học thuật) · Phòng 03 (Công nghệ) · Phòng 04 (AI & Giọng nói) · Phòng 07 (Dữ liệu & Phân tích Học tập)  
> **Triết lý cốt lõi:** *"Đối thủ có thể copy giao diện trong 2 tuần, copy prompt AI trong 2 ngày — nhưng **không bao giờ** có thể sao chép được Đồ Thị Tri Thức Ngôn Ngữ Việt–Anh (`WKG`), Dữ Liệu Tâm Lý Lỗi Sai Thực Nghiệm của hàng chục nghìn học viên Việt, và Vòng Xoay Tự Tiến Hóa (`Data Flywheel`) nằm sâu trong máy chủ WordNest."*

---

## 1. TỔNG QUAN 4 LỚP HÀO THÀNH DỮ LIỆU (CHẠY 0Đ GPU TRÊN CLOUDFLARE D1 + R2)

| Lớp Hào Thành | Thành Phần Cốt Lõi | Công Nghệ & Chi Phí | Vì Sao Đối Thủ Không Thể Copy? |
| :--- | :--- | :--- | :--- |
| **Lớp 1 · Bộ Não Tri Thức Tĩnh (`WKG`)** | **11.000+ thực thể & ~45.000 cạnh**: 45 Mã Bẫy (`E1.1–E9.5`), 250+ Mẫu Giao Thoa L1 Việt–Anh, 2.000 Paraphrase, 3.000 Collocations, 2.800 Mini-Quiz 10s, 500 cụm Đồng âm 4 giọng, 2.000 câu Đi chợ + 2.800 câu Đề Full | Nén Gzip chỉ **~2.2 MB JSON** (nạp RAM Edge `O(1)`, truy vết **`< 1.2ms`**, **0đ token AI**) + **48 MB MP3** trên Cloudflare R2 (**0đ egress**) | Cần kết hợp đồng thời ngôn ngữ học đối chiếu Việt–Anh, cạnh chẩn đoán riêng từng đáp án sai (`WkgDistractorEdge`) và 5 cổng kiểm định sạch bản quyền. |
| **Lớp 2 · Bản Đồ Tâm Lý Lỗi Sai Người Việt** | Thu thập ẩn danh (**0 PII**, tuân thủ NĐ 13/2023/NĐ-CP) từng cú bấm sai A/B/C/D, thời gian làm câu, giây tua lại audio, bôi đen tra từ, đánh giá Cô My & kết quả Mini-Quiz 10s | Cloudflare D1 (5 bảng aggregate + spool gom batch giảm 95% writes) + R2 Cold Archive `ndjson.gz` (**0đ – 250k VNĐ/tháng**) | Tiền không mua ngay được — tích lũy theo thời gian thực từ hàng triệu lượt làm bài của chính học viên Việt. |
| **Lớp 3 · Trí Tuệ Toán Học 0đ GPU** | **IRT-Lite (2PL/Rasch)** chấm độ khó thực tế (`b_i`, `a_i`), **TOEIC Score Predictor ±15 điểm**, và **FSRS-VN Empirical Prior** (tự chỉnh độ khó khởi tạo `D0` cho từ người Việt hay quên) | Cloudflare Worker Cron chạy `02:00 UTC+7` mỗi đêm (**< 250ms CPU, 0đ GPU**) | Tự phát hiện câu hỏi lỗi (`a_i < 0.15`), tự dự đoán điểm sát IIG, tự ưu tiên nhắc ôn từ bẫy đặc thù người Việt. |
| **Lớp 4 · 5 Lớp Khiên Chống Cào & Dấu Nước Vô Hình** | `POST /api/exam-explanations/slice` (tối đa 10 câu/lần, gắn `attemptId`), Velocity Limit (20 câu/phút, 250/ngày), **Zero-Width Unicode Forensic Watermark 32-bit**, Signed R2 TTL 90s, Zero-IP trong Electron `.asar` | Web Crypto HMAC-SHA256 + D1 rate-limit + packaging security gate | Khóa hoàn toàn lỗ hổng cào 100 câu/request; truy ngược chính xác tài khoản tuồn đề trong **5 giây**. |

---

## 2. MA TRẬN 45 MÃ BẪY CHI TIẾT CHO NGƯỜI VIỆT (`E1.1 – E9.5`)
*(Kế thừa & tương thích ngược 100% với 9 nhóm `E1–E9` trong `src/lib/exam-tutor/mistake-fingerprint.ts`)*

| Nhóm | Nguyên nhân Giao Thoa L1 Tiếng Việt | 5 Mã Bẫy Chi Tiết (`E#.1 – E#.5`) |
| :--- | :--- | :--- |
| **E1 · Từ loại (Word Form)** | Tiếng Việt đơn lập (không biến đổi hậu tố), người học dịch nghĩa thuần mà bỏ qua vị trí cú pháp. | `E1.1` Danh từ ghép vs Adj+N · `E1.2` Trạng từ giả (`timely/costly`) · `E1.3` Danh từ chỉ người vs vật (`-er/-ant` vs `-tion`) · `E1.4` Phân từ làm tính từ (`V-ing/V-ed`) · `E1.5` Linking verbs & `make/keep + O + Adj` |
| **E2 · Thì, Bị động & SVA** | Tiếng Việt không chia động từ theo ngôi/số và không có bị động hình thái. | `E2.1` SVA bị cụm giới từ cắt ngang (`Each of + Ns`) · `E2.2` Bị động thiếu O vs Nội động từ (`occur/arrive`) · `E2.3` Quá khứ đơn vs HTHT & mốc ẩn · `E2.4` Mệnh đề thời gian/điều kiện cấm `will` & Đảo ngữ · `E2.5` Subjunctive (`recommend that he submit`) & `to V-ing` |
| **E3 · Giới từ, Liên từ & MĐQH** | Tiếng Việt dùng chung 1 từ nối (*"vì / mặc dù"*) cho cả cụm danh từ lẫn mệnh đề. | `E3.1` Giới từ (`despite/due to`) vs Liên từ (`although/because`) · `E3.2` Comma splice với `however/therefore` · `E3.3` `by` vs `until`, `within` vs `in`, `among` vs `between` · `E3.4` `which/where/whose/what` · `E3.5` Rút gọn MĐQH & trạng ngữ đầu câu |
| **E4 · Từ vựng & Collocation** | Thói quen dịch word-by-word (`1 từ Anh = 1 nghĩa Việt`). | `E4.1` Dịch từng chữ phá Collocation (`meet a deadline`, `conduct a survey`) · `E4.2` Cận nghĩa (`cost/fee/fare/rate`) · `E4.3` Gần mặt chữ (`complement/compliment`, `stationary/stationery`) · `E4.4` Phrasal verbs & giới từ cố định (`comply with`) · `E4.5` Nghĩa Business thứ cấp (`board`, `address`, `minute`, `plant`) |
| **E5 · Đồng âm & Lặp từ (P1–2)** | Tiếng Việt thiếu âm cuối bật (`/t, d, k, s, z, l/`) & nối âm → não bám từ nghe quen nhất. | `E5.1` Đồng âm / Minimal pairs (`copy/coffee`, `board/bored`, `hire/higher`) · `E5.2` Lặp nguyên từ khóa câu hỏi · `E5.3` Trả lời gián tiếp / lảng tránh Part 2 · `E5.4` Lệch từ hỏi `Wh-` & ngược `Yes/No` câu phủ định · `E5.5` Tranh 0 người (`is being V3` vs `is stacked`) |
| **E6 · Hội thoại & Chuyển ý (P3–4)** | Nghe tuyến tính từng chữ, chốt sớm ở 5s đầu, bỏ sót câu đổi ý & nối âm UK/AU. | `E6.1` Đổi ý phút chót (`Actually / On second thought`) · `E6.2` Nhầm vai nam/nữ · `E6.3` Hàm ý câu trích dẫn · `E6.4` Đối chiếu bảng biểu 2 bước · `E6.5` Nối âm & giọng UK/AU/CA (`schedule`, `can't`, `quarter`) |
| **E7 · Mạch văn & Điền câu (P6)** | Chỉ đọc 1 câu chứa chỗ trống như Part 5, quên kiểm tra câu trước & câu sau. | `E7.1` Đứt mạch đại từ quy chiếu (`This/These/Such`) · `E7.2` Sai từ nối logic (`However/Furthermore/Consequently`) · `E7.3` Mù kết nối với câu SAU · `E7.4` Lệch thì toàn đoạn · `E7.5` Lệch văn phong & mục đích văn bản |
| **E8 · Paraphrase & Đọc hiểu (P7)** | Thói quen dò từ giống mặt chữ từ cấp 3 (word-spotting). | `E8.1` Mù Paraphrase (`complimentary ↔ free of charge`) · `E8.2` Khớp từ mặt chữ nhưng đảo nghĩa/đối tượng · `E8.3` Đứt xích suy luận chéo 2–3 văn bản · `E8.4` Suy diễn ngoài văn bản (Over-Inference) · `E8.5` Chèn câu `[1]–[4]` & Main Idea vs Detail |
| **E9 · Số liệu, Thời gian & Ngoại lệ** | Đọc lướt bỏ sót `NOT/EXCEPT` và nhầm cách tính kiểu Anh (`15% off`, `-teen/-ty`). | `E9.1` Bỏ sót `NOT / EXCEPT / LEAST` · `E9.2` Tính toán 2 bước (phí ship, giảm giá, nhân số lượng) · `E9.3` Mốc lịch bị hoãn/đổi ở cuối bài · `E9.4` Nghe nhầm `-teen/-ty`, ngày thứ tự, mã số · `E9.5` Ngoại lệ ẩn ở footnote (`*Excludes clearance`) |

---

## 3. THUẬT TOÁN TRUY VẾT 0MS (`remediateWrongAnswer`) & NHÀ MÁY DỮ LIỆU OFFLINE

### 3.1. Phản xạ tức thì `< 1.2ms` (0 Token AI) khi học viên chọn sai `(examId, qNum, chosenOption)`
1. **Tra cạnh đích danh `O(1)`:** `qNode.distractors[chosenOption]` → trả đúng `trapCode` (VD: chọn B là `E1.2`, chọn C là `E4.3`) + `l1Node` tiếng Việt.
2. **Top 3 Isomorphic Drills:** Lọc trong `trapNode.drillQKeys` (pre-sorted theo `bandMidpoint`) tối đa 40 ứng viên chưa làm → chọn 3 câu sát band điểm nhất (`+100` band, `+25` cùng Part, `+15` ưu tiên kho Đi chợ, `+10` trùng từ vựng).
3. **Top 5 Paraphrase + Collocation:** Gom trực tiếp từ `qNode.lexemeIds` → sắp theo `freqWeight`.
4. **1 Clip Mini-Listening / Homophone (nếu lỗi nghe):** Ưu tiên giọng học viên đang yếu (`UK`/`AU`) từ kho 500 cụm 4 giọng trên R2.
5. **1 Mini-Quiz Active Recall 10 giây:** Chọn từ kho tĩnh 2.800 câu chưa gặp trong 7 ngày, sát band nhất (**0 token AI**).
6. **Gợi ý FSRS v5 `initialDifficulty` cá nhân hóa:** Cộng `baseFsrsDifficulty + l1Node.difficultyBoost + severityBoost + repeatBoost14d` (kẹp `[2.5, 9.5]`).
7. **Bơm `wkgBriefing` siêu nén (≤ 120 tokens / ≤ 380 ký tự)** vào Cô My AI khi học viên bấm hỏi sâu → Cô My giảng đúng huyệt L1 ngay lượt 1 mà giảm 40–55% input tokens.

### 3.2. Nhà Máy Dữ Liệu Offline (5 Cổng Kiểm Định Fail-Closed)
- **Nguồn mở sạch bản quyền 100%:** Chỉ seed từ NGSL, BSL, CEFR Core, CMUdict; 100% nội dung biên soạn offline bởi Antigravity.
- **5 Cổng chặn tự động:** (1) 6-gram Jaccard + MinHash Bloom Filter chống trùng sách bản quyền ngoài (`> 8 từ liên tiếp` → reject); (2) Anti-Boilerplate & cân bằng `A/B/C/D` (22–28%); (3) Kiểm định mù 3 lớp (1 đáp án duy nhất, đúng `trapCode`); (4) Acoustic & IPA Gate (`-16 LUFS`, duration `3.5–9s`); (5) Graph Integrity (0 node mồ côi, `remediateWrongAnswer` P99 `< 3ms` trên 13.200 kịch bản).

---

## 4. CLOUDFLARE D1/R2 LAKEHOUSE & TOÁN HỌC 0Đ GPU

### 4.1. Migration `0017_data_moat_psychometrics.sql` (Thuần Bổ Sung · 0 PII · Tuân Thủ NĐ 13/2023)
Gồm 6 bảng nhẹ (mọi batch upsert chia chunk `<= 80` bound params/statement):
1. `item_psychometrics(question_id, band_bucket)` — Bản đồ lỗi sai người Việt + tham số `irt_b`, `irt_a`, `point_biserial`, `qa_flag` (`ok | low_discrim | too_easy | too_hard | distractor_dead`).
2. `audio_hotspot_stats(exam_id, bucket_5s)` — Heatmap giây tua lại / giảm tốc / xem transcript theo ô 5 giây.
3. `vocab_vn_difficulty(lemma_key)` — Độ khó thực nghiệm `empirical_d0` & `confidence_weight` từ lượt ôn & tra từ trong phòng thi.
4. `skill_mastery_snapshot(user_id, skill_key)` — Năng lực `theta`, `se_theta`, `predicted_toeic_lc/rc`, `predicted_ci_half` (`ON DELETE CASCADE`).
5. `tutor_efficacy_stats(sub_trap_id, prompt_variant_id, model_family)` — Đo hiệu quả giảng Cô My qua ThumbsUp/Down, Mini-Quiz 10s và tỷ lệ làm đúng câu tương tự ở đề sau.
6. `telemetry_event_spool` — Bộ đệm ghi 1 dòng/lần nộp bài (giảm 95% D1 writes); Cron đêm `02:00 UTC+7` tổng hợp trong RAM, nén `CompressionStream('gzip')` xuất `r2://wordnest-analytics/events/dt=YYYY-MM-DD/part-*.ndjson.gz` rồi tự dọn sau 7 ngày.

### 4.2. Ba Động Cơ Toán Học Chạy Trên Worker Cron (`< 250ms` CPU, 0đ GPU)
- **IRT-Lite (2PL / Rasch Hybrid, `n >= 30`):** Tính `b_i` bằng Empirical Bayes shrinkage với `b_prior`, tính `a_i` qua Point-Biserial `r_pbis`; tự động gắn cờ `low_discrim` gửi Phòng 02 nếu `a_i < 0.15` (`n >= 50`). Cập nhật `theta_LC/RC` bằng Newton-Raphson MAP (5 vòng lặp, `< 0.5ms`).
- **TOEIC Score Predictor (±15 điểm):** Kết hợp `(theta_LC, theta_RC)` + hệ số áp lực thời gian (`tau_time`) + độ phủ từ vựng FSRS (`V_cov`) qua đường cong S-Curve ETS, làm tròn bội số 5 kèm khoảng tin cậy `CI_80%`.
- **FSRS-VN Empirical Prior (`n >= 30`):** Trộn Empirical Bayes giữa `D0_base(G)` của FSRS v5 và `D_vn` thực nghiệm từ `lapse_rate + first_again_rate + in_exam_lookup` với trọng số tối đa `0.65 * n / (n + 50)`.

---

## 5. KIẾN TRÚC 5 LỚP KHIÊN CHỐNG CÀO DỮ LIỆU & DẤU NƯỚC VÔ HÌNH

1. **Lớp 1 — Khai tử Bulk GET (`GET /api/exam-explanations`):** Thay bằng `POST /api/exam-explanations/slice` ràng buộc `attemptId` thật của user, giới hạn cứng **1–10 câu/request**.
2. **Lớp 2 — Velocity Guard:** Giới hạn **20 câu/phút** & **250 câu/ngày/user** trên D1 `rate_limit_counters`; vượt ngưỡng trả `429` + ghi `audit_logs` + báo đỏ Admin.
3. **Lớp 3 — Zero-Width Unicode Forensic Watermark (44-bit = 22 ký tự vô hình):**
   - Dùng 4 ký tự `\u200B (00)`, `\u200C (01)`, `\u200D (10)`, `\uFEFF (11)` mã hóa `[4-bit Sync 1011] + [32-bit HMAC-SHA256(secret, userId)] + [8-bit CRC-8]`.
   - Nhúng dự phòng ở 2 vị trí tự nhiên (~25% & ~72% văn bản) — sống sót qua Copy-Paste sang Word/Telegram/PDF, truy ngược đích danh tài khoản tuồn đề trong **5 giây**.
4. **Lớp 4 — Signed R2 Stream TTL ≤ 90s & Device Binding:** Kiểm tra JWT + `user_devices`, `Cache-Control: private, no-store`.
5. **Lớp 5 — Zero-IP-In-Bundle (Electron `.asar` & `.next/standalone`):** Tuyệt đối không đóng gói WKG, IRT, FSRS-VN priors, lời giải trả phí hay `FORENSIC_WATERMARK_SECRET` vào Desktop bundle; khóa cứng bằng gate tự động trong `verify-packaging-security.cjs`.

---

## 6. LỘ TRÌNH TRIỂN KHAI 3 NHỊP (KHÔNG LÀM CHẬM NGÀY RA MẮT)

- **Nhịp 1 (Ngay sau khi nghiệm thu Cô My v2):** Triển khai Lớp 1–3 chống cào (`POST /api/exam-explanations/slice` + Velocity Limit + Forensic Watermark) + Migration `0017` (bắt đầu gom dữ liệu ẩn danh ngay từ 100 học viên đầu tiên) + Đánh chỉ mục 45 mã bẫy cho 3.173 câu hiện có.
- **Nhịp 2 (Tháng 1–2):** Nạp 2.800 Mini-Quiz 10s + 2.000 Paraphrase + 500 cụm Đồng âm 4 giọng + Bật Cron đêm IRT-Lite & Score Predictor ±15.
- **Nhịp 3 (Tháng 3–6):** Mở rộng Ngân hàng Đi chợ `373 → 2.000+` câu + 3.000 Collocations + Kích hoạt FSRS-VN (`n >= 30`) + Cảnh báo Bẫy Cộng Đồng & Báo cáo Lỗ Hổng B2B `/giao-vien`.
