# BÁO CÁO TỔNG LỰC 11 PHÒNG BAN WORDNEST (v3.5.1)
**Ngày lập:** 31/12/2026 · **Nhánh thực hiện:** `optimize_app_performance` · **Trạng thái Production:** Giữ nguyên 100% (chưa chạm Production)

---

## I. TÓM TẮT ĐIỀU HÀNH CHO FOUNDER

1. **Dọn dẹp dự án hiện tại:** Đã quét toàn bộ mã nguồn ứng dụng (`src/components/`, `src/lib/`, `src/hooks/`, `scripts/`). Không còn file rác tạm hay mã nguồn thừa trong `src/`; đã xóa an toàn file script cũ bị gãy đường dẫn `scripts/archive/reshuffle-toeic-exams.mjs` (958 dòng / 37 KB) và thư mục rỗng `scripts/archive/`.
2. **Giải quyết trực tiếp góp ý của Founder (*"App tải rất lâu, thao tác bị khựng"*):**
   - **Phòng 03 (Công nghệ)** đã xử lý **5 nguyên nhân gốc** (chặn ghi IndexedDB & `JSON.stringify` mỗi khi đổi tab/hiện Toast, tải song song `HomeView`/`LoginGate` lúc mở app, rút ngắn Splash `750ms → 450ms`, chặn gọi thừa API Chat khi đổi tab, đổi tìm kiếm câu hỏi phòng thi từ $O(N^2)$ sang $O(1)$ & ngừng quét DOM liên tục khi bấm đáp án A/B/C/D, bật tối ưu cây icon/animation + lazy-load Thư viện từ vựng).
   - **Phòng 05 (Thiết kế UI/UX)** đã xử lý **7 điểm mượt giao diện** (xóa độ trễ chạm trên điện thoại, hạ tải kính mờ `backdrop-blur` trên thiết bị cảm ứng, gỡ giữ VRAM vĩnh viễn ở Modal/Login, thay `transition-all` trên toàn bộ nút bấm, thêm class bỏ qua vẽ ngoài màn hình `content-visibility: auto`, chống kéo giật nền Modal).
   - **Đo thực tế trên trình duyệt thật Chromium (Phòng 06 QA):** Trang chính `/` mở `domContentLoaded` chỉ còn **189 ms (Desktop)** và **175 ms (Mobile)**, hiện chữ đầu tiên (FCP) trong **208–228 ms**, chuyển qua lại 4 tab chính trong **67–208 ms**, **0 lỗi console, 0 lỗi trang, 0px tràn ngang**.
3. **Tổng lực 11/11 Phòng ban hoạt động & đề xuất:** Tất cả 11 phòng ban đã tự kiểm tra thực tế mã nguồn/tài liệu và gửi về **244 đề xuất nâng cấp từ nhỏ đến lớn** (22–24 đề xuất/phòng), chia rõ theo **4 Đợt triển khai** cùng bảng kiểm toán chi tiết toàn bộ phiên bản công nghệ đang dùng.
4. **Bản trình chiếu PowerPoint đi kèm:** [`WordNest_Bao_Cao_11_Phong_Ban_2026-12-31.pptx`](./WordNest_Bao_Cao_11_Phong_Ban_2026-12-31.pptx) (30 trang, thiết kế tông giấy kem ấm WordNest, dễ đọc cho Founder).

---

## II. BẢNG KIỂM TOÁN PHIÊN BẢN CÔNG NGHỆ & LỊCH CẬP NHẬT THEO ĐỢT

| Công nghệ / Thư viện | Phiên bản đang dùng | Bản mới nhất | Mức độ / Rủi ro | Lịch cập nhật đề xuất |
| :--- | :---: | :---: | :---: | :--- |
| **React & React DOM** | `19.3.1` | `19.3.1` | Đã mới nhất | Giữ ổn định; nâng `@types/react` (`19.3.0 → 19.3.4`) ở **Đợt 1** |
| **Tailwind CSS** | `4.3.5` | `4.3.5` | Đã mới nhất | Giữ ổn định; nâng `postcss` (`8.5.33 → 8.5.35`) ở **Đợt 1** |
| **Node.js Runtime** | `22.23.3` | `22.x LTS` | Chuẩn LTS | Giữ nhánh 22 LTS, chỉ vá bảo mật định kỳ |
| **WebSocket (`ws`)** | `^8.18.2` (cài `8.23.3`) | `>= 8.23.4` | **Ưu tiên vá ngay** (2 lỗ hổng DoS mức Cao) | **Đợt 1 (ngay lập tức)** — `npm audit fix` |
| **Next.js & ESLint Next** | `16.4.6` | `16.5.3` | Nhẹ · Rủi ro thấp | **Đợt 1** — lấy bản vá ổn định App Router & Turbopack |
| **Zustand & Lucide React** | `5.1.0` / `1.77.0` | `5.1.1` / `1.98.0` | Nhẹ · Rủi ro thấp | **Đợt 1** — vá nhỏ & thêm icon mới |
| **Electron Desktop** | `43.9.2` | `43.10.1` (vá) / `45.8.3` (lớn) | Thấp (43.10) / Cao (45.x) | **Đợt 1:** lên `43.10.1`; **Đợt 3:** test nhánh riêng lên `45.x` |
| **Playwright Core** | `1.65.1` | `1.66.1` | Nhẹ · Rủi ro thấp | **Đợt 2** — đồng bộ Chromium kiểm thử E2E |
| **Framer Motion** | `14.14.0` | `15.1.0` | Nâng cấp lớn (Major) | **Đợt 2** — đổi sang `LazyMotion` + CSS thuần trên Landing, test 4 file dùng motion |
| **ESLint** | `9.39.5` | `10.17.0` | Nâng cấp lớn (Major) | **Đợt 3** — chờ `eslint-config-next` hỗ trợ chính thức ESLint 10 |
| **TypeScript** | `6.0.3` | `7.1.2` | Nâng cấp lớn (Major) | **Đợt 3–4** — kiểm tra tương thích với Next.js 16 & Worker trước khi nâng |
| **Model AI Gemini** | `3.5-flash` / `3.5-flash-lite` / `3.8-flash-lite-tts` | `gemini-3.8-flash` (đã có trong whitelist) | Trung bình | **Đợt 1:** đưa `gemini-3.8-flash` vào nhóm Sâu; **Đợt 2:** nén Aoede WAV → MP3/Opus; **Đợt 3:** Context Caching |
| **TTS & Dịch dự phòng** | `node-edge-tts`, `translate_tts`, `youdao` (không chính chủ) | Azure AI Speech / Google Cloud TTS + R2 CDN | **Rủi ro thương mại cao** | **Đợt 3 (Mốc B):** Chuyển 100% sang dịch vụ chính chủ có hóa đơn & SLA |
| **Kho Đề Thực Chiến** | `catalogVersion 2026.12.31-2` (14 bộ / 2.800 câu) | 18 bộ (Đợt 2) | Ổn định | **Đợt 1:** Đẩy OTA 2 bộ mới (`450-t3`, `600-t5`) khi Founder duyệt |

---

## III. BÁO CÁO TIẾN TRÌNH & 244 ĐỀ XUẤT CHI TIẾT CỦA 11 PHÒNG BAN

