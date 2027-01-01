# Changelog

Lịch sử thay đổi giữa các bản release của WordNest. Định dạng dựa theo
[Keep a Changelog](https://keepachangelog.com/vi/1.0.0/) (rút gọn cho phù hợp
dự án cá nhân — không tách nhóm Added/Changed/Fixed, chỉ liệt kê theo thứ tự
thời gian). Số phiên bản khớp tag Git (`vX.Y.Z`) và `package.json`.

## [Unreleased]

_(Chưa có gì — các thay đổi mới sẽ liệt kê ở đây trước khi bump version cho bản release tiếp theo.)_

## [3.6.6] - 2027-01-01

Phiên bản **WordNest v3.6.6 (Gia Sư AI Cô My v2 + Kho 2.800 Câu Chuẩn Vàng + Hào Thành Dữ Liệu WKG v2.0)**:

- **Gia Sư AI Cô My v2 siêu nhanh & chống ảo giác 0%:** Nạp đáp án chuẩn + lời giải 4 lớp gốc phía máy chủ (`TrustedGroundingPacket`), hàng rào `AnswerGuard` 2 lớp, bộ định tuyến 3 tầng 0ms (`Tầng 0 tức thì 0đ`, `Tầng 1 Flash Lite 0 thinking`, `Tầng 2 Chuyên sâu`), kiến trúc `<hook> → <reply> → <voice_tail>` (và cắt sạch `<voice>` khi tắt loa), `Passage-Aware AST Slicer` đọc đủ 100% Part 7 Triple Passage, trí nhớ lỗi sai 14 ngày (`LearnerMistakeFingerprint`), và giao diện Flagship (`TutorThinkingIndicator`, `TutorDiagnosticStrip`, `TutorMiniQuizCard` Active Recall 10s, `FsrsQuickSaveChip`, Auto-Collapse Tầng 1, Mobile ≥ 44×44px).
- **100% Kho Đề 2.800/2.800 Câu Đạt 10 Điều Tiêu Chuẩn Vàng:** Biên soạn lại toàn bộ 1.000 câu Thế hệ 1 (gồm 2 đề Miễn phí `450-t1-lc/rc` + 8 đề trả phí `600-t1/t2`, `750-t1`, `850-t1`) sạch 100% mẫu công nghiệp & dịch Việt hoàn chỉnh, khóa cứng 28/28 đề trong `verify:toeic --strict --gold`.
- **Hào Thành Dữ Liệu WordNest (WKG v2.0 + 5 Lớp Khiên Chống Cào + Toán Học 0đ GPU):** Đồ thị Tri thức `wkg-core.json` (3.173 câu × 45 mã bẫy L1 × 3.420 lexemes × 330 Paraphrase × 322 Collocations VN × 2.800 Mini-Quiz 10s, truy vết P99 `< 0.3ms`, 0đ AI) nối thẳng vào Cô My AI; Dấu nước vô hình Zero-Width 32-bit truy ngược tài khoản trong 5 giây + `POST /api/exam-explanations/slice` (10 câu/lần, Velocity Limit 20/phút & 250/ngày); Migration D1 `0018_data_moat_psychometrics.sql` (0 PII, tuân thủ NĐ 13/2023); và 3 động cơ toán 0đ GPU (`IRT-Lite`, `TOEIC Score Predictor ±15`, `FSRS-VN`).

## [3.6.5] - 2027-01-01

Phiên bản **WordNest v3.6.5 (Bản Phát Hành Chính Thức Đồng Bộ Web & Desktop Windows / macOS / Linux)**:

- **Vượt trọn vẹn 11/11 bộ kiểm thử E2E & 949/949 test tự động:** Đồng bộ kiểm tra canonical `/gioi-thieu` theo chuẩn SEO mới, chính thức phát hành trọn bộ cài đặt máy tính `v3.6.5` (`.exe`, `.dmg`, `.AppImage`, `.deb`) kèm trang `/tai-ung-dung`, nút Kiểm tra cập nhật trong ứng dụng và thông báo cập nhật thân thiện.

## [3.6.4] - 2027-01-01

Phiên bản **WordNest v3.6.4 (Phát Hành Trọn Bộ Cài Đặt Máy Tính Windows / macOS / Linux)**:

- **Đồng bộ chuẩn SEO & kiểm thử E2E:** Giữ chuẩn `sitemap.ts` không trùng lặp `/gioi-thieu` theo Phase 28 và đồng bộ `scripts/e2e-verify.mjs` sang `/huong-dan` + `/tai-ung-dung` để vượt toàn bộ cổng kiểm định CI và phát hành trọn bộ cài đặt Desktop `v3.6.4`.

## [3.6.3] - 2027-01-01

Phiên bản **WordNest v3.6.3 (Đồng Bộ Bộ Cài Máy Tính Windows / macOS / Linux & Sitemap Đầy Đủ)**:

- **Đóng gói bộ cài Desktop đồng bộ:** Khôi phục đường dẫn `/gioi-thieu` trong bản đồ trang để vượt cổng kiểm thử E2E Linux/macOS/Windows và phát hành trọn bộ cài đặt máy tính mới nhất lên `/tai-ung-dung`.
- **Tích hợp đầy đủ nâng cấp v3.6.2:** Trang Tải ứng dụng (`/tai-ung-dung`), nút Kiểm tra cập nhật trong tài khoản & thanh điều hướng, và thông báo bản cập nhật ngắn gọn thân thiện cho học viên.

## [3.6.2] - 2027-01-01

Phiên bản **WordNest v3.6.2 (Trang Tải Ứng Dụng, Nút Kiểm Tra Cập Nhật Trong App & Thông Báo Bản Mới Thân Thiện)**:

- **Trang Tải Ứng Dụng (`/tai-ung-dung`):** Tự động nhận diện thiết bị (Windows, macOS, Linux, iPhone, Android), tải bản cài đặt máy tính 1 chạm và hướng dẫn cài nhanh lên màn hình chính điện thoại (PWA); đã gắn vào thanh điều hướng công khai, chân trang và sitemap.
- **Kiểm tra cập nhật ngay trong ứng dụng:** Thêm khối "Phiên bản ứng dụng & Cập nhật" trong Tài khoản và nút nhỏ gọn `v3.6.2 · Kiểm tra cập nhật` ở chân thanh điều hướng (Desktop & Mobile) giúp người dùng chủ động kiểm tra bản mới bất cứ lúc nào.
- **Thông báo cập nhật dễ hiểu cho người dùng:** Bổ sung bộ lọc `toUserFriendlyReleaseNotes` và bảng tóm tắt đời thường trong `src/lib/release-notes.ts`, lọc sạch thuật ngữ kỹ thuật trên `/api/updates` và `UpdateNoticeModal` để học viên đọc hiểu ngay trong 5 giây.

## [3.6.1] - 2027-01-01

Phiên bản **WordNest v3.6.1 (Hoàn Thiện Đợt D — Kho Nhớ AI 2 Tầng, Streaming Chấm Nói/Viết, SQL `GROUP BY` Telemetry, Preset Early-Bird An Toàn & Bộ Playbook Nội Dung 0đ)** — hoàn thiện trọn gói các hạng mục chuyên sâu từ Báo cáo Đào sâu 13 Phòng Ban Tinh Anh v2.0 (`943/943 tests PASS`):

- **AI & FinOps Chuyên Sâu (`Đợt D1`):**
  - Nâng cấp **Kho nhớ Cô My Lượt 1 hai tầng** (`tutor-qa-cache.server.ts`: RAM L1 `< 1ms` + Cloudflare D1 `exam_ai_cache` L2 timeout 1,2s non-blocking) giúp chia sẻ cache giữa các container Serverless.
  - Bổ sung **Streaming NDJSON cho Chấm Nói & Chấm Viết 1-1** (`tutor-companion/route.ts` hỗ trợ `stream: true`, giữ nguyên 100% tương thích JSON cũ).
  - Bổ sung **Cảnh báo FinOps Heavy User Pro (`≥ 35.000đ/tháng`)** trong `telemetry.server.ts` và hiển thị nhãn cảnh báo trên `AdminTelemetryTab.tsx`.
- **Hạ Tầng D1, Dữ Liệu SQL Rollup & Quản Trị Khuyến Mãi (`Đợt D2`):**
  - Mở rộng `scripts/preflight-prod-check.mjs` kiểm chứng SQLite thật trọn chuỗi migration **`0002 → 0017`**.
  - Bổ sung endpoint **`GET /api/ai-usage/summary`** dùng SQL `GROUP BY` trực tiếp trên Cloudflare D1 (không giới hạn 2.000 dòng, tính đủ `today / last7Days / last30Days / allTime`).
  - Bổ sung **2 nút Điền nhanh mẫu 300 suất Early-Bird an toàn biên lãi ≥ 75%** (`FOUNDERS20` -20% Tự Học & `FOUNDERSPRO15` -15% Pro) cùng cảnh báo khi giảm `> 25%` trong `CommercialCouponsTab.tsx`.
- **Học Thuật, Giao Diện `EmptyState` & Playbook Nội Dung 0đ (`Đợt D3`):**
  - Nâng cấp nút 1 chạm **Lưu từ vựng câu sai vào FSRS** trên `ExamResultSummaryBanner.tsx` và thay 3 khối báo trống trong `WordlistView.tsx` bằng component `<EmptyState />` chuẩn Design System.
  - Biên soạn trọn bộ **Playbook Nội Dung 0đ 30 Ngày & 10 Kịch Bản Video Ngắn TikTok/Reels/Shorts** (`CONTENT_STUDIO_30_DAY_PLAYBOOK.md` kèm bản Word `.docx` sẵn sàng sử dụng).

## [3.6.0] - 2027-01-01

Phiên bản **WordNest v3.6.0 (Hoàn Tất Toàn Bộ Kế Hoạch Đào Sâu 13 Phòng Ban Tinh Anh v2.0 — Trung Tâm Kiến Thức SEO `/kien-thuc`, Nâng Cấp B2B `/giao-vien`, Dark Mode Phòng Thi, Bảo Mật D1 Rate-Limit & Tự Động Hóa Vận Hành)** — đóng gói trọn vẹn 3 đợt nâng cấp toàn diện A–B–C trên toàn hệ thống (`935/935 tests PASS`):

- **Tăng Trưởng SEO 0đ, Chuyển Đổi & Phễu Dữ Liệu (`Đợt A` & `Đợt C3`):**
  - Ra mắt **Trung tâm Kiến thức & Blog SEO 0đ (`/kien-thuc`)** với 6 bài trụ cột TOEIC thực chiến (sạch 100% bản quyền, đầy đủ `Article` JSON-LD, liên kết về `/tinh-diem-toeic` và Bộ 1 miễn phí); đưa `/tinh-diem-toeic` lên Menu/Footer, tạo ảnh OG riêng `/tinh-diem-toeic/opengraph-image` và thanh **Sticky Mobile CTA** gọn nhẹ.
  - Nối Resend tự động gửi **Email Lộ trình TOEIC 30 ngày** khi đăng ký Waitlist; truyền ngữ cảnh `?track=...&focus=...` từ `/tinh-diem-toeic` sang `OnboardingWizard`; vá "ngõ cụt" nút học chính cho học viên Miễn phí mục tiêu 750+; thêm **Soft Paywall** sau khi nộp bài Bộ 1 & thanh nhắc gia hạn nhẹ 5 ngày cuối gói trên `HomeView`.
  - Xây dựng **First-Touch UTM Attribution 30 ngày (0-PII)**, bổ sung đo **`INP`** trình duyệt (0KB thư viện), nối sự kiện Phễu đăng ký/đăng nhập/nộp bài, và nối **Chi phí AI thực tế 30 ngày** vào thẻ *Lãi ròng dự kiến* trên Admin Cockpit.
- **Trải Nghiệm Học Tập, Dark Mode & Học Thuật (`Đợt A2` & `Đợt C2`):**
  - Chữa dứt điểm lỗi chói trắng Dark Mode trong Phòng thi (`InlineAnswerDock`, `WordPaperEditor`, `ChatImageLightbox`), ghim đáy thao tác 1 tay Flashcard Mobile + tăng nút chạm ≥ 40px, gỡ `backdrop-blur-md` lặp trong danh sách thẻ.
  - Vá lỗi xé lẻ đoạn văn `part7_mini` trong Ngân hàng Đi chợ (gom nguyên khối atomic giống Part 6), chuẩn hóa Rubric chấm cục bộ TOEIC Writing Q1–5 (không áp khung 150 từ IELTS), và thêm trường `imageUrl` sẵn sàng gắn ảnh thực tế cho Speaking/Writing.
- **Bảo Mật D1, Hạ Tầng SRE, AI FinOps & Tự Động Hóa Vận Hành (`Đợt B` & `Đợt C1`):**
  - Bổ sung Migration D1 `0017_sre_indexes_and_class_lifecycle.sql` (3 chỉ mục SQL chống quét toàn bảng + `expires_at`/`status` cho lớp học), dọn TTL `exam_ai_cache`, tối ưu `public/sw.js` không chặn HTML, lazy-load `canvas-confetti`, cổng `verify-perf-budget.mjs`, `npm audit` trong `build.yml` & `.github/dependabot.yml`.
  - Nâng cấp **Rate-Limit phân tán Cloudflare D1** cho 6 cửa ngõ nóng (OTP đăng ký, OTP quên mật khẩu, Checkout PayOS, Redeem mã, Export CSV, Cô My AI), vá hoàn lượt AI (`commercialRefundQuota`) cho chế độ Local/Desktop, và bật **Auto-Eco Switch** tự bảo toàn biên lợi nhuận AI.
  - Tích hợp **Bot Cảnh báo Telegram 0đ** trên Worker PayOS, nâng cấp `/api/admin/system-health` chống đèn xanh giả, bổ sung `node-edge-tts` vào `/giay-phep`, đồng bộ 100% câu chữ Tự cứu `v3.5.3+` & tự gửi email cảm ơn khi sửa xong báo lỗi câu hỏi.
  - Nâng cấp Cổng Giáo viên `/giao-vien`: **Sửa hạn / Xóa bài tập đã giao**, khóa trần ghế đồng bộ trên Worker, **Bảng Xếp Hạng Lớp Top 10**, **Xuất Thẻ Chứng Nhận CLB (`.png`)**, và nút **Khóa tài khoản vi phạm 1 chạm** trên `AdminChatReportsPanel`.

## [3.5.3] - 2027-01-01

Phiên bản **WordNest v3.5.3 (Tối Ưu Hiệu Năng Toàn Diện, Nâng Cấp 4 Đợt Từ 11 Phòng Ban & Đồng Bộ Giao Diện Admin Giấy Kem Ấm)** — tăng tốc mở app, xóa khựng thao tác trên máy tính & điện thoại, vá sạch lỗ hổng bảo mật `ws`, nâng cấp Cô My `gemini-3.8-flash` + kho nhớ Lượt 1, ra mắt công cụ `/tinh-diem-toeic` và Chế độ Phòng thi tập trung (Zen Exam Mode):

- **Tối Ưu Hiệu Năng & Độ Mượt 60fps Toàn Ứng Dụng:**
  - Chặn serialize & ghi trùng IndexedDB khi đổi tab/hiện thông báo (`persist-storage.ts`, debounce 200ms); tải song song `HomeView`/`LoginGate` & rút ngắn màn hình chào `750ms → 450ms`; chặn bắn thừa API Chat khi chuyển tab; đổi tra cứu câu hỏi phòng thi `WordPaperEditor` từ O(N²) sang `Map` O(1) & cache phân tích đề LaTeX (LRU 30 đề); nạp trước nhẹ file đề miễn phí khi di chuột vào thẻ đề (`preloadExamLatex`).
  - Xóa độ trễ chạm trên điện thoại (`touch-action: manipulation`), hạ tải kính mờ `backdrop-blur` trên thiết bị cảm ứng, thay `transition-all` ở các màn hình nặng, tối giản font `Lora` (`8 → 3` biến thể), gỡ `framer-motion` khỏi trang Giới thiệu, chuyển `LazyMotion` ở Flashcard/Bảng giá/Cô My và gắn `content-visibility: auto` cho danh sách dài.
- **Đồng Bộ Theme Cổng Quản Trị (`/admin`) Theo Giao Diện Học Tập Giấy Kem Ấm:**
  - Chuyển `[data-zone="admin"]` từ nền xám trắng lạnh sang bảng màu **Ivory Paper & Espresso Ink** dịu mắt (tông giấy kem `#F5F0E6` / `#FDFBF7` ở chế độ Sáng và nâu espresso `#141311` / `#1F1C18` ở chế độ Tối) đồng nhất 100% với không gian học tập.
- **Nâng Cấp Cô My AI, Giọng Nói & FinOps Tiết Kiệm Chi Phí:**
  - Kích hoạt **`gemini-3.8-flash`** làm model chính cho nhóm giải chuyên sâu, tắt ping Ollama cục bộ trên bản Web (-1,5s), giới hạn chờ lỗi giọng Aoede tối đa `3,2s`, chặn gọi STT lãng phí khi bấm nhầm mic quá ngắn (không trừ oan lượt AI).
  - Bổ sung **Kho nhớ lời giải Cô My Lượt 1** (`tutor-qa-cache.server.ts`, trả lời `< 50ms` & `0 token` Gemini), nâng cấp giọng Hoài My lên **pool 3 luồng WebSocket song song**, và hiển thị **Chi phí AI ước tính bằng VNĐ & USD** trong Admin Telemetry.
- **Trải Nghiệm Học Tập, Thanh Toán, B2B & Tăng Trưởng SEO:**
  - Thêm **Chế độ Phòng thi tập trung tối đa (Zen Exam Mode)** kèm phím tắt **`Z`** trong `ExamStudio`.
  - Thêm nút **"Tôi đã chuyển khoản — Kiểm tra ngay"** trên màn hình chờ VietQR PayOS, tự làm mới & đăng xuất thiết bị cũ + công tắc quyền riêng tư Analytics trong Hồ sơ cá nhân, tìm kiếm nhanh trong Trợ giúp, mục **"Tự xử lý 4 lỗi hay gặp trong 30 giây"** trên `/huong-dan`, và **8 mẫu câu trả lời nhanh CSKH 1 chạm** cho Admin.
  - Ra mắt công cụ SEO miễn phí **`/tinh-diem-toeic`** (*Tính điểm TOEIC & Bảng quy đổi chuẩn*), **Dự báo tải ôn FSRS v5 trong 7 ngày tới** trên `ProgressView`, **Máy tính Báo giá B2B & Chọn gói nhanh 10 giây** trên `/bang-gia`, **Tải mẫu CSV & Xuất Báo cáo Tiến độ Lớp (`.csv`)** trên `/giao-vien`, 2 ảnh OG riêng cho `/bang-gia` & `/huong-dan`, nút Chia sẻ 1 chạm (`Web Share API`), và đồng bộ sạch 100% **`14 Bộ Đề (2.800 câu)`** toàn hệ thống.
- **Bảo Mật & Cập Nhật Phiên Bản Công Nghệ:**
  - Vá sạch **2 lỗ hổng DoS mức Cao** của `ws` (`8.23.4`, `npm audit`: `0 Critical / 0 High`), gắn cổng tự động `npm audit --omit=dev --audit-level=high` vào GitHub Actions CI, nâng cấp cụm thư viện an toàn (`Next.js 16.5.3`, `Zustand 5.1.1`, `Lucide 1.98.0`, `Electron 43.10.1`, `Playwright 1.66.1`), bổ sung 5 thư viện OSS vào `/giay-phep`, và nâng cấp bộ 15 sự kiện Phễu Kiếm Tiền 0-PII + đo Core Web Vitals 0KB.

## [3.5.2] - 2026-12-31

Phiên bản **WordNest v3.5.2 (Thanh Bên Thu Gọn Mới, Chuẩn Hóa Bố Cục 3 Đợt, Chế Độ Bảo Trì / Đang Cập Nhật & Vá Trọn Vẹn Ảnh Đề Thi)** — phát hành đầy đủ toàn bộ nâng cấp từ v3.5.0/v3.5.1 kèm đợt làm mới giao diện và vận hành an toàn:

- **Làm Lại Thanh Bên (Sidebar) & Tự Thu Gọn Khi Vào Phòng Thi:**
  - Chuyển nền thanh bên sang tông kem ấm dịu đồng bộ với không gian học tập, gộp gọn còn 2 cụm điều hướng sạch (bỏ tiêu đề và mũi tên gập mở thừa), thêm nút **Thu gọn `248px ↔ 72px`** và tự động thu gọn khi mở Phòng thi để nhường tối đa không gian làm bài cùng Cô My.
  - Gom toàn bộ tiện ích chân thanh bên vào 1 thẻ Tài khoản duy nhất (tách riêng nút Đăng xuất chống bấm nhầm) và dọn sạch mục trùng lặp trên thanh điều hướng điện thoại.
- **Chuẩn Hóa Bố Cục Toàn Ứng Dụng (Hôm Nay, Từ Vựng, Luyện Đề, Nghe Chép, Kết Quả Học, Giáo Viên & Admin):**
  - Xóa lặp thông số "Mục tiêu hôm nay" trên trang Hôm nay, gom gọn đầu trang Từ vựng còn 2 nút + 1 hàng tab, chuẩn hóa Luyện đề còn 3 tab cốt lõi, nén thẻ Gợi ý tuần Nghe chép thành 1 dòng mỏng giúp thấy ngay danh sách bài nghe phía trên nếp gấp.
  - Gom gọn Cài đặt trên trang Kết quả học và đồng bộ hoàn toàn ngôn ngữ thiết kế cho Cổng Giáo viên/CLB và Cổng Admin.
- **Chế Độ Bảo Trì & Đang Cập Nhật Chuyên Nghiệp (2 Trạng Thái · Chuẩn HTTP 503):**
  - Bổ sung trang `/bao-tri` hỗ trợ 2 chế độ (*Đang nâng cấp phiên bản mới* & *Đang bảo trì kỹ thuật*), đồng hồ dự kiến mở lại, cam kết an toàn dữ liệu 100%, hẹn giờ báo trước 5 phút, tự lưu nháp bài thi đang làm dở, và luôn giữ thông cổng thanh toán PayOS cùng lối riêng `/admin`.
- **Toàn Vẹn Hình Ảnh Đề Thi (14 Bộ / 2.800 Câu):**
  - Đồng bộ đủ 180 tài nguyên đề thi (bao gồm 12 ảnh Part 1 bộ `450-t3` & `600-t5`) lên kho lưu trữ riêng Cloudflare R2, đồng thời khắc phục lỗi kẹt khung báo lỗi ảnh khi chuyển đề và nâng cấp nút thử tải lại ảnh.

## [3.5.1] - 2026-12-31

Phiên bản **WordNest v3.5.1 (14 Bộ Đề Thực Chiến, Chat Zalo Ảnh/Sticker, Admin Super Powers & Quyền Riêng Tư 10 Năm)** — khắc phục lỗi kiểm tra thư mục trống `public/lessons` khi đóng gói bộ cài Desktop thương mại (v3.5.0 chỉ ở bản nháp) và phát hành đầy đủ toàn bộ nâng cấp mới tới người dùng:

- **Mở Rộng Kho Đề Thực Chiến WordNest Lên 14 Bộ (28 Đề LC/RC · 2.800 Câu):**
  - Bổ sung 2 bộ đề mới được kiểm định đa lớp độc lập: **`WordNest TOEIC 450–550 · Bộ 3`** và **`WordNest TOEIC 600–700 · Bộ 5`** kèm đủ 12 ảnh Part 1, âm thanh 4 giọng US/UK/AU/CA chuẩn mốc từng giây, dữ liệu Ôn nhanh trước khi thi và 400 lời giải tĩnh tiếng Việt 4 lớp.
- **Nâng Cấp Trò Chuyện Cộng Đồng & Nhóm Lớp Kiểu Zalo:**
  - Hỗ trợ gửi **hình ảnh** (xem phóng to Lightbox), **nhãn dán (Stickers)**, **trả lời trích dẫn từng tin nhắn (Reply)** và **thông báo tin nhắn mới** mượt mà trên cả Desktop & Mobile.
- **Cổng Quản Trị Super Powers & Cập Nhật Thời Gian Thực (Không Cần F5):**
  - Tự động đồng bộ dữ liệu Admin mỗi 15 giây & đồng bộ chéo giữa các bảng mà không chớp khung tải; bổ sung 14 quyền vận hành mới (nâng/gia hạn/hạ gói trực tiếp, xem/reset lượt Cô My, xem lịch sử đơn PayOS, thao tác hàng loạt, quản lý lớp CLB, sửa/khóa/xóa mã giảm giá, tra cứu nhật ký kiểm toán & kiểm tra email Resend).