### 1. Phòng 01 — Sản Phẩm & Chiến Lược (`dept-product`) · 22 Đề Xuất
- **Tiến trình hiện tại:** Cuối Giai đoạn 1 (hoàn tất 10/10 đợt kỹ thuật lõi + 6 nhánh v3.5.1, 14 bộ đề độc quyền vượt mốc 12 bộ ban đầu, sẵn sàng ra mắt Web-First 30/01/2027).
- **Điểm nghẽn:** 3 màn hình đầu (`HomeView`, `OnboardingWizard`, `JourneyMapCard`) còn nặng; Onboarding 4 bước + test 10 câu hơi dài trước Aha! Moment; Paywall thụ động; tiến độ ghé Ải Nghe/Luyện chỉ lưu `sessionStorage`.
1. `[Nhỏ]` `[Đợt 1]` Đồng bộ số liệu thương mại lên chuẩn v3.5.1 (14 Bộ Đề · 2.800 câu) toàn tài liệu & bảng giá.
2. `[Nhỏ]` `[Đợt 1]` Chốt & cấu hình gói ưu đãi 300 suất Early-Bird Founders kèm thanh đếm suất *(Chờ Founder duyệt)*.
3. `[Nhỏ]` `[Đợt 1]` Thêm khung xương tải tức thì (Skeleton < 0,3s) cho trang Hôm nay & 6 Chặng.
4. `[Nhỏ]` `[Đợt 1]` Lưu bền vững tiến độ ghé Ải Nghe/Luyện 6 Chặng lên tài khoản thay vì `sessionStorage`.
5. `[Nhỏ]` `[Đợt 1]` Rút gọn mở đầu & thêm nút "Học thử 1 chạm 60 giây" (1 câu TOEIC + Cô My mẫu) trước 4 bước thiết lập.
6. `[Nhỏ]` `[Đợt 1]` Thanh đếm mềm "Sắp chạm mốc ưu đãi" (80/100 từ FSRS, 13/15 câu giải) tăng chuyển đổi gói Tự Học.
7. `[Nhỏ]` `[Đợt 1]` Nút "Học tiếp chỗ đang dở" cố định trên đầu trang Hôm nay giúp vào học trong 2 giây.
8. `[Nhỏ]` `[Đợt 2]` Huy hiệu "Tuần học đầu tiên" & bảo vệ chuỗi ngày học (Streak Freeze) miễn phí 1 lần.
9. `[Nhỏ]` `[Đợt 2]` Thẻ gợi ý "Đề tiếp theo nên làm" ngay trên màn hình kết quả sau nộp bài.
10. `[Nhỏ]` `[Đợt 2]` Bảng chọn gói theo nhu cầu ("Chỉ cần 14 bộ đề?" vs "Cần Cô My giọng thật kèm 1-1?").
11. `[Vừa]` `[Đợt 1]` Chia nhỏ & tải theo nhu cầu (Lazy-load) 3 màn hình nặng nhất (`HomeView`, `OnboardingWizard`, `JourneyMapCard`).
12. `[Vừa]` `[Đợt 2]` Thẻ nâng cấp đúng khoảnh khắc ngay sau lượt nghe giọng Aoede miễn phí hàng ngày.
13. `[Vừa]` `[Đợt 2]` Báo cáo "Dự báo điểm TOEIC & Điểm yếu 7 Part" tự cập nhật + nút "Luyện bù 15 câu ngay".
14. `[Vừa]` `[Đợt 2]` Lịch nhắc học thông minh theo khung giờ vàng (Email + Web PWA) chống đứt chuỗi.
15. `[Vừa]` `[Đợt 2]` Chương trình "Rủ bạn cùng học — Tặng ngày Pro" *(Referral, chờ Founder duyệt)*.
16. `[Vừa]` `[Đợt 3]` Chế độ "Ôn gấp 14 ngày trước kỳ thi TOEIC" (Cram Mode) đánh trúng mùa thi HK2.
17. `[Vừa]` `[Đợt 3]` Phễu tự ghép "Nhóm bạn 3–5 người" trực tuyến giá 49k/người/tháng *(Chờ Founder duyệt)*.
18. `[Lớn]` `[Đợt 3]` Lộ trình học thích ứng tự động (Adaptive Learning Path) theo lỗi sai thực tế từng Part & FSRS.
19. `[Lớn]` `[Đợt 3]` Bảng xếp hạng tuần theo Mục tiêu điểm & Nhiệm vụ CLB (Social Gamification).
20. `[Lớn]` `[Đợt 4]` Mở khóa nhánh IELTS chuẩn thương mại Giai đoạn 2 (gom cờ `SHOW_IELTS_TRACK`).
21. `[Lớn]` `[Đợt 4]` Phòng luyện Nói & Viết chuyên sâu theo lộ trình công sở & TOEIC 4 kỹ năng.
22. `[Lớn]` `[Đợt 4]` Hệ sinh thái B2B Trường Đại học/Trung tâm + App di động/PWA ngoại tuyến sâu (GĐ3).

### 2. Phòng 02 — Học Thuật & Khoa Học Học Tập (`dept-academic`) · 22 Đề Xuất
- **Tiến trình hiện tại:** 14 Bộ Đề Thực Chiến TOEIC độc quyền (28 đề / 2.800 câu, 84 ảnh Part 1, 14 MP3 4 giọng, 14 Transcript mốc giây, 2.800/2.800 lời giải 4 lớp), 373 câu Đi chợ, FSRS v5 19 tham số, Hành trình 6 Chặng, 10 bài Nghe chép TOEIC Công sở thuần MP3, 1 bộ mẫu TOEIC S&W.
- **Điểm cần bảo trì:** Kho Nghe chép độc quyền còn mỏng (10 bài); cân bằng thêm đề mốc 450/750/850; ảnh thật cho Speaking Q3–Q4; nâng cấp audio lên TTS chính chủ ở Mốc B.
1. `[Nhỏ]` `[Đợt 1]` Chuẩn hóa số liệu học thuật 14 bộ (2.800 câu) & đồng bộ nhãn CEFR (A2+ → C1) toàn app.
2. `[Nhỏ]` `[Đợt 1]` Gắn ảnh chụp thực tế nguyên bản cho câu Q3–Q4 (Mô tả tranh) trong TOEIC Speaking.
3. `[Nhỏ]` `[Đợt 1]` Thêm bảng "Từ đồng âm & Từ dễ nhầm" vào dữ liệu Ôn nhanh cho 14 đề Listening.
4. `[Nhỏ]` `[Đợt 1]` Bổ sung "Cảnh báo bẫy dịch từng chữ" trong lời giải 4 lớp Part 5–6 mốc 450–550.
5. `[Nhỏ]` `[Đợt 1]` Tách nhãn độ khó CEFR (A2/B1/B2/C1) cho từng câu trong Ngân hàng Đi chợ.
6. `[Nhỏ]` `[Đợt 1]` Thêm mục "Mẹo phân bổ thời gian từng Part" ngay trên màn hình Ôn nhanh trước thi.
7. `[Nhỏ]` `[Đợt 1]` Quy trình kiểm tra định kỳ các câu bị học viên báo lỗi (`question_feedback`) trong 48h.
8. `[Vừa]` `[Đợt 2]` Mở rộng kho Nghe chép TOEIC Công sở độc quyền từ 10 bài lên 40 bài (4 cấp độ).
9. `[Vừa]` `[Đợt 2]` Bổ sung 4 bộ đề TOEIC độc quyền mới (nâng kho lên 18 Bộ = 36 Đề = 3.600 câu).
10. `[Vừa]` `[Đợt 2]` Mở rộng Ngân hàng Đi chợ 373 → 600 câu, ưu tiên mạnh Part 6 & Mini-Part 7.
11. `[Vừa]` `[Đợt 2]` Thêm 2 chủ đề thực chiến mới cho Đi chợ: "CNTT & Chuyển đổi số" và "Logistics & XNK".
12. `[Vừa]` `[Đợt 2]` Mở rộng Hành trình 6 Chặng: Thêm "Chặng 0 — Khởi Động Cho Người Mất Gốc Hoàn Toàn".
13. `[Vừa]` `[Đợt 2]` Tích hợp "Sổ Tay Bẫy Cá Nhân" tự gom câu ngữ pháp/bẫy hay sai sang FSRS v5.
14. `[Vừa]` `[Đợt 2]` Nâng cấp Test đầu vào 10 → 20 câu thích ứng (Adaptive Placement, sai số ±50 điểm).
15. `[Vừa]` `[Đợt 2]` Bổ sung 4 bộ đề TOEIC Speaking & Writing độc quyền (1 → 5 bộ luân phiên).
16. `[Lớn]` `[Đợt 3]` Hệ thống "Phân tích Điểm Yếu Theo 7 Part & 15 Dạng Bẫy" (Diagnostic Radar) + 1 chạm luyện bù.
17. `[Lớn]` `[Đợt 3]` Khóa luyện "Nghe Tốc Độ & 4 Giọng Vùng Miền" (Part 3–4 Shadowing 0.85x → 1.15x).
18. `[Lớn]` `[Đợt 3]` Thang quy đổi điểm TOEIC chuẩn khảo thí (IRT / Scaled Score 10–990 theo độ khó đề).
19. `[Lớn]` `[Đợt 3]` Nâng cấp kho Audio đề thi sang giọng TTS Thương Mại Chính Chủ 100% có hóa đơn (Mốc B).
20. `[Lớn]` `[Đợt 3]` Kho "Mini-Test 30 Phút (50 câu) & Sprint 15 Phút" giữ nguyên tỷ lệ 7 Part thi thật.
21. `[Lớn]` `[Đợt 4]` Bộ Giáo trình & 6 Bộ Đề Thực Chiến IELTS Academic Độc Quyền (GĐ2, 0 chữ "AI").
22. `[Lớn]` `[Đợt 4]` Lộ trình "Tiếng Anh Giao Tiếp Công Sở Ứng Dụng" (CEFR A2–B2) kéo dài vòng đời học viên 12 tháng.

### 3. Phòng 03 — Công Nghệ & Nền Tảng (`dept-engineering`) · 22 Đề Xuất
- **Tiến trình hiện tại:** ~92% nền tảng lõi (Next.js 16 + React 19 + Cloudflare Workers/D1/R2 + PayOS + Resend + Electron 43 + 869/869 tests PASS). Đã dọn file archive thừa và xử lý trực tiếp 5 nút thắt gây tải chậm & khựng thao tác.
1. `[Nhỏ]` `[Đợt 1]` Cập nhật cụm thư viện Patch/Minor an toàn (`Next 16.5.3`, `Zustand 5.1.1`, `Lucide 1.98`, `ws 8.23.4`, `Electron 43.10.1`).
2. `[Nhỏ]` `[Đợt 1]` Gắn `content-visibility: auto` cho danh sách dài (Đề thi 100 câu, Sổ từ, Tin nhắn) cuộn mượt 60fps.
3. `[Nhỏ]` `[Đợt 1]` Tối ưu hiệu ứng mờ kính (`backdrop-blur`) trên Mobile giảm tải GPU máy yếu/iOS.
4. `[Nhỏ]` `[Đợt 1]` Cache nhẹ 60s cho `/api/learner/assignments` trên `HomeView` tránh gọi lặp mạng.
5. `[Nhỏ]` `[Đợt 1]` Bật nén ảnh & khai báo `width`/`height` chuẩn cho ảnh bìa & ảnh Part 1 chống nhảy bố cục (CLS).
6. `[Nhỏ]` `[Đợt 1]` Kiểm soát nhịp polling thích ứng (Adaptive Polling 4s → 15–30s) trong `ChatView` khi không gõ.
7. `[Vừa]` `[Đợt 2]` Tách nhỏ 3 màn hình quá lớn (`ChatView` 2.721L, `ExamView` 2.143L, `HomeView` 1.592L).
8. `[Vừa]` `[Đợt 2]` Ảo hóa danh sách (Virtualization) cho Phòng thi & Khung tin nhắn dài (chỉ giữ ~15–20 DOM nodes).
9. `[Vừa]` `[Đợt 2]` Chuyển 4 chỗ `framer-motion` đơn giản sang CSS thuần hoặc nâng có kiểm soát lên v15.
10. `[Vừa]` `[Đợt 2]` Nạp trước (Preload) ảnh bìa & file đề khi di chuột/chạm vào thẻ đề thi.
11. `[Vừa]` `[Đợt 2]` Cache kết quả bộ máy phân tích LaTeX (`parseLatexExamDocument`) theo `examId`.
12. `[Vừa]` `[Đợt 2]` Bổ sung chỉ mục (SQL Index) cho truy vấn nóng trên Cloudflare D1 (< 50ms khi lên hàng nghìn user).
13. `[Vừa]` `[Đợt 2]` Thiết lập ngân sách hiệu năng tự động (Bundle Size & Core Web Vitals CI Budget).
14. `[Vừa]` `[Đợt 2]` Nâng `Playwright Core 1.66.1` + thêm bài đo tự động tốc độ mở app & độ trễ bấm đáp án (LCP/INP).
15. `[Lớn]` `[Đợt 3]` Tách mảnh lưu trữ IndexedDB theo từng nhóm (Từ vựng / Lịch sử / Cài đặt) thay vì 1 cục JSON lớn.
16. `[Lớn]` `[Đợt 3]` Chuyển Chat nhóm từ Polling 4s sang Realtime nhẹ (WebSocket/SSE/Durable Objects, giảm 80% request D1).
17. `[Lớn]` `[Đợt 3]` Nâng cấp Electron 43 → 45 trên nhánh riêng (Chromium mới nhanh hơn, ít RAM hơn).
18. `[Lớn]` `[Đợt 3]` Nâng cấp ESLint 9 → 10 & TypeScript 6 → 7 khi hệ sinh thái Next.js hỗ trợ hoàn toàn.
19. `[Vừa]` `[Đợt 3]` Cải tiến Service Worker (`public/sw.js`) với Stale-While-Revalidate cho đề & audio đã tải.
20. `[Lớn]` `[Đợt 4]` Bảng theo dõi Hiệu năng Thực tế người dùng (RUM — LCP, INP, TTFB trên Android/iOS/PC).
21. `[Lớn]` `[Đợt 4]` Tự động hóa sao lưu D1 & diễn tập khôi phục R2 Snapshot Verification định kỳ.
22. `[Lớn]` `[Đợt 4]` Tối ưu Cold-start & Edge Caching cho API công khai (`/api/system-status`, `/api/exam-catalog` < 100ms).