- **Quyền Riêng Tư, Bản Quyền Sạch 100% & Minh Bạch Pháp Lý:**
  - Bổ sung quyền **Tải dữ liệu cá nhân (JSON)** và **Tự xóa / ẩn danh tài khoản an toàn** ngay trong Hồ sơ cá nhân, tùy chọn tắt phân tích hành vi (tôn trọng DNT/GPC), hộp chọn đồng ý minh bạch khi đăng ký/thanh toán, gắn nhãn minh bạch AI ở Cô My và trang công bố giấy phép mã nguồn mở `/giay-phep`.
  - Siết chặt bản đóng gói thương mại Desktop/Web (`COMMERCIAL_BUILD=true`): 0 nội dung bản quyền bên ngoài, 0 chuỗi nhãn hiệu bên thứ ba; sửa kiểm tra `afterPack` cho thư mục `public/lessons` đã gọt sạch.
- **Tinh Chỉnh Giao Diện & Độ Rộng Thoáng Hơn:**
  - Mở rộng khung hiển thị hợp lý trên ~35 màn hình học tập, luyện từ, luyện đề, nghe chép và Cổng Giáo viên/Admin để tận dụng tốt màn hình lớn mà vẫn giữ `0px` tràn ngang trên điện thoại.

## [3.5.0] - 2026-12-31

Phiên bản **WordNest v3.5.0 (14 Bộ Đề Thực Chiến, Chat Zalo Ảnh/Sticker, Admin Super Powers & Quyền Riêng Tư 10 Năm)** — mở rộng kho đề độc quyền lên 2.800 câu, nâng cấp toàn diện Trò chuyện cộng đồng, quyền quản trị thời gian thực, bảo vệ quyền riêng tư chuẩn pháp lý và tinh chỉnh giao diện rộng thoáng hơn:

- **Mở Rộng Kho Đề Thực Chiến WordNest Lên 14 Bộ (28 Đề LC/RC · 2.800 Câu):**
  - Bổ sung 2 bộ đề mới được kiểm định đa lớp độc lập: **`WordNest TOEIC 450–550 · Bộ 3`** và **`WordNest TOEIC 600–700 · Bộ 5`** kèm đủ 12 ảnh Part 1, âm thanh 4 giọng US/UK/AU/CA chuẩn mốc từng giây, dữ liệu Ôn nhanh trước khi thi và 400 lời giải tĩnh tiếng Việt 4 lớp.
- **Nâng Cấp Trò Chuyện Cộng Đồng & Nhóm Lớp Kiểu Zalo:**
  - Hỗ trợ gửi **hình ảnh** (xem phóng to Lightbox), **nhãn dán (Stickers)**, **trả lời trích dẫn từng tin nhắn (Reply)** và **thông báo tin nhắn mới** mượt mà trên cả Desktop & Mobile.
- **Cổng Quản Trị Super Powers & Cập Nhật Thời Gian Thực (Không Cần F5):**
  - Tự động đồng bộ dữ liệu Admin mỗi 15 giây & đồng bộ chéo giữa các bảng mà không chớp khung tải; bổ sung 14 quyền vận hành mới (nâng/gia hạn/hạ gói trực tiếp, xem/reset lượt Cô My, xem lịch sử đơn PayOS, thao tác hàng loạt, quản lý lớp CLB, sửa/khóa/xóa mã giảm giá, tra cứu nhật ký kiểm toán & kiểm tra email Resend).
- **Quyền Riêng Tư, Bản Quyền Sạch 100% & Minh Bạch Pháp Lý:**
  - Bổ sung quyền **Tải dữ liệu cá nhân (JSON)** và **Tự xóa / ẩn danh tài khoản an toàn** ngay trong Hồ sơ cá nhân, tùy chọn tắt phân tích hành vi (tôn trọng DNT/GPC), hộp chọn đồng ý minh bạch khi đăng ký/thanh toán, gắn nhãn minh bạch AI ở Cô My và trang công bố giấy phép mã nguồn mở `/giay-phep`.
  - Siết chặt bản đóng gói thương mại Desktop/Web (`COMMERCIAL_BUILD=true`): 0 nội dung bản quyền bên ngoài, 0 chuỗi nhãn hiệu bên thứ ba.
- **Tinh Chỉnh Giao Diện & Độ Rộng Thoáng Hơn:**
  - Mở rộng khung hiển thị hợp lý trên ~35 màn hình học tập, luyện từ, luyện đề, nghe chép và Cổng Giáo viên/Admin để tận dụng tốt màn hình lớn mà vẫn giữ `0px` tràn ngang trên điện thoại.

## [3.4.0] - 2026-12-29

Phiên bản **WordNest v3.4.0 (Design System, Public Funnel, Sustainable Plan 1 & Security Hardened Edition)** — chuẩn hóa toàn diện nền giao diện dài hạn, tối ưu trải nghiệm người mới từ trang công khai vào phòng học, đồng bộ mô hình giá & hạn mức AI bền vững (Phương án 1) và gia cố bảo mật/hiệu năng hệ thống:

- **Chuẩn Hóa Nền Giao Diện & Quy Tắc Mở Rộng Dài Hạn (`UI Design System`):**
  - Hợp nhất toàn bộ hệ màu Sáng/Tối (`--amber*`, `--surface-*`, `--locked-*`, `--focus-ring`, `--z-*`) trong `globals.css`, bổ sung thư viện thành phần dùng chung (`src/components/ui/`), và chuẩn hóa **Navigation Registry** (`src/lib/app-navigation.ts`) với 4 nhóm Desktop ổn định cùng thanh đáy Mobile 5 mục gọn gàng (`Hôm nay · Hành trình · Luyện đề · Từ vựng · Thêm`).
  - Nâng cấp toàn diện độ tương phản WCAG AA trên cả nền Sáng & Tối, bao gồm vùng giấy đề trắng khi bật Dark Mode, Cổng Giáo viên/CLB, thẻ Hành trình, Lời giải phòng thi và trạng thái Offline trong Chat.
  - Tinh gọn trải nghiệm người mới (Onboarding ngắn gọn, lộ trình 15 phút/ngày phù hợp, giữ thứ tự kho đề ổn định `450–550 → 850–990` kèm dấu nổi bật `★ Phù hợp mục tiêu`, phân biệt rõ `Học kèm Cô My` và `Thi thử`).
- **Tối Ưu Trang Công Khai & Hành Trình Vào Học (`/gioi-thieu`, `/bang-gia`, `/huong-dan`, Pháp lý):**
  - Khắc phục triệt để lỗi trắng màn hình Hero và ẩn thẻ trên lần tải đầu tiên (First Paint) cùng 0 lỗi hydration; bổ sung nút chuyển **Sáng / Tối** ngay trên thanh đầu trang công khai.
  - Trình bày rõ 2 hướng học song song (**Hành trình 6 Chặng** vs **Luyện đề trực tiếp**), lược bỏ thuật ngữ kỹ thuật gây rối khi bắt đầu và bổ sung dải chọn gói nhanh 5 giây trên `/bang-gia`.
- **Áp Dụng Đồng Bộ Bảng Giá & Hạn Mức AI Bền Vững (Phương án 1 · SSOT 100%):**
  - Đồng bộ xuyên suốt Frontend, Next.js API, Cloudflare D1 Worker và trang pháp lý (`wordnest.io.vn`):
    - **Trải Nghiệm (`0đ`):** 3 lượt Cô My/ngày · 1 lượt giọng Aoede/ngày (sau đó dùng giọng Hoài My 0đ) · 2 thiết bị.
    - **Tự Học (`149.000đ/năm`):** 3 lượt Cô My/ngày · giọng Hoài My 0đ hoặc khóa Gemini cá nhân (BYOK) · 3 thiết bị.
    - **Gia Sư Pro (`69.000đ/tháng` · `179.000đ/3 tháng` tiết kiệm 14%):** 300 lượt Cô My/tháng · 80 lượt giọng Aoede/tháng · 10 lượt chấm TOEIC Nói & Viết/tháng · 3 thiết bị.
    - **Lớp Học / CLB (`39.000đ/HV/tháng` · Học kỳ `149.000đ/4 tháng`):** 150 lượt Cô My/tháng · 30 lượt giọng Aoede/tháng · 5 lượt chấm Nói & Viết/tháng · 3 thiết bị.
- **Gia Cố Bảo Mật Backend, Cloudflare D1 Worker & Hiệu Năng Vận Hành:**
  - Tăng cường bảo mật xác thực, quản trị thiết bị, RBAC 6 scope, audit log, phòng chống IDOR/rate-limit và đồng bộ dữ liệu học an toàn (CAS merge).
  - Bổ sung chỉ mục vận hành D1 (`0011_operational_indexes.sql`) và kiểm định toàn tập: `741/742` unit tests, `verify:commercial`, `verify:toeic`, `preflight:prod`, `build:commercial`, `build:electron` và `11/11` Playwright E2E pass.

## [3.3.1] - 2026-12-29

Phiên bản **WordNest v3.3.1 (Mandatory Update Security Gate Edition)** — bổ sung cơ chế **Bắt buộc cập nhật** cho ứng dụng Desktop và tự động phát hiện bản mới theo thời gian thực:

- **Khóa Bắt Buộc Cập Nhật (Mandatory Update) cho App Desktop:**
  - Khi phát hiện có bản phát hành mới hơn, ứng dụng Desktop hiển thị màn hình **`Bắt buộc cập nhật`** phủ toàn bộ 3 khu vực (Đăng nhập, Cổng Admin và Học viên), khóa nút đóng `X`, phím `Escape`, bấm nền ngoài và nút `Để sau` cho tới khi cài xong bản mới.
  - Tự động sao lưu 100% dữ liệu trước khi cài; chỉ tạm hoãn khóa nếu người học đang làm dở bài thi bấm giờ và tự kích hoạt ngay khi nộp bài xong; có sẵn nút **`Thử tải & cài lại`** và liên kết tải bộ cài thủ công phòng khi mạng chập chờn.
- **Tự Động Kiểm Tra Bản Mới Liên Tục Khi App Đang Mở:**
  - Bổ sung lịch kiểm tra cập nhật định kỳ mỗi **30 phút**, tự kiểm tra lại khi quay lại cửa sổ ứng dụng (giãn cách 5 phút) và khi có kết nối mạng trở lại.

## [3.3.0] - 2026-12-28

Phiên bản **WordNest v3.3.0 (Calm UX, Personalized Start, Modern Chat & Hardened Ecosystem Edition)** — nâng cấp toàn diện trải nghiệm người học mới, thiết kế lại giao diện Trang chính, Thanh điều hướng, Chat Desktop/Mobile, mở rộng kho từ vựng lên **2.005 từ TOEIC Wave 1**, cùng đợt gia cố bảo mật Admin RBAC & vận hành sản xuất:

- **Thiết Kế Lại Trải Nghiệm Người Mới & Trang Chính Cá Nhân Hóa:**
  - Nâng cấp **Onboarding 4 bước ngắn gọn, dễ hiểu và có thể bỏ qua** (Mục tiêu → Tự ước lượng trình độ hoặc Test nhanh 3 phút → Cách học & Kỹ năng ưu tiên → Điểm bắt đầu gợi ý); không gán điểm hay tiến độ giả; xem và đổi lại bất cứ lúc nào trong **Hồ sơ & Cài đặt**.
  - **Trang chính Hôm nay tinh gọn** với 1 thẻ trọng tâm và 1 nút hành động chính tự thích ứng theo mục tiêu (**Học theo Hành trình từng bước**, **Vào luyện đề TOEIC chuẩn trực tiếp**, hoặc **Kết hợp linh hoạt**), gom gọn bài làm dở và số liệu phụ.
  - **Thanh điều hướng bên chia 4 nhóm có thể thu gọn** (`Học tập`, `Luyện kỹ năng`, `Kết nối`, `Cá nhân`), mở trang riêng cho **Hành trình 6 Chặng**, đổi nhãn `Nghe chép` & `Kết quả học` chính xác, và ẩn mục `Lớp học` với tài khoản không có quyền.
- **Thiết Kế Lại Chat Desktop 2 Vùng & Mobile Chuẩn Ứng Dụng Nhắn Tin:**
  - Desktop hiển thị bố cục 2 cột trái–phải trọn chiều cao (`Danh sách hội thoại` + bộ lọc `Tất cả / Chưa đọc / Lớp học` bên trái, `Nội dung tin nhắn` + dải phân cách ngày + menu ngữ cảnh `⋯` gom `Chặn / Báo cáo / Đã chặn` bên phải).
  - Mobile tách riêng danh sách và hội thoại, tự ẩn thanh điều hướng dưới khi đang nhắn tin để tránh bàn phím che khung gõ, và **tự giữ tin nhắn đang soạn dở** khi chuyển cuộc trò chuyện hoặc chuyển tab học.
  - Chuyển sang tab Tin nhắn hoặc tab khác trong lúc đang làm bài thi **không còn làm mất bài thi dở**.
- **Học Liệu, Từ Vựng & Kiểm Định Kho Đề:**
  - Bổ sung **7 bộ từ vựng TOEIC công sở (+350 từ mới)** nâng kho từ Wave 1 đạt thật **42 bộ / 2.005 từ độc nhất**, đồng bộ hiển thị **15 lượt chấm TOEIC Nói & Viết/tháng** trên `/bang-gia`.
  - Ưu tiên 10 bài Audio MP3 TOEIC công sở lên đầu **Nghe chép** (kèm nút `Tập trung` cho bài Audio), sửa âm thanh bài test đầu vào 3 phút (`/audio/placement-l1..3.mp3`), khép kín vòng lặp **Sổ lỗi → Luyện lại**, và mở đủ 24 đề WordNest cho Cổng Giáo viên.
- **Bảo Mật Admin RBAC, D1 Idempotency & Sẵn Sàng Vận Hành:**
  - Siết chặt phân quyền **Admin 6 scope** (`owner`, `support`, `billing_ops`, `content_ops`, `class_ops`, `sys_ops`) trên cả Next.js API và Cloudflare D1 Worker, giới hạn truy cập Chat lớp của Admin về đúng `class_ops`/`owner`, chống thao tác lặp phân tán qua D1 (`0010_admin_idempotency.sql`).
  - Bổ sung gửi email biên lai PayOS tự động qua Resend, kiểm tra toàn vẹn SHA-256 cho gói đề OTA, `.vercelignore` loại sạch 255 tệp sách bên thứ ba khỏi bản Web, sửa Service Worker tự dọn cache trên `localhost` dev, và bổ sung kịch bản `npm run preflight:prod` kiểm tra trước phát hành.

## [3.2.0] - 2026-12-27

Phiên bản **WordNest v3.2.0 (300-User UX Upgrade & 10 Exclusive TOEIC Sets Edition)** — tổng hợp trọn bộ **6 Đợt Nâng Cấp Trải Nghiệm & Sư Phạm (`UX-101` → `UX-604`, 28/28 hạng mục)** từ Chiến dịch Thực nghiệm 300 Người Dùng & **nhân đôi kho Đề Thực Chiến TOEIC lên 10 bộ (2.000 câu)** đã qua Hội Đồng Thầy Cô Khảo Thí thẩm định mù độc lập:

- **Kho Đề Thực Chiến Độc Quyền 10 Bộ = 2.000 Câu (OTA `v2026.12.27-3`):**
  - Bổ sung 5 bộ đề 100% nguyên bản kiểm định 2 phiên độc lập (`Xưởng Ra Đề` ↔ `Hội Đồng Thầy Cô Khảo Thí`): **`450–550 · Bộ 2`**, **`600–700 · Bộ 3`**, **`600–700 · Bộ 4`**, **`750–850 · Bộ 2`**, và **`850–990 · Bộ 2`** (nâng tổng kho lên 20 đề LC/RC, 60 ảnh Part 1, 10 file MP3 4 giọng US/UK/AU/CA liền mạch kèm 590 đoạn Transcript mốc từng giây).
  - Nâng cấp toàn bộ **2.000/2.000 lời giải tĩnh** lên chuẩn 4 lớp (dịch ngữ cảnh, lý do & nút **Soi trên đề** đánh dấu dẫn chứng, loại trừ cụ thể 3 đáp án nhiễu, công thức Part 1–7 + nút lưu 1 chạm vào FSRS v5), đồng bộ 100% từ vựng Ôn nhanh Warmup kèm **Mini-Quiz 60 giây Active Recall**.
  - Mở rộng Ngân hàng **Đi chợ Tự lắp đề** lên **367 câu** (bổ sung 36 câu Mini-Part 7 + 50 câu Mini-Listening phát MP3 giọng người thật US/UK/AU/CA, xáo trộn đáp án A/B/C/D cân bằng).
- **Trải Nghiệm Học Tập, Gia Sư Cô My & Mobile-First (`UX-101` → `UX-405`):**
  - Tách bạch rõ gói `Tự Học 12 tháng` & `Gia Sư Pro 3 tháng` cùng VietQR mở app ngân hàng 1 chạm; Paywall Free mở modal nâng cấp ngay tại chỗ không rời phòng thi.
  - Ngăn kéo **Script Listening song ngữ** hỗ trợ vòng lặp A–B & tự dừng cuối câu; **Nghe chép Video & Shadowing** bổ sung từ điển chạm-tra-lưu, chấm phát âm theo từng từ, bộ lọc tiếng Việt/khử ồn VNI IME.
  - **Cô My 1-1** hỗ trợ hỏi nối tiếp ngay trong lúc xem lại đề, nghe thử giọng miễn quota, áp dụng tốc độ đọc trực tiếp cho giọng Gemini Aoede, kèm **BYOK Gemini Wizard** rút gọn 60 giây.
  - Cải thiện toàn diện trải nghiệm một tay trên điện thoại (`390px`), lưu nháp phòng thi bền vững, bảng phân tích 7 Part TOEIC, thẻ chứng nhận điểm HD có QR giới thiệu & Dark Mode chuẩn tương phản.
- **Hệ Sinh Thái Giáo Viên, CLB & Mở Rộng Sóng 2 (`UX-601` → `UX-604`):**
  - Ra mắt **Cổng Giáo Viên & Chủ nhiệm CLB (`/giao-vien`)** với mã tham gia lớp 6 ký tự, nhập danh sách CSV không cần OTP, giao bài tập tuần chống chuyển tab, theo dõi cảnh báo rớt streak & luân chuyển suất học (Seat Reallocation).
  - Bổ sung **4 bậc gói B2B/CLB linh hoạt**, Cổng Affiliate 20–30%, kênh hỗ trợ Zalo OA, tóm tắt 3 dòng dễ hiểu trên cả 3 trang pháp lý, Daily Seed + chế độ trình chiếu toàn màn hình cho Vocab Arcade và **Phòng luyện TOEIC Speaking & Writing** (11 đề Speaking + 8 đề Writing thang 0–200).

## [3.1.0] - 2026-12-26

Phiên bản **WordNest v3.1.0 (Production Hardened Edition)** — hoàn tất trọn vẹn chiến dịch **10 đợt Kiểm toán Độc lập (`133` phát hiện: `26 P0`, `60 P1`, `37 P2`, `10 P3`) + 30 đợt Sửa lỗi & Tối ưu tuần tự** (`0 P0`, `0 P1` tồn đọng):

- **Nhóm 1 (Đợt 1–5) — Khóa Van An Toàn P0 (PayOS, Auth, Admin, Bản quyền & Go-Live Env):**
  - Chốt thanh toán PayOS atomic chống double-credit/coupon race (`AND status = 'pending'`, đối chiếu `amount >= finalAmountVnd`), khóa cứng sandbox confirm, chặn bypass Admin 2FA qua Google OAuth, rate-limit OTP/2FA, mã hóa AES-256-GCM toàn bộ secret at-rest, chống SSRF/CSV/HTML injection, siết CSP không bare `https:`.
  - Xóa sạch 100% dữ liệu sách bản quyền bên thứ ba khỏi client bundle, chuyển Next.js 16 `src/proxy.ts` khóa tĩnh, đồng bộ `ENV_PRODUCTION_TEMPLATE.md`, bật D1 Cron đối soát PayOS 5 phút và cập nhật E2E Playwright chuẩn thương mại.
- **Nhóm 2 (Đợt 6–10) — Khóa Quỹ AI, Entitlements & An Toàn Dữ Liệu Cloud Sync:**
  - Đưa 10 file lời giải đề thi sang server-only (`/api/exam-explanations`), bịt 5 điểm bypass gói Free (15 câu đầu Bộ 1, 100 từ FSRS, 5 bài Dictation), gắn atomic AI quota cho đủ mọi route AI & D1 Worker `/public/ai/gemini`, chống Aoede Global Circuit Breaker DoS.
  - Bổ sung nhóm route `/public/*` cho Desktop Zero-Secret Cloud Gateway Mode, giữ đủ 100% trường học tập trong `partialize`/`importBackup`/`mergeWordNestBackups`, thêm Optimistic Concurrency (`409 Conflict`) + tombstones chống xóa trắng Cloud Sync, và chống Prompt Injection toàn diện.
- **Nhóm 3 (Đợt 11–15) — Tái Cấu Trúc Kiến Trúc ("Gỡ Rối Nùi"):**
  - Xóa ~2.700 dòng dead code, chuẩn hóa `app-config.ts` / `format.ts` / `window.d.ts`.
  - Tách toàn bộ siêu God Files: `useWordNestStore` (`2.221 → 313 L`, 6 slices + `secret-storage.ts`), `ExamStudio` (`4.025 → 1.373 L`), `PdfExamViewer` (`2.177 → 1.003 L`), `AdminPortalShell` (`3.500 → 1.078 L`), `AdminCommercialCockpit` (`1.106 → 283 L`), `AppShell` (`1.871 → 619 L` + `<ErrorBoundary>` toàn diện), `LoginGate`, `DictationPlayerStudio`, `exam-tutor`, `auth-db` + `shared-auth-core.ts` chuẩn Web API.
- **Nhóm 4 (Đợt 16–20) — Gia Cố Lõi Học Tập:**
  - Đồng hồ phòng thi wall-clock `Date.now()`, parser `\multicolumn`, tự lưu nháp đầy đủ, async Web `ReadableStream` Range 206/416/HEAD + iOS audio seek/retry + 19 mục Mini-Listening, NDJSON stream Cô My an toàn + auto-save S/W + chống rò mic/OOM + TTS thật, YouTube `onError` + IDB quota/incognito + Shadowing iOS + VNI IME, FSRS v5 NaN/UTC+7 + Mindmap 60fps + Arcade Mobile/Pause.
- **Nhóm 5 (Đợt 21–25) — Đa Nền Tảng & UI/UX Mobile-First + SSOT Pháp Lý:**
  - Tách `cloudflare/d1-worker` (`3.613 → 86 L`, 9 modules) & `electron/main.js` (`2.078 → 305 L`, 6 modules), truy vấn D1 indexed/aggregate/batch, bảo mật cầu nối Electron + Extension tối thiểu quyền.
  - Portal modal xóa hở đáy 40px, WCAG AA `--wood` contrast (`>= 5.95:1`), Mobile tap target `>= 40–44px`, giải phóng không gian `ExamStudio` Mobile, đồng bộ URL SPA (`popstate`/F5), `ConfirmDialog` + LIFO Escape, Skeleton UI, `billing-catalog.ts` SSOT bảng giá/pháp lý NĐ 52 & 13 + làm sạch 100% nhãn thương hiệu TOEIC-First.
- **Nhóm 6 (Đợt 26–30) — Hiệu Năng, SEO, Observability, Test Thực Chất & Pre-Launch Sign-Off:**
  - Gỡ `framer-motion` (0 B) & idle prefetch khỏi First Load `/` (Modern Initial JS giảm `996.6 → 702.5 KiB` raw / `213.4 KiB` gzip), `next/dynamic` cho `PdfExamViewer` & 6 game Arcade, chuyển 100% local DB sang `fs/promises` + `mtime` cache (`async-json-store.server.ts`).
  - Service Worker `wordnest-v3-offline-v1` (gỡ precache `pdf.worker.min.mjs`, cache theo pathname, Cache-First `/_next/static/`), `ETag`/`304` cho `/api/exam-catalog` & `/api/auth/providers`, nén 35 ảnh độc quyền `-21.2%` + Web AVIF/WebP.
  - Trang `not-found.tsx` & `global-error.tsx` tiếng Việt thương hiệu WordNest, `alternates.canonical` đủ 7 layout/trang công khai, JSON-LD SSOT (`Organization`, `SoftwareApplication`, `Product`/`Offer`, `FAQPage`), font `NotoSans` cục bộ tạo ảnh OG `1200×630` hoàn toàn offline.
  - Chuẩn hóa Sentry Envelope API (Client + Server `observability.server.ts`) + bộ lọc PII/Secret + PostHog funnel, nâng bộ test tự động từ `259` lên **`477 / 477` tests PASS (77 suites)** phủ HTTP Route Handlers, toàn bộ nhánh `cloudflare_d1` qua `node:sqlite`, `Promise.all` concurrency stress tests, và **`9 / 9` Playwright E2E PASS (0 page/console errors)**.

## [3.0.0] - 2026-12-26

Phiên bản thương mại **WordNest v3.0.0 (TOEIC-First Launch Edition)** — hoàn tất trọn vẹn **30 đợt nâng cấp** qua 6 chương:

- **Chương 1 — Trải nghiệm người mới rõ ràng trong 5 giây (Đợt 1–5):**
  - Thanh điều hướng tinh gọn 5 mục (`Hôm nay · Từ vựng · Luyện đề · Nghe video · Tiến độ`), làm sạch dữ liệu mẫu, **Bài kiểm tra đầu vào 3 phút**, hướng dẫn chỉ tay tại chỗ (Spotlight Tour), **5 Lộ trình học theo tuần**, 3 nhiệm vụ nhỏ mỗi ngày và **Khiên bảo vệ chuỗi học (Streak Freeze)**.
- **Chương 2 — Nội dung từ vựng & kỹ năng nền tảng (Đợt 6–10):**
  - Nạp sẵn **2.000+ từ vựng độc nhất** chia thành 40 bộ theo trình độ & chủ đề (ôn FSRS v5 + 6 trò chơi từ vựng), nâng cấp toàn diện phòng **Nghe chép video & Shadowing tối ưu cho iPhone/Android**.
- **Chương 3 — Kho Đề Thực Chiến TOEIC Độc Quyền 100% Sạch Bản Quyền (Đợt 11–17):**
  - Biên soạn trọn bộ **5 Bộ Đề Thực Chiến TOEIC = 1.000 câu hỏi** (`450–550 Bộ 1`, `600–700 Bộ 1 & Bộ 2`, `750–850 Bộ 1`, `850–990 Bộ 1`) kèm **1.000 lời giải tĩnh tiếng Việt (0đ API)**, **30 ảnh Part 1**, **5 file Audio MP3 4 giọng Mỹ·Anh·Úc·Canada**, **295 đoạn Transcript mốc từng giây** và **Ôn nhanh từ vựng/bẫy trước khi thi**.
  - Mở rộng **Ngân hàng "Đi chợ Tự lắp đề" lên 300+ câu** chống trùng lặp + nút 1 chạm **"Luyện lại toàn bộ câu hay sai của tôi"**.
  - Khóa cờ `SHOW_IELTS_TRACK = false` để bản ra mắt tập trung 100% vào TOEIC gọn gàng (sẵn sàng mở lại IELTS ở Wave 2).
- **Chương 4 — Phân tích 7 Part, Tối ưu Cô My & Độ bền ngoại tuyến (Đợt 18–20):**
  - Báo cáo điểm yếu 7 Part TOEIC, Biểu đồ dự báo điểm 990, **Thẻ Chứng Nhận Khoe Điểm HD** (khổ vuông & Story), tối ưu TTFT Cô My + chuyển giọng mượt `Aoede → Hoài My`, đồng bộ bền bỉ khi rớt mạng (Offline-First) và **Hồ sơ & Cài đặt cá nhân**.
- **Chương 5 — Thương mại hóa 100% Tự động 24/7 (Đợt 21–26):**
  - Nâng cấp Cloudflare D1 đủ 8 bảng thương mại, mở tự đăng ký **Email OTP (Resend)** + **Đăng nhập Google 1 chạm** + **Quên mật khẩu**.
  - Động cơ **4 gói (`Trải Nghiệm / Tự Học / Gia Sư Pro / Lớp Học CLB`)**, chống share tối đa 2 thiết bị, chống spam API, bộ bảo vệ quỹ AI (tự xoay giọng 200→600 lượt) + **Trình gắn khóa Gemini cá nhân 60 giây**.
  - Tích hợp **Cổng thanh toán VietQR tự động PayOS** (xác thực chữ ký HMAC-SHA256, chống cộng dồn trùng đơn, đối soát đơn treo 5 phút, gửi biên lai email) và **Bảng Điều Khiển Doanh Thu & Bán Hàng** trong Cổng Admin (KPI doanh thu/lãi ròng, bật gói tay, tạo mã giảm giá & xuất lô 100 mã CLB ra CSV, báo lỗi câu hỏi, danh sách chờ Waitlist).
- **Chương 6 — Kiểm định mù 3 lớp, Pháp lý, Bản quyền sạch & Go-Live (Đợt 27–30):**
  - Hoàn tất **Kiểm định mù 3 lớp** toàn bộ 1.000 câu đề (khớp 970/970 = 100%, soi mắt 30/30 ảnh Part 1), nâng cấp 3 trang bán hàng + Form Waitlist + 3 trang pháp lý (`/chinh-sach-bao-mat`, `/dieu-khoan`, `/chinh-sach-hoan-tien`) + SEO & OpenGraph tiếng Việt có dấu.
  - Bật khóa bản dựng sạch bản quyền **`COMMERCIAL_BUILD=true`**, lớp tách Audio/Ảnh lên **Cloudflare R2 (`media.wordnest.vn`)**, siết chặt bảo mật CSP/PWA, giám sát Sentry/PostHog, và bàn giao **Sổ Tay Ra Mắt & Vận Hành cho Chủ Dự Án**.

## [2.14.3] - 2026-12-25

- **Hiển Thị Nút Loa Nhỏ Cho Toàn Bộ 30/30 Đề Listening (Kể Cả Đề Sách Gốc Chưa Có Transcript Mốc Giờ) ([`ExamStudio.tsx`](src/components/exam/ExamStudio.tsx), [`InlineAnswerDock.tsx`](src/components/exam/InlineAnswerDock.tsx))**:
  - Bổ sung cơ chế tự động ước lượng mốc thời gian chuẩn nhịp thi ETS 45 phút (tự co giãn theo thời lượng MP3 thực tế) cho 16 bộ đề Listening sách gốc chưa có file Transcript JSON (ETS 2026/2024/2022/2021/2019, Hackers, Sinagong, YBM Vol 1–3, IELTS Mindset), đảm bảo **100% câu hỏi trên mọi đề Listening** đều có nút loa nhỏ `28×28px` ngay cạnh nút **Hỏi Cô My**.

## [2.14.2] - 2026-12-25

- **Tinh Gọn Giao Diện Sạch Thoáng Toàn Ứng Dụng (Clean UI Polish) ([`InlineAnswerDock.tsx`](src/components/exam/InlineAnswerDock.tsx), [`WordPaperEditor.tsx`](src/components/exam/WordPaperEditor.tsx), [`ExamStudio.tsx`](src/components/exam/ExamStudio.tsx), [`ExamView.tsx`](src/components/ExamView.tsx))**:
  - **Nút loa từng câu Listening tối giản:** Thu gọn thành nút icon loa nhỏ `28×28px` tinh tế cạnh mỗi câu (bỏ chữ giờ/trạng thái dài dòng, hover hiện mốc thời gian `MM:SS`), giữ mặt giấy thi siêu thoáng.
  - **Thanh công cụ bôi đen gọn 1 dòng & né hoàn toàn thanh Audio:** Thu gọn nút ghi chú thành icon, bỏ thông số `ms` kỹ thuật trong khung dịch nhanh, nâng ngưỡng tự lật xuống dưới (`top < 220px`) để không bao giờ che thanh Audio Player.
  - **Màn hình chào "Chúc bạn làm bài thật tốt!" tối giản:** Bỏ khung hộp hướng dẫn dài dòng, giữ bố cục gọn sang với thanh progress mảnh.
  - **Thẻ đề thi trong Thư viện sạch mắt hơn:** Bỏ badge lặp đôi trên đề AI biên soạn và chuyển trạng thái đáp án sang chữ meta nhẹ nhàng thay vì quá nhiều pill màu.

## [2.14.1] - 2026-12-25

- **Nút Loa Nghe Từng Câu Listening, Thanh Công Cụ Bôi Đen Chống Khuất + Dịch Nhanh Tại Chỗ & Màn Hình Chào "Chúc Bạn Thi Tốt" ([`InlineAnswerDock.tsx`](src/components/exam/InlineAnswerDock.tsx), [`WordPaperEditor.tsx`](src/components/exam/WordPaperEditor.tsx), [`ExamStudio.tsx`](src/components/exam/ExamStudio.tsx), [`globals.css`](src/app/globals.css))**:
  - **Loa phát đúng mốc từng câu Listening:** Mỗi câu trong đề Nghe (khi có Transcript mốc giờ, ở chế độ Học kèm AI / Xem lại) hiển thị nút loa kèm mốc thời gian (`MM:SS`) — bấm là nhảy thẳng tới đúng câu đó và tự phát ngay, bấm lại để tạm dừng, không cần tự tua thủ công.
  - **Chọn chữ tự nhiên như Word & Thanh nổi chống khuất 100%:** Tắt hoàn toàn tự động dịch khi bấm đúp (`dblclick`); khi bôi đen từ/đoạn mới hiện Floating Selection Toolbar dùng `position: fixed` tự động lật trên/dưới và căn lề trong viewport (không bao giờ bị thanh Audio hay mép màn hình che khuất), hỗ trợ **Tra từ** (≤2 từ), **Dịch nhanh tại chỗ** (≥3 từ, có cache client `< 1ms`), **Hỏi Cô My**, **Tô sáng 4 màu**, **Ghi chú** và **Sao chép**.
  - **Màn hình chào "Chúc bạn làm bài thật tốt!" & hiệu ứng 60fps:** Overlay giới thiệu nhẹ nhàng khi vào phòng thi (tự mờ sau 2,2 giây hoặc bấm Bắt đầu ngay) cùng micro-animations CSS GPU-accelerated tôn trọng `prefers-reduced-motion`.

## [2.14.0] - 2026-12-25

- **Tách Độc Lập Hoàn Toàn Cập Nhật Kho Đề Thi (OTA Exam Pack · 3 Giây) Khỏi Cập Nhật Ứng Dụng ([`exam-ota-store.server.ts`](src/lib/exam-ota-store.server.ts), [`exam-catalog/route.ts`](src/app/api/exam-catalog/route.ts), [`exam-pack-asset/route.ts`](src/app/api/exam-pack-asset/route.ts), [`exam-updates/route.ts`](src/app/api/exam-updates/route.ts), [`ExamView.tsx`](src/components/ExamView.tsx), [`publish-exam-pack.mjs`](scripts/publish-exam-pack.mjs))**:
  - **Cập nhật kho đề thi OTA 1 click không cần tải lại App:** Khi Admin phát hành đề AI mới lên kênh `exam-catalog-latest`, mọi máy Desktop (Windows/macOS/Linux) và Web chỉ cần bấm nút **⟳** hoặc **"Có đề mới · Tải ngay"** trên giao diện Luyện Đề — App tự tải `.tex`, ảnh bìa, ảnh Part 1 và Transcript JSON (< 1 MB) vào thư mục `exam-packs/` trong 2–3 giây và hiển thị ngay lập tức mà **không cần cài lại bộ cài 140 MB, không cần khởi động lại App**.
  - **Audio MP3 stream chuẩn HTTP Range 206 theo nhu cầu:** Các file MP3 của đề OTA mới được stream trực tiếp qua `/api/exam-pack-asset` giúp bộ cài ứng dụng luôn nhẹ gọn, không bị phình to theo số lượng đề thi.
  - **Cô My AI hiểu trọn vẹn 100% đề OTA mới:** `exam-tutor` và `exam-knowledge.server.ts` tự động đọc `.tex`, ảnh Part 1, đáp án chính thức và Transcript JSON từ kho OTA local.
  - **Script xuất bản kho đề 1 lệnh (`npm run publish:exams`):** Đóng gói và đẩy đề mới lên `WORDNEST-releases@exam-catalog-latest` trong 5 giây — **0 phút GitHub Actions, 0 cần mở Public repo `WORDNEST`, 0 cần build lại Electron**.

## [2.13.8] - 2026-12-25

- **Phát Hành Bộ Đề Đầu Tiên Mục "Đề AI Biên Soạn" — WordNest AI TOEIC 450–550 · Bộ 1 (LC + RC) & Cải Tiến Nhãn Chọn Đề ([`ai-generated-exams.ts`](src/lib/ai-generated-exams.ts), [`exam-answer-keys.ts`](src/lib/exam-answer-keys.ts), [`ExamView.tsx`](src/components/ExamView.tsx), [`exam-catalog-version.ts`](src/lib/exam-catalog-version.ts))**:
  - **WordNest AI TOEIC 450–550 · Bộ 1 (Level Nền tảng A2+–B1 · 200 câu chuẩn form ETS)**: tách riêng **Listening (LC · 100 câu · 45 phút)** với 6 ảnh chụp đen trắng thực tế Part 1, Audio liền mạch 45:58 đa giọng chuẩn quốc tế (Mỹ US · Anh UK · Úc AU · Canada CA tốc độ `-4%` chậm rõ), 4 bảng biểu Part 3–4, Transcript mốc từng giây cho Cô My; và **Reading (RC · 100 câu · 75 phút)** đủ Part 5–6–7 (10 Single + 2 Double + 3 Triple Passages, 6 bảng biểu, đáp án cân bằng A/B/C/D 22–28%).
  - **Cải tiến hiển thị nút chọn bài trên thẻ bộ đề**: khi 1 bộ sách gom chung cả Listening & Reading, tự động hiển thị rõ nhãn **`Listening (LC)`** và **`Reading (RC)`** thay vì lặp `Test 1 | Test 1`.
  - **Cập nhật phiên bản Kho Đề lên `2026.12.25-1`** (`61` đề thi chính thức & AI biên soạn).

## [2.13.7] - 2026-12-24

- **Sửa Triệt Để Lỗi Giọng Aoede Tự Giới Thiệu Đầu Câu, Tăng Tốc Phát Giọng Nhanh Gấp Đôi, Đọc Nguyên Câu Đáp Án Đề Nghe & Nâng Cấp Chat AI Tự Nhiên ([`tutor-tts/route.ts`](src/app/api/tutor-tts/route.ts), [`exam-tutor/route.ts`](src/app/api/exam-tutor/route.ts), [`ExamStudio.tsx`](src/components/exam/ExamStudio.tsx))**:
  - **Sửa lỗi giọng Aoede tự giới thiệu ở đầu clip**: gửi nguyên văn lời giảng thuần túy cho `gemini-3.8-flash-lite-tts` (bỏ hẳn câu lệnh hướng dẫn tiếng Việt bên trong `contents`), giúp Cô My vào thẳng chữ đầu tiên, giảm gần một nửa dung lượng WAV và thời gian tổng hợp.
  - **Tối ưu tốc độ Chat & Voice (pipeline 2 chặng)**: tách phát ngay Câu 1 ngay khi vừa stream xong (~0,5 giây) trong khi phần còn lại tải trước song song (giảm thời gian chờ nghe từ ~7–9 giây xuống ~3 giây), thu gọn lời giảng `<voice>` xuống 2–3 câu tự nhiên đời thường (~12–18 giây), bổ sung nút **Dừng trả lời** ngay trên ô nhập chat.
  - **Đề Nghe (Listening Part 1–4)**: bắt buộc Cô My đọc to nguyên câu/cụm tiếng Anh của đáp án đúng kèm nghĩa tiếng Việt ngay trong lời giảng nói để học viên nghe rõ đáp án nói gì.

## [2.13.6] - 2026-12-24

- **Giọng Nữ Người Thật Cô My · Aoede (Gemini 3.8 TTS), Bỏ Câu Đệm Kiểu AI & Tối Ưu Giao Diện Không Gian Học Tập Trọng Tâm ([`tutor-voices.ts`](src/lib/tutor-voices.ts), [`tutor-tts/route.ts`](src/app/api/tutor-tts/route.ts), [`exam-tutor/route.ts`](src/app/api/exam-tutor/route.ts), [`ExamStudio.tsx`](src/components/exam/ExamStudio.tsx), [`FlashcardView.tsx`](src/components/FlashcardView.tsx), [`HomeView.tsx`](src/components/HomeView.tsx), [`ExamView.tsx`](src/components/ExamView.tsx), [`QuizView.tsx`](src/components/QuizView.tsx), [`SpellingView.tsx`](src/components/SpellingView.tsx))**:
  - **Giọng giảng mặc định mới `gemini-aoede-co-my` (Cô My · Aoede qua `gemini-3.8-flash-lite-tts`)**: ngữ điệu nữ tự nhiên như người thật, tiếng Anh đọc chậm và rõ âm hơn tiếng Việt, ghép phát liền mạch 1 lượt duy nhất (cache 6 giờ giúp nghe lại 0 token) và tự động dự phòng mượt về Edge Neural (`Hoài My +5Hz` / `Ava -10%`) khi cần; bổ sung thêm 4 giọng nữ tự nhiên (`Sulafat`, `Kore`, `Leda`, `Despina`) trong Cài đặt.
  - **Lời giảng thẳng trọng tâm, bỏ hẳn văn mẫu AI**: cấm các câu đệm/chúc sáo rỗng ("vâng", "chúc bạn học tốt/năng suất", "tuyệt vời", "cố lên nhé"), chốt gọn 3–4 câu đúng ý rồi dừng dứt khoát.
  - **Tinh gọn toàn bộ giao diện học tập**: dọn sạch 2 khung banner che mặt trước Flashcard (chỉ giữ từ vựng, phiên âm, loại từ và nút loa; đưa nút gợi ý Cô My sang mặt sau khi lật thẻ), bỏ các dòng hướng dẫn thừa và nhãn trạng thái rườm rà ở Trang chủ, Luyện đề, Phòng thi, Quiz và Chính tả.

## [2.13.5] - 2026-12-24

- **Ra Mắt Cô My · Giọng Nữ Thuần Việt Hoài My Tươi Sáng + Tiếng Anh Ava Đọc Chậm Rõ & Tinh Chỉnh Độ Dài Giảng Gọn Vừa Tai ([`tutor-voices.ts`](src/lib/tutor-voices.ts), [`edge-tts-pool.ts`](src/lib/edge-tts-pool.ts), [`tutor-tts/route.ts`](src/app/api/tutor-tts/route.ts), [`exam-tutor/route.ts`](src/app/api/exam-tutor/route.ts), [`TeacherAvatar.tsx`](src/components/exam/TeacherAvatar.tsx), [`exam-catalog.ts`](src/lib/exam-catalog.ts))**:
  - **Đổi nhân vật gia sư AI sang Cô My** đồng bộ trên toàn bộ giao diện, chân dung SVG hoạt họa lip-sync mới, câu chào, khung chat phòng thi, chấm Speaking/Writing, Shadowing và từ vựng.
  - **Giọng giảng mặc định mới (`hybrid-hoaimy-bright-vi-ava-en` — Cô My · Hoài My Tươi Sáng)**: dùng giọng nữ thuần Việt 100% (`vi-VN-HoaiMyNeural`, `+14%`, `+5Hz` sáng rõ tròn chữ) kết hợp giọng nữ chuẩn Mỹ (`en-US-AvaMultilingualNeural`) hạ chậm **`-10%`** (chậm và rõ hơn tiếng Việt); bổ sung thêm các tùy chọn nữ Hoài My Chuẩn, Hoài My Trầm Ấm, Ava Song Ngữ, Vivienne, Seraphina và tự động chuyển đổi 1 lần cho mọi tài khoản cũ (`voicePresetV2135`).
  - **Tinh chỉnh độ dài lời giảng nói `<voice>`**: rút gọn từ 6–9 câu (~45–60 giây) xuống mức gọn vừa **4–5 câu tự nhiên (~20–30 giây)** — giữ trọn cảm giác cô giáo ngồi chỉ bài trực tiếp, rõ ý, không dài dòng, song song bảng ghi `<reply>` chuyên sâu 3 mục.

## [2.13.4] - 2026-12-24

- **Tối Ưu Giảm 70–85% Token AI Bằng Cache Database Cloudflare D1 & Nâng Cấp Giọng Giảng Tự Nhiên Dài Hơn Cho Thầy Tấn Tài ([`exam-knowledge.server.ts`](src/lib/exam-knowledge.server.ts), [`exam-tutor/route.ts`](src/app/api/exam-tutor/route.ts), [`tutor-stream-parser.ts`](src/lib/tutor-stream-parser.ts), [`tutor-tts/route.ts`](src/app/api/tutor-tts/route.ts), [`ExamStudio.tsx`](src/components/exam/ExamStudio.tsx), [`cloudflare/d1-worker/src/index.ts`](cloudflare/d1-worker/src/index.ts))**:
  - **Cache Transcript đề Listening vĩnh viễn vào Database Cloudflare D1 (`exam_ai_cache`)**: thu gọn lát cắt MP3 lần đầu từ `2,4 MB` (~2,5 phút ≈ 5.000+ token) xuống `800 KB` (~50 giây), sau khi Gemini nghe xong tự lưu Transcript chữ vào D1 để từ lượt hỏi thứ 2 trở đi chỉ tốn ~150 token chữ thay vì gửi lại băng âm thanh.
  - **Cắt sạch ngữ cảnh thừa gây đội Input Token**: loại bỏ việc gửi trùng lặp cả LaTeX lẫn `pdfPageText`, chỉ nạp chi tiết thư mục/từ vựng cá nhân khi học viên thực sự hỏi về hồ sơ/từ vựng (bình thường gửi 1 dòng tóm tắt ~35 token), rút gọn trích đoạn đề & lịch sử chat — giảm Input Token từ ~9.700 xuống chỉ ~1.000–1.800 token/lượt.
  - **Nâng cấp chất lượng bài giảng & Giọng giảng Thầy Tấn Tài trực tiếp 1-1**: chuyển lời giảng `<voice>` từ 2–3 câu ngắn cụt sang **6–9 câu đầy đủ, ấm áp, tự nhiên (40–60 giây)** như giáo viên ngồi dạy kèm trực tiếp; nâng trần cắt giọng lên `2.200` ký tự và tự chia câu phát liền mạch khi bấm **Nghe lại**; bảng ghi `<reply>` trình bày sâu sắc, mổ xẻ bản chất từng phương án A/B/C/D, chiến thuật phản xạ 5–10 giây và cụm từ nâng band thay vì câu trả lời máy móc.

## [2.13.3] - 2026-12-24

- **Theo Dõi Hạn Mức Token & Lượt AI Hàng Ngày Cho Admin (Chỉ Thông Báo · Không Chặn Học Viên — [`telemetry.server.ts`](src/lib/telemetry.server.ts), [`/api/admin/telemetry`](src/app/api/admin/telemetry/route.ts), [`AdminPortalShell.tsx`](src/components/AdminPortalShell.tsx), [`cloudflare/d1-worker/src/index.ts`](cloudflare/d1-worker/src/index.ts))**:
  - Bổ sung bảng **Hạn mức Token & Lượt AI trong ngày (giờ VN GMT+7)** hiển thị trực tiếp dạng **`đã dùng / mức ngày (%)`**, **số còn lại** và **đếm ngược giờ reset 00:00** cho cả **Token/ngày** lẫn **Lượt gọi/ngày** (tự tính theo số Gemini Key đang bật hoặc theo mức Admin đặt).
  - Bổ sung **cảnh báo thông báo ngay trong Cổng Admin** (biểu ngữ cảnh báo trên Bảng điều khiển + badge ở Sidebar + danh sách cảnh báo chi tiết khi chạm ngưỡng cảnh báo sớm, vượt mức ngày hoặc có Gemini Key dính `429`) — **tuyệt đối không chặn học viên**.
  - Bổ sung nút **Đặt mức cảnh báo** để Admin tự điều chỉnh mức Token/lượt toàn hệ thống, mức tham chiếu từng học viên và ngưỡng cảnh báo sớm (lưu đồng bộ trên Cloudflare D1), **biểu đồ cột tiêu thụ Token 7 ngày gần nhất**, và nâng cấp bảng từng tài khoản sang cột **`Hôm nay / Mức ngày (%)`** kèm thanh tiến độ trực quan.

## [2.13.2] - 2026-12-24

- **Đăng Nhập Trực Tiếp Tài Khoản Cloud Trên Mọi Máy Mac / Windows / Linux Không Cần Cấu Hình Secret (Zero-Secret Cloud Gateway — [`cloudflare/d1-worker/src/index.ts`](cloudflare/d1-worker/src/index.ts), [`auth-db.server.ts`](src/lib/auth-db.server.ts), [`gemini-key-pool.server.ts`](src/lib/gemini-key-pool.server.ts), [`electron/main.js`](electron/main.js))**:
  - Khắc phục triệt để lỗi học viên cài bản Desktop (`.dmg` macOS, `.exe` Windows, `.deb`/`.AppImage` Linux) bị rơi về DB cục bộ và không đăng nhập được tài khoản Admin đã cấp trên Cloudflare D1.
  - Nâng cấp **Cloudflare D1 Worker** thêm cổng **Zero-Secret Cloud Gateway (`/public/auth/*`, `/public/progress`, `/public/ai/gemini`, `/public/ai/usage`)**: xác thực mật khẩu `scrypt` + Admin 2FA (TOTP/mã dự phòng) trực tiếp trên Cloudflare, cấp phiên ký `HMAC-SHA256` theo từng người dùng, phân quyền chặt học viên chỉ đọc/ghi đúng dữ liệu của mình (chặn tuyệt đối truy cập `/api/*` quản trị), và **thu hồi ngay phiên cũ** khi Admin đặt lại mật khẩu hoặc khóa tài khoản.
  - **Proxy Gemini AI dùng chung an toàn phía máy chủ (`/public/ai/gemini`)**: hỗ trợ luồng streaming SSE tức thì cho Thầy Tấn Tài, tra từ, dịch phụ đề Vietsub, AI Coach, chấm Speaking/Writing và tạo phụ đề YouTube trên mọi máy học viên mà **tuyệt đối không để lộ `WORKER_SECRET` hay `GEMINI_API_KEY` xuống máy người dùng**.
  - Cho phép tài khoản Admin đăng nhập bằng mật khẩu + 2FA trên bất kỳ máy Mac/Win/Linux nào để quản trị Cổng Admin mà không cần chép file `wordnest.env`.