### 4. Phòng 04 — AI, Giọng Nói & Cá Nhân Hóa (`dept-ai-speech`) · 22 Đề Xuất
- **Tiến trình hiện tại:** ~78–80% cho GĐ1 (Cô My NDJSON streaming 85%, Aoede + Hoài My 0đ 75%, STT 75%, YouTube Dictation 3 tầng 80%, Chấm S/W 70%, Quota & FinOps 85%).
- **Điểm nghẽn:** Aoede trả WAV không nén nặng gấp 8 lần MP3 + timeout 7.7s; `edge-tts-pool` nghẽn 1 WebSocket; Cache nằm trên RAM Serverless; `GET /api/exam-tutor` ping Ollama `11434` gây trễ 1.5s trên Web; `gemini-3.8-flash` đã mở whitelist nhưng chưa dùng.
1. `[Nhỏ]` `[Đợt 1]` Tắt dò tìm Ollama cục bộ (`11434`) trên môi trường Web (nhanh hơn 1.5s khi mở phòng thi).
2. `[Nhỏ]` `[Đợt 1]` Dọn sạch mã chết trong `src/lib/bilingual-speech.ts` (945L) làm nhẹ JS phòng thi.
3. `[Nhỏ]` `[Đợt 1]` Chuẩn hóa toàn bộ câu thông báo hạn mức thân thiện (bỏ thuật ngữ khóa Gemini API với học viên).
4. `[Nhỏ]` `[Đợt 1]` Kích hoạt `gemini-3.8-flash` vào đầu danh sách `GEMINI_DEEP_MODELS` (thông minh & nhanh hơn).
5. `[Nhỏ]` `[Đợt 1]` Rút ngắn thời gian chờ lỗi của Aoede từ 7.7s xuống tối đa 3.2s rồi chuyển mượt sang Hoài My.
6. `[Nhỏ]` `[Đợt 1]` Thêm lọc khoảng lặng (VAD) phía trình duyệt trước khi gọi STT (tiết kiệm 15–25% lượt vô ích).
7. `[Nhỏ]` `[Đợt 1]` Quy đổi chi phí AI sang VNĐ/USD thực tế theo từng model trong Admin Telemetry.
8. `[Vừa]` `[Đợt 2]` Nén âm thanh Aoede từ WAV sang MP3/Opus 48kbps (giảm 85% dung lượng, phát tức thì trên 4G).
9. `[Vừa]` `[Đợt 2]` Kho nhớ chung (Cloudflare R2 CDN) cho giọng đọc 2.000+ từ vựng lõi (< 50ms, cắt 90% gọi ngoài).
10. `[Vừa]` `[Đợt 2]` Kho nhớ chung D1/R2 cho Phụ đề YouTube AI (giảm 60–80% chi phí token đa phương thức).
11. `[Vừa]` `[Đợt 2]` Kho nhớ lời giải Cô My Lượt 1 cho 2.800 câu độc quyền (< 0.3s, cắt 50–70% chi phí token gói Pro).
12. `[Vừa]` `[Đợt 2]` Phá nút cổ chai 1 WebSocket ở `edge-tts-pool.ts` bằng Pool 3–4 kết nối song song (nhanh gấp 2–3 lần).
13. `[Vừa]` `[Đợt 2]` Bật Cầu dao Ngân sách AI Tự động (FinOps Auto-Eco Switch) tại ngưỡng 85% ngân sách ngày.
14. `[Vừa]` `[Đợt 2]` Đồng bộ chống trừ đúp Aoede (`turnId` dedupe) hoàn toàn trên D1 thay vì RAM Serverless.
15. `[Vừa]` `[Đợt 2]` Nâng cấp Chấm Nói/Viết (`tutor-companion`) sang Streaming NDJSON + `gemini-3.8-flash` cho audio.
16. `[Lớn]` `[Đợt 3]` Thay hoàn toàn TTS không chính chủ bằng Azure AI Speech chính chủ (giữ giọng HoaiMyNeural có SLA) + R2 CDN.
17. `[Lớn]` `[Đợt 3]` Tích hợp Gemini Context Caching cho Cô My trong Phòng thi (TTFT < 1s, giảm 50–75% token đầu vào).
18. `[Lớn]` `[Đợt 3]` Động cơ Cá nhân hóa Lỗ hổng TOEIC 7 Part (Adaptive Weakness Engine) nạp trực tiếp cho Cô My.
19. `[Lớn]` `[Đợt 3]` Chuẩn hóa Dịch thuật có SLA (từ điển tĩnh + D1 cache + Workers AI/Google Cloud Translation).
20. `[Lớn]` `[Đợt 3]` Chấm phát âm chuẩn âm vị (Phoneme-level Pronunciation Assessment) tô màu từng âm sai chuẩn ELSA.
21. `[Lớn]` `[Đợt 4]` Hội thoại Giọng nói 2 chiều trực tiếp với Cô My (Gemini Multimodal Live API, trễ < 0.6s).
22. `[Lớn]` `[Đợt 4]` Hỗ trợ STT/TTS siêu nhẹ ngay trên thiết bị (On-device WebGPU / Whisper tiny cho Desktop/máy mạnh, 0đ).

### 5. Phòng 05 — Thiết Kế UI/UX, Thương Hiệu & Gamification (`dept-design`) · 22 Đề Xuất
- **Tiến trình hiện tại:** Multi-Zone Warm Editorial Design System hoàn chỉnh (9 vùng Sáng/Tối, 3 chế độ giấy thi, tương phản 7.1:1 WCAG 2.2 AA, 100% ảnh bìa 12–24KB sạch chữ "AI"). Vừa hoàn tất 7 tối ưu độ mượt CSS/UI (`globals.css`, `Button.tsx`, `Modal.tsx`).
1. `[Nhỏ]` `[Đợt 1]` Gắn `content-visibility: auto` (`.wn-list-virtual`/`.wn-card-virtual`) vào Sổ từ, Kho đề & 100 câu phòng thi.
2. `[Nhỏ]` `[Đợt 1]` Thay 101 chỗ `transition-all` còn lại sang `transition-colors`/`transition-transform`.
3. `[Nhỏ]` `[Đợt 1]` Tối giản font `Lora` từ 8 biến thể xuống 2–3 biến thể thực sự dùng (tải chữ nhanh hơn trên 4G).
4. `[Nhỏ]` `[Đợt 1]` Dọn sạch `Reveal` thừa trong `MarketingMotion.tsx` sang Pure CSS giúp trang giới thiệu mở tức thì.
5. `[Nhỏ]` `[Đợt 1]` Chuẩn hóa 48 chỗ màu Tailwind cứng về Design Tokens xóa chấm lệch tông Dark Mode.
6. `[Nhỏ]` `[Đợt 1]` Giảm 111 chỗ hiệu ứng lặp (`animate-pulse`/`bounce`), chỉ giữ khi đang tải thật.
7. `[Nhỏ]` `[Đợt 1]` Bổ sung khung xương tải (Skeleton) tông giấy kem đồng bộ khi chuyển tab & mở đề (CLS ≈ 0).
8. `[Vừa]` `[Đợt 2]` Chuyển 4 component `framer-motion` sang `LazyMotion` (`domAnimation`) + `m` (giảm ~25–30KB JS).
9. `[Vừa]` `[Đợt 2]` Chế độ "Tiết kiệm GPU / Máy cấu hình thấp" tự động tắt kính mờ & pháo giấy giữ 60fps trên Android rẻ.
10. `[Vừa]` `[Đợt 2]` Tinh chỉnh vuốt Flashcard 1 tay trên mobile (nới nút 4 mức FSRS gần ngón cái + rung nhẹ haptic).
11. `[Vừa]` `[Đợt 2]` Nâng cấp thanh công cụ chọn chữ nổi (Floating Selection Toolbar) né bàn phím ảo iOS/Android mượt hơn.
12. `[Vừa]` `[Đợt 2]` Hoàn thiện bộ trạng thái trống (`EmptyState`) & lỗi có minh họa nét mực ấm đồng bộ thương hiệu.
13. `[Vừa]` `[Đợt 2]` Chuẩn hóa bảng nhảy câu hỏi (Question Navigator) trên Mobile dạng Bottom Sheet kéo thả 1 ngón tay.
14. `[Vừa]` `[Đợt 2]` Nâng cấp phóng to/thu nhỏ cỡ chữ đề thi 4 nấc & lưu theo tài khoản chống mỏi mắt.
15. `[Vừa]` `[Đợt 3]` Thiết kế lại Streak & Huy hiệu cột mốc có cảm xúc (thẻ ăn mừng ngày, cứu chuỗi dịu mắt, mở khóa Chặng).
16. `[Vừa]` `[Đợt 3]` Thẻ chia sẻ thành tích chuẩn Story (9:16) & vuông (1:1) 1 chạm tải ảnh sạch thương hiệu WordNest.
17. `[Vừa]` `[Đợt 3]` Nâng cấp khung trò chuyện Cô My gọn mắt trên màn nhỏ + sóng âm bằng CSS thuần.
18. `[Vừa]` `[Đợt 3]` Kiểm toán tương phản & bàn phím WCAG 2.2 AA định kỳ trên đủ 7 cỡ màn hình.
19. `[Lớn]` `[Đợt 4]` Xây dựng Storybook / Phòng trưng bày Design System nội bộ cho 11 component UI.
20. `[Lớn]` `[Đợt 4]` Chế độ "Phòng thi tập trung tối đa" (Zen Exam Mode) ẩn thanh phụ, mô phỏng 100% phòng thi thật.
21. `[Lớn]` `[Đợt 4]` Giao diện học Offline & PWA Install như App gốc (nhắc cài màn hình chính, chỉ báo đồng bộ rõ).
22. `[Lớn]` `[Đợt 4]` Mở rộng bộ giao diện lộ trình IELTS & Nói/Viết (Split View Reading/Writing) trên cùng Design System.