## [2.13.1] - 2026-12-24

- **Tái Thiết Kế Giao Diện Cổng Admin Chuyên Nghiệp Chuẩn Doanh Nghiệp ([`AdminPortalShell.tsx`](src/components/AdminPortalShell.tsx), [`AdminEditUserModal.tsx`](src/components/admin/AdminEditUserModal.tsx), [`AppShell.tsx`](src/components/AppShell.tsx))**:
  - Chuyển sang bố cục **Sidebar trái cố định theo 4 nhóm rõ ràng** (*Tổng quan*, *Người dùng & Dữ liệu*, *Trí tuệ nhân tạo*, *Hệ thống*) + Drawer mượt trên Mobile, loại bỏ hoàn toàn tình trạng cắt chữ thanh tab ngang.
  - **Đầy đủ thao tác trên tài khoản người dùng:** Thêm tìm kiếm, lọc theo vai trò/trạng thái, hộp thoại **Sửa tài khoản toàn diện** (đổi tên hiển thị, phân quyền Học viên/Admin, bật/tắt yêu cầu đổi mật khẩu, khóa/mở khóa, đặt lại mật khẩu) và mở xem/sao lưu/nhập-xuất dữ liệu cho mọi tài khoản (kể cả Admin).
  - **Chuyển 1 chạm sang Chế độ Học tập (`Mở giao diện Học tập` ↔ `Quay lại Cổng Admin`):** Tài khoản Admin có thể sử dụng đầy đủ 100% tính năng như người dùng thông thường (Luyện đề, Nghe YouTube, Flashcard, Game, Từ điển, Thầy Tấn Tài) mà không cần đăng xuất.
  - **Trung tâm Cài đặt Hệ thống:** Gom gọn bảo mật 2FA Admin, đổi mật khẩu Admin, kết nối/đổi cấu hình Cloudflare D1, thông tin Kho đề & Máy chủ và Nhật ký hoạt động (Audit Log) có ô tìm kiếm & lọc sự kiện.

## [2.13.0] - 2026-12-24

- **Bảo Mật 2 Lớp Admin (Authenticator 2FA) & Kho Prompt Gen Đề AI ([`admin-totp.server.ts`](src/lib/admin-totp.server.ts), [`AdminTwoFactorModal.tsx`](src/components/admin/AdminTwoFactorModal.tsx), [`AdminAiPromptPanel.tsx`](src/components/admin/AdminAiPromptPanel.tsx))**:
  - Bổ sung xác thực 2 lớp **TOTP 6 số chuẩn RFC 6238** (tương thích Google Authenticator, Microsoft Authenticator, Authy) **dành riêng cho tài khoản Admin** — quét mã QR offline, kèm **8 mã dự phòng dùng 1 lần**, chống dùng lại mã và giới hạn tốc độ brute-force. Tài khoản học viên không bị ảnh hưởng.
  - Thêm tab **`Prompt Gen Đề AI`** ngay trong Cổng Admin để chọn nhanh 4 mức Level TOEIC, số thứ tự bộ đề, phạm vi (LC/RC/Full) và copy prompt 1 chạm dán sang phiên Antigravity mới.
- **Kết Nối Trực Tiếp Cloudflare D1 Trên Ứng Dụng Desktop ([`electron/main.js`](electron/main.js), [`/api/admin/d1-config`](src/app/api/admin/d1-config/route.ts))**:
  - Ứng dụng Desktop tự nạp cấu hình bảo mật từ `<userData>/wordnest.env` (quyền `0600`) và cho phép Admin kết nối trực tiếp Cloudflare D1 ngay trong tab **Cloudflare D1 & Nhật ký** để đồng bộ ngay cụm Gemini Pro API Keys dùng chung và toàn bộ tài khoản học viên.
- **Tách Rõ "Đề Sách Gốc" vs "Đề AI Biên Soạn" (4 Mức Level TOEIC) ([`ExamView.tsx`](src/components/ExamView.tsx), [`ai-generated-exams.ts`](src/lib/ai-generated-exams.ts))**:
  - Thêm bộ chuyển nguồn **`Tất cả nguồn` · `Đề sách gốc` · `Đề AI biên soạn`** kèm lọc 4 mức Level (`450–550`, `600–700`, `750–850`, `850–990`), bộ công cụ xuất PDF duyệt đề chuẩn in ấn và tổng hợp Audio Listening 4 chất giọng Mỹ · Anh · Úc · Canada.
- **Rà Soát & Gia Cố Toàn Diện 6 Đợt (Hệ Thống · AI · Kho Đề · Giao Diện)**:
  - Nâng cấp độ tin cậy xoay vòng Gemini Key Pool, chống lỗi hiển thị markdown thô của Thầy Tấn Tài, khắc phục thanh tiêu đề Mobile bị cắt nút trong phòng thi, thay mới 13 ảnh Part 1 bị cắt sót của ETS 2024/YBM Vol 3 và làm sạch 100% file đề LaTeX (Kho đề `2026.12.24-2`).

## [2.12.0] - 2026-12-23

- **Đấu Trường Game Từ Vựng — 6 Tựa Game Hot Trend Học Từ Vựng Chuyên Sâu ([`VocabArcadeView.tsx`](src/components/VocabArcadeView.tsx), [`vocab-arcade.ts`](src/lib/vocab-arcade.ts))**:
  - Thay thế màn hình game đơn lẻ bằng **WordNest Arcade** gồm **6 tựa game thịnh hành nhất**, tích hợp đồng bộ FSRS, chuỗi Streak, bảng kỷ lục riêng từng game và tự động nạp **Kho mẫu 60 từ TOEIC · IELTS** (kèm nút **Lưu vào từ điển** 1 chạm) khi thư mục cá nhân trống:
    1. **Wordle Học Thuật ([`WordleVocabGame.tsx`](src/components/game/WordleVocabGame.tsx))**: Đoán từ bí mật trong 6 lượt chuẩn thuật toán NYT Wordle (xanh/vàng/xám xử lý chuẩn chữ trùng lặp), gợi ý nghĩa Việt + IPA + mở từng chữ + bàn phím QWERTY đổi màu.
    2. **Match Rush 60s ([`MatchRushGame.tsx`](src/components/game/MatchRushGame.tsx))**: Nối cặp Anh – Việt siêu tốc trong 60 giây chuẩn Quizlet/Duolingo Match Madness, chuỗi Combo nhân điểm tới **x5** & thưởng **+2 giây** mỗi chuỗi 5 cặp, hỗ trợ phím tắt `1–5` & `Q–T`.
    3. **Xếp Chữ Phá Đảo ([`WordScrambleGame.tsx`](src/components/game/WordScrambleGame.tsx))**: Ghép gạch chữ bị xáo trộn theo nghĩa Việt, phiên âm và câu ví dụ đục lỗ qua 10 vòng liên tiếp (hỗ trợ cả bấm gạch lẫn gõ phím).
    4. **Đấu Trùm RPG ([`VocabBossBattleGame.tsx`](src/components/game/VocabBossBattleGame.tsx))**: Chinh phục 5 tầng Boss từ *Vệ Binh Chính Tả* tới *Chúa Tể IELTS 9.0*, tích Combo tung đòn **Chí Mạng x2** và đầy 100% Nộ tung **Tuyệt Chiêu 95 sát thương**.
    5. **Gỡ Bom Từ Vựng ([`WordBombGame.tsx`](src/components/game/WordBombGame.tsx))**: Ngòi nổ rút ngắn dần theo độ sống sót, hỗ trợ cả **Gõ phím (chống lỗi Unikey)** và **4 Nút nhanh** cho điện thoại.
    6. **Không Chiến Từ Vựng 2.0 ([`AirCombatView.tsx`](src/components/AirCombatView.tsx))**: Bắn phi thuyền 60fps nâng cấp tự động dùng kho mẫu 60 từ khi chưa có từ cá nhân.

## [2.11.4] - 2026-12-23