### 6. Phòng 06 — QA, Bảo Mật & Phát Hành (`dept-qa-security` — Độc lập · Veto) · 22 Đề Xuất
- **Tiến trình hiện tại:** 162 file test (**869/869 PASS**), vá dứt điểm SEC-001..SEC-007, lá chắn bản quyền 4 lớp (quét 227 file JS client 0 rò rỉ), GitHub Actions CI + `d1-safe-migrate` + `d1-backup-verify`, Playwright 7-viewport.
1. `[Nhỏ]` `[Đợt 1]` Sửa dứt điểm 2 lỗi chặn đóng gói bản thương mại (`QA-01` export-csv, `QA-02` health).
2. `[Nhỏ]` `[Đợt 1]` Vá ngay 2 lỗ hổng mức Cao của thư viện `ws` (`QA-03`, `npm audit fix`).
3. `[Nhỏ]` `[Đợt 1]` Thêm cổng tự động chặn lỗ hổng thư viện (`npm audit`) vào GitHub Actions CI.
4. `[Nhỏ]` `[Đợt 1]` Bật Dependabot trên GitHub tự nhắc bản vá bảo mật/thư viện mới.
5. `[Nhỏ]` `[Đợt 1]` Nâng cấp `playwright-core` `1.65.1 → 1.66.1` đồng bộ Chromium mới.
6. `[Nhỏ]` `[Đợt 1]` Cài bộ lọc chống lộ mật khẩu / API Key tự động (Gitleaks / Secret Scanning).
7. `[Vừa]` `[Đợt 2]` Gắn "ngân sách tốc độ" (Lighthouse CI & Core Web Vitals Gate) chặn code làm nặng app.
8. `[Vừa]` `[Đợt 2]` Tự động kiểm thử mượt mà chuyển tab 50 lần & chống rò rỉ bộ nhớ (Memory Leak Check).
9. `[Vừa]` `[Đợt 2]` Chụp ảnh so sánh giao diện tự động (Visual Regression Testing) bắt lỗi lệch nút/đè chữ.
10. `[Vừa]` `[Đợt 2]` Mở rộng kiểm thử sang 3 trình duyệt thật (Chrome, Safari WebKit, Firefox) bắt lỗi iOS.
11. `[Vừa]` `[Đợt 2]` Bật đo độ phủ kiểm thử (Code Coverage ≥ 85% ở phần thanh toán/phân quyền/tính điểm).
12. `[Vừa]` `[Đợt 2]` Tách luồng CI chạy song song rút thời gian chờ xuống dưới 5 phút.
13. `[Vừa]` `[Đợt 2]` Kiểm tra tự động trợ năng WCAG 2.2 AA (`axe-core`) tích hợp vào Playwright.
14. `[Vừa]` `[Đợt 3]` Quét lỗ hổng mã nguồn tĩnh tự động hằng tuần (SAST — GitHub CodeQL / Semgrep).
15. `[Vừa]` `[Đợt 3]` Siết chặt tường lửa trình duyệt (Strict CSP với Nonce) khóa theo `wordnest.io.vn`.
16. `[Vừa]` `[Đợt 3]` Chuyển Rate Limit phân tán sang Cloudflare WAF / KV chống spam & đốt tiền Gemini.
17. `[Vừa]` `[Đợt 3]` Bộ kiểm thử giả lập "kẻ tấn công" tự động (Adversarial Security Suite: PayOS, RBAC, upload).
18. `[Vừa]` `[Đợt 3]` Kiểm thử tự động bản cài đặt máy tính (Electron E2E & Code Signing Verification).
19. `[Lớn]` `[Đợt 4]` Giám sát lỗi & tốc độ thực tế 24/7 (Sentry + Uptime + cảnh báo Telegram/Zalo < 60 giây).
20. `[Lớn]` `[Đợt 4]` Kiểm thử chịu tải mùa thi (Load & Stress Testing k6: 500–2.000 học viên nộp bài cùng lúc).
21. `[Lớn]` `[Đợt 4]` Diễn tập sự cố định kỳ hằng quý (Chaos & Disaster Recovery Drill khôi phục < 15 phút).
22. `[Lớn]` `[Đợt 4]` Phát hành cuốn chiếu & công tắc tắt nóng tính năng (Canary Release + Feature Flags).