- **Nâng Cấp Chất Lượng Giọng Giảng Tự Nhiên, Nhanh Gọn & Ổn Định 100% ([`bilingual-voice-synth.ts`](src/lib/bilingual-voice-synth.ts), [`/api/tutor-tts`](src/app/api/tutor-tts/route.ts), [`tutor-voices.ts`](src/lib/tutor-voices.ts), [`ExamStudio.tsx`](src/components/exam/ExamStudio.tsx))**:
  - **Cắt sạch 1.3–1.6 giây khoảng lặng chết của Edge Neural bằng bộ phân tích khung MPEG-2 thuần TypeScript (`trimMpeg2SilenceFrames`)**: loại bỏ hoàn toàn tình trạng giọng bị khựng/chậm/rời rạc khi xen từ tiếng Anh, thay bằng nhịp nghỉ thở tự nhiên cực gọn (`~72ms`).
  - **Sửa lỗi "lúc nghe rõ lúc không"**: truyền đúng `xml:lang="vi-VN"` cho mọi đoạn tiếng Việt (không để giọng đa ngữ trượt sang phát âm tiếng Anh trên các cụm ngắn), chuẩn hóa ký hiệu ngữ pháp viết tắt (`Part 5`, `Adv`, `Adj`, `V3`, `(A)-(D)`) thành tiếng Việt nói tự nhiên, loại bỏ từ đệm lẻ đứng trơ trọi sau thẻ `<en>` và bảo vệ ranh giới `<en>...</en>` không bị cắt đôi khi stream.
  - **Tăng tốc độ đọc chuẩn sang nhịp gia sư thực chiến** (`+16%` tiếng Việt trên **Emma #4**, `+10%` tiếng Anh trên **Ava #2**), thêm tùy chọn **`Hoài My (Việt 100%) + Ava (Anh)`** trong Cài đặt Thầy, và chống rớt từ bằng cơ chế retry tự động + xếp hàng tải trước tối đa 1 câu kế tiếp.

## [2.11.3] - 2026-12-23

- **Khắc Phục Triệt Để Lỗi Giọng Cũ (Brian #3) Còn Lưu Trong Tài Khoản & Chốt 100% Giọng Nữ Emma (#4 Việt) + Ava (#2 Anh)**:
  - Bổ sung cơ chế tự động nâng cấp cấu hình giọng (`voicePresetV2113` trong [`tutor-voices.ts`](src/lib/tutor-voices.ts), [`useWordNestStore.ts`](src/store/useWordNestStore.ts), [`sync-merge.ts`](src/lib/sync-merge.ts)): mọi tài khoản cũ từng lưu `hybrid-brian-vi-ava-en` (giọng nam #3) trong `localStorage` hoặc bản đồng bộ Cloudflare D1 sẽ tự động chuyển ngay sang **`Emma (Nữ #4 · Tiếng Việt) + Ngắt nhịp 150ms + Ava (Nữ #2 · Tiếng Anh)`** khi mở bản mới, không bị đồng bộ ngược lại giọng cũ.
  - Bổ sung header kiểm chứng `X-WordNest-Voice-VI` (`en-US-EmmaMultilingualNeural`) và `X-WordNest-Voice-EN` (`en-US-AvaMultilingualNeural`) trên [`/api/tutor-tts`](src/app/api/tutor-tts/route.ts).
- **Khắc Phục Triệt Để Lỗi Đề Thi Bị Dính 2 Cột (Xóa Cache Cũ + Làm Sạch 60/60 File LaTeX)**:
  - Nâng cấp Service Worker lên `wordnest-v2-offline-v7` ([`public/sw.js`](public/sw.js)) với chiến lược **Network-First** cho `/exams-latex/*`, thêm cache-busting `?v=v2113` trong [`ExamStudio.tsx`](src/components/exam/ExamStudio.tsx), thêm `Cache-Control: no-cache, must-revalidate` trong [`next.config.ts`](next.config.ts), và tự động xóa HTTP/SW cache của Chromium mỗi khi ứng dụng Desktop cập nhật phiên bản mới ([`electron/main.js`](electron/main.js)) — đảm bảo đề như **ETS TOEIC 2026 RC** luôn nạp bản 1 cột mới nhất thay vì bản 2 cột cũ bị lưu đệm.
  - Rà soát và tách sạch hoàn toàn 10 file `.tex` còn sót lỗi dính 2 cột trong thư viện (`toeic-hackers-2023/2024/2025`, `toeic-hackers-1000-3-rc-t1/t2`, `toeic-sinagong-950-p1/p2`, `toeic-ybm-vol2-rc`, `toeic-ets-2020-p4`, `toeic-ets-2022-lc`) kèm bài kiểm thử tự động khóa cứng **60/60 đề LaTeX = 0 dòng dính 2 cột** ([`exam-catalog-integrity.test.ts`](tests/exam-catalog-integrity.test.ts)).

## [2.11.2] - 2026-12-23

- **Nâng Cấp Giọng Giảng Kết Hợp Mặc Định: Emma (Tiếng Việt) + Ngắt Nhịp 150ms + Ava (Tiếng Anh) & Giảng Nói Song Song Bảng Ghi Trực Tiếp**:
  - Đặt cấu hình mặc định **`Emma (Việt) + Ava (Anh)`** ([`tutor-voices.ts`](src/lib/tutor-voices.ts), [`exam-catalog.ts`](src/lib/exam-catalog.ts)): tiếng Việt dùng giọng nữ sáng rõ mạch lạc (`en-US-EmmaMultilingualNeural`), tiếng Anh tự động ngắt nhịp nhẹ (~150ms chuẩn bit MPEG-2) rồi chuyển sang giọng nữ chuẩn Mỹ ấm áp (`en-US-AvaMultilingualNeural`).
  - **Giảng nói song song ngay lúc bảng ghi đang viết (Voice-First Streaming)** ([`tutor-stream-parser.ts`](src/lib/tutor-stream-parser.ts), [`exam-tutor/route.ts`](src/app/api/exam-tutor/route.ts), [`ExamStudio.tsx`](src/components/exam/ExamStudio.tsx)): Gia sư xuất câu nói `<voice>` trước theo từng câu hoàn chỉnh và phát âm thanh nối tiếp không ngắt quãng ngay lập tức trong khi **Bảng Ghi Gia Sư (`<reply>`)** viết song song theo từng khối thẻ trực quan (**Chốt đáp án & Dẫn chứng**, thẻ vàng **Mẹo tránh bẫy & Lưu ý**, thẻ xanh **Mở rộng ăn điểm**).
  - Tinh chỉnh phong cách sư phạm gia sư chuyên gia 1-1: bỏ toàn bộ câu mở đầu sáo rỗng kiểu AI, đi thẳng vào trọng tâm, phân tích bẫy thực chiến và mở rộng từ vựng/paraphrase lặp lại trong đề thi thật.

## [2.11.1] - 2026-12-23

- **Tích Hợp Giọng Giảng Kết Hợp Mặc Định: Brian (Tiếng Việt) + Ngắt Nhịp Tự Nhiên + Ava (Tiếng Anh) ([`bilingual-voice-synth.ts`](src/lib/bilingual-voice-synth.ts), [`/api/tutor-tts`](src/app/api/tutor-tts/route.ts), [`tutor-voices.ts`](src/lib/tutor-voices.ts))**:
  - Đặt cấu hình mặc định **`Brian (Việt) + Ava (Anh)`**: mọi đoạn giải thích tiếng Việt đọc bằng giọng nam trầm rõ (`en-US-BrianMultilingualNeural`), mọi từ/cụm tiếng Anh tự động chuyển sang giọng nữ phát âm chuẩn Mỹ ấm áp (`en-US-AvaMultilingualNeural`).
  - Tự động chèn **khoảng ngắt nhịp tự nhiên (~150ms bằng khung câm MPEG-2 24kHz 48kbps chuẩn bit)** đúng tại điểm chuyển tiếp Việt ↔ Anh và ghép thành 1 luồng MP3 liền mạch không giật, không click/pop, cực kỳ dễ nghe.
  - Bổ sung chỉ dẫn thẻ `<en>...</en>` trong luồng `<voice>` của Gia sư AI ([`exam-tutor/route.ts`](src/app/api/exam-tutor/route.ts)) kết hợp bộ tách tự động cụm tiếng Anh dự phòng để đảm bảo ranh giới Việt – Anh chính xác 100%.

## [2.11.0] - 2026-12-23

- **Cổng Admin — Đo Token AI & Theo Dõi Kích Thước / Tăng Trưởng Database ([`telemetry.server.ts`](src/lib/telemetry.server.ts), [`/api/admin/telemetry`](src/app/api/admin/telemetry/route.ts), [`AdminPortalShell.tsx`](src/components/AdminPortalShell.tsx))**:
  - Thêm tab **`Token AI & Dung lượng DB`** trong cổng Quản trị viên: đo chính xác Input/Output/Tổng Token từ `usageMetadata` của Google Gemini cho **toàn hệ thống** (Hôm nay / 7 ngày / Tổng) và chi tiết theo **từng tài khoản** + **từng tính năng AI** (`/api/exam-tutor`, `/api/tutor-companion`, `/api/ai-coach`, `/api/lookup`).
  - Đo chính xác **kích thước Database hiện tại** (toàn hệ thống so với hạn mức 5 GB Cloudflare D1 và dung lượng riêng của từng tài khoản) kèm theo dõi **biến động tăng/giảm (`+/- KB` trong 24h)** để Admin kiểm soát ngay khi dung lượng có dấu hiệu phình to.
- **Trải Nghiệm Học Kèm 1-1 Trên Đề LaTeX Tinh Gọn, Tự Nhiên ([`WordPaperEditor.tsx`](src/components/exam/WordPaperEditor.tsx), [`ExamStudio.tsx`](src/components/exam/ExamStudio.tsx))**:
  - Ngừng ghim/tô lên bản PDF gốc (PDF chỉ để tham khảo sạch sẽ), tập trung tương tác mượt mà trực tiếp trên bản **LaTeX**.
  - Gỡ sạch thanh vàng ghim/xóa dấu thừa, gỡ nhãn dán `✏️` rườm rà và bỏ thao tác tự kéo/giật khung hình ngoài ý muốn — thay bằng viền chỉ dẫn câu đang học tinh tế kết hợp khung chat 1-1 mạch lạc.
- **Giọng Giảng Trực Tiếp "Thầy Nói Riêng · Bảng Ghi Riêng" (1 Giọng Song Ngữ Việt – Anh Tự Nhiên) ([`/api/tutor-tts`](src/app/api/tutor-tts/route.ts), [`tutor-voices.ts`](src/lib/tutor-voices.ts), [`TeacherControlPanel.tsx`](src/components/exam/TeacherControlPanel.tsx))**:
  - Tách riêng nội dung ghi chi tiết trên bảng chat (`<reply>`) với lời giảng nói tự nhiên ngắn gọn 3–4 câu (`<voice>`): Thầy giảng thẳng vào trọng tâm và phát âm chuẩn các cụm từ tiếng Anh, **không đọc ê a lại dấu chấm hay toàn bộ bảng chat**.
  - Tích hợp sẵn **1 giọng song ngữ Việt – Anh tự nhiên nhất** mặc định (**`Andrew Multilingual`** — một giọng duy nhất nói mượt cả tiếng Việt lẫn tiếng Anh Mỹ chuẩn), kèm phòng **Nghe thử & Chọn giọng** ngay trong Cài đặt Thầy (`Andrew`, `Ava`, `Brian`, `Emma`, `Nam Minh`, `Hoài My`) và nút **`Nghe thầy giảng`** ngay dưới từng câu trả lời.

## [2.10.6] - 2026-12-23

- **Thiết Kế Lại Toàn Bộ Sơ Đồ Tư Duy Chuẩn Phong Cách XMind Web ([`XMindCanvas.tsx`](src/components/mindmap/XMindCanvas.tsx), [`xmind-layout.ts`](src/lib/xmind-layout.ts))**:
  - Thay thế hoàn toàn kiểu liệt kê phân loại cũ bằng **Canvas vô cực nền chấm lưới (Dot-grid) chuẩn XMind** cho cả **Sơ đồ Từ vựng ([`VocabMindMap.tsx`](src/components/wordlist/VocabMindMap.tsx))** và **Sơ đồ Lộ trình Luyện đề ([`ExamRoadmapMindMap.tsx`](src/components/exam/ExamRoadmapMindMap.tsx))**.
  - **2 chế độ bố cục chuyển 1 chạm**: **Cân bằng (XMind)** tỏa nhánh đều 2 bên Trái & Phải từ chủ đề trung tâm, và **Cây logic (Trái → Phải)** với đường cong Bézier hữu cơ phân màu theo từng nhánh lớn — đảm bảo tuyệt đối 0 chồng lấn thẻ.
  - **Tương tác đầy đủ như XMind Web**: Kéo nền để di chuyển tự do (Pan), `Ctrl + cuộn` hoặc nút `− / +` phóng to thu nhỏ (28%–200%), thu vừa màn hình, về chủ đề trung tâm, nút thu/mở từng nhánh (`−` / `+N`) ngay mép nút, chế độ **Toàn màn hình**, thẻ Chi tiết nổi (nghe phát âm / mở Flashcard / lưu đề / bắt đầu học kèm AI) và xuất 1 chạm ra **PNG 2x, SVG, Markdown (`.md`)**.

## [2.10.5] - 2026-12-23

- **Sửa Triệt Để 2 Lỗi Thực Tế Trong Phòng Luyện Đề AI (Ghim Sai Câu & Cắt Cụt Lời Giảng)**:
  - **Khoanh vùng ghim & tô sáng chuẩn xác 100% đúng câu hỏi đang hỏi ([`WordPaperEditor.tsx`](src/components/exam/WordPaperEditor.tsx), [`ExamStudio.tsx`](src/components/exam/ExamStudio.tsx), [`PdfExamViewer.tsx`](src/components/exam/PdfExamViewer.tsx))**: Khắc phục lỗi khi hỏi Câu 2 (hoặc câu bất kỳ có câu dẫn lặp giống Câu 1 như `"Listen to the four statements for..."`) bị bộ tìm kiếm toàn trang ghim nhầm lên Câu 1. Bộ tô sáng giờ khóa chặt theo `data-question-number` của đúng câu đang hỏi, tuyệt đối không nhảy sang câu khác, đồng thời tự động đồng bộ câu đang chọn khi học viên gõ số câu trong khung chat.
  - **Gỡ giới hạn cắt cụt 700 ký tự trên câu trả lời của Thầy Tấn Tài ([`exam-tutor/route.ts`](src/app/api/exam-tutor/route.ts), [`ExamStudio.tsx`](src/components/exam/ExamStudio.tsx))**: Khắc phục lỗi lời giảng bị cắt cụt giữa chừng (ví dụ dừng ở `(D) Some people are`) sau khi stream xong do `speak` action bị cắt ở 700 ký tự và ghi đè lên nội dung đầy đủ — nâng trần lên 8.000 ký tự và luôn ưu tiên hiển thị bản đầy đủ trọn vẹn 4 phương án A/B/C/D + chốt đáp án + mẹo tránh bẫy.

## [2.10.4] - 2026-12-23

- **Nâng Cấp Toàn Diện Gia Sư AI "Nghe Trực Tiếp Băng Audio · Nhìn Tranh Đề · Nắm Trọn Cơ Sở Dữ Liệu Học Viên"**:
  - Xây dựng bộ nạp tri thức đa phương thức phía máy chủ [`exam-knowledge.server.ts`](src/lib/exam-knowledge.server.ts) kết nối trực tiếp vào [`/api/exam-tutor`](src/app/api/exam-tutor/route.ts):
    - **Nghe trực tiếp file âm thanh MP3 gốc của mọi đề Listening**: Tự động khớp chính xác track câu hỏi/nhóm câu (ETS 2026 54 track, ETS 2019 162 track, YBM Vol 3 tách Part, IELTS Mindset) hoặc trích lát cắt MPEG Byte-Range chuẩn quanh đúng mốc thời gian/câu hỏi cho các file tổng 45 phút (ETS 2024, ETS 2022, ETS 2021, ETS 2020, Hackers, Sinagong, YBM) và đính kèm thẳng `audio/mpeg` cho Gemini nghe trực tiếp, chép nguyên văn Transcript A/B/C/D, dịch tiếng Việt và chốt đáp án 100%.
    - **Đọc trực tiếp toàn bộ nội dung đề LaTeX (làm sạch macro `\blank`) + Đáp án sách gốc + Ảnh chụp tranh Part 1**: Tự động nạp file `.tex` của đề đang làm (kể cả mọi câu hỏi học viên nhắc trong tin nhắn như "câu 27", "câu 32–34") và tự động đính kèm ảnh tranh Part 1 (`public/exam-images/*.jpg`) cho Gemini Vision quan sát trực tiếp.
    - **Nắm trọn cơ sở dữ liệu học viên (Cloudflare D1 + dữ liệu live trên máy)**: Tự động nạp toàn bộ từ vựng, thư mục từ vựng, độ thuộc, lịch sử luyện đề, sổ tay lỗi sai và kệ đề `Của tôi` vào ngữ cảnh Thầy Tấn Tài để trả lời chính xác mọi câu hỏi cá nhân hóa.
  - Tối ưu chuỗi model ưu tiên **`gemini-3.5-flash-lite`** (benchmark thực tế phản hồi ~2s–5s với âm thanh MP3) kèm cơ chế tự động cooldown key bị 429/401/403 và luân chuyển dự phòng liền mạch.
  - Vá triệt để lỗi xung đột prompt JSON vs Streaming trong [`exam-tutor/route.ts`](src/app/api/exam-tutor/route.ts) và nâng cấp bộ render Markdown trong khung chat [`ExamStudio.tsx`](src/components/exam/ExamStudio.tsx) (hiển thị đẹp tiêu đề `###`, danh sách `*`/`-` và vạch chia `---` thay vì hiện ký tự thô).
- **Tổng Rà Soát Chủ Động & Sửa Sạch Lỗi Thực Tế Trên Toàn Bộ Ứng Dụng**:
  - **Sửa lỗi tụt tổng thời lượng thanh Audio gộp (`41:26 → 23:40`)** trong [`unified-exam-audio.ts`](src/lib/unified-exam-audio.ts): bổ sung bộ ước lượng thời lượng theo từng Part TOEIC chuẩn cho 54 track ETS 2026 và đề tách 4 Part để thanh tua tổng luôn ổn định ~41–45 phút ngay khi track đầu ngắn 26s tải xong.
  - **Bổ sung IPA & Ví dụ tự động cho Từ điển tra nhanh ([`/api/lookup`](src/app/api/lookup/route.ts))**: duyệt toàn bộ mục từ `dictionaryapi.dev` và tự động làm giàu IPA US + ví dụ chuẩn TOEIC/IELTS + dịch tiếng Việt + nghĩa ngữ cảnh (ví dụ từ `resilient`, cụm động từ) khi từ điển mở thiếu dữ liệu.
  - **Gỡ sạch toàn bộ nút chết & thông báo cũ đòi học viên nhập API Key**:
    - Gỡ các nút `Nghe` / `Nghe Thầy nhận xét` không phản hồi trong [`InlineTeacherCoachButton.tsx`](src/components/exam/InlineTeacherCoachButton.tsx) và [`SpeakingWritingStudio.tsx`](src/components/exam/SpeakingWritingStudio.tsx); nối thật nút `Nghe câu hỏi` & `Nghe mẫu` tiếng Anh vào bộ đọc phát âm chuẩn.
    - Xóa sạch ô nhập `Gemini API Key` cũ trong [`ManualTranscriptModal.tsx`](src/components/dictation/ManualTranscriptModal.tsx) và 8 thông báo đòi học viên gắn key cá nhân trên các route AI (`/api/ai-coach`, `/api/tutor-companion`, `/api/tutor-stt`, `/api/youtube/transcript`) để học viên hoàn toàn dùng chung cụm Gemini Pro từ Admin.
  - **Đồng bộ giao diện Mobile & Desktop**: Đổi nhãn tab dưới Mobile từ `Thầy AI` → `Luyện Đề` ([`AppShell.tsx`](src/components/AppShell.tsx)), chuẩn hóa Dark Mode & bo góc `rounded-2xl` trên [`SpeakingWritingStudio.tsx`](src/components/exam/SpeakingWritingStudio.tsx), [`AddWordView.tsx`](src/components/AddWordView.tsx) và [`InlineAnswerDock.tsx`](src/components/exam/InlineAnswerDock.tsx), và vá lỗi test ngẫu nhiên chữ ký HMAC trong [`tests/auth-db.test.ts`](tests/auth-db.test.ts).

## [2.10.3] - 2026-12-23

- **Chuẩn Hóa Thiết Kế Thủ Công, Đồng Nhất Sáng/Tối & Xóa "Mùi AI" Toàn Hệ Thống**:
  - Đồng bộ 100% nút `Script` và `Đáp án` trên thanh Audio trong [`InlineAnswerDock.tsx`](src/components/exam/InlineAnswerDock.tsx) theo hệ biến CSS ngữ nghĩa (`var(--card)`, `var(--border)`, `var(--blue-text)`, `var(--green-text)`) — loại bỏ hoàn toàn vết chói trắng trong Chế độ Tối.
  - Thay thế loạt icon ngôi sao lấp lánh (`Sparkles`) mang cảm giác công cụ AI trên Trang chủ ([`HomeView.tsx`](src/components/HomeView.tsx)), Nghe YouTube ([`DictationView.tsx`](src/components/DictationView.tsx)), Từ Điển Cá Nhân ([`WordlistView.tsx`](src/components/WordlistView.tsx)), Luyện Đề ([`ExamView.tsx`](src/components/ExamView.tsx)), Phòng thi ([`ExamStudio.tsx`](src/components/exam/ExamStudio.tsx)) và Tiến Độ ([`ProgressView.tsx`](src/components/ProgressView.tsx)) bằng icon biên tập đúng ngữ nghĩa (`Layers`, `TrendingUp`, `BookOpen`, `Plus`, `Music`, `GraduationCap`).
  - Tinh gọn nhãn điều hướng & tiêu đề tự nhiên hơn (`Luyện Đề`, `Luyện Đề IELTS / TOEIC`, `Nghe Chép Chính Tả`, `Gia sư trực tuyến` / `Trực tuyến`), gỡ dải pill quảng cáo thừa trên đầu trang Nghe YouTube, sửa rớt chữ lẻ `"v5"` trên Trang chủ, và đồng nhất toàn bộ bo góc thẻ về `rounded-2xl`.

## [2.10.2] - 2026-12-23

- **Gộp Đồng Bộ Audio Nghe Thành 1 File Tổng Duy Nhất Cho Mọi Đề Thi (`Unified Single-Timeline Audio Player`)**:
  - Ra mắt bộ gộp luồng âm thanh [`unified-exam-audio.ts`](src/lib/unified-exam-audio.ts) và nâng cấp toàn diện thanh nghe trong [`InlineAnswerDock.tsx`](src/components/exam/InlineAnswerDock.tsx): tự động gom các đề có hàng chục file tách câu/tách Part (như **ETS TOEIC 2026 54 track**, **ETS 2019 162 track**, **YBM Vol 3 24 track**, **IELTS Mindset 20–75 clip**) thành **đúng 1 thanh Audio tổng liên tục duy nhất cho mỗi Đề** (`00:00 → ~45:00`), gỡ sạch dropdown `1/54`, `2/54` rối mắt.
  - Hỗ trợ **kéo thanh tua tự do trên toàn bộ thời lượng đề**, nút tua nhanh **`-10s` / `+10s`**, tốc độ `0.85x–1.25x`, tắt/bật tiếng, **tải đệm trước đoạn kế tiếp không khựng (gapless pre-buffering)** và tương thích chuẩn Chế độ Sáng/Tối.

## [2.10.1] - 2026-12-23

- **Tăng Cường Bảo Mật Toàn Hệ Thống (Security Hardening)**:
  - Khóa xác thực phiên đăng nhập (`requireAuthenticatedUser`) cho toàn bộ **9 API AI & tài nguyên** (`/api/exam-tutor`, `/api/tutor-companion`, `/api/ai-coach`, `/api/translate`, `/api/tutor-stt`, `/api/youtube/transcript`, `/api/tts`, `/api/drive-media`, `/api/lookup`) — ngăn triệt để người lạ gọi API chưa đăng nhập làm hao hụt cụm Gemini Pro API Keys dùng chung hoặc lấy tài nguyên đề thi.
  - Tự động **thu hồi ngay toàn bộ phiên đăng nhập cũ** khi Admin đổi/đặt lại mật khẩu tài khoản nhờ dấu vân tay phiên `pv` (password version) trong [`auth-db.server.ts`](src/lib/auth-db.server.ts) & [`auth-session.server.ts`](src/lib/auth-session.server.ts).
  - Bổ sung lớp bảo vệ chống **CSRF đa tầng (`Origin` / `Sec-Fetch-Site`)** cho toàn bộ request ghi dữ liệu (`POST/PUT/PATCH/DELETE`), chặn giả mạo header IP (`X-Forwarded-For`) khi không có reverse-proxy tin cậy, bổ sung khóa brute-force độc lập theo từng `username`, và giới hạn bộ nhớ `MAX_LOGIN_RATE_KEYS = 5000`.
  - Gỡ bỏ `database_id` hạ tầng thật khỏi [`cloudflare/d1-worker/wrangler.toml`](cloudflare/d1-worker/wrangler.toml) và ẩn hoàn toàn chuỗi ví dụ mật khẩu/key trong tài liệu công khai.
- **Kiến Trúc Auto-Update Cho Repo Mã Nguồn `Private` (`WORDNEST-releases` Public Release Mirror)**:
  - Nâng cấp [`build.yml`](.github/workflows/build.yml), [`package.json`](package.json), [`electron/main.js`](electron/main.js), [`updates/route.ts`](src/app/api/updates/route.ts) và [`exam-updates/route.ts`](src/app/api/exam-updates/route.ts) để tự động đăng & tải bản cài đặt + `exams-manifest.json` từ repo phân phối công khai **`ngphatdat1311/WORDNEST-releases`** (có fallback mượt về repo gốc) — cho phép chuyển toàn bộ repo mã nguồn `WORDNEST` sang **`Private`** mà tính năng tự cập nhật 1 chạm vẫn hoạt động 100%.

## [2.10.0] - 2026-12-23

- **Thư Viện Đề `Thư viện chung` ↔ `Của tôi` & Sơ Đồ Lộ Trình Đề (Exam Roadmap Mind Map)**:
  - Nâng cấp [`ExamView.tsx`](src/components/ExamView.tsx) với thanh chuyển 3 khu vực gọn gàng: **`Thư viện chung`**, **`Của tôi (N)`**, và **`Lộ trình Mind Map`**.
  - Bổ sung nút **`Lưu` / `Đã lưu`** trên từng đầu sách để học viên kéo bộ đề muốn cày về kệ **`Của tôi`** riêng biệt — tự động lưu và đồng bộ riêng theo từng tài khoản lên **Cloudflare D1** (`savedExamIds` trong [`useWordNestStore.ts`](src/store/useWordNestStore.ts) & [`sync-merge.ts`](src/lib/sync-merge.ts)).
  - Ra mắt **`Sơ đồ Lộ Trình Đề`** ([`ExamRoadmapMindMap.tsx`](src/components/exam/ExamRoadmapMindMap.tsx)): phân chặng khoa học theo cấp độ (**TOEIC 300 → 550+ → 750+ → 850+ → 950+** và **IELTS Band 4.0 → 5.0 → 6.5 → 7.5+**), hiển thị điểm số đã luyện, bấm chọn nhanh để lưu về `Của tôi`, vào thẳng `Học kèm AI` / `Thi thử`, và **xuất ảnh sơ đồ lộ trình (SVG)**.
- **Sơ Đồ Tư Duy Từ Vựng (`Vocab Mind Map`) & Tối Ưu Học Từ Vựng Khoa Học**:
  - Ra mắt chế độ **`Sơ đồ tư duy`** ([`VocabMindMap.tsx`](src/components/wordlist/VocabMindMap.tsx)) trong [`WordlistView.tsx`](src/components/WordlistView.tsx) — hoạt động cho cả **1 thư mục riêng lẻ** lẫn **toàn bộ kho từ vựng**, hỗ trợ 3 cách gom nhóm nhận thức (**Theo Thư mục**, **Theo Độ thuộc SRS**, **Theo Loại từ POS**), thu gọn nhánh, phóng to/thu nhỏ (`65%–150%`), bấm vào từng từ để nghe phát âm + xem thẻ học nhanh, và xuất 1 chạm sang **PNG (2x)**, **SVG**, **Markdown**.
  - Bổ sung thanh tiến độ 3 tầng độ thuộc (**Mới · Đang ôn SRS · Đã thuộc**) có lọc 1 chạm và chế độ **Gợi nhớ chủ động (`Che nghĩa tự ôn` — Active Recall)** giúp tự nhẩm nghĩa trước khi chạm lật xem & nghe phát âm.
- **Rà Soát & Chuẩn Hóa Giao Diện Học Online (Light/Dark Mode & Mobile Ergonomics)**:
  - Chuẩn hóa toàn bộ màu badge trạng thái trên [`ExamView.tsx`](src/components/ExamView.tsx), [`ExamRoadmapMindMap.tsx`](src/components/exam/ExamRoadmapMindMap.tsx) và [`HomeView.tsx`](src/components/HomeView.tsx) bằng biến CSS ngữ nghĩa (`var(--green-soft)`, `var(--blue-soft)`, `var(--gold-soft)`), đảm bảo độ tương phản WCAG AA sắc nét trên cả Chế độ Sáng lẫn Chế độ Tối và không tràn khung trên điện thoại.

## [2.9.0] - 2026-12-23

- **Cụm Gemini Pro API Key Dùng Chung & Tự Động Xoay Vòng (Shared Multi-Key Pool trên Cloudflare D1)**:
  - Triển khai kho quản lý nhiều Gemini API Key dùng chung ([`gemini-key-pool.server.ts`](src/lib/gemini-key-pool.server.ts)) lưu bảo mật trên **Cloudflare D1** (`ai_keys`, tuyệt đối không ghi key vào Git), tự động xoay vòng chia tải (round-robin) và tự động chuyển dự phòng cho toàn bộ 6 API AI (`exam-tutor`, `tutor-companion`, `ai-coach`, `translate`, `tutor-stt`, `youtube/transcript`).
  - Bổ sung tab **`Gemini AI Keys`** ngay trong **WordNest Admin Portal** ([`AdminPortalShell.tsx`](src/components/AdminPortalShell.tsx)): xem danh sách key đã che bảo mật (`AQ.xxxx••••xxxx`), thêm/bật-tắt/xóa key, và bấm **`Kiểm tra toàn bộ Key`** test live trực tiếp với Google Gemini (hiển thị trạng thái xanh/vàng/đỏ kèm độ trễ `ms`).
- **Tối Giản Tuyệt Đối Giao Diện Học Viên (Zero AI Setup)**:
  - Gỡ toàn bộ nút **`Cài đặt AI`** và ô nhập API Key khỏi giao diện học viên (`ExamView`, `ExamStudio`, `ProgressView`) để học viên mở app lên là tập trung 100% vào việc học.

## [2.8.9] - 2026-12-23

- **Kiểm Định Toàn Diện Hệ Thống (Đề LaTeX · AI · Giao Diện · Cloudflare D1)**:
  - Đồng bộ chuẩn xác tổng số bộ đề (`totalExams: 59`) trong [`exam-catalog-version.ts`](src/lib/exam-catalog-version.ts) và [`exams-manifest.json`](public/exams-manifest.json) (`v2026.12.23-4`), khớp 100% với **59/59 bộ đề LaTeX**, **49/51 đề TOEIC có đáp án sách gốc (4.900 câu)**, **26/26 đề Listening đủ 6/6 ảnh Part 1 thật** và **29/29 đề nghe đủ Audio**.
  - Dọn sạch cảnh báo React Hook dependency tại [`AppShell.tsx`](src/components/AppShell.tsx) và xác thực toàn diện trên môi trường live: Gemini AI Tutor (`Hỏi Thầy`), Speaking Companion (`0` rò rỉ `<en>`), bảo vệ XSS `/api/lookup`, Cloudflare D1 (`wordnest-db` APAC), phân quyền RBAC (`403`), và giao diện Sáng/Tối cả Desktop & Mobile.

## [2.8.8] - 2026-12-23

- **Tách Riêng 100% Cổng Quản Trị Hệ Thống (`WordNest Admin Portal`) Khỏi Giao Diện Học Tập**:
  - Tài khoản `admin` giờ là tài khoản vận hành hệ thống chuẩn — khi đăng nhập sẽ vào thẳng **WordNest Admin Portal** ([`AdminPortalShell.tsx`](src/components/AdminPortalShell.tsx)) với thanh điều hướng riêng biệt, hoàn toàn không hiện giao diện học tập, không hiện thanh bên Flashcard/Quiz/Game, không bật Onboarding học viên và không ghi rác vào tiến độ học.
  - Bổ sung API kiểm tra sức khỏe hệ thống trực tiếp ([`/api/admin/system-health`](src/app/api/admin/system-health/route.ts)): đo độ trễ thực tế kết nối **Cloudflare D1**, trạng thái động cơ **Gemini AI**, tình trạng kho **59 bộ đề & 49 đáp án sách**, và thông số máy chủ (`Node.js` / `RAM`).
  - Chia 4 khu vực quản trị gọn gàng: **Tổng quan & Hệ thống**, **Tài khoản**, **Dữ liệu Database**, **Cloudflare D1 & Nhật ký**.
- **Tinh Chỉnh Giao Diện Khởi Động & Đăng Nhập Tự Nhiên, Chuyên Nghiệp**:
  - Gỡ hoàn toàn nút `Bỏ qua` khỏi màn hình khởi động (`SplashIntro` tự hòa tan mượt sau ~2.1s) và gỡ nút `Xem lại intro` thừa khỏi màn hình Đăng nhập.
  - Đổi gợi ý ô đăng nhập thành `"Nhập tên đăng nhập"` kín đáo, ẩn lệnh terminal setup khi đã kết nối Cloudflare D1 thật.

## [2.8.7] - 2026-12-23

- **Ghi Nhớ Đăng Nhập 90 Ngày (`Remember Me`)**:
  - Bổ sung tùy chọn **`Ghi nhớ đăng nhập (90 ngày)`** (mặc định bật) ngay trên màn hình Đăng nhập: khi bật sẽ cấp cookie `HttpOnly` bền vững 90 ngày và nhớ sẵn tên đăng nhập; khi tắt (máy dùng chung) sẽ dùng session cookie tự đăng xuất khi đóng ứng dụng/trình duyệt.
- **Tự Động Giữ Nguyên & Đồng Bộ 100% Dữ Liệu Cũ Khi Nâng Cấp Phiên Bản (Zero-Data-Loss Migration)**:
  - Khi người dùng đang xài bản cũ (v2.8.5 trở xuống) cập nhật lên bản mới và đăng nhập tài khoản do Admin cấp lần đầu:
    - Màn hình Đăng nhập tự nhận diện dữ liệu cũ trên máy (từ vựng, lịch sử đề thi, bài nghe, streak) và hiển thị thông báo xanh **`✓ Giữ nguyên dữ liệu bản cũ trên máy`**.
    - Ngay khi đăng nhập thành công, hệ thống gộp an toàn (không bao giờ ghi đè mất dữ liệu cũ) và **đẩy ngay toàn bộ dữ liệu cũ lên Cloudflare D1 / Database** để đồng bộ sang thiết bị khác và hiển thị tức thì trong trang `Quản trị DB`.

## [2.8.6] - 2026-12-23

- **Cổng Đăng Nhập Nội Bộ Khóa Cứng (Không Đăng Ký Công Khai) & Đồng Bộ Tiến Độ Đa Thiết Bị**:
  - Khóa cứng toàn bộ ứng dụng bằng màn hình **Đăng nhập WordNest** ([`LoginGate.tsx`](src/components/LoginGate.tsx)) — tuyệt đối không có nút Đăng ký công khai, chỉ đăng nhập bằng tài khoản do Admin cấp (`admin`, `hocvien1`, `hocvien2`, `hocvien3`).
  - Bảo mật chuẩn sản xuất: băm mật khẩu `scrypt` có muối ngẫu nhiên, phiên cookie `HttpOnly` ký HMAC-SHA256, chống dò mật khẩu (rate limit), phân quyền RBAC nghiêm ngặt (học viên gọi API Admin nhận `HTTP 403`) và tự động đồng bộ tiến độ học theo từng tài khoản.
- **Trang Quản Trị Database & Tài Khoản Dành Riêng Cho Admin (`Quản trị DB`)**:
  - Bảng điều khiển chuyên biệt chỉ hiển thị với tài khoản `admin`: thống kê hệ thống (số tài khoản, tổng từ vựng, số bài thi, dung lượng DB), cấp/sửa/đổi mật khẩu/khóa/xóa học viên, **Trình xem & chỉnh sửa JSON Database trực tiếp** (tải/nạp/reset từng học viên + sao lưu toàn DB 1 bấm), và **Nhật ký hoạt động (Audit Log)**.
  - **Hỗ trợ song song 2 chế độ lưu trữ**: chạy ngay bằng **Local DB** (`data/wordnest-auth-db.json`) không cần cấu hình, và tự chuyển sang **Cloudflare D1 + Worker (5GB miễn phí vĩnh viễn, không ngủ đông)** qua gói triển khai sẵn tại `cloudflare/d1-worker/` chỉ với 2 biến môi trường.
- **Hiệu Ứng Mở Ứng Dụng Dạng Video Motion/SVG (`SplashIntro`)**:
  - Hiệu ứng mở màn siêu nhẹ 100% vector SVG + Framer Motion (mở trang sách WordNest, nảy mầm lá xanh, tiêu đề serif & thanh ánh sáng vàng) sắc nét mọi tỷ lệ màn hình trên cả **Điện thoại dọc (390px)** và **Máy tính ngang (1440px)**, tự phát 1 lần mỗi phiên mở app, kèm nút **Bỏ qua** và **Xem lại intro**.

## [2.8.5] - 2026-12-23

- **Tích Hợp Toàn Bộ 4.900 Đáp Án Chính Thức Từ Sách Gốc (49/51 Bộ Đề TOEIC = 96.1%)**:
  - Trích xuất 100% từ bảng đáp án chính thức của nhà xuất bản trong kho tài liệu Google Drive (tuyệt đối không dùng đáp án AI tự đoán): **ETS 2024** (LC + RC Test 1–10), **ETS 2022** (LC + RC), **ETS 2021** (LC + RC), **ETS 2020** (RC + đủ 10 đề LC Test 1–10), **ETS 2019** (LC + RC), **Sinagong 850 & 950** (Test 1–6 LC & Test 7–12 RC), **Hackers Practical 2023–2025**, **Hackers 1000 Book 2** (LC + RC), **Hackers 1000 Book 3** (LC + RC Test 1, 7, 10 khớp 100% từng câu `.tex`), **YBM Vol 1–3** (đủ LC + RC) và **YBM 550 / 650 / 750 LC**.
  - Khi bấm **Nộp bài**, hệ thống tự chấm điểm thật, tô xanh câu đúng / đỏ câu sai kèm đáp án đúng của sách gốc và lưu vào Lịch sử thi.
- **Hiển Thị Rõ Huy Hiệu Trạng Thái Ngay Ngoài Danh Sách Đề (`ExamView`)**:
  - Mọi thẻ đề trên kệ sách đều gắn huy hiệu rõ ràng: **`✓ Đáp án sách`** (xanh lá) cho 49 đề đã có key chính thức, **`Chưa có đáp án`** (cam nhẹ) cho đề chưa có key gốc (`ETS 2026 LC/RC` và `8 đề IELTS`), và **`Chưa nạp LaTeX`** nếu thiếu đề chuẩn LaTeX (hiện 59/59 đề đã nạp đủ LaTeX).
  - Bổ sung bộ đếm gọn trên thanh tiêu đề (`59 đề · 49 có đáp án sách`) và bài kiểm định tự động khóa toàn vẹn 49/49 bảng đáp án.
- **Tăng Cường Ổn Định & Bảo Mật Từ Đợt Rà Soát Live**:
  - Dọn sạch hoàn toàn thẻ XML `<en>` trong `SpeakingWritingStudio` và `/api/tutor-companion`.
  - Chặn đầu vào chứa ký tự HTML/XSS (`< > { } [ ] ; = \`) tại `/api/lookup` với mã `HTTP 400`.

## [2.8.4] - 2026-12-23

- **Khôi Phục 100% Động Cơ Gemini AI Thật (Dòng Gemini 3.5 + Khóa `AQ.` & `AIza`)**:
  - Sửa triệt để lỗi rơi về Offline khi dùng API Key mới từ Google AI Studio (`AQ....` và `AIza...`): thống nhất endpoint chuẩn `generativelanguage.googleapis.com/v1beta`, cập nhật chuỗi model live thực tế (`gemini-flash-lite-latest` ~1–2s cho nhánh nhanh ⚡ Flash và `gemini-3.5-flash` cho nhánh phân tích sâu 🧠 Pro), và lọc sạch `part.thought === true` trên toàn bộ 6 API AI (`exam-tutor`, `ai-coach`, `tutor-companion`, `tutor-stt`, `translate`, `youtube/transcript`).
  - Tự động định tuyến ⚡ Flash ↔ 🧠 Pro mặc định (không thêm nút rườm rà), bổ sung ô dán API Key & hướng dẫn 3 bước ngay trong app (xóa sạch nhãn "Antigravity" trên giao diện).
- **Tách 2 Cột & Chuẩn Hóa Triệt Để 31 Bộ Đề `.tex` Bị Trộn OCR**:
  - Tách sạch toàn bộ câu hỏi bị dính 2 cột trái–phải trên 31 bộ đề TOEIC Reading & Listening (`ETS 2026 RC/LC`, `ETS 2019–2024`, `YBM Vol 1–3`, `Hackers`, `Sinagong`), khôi phục đủ 100% câu hỏi bị gộp, loại bỏ hoàn toàn tình trạng 8 nút đáp án `(A)–(D)` trùng lặp và trùng đoạn `Directions:`, kèm test tự động khóa lỗi lâu dài.
- **Tối Ưu Giao Diện Kệ Sách Luyện Đề, Phòng Thi & Chat Thầy Tấn Tài**:
  - Chuyển Thư viện đề thi sang dạng **liệt kê kệ sách 1 hàng/bộ đề** với ảnh bìa lớn `92×126px` sắc nét không cắt chữ, loại bỏ hoàn toàn khoảng hở lệch giữa các thẻ.
  - Gỡ sạch nút trùng lặp trong Phòng Thi (`Đề chuẩn/PDF` hàng 2, `</>.tex`, 2 nút `Script`), render chuẩn định dạng `*chữ nghiêng*` trong khung chat, rút gọn chip gợi ý không bị cắt chữ và tối ưu thanh công cụ Mobile.
- **Tối Ưu CI/CD GitHub Actions**:
  - Cho phép `macos-latest` `continue-on-error` khi runner Apple của GitHub quá tải để không làm gián đoạn việc xuất bản bản cài Windows & Linux.

## [2.8.2] - 2026-12-23

- **Hoàn Thiện Đủ 100% (26/26) Đề TOEIC Listening Có Đủ 6/6 Ảnh Tranh Part 1 Thật**:
  - Trích xuất trực tiếp từ PDF gốc trên Google Drive và nhúng đủ **58 ảnh tranh Part 1** còn thiếu vào 11 bộ đề (`toeic-ybm-650-lc`, `toeic-ybm-vol2-lc`, `toeic-ets-2020-p2` → `p10`), kèm kiểm định tự động trong `exam-catalog-integrity.test.ts` (100% ảnh tồn tại trên đĩa).
- **Gộp Thẻ Đáp Án `(A)–(D)` Bấm Trực Tiếp & Dọn Sạch Placeholder Part 1–2**:
  - Ẩn hoàn toàn dòng chữ thừa `(A) Statement A ...` / `(A) Response A ...` trên Part 1–2 (`WordPaperEditor`).
  - Ở Part 3–7 và TOEIC/IELTS Reading, tự động trích xuất văn bản `(A)–(D)` từ LaTeX đưa thẳng vào **4 thẻ chọn 2 cột bấm trực tiếp vào chữ** (hỗ trợ chuột phải / `Shift+Click` gạch loại thẳng lên chữ đáp án, không còn lặp 2 tầng).
- **Nâng Cấp Trình Phát Audio Nối Tiếp & Chat Offline Thầy Tấn Tài**:
  - Lọc gọn `ETS TOEIC 2026 LC` thành đúng **54 track nối tiếp của Test 1** (`T01 · 1/54` → `54/54`), bổ sung nút **`‹` / `›`**, nhãn **`1/54 · Nối tiếp`** và cơ chế tự động phát track kế tiếp (`autoPlayNextRef`) mượt 100%.
  - Nâng cấp Thầy Tấn Tài ở chế độ Offline: trả lời đầy đủ cấu trúc đề thi & chiến thuật phân bổ thời gian cho TOEIC LC / TOEIC RC / IELTS Academic, bỏ câu nói sai *"2 vị trí thầy vừa gạch"*, và hướng dẫn rõ cách bấm nút `🟠 Offline` gắn Gemini API Key để bật AI hội thoại tự do.
- **Tối Ưu Tỷ Lệ Khung Hình Chuẩn Công Thái Học Phòng Thi & Phím Tắt Zoom Desktop**:
  - Nới rộng trang đề LaTeX `760px → 940px`, ảnh Part 1 `460px → 580px`, cỡ chữ đề mặc định `16px → 17px`, chữ khung chat Thầy Tấn Tài `12px → 14px`, nút chọn đáp án to rõ hơn.
  - Bật phím tắt **`Ctrl +` / `Ctrl -` / `Ctrl 0`** phóng to/thu nhỏ toàn ứng dụng Electron Desktop trên Windows & Linux.

## [2.8.1] - 2026-12-22

- **Khôi Phục Toàn Diện Phòng Luyện Đề, Kho 59 Bộ Đề LaTeX & `PdfExamViewer`**:
  - **Hiển thị đầy đủ 100% đáp án `(A)/(B)/(C)/(D)` trên toàn bộ kho đề LaTeX**: Khắc phục lỗi cắt trắng văn bản lựa chọn ở `WordPaperEditor`, gỡ cờ `isCustomPdf: true` khỏi đề thư viện (ẩn nút dàn trang AI trái quy chuẩn, bật lại chế độ đồng hành chủ động của Thầy Tấn Tài), và hiển thị trạng thái nộp bài trung thực khi đề chưa có key tự chấm.
  - **Tái chuẩn hóa tài nguyên đề thi**: Gỡ sạch **473** watermark (`Qriosity`/`Discord`/`Zalo`), khử **414** câu trùng lặp, xóa 3 tệp `.txt` rác (`314 KB`), lọc sạch lời giải tiếng Hàn khỏi transcript YBM, nén **15/15** ảnh bìa về `< 25 KB`, bổ sung đủ ảnh bìa `100%` và đồng bộ `qSpec` khớp `100%` với số câu trong `.tex`.
  - **Nâng cấp `PdfExamViewer`, Thang điểm ETS/IELTS & Mock Mode**: Lazy-index text layer từ trang 9..N giúp bôi đen mượt trên sách 300+ trang, thêm nút **Thử lại** khi tải Drive lỗi, ẩn tuyệt đối `Script`/`Đáp án` ở chế độ Thi thử (`Mock`), chống rò rỉ audio khi đổi track, áp dụng bảng quy đổi phi tuyến chuẩn ETS (Listening `/495`, Reading `/495`) & tách bảng Band IELTS Listening vs Reading, và hỗ trợ tiền tệ `$50–$75` + danh sách lồng nhau trong `\begin{exambox}`.
- **Nâng Cấp AI Thầy Tấn Tài, Tuân Thủ 100% `AGENTS.md` & Chuẩn Hóa Động Cơ Học Tập**:
  - **Xóa điểm mù `76.2%` đề thi**: Cửa sổ ngữ cảnh `extractQuestionWindowFromLatex` giúp Thầy Tấn Tài luôn nhìn thấy 100% câu đang làm (kể cả Q195–200), gửi song song cả thân câu hỏi lẫn transcript Listening, tối ưu prompt bỏ xung đột JSON/`<en>` và bật `thinkingBudget: 0` cho chế độ nhanh.
  - **Sửa lỗi cắt chuỗi tiếng Việt chế độ Offline & chấm IELTS Writing/Speaking**: Không còn băm câu hỏi tiếng Việt thành chuỗi rác; ép `estimatedBand` theo trung bình 4 tiêu chí chuẩn IELTS.
  - **Gỡ sạch TTS thầy & route gen đề theo `AGENTS.md`**: Xóa `/api/tutor-tts`, `/api/exam-pdf-scan`, `/api/exam-latex-typeset`, `vieneu-tts-server.py`, `PdfExamImportModal.tsx`, `ResourceLibrarySection.tsx`.
  - **Sửa thuật toán lõi FSRS v5, Sync Merge, IME Guard, Dictation & CEFR**: Chống lạm phát stability trong ngày, chống từ "Frankenstein" sau reset tiến độ, sửa Unikey `"thís" → "this"`, che từ Unicode (`café`), tối ưu `evaluateShadowing` và phân loại CEFR từ ghép/trạng từ `-ly`.
- **Chống Mất Dữ Liệu, Bảo Mật, Electron Desktop, PWA Offline & WCAG 2.1 AA**:
  - **Bảo vệ dữ liệu tuyệt đối**: Chặn `secret-store` xóa `wordnest-secrets.enc` khi update/setup vault; đồng bộ đa tab qua `BroadcastChannel` (hết ghi đè mất từ); tự cách ly & phục hồi khi `localStorage` hỏng JSON; chuẩn hóa phòng vệ slice khi hydrate; khóa race condition refresh token Supabase trong `navigator.locks`; sửa lỗi `||` nuốt auto-sync.
  - **Vá 5 lỗ hổng bảo mật**: Khóa `ELECTRON_DEV_URL` chỉ cho loopback ở dev; chặn giả mạo `cf-connecting-ip`/`cf-ray` vượt rate-limit & IPv6 lỗi `::::`; dùng `Object.hasOwn` cho allowlist Drive; khóa đích `X-WordNest-Token` & xóa port-scanning oracle; chặn URL ảnh `//...` trong LaTeX.
  - **Gia cố Desktop, PWA Offline & Tối ưu Bundle**: Giải phóng `SingleInstanceLock` trước khi relaunch bản macOS mới & dọn `mac-stage-*`; thêm `runtimeKeyReady` và giới hạn `unlockDirAndFiles` chỉ trên `*.wnbak`; tách `4.589` dòng `ALLOWED_DRIVE_MEDIA` sang server-only; nén `favicon.ico` (`364 KB → 2 KB`); tách `<ExamCountdownTimer />`; request coalescing cho `/api/lookup`; cache toàn bộ tài nguyên phòng thi trong `/sw.js` (tắt SW trên Electron).
  - **Hoàn thiện UI/UX & WCAG 2.1 AA**: Nâng cấp **203** token màu chữ Dark Mode đạt chuẩn tương phản AA, xóa tràn ngang `+384px` tại `1024×768`, nâng kích thước vùng chạm mobile, nối `Quiz`/`Spelling` vào FSRS v5, và mở rộng kiểm thử tự động lên **133/133 unit tests** + **8/8 Playwright E2E** xanh 100%.

## [2.8.0] - 2026-12-22

- **Kho 60 Bộ Đề Thi Thật Chuẩn LaTeX Tĩnh, Ảnh Bìa Sách Thật & Ảnh Tranh Part 1 Trực Tiếp Trên Đề**:
  - **100% (60/60) đề thi có sẵn bản LaTeX chuẩn (`public/exams-latex/*.tex`) — vào là làm bài ngay (`< 15ms`)**: Tích hợp trọn bộ đề thật **ETS TOEIC 2019–2026 (LC & RC)**, **YBM Vol 1–3 & 550/650/750**, **Hackers Practical 2023–2025 & Hackers 1000**, **Sinagong 850/950**, **Complete IELTS 5.0–7.5**, **Mindset for IELTS Foundation / 1 / 2 / 3**. Tách riêng từng Test (`Test 1` → `Test 10` cho ETS 2024 RC, ETS 2020 LC, Hackers 1000 Vol 3) và gom gọn theo đầu sách kèm **31 ảnh bìa sách thật** (`public/exam-covers/`), xóa hoàn toàn nút "Mở Drive" ngoài.
  - **Hỗ trợ `\includegraphics` & Nhúng sẵn 92 bức ảnh thật TOEIC Part 1 (`public/exam-images/`)**: Cắt sát viền từng pixel và nhúng trực tiếp vào 16 bộ đề Listening để học sinh nhìn tranh chọn đáp án ngay trên đề LaTeX.
  - **Audio phát liền mạch + Nạp sẵn 13 bộ Transcript Listening theo mốc giờ (`public/exams-transcripts/*.json`)**: Audio MP3 phát liên tục 1 lèo qua HTTP Range 206 (`/api/drive-media`); khi đang phát tới bất kỳ mốc giờ nào (VD: `14:30`), **Thầy Tấn Tài** lập tức nắm chính xác đoạn thoại đang phát.
  - **Hệ thống Cập nhật Kho Đề (Admin) tách độc lập với Cập nhật App (`/api/exam-updates`, `public/exams-manifest.json`, `AGENTS.md`, `docs/EXAM_INTEGRATION_GUIDE.md`)**: Tự động kiểm tra và báo banner *"Có Bộ Đề Mới"* độc lập với phiên bản ứng dụng.
- **Thầy Tấn Tài Kèm 1-1 Chuyên Sâu, Giao Diện Gọn Thoáng & Hiệu Năng 60fps**:
  - **Kèm 1-1 chuyên sâu cùng Thầy Tấn Tài**: Khung chat toàn chiều cao bên phải đề thi, gạch chân đỏ lượn sóng bẫy + tô vàng dẫn chứng trực tiếp trên cả Word (LaTeX) và PDF (kể cả cụm đục lỗ TOEIC), bỏ hoàn toàn giọng nói TTS gây phiền của thầy, dùng giọng **Google Translate TTS chuẩn** cho tra từ vựng (`/api/tts`) và tăng tốc tra từ `/api/lookup`.
  - **Phòng luyện IELTS Speaking & Writing 1-1 ([`SpeakingWritingStudio.tsx`](src/components/exam/SpeakingWritingStudio.tsx))**: Hỗ trợ thu âm trả lời qua Micro chấm 4 tiêu chí IELTS Speaking & Writing 1-1.
  - **Tối ưu bố cục, Cuộn PDF 60fps & RAM siêu nhẹ (`~14 MB` JS Heap)**: Gộp công tắc `LaTeX | PDF` lên thanh tiêu đề, thu gọn thanh Audio thành đúng 1 dòng (`45px`), đưa thanh chọn đáp án PDF lên trên cùng chống bấm nhầm Taskbar, khóa cuộn độc lập (`overscroll-contain`), loại bỏ vẽ lại 4x canvas thừa khi cuộn PDF (`renderedKeyRef` + `requestAnimationFrame` + `content-visibility: auto`).
  - **Bảo vệ toàn vẹn dữ liệu Cloud Sync, Két sao lưu & Electron Desktop**: Bảo toàn 100% `examHistory`, `examMistakes`, `teacherSettings`, gia cố sidecar & PWA offline, kiểm thử vượt qua **125/125 unit tests** (32 suites) và **0 lỗi Console/TypeScript/ESLint**.

## [2.7.2] - 2026-12-18

- **Nâng cấp toàn diện Phòng Luyện Đề IELTS & TOEIC (Word · LaTeX Paper + Bản PDF gốc + Kho 60 Bộ Đề & Tài Liệu + Giọng VieNeu-TTS 48kHz)**:
  - **Trang đề chuẩn LaTeX thao tác như Microsoft Word + Chuyển PDF/Bản Scan sang LaTeX ([`WordPaperEditor.tsx`](src/components/exam/WordPaperEditor.tsx), [`latex-exam.ts`](src/lib/latex-exam.ts), [`/api/exam-latex-typeset`](src/app/api/exam-latex-typeset/route.ts), [`PdfExamViewer.tsx`](src/components/exam/PdfExamViewer.tsx))**: Hiển thị đề thi chuẩn LaTeX sắc nét kèm nút chuyển 1 chạm sang bản PDF gốc (`pdfjs-dist` + worker offline, hỗ trợ phóng to `Ctrl + Cuộn chuột`, kéo trượt `Space + Kéo`, quét OCR bản scan qua `/api/exam-pdf-scan`). Bôi đen chữ trên đề để tô sáng 4 màu, in đậm (`Ctrl+B`), gạch chân (`Ctrl+U`), gạch ngang, gắn ghi chú bên lề, tra từ SRS và tải/sửa mã nguồn `.tex`.
  - **Toàn màn hình & Phiếu trả lời thiết kế lại dễ tick ([`ExamStudio.tsx`](src/components/exam/ExamStudio.tsx))**: Tự động ẩn thanh bên trái kèm nút **Toàn màn hình** và thanh chia đôi kéo thả ở giữa. Phiếu trả lời phân nhóm rõ theo từng Part với nút chọn lớn (`TRUE / FALSE / NOT GIVEN`, `A / B / C / D` hỗ trợ phím tắt `A-D`, `T/F/N` và `Gạch loại`).
  - **Giọng đọc song ngữ VieNeu-TTS v3 Turbo 48kHz & Trò chuyện 1-1 tự nhiên với Thầy Huy ([`scripts/vieneu-tts-server.py`](scripts/vieneu-tts-server.py), [`/api/tutor-tts`](src/app/api/tutor-tts/route.ts), [`TeacherControlPanel.tsx`](src/components/exam/TeacherControlPanel.tsx))**: Tích hợp trực tiếp engine mã nguồn mở **VieNeu-TTS v3 Turbo (48kHz ONNX CPU)** với 25 giọng có sẵn + hỗ trợ nạp file giọng mẫu 3–8 giây offline và dự phòng tự động bằng 1 giọng Edge Neural Multilingual đồng nhất; Thầy Huy theo dõi trực tiếp mọi nét tô, in đậm, gạch chân, ghi chú & đáp án gạch loại trên bàn học để đối thoại 2 chiều tự nhiên kèm `replyChips`.
  - **Kho 60 Bộ Đề & Tài Liệu TOEIC – IELTS chuẩn ([`exam-resource-library.ts`](src/lib/exam-resource-library.ts), [`ResourceLibrarySection.tsx`](src/components/exam/ResourceLibrarySection.tsx))**: Tích hợp trọn bộ tài liệu **ETS 2019–2026**, **Sinagong 850/950**, **Hackers Practical 2023–2025 & 1000**, **YBM Vol 1–3 & 550/650/750**, sách tự học TOEIC LR/SW, 12 bộ từ vựng, 6 sách ngữ pháp Cambridge/Oxford, 6 bộ **Complete / Mindset for IELTS**, kèm lộ trình tự học từ 0 → 700+ và nút **Nạp PDF** trực tiếp vào phòng thi Word · LaTeX.

## [2.7.1] - 2026-12-18

- **Sửa triệt để lỗi `pkexec must be setuid root` khi tự cập nhật 1 chạm `.deb` trên Linux (Electron 43+)**:
  - Electron 43+ kích hoạt cờ nhân Linux `PR_SET_NO_NEW_PRIVS=1` trên tiến trình chính khiến việc gọi trực tiếp `pkexec` bị nhân Linux tước quyền `setuid root`.
  - Cập nhật [`installLinuxDebPackage`](electron/self-updater.js) tự động phát hiện `NoNewPrivs: 1` (hoặc lỗi `pkexec must be setuid root`) và chạy `pkexec` qua phiên người dùng `systemd-run --user --wait --pipe --collect` (`NoNewPrivs: 0`), giữ nguyên xác minh toàn vẹn **SHA-256** bên trong ranh giới `root` và hộp thoại mật khẩu Polkit chuẩn của Ubuntu/Debian.

## [2.7.0] - 2026-12-18

- **Ra mắt Phòng Luyện Đề IELTS & TOEIC kèm Giáo viên AI Trực Tiếp (WordNest Exam Studio)**:
  - **Luyện đề song song IELTS Academic & TOEIC LR ([`ExamView.tsx`](src/components/ExamView.tsx), [`ExamStudio.tsx`](src/components/exam/ExamStudio.tsx), [`exam-catalog.ts`](src/lib/exam-catalog.ts))**: Tích hợp sẵn 2 bộ đề mẫu chuẩn (*IELTS Academic Reading* 10 câu TFNG/MCQ/Summary Gap Fill + *TOEIC LR Intensive* 12 câu Part 5/6/7 Double Passage) với giao diện Split-Pane chuẩn thi máy tính, bút Highlight 4 màu, gạch loại trừ đáp án, cắm cờ xem lại, đồng hồ đếm ngược, quy đổi **Band IELTS (0.0–9.0)** / **TOEIC (10–990)**, Sổ tay lỗi sai theo kỹ năng và lưu 1-click từ đắt giá vào kho **Flashcard FSRS v5**.
  - **Mô hình Giáo viên AI tương tác trực tiếp & Thao tác lên đề thi ([`TeacherAvatar.tsx`](src/components/exam/TeacherAvatar.tsx), [`AnnotatedText.tsx`](src/components/exam/AnnotatedText.tsx))**: 3 nhân vật giáo viên (**Cô Mai**, **Thầy Minh**, **Giám khảo Alex**) với eye-tracking theo câu đang giảng, chớp mắt & thở tự nhiên, Lip-Sync khớp sóng âm thời gian thực, di chuyển thông minh kèm tia laser chỉ thẳng dẫn chứng, tự tay tô sáng, gạch chân lượn sóng từ bẫy, gạch bỏ đáp án nhiễu, khoanh đáp án đúng và mở **Bảng công thức lý thuyết** ngay trên đề.
  - **Giáo viên đồng hành xuyên suốt & Bảng Cài Đặt 4 cấp độ chống làm phiền ([`TeacherControlPanel.tsx`](src/components/exam/TeacherControlPanel.tsx))**: Tự tùy chỉnh 4 mức chủ động (*Im lặng tuyệt đối* · *Chỉ nói khi em hỏi* · *Nhắc nhẹ tinh tế* · *Kèm sát 1-1 xuyên suốt*), phương pháp sư phạm (*Gợi mở Socratic* vs *Giải thích thẳng*), tốc độ giọng, vị trí mô hình và tắt tiếng 1 chạm.
  - **Giọng nói Song ngữ Việt–Anh tự nhiên ([`bilingual-speech.ts`](src/lib/bilingual-speech.ts), [`/api/tutor-tts`](src/app/api/tutor-tts/route.ts))**: Tự động tách cụm tiếng Việt & tiếng Anh (`<en>...</en>`) phát bằng **Microsoft Edge Neural TTS** miễn phí (kèm preload mượt, phân tích RMS lip-sync và Micro nói hỏi trực tiếp có ngắt lời tự nhiên).
  - **Tích hợp Antigravity Local & Trình kiểm tra kết nối tự động ([`electron/ai-tutor-bridge.js`](electron/ai-tutor-bridge.js), [`scripts/antigravity-tutor-bridge.py`](scripts/antigravity-tutor-bridge.py), [`AntigravityConnectionModal.tsx`](src/components/exam/AntigravityConnectionModal.tsx))**: Tự kiểm tra trạng thái cài đặt & đo độ trễ Antigravity Local (SDK/CLI/Bridge), hỗ trợ tự khởi động cầu nối read-only an toàn trên Desktop, chọn hồ sơ **⚡ Tốc độ trong lúc làm bài** vs **🧠 Chuyên sâu**, kèm dự phòng mượt qua Local LLM / Gemini Fast / Offline Smart Coach (114/114 unit tests, 6/6 Playwright E2E).

## [2.6.6] - 2026-12-18

- **Gia cố bảo mật toàn diện (Electron Desktop, Két sao lưu, Chrome Extension & Backend API)**:
  - **Chống TOCTOU & kiểm định gốc cho Tự cập nhật 1 chạm ([`electron/self-updater.js`](electron/self-updater.js), [`electron/main.js`](electron/main.js))**: Dời thư mục staging sang vùng riêng `userData/updates` (`0o700`), xác minh lại **SHA-256 / SHA-512** bên trong ranh giới đặc quyền (`pkexec` / `osascript`), chặn hạ cấp phiên bản (downgrade) và chặn `/AppTranslocation/` trên macOS.
  - **Nâng cấp Két sao lưu lên định dạng `WNBK2` + Mã hóa bí mật qua OS Keychain ([`electron/backup-vault.js`](electron/backup-vault.js), [`electron/secret-store.js`](electron/secret-store.js))**: Bật xác thực header AES-256-GCM AAD, xoay vòng DEK mới mỗi lần đổi mật khẩu, loại bỏ chế độ lưu khóa plaintext `mode: 'local'`, khóa quyền chỉ chủ sở hữu (`0o400`/`0o500`/`0o600`), và tách tự động `accessToken`/`refreshToken`/`geminiApiKey` sang tệp mã hóa `safeStorage` riêng trên Desktop.
  - **Bảo vệ Chrome Extension & Lưu trữ bền vững ([`extension/`](extension/), [`electron/durable-storage.js`](electron/durable-storage.js))**: Khóa domain cụ thể thay wildcard `*.vercel.app`, thêm Closed Shadow DOM + `e.isTrusted` + write-ahead queue, vá race condition `removeSafe` và thêm `fsync` thư mục cha trên POSIX.
  - **Gia cố API & CSP ([`src/lib/server-cache.ts`](src/lib/server-cache.ts), [`next.config.ts`](next.config.ts))**: Validate IPv4/IPv6 cho rate-limiter, trả HTTP `400` khi client gửi `x-gemini-key` sai định dạng, chặn đầu độc cache dịch AI, kiểm tra magic bytes âm thanh `/api/tts`, thêm `Content-Security-Policy` và vá lỗ hổng phụ thuộc `tar`.
- **Nâng cao độ chính xác Thuật toán, Cloud Sync & Đường ống YouTube/AI**:
  - **Sửa lỗi `metaSource` cắt phụ đề AI ở phút `02:02` & hoàn thiện NDJSON stream ([`src/app/api/youtube/transcript/route.ts`](src/app/api/youtube/transcript/route.ts), [`src/lib/transcript-stream.ts`](src/lib/transcript-stream.ts))**: Nhận diện chính xác lỗi HTTP `400 API_KEY_INVALID` của Gemini, hủy tác vụ nền ngay khi client ngắt kết nối và giữ ngân sách deadline trong `maxDuration`.
  - **Chuẩn hóa FSRS v5, Dictation NFD, Shadowing LCS & Vietsub $O(N+M)$ ([`src/lib/srs.ts`](src/lib/srs.ts), [`src/lib/dictation-engine.ts`](src/lib/dictation-engine.ts), [`src/lib/vietsub-align.ts`](src/lib/vietsub-align.ts))**: Sửa công thức ôn trong ngày `Again`/interval ngắn của FSRS v5, hỗ trợ từ mượn có dấu (`café`, `résumé`) trong nghe chép, nâng cấp chấm Shadowing lên quy hoạch động LCS tối ưu, và tăng tốc canh dòng Vietsub từ $O(N \times M)$ xuống $O(N + M)$.
  - **Đồng bộ Cloud Sync an toàn tuyệt đối ([`src/lib/sync-coordinator.ts`](src/lib/sync-coordinator.ts), [`src/lib/cloud-sync.ts`](src/lib/cloud-sync.ts), [`src/lib/sync-merge.ts`](src/lib/sync-merge.ts))**: Tuần tự hóa bằng mutex + `navigator.locks` chống thu hồi refresh token, không đăng xuất oan khi rớt mạng tạm thời, cấm hạ cấp im lặng sang bảng `wordnest_sync`, và bảo toàn bản sửa bài nghe qua `DictationLesson.updatedAt`.
- **Hiệu năng 60fps, PWA Offline & Chuẩn trợ năng WCAG 2.1 AA**:
  - Triệt tiêu over-subscription ở [`AppShell.tsx`](src/components/AppShell.tsx), tách & ảo hóa danh sách câu thoại cho video dài ([`TranscriptOutlineDrawer.tsx`](src/components/dictation/TranscriptOutlineDrawer.tsx), [`ManualTranscriptModal.tsx`](src/components/dictation/ManualTranscriptModal.tsx)), dừng timer 60ms khi tạm dừng video, tối ưu 60fps zero-allocation cho Không Chiến Từ Vựng ([`AirCombatView.tsx`](src/components/AirCombatView.tsx), [`air-combat-renderer.ts`](src/components/game/air-combat-renderer.ts)).
  - Sửa vi phạm `event.waitUntil()` & chuẩn hóa cache offline trong [`public/sw.js`](public/sw.js), gỡ bẫy bàn phím `Tab` toàn cục, bổ sung Focus Trap + Scroll Lock dùng chung cho 100% hộp thoại ([`use-focus-trap.ts`](src/lib/use-focus-trap.ts)), nâng tương phản màu chuẩn WCAG AA và tôn trọng `prefers-reduced-motion`.
  - Mở rộng ESLint phủ toàn bộ `electron/`, `extension/`, `scripts/` và bổ sung cổng kiểm tra khớp phiên bản + E2E trong CI/CD (109/109 unit tests, 6/6 Playwright E2E).

## [2.6.5] - 2026-12-14

- **Sửa triệt để lỗi phụ đề tiếng Anh bị rác (`pou dou dou...`), lỗi cắt JSON & lệch mốc thời gian AI trên video dài**:
  - **Chặn 100% phụ đề tự động ASR nhận diện nhầm ngôn ngữ của YouTube**: Siết chặt [`pickFallbackNonEnglishTrack`](src/lib/vietsub-align.ts) chỉ chấp nhận phụ đề dịch **thủ công** (tuyệt đối không dịch lại track tự động `ja:asr`, `de:asr`, `pl:asr`, `hi:asr` từ YouTube gây ra chuỗi vô nghĩa như *"pou dou dou n base is my blog ender ender to do do do"*), đồng thời bổ sung bộ lọc [`isGibberishOrSparseTranscript`](src/lib/vietsub-align.ts) tự động phát hiện phụ đề lắp bắp / thưa câu (`< 22 từ/phút` trên video dài) để chuyển thẳng sang AI nghe trực tiếp.
  - **Chuẩn hóa cấu trúc JSON (`responseSchema`) & mốc thời gian `MM:SS` cho AI Multimodal**: Nâng cấp [`transcribeYoutubeWithGemini`](src/app/api/youtube/transcript/route.ts) dùng lược đồ JSON nghiêm ngặt + `maxOutputTokens: 16384` + định dạng thời gian `"MM:SS"` (kèm bộ phân tích [`parseAiTimestampSec`](src/lib/vietsub-align.ts)) và ưu tiên **`gemini-flash-lite-latest`**, triệt tiêu hoàn toàn lỗi JSON gãy cú pháp ở video 4–15 phút và lỗi lệch `+40 giây` qua mốc phút (`01:15` bị ghi nhầm thành `115s`).
  - **Cải tiến trực tiếp trong Studio luyện nghe ([`DictationPlayerStudio.tsx`](src/components/dictation/DictationPlayerStudio.tsx) & [`DictationView.tsx`](src/components/DictationView.tsx))**:
    - Thêm nút **"AI nghe lại"** ngay trên thanh công cụ Studio và thanh cảnh báo 1 chạm **"AI nghe lại video ngay"** khi mở lại bài cũ từng bị dính phụ đề rác YouTube.
    - Nâng cấp cả 2 nút **Phụ đề Full** và **AI nghe lại** lên thanh tiến trình trực tiếp (`%`, từng bước, đồng hồ giây, nút **Hủy**).
    - Tự động bỏ qua cache cũ bị hỏng khi người dùng dán lại link YouTube đã từng tải lỗi trước đây.

## [2.6.4] - 2026-12-14

- **Tăng tốc gấp 7–10 lần bóc phụ đề YouTube & Thêm thanh tiến trình trực tiếp (Real-Time Streaming Progress Bar)**:
  - **Thanh tiến trình trực tiếp theo từng bước (`0% → 100%`) + đồng hồ giây + nút Hủy**: Bổ sung chế độ stream NDJSON (`?stream=1`) ở [`/api/youtube/transcript`](src/app/api/youtube/transcript/route.ts) và [`DictationView.tsx`](src/components/DictationView.tsx) hiển thị rõ từng giai đoạn (*Đang kết nối YouTube* → *Tìm phụ đề Anh/Việt* → *AI đang nghe trực tiếp âm thanh* → *Hoàn tất*) thay vì xoay tròn vô định.
  - **Tăng tốc AI nghe video không phụ đề từ ~26–50s xuống còn ~3.6–4s**: Đảo thứ tự ưu tiên model multimodal nhanh nhất (**`gemini-3.5-flash-lite`** → **`gemini-flash-lite-latest`** → `gemini-flash-latest`), giảm timeout chặt `22s` và loại bỏ vòng tự thử lại kép 2×55s ở frontend.
  - **Chặn phụ đề ASR rác & ngắt sớm Google CAPTCHA `429`**: Thêm [`isUsableCaptionSet`](src/lib/vietsub-align.ts) loại bỏ phụ đề nhận diện nhầm ngôn ngữ (như video tiếng Anh bị YouTube gắn nhầm `de` chỉ có 1 dòng rác), bỏ qua bước cào `WatchPage` thừa khi Innertube đã xác nhận không có sub Anh, và ngắt ngay khi `tlang=en` gặp `429 Sorry...` để chuyển thẳng sang AI trong 0.3 giây.

## [2.6.3] - 2026-12-10

- **Hỗ trợ dịch & luyện nghe MỌI video YouTube — kể cả video KHÔNG có phụ đề (Universal 5-Layer YouTube Engine)**:
  - **Tầng 1 (Mở rộng trích xuất phụ đề YouTube)**: Chạy song song 3 client **`ANDROID` + `ANDROID_VR` + `IOS`** (khắc phục lỗi video Shorts / nhạc / video mới bị chặn PO Token gây tình trạng *"link được link không"*).
  - **Tầng 2 (Cứu video chỉ có phụ đề ngôn ngữ khác)**: Tự động chuyển ngữ sang tiếng Anh qua `tlang=en` của YouTube khi video chỉ có phụ đề tiếng Việt/Nhật/Hàn/Pháp... (giữ nguyên Vietsub gốc nếu nguồn là tiếng Việt).
  - **Tầng 3 (AI nghe trực tiếp âm thanh video KHÔNG phụ đề — Gemini Multimodal)**: Khi video YouTube hoàn toàn không có phụ đề (CC), tự động gọi **Gemini `gemini-flash-latest`** nghe trực tiếp âm thanh video và tạo trọn bộ câu tiếng Anh đúng mốc thời gian **kèm Vietsub ngữ cảnh** trong 1 lần (hỗ trợ video dài bằng cửa sổ 15 phút đầu an toàn, có nút tạo bằng AI + ô nhập key miễn phí ngay trong Studio).
  - **Nâng cấp toàn bộ model AI lên alias mới nhất (`gemini-flash-latest` / `gemini-flash-lite-latest` / `gemini-3.5-flash-lite`)** cho cả 3 API `/api/youtube/transcript`, `/api/translate`, và `/api/ai-coach` (khắc phục lỗi Google ngừng `gemini-2.5-flash` trả 404).
- **Xóa sạch biểu tượng `exec` màu đen thừa trên thanh Dock macOS**:
  - Sửa [`electron/main.js`](electron/main.js) chạy máy chủ nội bộ qua **`WordNest Helper.app`** (đã có cờ ẩn nền `LSUIElement = true`) thay vì file chạy chính `WordNest`, triệt tiêu hoàn toàn icon terminal `exec` thứ 2 xuất hiện cạnh WordNest trên Dock macOS.

## [2.6.2] - 2026-12-09

- **Gia cố bảo mật Fail-Closed cho Tự cập nhật 1 chạm**:
  - Siết chặt kiểm định toàn vẹn trong [`electron/main.js`](electron/main.js): nếu không lấy được mã kiểm tra `SHA-256` / `SHA-512` của tệp cập nhật, tự hủy cài đặt tự động và dọn tệp tạm thay vì bỏ qua bước xác thực.
  - Giữ hiển thị nhãn nhắc `Có bản mới` trên thanh bên/header trong [`UpdateNoticeModal.tsx`](src/components/UpdateNoticeModal.tsx) ngay cả khi gặp lỗi mạng giữa lúc tải để người dùng mở lại và thử lại ngay.
- **Tối ưu hủy request sớm cho API Vietsub & Phụ đề YouTube**:
  - Kết hợp `AbortSignal.any([request.signal, AbortSignal.timeout(...)])` trên mọi lời gọi mạng trong [`src/app/api/translate/route.ts`](src/app/api/translate/route.ts) và [`src/app/api/youtube/transcript/route.ts`](src/app/api/youtube/transcript/route.ts) để giải phóng tài nguyên ngay khi người dùng chuyển bài hoặc đóng tab.
- **Cập nhật tài liệu kỹ thuật & Hướng dẫn tải**:
  - Đồng bộ [`README.md`](README.md) và [`CLAUDE.md`](CLAUDE.md) lên chuẩn `v2.6.2` (18 bài nghe chuẩn, Vietsub 4 tầng, tự cập nhật 1 chạm 3 OS, 97 unit tests).

## [2.6.1] - 2026-12-09

- **Tự cập nhật 1 chạm ngay trong ứng dụng cho cả 3 hệ điều hành (Universal 0-Cost In-App Self-Updater)**:
  - **Windows (`.exe` NSIS)**: Bật chế độ cài ngầm `quitAndInstall(true, true)` (`/S`) kết hợp tải vi sai `.blockmap` — bấm **"Cài đặt ngay"** để app tự tải phần thay đổi, tự cài ngầm không cần bấm Next và tự mở lại ngay vào bản mới.
  - **Linux `.deb` (Ubuntu/Debian)**: Bổ sung cơ chế tự tải gói `.deb` trực tiếp ngay trong [`UpdateNoticeModal`](src/components/UpdateNoticeModal.tsx) (kèm thanh tiến độ `%` và kiểm định toàn vẹn **SHA-256**), gọi `pkexec apt-get install -y` (chỉ cần nhập 1 lần mật khẩu hệ thống, giữ nguyên app nếu bấm Hủy) và tự khởi động lại WordNest — song song với tự cập nhật `.AppImage`.
  - **macOS (Universal chưa ký, 0đ)**: Bổ sung động cơ tự tải gói `.zip` ngay trong app, kiểm định toàn vẹn **SHA-256 / SHA-512**, giải nén bằng `ditto` và thay thế nguyên tử `WordNest.app` + tự khởi động lại (không cần mở trình duyệt hay kéo thả `.dmg`, tránh dính `com.apple.quarantine`).
  - Bổ sung mô-đun [`electron/self-updater.js`](electron/self-updater.js) kèm bộ kiểm thử đơn vị [`tests/self-updater.test.ts`](tests/self-updater.test.ts) và trạng thái `Đang cài đặt` trực quan trong hộp thoại cập nhật.

## [2.6.0] - 2026-12-09

- **Hộp thoại Cập nhật trực quan ngay trong ứng dụng (In-App Update Modal & What's New)**:
  - Khi có bất kỳ phiên bản mới nào trên GitHub Releases, phiên bản người dùng đang chạy tự động hiển thị hộp thoại [`UpdateNoticeModal`](src/components/UpdateNoticeModal.tsx) **liệt kê đầy đủ mọi cập nhật sắp tới**, kèm thanh tiến độ tải trực tiếp (`%`, MB, tốc độ) và nút **"Cài đặt ngay"** 1 chạm (tự xả dữ liệu an toàn + chụp snapshot trước khi cài & khởi động lại trên Windows `.exe`/Linux `.AppImage`, hoặc mở tải trực tiếp trên macOS `.dmg`/Linux `.deb`/Web).
  - Nếu bấm *"Để sau"*, tự thu gọn thành nhãn nhắc nhẹ `Có bản mới vX.Y.Z` ngay trên thanh bên/header để mở lại bất cứ lúc nào; CI tự động chạy [`scripts/extract-changelog.mjs`](scripts/extract-changelog.mjs) đính đúng mục `CHANGELOG.md` vào GitHub Release khi đẩy tag.
- **Động cơ dịch Vietsub YouTube 4 Tầng Có Ngữ Cảnh (Context-Aware Vietsub Pipeline)**:
  - **Tầng 0 ([`src/lib/vietsub-align.ts`](src/lib/vietsub-align.ts), [`src/app/api/youtube/transcript/route.ts`](src/app/api/youtube/transcript/route.ts))**: Làm sạch chuẩn xác HTML/XML entities (giữ nguyên `<`/`>`, bỏ `\u200B`, nhãn sân khấu/người nói, câu ASR lặp) và ngắt câu mềm theo khoảng nghỉ & ranh giới mệnh đề thay vì cắt ngang hông ở phụ đề tự động ASR.
  - **Tầng 1 (Phụ đề Việt gốc YouTube)**: Tự động tải song song track `vi` thủ công khi video có sẵn, căn khớp theo độ giao thời gian và kiểm định đồng bộ chống lệch intro bumper (như TED Talks).
  - **Tầng 2 & 3 ([`src/app/api/translate/route.ts`](src/app/api/translate/route.ts))**: Đảo **Google Translate NMT** lên #1 thay cho MyMemory khớp mờ; bổ sung `POST /api/translate` dịch theo lô tối đa 15 câu kèm chủ đề video & ngữ cảnh câu trước bằng **Gemini AI** hoặc **Google NMT đa dòng**; hạ MyMemory xuống dự phòng cuối có kiểm định chặt `responseStatus === 200` & `match >= 0.65`.
  - **Tầng 4 ([`src/lib/vietsub-cache.ts`](src/lib/vietsub-cache.ts), [`DictationPlayerStudio.tsx`](src/components/dictation/DictationPlayerStudio.tsx))**: Prefetch ngầm 12 câu (0ms khi chuyển câu), lưu đệm bền vững vào IndexedDB riêng, hiển thị nhãn nguồn dịch (`Vietsub YouTube` / `AI ngữ cảnh` / `Google Dịch` / `Đã chỉnh tay`), nút **"Dịch AI"** và chỉnh sửa bản dịch tại chỗ.
- **Bổ sung bài nghe tuyển chọn & Nâng cấp Bảo mật Electron**:
  - Thêm bài hát tiếng Anh kinh điển **Ed Sheeran – Thinking Out Loud** (`curated-ed-sheeran-thinking-out-loud`, 34 câu chuẩn) thế chỗ bài tiếng Tây Ban Nha cũ và chuẩn hóa nhãn giọng `UK` / `NHS Every Mind Matters` cho `curated-healthy-lifestyle`.
  - Nâng cấp **Electron `43.9.2`** cùng các gói phụ thuộc (vá 12 CVE High của Electron + Critical `cross-spawn`), bật `sandbox: true`, `webviewTag: false`, `app.setAppUserModelId('com.wordnest.app')` và `icon.ico` trên Windows.
- **Đồng bộ & Tương thích Đa Nền Tảng (Windows · macOS · Linux · iOS/Android PWA)**:
  - Bổ sung menu chuột phải (*Hoàn tác / Làm lại / Cắt / Sao chép / Dán / Chọn tất cả*) trên cả 3 hệ điều hành Desktop, menu `View`/`Window` cho macOS, phím tắt Zoom (`Ctrl+`/`Ctrl-`/`Ctrl+0`) & Toàn màn hình (`F11`) cho Windows/Linux, `StartupWMClass` cho Linux GNOME/KDE/Wayland và bảo vệ kiến trúc Linux `arm64` khi kiểm tra cập nhật.
  - Tinh chỉnh phát âm Safari/iOS WebKit trong [`src/lib/speech.ts`](src/lib/speech.ts) (phân biệt `AbortError`/`NotAllowedError`, gọi đồng bộ WebSpeech giữ chuỗi thao tác) và giữ đúng tỷ lệ khung hình `1100×620` cho canvas game [`AirCombatView.tsx`](src/components/AirCombatView.tsx).

## [2.5.0] - 2026-12-02

- **Tổng kiểm toán & nâng cấp toàn diện độ ổn định, bảo mật, lưu trữ và trải nghiệm học tập (94 tệp, 77 unit tests + 6 bộ E2E Playwright)**:
  - **Core Logic, FSRS v5 & Đồng bộ 2 chiều**:
    - Sửa chính xác công thức FSRS v5 (`prevD` cho tăng trưởng & quên, chặn bùng nổ `srsStability` khi ôn nhiều lần trong ngày), chuẩn hóa `getEffectiveStreakCount` đồng nhất trên toàn ứng dụng và khử lỗi `NaN`/ISO date.
    - Nâng cấp [`src/lib/sync-merge.ts`](src/lib/sync-merge.ts) và [`src/lib/cloud-sync.ts`](src/lib/cloud-sync.ts): hỗ trợ deletion tombstones 30 ngày (từ, thư mục, bài nghe), tự remap `folderIds` khi gộp thư mục trùng tên, dọn `trash`/`deletedItems` cũ khi khôi phục, và bảo toàn tuyệt đối refresh token xoay vòng một lần của Supabase ngay cả khi mạng lỗi hoặc người dùng đang học.
    - Cải thiện [`src/lib/storage-adapter.ts`](src/lib/storage-adapter.ts): lưu audio MP3 cá nhân bền vững trong IndexedDB (`audio_blobs`), xử lý an toàn `onblocked` tránh ghi đè dữ liệu thật bằng `DEFAULT_WORDS`, và loại bỏ hoàn toàn URL `blob:` chết khỏi JSON/localStorage.
    - Nâng cấp [`src/lib/vietnamese-ime-guard.ts`](src/lib/vietnamese-ime-guard.ts), [`src/lib/dictation-engine.ts`](src/lib/dictation-engine.ts), [`src/lib/cefr.ts`](src/lib/cefr.ts) & [`src/lib/server-cache.ts`](src/lib/server-cache.ts): hỗ trợ NFD macOS/Safari, `neưs`/`revieư`/`(ưord)`, loanword có dấu (`café.`), chống crash prototype key (`constructor`), ưu tiên tách gốc CVC gấp đôi phụ âm (`running → run`, `stopped → stop`) và phân loại CEFR chính xác cho từ có dấu & cụm từ.
  - **API & PWA**:
    - Vá toàn bộ Route Handlers (`/api/ai-coach`, `/api/lookup`, `/api/translate`, `/api/tts`, `/api/youtube/transcript`): chống crash JSON rỗng, chặn vượt giới hạn 500 ký tự MyMemory + decode HTML entities, chống SSRF caption URL, giới hạn bộ nhớ rate-limiter, gắn `request.signal` hủy request kịp thời, và tối ưu Service Worker (`public/sw.js` chỉ cache HTTP `200`, thêm đầy đủ PWA icons & favicon).
  - **Giao diện Studio & Luyện tập**:
    - Sửa dứt điểm Auto-Loop & auto-focus trong [`DictationPlayerStudio.tsx`](src/components/dictation/DictationPlayerStudio.tsx), giữ nguyên timestamp SRT khi sửa transcript thủ công, thêm nút *Thử lại* dịch Việt, cải thiện thanh sticky mobile & hiển thị trạng thái nạp audio cục bộ.
    - Khắc phục kẹt loading AI Coach & âm thanh cũ trong [`WordLookupPopover.tsx`](src/components/WordLookupPopover.tsx); sửa lịch sử Back/Forward chuẩn xác trong [`AppShell.tsx`](src/components/AppShell.tsx).
    - Nâng cấp [`SpellingView.tsx`](src/components/SpellingView.tsx) (giữ tiền tố đúng khi bấm Gợi ý, bấm chọn từng ô chữ + caret rõ, phím `Enter` chuyển từ), [`FlashcardView.tsx`](src/components/FlashcardView.tsx) (chống lật nhầm sau swipe, chống lặp audio), [`QuizView.tsx`](src/components/QuizView.tsx) (cô lập phím tắt khi mở modal, lọc trùng nghĩa), [`AirCombatView.tsx`](src/components/AirCombatView.tsx) (vẽ lại Canvas khi resize lúc Pause, khử trùng nghĩa nút chạm), [`ShadowingPanel.tsx`](src/components/ShadowingPanel.tsx) (cô lập chunk từng phiên ghi âm) và tương phản Dark Mode đạt chuẩn WCAG AA.
  - **Electron Desktop, Chrome Extension & CI/CD**:
    - Khóa chặt bảo mật IPC fail-closed trong [`electron/main.js`](electron/main.js), đồng bộ hàng đợi Extension qua cờ `rendererExtensionReady`, reset bộ đếm crash sau 30s ổn định và tạo pre-update snapshot cả khi cài lúc thoát.
    - Nâng cấp [`electron/durable-storage.js`](electron/durable-storage.js) (tombstone `.deleted`, chống TOCTOU, không để payload lỗi hủy payload hợp lệ) và [`electron/backup-vault.js`](electron/backup-vault.js) (chặn chọn thư mục hệ thống/cha/symlink/`userDataDir`, ghi nguyên tử file ngày `.wnbak`, chỉ tính rate-limit khi sai mật khẩu).
    - Đồng bộ xóa từ qua hàng đợi `REMOVE_WORD` trong Chrome Extension, thu hẹp quyền GitHub Actions workflow (`contents: read` mặc định, chỉ cấp `write` ở job `release`), bổ sung tệp `LICENSE` MIT và cập nhật đầy đủ `README.md`, `CLAUDE.md`.

## [2.4.4] - 2026-12-01

- **Sửa triệt để lỗi "Lỗi kết nối khi lấy phụ đề YouTube" & tối ưu chuẩn xác thời điểm câu phụ đề**:
  - Loại bỏ client `TVHTML5_SIMPLY_EMBEDDED_PLAYER` đã bị YouTube khai tử; chạy song song **ANDROID + IOS + oEmbed** (`maxDuration = 30s`) và tự động chuyển tầng tải nội dung phụ đề qua cả **ANDROID → IOS → WatchPage** nếu 1 nguồn trả rỗng.
  - Chuẩn hóa mốc thời gian kết thúc cho phụ đề tự động ASR (khắc phục lỗi câu trước tràn sang câu sau 3–4 giây).
  - Thêm tự động thử lại (auto-retry) + gửi sạch ID video (`11` ký tự thay vì URL playlist dài) trong [`DictationView.tsx`](src/components/DictationView.tsx) và tự động hồi sinh máy chủ nội bộ trên đúng cổng trong [`electron/main.js`](electron/main.js) sau khi máy tính ngủ đông (sleep/wake).

## [2.4.3] - 2026-11-27

- **Sửa dứt điểm lỗi bấm loa phát âm không ra tiếng trên cả 3 hệ điều hành & Web**:
  - Xây dựng API phát âm MP3 chuẩn giọng bản ngữ [`/api/tts`](src/app/api/tts/route.ts) với 3 nguồn dự phòng tự động + bộ nhớ đệm LRU 24 giờ (phát lại tức thì `< 2ms`), giải quyết triệt để lỗi Electron/Linux/Chromium không có sẵn giọng `speechSynthesis`.
  - Nâng cấp [`src/lib/speech.ts`](src/lib/speech.ts) phát trực tiếp đồng bộ ngay trong cú click (tương thích 100% Windows, macOS, Linux, Safari/iOS), giữ đúng tốc độ phát chậm/nhanh (`playbackRate`), tự hủy âm cũ không bị chồng tiếng, và tự chuyển mượt sang Web Speech API đã vá lỗi khi mất mạng.
  - Bật `autoplay-policy: no-user-gesture-required` trong [`electron/main.js`](electron/main.js) để chế độ tự phát âm Flashcard và Không Chiến hoạt động ổn định 100%.

## [2.4.2] - 2026-11-27

- **Nâng cấp lưu trữ chống mất dữ liệu tuyệt đối khi cập nhật ứng dụng (Zero-Data-Loss Update Engine)**:
  - **Hàng đợi ghi tuần tự + `fsync` + bản sao bóng `.prev`** ([`electron/durable-storage.js`](electron/durable-storage.js)): Triệt tiêu hoàn toàn nguy cơ tranh chấp file `.tmp` khi thêm nhiều từ liên tiếp và tự động phục hồi (self-healing) nếu file chính bị gián đoạn do tắt máy đột ngột.
  - **Xả đồng bộ trước khi thoát / cập nhật (`beforeunload` + `flushAll` + `pre-update` snapshot + xả két `.wnbak`)**: Đảm bảo kể cả từ vựng vừa thêm trước khi bấm *"Cập nhật & Khởi động lại"* 10 mili-giây cũng được ghi chắc xuống đĩa và tạo bản chụp dự phòng `pre-update-v*` trước khi cài bản mới.
  - **Khóa bảo vệ thư mục dữ liệu Windows NSIS (`deleteAppDataOnUninstall: false`)** và **gộp sâu (deep-merge) Zustand** giúp mọi nâng cấp qua nhiều phiên bản giữ nguyên 100% từ vựng, tiến độ nghe, chuỗi Streak và lịch FSRS v5.

## [2.4.1] - 2026-11-27

- **Hoàn thiện khóa chống xóa NTFS trên Windows (`icacls` dùng universal SID `*S-1-1-0:(DE,DC)` + `attrib +R`)**:
  - Sửa cú pháp `icacls` chuẩn Microsoft trên mọi ngôn ngữ Windows & mọi loại tài khoản (Local, Microsoft Account, AzureAD, CI runner), hỗ trợ gỡ khóa đệ quy `/remove:d *S-1-1-0 /T /C /Q` tức thì khi nhập đúng mật khẩu.
  - Bổ sung cơ chế ghi dự phòng khi Windows Defender quét đồng thời lúc sao lưu liên tục.

## [2.4.0] - 2026-11-27

- **Két Sao Lưu Tự Động Liên Tục Chống Xóa Bằng Mật Khẩu (Protected Auto-Backup Vault — `.wnbak`)**:
  - Cho phép chọn bất kỳ thư mục nào trên máy (mặc định `Documents/WordNest-Backup`) để **tự động sao lưu liên tục** sau mỗi 1,5 giây khi học và khi thoát ứng dụng.
  - Định dạng `.wnbak` nén **Gzip cấp độ 9** siêu nhẹ (giảm >75% dung lượng, chỉ vài chục KB, tự xoay vòng 7 ngày) kết hợp **mã hóa AES-256-GCM** kèm khóa bọc bằng mật khẩu (`scrypt`) — mang sang máy mới vẫn khôi phục được chỉ bằng mật khẩu.
  - **Khóa chống xóa ở cấp hệ điều hành** trên cả 3 OS (`icacls /deny (D,DC)` + `attrib +R` trên Windows, `chflags uchg` trên macOS, khóa quyền thư mục `0555` + file `0444` trên Linux) — ngăn xóa nhầm file backup nếu không nhập đúng mật khẩu mở khóa trong tab **Tiến Độ & Đồng Bộ**.

## [2.3.0] - 2026-11-27

- **Tự động gõ tiếng Anh không cần tắt Unikey / EVKey / macOS Telex (`EN Auto`)**: Xây dựng engine phục hồi ký tự tiếng Anh theo thời gian thực ([`src/lib/vietnamese-ime-guard.ts`](src/lib/vietnamese-ime-guard.ts)) trên toàn bộ ô luyện tiếng Anh (*Nghe chép toàn bộ*, *Điền khuyết*, *Luyện Chính Tả*, *Không Chiến*, ô *Từ tiếng Anh*) — tự khôi phục chính xác `thí → this`, `hỉ → hir`, `wỏ → wor`, `frê → free`, `ă → aw`, `ađ → add` ngay cả khi bộ gõ tiếng Việt đang bật.
- **Kiến trúc ô gạch độc lập từng từ (Per-Word Inline Editable Slots)**:
  - Triệt tiêu hoàn toàn lỗi nhân đôi ký tự thừa cuối câu (`[h ] [h ]`).
  - Cho phép **bấm thẳng vào bất kỳ từ sai nào để sửa trực tiếp tại chỗ** (vd: gõ `one bag` chỉ cần bấm vào `one` sửa thành `on` mà không bao giờ phải xóa `bag`!).
  - Điều hướng mượt như gõ văn bản liền mạch: `Space` nhảy sang gạch tiếp theo, `Backspace`/`←`/`→` trượt mượt qua các từ, dán cả câu tự điền vào từng gạch, `Tab` nghe lại ngay mà không rời tay khỏi bàn phím.
- **Nâng cấp sư phạm & khoa học trí nhớ (Tâm lý học nhận thức + Ngôn ngữ học ứng dụng)**:
  - **Gợi ý phân tầng (Vygotsky Scaffolding / Desirable Difficulty)**: Nút *Gợi ý* hé mở theo 3 nấc (chữ cái đầu → nửa từ → cả từ) giúp não chủ động truy xuất ký ức thay vì lộ hết đáp án ngay.
  - **Khép kín vòng lặp Nghe → SRS (Testing Effect)**: Tự gom các từ vừa cần gợi ý ở cuối câu để chạm 1 lần lưu thẳng vào kho Flashcard FSRS.
  - **Sắp xếp ưu tiên khẩn cấp FSRS v5**: Phiên *Đến hạn SRS* tự ưu tiên cứu các thẻ có xác suất nhớ $R(t, S)$ thấp nhất trước khi bị quên.
  - **Chấm nghe linh hoạt chuẩn Ngôn ngữ học**: Chấp nhận cả chính tả Anh–Mỹ (`color/colour`, `realize/realise`...) và chữ số nói (`20` ↔ `twenty`).

## [2.2.4] - 2026-11-27

- **Sửa lỗi chí mạng mở app Desktop (`.exe` / `.dmg` / `.deb` / `.AppImage`) không hiện cửa sổ trên cả 3 hệ điều hành**:
  - `electron-builder` mặc định tự loại bỏ thư mục `node_modules` bên trong `extraResources`, khiến server nội bộ Next.js trong bộ cài đóng gói bị thiếu `next` và thoát âm thầm khi mở app.
  - Thêm hook [`scripts/after-pack.cjs`](scripts/after-pack.cjs) tự động sao chép & kiểm chứng `.next/standalone/node_modules` vào đúng thư mục `resources/standalone/node_modules` cho cả Windows, macOS Universal và Linux (đồng thời lọc sạch file `.env*` cục bộ để không bao giờ rò rỉ khóa bí mật vào bộ cài).
  - Bổ sung `windowsHide: true`, phát hiện lỗi server sớm và hộp thoại báo lỗi rõ ràng trong `electron/main.js` thay vì thoát âm thầm.

## [2.2.3] - 2026-11-27

- **Căn chỉnh pixel tuyệt đối (`0.0px` lệch dòng) cho mọi chế độ điền từ & giao diện**:
  - **Nghe chép toàn bộ (`Gõ full`)**: Cố định cùng chiều cao `36px` (`h-9`) cho mọi trạng thái gạch trống / đang gõ / sai / đúng / con trỏ nhấp nháy — loại bỏ hoàn toàn hiện tượng gạch bị nhảy trồi lên 4–5px khi bắt đầu gõ.
  - **Điền khuyết (`Điền khuyết`)**: Đồng bộ font serif, cỡ chữ và chiều cao `36px` giữa chữ câu gốc và ô gạch điền — triệt tiêu hoàn toàn lỗi ô nhập bị trồi lên lệch 6px so với câu.
  - **Luyện Chính Tả**: Căn giữa dọc chuẩn xác con trỏ nhấp nháy (`.wn-caret`) ngang tầm chữ cái trong từng ô gạch.
  - **Từ Điển Cá Nhân & Thêm Từ Mới**: Chống xuống dòng xấu cho badge chủ đề (`Phrasal Verbs`) và căn chuẩn góc trên bên phải cho badge bộ từ vựng mẫu (Starter Packs).

## [2.2.2] - 2026-11-27

- **Sửa lỗi đóng gói macOS Universal (`.dmg` + `.zip`) & giảm dung lượng bộ cài**: Loại bỏ các gói native thừa (`@img/sharp`) và các thư viện Web trùng lặp khỏi `app.asar` (vốn đã nằm sẵn trong `.next/standalone` và dùng `images.unoptimized = true`), giúp build macOS Universal xanh 100% và giảm mạnh dung lượng file cài cho cả 3 hệ điều hành.

## [2.2.1] - 2026-11-27

- **Tự động cập nhật Desktop App trên cả 3 hệ điều hành (Windows / macOS / Linux)**:
  - Bổ sung target `.zip` cho macOS trong `package.json` và CI workflow để xuất đủ `latest-mac.yml` + `.zip` + `.dmg`.
  - Nâng cấp `electron/main.js` với hộp thoại tiếng Việt thông báo tải xong & khởi động lại để cập nhật ngay (`Windows .exe` & `Linux .AppImage`), tự động dự phòng kiểm tra GitHub Release và mở link tải trực tiếp 1 chạm cho `macOS` chưa ký chứng chỉ & `Linux .deb` (giữ nguyên 100% dữ liệu học trong `userData/storage/`).
  - Bổ sung nút **"Kiểm tra cập nhật"** trong thanh Menu Desktop & tab **Tiến độ**.
- **Gõ trực tiếp lên gạch (Inline Underline Typing)**: Gộp gọn 2 khung thành 1 khung gạch duy nhất có con trỏ nhấp nháy ở cả *Nghe chép toàn bộ* lẫn *Luyện Chính Tả*; tự nhảy ô tiếp theo khi gõ ở chế độ *Điền khuyết*.
- **AI Coach Gemini mới nhất**: Nâng cấp chuỗi model nhanh `gemini-flash-lite-latest` (~1,2s phản hồi) và thêm nút **"Kiểm tra kết nối AI"** ngay trong tab Tiến độ.
- **Tinh chỉnh UX**: Tự động cuộn lên đầu trang khi chuyển tab/bài nghe và đồng bộ toàn bộ nhãn hiển thị `FSRS v5`.

## [2.2.0] - 2026-11-27

- **Thuật toán ôn tập FSRS v5 (chuẩn Anki thế hệ mới)**: Thay thế SM-2 bằng mô hình đường cong quên lũy thừa **FSRS v5** (`srsStability`, `srsDifficulty`, `srsLastReview`), tự động di trú mượt dữ liệu SM-2 cũ mà không mất tiến độ và hiển thị trực tiếp xác suất nhớ & độ bền trí nhớ trên thẻ Flashcard.
- **Hướng dẫn Onboarding Wizard lần đầu**: Trải nghiệm 3 bước cho người mới (chọn trình độ CEFR `A1–C2`, mục tiêu hàng ngày và nạp nhanh bộ từ vựng mẫu chuẩn CEFR chỉ bằng 1 chạm; có thể mở lại bất cứ lúc nào trong tab Tiến Độ).
- **Tái cấu trúc kiến trúc mô-đun**: Tách gọn các màn hình lớn thành mô-đun chuyên biệt (`DictationPlayerStudio` tải lười qua `next/dynamic`, `WordlistModals`, `air-combat-renderer`), giảm 65% độ lớn file `DictationView.tsx` và nâng cao khả năng bảo trì.
- **Kiểm thử E2E tự động bằng Playwright + Chrome thực**: Thêm bộ kiểm thử `npm run test:e2e` kiểm tra tự động toàn bộ luồng Onboarding, Flashcard FSRS, 9 tab điều hướng, Command Palette `Ctrl+K`, Dictation tải lười và bố cục Mobile 390px với 0 lỗi console.

## [2.1.0] - 2026-11-26

- **Bảo vệ dữ liệu & Desktop Electron**: Chuyển lưu trữ Desktop sang file JSON nguyên tử trong `userData/storage/` kèm tự động sao lưu xoay vòng 5 ngày (miễn nhiễm lỗi đổi port localhost & giới hạn 5 MB), tái sử dụng embedded server khi `activate` trên macOS, sửa đúng chiều vuốt 2 ngón macOS và khôi phục cầu nối Chrome Extension (`127.0.0.1:51789` + Web `postMessage`).
- **Hiệu năng & Lưu trữ Web/PWA**: Tách 597 KB dữ liệu 18 bài nghe sang file JSON tải lười (`public/lessons/*.json`), áp dụng Code Splitting (`next/dynamic`) cho 8 tab phụ, nâng cấp lưu trữ Web sang **IndexedDB**, xóa 700 KB font cũ thừa, bổ sung Error Boundary và tìm kiếm nhanh toàn cục `Ctrl+K` / `⌘K`.
- **Sư phạm EdTech**: Sửa lỗi bỏ qua 50% thẻ SRS ở chế độ "Đến hạn SRS" + thêm vòng lặp ôn lại ngay trong phiên cho nút Quên, bổ sung Flashcard 3 chiều (*Anh → Việt*, *Việt → Anh*, *Chỉ nghe âm thanh*), cảnh báo Từ hay quên (Leech), Khiên Đóng Băng Streak, bộ phân loại trình độ **CEFR (`A1–C2`)**, 4 Bộ từ vựng mẫu (Starter Packs — 75 từ IELTS/TOEIC/Giao tiếp/Phrasal Verbs), **Shadowing 2.0** (ghi âm & so sánh giọng mẫu chạy mượt trên cả Desktop Electron) và chế độ Học Tập Trung (Focus Mode).
- **Backend, Bảo mật & AI Coach**: Thêm LRU TTL Cache + Rate Limiter + Lemmatizer cho `/api/lookup`, `/api/translate`, `/api/youtube/transcript` (sửa lỗi chọn nhầm phụ đề ngoại ngữ khác), nâng cấp **Đồng bộ Cloud 2 chiều hợp nhất không ghi đè** + đăng nhập tài khoản **Supabase Auth (RLS chặt theo `auth.uid()`)**, và thêm **AI Coach** đặt câu thực hành & giải thích ngữ cảnh trong khung tra từ.

## [1.0.26] - 2026-09-22

- Thêm bản build Linux (AppImage + `.deb`) — `package.json`/CI giờ build cho
  cả 3 hệ điều hành, auto-update hoạt động trên cả AppImage lẫn `.deb`.
- Thêm popup quảng cáo game mini "Không Chiến Từ Vựng" (gõ từ tiếng Anh để
  bắn máy bay) đang phát triển — hiện khi mở app, đóng được bằng ✕/Escape/bấm
  ra ngoài.

## [1.0.25] - 2026-08-19

- Thêm từ trùng giờ gắn thêm thư mục thay vì chặn cứng, kèm dialog xác nhận
  rõ ràng (hiện rõ từ đó đang thuộc thư mục nào trước khi hỏi có gắn thêm
  không) — thay vì gắn thầm hoặc chặn thẳng như trước.
- Cập nhật README: hướng dẫn mở macOS mới, danh sách file `js/` đầy đủ.

## [1.0.24] - 2026-08-18

- Cho phép 1 từ gắn được **nhiều thư mục cùng lúc** (`folderId` đơn →
  `folderIds` mảng) — thay đổi lớn nhất bản này, đặt nền cho tính năng ở
  1.0.25.
- Sửa 3 lỗi phát hiện qua audit: Hoàn tác/rollback bị âm thầm bỏ qua khi ghi
  đĩa lỗi, 2 dialog quét-sửa hàng loạt (phân loại lại / tự điền phiên âm) có
  thể chồng lên nhau nếu mở tool này rồi mở tool kia giữa chừng.
- Vá 5 lỗ hổng `npm audit` (dev-dependency của `electron-builder`/
  `electron-updater`, không ảnh hưởng runtime của app).
- Sửa lỗi "seen" (số lần xem) của 1 từ ngẫu nhiên bị cộng thừa +1 mỗi lần mở
  app (do lượt tiền tải Flashcard lúc khởi động bị tính nhầm là user đã xem).

## [1.0.23] - 2026-07-12

- Thêm mục **Đặt lại tiến độ học tập** (chọn lọc: mastery/SRS, thống kê Quiz,
  streak, heatmap) trong tab Tiến độ, có Hoàn tác 5 giây.
- Thêm tool **tự động điền phiên âm còn thiếu** (tương tự tool phân loại lại
  từ chưa rõ, dùng chung hạ tầng quét tuần tự + progress bar).
- Icon thư mục đổi màu theo hệ điều hành (xanh dương kiểu Finder trên macOS,
  vàng kiểu Windows) thay vì emoji cố định.

## [1.0.22] - 2026-07-12

- Sửa lỗi ký hiệu loại từ (n/v/adj/adv) bị xuống dòng xấu, tách rời khỏi tên
  từ trong bảng Từ điển.

## [1.0.21] - 2026-07-12

- Thêm bộ lọc theo **loại từ** (danh/động/tính/trạng từ...) trong tab Từ điển.

## [1.0.20] - 2026-07-12

- Sửa thứ tự font fallback cho icon trên macOS (icon hiện sai font trong vài
  trường hợp).

## [1.0.19] - 2026-07-12

- Thêm **`id` ổn định** cho mỗi từ vựng — mọi thao tác CRUD (sửa/xóa/ẩn/gán
  thư mục) chuyển từ so khớp theo chuỗi `word` (vỡ khi đổi tên) sang so khớp
  theo `id`.
- Thùng rác **tự dọn** mục quá hạn 30 ngày.
- Thêm phân trang cho danh sách từ trong 1 thư mục.
- Sửa lỗi icon sai trên macOS.

## [1.0.18] - 2026-07-12

- Thay toast nhấp nháy liên tục bằng **thanh tiến độ ngay trong hộp thoại**
  cho tool "Phân loại lại từ chưa rõ" — trải nghiệm mượt hơn khi quét hàng
  loạt từ.

## [1.0.17] - 2026-07-12

- Tool phân loại lại từ chưa rõ: tra **tuần tự** (không song song) + **tự thử
  lại** khi bị giới hạn tốc độ (rate-limit) từ dictionaryapi.dev, thay vì bỏ
  cuộc ngay. _(Bump version trong lịch sử commit, không có tag Git tương ứng —
  có thể do lượt build CI cho tag này đã lỗi/không được tạo.)_

## [1.0.16] - 2026-07-12

- Thêm tool **"Phân loại lại từ chưa rõ"** — tự quét các từ có `type: 'other'`
  (thường do Thêm hàng loạt không ghi loại từ) và tra dictionaryapi.dev để
  xác định đúng danh/động/tính/trạng từ. _(Cùng ghi chú về tag Git như
  1.0.17 ở trên.)_

## [1.0.15] - 2026-07-12

- Thêm ký hiệu loại từ ngắn gọn (n/v/adj/adv/phr) cạnh tên từ trong Từ điển.
- Thêm hàng loạt nhận diện thêm nhiều cách viết tắt loại từ (`(n)`, `v.`,
  nhãn tiếng Việt...).

## [1.0.14] - 2026-07-11

- Thêm trường loại từ vào form Thêm hàng loạt.
- Sửa lỗi flash/nhấp nháy sai khi chuyển flashcard nhanh (thấy thoáng nghĩa
  của thẻ kế tiếp trước khi thẻ xoay xong).
- Đồng bộ menu ứng dụng giữa macOS/Windows, sửa crash ở tab Thùng rác.

## [1.0.13] - 2026-07-02

- Thêm gợi ý kiểm tra bản cập nhật thủ công cho macOS (do chưa có chữ ký số
  nên auto-update chưa hoạt động đầy đủ trên nền tảng này).
- Chụp lại toàn bộ screenshot README cho khớp giao diện hiện tại.

## [1.0.12] - 2026-07-02

- Icon ứng dụng mới, vẽ từ logo SVG.
- Bổ sung bộ test (`node --test`) + ESLint, tách `lookup.js` thành các module
  nhỏ hơn (`lookup-cache.js`/`lookup-classify.js`/`lookup-providers.js`),
  siết `Content-Security-Policy`, nâng Electron lên bản 43.

## [1.0.11] - 2026-07-01

- Bổ sung 6 tính năng lớn cùng nhiều cải tiến (gộp nhiều đợt phát triển thành
  1 bản release) + sửa 4 lỗi phát hiện qua đợt review thứ 2.

## [1.0.10] - 2026-06-28

- Sửa hiển thị sai mức độ thuộc (mastery) ở 1 vài trường hợp.

## [1.0.7] .. [1.0.9] - 2026-06-28

- 3 bản vá liên tiếp, chủ yếu cập nhật link tải trong README theo từng bản
  release ngay trước đó — không có thay đổi chức năng đáng kể.

## [1.0.6] - 2026-06-27

- Sửa nút "Đổi ví dụ khác" hiện ra nhưng bấm không đổi gì.
- Thay icon emoji ở menu bằng SVG line-art đồng bộ với logo.
- Thêm hiệu ứng confetti khi đạt điểm cao ở Quiz / học hết bộ Flashcard.

## [1.0.5] - 2026-06-27

- Thiết kế lại logo WordNest (biểu tượng sách mở + lá non).
- Thêm nút "Đổi ví dụ khác" ở form Thêm từ; tăng tốc dịch bằng cách gọi song
  song 2 nguồn dịch thay vì nối tiếp.
- Sửa lỗi badge "Đã tra xong" đè lên ô input khi nội dung dài.

## [1.0.4] - 2026-06-27

- Sửa lỗi từ vựng bị ép xuống dòng từng ký tự trong bảng Từ điển trên màn
  hẹp.
- Sửa lỗi vòng tròn đáp án A/B/C/D trong Quiz bị lệch khi đáp án dài xuống
  dòng.

## [1.0.3] - 2026-06-27

- Thêm **auto-update trong app** — không cần gỡ cài đặt/tải lại thủ công.
- Thêm phiên âm vào form Thêm hàng loạt + tự nhận diện cụm từ/từ đơn theo
  khoảng trắng.
- Sửa lỗi làm Chính tả sai không ghi nhận tiến độ (streak/heatmap không tăng
  dù đã thực sự học).
- Tối ưu hiệu năng: tự host font (bỏ phụ thuộc CDN ngoài), cửa sổ không nhấp
  nháy lúc mở app, hoãn kiểm tra cập nhật để không tranh CPU lúc khởi động.
- Viết hướng dẫn sử dụng chi tiết kèm screenshot trong README.

## [1.0.2] - 2026-06-27

- Vá các lỗi phát hiện qua đợt báo cáo QA toàn diện: SRS tính ra `NaN` trong
  vài trường hợp, mất dữ liệu âm thầm khi ghi đĩa lỗi, vỡ layout ở màn hẹp,
  và một số vấn đề CSP.

## [1.0.1] - 2026-06-27

- Vá lỗi tiện ích Chrome "WordNest Capture" im lặng không hoạt động khi mở
  app desktop 2 lần cùng lúc (single-instance lock cho server cầu nối).

## [1.0.0] - 2026-06-27

- Bản phát hành đầu tiên: Flashcard (SRS kiểu SM-2), Quiz trắc nghiệm, Luyện
  chính tả, Từ điển cá nhân, theo dõi tiến độ (heatmap kiểu GitHub), tự động
  tra từ điển + dịch nghĩa, đồng bộ qua thư mục cloud, tiện ích Chrome capture
  từ vựng, auto-update qua GitHub Releases.