### 7. Phòng 07 — Dữ Liệu & Phân Tích Học Tập (`dept-data`) · 24 Đề Xuất
- **Tiến trình hiện tại:** Nền móng tốt (`ai_usage_logs` GMT+7, `observability.client.ts` 0KB SDK tôn trọng DNT/GPC, `ProgressView` dự báo điểm/7 Part/heatmap, `AdminCommercialCockpit` 14 nhóm bảng D1). Còn thiếu đo Phễu kiếm tiền/Churn, lãi ròng thật nối token, SQL Rollup thay cho kéo 2.000 dòng.
1. `[Nhỏ]` `[Đợt 1]` Chống bão lỗi & lọc trùng 60s trên `ObservabilityProvider` (giới hạn 10 lỗi/phiên, bảo vệ Sentry Free).
2. `[Nhỏ]` `[Đợt 1]` Đo chuyển Tab nội bộ (`screen_view`) thay vì chỉ đo URL.
3. `[Nhỏ]` `[Đợt 1]` Mở rộng bộ lọc PII Scrubber che thêm số điện thoại VN (`03/05/07/08/09...`).
4. `[Nhỏ]` `[Đợt 1]` Gom lô sự kiện PostHog (Batching) & gửi bằng `sendBeacon` (giảm request mạng, tiết kiệm pin).
5. `[Nhỏ]` `[Đợt 1]` Tách tải dữ liệu theo đúng Sub-tab trên `AdminCommercialCockpit` (giảm 60–70% lượt đọc D1 thừa).
6. `[Nhỏ]` `[Đợt 1]` Đưa công tắc "Chia sẻ dữ liệu cải thiện app" (`setAnalyticsOptOut`) ra màn hình Cài đặt.
7. `[Nhỏ]` `[Đợt 2]` Đo Core Web Vitals (LCP, INP, CLS) & tốc độ tải Audio MP3 thực tế trên mạng 4G (0KB thư viện).
8. `[Nhỏ]` `[Đợt 2]` Tính "Lãi ròng 30 ngày" bằng chi phí AI thực tế từ `ai_usage_logs` (thay số cứng 8.500đ).
9. `[Vừa]` `[Đợt 1]` Chuẩn hóa 15 sự kiện vàng cho Phễu Kiếm tiền (`Đăng ký → Bộ 1 → Câu 16 → VietQR → Trả tiền`).
10. `[Vừa]` `[Đợt 2]` Chuyển tổng hợp Telemetry AI sang SQL `GROUP BY` & bảng Daily Rollup trên D1 (< 100ms).
11. `[Vừa]` `[Đợt 2]` Bổ sung Biểu đồ Doanh thu 30 ngày, Phễu Chuyển đổi & Hiệu quả Mã giảm giá trên Admin Cockpit.
12. `[Vừa]` `[Đợt 2]` Thiết lập First-Party Proxy cho sự kiện phân tích (chống AdBlock mất 30–40% dữ liệu phễu).
13. `[Vừa]` `[Đợt 2]` Đo hiệu quả thực chất của Gia sư Cô My AI (tỷ lệ nghe hết Aoede, đánh giá hữu ích, cải thiện câu sau).
14. `[Vừa]` `[Đợt 2]` Phân tích Tốc độ làm bài (Pacing Analytics) từng Part trên `ProgressView`.
15. `[Vừa]` `[Đợt 2]` Bản đồ điểm yếu theo Chủ đề Từ vựng & Nhóm Ngữ pháp + 1 chạm tạo đề Đi chợ vá lỗ hổng.
16. `[Vừa]` `[Đợt 3]` Bảng Sức khỏe Trí nhớ FSRS v5 & Dự báo tải ôn 7 ngày tới trên `ProgressView`.
17. `[Vừa]` `[Đợt 3]` Phân tích Độ khó Câu hỏi tự động (Item Analytics) phát hiện câu lỗi/bẫy bẩn báo Phòng 02.
18. `[Vừa]` `[Đợt 3]` Báo cáo Giữ chân (Cohort Retention D1/D7/D30) & Tỷ lệ Gia hạn (Renewal/Churn) trên Admin Cockpit.
19. `[Lớn]` `[Đợt 3]` Hệ thống Chấm điểm Nguy cơ Bỏ học (Churn Risk Scoring) nối sang Phòng 10 nhắc học đúng lúc.
20. `[Lớn]` `[Đợt 3]` Động cơ Đo lường "Bằng chứng Tăng điểm Thật" toàn sàn (`exam_attempts_summary` trên D1).
21. `[Lớn]` `[Đợt 3]` Bảng Phân tích Lớp học & CLB chuyên sâu cho `/giao-vien` (biểu đồ tiến bộ lớp, cảnh báo At-risk).
22. `[Lớn]` `[Đợt 4]` Nền tảng Thử nghiệm A/B & Feature Flags (PostHog / Cloudflare Flagship) ra quyết định bằng số liệu.
23. `[Lớn]` `[Đợt 4]` Dự báo Ngày Chạm Mục Tiêu & Ước lượng Năng lực Động (Score ETA / IRT nhẹ).
24. `[Lớn]` `[Đợt 4]` Tách Kho Dữ liệu Phân tích (Cloudflare Analytics Engine / R2) & Bản tin Sáng Thứ Hai 5 chỉ số cho Founder.

### 8. Phòng 08 — Marketing & Tăng Trưởng (`dept-growth`) · 22 Đề Xuất
- **Tiến trình hiện tại:** ~78% sẵn sàng Soft Launch (Landing 8 phần, Bảng giá Phương án 1, SEO `sitemap/robots/OG/4 JSON-LD`). Phát hiện 5 lỗi cần vá sớm: 5 chỗ ghi `wordnest.vn` trên Thẻ Chia Sẻ, nhãn QR "+7 ngày Pro" chưa có backend, Waitlist chưa tự gửi mail Resend, trùng Canonical `/` và `/gioi-thieu`, `framer-motion` làm chậm Landing 4G.
1. `[Nhỏ]` `[Đợt 1]` Vá 5 chỗ `wordnest.vn` → `wordnest.io.vn` & đổi nhãn QR trung thực trên `ShareableResultCardModal`.
2. `[Nhỏ]` `[Đợt 1]` Hợp nhất Canonical SEO giữa `/` và `/gioi-thieu`, đồng bộ `robots.ts` – `sitemap.ts`.
3. `[Nhỏ]` `[Đợt 1]` Tự động gửi Email chào mừng + Lộ trình TOEIC 30 ngày qua Resend khi đăng ký Waitlist.
4. `[Nhỏ]` `[Đợt 1]` Tạo ảnh xem trước (OG Image) riêng cho `/bang-gia` và `/huong-dan` tăng tỷ lệ bấm trên Zalo/FB.
5. `[Vừa]` `[Đợt 1]` Gỡ `framer-motion` khỏi Landing & Bảng giá, thay bằng CSS nhẹ tăng tốc mở trang trên 4G.
6. `[Vừa]` `[Đợt 1]` Gắn UTM Tracking & phễu sự kiện trên PostHog Free (0đ) đo đúng kênh ra đơn.
7. `[Nhỏ]` `[Đợt 2]` Thanh đếm suất Founders thật (từ dữ liệu waitlist/coupons, không số ảo; mức giảm chờ Founder chốt).
8. `[Nhỏ]` `[Đợt 2]` Thanh nút kêu gọi hành động cố định dưới đáy điện thoại (Mobile Sticky CTA) trên Landing/Bảng giá.
9. `[Nhỏ]` `[Đợt 2]` Khung "So sánh chi phí tự học WordNest vs Trung tâm 5–10 triệu" trên `/bang-gia`.
10. `[Vừa]` `[Đợt 2]` Cho nghe thử trực tiếp 4 giọng đọc đề thật & Lời giải 4 lớp ngay trên Landing.
11. `[Vừa]` `[Đợt 2]` Công cụ 10 giây "Gói nào hợp với bạn?" trên `/bang-gia` giúp sinh viên chọn đúng gói.
12. `[Vừa]` `[Đợt 2]` Tối ưu tốc độ trang chủ `/` bằng tách đường dẫn / Cache biên cho khách chưa đăng nhập.
13. `[Vừa]` `[Đợt 3]` Trang đích riêng cho CLB & Lớp học (`/clb`) có thanh tính thử chi phí theo sĩ số.
14. `[Vừa]` `[Đợt 3]` Chuỗi 3 Email tự động nuôi dưỡng học viên miễn phí qua Resend (Ngày 1, 3, 7).
15. `[Vừa]` `[Đợt 3]` Chia sẻ 1 chạm bằng Web Share API gốc trên iOS/Android cho Thẻ Thành Tích.
16. `[Lớn]` `[Đợt 3]` Trung tâm Kiến thức & Blog SEO (`/kien-thuc`) 15–20 bài từ khóa dài TOEIC có nhúng 3 câu làm thử.
17. `[Lớn]` `[Đợt 3]` Công cụ Miễn phí hút Google: "Tính điểm TOEIC & Bảng quy đổi chuẩn" dẫn về Bộ 1 miễn phí.
18. `[Lớn]` `[Đợt 3]` Hệ thống Giới thiệu Bạn bè (Referral `?ref=`) có chống gian lận *(mức thưởng chờ Founder & Phòng 11 duyệt)*.
19. `[Vừa]` `[Đợt 4]` Khu vực Bằng chứng Xã hội Thật (điểm số & nhận xét xác thực sau Closed Beta).
20. `[Vừa]` `[Đợt 4]` Bộ kịch bản & lịch nội dung ngắn đa kênh (TikTok/Reels/Shorts) gắn UTM từng video.
21. `[Vừa]` `[Đợt 4]` Trang So sánh Minh bạch "Tự học WordNest vs Sách giấy / Trung tâm".
22. `[Lớn]` `[Đợt 4]` Thử nghiệm A/B (A/B Testing) tiêu đề Hero & gói nổi bật trên PostHog Free.

### 9. Phòng 09 — Kinh Doanh, Lớp Học/CLB & Đối Tác B2B (`dept-sales`) · 22 Đề Xuất
- **Tiến trình hiện tại:** Cổng `/giao-vien` & Chat nhóm lớp đã chạy thật trên D1 (tạo lớp 500 ghế, mã 6 ký tự, nhập CSV không tốn OTP, giao bài chống rời tab, chuyển ghế, lọc rớt streak). Chưa có VietQR tự động cho Nhóm/CLB, xuất Thẻ Chứng Nhận, Bảng Xếp Hạng, xuất báo cáo lớp & nhắc gia hạn.
1. `[Nhỏ]` `[Đợt 1]` Form "Đăng ký Tư vấn & Dùng thử Lớp/CLB" (4 ô) trên `/bang-gia` và `/giao-vien`.
2. `[Nhỏ]` `[Đợt 1]` Máy tính báo giá B2B trực quan (kéo thanh sĩ số 3–200 người) tự nhảy đơn giá Phương án 1.
3. `[Nhỏ]` `[Đợt 1]` Tạo sẵn "Lớp Demo Mẫu" có 25 sinh viên & dữ liệu thật để bán hàng/demo trong 5 phút.
4. `[Nhỏ]` `[Đợt 1]` Chuẩn hóa Bộ Sales Kit 1 trang cho 3 tệp (Nhóm bạn / Giáo viên dạy kèm / CLB Đại học).
5. `[Nhỏ]` `[Đợt 1]` Nút "Nhắc cả nhóm rớt streak" 1 chạm gửi thẳng vào Chat lớp trên `/giao-vien`.
6. `[Nhỏ]` `[Đợt 1]` Nút "Tải file mẫu CSV chuẩn" & kéo-thả file `.csv` trên tab Nhập lớp.
7. `[Nhỏ]` `[Đợt 2]` Cho phép sửa hạn nộp & xóa bài tập đã giao trên `/giao-vien`.
8. `[Nhỏ]` `[Đợt 2]` Hiển thị ngày hết hạn gói lớp & bộ đếm số ghế còn trống nổi bật đầu trang lớp.
9. `[Vừa]` `[Đợt 2]` Mở thanh toán VietQR tự động (PayOS) cho "Gói Nhóm Bạn (3–5 người)" giá 49k/người/tháng.
10. `[Vừa]` `[Đợt 2]` Nút "Xuất Báo Cáo Tiến Độ Lớp" (Excel/CSV & bản in PDF) gửi BCN CLB/khoa/phụ huynh.
11. `[Vừa]` `[Đợt 2]` Màn hình "Chi tiết Bài Tập Đã Giao" (ai đã nộp, điểm từng em, nhật ký số lần rời tab).
12. `[Vừa]` `[Đợt 2]` Kích hoạt thật "Bảng Xếp Hạng Lớp / CLB" theo tuần kèm chia sẻ vào Chat/FB CLB.
13. `[Vừa]` `[Đợt 2]` Kích hoạt thật "Xuất Thẻ Chứng Nhận Hoàn Thành CLB" (PNG/PDF) in tên trường/CLB.
14. `[Vừa]` `[Đợt 2]` Gói "Dùng thử Lớp Mẫu 14 ngày" cho Giảng viên & BCN CLB *(Chờ Founder & Phòng 11 duyệt)*.
15. `[Vừa]` `[Đợt 3]` Chương trình "Đại sứ Sinh viên & CTV CLB" không lương cứng *(Chờ Founder & Phòng 11 duyệt)*.
16. `[Vừa]` `[Đợt 3]` Nhắc Gia Hạn Lớp Tự Động (T-14/T-7/T-3 ngày) + Nút "Gia hạn 1 chạm" giữ nguyên danh sách.
17. `[Vừa]` `[Đợt 3]` Hỗ trợ "Mua thêm ghế lẻ giữa kỳ" (Top-up Seat) theo số ngày còn lại.
18. `[Lớn]` `[Đợt 3]` Cổng Thanh Toán Tự Phục Vụ Trọn Gói cho Lớp Kèm & CLB/Học Kỳ + Xuất biên nhận điện tử.
19. `[Lớn]` `[Đợt 3]` Hệ thống CRM B2B & Quản lý Đối tác/CTV tích hợp trong Admin Cockpit.
20. `[Lớn]` `[Đợt 3]` Tài khoản "Trung Tâm / Khoa" quản lý Nhiều Giáo Viên & Nhiều Lớp (Multi-Teacher Workspace).
21. `[Lớn]` `[Đợt 4]` Lộ trình Giao Bài Tự Động 8–12 Tuần & Kiểm Tra Đầu Vào/Đầu Ra (Pre/Post-test) cả lớp.
22. `[Lớn]` `[Đợt 4]` Gói "Đồng Hành Thương Hiệu (Co-Branding)" cho Trường ĐH/Trung tâm 100+ suất *(Chờ Founder & Phòng 11 duyệt)*.

### 10. Phòng 10 — Chăm Sóc Học Viên & Vận Hành (`dept-cs-ops`) · 22 Đề Xuất
- **Tiến trình hiện tại:** `/huong-dan` & `QuickHelpModal` đạt ~70%; Admin Super Control Center đạt ~90% (10 phân khu, 6 quyền RBAC, Live Sync 15s, 14 quyền mới); SOP 4 tuyến công cụ 80% nhưng tự động hóa 30%; 3 bộ Runbook đạt 95%, cảnh báo chủ động 40%.
1. `[Nhỏ]` `[Đợt 1]` Bổ sung mục "Tự xử lý 4 lỗi hay gặp trong 30 giây" trên `/huong-dan` (giảm 60%+ hỏi lặp).
2. `[Nhỏ]` `[Đợt 1]` Bộ mẫu câu trả lời nhanh (15–20 CSKH Macros) 1 chạm trong Chat hỗ trợ Admin.
3. `[Nhỏ]` `[Đợt 1]` Thêm hướng dẫn từng bước cho Giáo viên / Chủ nhiệm CLB trên `/huong-dan`.
4. `[Nhỏ]` `[Đợt 1]` Nút "Kiểm tra thanh toán ngay" cho học viên ở màn hình chờ PayOS.
5. `[Nhỏ]` `[Đợt 1]` Thêm ô tìm kiếm nhanh & nút "Báo lỗi / Cần hỗ trợ" kèm ngữ cảnh trang trong `QuickHelpModal`.
6. `[Nhỏ]` `[Đợt 1]` Tích hợp nút "Cảnh cáo / Tắt chat 24h / Khóa tài khoản" ngay trong `AdminChatReportsPanel`.
7. `[Nhỏ]` `[Đợt 1]` Tự động gửi lời cảm ơn khi Admin đóng báo lỗi câu hỏi (`CommercialFeedbackTab`).
8. `[Nhỏ]` `[Đợt 1]` Cảnh báo trực quan khi chuẩn bị chuyển đổi gói (tránh mất ngày gói cũ).
9. `[Vừa]` `[Đợt 2]` Bot cảnh báo sự cố, đơn treo >15p & chạm 80% quota AI tức thì về Telegram/Email Founder.
10. `[Vừa]` `[Đợt 2]` Học viên tự quản lý & đăng xuất thiết bị cũ ngay trong Hồ sơ cá nhân (giảm ~90% ticket thiết bị).
11. `[Vừa]` `[Đợt 2]` Bảng theo dõi sức khỏe dịch vụ thứ 3 (PayOS · Resend · Gemini) + bộ đếm mail Resend trong `AdminSystemTab`.
12. `[Vừa]` `[Đợt 2]` Chuỗi Email chăm sóc tự động 3 mốc đầu (Welcome · Nhắc ngày 3 · Chúc mừng đề đầu) qua Resend.
13. `[Vừa]` `[Đợt 2]` Tự động gửi Email biên lai thanh toán + Hướng dẫn khai thác tối đa gói vừa mua.
14. `[Vừa]` `[Đợt 2]` Chiến dịch tự động "Cứu học viên sắp bỏ học" (đứt streak / nghỉ 5–7 ngày).
15. `[Vừa]` `[Đợt 2]` Trang Trạng thái Hệ thống công khai (`/trang-thai` — Status Page) giảm bão tin nhắn khi sự cố.
16. `[Vừa]` `[Đợt 2]` Tự động nhắc gia hạn trước 3 ngày & 1 ngày khi gói sắp hết hạn.
17. `[Lớn]` `[Đợt 3]` Trợ lý Hỗ trợ Kỹ thuật & Tài khoản tự động 24/7 (Helpdesk Bot) gánh 70–80% tin nhắn CSKH.
18. `[Lớn]` `[Đợt 3]` Hệ thống Phiếu hỗ trợ (Mini-Ticket) gọn nhẹ gắn mã theo dõi + SLA cho 4 tuyến.
19. `[Lớn]` `[Đợt 3]` Tự động hóa sao lưu D1 hàng ngày + Diễn tập khôi phục tự động hàng tuần (Zero-Touch DR).
20. `[Lớn]` `[Đợt 3]` Quy trình khép kín Báo lỗi câu hỏi → Sửa đề → Phát hành OTA → Tự báo học viên (< 48h).
21. `[Lớn]` `[Đợt 4]` Khảo sát hài lòng 1 chạm (CSAT) & Bảng điểm Sức khỏe Học viên (Customer Health Score).
22. `[Lớn]` `[Đợt 4]` Bộ Cổng Tự Phục Vụ cho Đối tác CLB & Lớp học (B2B Self-Service Ops).

### 11. Phòng 11 — Tài Chính, Pháp Lý & Bản Quyền (`dept-finance-legal`) · 22 Đề Xuất
- **Tiến trình hiện tại:** Khóa giá & hạn mức SSOT 100% (biên lãi mục tiêu `>= 70%`, giữ trọn vốn 5 triệu), PayOS an toàn (`HMAC-SHA256`, `MEDIUM-5`), 4 trang pháp lý đồng bộ `2026-12-31-v2` chuẩn Luật 91/2025/QH15 & NĐ 13/2023, tự xuất/xóa dữ liệu cá nhân, bản quyền thương mại sạch 100%. Cần kích hoạt Mốc A (pháp nhân, `online.gov.vn`, Hóa đơn điện tử, DPIA/TIA Cục A05) và Mốc B (bỏ thư viện TTS/dịch không chính chủ).
1. `[Nhỏ]` `[Đợt 1]` Đồng bộ tự động số bộ đề (12 → 14 bộ / 2.800 câu) vào `/dieu-khoan` và `billing-catalog.ts`.
2. `[Nhỏ]` `[Đợt 1]` Bổ sung đủ 5 thư viện còn thiếu (`canvas-confetti`, `qrcode`, `ws`, `electron`, `electron-updater`) vào `/giay-phep`.
3. `[Nhỏ]` `[Đợt 1]` Lập "Sàn giảm giá an toàn" cho 300 suất Early-Bird Founders (30/01/2027) trình Founder chốt.
4. `[Nhỏ]` `[Đợt 1]` Vá 3 điểm pháp lý–nội dung Mốc A (`ai-generated-exams-meta.ts`, checkbox `TeacherClubPortal.tsx`, `DictationView.tsx`).
5. `[Nhỏ]` `[Đợt 1]` Chốt quy tắc "Khóa Private tuyệt đối" cho repo nguồn `WORDNEST`.
6. `[Nhỏ]` `[Đợt 1]` Tạo "Bảng theo dõi Ngân sách 5 triệu" thời gian thực với ngưỡng cảnh báo đỏ 70% (3,5 triệu).
7. `[Nhỏ]` `[Đợt 1]` Gắn cảnh báo theo dõi nhóm `Heavy User` (`util` 150/ngày, `youtube` 5/ngày) trong Closed Beta.
8. `[Vừa]` `[Đợt 2]` Đăng ký pháp nhân (HKD/TNHH) & điền đủ biến `NEXT_PUBLIC_OPERATOR_*` *(khuyến nghị tham vấn luật sư/kế toán)*.
9. `[Vừa]` `[Đợt 2]` Nộp thông báo Website TMĐT bán hàng miễn phí tại `online.gov.vn` (Bộ Công Thương).
10. `[Vừa]` `[Đợt 2]` Lập & nộp hồ sơ DPIA & TIA (Luật 91/2025 & NĐ 13/2023) tới Cục A05 trong 60 ngày *(tham vấn luật sư)*.
11. `[Vừa]` `[Đợt 2]` Tách tài khoản ngân hàng kinh doanh riêng & xây SOP đối soát PayOS + hoàn tiền hàng tuần (sai lệch 0%).
12. `[Vừa]` `[Đợt 2]` Quy trình xuất Hóa đơn điện tử (NĐ 123/2020 & NĐ 70/2025) & mẫu Biên nhận quyết toán CLB *(tham vấn kế toán thuế)*.
13. `[Vừa]` `[Đợt 2]` Dashboard đo "Lãi/Lỗ thực tế theo từng gói" (Unit Economics Cockpit) quy đổi token sang VNĐ.
14. `[Vừa]` `[Đợt 2]` Soạn bộ Hợp đồng mẫu B2B & Chính sách Hoa hồng CTV/Đại lý chuẩn pháp lý VN *(luật sư rà soát)*.
15. `[Vừa]` `[Đợt 2]` Tự động hóa cổng kiểm tra giấy phép mã nguồn mở (OSS License Gate) trong CI chặn GPL/AGPL.
16. `[Vừa]` `[Đợt 3]` Tạo bảng `consent_records` (append-only) trên D1 lưu bằng chứng đồng ý 10 năm theo Luật 91/2025.
17. `[Vừa]` `[Đợt 3]` Tách sạch 100% file tham chiếu sách ngoài (`drive-exam-catalog.ts`, `drive-media`) khỏi repo thương mại chính.
18. `[Vừa]` `[Đợt 3]` Nâng cấp cơ chế xoay vòng khóa bí mật (`enc:v2:<kid>`, `SESSION_SECRET_PREVIOUS`) không gián đoạn.
19. `[Lớn]` `[Đợt 3]` Chuyển 100% sang TTS & Dịch chính chủ trả phí (Azure/Google Cloud TTS + cache R2), bỏ `node-edge-tts`/`translate_tts`.
20. `[Lớn]` `[Đợt 3]` Chuyển YouTube Dictation sang IFrame Player chính thức + Kho Nghe chép độc quyền, bỏ Innertube scraping.
21. `[Lớn]` `[Đợt 4]` Đăng ký bảo hộ Nhãn hiệu "WordNest" (Nhóm 9 & 41) tại Cục SHTT & lập Sổ Chứng Minh Tác Giả (`ip-provenance/`).
22. `[Lớn]` `[Đợt 4]` Chống rò rỉ kho đề trả phí (mã hóa cache Desktop + watermark `userId`) & Quỹ Ký số Desktop trích từ tiền lãi.
