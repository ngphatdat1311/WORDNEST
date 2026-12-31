# WordNest v3.0 — Sổ Bàn Giao Ca Giữa Các Phiên AI (Session Handoff Log)

> **Quy tắc bắt buộc:**
> - **Đầu phiên mới:** AI đọc file này để biết chính xác phiên trước đã làm tới đâu, tránh làm lại hoặc làm lệch nhánh.
> - **Cuối phiên:** AI BẮT BUỘC thêm 1 mục nhật ký mới lên **TRÊN CÙNG** (dưới dòng phân cách) trước khi báo cáo cho Chủ dự án.

---

## Bàn giao 01/01/2027 (PHÁT HÀNH `v3.5.3` — Gộp Sạch `v3.5.2` + Đồng Bộ Theme Admin Giấy Kem Ấm + Toàn Bộ 4 Đợt Nâng Cấp Từ 11 Phòng Ban · Phòng 06 QA 🟢 XANH · Đã Push `origin/main` & Tag `v3.5.3`)
- **Đồng bộ Theme Admin (`/admin`):** Chuyển `[data-zone="admin"]` trong `src/app/globals.css` từ nền xám trắng lạnh (`#F4F5F7`/`#111214`) sang đúng bảng màu **Ivory Paper & Espresso Ink** của giao diện học tập (`#F5F0E6` / `#FDFBF7` Sáng và `#141311` / `#1F1C18` Tối), đã xác minh trực tiếp qua `getComputedStyle` trên Playwright Chromium.
- **Đóng gói phát hành `v3.5.3`:** Gộp sạch 100% bản `v3.5.2` từ `origin/main` (thanh bên thu gọn mới, chế độ bảo trì HTTP 503, chuẩn hóa bố cục 3 đợt) và đồng bộ phiên bản `3.5.3` tại `package.json`, `CHANGELOG.md`, `src/app/api/health/route.ts`, `src/lib/observability-core.ts`, `src/app/api/exam-updates/route.ts`, `tests/s03-health-and-docs.test.ts`.
- **An toàn phiên song song:** Đã kiểm tra `0` file chồng lấn với phiên song song đang tạo 4 bộ đề mới (`450-t4`, `600-t6`, `750-t4`, `850-t4`) trong `/scratch/WORDNEST`; phát hành trực tiếp từ nhánh `optimize_app_performance` lên `origin/main` + tag `v3.5.3` mà giữ nguyên 100% vùng làm việc của phiên song song.

---

## Bàn giao 01/01/2027 (HOÀN TẤT ĐỢT 4 — Chế Độ Phòng Thi Tập Trung Zen Exam Mode + Chi Phí AI VNĐ/USD Trong Admin Telemetry + Nạp Trước `.tex` Khi Hover + Cổng Bảo Mật `npm audit` CI · Phòng 06 QA 🟢 XANH · `895/895` Tests + `build:commercial` + Playwright Desktop/Mobile PASS · Khóa Sạch 2 Commit Cục Bộ Trên `optimize_app_performance` · Không chạm Production)
- **Chặng 4A (Phòng 05 `dept-design`):** Xây dựng **Chế độ Phòng thi tập trung tối đa (Zen Exam Mode)** trong `src/components/exam/ExamStudio.tsx` (`1.361L < 1.600L`) và `src/components/exam/studio/ExamHeaderBar.tsx` (`data-testid="exam-zen-mode-toggle"`, `aria-pressed`, `data-zen-mode="true"`, phím tắt `Z` bỏ qua khi focus input/modal, thu gọn cụm nút phụ mà vẫn giữ đồng hồ + nộp bài + bảng đáp án + Listening).
- **Chặng 4B (Phòng 03 + 06 + 07):** Hiển thị thẻ **Chi phí AI ước tính VNĐ & USD** (Hôm nay / 7 ngày / Tổng + từng tính năng & user) trong `src/components/admin/tabs/AdminTelemetryTab.tsx` (`data-testid="admin-telemetry-cost-vnd"`, fallback an toàn `0`); bổ sung `preloadExamLatex()` nạp trước `.tex` khi hover/focus thẻ đề miễn phí trong `src/components/ExamView.tsx` (dedupe 1 lần/URL, chỉ cho `/exams-latex/` có quyền mở); bổ sung bước `npm audit --omit=dev --audit-level=high` vào `.github/workflows/ci.yml`; thêm `tests/wave4-zen-telemetry-ci.test.ts` (3/3 PASS).
- **Kiểm định Độc lập Phòng 06 (`dept-qa-security` — 🟢 XANH 10/10 cổng):** `tsc` + Worker `tsc` (0 lỗi), `eslint` (0 lỗi/0 cảnh báo), `npm test` (**895/895 PASS**, 132 suites), `npm audit --omit=dev --audit-level=high` (0 High/Critical), `verify:commercial` & `build:commercial` (**PASS 100%**, compiled 1.05s, 87/87 trang, 152 client JS chunks sạch), Playwright Chromium thật Desktop `1440×900` & Mobile `390×844` (hover nạp trước `.tex`, bấm nút & phím `Z` bật/tắt Zen Mode mượt, 0px tràn ngang, 0 lỗi console/page/network).

---

## Bàn giao 01/01/2027 (HOÀN TẤT ĐỢT 3 — Đồng Bộ Sạch 100% 14 Bộ Đề + 2 OG Images + Công Cụ SEO `/tinh-diem-toeic` + Dự Báo FSRS 7 Ngày + STT Chống Trừ Oan + LaTeX LRU Cache + 8 Mẫu CSKH Admin · Phòng 06 QA 🟢 XANH · `892/892` Tests + `build:commercial` 87/87 Trang + Playwright Production PASS · Không chạm Production)
- **Chặng 3A (Phòng 05 + 08):** Đồng bộ sạch 100% `12 Bộ Đề / 2.400 câu → 14 Bộ Đề / 2.800 câu` trên 11 file UI/SEO (`ZERO_12_BO_DE_IN_SRC`); tạo 2 ảnh OG động `src/app/bang-gia/opengraph-image.tsx` & `src/app/huong-dan/opengraph-image.tsx` (HTTP 200 `image/png`); gắn `.wn-card-virtual` (`content-visibility: auto`) lên danh sách dài ở `ExamView.tsx`, `VocabDeckLibrary.tsx`, `WordlistView.tsx`; thêm nút Chia sẻ 1 chạm (`Web Share API`) trong `ShareableResultCardModal.tsx`.
- **Chặng 3B (Phòng 03 + 07 + 08):** Xây mới công cụ SEO miễn phí `/tinh-diem-toeic` (`src/lib/toeic-score-scale.ts`, `src/components/marketing/ToeicScoreCalculator.tsx`, `src/app/tinh-diem-toeic/page.tsx`, cập nhật `sitemap.ts` & `robots.ts`, 0 `framer-motion`); bổ sung thẻ biểu đồ **Dự báo tải ôn FSRS v5 trong 7 ngày tới** (`buildFsrs7DayForecast` trong `toeic-analytics.ts` + `ProgressView.tsx`); thêm `tests/wave3-seo-calculator-and-forecast.test.ts`.
- **Chặng 3C (Phòng 04 + 03 + 10):** Bổ sung chặn gọi STT lãng phí cho file âm thanh quá ngắn/rỗng không trừ lượt AI (`src/app/api/tutor-stt/route.ts`); thêm bộ nhớ đệm LRU 30 đề cho `parseLatexExamDocument` (`src/lib/latex-exam.ts`); tạo bộ **8 mẫu câu trả lời nhanh CSKH 1 chạm** (`src/components/chat/cskh-macros.ts`) gắn riêng cho Admin trong `ChatView.tsx`; thêm `tests/wave3-latex-cache-and-macros.test.ts`.
- **Kiểm định Độc lập Phòng 06 (`dept-qa-security` — 🟢 XANH):** `tsc` + Worker `tsc` (0 lỗi), `eslint` (0 lỗi/0 cảnh báo), `npm test` (**892/892 PASS**, 132 suites), `verify:commercial` (100% PASS), `npm run build:commercial` (Compiled 3.5s, **87/87 trang**, 152 client JS chunks sạch 0 vi phạm), Playwright Chromium trên bản production (`next start`) Desktop `1440×900` & Mobile `390×844` (`/tinh-diem-toeic` DCL 44ms/52ms, thử tương tác 630/960/85/790/920 chuẩn 100%, 2 OG Images HTTP 200 PNG, 0 chỗ `12 Bộ Đề`, 0 lỗi console/page, 0px tràn ngang).

---

## Bàn giao 01/01/2027 (HOÀN TẤT ĐỢT 2 — AI FinOps Cache + Pool 3 WebSocket + PayOS Kiểm Tra Ngay + Tự Quản Lý Thiết Bị + 15 Sự Kiện Phễu & CWV 0KB + Máy Tính B2B & Báo Cáo Lớp CSV · Phòng 06 QA 🟢 XANH · `881/881` Tests + `build:commercial` + Playwright Production PASS · Không chạm Production)
- **Chặng 2A (Phòng 04 AI & FinOps):** Tạo kho nhớ lời giải Cô My Lượt 1 ([`src/lib/tutor-qa-cache.server.ts`](../../src/lib/tutor-qa-cache.server.ts), LRU 300 mục / TTL 6h, trả NDJSON `< 50ms` & `0 token` Gemini sau khi đi qua đủ auth/quota/entitlements trong `exam-tutor/route.ts`); nâng cấp `src/lib/edge-tts-pool.ts` từ 1 hàng đợi lên **pool 3 kết nối WebSocket song song** (stagger 120ms); bổ sung quy đổi chi phí AI sang **`estimatedCostUsd` & `estimatedCostVnd`** theo từng nhóm model trong `src/lib/telemetry.server.ts`; thêm `tests/wave2-ai-finops-cache.test.ts` (5/5 PASS).
- **Chặng 2B (Phòng 03 + 07 + 10):** Nâng cấp nút **"Tôi đã chuyển khoản — Kiểm tra ngay"** kèm cooldown 3s & thông báo dịu dàng trong `src/components/BillingCheckoutModal.tsx`; bổ sung nút Làm mới, cảnh báo chạm trần thiết bị, nút **"Đăng xuất máy này"** & công tắc gạt quyền riêng tư Analytics dễ hiểu trong `src/components/AccountProfileModal.tsx`; tạo bộ **15 sự kiện Phễu Kiếm Tiền 0-PII** (`src/lib/observability-funnel.ts`) + đo **Core Web Vitals (`LCP`/`CLS`, 0KB thư viện, lấy mẫu ≤ 15%)** trong `src/components/ObservabilityProvider.tsx`; thêm `tests/wave2-funnel-and-checkout.test.ts` (6/6 PASS).
- **Chặng 2C (Phòng 05 + 08 + 09 + 10):** Bổ sung **Chọn nhanh 10 giây** (`pricing-quick-picker`) & **Máy tính Báo giá B2B** (`b2b-price-calculator`, kéo 3–200 người đúng 100% giá Phương án 1 SSOT) trên `src/components/marketing/PricingInteractive.tsx`; chuyển `framer-motion` sang `LazyMotion` + `m` (`PricingInteractive`, `FlashcardView`, `TeacherAvatar`); thêm ô tìm kiếm tức thì & 4 chip xử lý lỗi nhanh trong `src/components/QuickHelpModal.tsx`; thêm nút **Tải file mẫu CSV**, **Chọn file `.csv` từ máy**, và **Xuất Báo Cáo Tiến Độ Lớp (`.csv`)** an toàn CWE-1236 trên `src/components/TeacherClubPortal.tsx`.
- **Kiểm định Độc lập Phòng 06 (`dept-qa-security` — 🟢 XANH):** `tsc` + Worker `tsc` (0 lỗi), `eslint` (0 lỗi/0 cảnh báo), `npm test` (**881/881 PASS**, 129 suites), `verify:commercial` (100% PASS), `npm run build:commercial` (Next.js 16.5.3 Turbopack **1.98s**, 84/84 trang, 149 client JS chunks sạch 0 vi phạm), Playwright Chromium trên bản production (`next start`) Desktop `1440×900` & Mobile `390×844` (`/bang-gia` DCL 48ms/51ms, `/` 131ms/67ms, `/huong-dan` 89ms/46ms, thử kéo Máy tính B2B 25/102/200 người tính tiền chuẩn 100%, 0 lỗi console/page, 0px tràn ngang). Ghi nhận P2 non-blocking: còn 22 dòng copy cũ `12 Bộ Đề` ở các trang phụ (`LoginGate`, `gioi-thieu`, `layout`...) sẽ gom dọn sạch ở đầu Đợt 3.

---

## Bàn giao 01/01/2027 (HOÀN TẤT ĐỢT 1 — Bảo Mật `ws` + Nâng Cấp Cụm Thư Viện An Toàn + AI `gemini-3.8-flash` + Marketing/SEO/Hướng Dẫn + Kiểm Định Độc Lập 🟢 XANH · `870/870` Tests + `build:commercial` + Playwright Production PASS · Không chạm Production)
- **Chặng 1A (Phòng 03 + 01 + 07 + 11):** Cài `node_modules` cô lập, vá dứt điểm 2 lỗ hổng DoS mức Cao của `ws` (`8.23.4`, `npm audit --omit=dev`: `0 Critical / 0 High`), nâng cấp cụm Patch/Minor an toàn (`next@16.5.3`, `eslint-config-next@16.5.3`, `zustand@5.1.1`, `lucide-react@1.98.0`, `postcss@8.5.35`, `electron@43.10.1`, `playwright-core@1.66.1`, `@types/react@19.3.4`, `@types/node@26.6.12`); tối ưu cache 60s `HomeView`, Adaptive Polling `ChatView`, lưu bền vững `JourneyMapCard` sang `localStorage`, scoped polling `AdminCommercialCockpit`, PII scrubber SĐT VN + dedupe lỗi 60s + giới hạn 10 lỗi/phiên + `trackScreenView` (`observability`); bổ sung 5 thư viện OSS vào `/giay-phep` và đồng bộ `14 Bộ Đề (2.800 câu)` trên `/dieu-khoan`, `billing-catalog.ts`, `/bang-gia` FAQ & `MarketingChrome.tsx` Footer.
- **Chặng 1B (Phòng 04 AI & Giọng nói):** Tắt ping Ollama cục bộ trên môi trường Web (`exam-tutor/route.ts`, tiết kiệm ~1.5s), kích hoạt `gemini-3.8-flash` lên đầu `GEMINI_DEEP_MODELS` (`ai-models.ts`), giới hạn deadline chờ lỗi Aoede tối đa `3.2s` (`tutor-tts/route.ts`), dọn ~294 dòng mã Web Audio chết trong `bilingual-speech.ts`, chuẩn hóa thông báo hạn mức thân thiện với học viên (`ai-quota-guard.server.ts`, `ai-coach/route.ts`).
- **Chặng 1C (Phòng 05 + 08 + 10):** Vá 5 chỗ `wordnest.vn → wordnest.io.vn` & đổi nhãn QR trung thực trên `ShareableResultCardModal.tsx`, hợp nhất Canonical SEO `/` & `/gioi-thieu` + đồng bộ `robots.ts`/`sitemap.ts`, gỡ `framer-motion` khỏi `MarketingMotion.tsx` sang Pure CSS, tối giản font `Lora` (`8 → 3` biến thể trong `layout.tsx`), thay `23` chỗ `transition-all` ở 4 màn hình nặng + gắn `.wn-card-virtual` (`content-visibility: auto`), bổ sung mục *"Tự xử lý 4 lỗi hay gặp trong 30 giây"* & hướng dẫn 3 bước `/giao-vien` trên `/huong-dan`.
- **Kiểm định Độc lập Phòng 06 (`dept-qa-security`):** `tsc` + Worker `tsc` (0 lỗi), `eslint` (0 lỗi/0 warning), `npm test` (**870/870 PASS**), `verify:commercial` (100% PASS), `npm audit --omit=dev` (**0 Critical / 0 High**), `npm run build:commercial` (**PASS 100%**, 84/84 trang, 148 client JS chunks sạch 0 vi phạm), Playwright Chromium trên bản production build Desktop `1440×900` & Mobile `390×844` (`/` DCL 170ms/49ms, `/bang-gia` 28ms/37ms, `/huong-dan` 60ms/36ms, `/giay-phep` 69ms/48ms, đổi 4 tab 67–147ms, 0 lỗi console/page, 0px tràn ngang). Đã vá luôn 2 chỗ copy drift `12 → 14 bộ đề` ở FAQ `/bang-gia` & Footer `MarketingChrome.tsx` mà Phòng 06 bắt được.

---

## Bàn giao 31/12/2026 (HOÀN TẤT Tổng Lực 11 Phòng Ban · Dọn Dẹp Code Thừa · Tối Ưu Hiệu Năng App Tải Chậm/Khựng · Xuất PowerPoint 30 Trang / 244 Đề Xuất · Nhánh `optimize_app_performance` · Không chạm Production)
- **Dọn dẹp dự án an toàn:** Quét toàn bộ `src/` và `scripts/` (0 file thừa/orphan trong `src/`, 0 file rác tạm `.bak/.tmp`); xóa file script archive gãy import `scripts/archive/reshuffle-toeic-exams.mjs` (-958 dòng / 37 KB) + thư mục rỗng `scripts/archive/`.
- **Giải quyết trực tiếp góp ý Founder ("App tải rất lâu, thao tác bị khựng"):**
  - **Phòng 03 (`dept-engineering`):** Tạo `src/store/persist-storage.ts` + debounce ghi IndexedDB 200ms trong `src/lib/storage-adapter.ts` (0ms serialize khi đổi tab/hiện Toast); prefetch song song `HomeView`/`LoginGate` & rút `SplashIntro` `750ms → 450ms`; chặn bắn thừa `/api/chat/conversations?summaryOnly=1` khi đổi tab + tách `<AppShellToast />` + `React.memo` cho Sidebar/Header/BottomNav; đổi tìm kiếm câu hỏi `WordPaperEditor.tsx` từ O(N²) sang `Map` O(1) & ngừng quét DOM TreeWalker mỗi lần bấm A/B/C/D; bật `optimizePackageImports: ['lucide-react', 'framer-motion']` trong `next.config.ts` & lazy-load `VocabDeckLibrary`. Đồng thời vá dứt điểm 2 lỗi `next build` tồn đọng do Phòng 06 bắt được (`QA-01`: tách `src/lib/csv-safe.ts` khỏi `export-csv/route.ts`; `QA-02`: chuẩn hóa `GET(request: Request)` ở `health/route.ts`).
  - **Phòng 05 (`dept-design`):** Thực hiện 7 tối ưu độ mượt CSS/UI (`src/app/globals.css`, `src/components/ui/Button.tsx`, `src/components/ui/Modal.tsx`): `touch-action: manipulation`, hạ tải `backdrop-blur` về `6px` trên điện thoại cảm ứng, gỡ `will-change` giữ VRAM vĩnh viễn, thay `transition-all` trên `<Button>`, thêm `overscroll-contain` cho `<Modal>`, và tạo sẵn 3 class `content-visibility: auto`.
- **Tổng lực 11/11 Phòng ban & Xuất PowerPoint báo cáo Founder:**
  - Cả 11 phòng ban đã kiểm toán thực tế mã nguồn/tài liệu và gửi về **244 đề xuất nâng cấp** (22–24 đề xuất/phòng, chia rõ 4 Đợt từ nhỏ đến lớn) kèm bảng kiểm toán phiên bản công nghệ (Next.js 16.4.6→16.5.3, React 19.3.1, Tailwind 4.3.5, `ws` cần vá High, Electron 43→45, Framer Motion 14→15, ESLint 9→10, TypeScript 6→7, Gemini 3.8-flash, Aoede WAV→MP3/Opus, Mốc A/B pháp lý).
  - Xuất bản 2 tài liệu: [`docs/organization/reports/WordNest_Bao_Cao_11_Phong_Ban_2026-12-31.pptx`](../../organization/reports/WordNest_Bao_Cao_11_Phong_Ban_2026-12-31.pptx) (**30 trang**, 127 KB) và [`docs/organization/reports/BAO_CAO_11_PHONG_BAN_2026-12-31.md`](../../organization/reports/BAO_CAO_11_PHONG_BAN_2026-12-31.md).
- **Kiểm định Độc lập Phòng 06 (`dept-qa-security`) + Xác minh sau vá `QA-01/02`:** `tsc` (0 lỗi), Worker `tsc` (0 lỗi), `eslint` (0 lỗi/0 cảnh báo), `npm test` (**869/869 PASS**), `verify:commercial` (100% PASS, 227 JS chunks sạch), `COMMERCIAL_BUILD=true npx next build --webpack` (**PASS 100%** sau vá `QA-01/02`), Playwright Chromium thật Desktop `1440×900` & Mobile `390×844` (DCL `189ms / 175ms`, FCP `228ms / 208ms`, chuyển 4 tab `67–208ms`, `0` lỗi console/page, `0px` tràn ngang). Còn `QA-03` (`ws` High) đã đưa lên ưu tiên số 1 của Đợt 1 chờ Founder duyệt chạy `npm audit fix`.

---

## Bàn giao 31/12/2026 (HOÀN TẤT Đợt 3: Gom Gọn Cài Đặt `ProgressView` + Đồng Bộ `TeacherClubPortal` & `AdminShellChrome` · Trọn Bộ 3 Đợt Giao Diện + Bảo Trì + R2/Worker Đạt XANH 100% · Nhánh `chao_tro_ly`)
- **Đợt 3 (Phòng 05 — Thiết kế UI/UX):**
  - `src/components/ProgressView.tsx`: Gom 2 thanh cài đặt rời chồng nhau thành **1 khối accordion duy nhất mặc định đóng** (`toggle-study-settings-btn`, lồng gọn `Tùy chọn nâng cao` bên trong), trả toàn bộ trang trên về báo cáo tiến độ sạch sẽ (giữ nguyên 100% selector cho `e2e-verify.mjs` & `ui-foundation-system.test.ts`).
  - `src/components/TeacherClubPortal.tsx`: Chuyển đầu trang & hàng tab quản lý lớp sang dùng chuẩn `PageHeader` và `PageTabs` đồng bộ toàn app.
  - `src/components/admin/AdminShellChrome.tsx`: Đồng bộ thanh bên Admin cùng ngôn ngữ thiết kế Phương án 1 (`--surface-subtle`, `248px`, thẻ chọn `--card` + vạch nhấn `3px --accent`), giữ nguyên 100% RBAC và `AdminPortalShell.tsx` dưới trần `1,200` dòng.
- **Kiểm định độc lập Phòng 06 (XANH 100%):** `tsc` Next.js & Worker (`0` lỗi), `eslint` (`0` lỗi), `npm test` (**875/875 pass**), `verify:commercial` (`100% PASS`), Playwright Desktop `1440×900` & Mobile `390×844` trên `ProgressView` & `/giao-vien` (`0` lỗi console/page, `0px` tràn ngang).
- **Trạng thái Git & Production:** Cloudflare R2 (`180/180` file) & Cloudflare Worker đã live; toàn bộ mã nguồn Đợt 1 + Đợt 2 + Đợt 3 đang sẵn sàng trên nhánh `chao_tro_ly`, chờ Founder duyệt gộp `main` & đẩy lên Vercel.

---

## Bàn giao 31/12/2026 (HOÀN TẤT Đợt 2 Dọn Bố Cục 4 Trang Chính + Đồng Bộ 180 File R2 Private & Deploy Cloudflare Worker Vá Dứt Điểm `IMG-01` · Nhánh `chao_tro_ly` · Phòng 06 Chấm XANH 100%)
- **1. Đồng bộ Production theo phê duyệt của Founder (Phòng 03 — Công nghệ):**
  - `npm run upload:r2:private`: Tải lên thành công **180/180 file (183.31 MB)** vào bucket `wordnest-exam-assets-private`, gồm đủ **12/12 ảnh Part 1** của 2 bộ đề mới (`toeic-ai-450-t3` & `toeic-ai-600-t5`).
  - `wrangler deploy` (`wordnest-d1-api`, Version `4ce2bf27-df6e-4254-a99b-2c08f834b0bb`): Kiểm chứng live `/health` (`200 OK`, `r2Bound: true`) và `/public/system-status` (`200 OK`).
- **2. Đợt 2 — Chuẩn hóa bố cục 4 trang chính (Phòng 05 — Thiết kế UI/UX):**
  - `HomeView.tsx`: Xóa lặp thanh "Mục tiêu hôm nay" trên Header, ẩn 3 thẻ lối tắt lặp Sidebar trên Desktop (giữ gọn trên Mobile).
  - `VocabHubView.tsx`: Gọn đầu trang còn đúng 2 nút hành động + 1 hàng `PageTabs`, bỏ nút `6 Trò chơi` trùng lặp.
  - `ExamView.tsx`: Chuyển đầu trang sang `PageHeader` chuẩn, rút còn 3 tab lõi (bỏ tab `Hành trình` lặp + thêm nút `Xem Hành trình`).
  - `DictationView.tsx`: Nén thẻ `Gợi ý tuần` thành 1 dòng gọn (`58px`) giúp hàng đầu tiên của lưới bài nghe hiện rõ trên nếp gấp ở cả `1440×900` và `1366×768`.
- **3. Kiểm định độc lập Phòng 06 (XANH 100%):** `tsc`, `eslint`, `npm test` (**875/875 pass**), `verify:commercial` (`100% PASS`), Playwright Desktop `1440×900`, Laptop `1366×768` & Mobile `390×844` (`0` lỗi console/page, `0px` tràn ngang, `12/12` ảnh bìa đề thi `360×480` hiển thị đầy đủ).
- **Trạng thái Git & Web Vercel:** Toàn bộ code Đợt 1 + Đợt 2 đang nằm an toàn trên nhánh `chao_tro_ly` (chưa gộp vào `main` / chưa đẩy lên Vercel — chờ Founder duyệt).

---

## Bàn giao 31/12/2026 (HOÀN TẤT Đợt 1: Thanh Bên Phương Án 1 + Chế Độ Bảo Trì / Đang Cập Nhật 2 Trạng Thái + Kiểm Định Ảnh Đề Thi & Vá `IMG-03`/`IMG-04` · Nhánh `chao_tro_ly` · Phòng 06 Chấm XANH 100%)
- **Điều phối 3 phòng ban (`Phòng 03 Công nghệ`, `Phòng 05 Thiết kế UI/UX`, `Phòng 06 QA & Bảo mật — Độc lập`):**
  1. **Chế độ Bảo trì / Đang Cập Nhật (`src/lib/maintenance-mode.ts`, `src/proxy.ts`, `cloudflare/d1-worker/src/index.ts`, `src/components/MaintenanceScreen.tsx`, `src/app/bao-tri/page.tsx`, `src/app/admin/page.tsx`, `AdminSystemConfigTab.tsx`, `AppShell.tsx`):**
     - Hỗ trợ 2 chế độ *Đang nâng cấp phiên bản mới* (`updating`, xanh dịu) và *Đang bảo trì hệ thống* (`maintenance`, hổ phách dịu), có đồng hồ dự kiến mở lại, hộp cam kết an toàn dữ liệu 100%, nút Kiểm tra lại + tự kiểm tra 30s, hẹn giờ báo trước 5 phút & tự lưu nháp bài thi đang làm dở (`examStudioActive`).
     - Bảo vệ 2 tầng: Công tắc 1 chạm trong Admin Portal + biến môi trường khẩn cấp `WORDNEST_MAINTENANCE_MODE`; luôn miễn chặn cổng thanh toán PayOS (`/api/billing/payos/webhook`, `/webhooks/payos`), `/admin`, `/bao-tri`, `/api/auth/*`, `/api/health`, `/api/system-status` và phiên Admin hợp lệ; trả đúng HTTP `503` + `Retry-After` + `Cache-Control: private, no-store, max-age=0` + `X-Robots-Tag: noindex, nofollow`.
  2. **Làm lại Thanh bên Phương án 1 (`src/components/shell/AppShellNavigation.tsx`, `src/components/AppShell.tsx`):**
     - Đổi nền sang `--surface-subtle`, gom còn 2 cụm sạch (bỏ 4 nhóm vụn & mũi tên gập mở thừa), thêm nút thu gọn `248px ↔ 72px` (tự động thu gọn khi vào Phòng thi), gom chân thanh bên vào 1 thẻ Tài khoản + Account Popover (hết bấm nhầm Đăng xuất), và xóa trùng mục `Tin nhắn` trên Mobile sheet `Thêm`.
  3. **Kiểm định toàn bộ hình ảnh đề thi & vá lỗi UI (`src/components/exam/WordPaperEditor.tsx`):**
     - Xác minh 234/234 ảnh trong 87 file `.tex` và 45/45 ảnh bìa trên đĩa nguyên vẹn 100%.
     - Vá `IMG-03`/`IMG-04`: `ExamPaperImage` tự reset trạng thái lỗi khi đổi `src`, nút thử tải lại gửi request mới (`?retry=N`) kèm thông báo thân thiện.
     - **Mục chờ Founder duyệt chạy trên Production (`IMG-01`):** 2 bộ đề mới `toeic-ai-450-t3` & `toeic-ai-600-t5` (12 ảnh Part 1) chưa đồng bộ lên Cloudflare Private R2 Production — cần Founder duyệt trước khi chạy `npm run upload:r2:private` + `wrangler deploy`.
- **Kiểm định Phòng 06 (XANH 100%):** `tsc` Next.js & Worker (`0` lỗi), `eslint` (`0` lỗi), `npm test` (**875/875 pass**), `verify:commercial` (`100% PASS`), Playwright Desktop `1440×900` & Mobile `390×844` (`0` lỗi console/page, `0px` tràn ngang, `6/6` ảnh Part 1 hiển thị), và Live HTTP `503` kill-switch test PASS. Chưa chạm Production.

---

## Bàn giao 31/12/2026 (HOÀN TẤT Gộp Toàn Bộ 6 Phiên Song Song + Hệ Điều Hành 11 Phòng Ban + Vá 3 Xung Đột Kiểm Thử/Migration 0016 · Chuẩn Bị Đẩy Lên `origin/main`)
- **6 phiên đã gộp đồng bộ sạch vào `main`:**
  1. **Admin Super Powers & Live Auto-Sync** (`feat/admin-super-powers`: 7 commit `bfc269a..28e976f`).
  2. **Chiến dịch 5 Đợt Pháp Lý, Bản Quyền & Quyền Riêng Tư 10 Năm** (`b8a0b65` + cập nhật câu chữ kiểm định đa lớp trong `ai-generated-exams-meta.ts` & `register-approved-exam.mjs`).
  3. **Nâng cấp Chat Zalo (Ảnh, Sticker, Trả lời, Thông báo) + Migration `0016_chat_image_reply_refs.sql`** (`1ded7f8`).
  4. **Nhà máy Đề TOEIC — Nạp 2 Bộ Đề Mới `toeic-ai-450-t3` & `toeic-ai-600-t5`** (tổng **14 bộ / 28 đề / 2.800 câu**, `b32ae6e`).
  5. **Tinh chỉnh Giao diện & Độ rộng ~35 Màn hình** (`4dffd02`).
  6. **Hệ Điều Hành Ban Điều Hành & 11 Phòng Ban Chuyên Trách EdTech** (`.agents/rules/wordnest-departments-orchestrator.md`, `.agents/skills/wordnest-departments/SKILL.md`, `docs/organization/*`, `b0f99a9`).
- **3 xung đột liên phiên đã phát hiện & xử lý triệt để trước khi push:**
  - Đăng ký `0016_chat_image_reply_refs.sql` vào `MIGRATION_CLASSIFICATION` (`scripts/d1-safe-migrate.mjs`) + bổ sung kiểm chứng `0016` vào `scripts/preflight-prod-check.mjs`, `tests/p8-production-readiness.test.ts` và `tests/p9-launch-simulation-dr.test.ts`.
  - Cập nhật `tests/p11-super-admin-authority-matrix.test.ts` khớp hành vi `BE-05` (`404` cho feedback ID không tồn tại).
  - Gộp sạch nhật ký `docs/launch-playbook/SESSION_HANDOFF.md` giữ nguyên 100% lịch sử; giữ nguyên 100% 6 thư mục `wordnest-social-*` (untracked) và `.env*`.
- **Lưu ý vận hành Production sau khi push GitHub:** Khi muốn kích hoạt trên máy chủ thật, cần tự chạy thủ công (1) `d1-safe-migrate` cho `0016_chat_image_reply_refs.sql` + `wrangler deploy` cho Cloudflare Worker mới, và (2) `npm run publish:exams` nếu muốn phát hành OTA 2 bộ đề `450-t3` & `600-t5` cho máy Desktop.

---

## Bàn giao 31/12/2026 (HOÀN TẤT Thiết Lập Hệ Điều Hành Ban Điều Hành & 11 Phòng Ban Chuyên Trách EdTech · Nhánh `setup_edtech_departments_agents` · Không chạm mã nguồn app hay Production)
- **Trạng thái Git & An toàn:** Chạy hoàn toàn trên nhánh riêng `setup_edtech_departments_agents` (trên nền `main` @ `86dc9aa`). Không chỉnh sửa bất kỳ mã nguồn ứng dụng (`src/`, `cloudflare/`, `electron/`), không chạm dữ liệu hay Production (`wordnest.io.vn`).
- **Kiến trúc Tổ chức Đã Được Chủ Dự Án Phê Duyệt & Lưu Lâu Dài (17 tệp cấu hình & sổ tay):**
  - **Luật tự động bật ở mọi phiên chat mới:** `.agents/rules/wordnest-departments-orchestrator.md` (Chánh Văn phòng Điều phối + cơ chế điều phối thông minh 3 mức + Báo cáo Founder 1 trang tiếng Việt đời thường).
  - **Kỹ năng triệu tập & điều phối Subagent:** `.agents/skills/wordnest-departments/SKILL.md` (cơ chế progressive disclosure nạp đúng phòng ban cần thiết, phân quyền Đọc/Ghi tách bạch, chạy song song chỉ-đọc / tuần tự ghi file, bắt buộc qua Cổng Phủ Quyết `dept-qa-security`).
  - **Bộ Hồ sơ Tổ chức (`docs/organization/`):** `ORG_CHARTER.md` (lộ trình 3 giai đoạn + bản đồ RACI 12 module WordNest), `WORKFLOW_AND_ROUTING.md` (ma trận phân tuyến yêu cầu + quy trình 7 bước + giải quyết mâu thuẫn), `EXECUTIVE_REPORT_TEMPLATE.md` (mẫu báo cáo 1 trang + từ điển chống thuật ngữ kỹ thuật), và **11 Hiến chương Phòng ban Tinh anh** (`docs/organization/departments/01-product.md` … `11-finance-legal.md`) gồm: `01 Sản phẩm`, `02 Học thuật`, `03 Công nghệ`, `04 AI & Giọng nói`, `05 Thiết kế UI/UX`, `06 QA & Bảo mật (Độc lập · Veto)`, `07 Dữ liệu & Phân tích`, `08 Marketing & Tăng trưởng`, `09 Kinh doanh B2B/CLB`, `10 CSKH & Vận hành`, `11 Tài chính, Pháp lý & Bản quyền`.
  - **Đồng bộ chỉ mục:** Cập nhật `docs/INDEX.md` trỏ thẳng tới toàn bộ hệ thống phòng ban mới.

---

## Bàn giao 31/12/2026 (HOÀN TẤT Admin Super Powers + Cập Nhật Thời Gian Thực Không Cần F5 + Kiểm Toán & Vá 6 Lỗi Backend + 9/9 Test Trình Duyệt Thật Chromium PASS · Nhánh `feat/admin-super-powers` · 0 Chạm File Phiên Song Song)
- **Trạng thái Git & Cô lập song song:** Toàn bộ công việc nằm gọn trong **6 commit sạch trên nhánh `feat/admin-super-powers`** (`bfc269a`, `a2e9396`, `776b1c2`, `1613031`, `c3f5fde`, `5d185b2` trên nền `main` @ `86dc9aa`). Giữ nguyên 100% file đang chỉnh bởi các phiên song song khác & 6 thư mục `wordnest-social-*`, **0 migration D1**, chưa đẩy Production.
- **14 Quyền Admin Mới (Đồng bộ 100% `local_file` & Cloudflare D1 Worker):**
  - Nâng/Gia hạn/Hạ gói tài khoản trực tiếp (`POST /api/admin/users/[id]/plan`), Sửa Email + Xác thực Email + Gỡ 2FA khẩn cấp (`PATCH /api/admin/users/[id]`), Tích chọn `Admin Scopes`.
  - Xem & Reset lượt AI Cô My (`GET/POST /api/admin/users/[id]/quota-reset`) + Xem Lịch sử Đơn hàng PayOS (`GET /api/admin/users/[id]/orders`) ngay trong `AdminUserInspectorModal`.
  - Sửa hạn/lượt + Tạm khóa/Mở lại + Xóa mã giảm giá chưa dùng (`PATCH/DELETE /api/admin/commercial/coupons`), Hủy đơn `pending` (`POST /api/admin/commercial/orders/cancel`), Mở lại báo lỗi câu hỏi, Xóa & Gửi mail Waitlist (`DELETE /api/admin/commercial/waitlist`, `POST .../notify`).
  - `AdminOperationsToolkitCard.tsx`: Thao tác hàng loạt tối đa 100 học viên (`POST /api/admin/users/bulk`), Quản lý toàn bộ Lớp/CLB (`GET/DELETE /api/admin/classes`), Tra cứu toàn bộ Nhật ký kiểm toán có phân trang, và nút Gửi Email Kiểm tra Resend (`POST /api/admin/email-test`).
- **Cập nhật Thời Gian Thực Không Cần F5 (`c3f5fde`):**
  - Tạo `src/components/admin/admin-live-sync.ts` (`useAdminLivePolling` 15s tự nghỉ khi ẩn tab + cập nhật ngay khi quay lại tab + `broadcastAdminLiveSync` đồng bộ chéo giữa mọi bảng/hộp thoại và nhiều tab trình duyệt).
  - Gắn thanh trạng thái **Live Sync Strip** (`Đang cập nhật trực tiếp (15s)` + nút Tạm dừng/Bật + Làm mới ngay) vào `AdminPortalShell.tsx` (`944L < 1.200L`) và cập nhật ngầm (không chớp khung loading) trên `AdminCommercialCockpit.tsx` + toàn bộ tab con.
- **Kiểm toán Backend & Vá 6 lỗi thật (`5d185b2`):**
  - `BE-01`: Sửa hợp đồng `AdminOperationsToolkitCard.tsx` ↔ `GET /api/admin/audit-logs` (`limit`/`offset` & `data.logs`, khôi phục 100% bảng Nhật ký DB).
  - `BE-02`: Bỏ nuốt lỗi trong `saveAiQuotaConfig` (`src/lib/telemetry.server.ts`) khi lưu lên D1 thất bại.
  - `BE-03`: Truyền `dbListUsers(true)` trong `GET /api/admin/export-csv` (xóa độ trễ cache 15s).
  - `BE-04`: Gọi `invalidateD1UsersCache()` sau `commercialReconcilePendingOrdersWorker` khi có đơn được cứu.
  - `BE-05`: `PATCH /api/admin/commercial/feedback` trả HTTP `404` khi không tìm thấy ID.
  - `BE-07`: Worker `PATCH /api/commercial/coupons/:code` chặn `maxUses < used_count`.
- **Kiểm định thực tế 100% XANH:** `tsc` + Worker `tsc` (`0` lỗi), `eslint` (`0` lỗi), **25/25** test Admin (`admin-super-powers`, `admin-super-powers-deep`, `admin-rbac-audit-devices`, `p6-admin-teacher-ops`), `verify:commercial` PASS, và **9/9 Test Trình Duyệt Thật Playwright Chromium** trên server thật (`localhost:3000`, Desktop `1440×900` + Mobile `390×844`, kiểm chứng nâng Pro / sửa Email / Reset Quota / Khóa-Sửa-Xóa Coupon / Nhật ký DB / Gửi mail kiểm tra cập nhật **ngay lập tức không cần F5**, `0px` tràn ngang Mobile, `0` lỗi console/page).

---

## Bàn giao 31/12/2026 (HOÀN TẤT Chiến Dịch 5 Đợt Quyền Riêng Tư · Bản Quyền · Pháp Lý TMĐT · Bảo Mật & Tầm Nhìn 10 Năm 2026–2036 · Không đụng file phiên song song · Không chạm Production)
- **Bộ tài liệu kiểm toán & lộ trình 10 năm mới tạo (`docs/legal-privacy-audit/`):**
  - `AUDIT_REPORT.md` (30 phát hiện Kiểm toán Tổng lực 4 trụ cột)
  - `FIX_TRACKER.md` (theo dõi 5/5 đợt `DONE`)
  - `TEN_YEAR_COMPLIANCE_ROADMAP.md` (Bản đồ an toàn pháp lý & bản quyền 2026–2036)
- **Đợt 1 — Bản quyền sạch & Nhãn hiệu (`COPY-01`, `COPY-02`, `COPY-06`, `COPY-07`, `COPY-08`):** Gỡ bài hát bản quyền (Queen/Dua Lipa/Ed Sheeran), MrBeast & 11 TED Talks CC BY-NC-ND khỏi bản thương mại (`curated-lessons-meta.ts`, `verify-commercial-clean.mjs`, `prepare-electron.mjs`, `after-pack.cjs`, `HomeView.tsx`); xóa chuỗi `"ETS 2026"` & `"(chuẩn ETS)"` (`exam-catalog.ts`, `exam-catalog-version.ts`, `exams-manifest.json`, `exam-updates/route.ts`); siết `build:electron` + ép `COMMERCIAL_BUILD=true` trong `embedded-server.js`; chuẩn hóa nhãn Offline Coach & `AntigravityConnectionModal.tsx`; đổi `package.json` sang `"license": "UNLICENSED"`.
- **Đợt 2 — Chuẩn hóa 3 Trang Pháp Lý & Minh bạch TMĐT (`LEGAL-01..10`, `COPY-03..05`, `PRIV-03..04`, `PRIV-08`):** Nâng cấp `app-config.ts` (MST/ĐKKD/Đại diện/DPO/BCT/SLA thống nhất), `/chinh-sach-bao-mat` (Luật 91/2025/QH15 + NĐ 13 + 7 bên thứ ba + bảng thời hạn lưu trữ + trẻ em <16 tuổi + DPO), `/dieu-khoan` (Miễn trừ nhãn hiệu `TOEIC®`/`IELTS®`, DMCA Notice & Takedown, YouTube UGC, AI disclaimer, Fair-Use AI, hết hạn gói, giải quyết tranh chấp), `/chinh-sach-hoan-tien` (quy tắc đổi hạng gói, tiêu chí từng gói, đơn treo 15p/72h), Footer (`MarketingChrome.tsx`) & bảng giá (`billing-catalog.ts`, `bang-gia`, `PricingInteractive.tsx`).
- **Đợt 3 — Quyền Riêng Tư Thực Thi Trong App (`PRIV-01`, `PRIV-02`, `PRIV-06`, `LEGAL-02`, `LEGAL-10`):** Thêm tóm tắt đơn hàng & checkbox đồng ý (mặc định `false`) ở `BillingCheckoutModal`, `RegisterOtpForm`, `EarlyBirdWaitlistCard` + ghi chú pháp lý ở `LoginPasswordForm`; thêm `GET /api/auth/export` (tải dữ liệu cá nhân JSON) và `POST /api/auth/account/delete` + `account-self-delete.server.ts` + Worker `account-anonymize.ts` (tự xóa/ẩn danh tài khoản an toàn, giữ chứng từ `orders` 10 năm, vá sót PII 6 bảng khi Admin xóa user) gắn vào `AccountProfileModal`.
- **Đợt 4 & 5 — AppSec & Gia Cố Bền Vững 10 Năm (`SEC-A02..03`, `IP10-01`, `IP10-09`, `REG10-02`, `REG10-04..07`):** Đổi `LICENSE` gốc sang Proprietary (`All Rights Reserved`); xóa cụm so sánh nhất vi phạm Luật Quảng cáo 75/2025 trên bảng giá; bổ sung xóa/ẩn danh 7 bảng chat trong `account-anonymize.ts`; bổ sung dọn `user_devices` >90d, `quota_counters` >400d, `chat_friend_requests` >90d & trạng thái `degraded` trong `cron.ts`; thêm tôn trọng DNT/GPC + nút tắt Analytics trong `observability.client.ts` & `AccountProfileModal`; tạo mới trang `/giay-phep` (công bố OSS) gắn vào Footer & `sitemap.ts`; gắn nhãn minh bạch AI theo Luật 134/2025 ở `TutorChatMessagesList.tsx` & `SpeakingWritingStudio.tsx`; thêm `HSTS`/`nosniff`/`no-store` ở Worker `helpers.ts` & lọc log OTP ở `forgot-password/request-otp/route.ts`.
- **Ghi chú bàn giao khi gộp nhánh (các file tránh đụng phiên song song):** `ai-generated-exams-meta.ts` (đã cập nhật `"Hội đồng Thầy Cô kiểm định độc lập"` → `"quy trình kiểm định đa lớp độc lập"`), `TeacherClubPortal.tsx` & `teacher-portal-db.server.ts` (checkbox cam kết CSV & ẩn danh `reallocatedFrom`), `DictationView.tsx:1063` (cộng `TOEIC_AUDIO_DICTATION_LESSONS.length`).
- **Ghi chú triển khai tiếp — Mốc B (Lên chính chủ 100% cho tầm nhìn 10 năm, xem chi tiết `docs/legal-privacy-audit/TEN_YEAR_COMPLIANCE_ROADMAP.md`):** (1) Thay `node-edge-tts` bằng Azure AI Speech / Google Cloud TTS chính chủ & tái xuất 1 lần kho MP3 đề TOEIC giữ hóa đơn; (2) Thay phát âm `translate_tts`/`youdao` bằng TTS chính chủ + cache vĩnh viễn trên Cloudflare R2 và thay dịch `client=gtx` bằng API chính thức có cache; (3) Chuyển YouTube Dictation sang IFrame Player chính thức + BYO SRT/MP3 & xóa hẳn 2 file danh mục sách cũ (`drive-exam-catalog.ts`, `drive-media-allowlist.server.ts`, `/api/drive-media`) khỏi repo thương mại; (4) Thêm bảng `consent_records` append-only trên D1 & cơ chế xoay vòng khóa mã hóa (`enc:v2:<kid>`).
- **Kiểm chứng:** `tsc` (`0` lỗi), Worker `tsc` (`0` lỗi), `eslint` (`0` lỗi trên toàn bộ file phạm vi), `verify:commercial` (`100% PASS`), `41/41` tests trọng yếu + `20/20` privacy/legal tests PASS, Playwright Desktop/Mobile 5 trang pháp lý + live `/api/auth/export` PASS.

---

## Bàn giao 31/12/2026 (HOÀN TẤT Chiến Dịch 2 Đợt Tối Ưu Frontend & Giao Diện Cho AI · Nhánh `refactor/frontend-hygiene` · 7/7 Cổng QA Độc Lập + `11/11` Playwright E2E 7 Cỡ Màn Hình PASS · `852/852` Tests PASS · Không chạm Production)
- **Trạng thái Git & An toàn:** Trước đó đã gộp nhánh Backend (`refactor/backend-and-repo-hygiene`) vào `main` cục bộ (`1730b7a`). Chiến dịch Frontend chạy sạch trên nhánh riêng `refactor/frontend-hygiene` (2 commit `8104608`, `a60cab8`). Nhánh `main` cục bộ và Production (`www.wordnest.io.vn`) giữ nguyên 100%; 6 thư mục `wordnest-social-*`, `.backups/`, `.env*`, `drafts/`, `docs/pitch/` nguyên vẹn.
- **Frontend Đợt 1 (`8104608`) — Bản đồ AI + Giải cứu 2 file sát trần + Xóa code UI lặp:**
  - Tạo bản đồ tra nhanh `docs/ai-engineering/FRONTEND_MODULE_INDEX.md` và gắn liên kết vào `docs/INDEX.md`.
  - Giải cứu 2 màn hình chạm trần kiểm thử: `AdminPortalShell.tsx` (`1.198L → 812L`, tách `src/components/admin/AdminShellChrome.tsx`) và `ExamStudio.tsx` (`1.579L → 1.337L`, tách `src/components/exam/studio/ExamStudioModals.tsx`).
  - Xóa code UI lặp: tạo `src/lib/ui-labels-vi.ts` (nhãn tiếng Việt dùng chung ở 6 view), tạo `src/components/ui/ToastBanner.tsx` (dùng chung cho `AppShell` & `AdminPortalShell`), thay form khóa Gemini viết tay trong `ProgressView.tsx` (`1.419L → 1.290L`) bằng `<PersonalGeminiKeyWizard />`.
- **Frontend Đợt 2 (`a60cab8`) — Tách gọn 4 file Frontend lớn nhất (0 vỡ import / 0 lệch pixel):**
  - `src/components/exam/InlineAnswerDock.tsx` (`1.795L → 927L`): tách `src/components/exam/ListeningAudioBar.tsx` (re-export giữ nguyên cửa ra cũ).
  - `src/components/shell/useCloudAuthSync.ts` (`1.655L → 758L`): tách động cơ đồng bộ thuần sang `src/lib/cloud-auth-sync-engine.ts` (re-export đầy đủ 22 symbol/type cũ).
  - `src/components/ChatView.tsx` (`2.503L → 2.302L`): tách `src/components/chat/chat-formatters.ts` & `src/components/chat/AdminChatReportsPanel.tsx`.
  - `src/components/exam/WordPaperEditor.tsx` (`2.227L → 1.763L`): tách bộ xử lý bôi màu DOM thuần sang `src/components/exam/paper/teacher-mark-dom.ts`.
  - Cập nhật 9 bài test kiểm tra mã nguồn tĩnh với mức kiểm định tương đương hoặc chặt hơn; cập nhật `docs/ai-engineering/FRONTEND_MODULE_INDEX.md`.
- **Kết quả Kiểm định Độc lập (`qa-verifier` — 7/7 PASS):** `tsc` + Worker `tsc` (`0` lỗi), `eslint` (`0` lỗi), `npm test` (**852/852 PASS**, `117` suites), `verify:commercial` PASS (`0` rò rỉ), `build:commercial` PASS (`75/75` trang, `132` chunks, `0` vi phạm), `build:electron` PASS (`2.699` tệp sạch), và **Playwright E2E trình duyệt thật: 11/11 suites PASS trên đủ 7 cỡ màn hình (`320px–1920px`, Desktop + Mobile, `0` lỗi trang, `0` lỗi console, `0px` tràn ngang)**.
- **Bước tiếp theo:** Chờ Chủ dự án duyệt gộp `refactor/frontend-hygiene` vào `main` cục bộ; sau đó cả 2 phần (Backend + Frontend + Thư mục AI) đều đã cực kỳ gọn gàng, sẵn sàng cho các bước triển khai lên `www.wordnest.io.vn` hoặc vibe code tính năng mới.

---

## Bàn giao 31/12/2026 (HOÀN TẤT Chiến Dịch 3 Đợt Rà Soát Backend, Dọn Rác & Tối Ưu Thư Mục Cho AI · Nhánh `refactor/backend-and-repo-hygiene` · 9/9 Cổng QA Độc Lập PASS · 852/852 Tests + `build:commercial` PASS · Không chạm Production)
- **Trạng thái Git & An toàn:** Chạy hoàn toàn trên nhánh riêng `refactor/backend-and-repo-hygiene` (3 commit sạch `f02b660`, `a47c161`, `51a08a8` trên nền `main` @ `e61b9ce`). Nhánh `main` và Production (`www.wordnest.io.vn`) giữ nguyên 100%; 6 thư mục `wordnest-social-*`, `.backups/`, `.env*`, `data/`, `.wordnest-data/`, `drafts/`, và `docs/pitch/` hoàn toàn nguyên vẹn.
- **Đợt 1 (`f02b660`) — Dọn rác & Chuẩn hóa bản đồ cho AI:**
  - Xóa 3 thư mục build tạm cục bộ (`dist/`, `dist-exam-pack/`, `exports/` ~805 MB; giữ nguyên `drafts/`).
  - Xóa 2 file thừa (`scripts/generate-sample-exam-pdfs.mjs`, `src/lib/generated-exams-registry.server.ts`).
  - Thay `CLAUDE.md` (lỗi thời v2.x) bằng file điều hướng 13 dòng chuẩn v3.4.0; gom tài liệu chiến dịch cũ (`docs/audit/`, `docs/audits/`, `docs/ux-research-300/`, `docs/ui-redesign/`, `docs/screenshots/`) vào `docs/archive/` (cập nhật `.gitignore` & `tests/batch5-ux-upgrades.test.ts`); gom 3 script không chạy CI vào `scripts/archive/` & `scripts/exam-factory/`.
  - Tạo mới 2 bản đồ tra nhanh cho AI: `docs/INDEX.md` và `docs/ai-engineering/BACKEND_MODULE_INDEX.md`.
- **Đợt 2 (`a47c161`) — Dọn code lặp, tách dữ liệu tĩnh & thu gọn API AI:**
  - Tách 48 câu hỏi tĩnh khỏi `src/lib/custom-question-bank.server.ts` (`2.182L → 885L`) sang `src/lib/bank-expansion/bank-core-48.ts`.
  - Tạo `src/lib/gemini-runner.server.ts` dùng chung (xoay vòng key, thử lại 429/503, đo token), tách gọn `src/app/api/tutor-companion/route.ts` (`1.194L → 454L`) sang `src/lib/tutor-companion/*` (đồng thời bỏ từ `"Gemini API Key"` khó hiểu trong thông báo học viên), tách gọn `src/app/api/youtube/transcript/route.ts` (`1.068L → 208L`) sang `src/lib/youtube/transcript-fetcher.server.ts`, và rút gọn `tutor-stt` + `ai-coach`.
  - Chuyển 11.346 dòng dữ liệu sách ngoài cũ (`drive-exam-catalog.ts`, `drive-media-allowlist.server.ts`) sang `await import(...)` chỉ tải khi bật cờ nội bộ trên 5 file backend thương mại; gom trùng lặp `getWorkerBaseUrl()` & hợp nhất rate-limiter ở `exam-tutor`/`tutor-tts`.
- **Đợt 3 (`51a08a8`) — Tách nhỏ 4 file Backend "khổng lồ" theo mô hình Facade (0 vỡ import):**
  - `cloudflare/d1-worker/src/chat-routes.ts` (`3.221L → 133L`) → 5 module con trong `cloudflare/d1-worker/src/chat/`.
  - `src/lib/auth/auth-storage.server.ts` (`2.278L → 16L`) → 5 module không vòng lặp trong `src/lib/auth/`.
  - `cloudflare/d1-worker/src/payos-routes.ts` (`2.145L → 24L`) → 5 module Web-Crypto sạch trong `cloudflare/d1-worker/src/payos/`.
  - `electron/durable-storage.js` (`1.662L → 654L`) → tách `electron/durability-qualification.js`.
  - Cập nhật 5 file test kiểm tra mã nguồn tĩnh để quét đủ các module con mới (giữ nguyên hoặc siết chặt hơn 100% điều kiện kiểm tra).
- **Kết quả Kiểm định Độc lập (`qa-verifier` — 9/9 PASS):** `tsc` (`0` lỗi), Worker `tsc` (`0` lỗi), `eslint` (`0` lỗi), `npm test` (**852/852 PASS**, `117` suites), `verify:commercial` PASS (`0` rò rỉ), `verify:toeic` (`24/24` đề + `2.400/2.400` trích dẫn + `12/12` audio PASS), `preflight:prod` PASS, `build:commercial` PASS (`75/75` trang, `133` chunks, `0` vi phạm).
- **Bước tiếp theo:** Chờ Chủ dự án duyệt để gộp `refactor/backend-and-repo-hygiene` vào `main` (hoặc chuyển sang rà soát phần Frontend/giao diện tương tác bên ngoài).

---

## Bàn giao 30/12/2026 (HOÀN TẤT Prompt 10/10 — FINAL EXECUTIVE CLOSURE & OWNER HANDOVER · ĐÓNG LỘ TRÌNH 10 PROMPT · `852/852` Tests + `11/11` 7-Viewport E2E PASS · Verdict: **CONDITIONAL GO** · Không chạm Production)
- **Trạng thái Lộ trình:** Hoàn tất trọn gói **10/10 Prompt** của chiến dịch hoàn thiện kỹ thuật WORDNEST v3.4.0 (không sửa thêm mã nguồn ở Prompt 10; chỉ tổng hợp hồ sơ bàn giao, đối chiếu số liệu & kiểm tra toàn vẹn tài liệu).
- **5 Tài liệu Bàn giao Cuối cùng mới tạo (`docs/launch-playbook/`):**
  1. `WORDNEST_ENGINEERING_COMPLETION_DOSSIER.md` (Hồ sơ kỹ thuật tổng hợp 10 Prompt, kiến trúc, QA, giới hạn thực tế).
  2. `FINAL_OWNER_SIGNOFF_CHECKLIST.md` (Danh sách kiểm tra & ký duyệt cuối cùng dành cho Chủ dự án).
  3. `SAFE_GIT_RELEASE_GUIDE.md` (Hướng dẫn `git add` an toàn theo phân khu, **tuyệt đối không dùng `git add -A`** để giữ nguyên 4 thư mục `wordnest-social-*`).
  4. `FINAL_PRODUCTION_READINESS_VERDICT.md` (Kết luận **CONDITIONAL GO** cùng đúng 6 điều kiện để lên **GO**).
  5. `FINAL_HANDOVER_SUMMARY.md` (Tóm tắt điều hành gọn gàng cho Chủ dự án).
- **Đồng bộ 6 tài liệu theo dõi:** `PROJECT_STATUS.md`, `MASTER_PLAN.md`, `TASK_BACKLOG.md`, `TEST_REPORT.md`, `TECHNICAL_DEBT_REGISTER.md` (phân loại rõ Hạng mục A/B/C/D), và `SESSION_HANDOFF.md`.
- **Trạng thái Git & An toàn Production:** `main` @ `b184673` (thay đổi Prompt 1–10 còn ở cục bộ chưa commit, `git diff --check` sạch, `0` staged, `0` deleted), giữ nguyên 100% 4 thư mục `wordnest-social-*`, **không** commit/push/deploy/migration/sửa secret/thanh toán thật.

---

## Bàn giao 30/12/2026 (HOÀN TẤT Prompt 9/10 — RELEASE READINESS & COMMERCIAL LAUNCH SIMULATION · `REL-001`..`REL-004` · 852/852 Unit/Integration Tests + 11/11 Multi-Viewport Playwright E2E PASS · Verdict: **CONDITIONAL GO** · Không chạm Production)
- **Trạng thái Git & Nhánh:** `main` @ `b184673` (toàn bộ bản vá Prompt 1–9 nằm cục bộ chưa commit, `0` staged, `0` deleted), giữ nguyên 100% 4 thư mục `wordnest-social-*`, **không** commit/push/deploy/chạy migration/sửa secret/thanh toán PayOS thật/gửi email thật.
- **Kiểm định Sẵn sàng Ra mắt & Diễn tập Phục hồi (`REL-001`..`REL-004`) + `tests/p9-launch-simulation-dr.test.ts` (4/4 PASS):**
  - **Sửa thiếu sót Migration Runner (`REL-001`):** Bổ sung `0015_query_indexes.sql` (`kind: 'index', idempotent: true, hazard: 'none'`) vào `MIGRATION_CLASSIFICATION` trong `scripts/d1-safe-migrate.mjs` và hiển thị động khoảng migration (`0002 -> 0015`).
  - **Diễn tập Sao lưu/Khôi phục cục bộ (`REL-002`):** Chạy `verifySqlDumpInDisposableSqlite` trên bản dump mô phỏng đầy đủ `schema.sql` + `0015_query_indexes.sql` + dữ liệu mẫu `users`/`orders`/`subscriptions`/`user_progress` → `PRAGMA integrity_check = ok`, `0` lỗi khóa ngoại, `0` câu lệnh vượt trần MR-15 `95KB`, `>= 50` chỉ mục.
  - **Kiểm định Thương mại & PayOS Sandbox (`REL-003`, `REL-004`):** Khẳng định bảng giá Phương án 1 (`0` / `149.000` / `69.000` / `179.000` / `39.000đ`), `pro_test_2k` khóa mặc định, chữ ký HMAC-SHA256 từ chối giả mạo số tiền/chữ ký, fail-closed khi hết hạn gói, và `0015_query_indexes.sql` hoàn toàn thuần bổ sung (`CREATE INDEX IF NOT EXISTS`).
- **Bộ 5 Tài liệu Ra mắt mới trong `docs/launch-playbook/`:** `PRODUCTION_READINESS_AUDIT.md`, `DEPLOYMENT_RUNBOOK.md`, `ROLLBACK_AND_RECOVERY_PLAN.md`, `COMMERCIAL_LAUNCH_CHECKLIST.md`, `INCIDENT_RESPONSE_PLAN.md` (cập nhật `MASTER_PLAN.md`, `TASK_BACKLOG.md`, `TEST_REPORT.md`, `TECHNICAL_DEBT_REGISTER.md`).
- **Kết quả kiểm định cuối (100% XANH):** `tsc` + Worker `tsc` (`0` lỗi), `eslint .` (`0` lỗi, `0` cảnh báo), **`npm test`: 852/852 PASS (`117` suites, `0` fail, `0` skipped)**, `verify:commercial` PASS (`0` rò rỉ), `verify:toeic` 24/24 PASS, `preflight:prod` 5/5 PASS, `build:commercial` PASS (`75/75` trang, `133` chunks sạch), `build:electron` PASS (`2.689` tệp sạch), **`test:e2e`: 11/11 PASS trên đủ 7 viewport (`0` page errors, `0` console errors)**.
- **Kết luận:** **CONDITIONAL GO** — Toàn bộ kỹ thuật & diễn tập cục bộ đạt 100%; chỉ còn các bước Owner tự triển khai Production (commit, backup D1, chạy `0015`, deploy Worker/Vercel, xác minh webhook PayOS & biến pháp lý `NEXT_PUBLIC_OPERATOR_*`, bật UptimeRobot/GCP alerts).

---

## Bàn giao 30/12/2026 (HOÀN TẤT Prompt 8/10 — SECURITY & PERFORMANCE HARDENING: AUTH/RBAC, TD-004 ERROR SANITIZATION, RATE LIMITS & D1 QUERY OPTIMIZATION · `SEC-001`..`SEC-007` + `PERF-001`..`PERF-004` · 848/848 Unit/Integration Tests + 11/11 Multi-Viewport Playwright E2E PASS · Không chạm Production)
- **Trạng thái Git & Nhánh:** `main` @ `b184673` (working tree có thay đổi cục bộ chưa commit từ Prompt 1–8 — đã đính chính cách diễn đạt ở báo cáo Prompt 7), giữ nguyên 100% 4 thư mục `wordnest-social-*`, **không** commit/push/deploy/migration/sửa secret/thay đổi chính sách thương mại.
- **Gia cố Bảo mật (`SEC-001`..`SEC-007`) + `tests/p8-security-performance-hardening.test.ts` (4/4 PASS):**
  - **Phân quyền & Kill-switch (`SEC-001`, `SEC-002`):** Khóa cổng quản lý lớp khi tài khoản `club_leader` hết hạn gói CLB (`resolveEffectivePlanTier !== 'club'` → `403 PLAN_EXPIRED_RENEW_REQUIRED`) ở `auth-session.server.ts`; đồng bộ công tắc `enableCommunityChat` trên Worker `/public/chat/*` (kèm Admin bypass) & các tuyến chat gửi tin/kết bạn Next.js, và `enableSelfSignup` trên `/api/auth/register/verify`.
  - **Chống rò rỉ dữ liệu & Lỗi nội bộ `TD-004` (`SEC-003`, `SEC-005`, `SEC-006`):** Lọc trường công khai ở Worker `GET /public/system-status` (không lộ `updatedBy`, `limits`, `allowAdminBypass`); ghi audit `admin_delete_user` khi Worker `DELETE /api/users/:id` thành công & trả `400` cho JSON lỗi ở `admin-routes.ts`; tạo `src/lib/safe-api-error.server.ts` chặn rò rỉ lỗi SQLite/D1/stack/path/secret trên toàn bộ 18 tuyến API (24 khối `catch`: 12 Admin, 2 Teacher, 4 Auth).
  - **Chống Prototype-chain, Payload quá khổ & Spam (`SEC-004`, `SEC-007`):** Chuyển kiểm tra `in` sang `Object.hasOwn` ở `export-csv` & `custom-exam/assemble`, giới hạn kích thước JSON bằng `readRequestTextWithByteLimit` ở `custom-exam/assemble`, `exams/[id]/grade` & `admin/ai-keys/check`; bổ sung rate limit cho `exam-pack-asset`, `auth/google/{start,callback}`, `admin/export-{all,csv}` và `billing/payos/webhook`.
- **Tối ưu Hiệu năng & Độ bền D1 / Frontend (`PERF-001`..`PERF-004`):**
  - **Worker D1 (`PERF-001`, `PERF-002`):** Chia nhỏ truy vấn `IN (...)` trong `chat-routes.ts` (`<= 80` tham số/câu, chặn lỗi trần 100 tham số của D1) & chia nhỏ `env.DB.batch` trong `teacher-routes.ts` (`<= 80` lệnh/lô); đồng bộ chỉ mục `idx_admin_idempotency_expires` + `idx_teacher_classes_created` vào `0015_query_indexes.sql` & `schema.sql` (đã kiểm chứng bằng SQLite `EXPLAIN QUERY PLAN`).
  - **Frontend & Nợ kỹ thuật (`PERF-003`, `PERF-004`):** Thu hồi `URL.createObjectURL` & xóa blob IndexedDB mồ côi khi `addCustomLesson` từ chối + chặn video YouTube 0 phụ đề chiếm mất lượt Free ở `DictationView.tsx`; loại bỏ ~120 dòng trùng lặp `VOCAB_TOPICS`/`GRAMMAR_PATTERNS` ở `custom-question-bank.server.ts` (`TD-003`); bổ sung `catch` báo lỗi mạng cho 7 nút thao tác ở 3 tab thương mại Admin phụ.
- **Tài liệu mới:** `docs/ai-engineering/SECURITY_AUDIT.md`, `docs/ai-engineering/PERFORMANCE_AUDIT.md`, `docs/ai-engineering/SECURITY_REGRESSION_REPORT.md` (cập nhật `TASK_BACKLOG.md`, `MASTER_PLAN.md`, `TEST_REPORT.md`, `TECHNICAL_DEBT_REGISTER.md`).
- **Kết quả kiểm định cuối (100% XANH):** `tsc` + Worker `tsc` (`0` lỗi), `eslint .` (`0` lỗi, `0` cảnh báo), **`npm test`: 848/848 PASS (`117` suites, `0` fail, `0` skipped)**, `verify:commercial` PASS, `verify:toeic` 24/24 PASS, `preflight:prod` 5/5 PASS, `build:commercial` PASS (`0` rò rỉ), `build:electron` PASS (`2.689` tệp sạch), **`test:e2e`: 11/11 PASS trên đủ 7 viewport (`0` page errors, `0` console errors)**.
- **Trạng thái Production:** Không có thao tác commit, push, deploy, migration, thay đổi secret hay giao dịch thật nào được thực hiện.

---

## Bàn giao 30/12/2026 (HOÀN TẤT Prompt 7/10 — UX/UI, ACCESSIBILITY & CROSS-PLATFORM EXPERIENCE: WEB, MOBILE, PWA & ELECTRON POLISH · `UX-001`..`UX-014` · 844/844 Unit/Integration Tests + 11/11 Multi-Viewport Playwright E2E PASS · Không chạm Production)
- **Trạng thái Git & Nhánh:** Tiếp nối sạch trên `main` (`b184673` + các bản vá cục bộ Prompt 1–6 `WN-*`, `ARCH-*`, `LEARN-*`, `AI-*`, `LST-*`, `BILL-*`, `ADM-*`, `TCH-*`), giữ nguyên 100% 4 thư mục `wordnest-social-*`, **không** commit/push/deploy/migration/sửa secret/thay đổi giá hay quota.
- **Gia cố UX/UI, Design System & Trợ năng WCAG 2.2 AA (`UX-001`..`UX-005`, `UX-010`, `UX-012`) + `tests/p7-ux-cross-platform.test.ts` (4/4 PASS):**
  - **Khung focus bàn phím & Tương phản Dark/Admin (`UX-001`, `UX-004`):** Đưa quy tắc `:focus-visible` ra ngoài `@layer` trong `src/app/globals.css` để khôi phục viền focus bàn phím trên 80+ ô nhập liệu có `outline-none` (Tailwind v4); bổ sung `--teal-text`/`--teal-soft` cho mặt giấy sáng trong Dark Mode, thay màu cứng trong `InlineAnswerDock.tsx` bằng token chuẩn và chỉnh 4 token Dark/Admin đạt chuẩn `>= 4.5:1`.
  - **Điều hướng, Cô lập tài khoản & Trợ năng (`UX-002`, `UX-003`, `UX-005`, `UX-010`, `UX-012`):** Xóa sạch trạng thái modal/tour/chat cục bộ trong `AppShell.tsx` khi đổi tài khoản hoặc đăng xuất (`activeTab` luôn về `'home'`); bổ sung nút `Lớp học / CLB` (`/giao-vien`) theo vai trò vào bảng "Thêm" trên Mobile; thêm `aria-label` + `role="alert"` cho khung đổi mật khẩu ở `AccountProfileModal.tsx`; bổ sung liên kết Skip-to-Content (`#main-content`) & thẻ ngữ nghĩa `<header>`/`<main>`/`<footer>` ở `LoginGate.tsx`; hoàn thiện trợ năng drawer Mobile của `AdminPortalShell.tsx` (`role="dialog"`, `useDialogA11y`, `useModalEscape`, nút `44×44px`, lưu phân khu khi F5), LIFO Escape ở `Modal.tsx` và focus trap ở `AdminGlobalSearchModal.tsx`.
- **Trải nghiệm Học tập, Responsive `320px–1920px`, PWA & Electron (`UX-006`..`UX-009`, `UX-011`, `UX-013`, `UX-014`):**
  - **Học tập & Responsive (`UX-006`, `UX-007`, `UX-011`, `UX-013`):** Bổ sung thẻ lỗi & nút `Thử tải lại đề` (`ExamPaperStatusCard`) thay vì rơi vào khung PDF rỗng khi đề độc quyền không có PDF; sửa lỗi bấm `Enter`/`Space` lật 2 lần trên `FlashcardView.tsx`; xử lý tràn ngang/khuất ở `320px–360px` cho thanh Audio, bộ chuyển 3 tab Speaking/Writing, popover Khiên chuỗi `HomeView`, ô gõ `DictationTypingArea` và chiều cao bảng "Thêm" Mobile; dùng `combineAbortSignals`/`createTimeoutAbortSignal` cho Safari `< 17.4` ở `DictationView.tsx` & bảo vệ `isContentEditable` ở `WordPaperEditor.tsx`.
  - **PWA & Electron (`UX-008`, `UX-009`):** `public/sw.js` precache vỏ ứng dụng ẩn danh `'/?app=1'` (`credentials: 'omit'`), giữ lại sau `CLEAR_USER_CACHES` khi đăng xuất và ưu tiên `'/?app=1'` khi ngoại tuyến; `electron/window.js` giới hạn kích thước cửa sổ ban đầu theo `workAreaSize` (không bị tràn trên laptop `1366×768`), bổ sung phục hồi `did-fail-load`/`render-process-gone` và phím tắt `Ctrl+R`/`F5` trên Windows/Linux.
  - **Kiểm thử E2E 7 khung màn hình (`UX-014`):** Mở rộng `scripts/e2e-verify.mjs` kiểm tra đủ `320×700`, `360×800`, `390×844`, `768×1024`, `1024×768`, `1440×900`, `1920×1080`, thêm kiểm tra Mobile Exam và đọc phiên bản động từ `package.json`.
- **Tài liệu mới:** `docs/ai-engineering/UX_UI_AUDIT.md`, `docs/ai-engineering/RESPONSIVE_CROSS_PLATFORM_REPORT.md`, `docs/ai-engineering/UX_REGRESSION_REPORT.md` (cập nhật `TASK_BACKLOG.md`, `MASTER_PLAN.md`, `TEST_REPORT.md`).
- **Kết quả kiểm định cuối (100% XANH):** `tsc` + Worker `tsc` (`0` lỗi), `eslint .` (`0` lỗi, `0` cảnh báo), **`npm test`: 844/844 PASS (`117` suites, `0` fail, `0` skipped)**, `verify:commercial` PASS, `verify:toeic` 24/24 PASS, `preflight:prod` 5/5 PASS, `build:commercial` PASS (`0` rò rỉ), `build:electron` PASS (`2.679` tệp sạch), **`test:e2e`: 11/11 PASS trên đủ 7 viewport (`0` page errors, `0` console errors)**.
- **Trạng thái Production:** Không có thao tác commit, push, deploy, migration, thay đổi secret hay thay đổi chính sách thương mại nào được thực hiện.

---

## Bàn giao 30/12/2026 (HOÀN TẤT Prompt 6/10 — ADMIN & OPERATIONAL CONTROL: ADMIN PORTAL, RBAC, TEACHER PORTAL & OPS HARDENING · `ADM-001`..`ADM-009` + `TCH-001`..`TCH-004` · 840/840 Unit/Integration Tests + 11/11 Playwright E2E PASS · Không chạm Production)
- **Trạng thái Git & Nhánh:** Tiếp nối sạch trên `main` (`b184673` + các bản vá cục bộ Prompt 1–5 `WN-*`, `ARCH-*`, `LEARN-*`, `AI-*`, `LST-*`, `BILL-*`), giữ nguyên 100% 4 thư mục `wordnest-social-*`, **không** commit/push/deploy/migration/sửa secret/thanh toán thật/xóa hàng loạt dữ liệu.
- **Gia cố Admin Portal, RBAC, Hệ thống Cấu hình & Vận hành (`ADM-001`..`ADM-009`) + `tests/p6-admin-teacher-ops.test.ts` (4/4 PASS):**
  - **RBAC & Last-Owner (`ADM-001`, `ADM-002`):** Khóa quyền `owner` cho Worker `PUT /api/admin/settings/{system_config_v1,system_config_history_v1,cron_last_run}` khi gọi bằng `admin_bearer` (chặn `sys_ops` vượt rào Chế độ bảo trì & Rollback); sửa `dbUpdateUser` (`local_file`) tính `resolvedNextAdminScopes` trước khi kiểm `removesOwnerScope` để `{ adminScopes: null }` không thể tước quyền Owner duy nhất.
  - **CSV, Cấu hình & Sức khỏe (`ADM-003`, `ADM-004`, `ADM-008`):** Trung hòa công thức CWE-1236 có khoảng trắng/xuống dòng đầu ô (`" =HYPERLINK..."`, `"\n=1+1"`) & xác thực Admin trước khi kiểm `?resource=` ở `/api/admin/export-csv`; chặn `null`/`""` bị ép thành `0` trong `normalizeSystemConfig` & trả `400` khi `body.config` không phải object; bổ sung `status: 'ok' | 'degraded'` & `healthy` thực tế cho `/api/admin/system-health`; gom nhóm `dailyRevenue` theo múi giờ Việt Nam `Asia/Ho_Chi_Minh` (`+07:00`) + `COALESCE(paid_at, updated_at, created_at)` ở cả `commercial-db.server.ts` và Worker `commercial-routes.ts`.
  - **Giao diện Quản trị & Mobile (`ADM-006`, `ADM-007`, `ADM-009`):** Ổn định callback qua ref ở `AdminCommercialCockpit` & `AdminSystemConfigTab` (dứt hẳn vòng lặp refetch vô hạn khi báo lỗi & lỗi xóa nháp cấu hình chưa lưu); thay màn hình `0đ` giả / spinner vô hạn / nhãn xanh kết nối D1 giả bằng thông báo lỗi rõ ràng + nút Thử lại + trạng thái `health?.d1Status.reachable` thật; thêm `max-h-[90dvh] overflow-y-auto` cho các modal Admin & `ConfirmDialog` và gắn `useModalEscape` cho `AdminGlobalSearchModal`.
- **Gia cố Cổng Giáo Viên (`/giao-vien`) (`TCH-001`..`TCH-004`):**
  - Chặn CWE-1236 + trích dẫn RFC-4180 khi xuất CSV tài khoản ở `TeacherClubPortal.tsx`, chặn email bắt đầu bằng `+`/`-`, lọc UTF-8 BOM `\uFEFF` và lọc trùng MSSV độc lập trong `parseRosterCsv`; xuất rõ boolean `grantedClubEntitlement` ở Worker `teacher-routes.ts`; chặn học viên đã bị thu hồi suất (`revoked`) tự vào lại bằng mã `joinCode` tĩnh; xóa `provisionedAccounts` khi đổi lớp & báo lỗi rõ khi `loadClasses` thất bại.
- **Tài liệu mới:** `docs/ai-engineering/ADMIN_PORTAL_AUDIT.md`, `docs/ai-engineering/OPERATIONAL_CONTROL_REVIEW.md`, `docs/ai-engineering/TEACHER_PORTAL_AUDIT.md` (cập nhật `TASK_BACKLOG.md`, `MASTER_PLAN.md`, `TEST_REPORT.md`).
- **Kết quả kiểm định cuối (100% XANH):** `tsc` + Worker `tsc` (`0` lỗi), `eslint .` (`0` lỗi, `0` cảnh báo), **`npm test`: 840/840 PASS (`117` suites, `0` fail, `0` skipped)**, `verify:commercial` PASS, `verify:toeic` 24/24 PASS, `preflight:prod` 5/5 PASS, `build:commercial` PASS (`0` rò rỉ), `build:electron` PASS (`2.679` tệp sạch), **`test:e2e`: 11/11 PASS (`0` page errors, `0` console errors)**.
- **Trạng thái Production:** Không có thao tác commit, push, deploy, migration, thay đổi secret, xóa hàng loạt hay giao dịch thật nào được thực hiện.

---

## Bàn giao 30/12/2026 (HOÀN TẤT Prompt 5/10 — BUSINESS & COMMERCIAL SYSTEM: BILLING, PAYOS, SUBSCRIPTIONS & ENTITLEMENT HARDENING · `BILL-001`..`BILL-009` · 836/836 Unit/Integration Tests + 11/11 Playwright E2E PASS · Không chạm Production)
- **Trạng thái Git & Nhánh:** Tiếp nối sạch trên `main` (`b184673` + các bản vá cục bộ Prompt 1–4 `WN-*`, `ARCH-*`, `LEARN-*`, `AI-*`, `LST-*`), giữ nguyên 100% 4 thư mục `wordnest-social-*`, **không** commit/push/deploy/chạy migration/sửa secret/thanh toán PayOS thật. Không thay đổi giá, SKU, quota hay chính sách hoàn tiền Phương án 1 đã khóa.
- **Gia cố Thương mại, PayOS, Subscription & Quyền lợi (`BILL-001`..`BILL-009`) + `tests/p5-commercial-billing-entitlement.test.ts` (5/5 PASS):**
  - **PayOS & State Machine (`BILL-001`, `BILL-002`, `BILL-004`):** Đồng bộ công tắc `featureFlags.enablePayosCheckout` lên Worker `POST /public/billing/checkout` (`503 CHECKOUT_DISABLED`); thêm cảnh báo xác nhận `self_study -> club` trong `detectPlanTierSwitch` (chống mất ngày gói Tự Học 1 năm) + bỏ tên tham số thô `(confirmPlanSwitch)` khỏi thông báo tiếng Việt + chuyển tiếp `acknowledgePlanSwitch` trong `/api/billing/redeem`; bọc `try/catch` từng đơn trong Cron đối soát PayOS + tự hết hạn đơn `pending > 72h` chống kẹt mã giảm giá (`409 COUPON_ORDER_PENDING`); khóa hạ trạng thái đơn `paid -> pending/cancelled/expired` (`409`) ở `PATCH /api/commercial/orders/:orderCode`.
  - **Entitlement & Bảo mật (`BILL-003`, `BILL-005`):** Bật `{ bypassCache: true }` trên `/api/auth/{me,profile}` & `/api/billing/{checkout,redeem}` xóa độ trễ cache 15 giây sau nâng cấp/webhook/Admin thu hồi; fail-closed về `'free'` khi `planExpiresAt` sai định dạng; đồng bộ đếm `dictationLessons` ở `/api/auth/progress` với Worker; khóa trần body 16KB trên `POST /public/billing/redeem-club`; làm sạch log lỗi `sandbox-confirm`.
  - **Billing UX & Đa nền tảng (`BILL-006`..`BILL-009`):** Làm mới `/api/auth/profile` ngay sau khi kích hoạt gói trong `AccountProfileModal` + bổ sung thông báo gói hết hạn rõ ràng (khẳng định bảo toàn 100% từ vựng & lịch sử học); xử lý URL trả về `/bang-gia?paid=...` & `?cancelled=...` bằng cách xác minh máy chủ qua `GET /api/billing/orders/:orderCode` + `broadcastEntitlementRefetch('paid')` + dọn URL; giới hạn vòng polling đơn hàng tối đa 15 phút & tạm nghỉ khi ẩn tab (`entitlement-sync.ts`), chống double-click & xuống dòng đẹp trên Mobile ở `BillingCheckoutModal`; thêm cuộn `max-h-[90dvh]` cho modal báo giá B2B & thay `AbortSignal.any` cuối cùng trong `useAppUpdater.ts`.
- **Tài liệu mới:** `docs/ai-engineering/BUSINESS_COMMERCIAL_AUDIT.md`, `docs/ai-engineering/PAYOS_BILLING_REVIEW.md`, `docs/ai-engineering/ENTITLEMENT_INTEGRITY_REPORT.md` (cập nhật `TASK_BACKLOG.md`, `MASTER_PLAN.md`, `TEST_REPORT.md`).
- **Kết quả kiểm định cuối (100% XANH):** `tsc` + Worker `tsc` (`0` lỗi), `eslint .` (`0` lỗi, `0` cảnh báo), **`npm test`: 836/836 PASS (`116` suites, `0` fail, `0` skipped)**, `verify:commercial` PASS, `verify:toeic` 24/24 PASS, `preflight:prod` 5/5 PASS, `build:commercial` PASS (`0` rò rỉ), `build:electron` PASS (`2.679` tệp sạch), **`test:e2e`: 11/11 PASS (`0` page errors, `0` console errors)**.
- **Trạng thái Production:** Không có thao tác commit, push, deploy, migration, thay đổi secret hay giao dịch thật nào được thực hiện.

---

## Bàn giao 30/12/2026 (HOÀN TẤT Prompt 4/10 — AI TUTOR & LISTENING ECOSYSTEM DEEP AUDIT & HARDENING · `AI-001`..`AI-012` + `LST-001`..`LST-007` · 831/831 Unit/Integration Tests + 11/11 Playwright E2E PASS · Không chạm Production)
- **Trạng thái Git & Nhánh:** Tiếp nối sạch trên `main` (`b184673` + các bản vá cục bộ Prompt 1–3 `WN-001`..`WN-017`, `ARCH-001`..`ARCH-019`, `LEARN-001`..`LEARN-013` — đã xác minh `LEARN-009` là lỗi đánh số bỏ trống, không phải hạng mục thiếu), giữ nguyên 100% 4 thư mục `wordnest-social-*`, **không** commit/push/deploy Production.
- **Cô My AI Tutor — Bảo mật, Quota, Governance & Streaming (`AI-001`..`AI-012`) + `tests/p4-ai-tutor-listening.test.ts` (6/6 PASS):**
  - **P0 (`AI-001`, `AI-006`, `AI-007`, `AI-008`):** Đóng lỗ hổng vượt quota Aoede TTS không giới hạn qua `POST /public/commercial/quota` (`403 FORBIDDEN_TURN_SEED` khi client gửi `turnId` + giới hạn tốc độ theo user); thay toàn bộ `AbortSignal.any` bằng `combineAbortSignals` + `createTimeoutAbortSignal` an toàn iOS Safari < 17.4 ở 4 caller; bổ sung timeout 90s + xử lý EOF đứt gãy NDJSON + hiển thị nâng cấp gói trên 403/429 (không lộ mã 429/BYOK) ở `useExamTutorTurn.ts`; chặn phím `Enter` gửi trùng lượt trả phí khi `thinking === true` ở `TutorChatInputBar.tsx`.
  - **P1–P2 (`AI-002`..`AI-005`, `AI-009`..`AI-012`):** Đồng bộ cờ `featureFlags.enableAiTutor` lên Worker `POST /public/ai/gemini` & `/tutor-companion`, `/ai-coach`, `/tutor-stt`; đưa `chatHistory` vào trong `UNTRUSTED_STUDENT_INPUT` JSON + chặn vai trò giả mạo + thêm rào chắn chống gen bộ đề TOEIC/IELTS; lọc lỗi Gemini thô trên Worker & 500 trên Admin AI-keys; gắn rate-limit theo `${ip}:${auth.user.id}` trên 6 route phụ; cô lập `chatHistory` theo `questionId`, nối phím `J`/`K` qua `selectQuestionRow` (giữ `ExamStudio.tsx` `1.586` dòng `< 1.600`), tách `spAbortRef`/`wrAbortRef` ở `SpeakingWritingStudio.tsx`, dọn Blob URL/`audio-coordinator`/`vi-VN` ở `InlineTeacherCoachButton.tsx`, sửa tag hoa/thường & `<en>` tách chunk ở `SpeechFirstStreamParser`, giải phóng Promise ở `useTutorVoice.ts`, và đổi input mobile sang `text-base sm:text-xs`.
- **Listening & YouTube Dictation Studio (`LST-001`..`LST-007`):**
  - **P1 (`LST-001`..`LST-003`):** Sửa lỗi `Lặp` (auto-loop) bị `onAudioPause` hủy ngay lập tức bằng `programmaticPauseRef`; gắn `audio-coordinator` & dọn tài nguyên unmount cho Mini-Listening `Audio` trong `InlineAnswerDock.tsx`; thêm `<audio onError>` (nút Thử lại + Đọc bằng giọng máy) & khóa seek `readyState < 1` cho iOS Safari.
  - **P2 (`LST-004`..`LST-007`):** Chuẩn hóa US/UK & số đếm (`20`/`twenty`, `color`/`colour`) trong `evaluateShadowing` và regex Unicode `/[\p{L}\p{N}]/u` trong `getProgressiveWordHint`; sửa lỗi pháo hoa/autoAdvance khi nghe lại bài đã xong & xung đột phím `Alt+Arrow`; tránh cắt mốc >45:00 & tiếng giật `00:00` trước `loadedmetadata` + xóa `mediaSession.metadata` khi unmount; tăng đệm đáy mobile `pb-28 lg:pb-0` tránh che nút.
- **Tài liệu mới:** `docs/ai-engineering/AI_TUTOR_AUDIT.md`, `docs/ai-engineering/LISTENING_ECOSYSTEM_REVIEW.md`, `docs/ai-engineering/AI_LISTENING_TEST_REPORT.md` (cập nhật đồng bộ `TASK_BACKLOG.md`, `MASTER_PLAN.md`, `TEST_REPORT.md`).
- **Kết quả kiểm định cuối (100% XANH):** `tsc` + Worker `tsc` (`0` lỗi), `eslint .` (`0` lỗi, `0` cảnh báo), **`npm test`: 831/831 PASS (`115` suites, `0` fail, `0` skipped)**, `verify:commercial` PASS, `verify:toeic` 24/24 PASS, `preflight:prod` 5/5 PASS, `build:commercial` PASS (`0` rò rỉ), `build:electron` PASS (`2.680` tệp sạch), **`test:e2e`: 11/11 PASS (`0` page errors, `0` console errors)**.
- **Trạng thái Production:** Không có thao tác commit, push, deploy, migration, thay đổi secret hay giao dịch thật nào được thực hiện.

---

## Bàn giao 30/12/2026 (HOÀN TẤT Prompt 3/10 — CORE LEARNING ENGINE COMPLETION & QA · `LEARN-001`..`LEARN-013` · 825/825 Unit/Integration Tests + 11/11 Playwright E2E PASS · Không chạm Production)
- **Trạng thái Git & Nhánh:** Tiếp nối sạch trên `main` (`b184673` + các bản vá cục bộ Prompt 1 `WN-001`..`WN-017` và Prompt 2 `ARCH-001`..`ARCH-019`), giữ nguyên 100% 4 thư mục `wordnest-social-*`, **không** push/deploy Production, **không** chạy migration Production.
- **Hoàn thiện & Kiểm định Lõi Học Tập (`LEARN-001`..`LEARN-008`, `LEARN-010`..`LEARN-013`) + Bộ hồi quy `tests/p3-core-learning-engine.test.ts` (5/5 PASS):**
  - **Từ vựng & FSRS v5 (`LEARN-001`..`LEARN-004`):** Xác minh công thức FSRS v5 trong `src/lib/srs.ts` khớp chuẩn 19 trọng số `w[0..18]`, `R(t=S,S)=0.90`, trần lapse `<= 5d`, lịch `Asia/Ho_Chi_Minh`. Sửa `FlashcardView.tsx` `handleUndo` (`Ctrl+Z`) khôi phục đủ 8 trường `srs*` + `srsUpdatedAt`; thêm `srsUpdatedAt` lên `WordItem` & tách gộp FSRS độc lập trong `pickNewerWord` (`src/lib/sync-merge.ts`) để sửa ghi chú/thư mục từ máy cũ không xóa lịch ôn mới; khóa trần 100 từ Free-tier khi Khôi phục Thùng rác / Hoàn tác xóa mềm trong `vocabSlice.ts`; giữ nguyên `bulkText` + toast giới hạn gói ở `AddWordView.tsx` & giới hạn gợi ý `SpellingView.tsx` tối đa `len - 1`.
  - **Động cơ Đề thi TOEIC & Listening Audio (`LEARN-005`..`LEARN-008`):** Chặn vòng lặp tua ngược audio về đầu Part khi metadata/duration cập nhật (`WordPaperEditor.tsx` ref + `ExamStudio.tsx` `lastPartNumRef`, giữ `ExamStudio.tsx` đúng `1.597` dòng `< 1.600`); ổn định effect `onAudioPlayStateChange` (`InlineAnswerDock.tsx`) & chặn ghi đè `audioEndedAtMs` (`ExamCountdownTimer.tsx`); giới hạn `answeredCount` đúng `exam.questions` trong `gradeExamAttempt`, chống trùng/null `customQuestionOptions`, trả HTTP `400` khi `questionNumbers` lệch đề; giảm tần suất ping cloud-sync của lệnh lưu nháp định kỳ 3s trong `useExamDraft.ts` xuống `>= 30s` để không làm đói debounce cloud-sync.
  - **Sổ Lỗi Sai, Đồng Bộ Offline & Tiến Độ (`LEARN-010`..`LEARN-013`):** Gọi `resolveMistakesFromPractice` trong `createGlobalPendingGradesFlusher` (`AppShell.tsx`) khi chấm bài offline nối mạng lại; gộp & tombstone lỗi ngân hàng câu hỏi tự lắp theo khóa chuẩn `bank:${bankId}` (`sync-merge.ts`, `examSlice.ts`); thêm `clearAllExamDrafts` & xóa sạch nháp/hàng đợi chấm/arcade trong `resetLearningProgress` + lọc `examDrafts` trước mốc reset khi đồng bộ; lọc `!m.resolvedAt` cho mục "cần ôn" & căn thứ 7 ngày theo lịch VN `Date.UTC` ở `HomeView.tsx`.
- **Tài liệu Chuyên sâu mới:** `docs/ai-engineering/CORE_LEARNING_ENGINE_REVIEW.md`, `docs/ai-engineering/LEARNING_DATA_INTEGRITY_REPORT.md`, `docs/ai-engineering/FSRS_VERIFICATION_REPORT.md` (cập nhật đồng bộ `TASK_BACKLOG.md`, `MASTER_PLAN.md`, `TEST_REPORT.md`).
- **Kết quả kiểm định cuối (100% XANH):** `tsc` + Worker `tsc` (`0` lỗi), `eslint .` (`0` lỗi, `0` cảnh báo), **`npm test`: 825/825 PASS (`114` suites, `0` fail, `0` skipped)**, `verify:commercial` PASS, `verify:toeic` 24/24 PASS, `preflight:prod` 5/5 PASS, `build:commercial` PASS (`0` rò rỉ), `build:electron` PASS (`2.676` tệp sạch), **`test:e2e`: 11/11 PASS (`0` page errors, `0` console errors)**.
- **Trạng thái Production:** Không có thao tác deploy, migration, thay đổi secret hay giao dịch thật nào được thực hiện.

---

## Bàn giao 30/12/2026 (HOÀN TẤT Prompt 2/10 — ARCHITECTURE & TECHNICAL FOUNDATION HARDENING · `ARCH-001`..`ARCH-019` · 820/820 Unit/Integration Tests + 11/11 Playwright E2E PASS · Không chạm Production)
- **Trạng thái Git & Nhánh:** Tiếp nối sạch trên `main` (`b184673` + bản vá cục bộ Prompt 1 `WN-001`..`WN-017`), **không** chạm 4 thư mục `wordnest-social-*`, **không** push/deploy Production, **không** chạy migration Production.
- **Gia cố Kiến trúc Nền tảng (`ARCH-001`..`ARCH-019`) & Bộ kiểm thử mới `tests/p2-architecture-hardening.test.ts` (8/8 PASS):**
  - **Đồng bộ & Cách ly Tài khoản (P0/P1):** Reset Zustand RAM + xóa cache lời giải khi tab khác đăng xuất (`ARCH-001`); khóa `createGlobalPendingGradesFlusher` sau khi `hydrateUserProgressFromDb` hoàn tất + chặn callback phiên cũ (`ARCH-002`); tự gộp lại state cục bộ khi có sửa đổi đang bay giữa lệnh `PUT /api/auth/progress` (`ARCH-003`); giữ nguyên `questionNumbers` trong hàng đợi chấm bài offline (`ARCH-004`); chuyển `skipAutoSyncCount` thành cờ boolean chống rò (`ARCH-005`); thêm tombstone `'sw_grading'` & lọc `progressResetAt` cho `swGradingHistory` (`ARCH-006`); khóa trần `maxFsrsWords` Free trong `completeOnboarding` + ghi `settingsUpdatedAt` trong `savePlacementProfile` (`ARCH-007`); reset `examStudioActive` khi khôi phục ErrorBoundary (`ARCH-008`).
  - **Cơ sở dữ liệu D1 & Hiệu năng Truy vấn (`EXPLAIN QUERY PLAN` xác minh thực tế):** Thêm `email IS NOT NULL AND` để SQLite dùng partial index `idx_users_lower_email` (`ARCH-009`); chia lô `IN(...)` tối đa 80 tham số ở `export-snapshot` chống lỗi trần 100 biến D1 + chỉ truy vấn `users`/`user_progress` ở `overview` khi có quyền `canSeeUsers` (`ARCH-010`); viết lại truy vấn `teacher_classes` nóng trong Chat thành `UNION` có index, tối ưu `orders/stats` dùng `idx_orders_paid_at`, chạy song song `/commercial/health` (`ARCH-013`); đề xuất migration chỉ-thêm an toàn `0015_query_indexes.sql` (đã kiểm chứng trong `preflight:prod`, chưa chạy trên Prod) (`ARCH-014`).
  - **API, Hợp đồng Type & Cấu hình:** Chặn CSRF + Auth trước khi đọc/parse 64KB body ở `POST /api/teacher/classes` (`ARCH-012`); đồng nhất `resolvePublicAppOrigin` (chỉ dùng `VERCEL_URL` ở Preview), chuẩn hóa CSP `NEXT_PUBLIC_MEDIA_BASE_URL` qua `new URL().origin`, che `err.message` ở `/api/waitlist` & `/api/admin/overview` (`ARCH-015`); bỏ import `.server.ts` trong `plan-entitlements.ts` (`ARCH-016`); đồng bộ `WordNestDesktopVaultBridge` vào `window.d.ts` (`ARCH-018`); sửa ghi đè `WORDNEST_CLOUD_URL=""` trong `electron/embedded-server.js` (`ARCH-019`).
- **Tài liệu Kiến trúc mới:** `docs/ai-engineering/ARCHITECTURE_REVIEW.md`, `docs/ai-engineering/TECHNICAL_DEBT_REGISTER.md`, `docs/ai-engineering/ARCHITECTURE_DECISIONS.md` (ADR-001..ADR-006).
- **Trạng thái Production:** Không có thao tác deploy, migration, thay đổi secret hay giao dịch thật nào được thực hiện.

---

## Bàn giao 30/12/2026 (HOÀN TẤT Chiến Dịch Kiểm Toán & Hoàn Thiện Tự Hành `WN-001`..`WN-017` · 812/812 Unit/Integration Tests + 11/11 Playwright E2E PASS · Không chạm Production)
- **Trạng thái Git & Nhánh:** Xuất phát từ `main` (`b184673`), giữ nguyên 4 thư mục social media chưa theo dõi (`wordnest-social-*`) của Chủ dự án. Chưa đẩy/deploy lên Production theo ranh giới phê duyệt bảo vệ.
- **Thiết lập Quy tắc & Hồ sơ Kỹ thuật Thường trực (Phase 0–3):**
  - Tạo `.agents/rules/wordnest-engineering-policy.md`, `.agents/workflows/autonomous-engineering-cycle.md`, `.agents/workflows/release-verification.md` tương thích Antigravity (không trùng lặp/ghi đè `AGENTS.md` hay `PROJECT_GOVERNANCE.md`).
  - Lập bộ tài liệu kỹ thuật thống nhất tại `docs/ai-engineering/`: `SYSTEM_MAP.md`, `AUDIT_REPORT.md`, `MASTER_PLAN.md`, `TASK_BACKLOG.md`, `TEST_REPORT.md`, `SECURITY_REPORT.md`.
- **17 lỗi thực tế (1 P0, 6 P1, 7 P2, 3 P3) đã phát hiện từ kiểm toán mã nguồn & sửa triệt để + thêm bộ hồi quy `tests/autonomous-completion-fixes.test.ts` (9/9 PASS):**
  - **P0 (`WN-001`):** Vá lỗi SQL crash `no such column: at` trên Cloudflare D1 Worker `GET /api/admin/audit-logs` (`created_at AS at` / `ORDER BY created_at DESC`).
  - **P1 (`WN-002`..`WN-007`):** Chặn hồi sinh `deviceId` đã thu hồi trên Cloud Gateway Worker `/public/auth/login` & `/verify-2fa`; đóng lỗ hổng lọt `mini_listening` trả phí trong `mistake_drill` & `previewCustomExam`; nối phạm vi luyện từng Part (`activePartScope.questionNumbers`) lên máy chủ chấm điểm `POST /api/exams/[id]/grade` & sửa đếm `answeredCount` trên `ExamStudio.tsx`; lưu & đồng bộ `onboardingCompleted` + `learnerLevel` qua Cloud Progress Sync; gắn cờ `grantedClubEntitlement: false` cho thành viên CSV không cấp gói CLB; bổ sung `GET /public/system-status` cho Desktop Cloud Gateway, mở quyền đọc `system_config_v1` cho mọi scope Admin, đồng bộ `freeDailyTutorTurns = 3` (SSOT), và thực thi thật 4 cờ `enableSelfSignup`, `enablePayosCheckout`, `enableCommunityChat`, `enableAiTutor`.
  - **P2–P3 (`WN-008`..`WN-017`):** Xóa rò rỉ PII & ghi đè xung đột ở `POST /public/waitlist`; chặn lộ tồn tại User/Admin trước kiểm tra quan hệ & rate-limit ở Chat `/blocks` & `/reports`; xóa `approvedVaultDirs` khi chuyển/khóa phân vùng Electron; nối `POST /api/billing/reconcile` qua Worker ở chế độ Cloud Gateway; thêm rate-limit `examKeysRead` cho `GET /api/exams/[id]/keys`; sửa race hydration ở `FlashcardView.tsx`; sửa 2 selector E2E bị lệch sau đợt redesign UI ở `scripts/e2e-verify.mjs` (Suite 8 & 11); sửa thông báo lỗi HTTP 413 ở `tutor-companion`; đồng bộ giới hạn thiết bị Admin (`10`) trên `PUT /public/devices`; làm rõ chú thích `MEDIUM-5` ở `payos-routes.ts`.
- **Kết quả kiểm định cuối (100% XANH):** `tsc` + Worker `tsc` (`0` lỗi), `eslint` (`0` lỗi, `0` cảnh báo), **`npm test`: 812/812 PASS (`0` fail, `0` skipped)**, `verify:commercial` PASS, `verify:toeic` 24/24 PASS, `preflight:prod` 5/5 PASS, `build:commercial` PASS (`0` rò rỉ), `build:electron` PASS (`2.676` tệp sạch), **`test:e2e`: 11/11 PASS (`0` page errors, `0` console errors, `0px` tràn ngang Desktop & Mobile)**, `npm audit --omit=dev` (`0` critical, `0` high).
- **Trạng thái Production & Bước tiếp theo:** Production (`www.wordnest.io.vn` & Worker `0cedb0cb`) chưa bị chạm. Cần Chủ dự án duyệt để commit/push và triển khai Worker + Web Production (0 migration D1).

---

## Bàn giao 29/12/2026 (HOÀN TẤT Prompt 11 — ADMIN SUPER CONTROL CENTER & FULL PLATFORM AUTHORITY · 802/802 Unit/Integration Tests + 11/11 E2E + 6/6 Live Browser P11 Probes PASS · Zero Schema Migration Required)
- **Trạng thái Git & Nhánh:** Triển khai trọn gói trên `feature/admin-super-control-center`, gộp `--no-ff` vào `integration/wordnest-production-readiness` và push lên `origin`. **`main` giữ nguyên an toàn tại `377d1ea`** (Production live không bị chạm).
- **Nâng cấp Bảo mật & Phân quyền (RBAC Backend-Enforced):**
  - Đóng lỗ hổng edge-case `adminScopes: null` ở chế độ `local_file` trong `src/lib/auth-db.server.ts` (đồng bộ 100% với Worker D1 — không bao giờ tự nâng quyền Admin có scope lên `owner`).
  - Mở rộng `AdminPortalSectionId` & `ADMIN_SECTION_SCOPES` trong `src/lib/admin-rbac.ts` thêm phân khu `config` (`['sys_ops', 'owner']`); riêng bật/tắt **Chế độ bảo trì (Maintenance Mode)** và **Khôi phục phiên bản cấu hình (Rollback)** khóa cứng chỉ **Super Admin (`owner`)**.
- **Hệ thống Backend & API mới (không cần migration D1 — dùng bảng `app_settings` sẵn có):**
  - `src/lib/system-config.server.ts`: Lưu cấu hình vận hành (`system_config_v1`) + lịch sử 10 phiên bản (`system_config_history_v1`) hỗ trợ rollback 1 chạm & kiểm tra URL an toàn cho CTA banner.
  - `GET/PUT /api/admin/system-config`: Kiểm tra CSRF, RBAC (`sys_ops` / `owner`), lý do bắt buộc (`validateAdminReason`), idempotency phân tán (`claimAdminIdempotencyDistributed`), và ghi Audit Log.
  - `GET /api/system-status`: Endpoint công khai siêu nhẹ (chỉ trả trạng thái bảo trì, banner, feature flags — không lộ secret).
  - `GET /api/admin/audit-logs` (Next.js + Cloudflare Worker): Tra cứu, lọc (`q`, `actor`, `action`, `result=ok|denied|failed`), phân trang nhật ký kiểm toán.
  - `GET /api/admin/export-csv`: Xuất CSV chuẩn RFC-4180 có UTF-8 BOM, chống tiêm công thức Excel/Sheets (CWE-1236) cho 6 tài nguyên (`users`, `orders`, `audit_logs`, `coupons`, `waitlist`, `feedback`), phân quyền theo từng tài nguyên & tự ghi Audit Log.
- **Giao diện Admin Super Control Center:**
  - Thêm tab **`Cấu hình & Thông báo`** (`src/components/admin/tabs/AdminSystemConfigTab.tsx`): Bật/tắt Chế độ bảo trì (khóa Owner), soạn Banner thông báo toàn hệ thống có **Xem trước trực tiếp**, bật/tắt Feature Flags & Giới hạn nghiệp vụ, và Lịch sử thay đổi + nút Khôi phục 1 chạm.
  - Thêm **Tìm nhanh toàn cục `Ctrl+K`** (`src/components/admin/AdminGlobalSearchModal.tsx`) và tách modal tài khoản (`src/components/admin/AdminUserAccountModals.tsx`) giữ `AdminPortalShell.tsx` gọn 1.179 dòng (< 1.200 dòng chuẩn kiến trúc).
  - Thêm nút **Xuất CSV** vào `AdminUsersTab.tsx` & `AdminSystemTab.tsx`; tích hợp Banner thông báo + cổng Chế độ bảo trì (Admin luôn đi qua được) vào `src/components/AppShell.tsx` tự làm mới ngay khi chuyển giữa chế độ Admin/Học viên.
- **Kết quả kiểm định cuối cùng (Final Super Admin Authority Verification):** `tsc` + Worker `tsc` (`0` lỗi), `eslint` (`0` lỗi, `0` cảnh báo), **`npm test`: 803/803 PASS (`0` fail, `0` skipped)** (bao gồm `tests/p11-admin-super-control.test.ts` & `tests/p11-super-admin-authority-matrix.test.ts` kiểm chứng 20+ route backend cho Owner / Scoped Admin / Learner + sửa chính xác cờ `canEditConfig: hasAdminScope(auth.user, 'sys_ops')` trong `GET /api/admin/system-config`), `verify:commercial` PASS, `verify:toeic` 24/24 PASS, `preflight:prod --strict` PASS, `build:commercial` PASS, `build:electron` PASS, **`test:e2e`: 11/11 PASS**, và **6/6 Live Browser Playwright P11 Checks PASS** (Desktop `1440×900` + Mobile `390×844`, `0px` tràn ngang, `0` lỗi console/page).
- **Tổng kết Authority Matrix:** 5/11 module `FULLY VERIFIED` (Users/RBAC/Owner, Devices, System Config/Maintenance/Rollback, Audit Logs/Health/D1/2FA/Export, Chat Moderation); 6/11 module `PARTIALLY VERIFIED` (Subscriptions, Orders/PayOS, Coupons, Classes, AI Keys/Quota, Content/Feedback — minh bạch các năng lực mở rộng chưa có endpoint backend); Automated PayOS Refund `NOT IMPLEMENTED`. Không có nút giả chỉ có UI.
- **Để đưa lên Production (`www.wordnest.io.vn`):** Chỉ cần tạo PR gộp `integration/wordnest-production-readiness` vào `main` + deploy lại Worker Production (`wrangler deploy` — không cần migration D1).

---

## Bàn giao 29/12/2026 (HOÀN TẤT CHƯƠNG TRÌNH 10/10 — Prompt 10/10: Nghiệm Thu Production Cuối Cùng & Bàn Giao Vận Hành · 17/17 Live Prod Probes PASS · 801/801 Test + 11/11 E2E PASS · Quyết Định: `PRODUCTION LIVE — OPTIONAL FEATURES REMAIN`)
- **Trạng thái Git & Nhánh:** `main` (`377d1ea`, PR #2) đang chạy sống trên `https://www.wordnest.io.vn` (Vercel `3hv95AiqU2bzEX5bK6rEzR98L86Q`) & Worker `0cedb0cb-14d6-457b-992c-25b9645a4f11`. Tài liệu nghiệm thu Prompt 10 được commit trên `feature/final-production-acceptance` và gộp sạch vào `integration/wordnest-production-readiness`.
- **Kiểm chứng sống Production (17/17 probes PASS — 0 lỗi):**
  - Web: `/` (`200`, không dính URL Staging), 5 trang thương mại/pháp lý (`200`, `/bang-gia` không lộ `pro_test_2k`), `/sitemap.xml` (7 URLs), `/robots.txt` (`Allow: /`), `/api/health` (`200`, `commercialBuild: true`, `X-Request-Id`, HSTS, `X-Frame-Options: DENY`, không `noindex`), `/api/auth/providers` (`emailOtpEnabled: true, resendConfigured: true, googleEnabled: false`), copyright `404`, private R2 `401`, apex `308 → www`.
  - Worker & D1: `/health` (`200`, `db: "ok", r2Bound: true, X-Request-Id`), `/public/billing/return` (`200`), `/api/assets/...` (`401`), fake PayOS HMAC (`401`), D1 `wordnest-db` (`0.32 ms`, `users: 4, orders: 1, subscriptions: 1, user_progress: 4`, 31 bảng · 49 index).
  - Backup: `.backups/d1-production-prelaunch.sql` xác nhận lại khớp từng bit SHA-256 `09c3f934e0448656be79e23d0975e9242ed9c7e421330a81bfcdf25b2bd14b19` + Time Travel bookmark `00000374-00000002-00005150-423413da790b3f6c1556df0e6b792a50`.
- **Bộ tài liệu bàn giao cuối cùng đã xuất bản:** `FINAL_PRODUCTION_ACCEPTANCE.md`, `FINAL_OPERATIONAL_HANDOVER.md`, `FINAL_INCIDENT_RESPONSE.md`, `FINAL_BACKUP_RECOVERY_STATUS.md`, `FINAL_SECURITY_STATUS.md`.
- **4 việc tùy chọn sau ra mắt dành cho Chủ dự án:** (1) Thêm Google OAuth Client riêng cho Production nếu muốn bật nút Google Login; (2) Điền `NEXT_PUBLIC_OPERATOR_*` pháp lý thật trên Vercel Production; (3) Cài cảnh báo ngân sách Google Cloud Billing (`500k–1M VND/tháng`) trước `01/01/2027`; (4) Gắn 2 link `/api/health` & Worker `/health` vào UptimeRobot miễn phí.

---

## Bàn giao 29/12/2026 (Hoàn tất Prompt 9/10 — TRIỂN KHAI PRODUCTION CHÍNH THỨC THÀNH CÔNG · `https://www.wordnest.io.vn` & Worker `0cedb0cb` LIVE · 10/10 Smoke Test Production PASS · Quyết Định: `PRODUCTION DEPLOYED WITH LIMITED VERIFICATION`)
- **Git & Release PR:** Đã tạo và gộp sạch Release PR #2 (`https://github.com/ngphatdat1311/WORDNEST/pull/2`) từ `integration/wordnest-production-readiness` (`ad36918`) vào `main` (**commit `377d1ea`**).
- **Sao lưu & Migration Production D1 (`wordnest-db` — `20dd9b84-efe0-415e-a7c5-df4c22466609`):**
  - Pre-migration Time Travel Bookmark: `00000374-00000002-00005150-423413da790b3f6c1556df0e6b792a50`.
  - Pre-launch SQL backup: `.backups/d1-production-prelaunch.sql` (`733,421 bytes`, SHA-256 `09c3f934e0448656be79e23d0975e9242ed9c7e421330a81bfcdf25b2bd14b19`, kiểm chứng khôi phục SQLite tạm `PRAGMA integrity_check = ok`, `0` lỗi khóa ngoại).
  - Áp dụng 4 migration bổ sung an toàn (`0011` → `0014`), bỏ qua `0005`/`0009` do `admin_scopes` đã tồn tại. Sau migration: **`users: 4`, `orders: 1`, `subscriptions: 1`, `user_progress: 4`** (0 mất dữ liệu), **31 bảng · 49 chỉ mục**, bookmark `00000375-00000014-00005150-ee57b1013527deeff4f108784d572256`.
- **Triển khai Production Cloudflare Worker (`wordnest-d1-api`):**
  - **Version ID:** `0cedb0cb-14d6-457b-992c-25b9645a4f11` (Startup `11 ms`, Cron `*/5 * * * *`), gắn `DB` (`wordnest-db`) + `EXAM_ASSETS` (`wordnest-exam-assets-private` đã xác nhận có dữ liệu) + `[vars]` (`APP_ORIGIN = https://www.wordnest.io.vn`, `WORDNEST_EMAIL_FROM`, `STRICT_PROGRESS_CAS = 1`).
  - Live `/health` → HTTP `200`, `db: "ok"`, `r2Bound: true`, `X-Request-Id`.
- **Triển khai Vercel Production (`https://www.wordnest.io.vn`):**
  - Deploy trực tiếp từ `main` (`377d1ea`), Inspect `https://vercel.com/dat-fc7b/wordnest/3hv95AiqU2bzEX5bK6rEzR98L86Q`, Aliased `https://www.wordnest.io.vn`.
  - **10/10 Live Production Smoke Tests PASS:** `/api/health` (`200`, `commercialBuild: true`, `X-Request-Id`, không `noindex`), apex `wordnest.io.vn` `308 → www.wordnest.io.vn`, `/robots.txt` (`Allow: /` + `Sitemap:`), `/exams-latex/toeic-ets-2024-rc-t1.tex` (`404`), `/api/auth/providers` (`emailOtpEnabled: true`, `resendConfigured: true`, `webAuthUrl: https://wordnest.io.vn/?login=1`, `googleEnabled: false`), `/api/exam-pack-asset` (`401`), 6 trang thương mại/pháp lý (`200`), Worker PayOS invalid HMAC (`401`), Worker Private R2 unauth (`401`).
- **Hạng mục tùy chọn/chủ dự án còn lại sau Go-Live (không chặn hoạt động lõi):** Thêm `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` riêng cho Production (nếu muốn bật nút Đăng nhập Google trên `www.wordnest.io.vn`), điền `NEXT_PUBLIC_OPERATOR_*` pháp lý, thêm `NEXT_PUBLIC_MEDIA_BASE_URL` nếu muốn gắn custom domain R2 CDN, xác nhận tắt `WORDNEST_ENABLE_2K_TEST_SKU=0` sau 1 lượt test sống, và đặt trần chi phí Google Cloud Billing trước `01/01/2027`.

---

## Bàn giao 29/12/2026 (Hoàn tất Prompt 8/10 — Chuẩn Bị Hạ Tầng Production, Diễn Tập Backup/Restore Thật, Guard Migration/CI/CD & `X-Request-Id` · 801/801 Test PASS · Quyết Định: `PRODUCTION PREPARATION COMPLETE WITH OWNER ACTIONS`)
- **Trạng thái Git & Nhánh:** Xuất phát từ `integration/wordnest-production-readiness` (`d56343a`), triển khai trên `feature/production-infrastructure-readiness`, gộp `--no-ff` vào `integration/wordnest-production-readiness` và push lên `origin`. **`main` nguyên vẹn tại `795005f`**, **KHÔNG** chạm/sửa/deploy bất kỳ tài nguyên Production nào.
- **Các hạng mục kỹ thuật & diễn tập hoàn tất trong Prompt 8:**
  1. **Kiểm kê chỉ-đọc Production (Cloudflare & Vercel):** Xác nhận tách biệt 100% giữa Production (`wordnest-db` `20dd9b84-efe0-415e-a7c5-df4c22466609`, `wordnest-media`, `wordnest-exam-assets-private`, 11 secret Worker Prod, 20 biến Vercel Prod) và Staging (`wordnest-db-staging`, `staging.wordnest.io.vn`). Phát hiện thiếu `APP_ORIGIN`/`WORDNEST_EMAIL_FROM` trên Worker Prod và thiếu `NEXT_PUBLIC_MEDIA_BASE_URL`, `GOOGLE_CLIENT_ID`/`SECRET` (Prod), `NEXT_PUBLIC_OPERATOR_*` trên Vercel Prod (đã ghi rõ vào checklist Prompt 9).
  2. **Diễn tập Sao lưu & Khôi phục Dữ liệu thật (`scripts/d1-backup-verify.mjs` / `npm run db:backup:verify`):** Export live `wordnest-db-staging` (`15,846 bytes`, SHA-256 `02975e60d4620f27097b1bd2594fedb2ed7b5489d39127c8c8428c7d45f065c7`, max stmt `231 bytes`, `mr15Warn: false`), khôi phục vào SQLite tạm đạt `PRAGMA integrity_check = ok`, `0` lỗi khóa ngoại, đủ **30 bảng · 49 chỉ mục**.
  3. **Script Migration có khóa an toàn (`scripts/d1-safe-migrate.mjs` / `npm run db:migrate:safe`):** Bắt buộc `--env` + `--database-id` khớp `wrangler.toml`, khóa `--confirm-production-migration`, mặc định `--dry-run`, tự chặn `0005` nếu `admin_scopes` đã tồn tại.
  4. **Observability & CI/CD Hardening:** Truyền `X-Request-Id` trên Worker & `/api/health`, bọc `try/catch` toàn bộ `/public/*` Worker, thêm `testSkuEnabled` vào `/api/admin/internal-health`, che lỗi thô `d1Status.detail`, thêm `otp|phone` vào redaction, thêm `timeout-minutes` vào `ci.yml`/`build.yml` và khóa kiểm tra tổ tiên nhánh `main` cho tag `v*` trong `build.yml`.
  5. **Bộ 7 tài liệu vận hành Production:** `PRODUCTION_INFRASTRUCTURE_READINESS.md`, `PRODUCTION_DATABASE_MIGRATION_PLAN.md`, `PRODUCTION_BACKUP_RECOVERY.md`, `PRODUCTION_MONITORING_RUNBOOK.md`, `PRODUCTION_INCIDENT_RESPONSE.md`, `PRODUCTION_ROLLBACK_PLAN.md`, `PRODUCTION_LAUNCH_CHECKLIST.md`.
- **Kết quả kiểm định:** `tsc` + Worker `tsc` (`exit 0`), `eslint` (`exit 0`), **`npm test`: 801/801 PASS (0 fail, 0 skipped)**, `verify:commercial` PASS, `verify:toeic` 24/24 PASS, `preflight:prod` 5/5 PASS, `build:commercial` PASS, `build:electron` PASS, **`test:e2e`: 11/11 PASS**, **`smoke:staging`: 4/4 PASS**.

---

## Bàn giao 29/12/2026 (Hoàn tất 100% Thiết Lập Staging Thực Tế — `https://staging.wordnest.io.vn` LIVE · Đủ 9/9 Secret Worker + Google OAuth + Resend + Gemini + PayOS Staging · Sẵn Sàng Cho Prompt 8/10)
- **ĐÃ LÀM XONG HOÀN TOÀN (các phiên sau TUYỆT ĐỐI KHÔNG làm lại):**
  1. **Tên miền & Frontend Vercel Staging (`https://staging.wordnest.io.vn`):** Đã gắn nhánh `integration/wordnest-production-readiness`, trỏ CNAME Cloudflare (`DNS only`), chứng chỉ HTTPS xanh, deploy thành công (Inspect `6cSw9UbuU8Ttyv7D5ggsGsff4oEX`). Production `www.wordnest.io.vn` & `main` (`795005f`) nguyên vẹn 100%.
  2. **Đồng bộ 4 secret mật mã cốt lõi:** `WORKER_SECRET`, `SESSION_SECRET`, `SECRETS_ENC_KEY`, `CRON_SECRET` đã đồng bộ giống hệt nhau giữa Cloudflare Worker (`--env staging`) và Vercel Preview (`integration/wordnest-production-readiness`), kèm 11 biến cấu hình Staging + `WORDNEST_ADMIN_PASSWORD` riêng cho Staging.
  3. **Google OAuth Staging:** Đã tạo Client riêng `WordNest Staging` với Redirect URI `https://staging.wordnest.io.vn/api/auth/google/callback`, nạp vào Vercel Preview (`integration/wordnest-production-readiness`). Kiểm chứng sống: `googleEnabled: true` và `/api/auth/google/start` chuyển hướng `307` chuẩn xác.
  4. **Resend Staging:** Đã tạo API key riêng `wordnest-staging`, nạp đủ 2 nơi (Vercel Preview & Worker `--env staging`). Kiểm chứng sống: `resendConfigured: true`.
  5. **Gemini Staging:** Đã tạo API key riêng `wordnest-staging`, nạp đủ 2 nơi (Vercel Preview & Worker `--env staging`).
  6. **PayOS Staging:** Đã tạo kênh thanh toán riêng `WordNest Staging` trên `my.payos.vn`, trỏ Webhook URL về `https://wordnest-d1-api-staging.wordnest-phatdat.workers.dev/webhooks/payos`, nạp đủ 3 khóa (`PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`) lên Worker `--env staging` (xác nhận đủ **9/9 secrets** trên `wordnest-d1-api-staging`).
  7. **Kiểm chứng sống toàn phần (`https://staging.wordnest.io.vn` + Staging Worker):** `/api/health` `200`, `/robots.txt` `Disallow: /`, `/exams-latex/toeic-ets-2024-rc-t1.tex` `404`, `/api/auth/providers` (`googleEnabled: true, resendConfigured: true`), `/api/exam-pack-asset` `401`, `npm run smoke:staging` **4/4 PASS**.
- **Bước tiếp theo (Prompt 8/10):** Chạy kiểm thử E2E giao dịch & luồng người dùng thật trên `https://staging.wordnest.io.vn` (OTP email, Google OAuth, PayOS 2.000đ + webhook, Gia sư AI Cô My + hoàn lượt quota).

---

## Bàn giao 29/12/2026 (Hoàn tất Prompt 7/10 — Gia Cố Toàn Diện Staging, Sửa 12 Lỗi Thực Tế Về Vercel/OAuth/PayOS/AI Refund, Redeploy Staging Worker & CORS R2 · 797/797 Test PASS · Quyết Định: `PARTIALLY COMPLETED — OWNER ACTION REQUIRED`)
- **Trạng thái Git & Nhánh:** Xuất phát từ `integration/wordnest-production-readiness` (`577ee74`), triển khai trên nhánh `feature/staging-full-deployment`, gộp `--no-ff` vào `integration/wordnest-production-readiness` và đẩy lên `origin`. **`main` giữ nguyên tuyệt đối tại `795005f`**, tài nguyên Production không bị chạm tới.
- **12 lỗi thực tế đã phát hiện (qua 3 subagent độc lập A/B/C) và sửa triệt để ngay trong phiên:**
  1. **Vercel Git-connected Copyright Leak (`scripts/verify-commercial-clean.mjs`, `package.json`):** Bật tự động quét sạch 253 tệp bên thứ ba trong `public/` khi chạy `build:commercial` trên container Vercel (`VERCEL=1` + `--allow-vercel-public-scrub`), tuyệt đối không chạm `public/` ở máy dev cục bộ.
  2. **Staging SEO Indexing Leak (`src/app/robots.ts`, `next.config.ts`):** Tự động trả `Disallow: /` và header `X-Robots-Tag: noindex, nofollow` khi chạy trên Vercel Preview hoặc domain `staging.*`.
  3. **PayOS Return URL 404 trên Staging (`cloudflare/d1-worker/wrangler.toml`):** Đổi `PAYOS_RETURN_BASE_URL` sang Staging Worker `https://wordnest-d1-api-staging.wordnest-phatdat.workers.dev` để `/public/billing/return` trả HTTP `200 HTML` (đã redeploy Worker Staging Version `bb710d9b-287d-4285-a1d7-09a1a7b4e354` & kiểm chứng live).
  4. **R2 Staging CORS (`scripts/upload-media-to-r2.mjs`):** Bổ sung `https://staging.wordnest.io.vn` vào `R2_ALLOWED_CORS_ORIGINS` và áp dụng CORS live lên bucket `wordnest-media-staging`.
  5. **Electron Staging Web-Auth & Preview URL (`electron/embedded-server.js`, `src/lib/app-config.ts`, auth routes, `email-resend.server.ts`):** Cho phép `WORDNEST_APP_URL`/`NEXT_PUBLIC_APP_URL` trong `RUNTIME_ENV_ALLOWLIST` và ưu tiên `WORDNEST_APP_URL` → `NEXT_PUBLIC_APP_URL` → `VERCEL_URL` (preview) trong `getPublicAppOrigin()`.
  6. **Auth/OAuth/OTP Hardening:** Kiểm tra `dbIsDeviceActive` + `crypto.timingSafeEqual` trên Google OAuth callback; cập nhật `DEVICE_COOKIE_NAME` sau khi xoay vòng thiết bị ở `login`, `verify-2fa`, `google/callback`; kiểm tra `isValidPassword` TRƯỚC khi đốt OTP ở `forgot-password/reset`; chặn `isCloudGatewayMode()` sớm ở `register/verify` và `forgot-password/reset`; thêm thông báo tiếng Việt `admin_google_blocked`.
  7. **Resend & Billing Log Hygiene:** Che giấu lỗi thô `data.message` từ Resend trong HTTP 503; chỉ log `err.name` ở các route OTP và billing webhook/reconcile.
  8. **Hoàn lượt AI Quota Direct-D1 đủ 100% đường lỗi:** Bổ sung `consumptionReceipt` + `refundQuotaIfConsumed` cho `tutor-tts` (khi Gemini TTS rơi về Edge Neural 0đ), 3 chế độ còn thiếu của `tutor-companion` (`dictation_coach`, `shadowing_coach`, `leech_coach`), và nhánh non-stream của `youtube/transcript`.
  9. **CAS Retry cho Admin Manual-Fulfill (`cloudflare/d1-worker/src/payos-routes.ts`):** Cho phép vòng retry CAS xử lý đơn `expired`/`cancelled` khi Admin truyền `allowRescueFromExpired: true` trong khi vẫn giữ nguyên luật bảo mật `MEDIUM-5` (webhook tự động không tự hồi sinh đơn hết hạn).
  10. **Công cụ Smoke Staging tái sử dụng (`scripts/staging-smoke.mjs` + `npm run smoke:staging`):** Đạt **4/4 PASS live** trên `wordnest-d1-api-staging` và sẵn sàng kiểm tra thêm 5 cổng Web ngay khi gắn `STAGING_WEB_URL=https://staging.wordnest.io.vn`.
- **Kết quả toàn bộ 11 cổng kiểm định:** `tsc` + Worker `tsc` (`exit 0`), `eslint` (`exit 0`), **`npm test`: 797/797 PASS (0 fail, 0 skipped)**, `verify:commercial` PASS, `verify:toeic` 24/24 PASS, `preflight:prod` 5/5 PASS, `build:commercial` PASS, `build:electron` PASS, **`test:e2e`: 11/11 PASS**, **`smoke:staging`: 4/4 PASS**.
- **Hạng mục còn lại cần Chủ dự án:** Đăng nhập Vercel CLI (`npx vercel login`) hoặc cấu hình Vercel Dashboard để deploy Frontend Staging (`staging.wordnest.io.vn`), đồng bộ 4 secret mật mã, nạp 5 secret đối tác ngoài (`PAYOS_*` sandbox, `RESEND_API_KEY`, `GEMINI_API_KEY`), và thêm Google OAuth Redirect URI Staging.

---

## Bàn giao 29/12/2026 (Hoàn tất Prompt 6/10 — Cấp Phát & Xác Minh Trực Tiếp Hạ Tầng Cloudflare STAGING Biệt Lập · D1/R2/Worker Staging LIVE & XANH · 789/789 Test PASS · Quyết Định: `PARTIALLY READY — OWNER ACTION REQUIRED`)
- **Trạng thái Git & Nhánh:** Xuất phát từ `integration/wordnest-production-readiness` (`acdb40b`), triển khai trên nhánh `feature/staging-infrastructure-provisioning`, gộp `--no-ff` vào `integration/wordnest-production-readiness` và đẩy lên `origin`. **`main` giữ nguyên tuyệt đối tại `795005f`**; toàn bộ tài nguyên Production (`wordnest-db`, `wordnest-media`, `wordnest-exam-assets-private`, `wordnest-d1-api`) không bị chạm tới.
- **Hạ tầng Cloudflare STAGING đã cấp phát & kiểm chứng trực tiếp (live):**
  1. **D1 Staging:** `wordnest-db-staging` (`db1873b6-8fab-49bc-9717-81c20d449872`, APAC) — đã áp `schema.sql` (80 câu lệnh / 13.75 ms, **30 bảng · 49 chỉ mục**).
  2. **R2 Staging:** `wordnest-media-staging` (public) & `wordnest-exam-assets-staging` (private, gắn `EXAM_ASSETS`).
  3. **Worker Staging:** `https://wordnest-d1-api-staging.wordnest-phatdat.workers.dev` (Version ID `1c3b370c-f9da-44eb-856c-2af705d624ef`), đã nạp 4 bí mật mật mã riêng cho Staging qua stdin (`WORKER_SECRET`, `SESSION_SECRET`, `SECRETS_ENC_KEY`, `CRON_SECRET` — không lộ giá trị) + `[env.staging.vars]` tách biệt hoàn toàn với Production.
  4. **Smoke test trực tiếp trên Staging:**
     - `GET /health` → HTTP `200` `{"ok":true,"engine":"cloudflare-d1","db":"ok","r2Bound":true,"cloudGateway":true,"maxActiveDevices":2}`
     - Private R2 ACL → `unauth=401`, `free=403`, `pro=200` + `Cache-Control: private, no-store, max-age=0`
     - Direct-D1 AI Quota Refund trên D1 Staging thật → `1 → 0`, gọi lặp cùng `refundId` trả `duplicate: true, refunded: false` (đã dọn sạch dữ liệu giả lập).
- **Gia cố tự động:** Nâng cấp `scripts/preflight-prod-check.mjs` chặn R2/URL Production trong `[env.staging]` + thêm bộ test `tests/p6-staging-isolation.test.ts` (2/2 PASS).
- **Kết quả kiểm định:** `tsc` + Worker `tsc` (`exit 0`), `eslint` (`exit 0`), **`npm test`: 789/789 PASS (0 fail, 0 skipped)**, `verify:commercial` PASS, `verify:toeic` 24/24 PASS, `preflight:prod` 5/5 PASS, `build:commercial` PASS, `build:electron` PASS, **`test:e2e`: 11/11 PASS**.
- **Việc còn lại cần Chủ dự án (để hoàn tất 100% Staging Frontend + Tích hợp ngoài):** Nạp 5 bí mật nhà cung cấp ngoài cho Staging (`PAYOS_*` sandbox, `RESEND_API_KEY`, `GEMINI_API_KEY`), deploy Frontend Staging (`staging.wordnest.io.vn`) trên Vercel Preview/Staging và thêm Google OAuth redirect URI Staging.

---

## Bàn giao 29/12/2026 (Hoàn tất Prompt 5 — Chứng Nhận Phát Hành Cuối Cùng & Quyết Định GO/NO-GO · Vá Nốt 6/7 Route AI Quota Refund, Minh Bạch Pháp Lý, CI Parity & A11y · 787/787 XANH · Quyết Định: `A. ENGINEERING READY — READY FOR STAGING`)
- **Trạng thái Git & Nhánh:** Xuất phát từ `integration/wordnest-production-readiness` (`c7671cb`), triển khai trên nhánh `feature/final-release-certification`, gộp `--no-ff` vào `integration/wordnest-production-readiness` và đẩy lên `origin`. Toàn bộ **10 nhánh tính năng** đã được tích hợp sạch (0 xung đột). **`main` giữ nguyên tuyệt đối tại `795005f`**, `package-lock.json` giữ nguyên 100%.
- **Các điểm vá cuối cùng hoàn tất trong Prompt 5 (từ 4 đặc vụ chứng nhận độc lập A/B/C/D):**
  1. **Bảo mật tổng thể (Agent A):** **0 lỗi mới** trên cả 5 miền (XSS/SQLi, SSRF, Electron IPC/sandbox, CSP/headers, log hygiene). `npm audit --omit=dev`: `0` critical, `0` high, `2` moderate (`semver` lồng trong `electron-updater` tùy chọn — không thể khai thác trên WordNest, không ảnh hưởng Web).
  2. **Hoàn lượt AI Quota Direct-D1 đủ 7/7 route AI (Agent B — Cao):** Nối `refundQuotaIfConsumed()` vào toàn bộ 6 route AI còn lại (`tutor-companion` gồm cả lượt chấm Speaking & Writing trả phí `sw_grades`, `youtube/transcript` gồm lượt `ytai`, `ai-coach`, `tutor-stt`, `translate`, `lookup`) — kiểm chứng tự động đủ 7/7 route trong `tests/p4-staging-deployment-hardening.test.ts`.
  3. **Pháp lý & Thanh toán (Agent B):** Bổ sung minh bạch Cookie thiết yếu / `localStorage`, đối tác hạ tầng & AI (`Cloudflare`, `Google Gemini API`), gói `Lớp Học / CLB` vào `chinh-sach-bao-mat`; bổ sung miễn trừ điểm tham khảo AI & `swGradeLimit` vào `dieu-khoan`; giữ tách chặt `confirmPlanSwitch` trên `/api/billing/redeem`.
  4. **CI & UX/A11y (Agent C & D):** Thêm `npm run preflight:prod` vào `.github/workflows/build.yml`; sửa thứ tự `trim()` `NEXT_PUBLIC_APP_URL` ở `/api/auth/providers`; cho phép `http(s)://` + sửa phụ đề Desktop trên `LoginGate.tsx`; thêm `useModalEscape` cho `TranscriptOutlineDrawer.tsx`.
- **Kết quả toàn bộ 10 cổng chất lượng cuối (100% XANH):**
  - `npx tsc --noEmit` (`exit 0`) | Worker `tsc` (`exit 0`) | `npm run lint` (`exit 0`)
  - `npm test`: **`787/787 PASS (0 fail, 0 skipped)`**
  - `verify:commercial` PASS | `verify:toeic` 24/24 PASS | `preflight:prod` 5/5 PASS | `build:commercial` PASS | `build:electron` PASS | `test:e2e`: **11/11 PASS**
- **Hồ sơ chứng nhận cuối cùng:** `FINAL_RELEASE_CERTIFICATION.md`, `FINAL_SECURITY_REVIEW.md`, `FINAL_RELEASE_BLOCKERS.md`, `FINAL_TEST_EVIDENCE.md`.
- **Quyết định cuối cùng:** **`A. ENGINEERING READY — READY FOR STAGING`** (0 lỗi kỹ thuật chặn; chưa cấp `C` vì chưa triển khai & smoke test Staging thực tế theo `STAGING_ENVIRONMENT_SETUP.md`).

---

## Bàn giao 29/12/2026 (Hoàn tất Prompt 4 — Đóng Nốt 2 Hạng Mục Mã Nguồn Direct-D1 Quota Refund & Electron OTP, Chuẩn Hóa Bộ Lệnh Triển Khai Staging · 787/787 XANH · 0 Bỏ Qua · Quyết Định: `READY FOR STAGING DEPLOYMENT`)
- **Trạng thái Git & Nhánh:** Xuất phát từ `integration/wordnest-production-readiness` (`5ab6b9e`), triển khai trên nhánh `feature/staging-deployment`, gộp `--no-ff` vào `integration/wordnest-production-readiness` và đẩy lên `origin`. **`main` giữ nguyên tuyệt đối tại `795005f`**, `package-lock.json` giữ nguyên 100%.
- **2 hạng mục mã nguồn cuối cùng đã đóng hoàn chỉnh + kiểm thử hồi quy (`tests/p4-staging-deployment-hardening.test.ts` — 3/3 PASS):**
  1. **Hoàn lượt AI Quota tự động trên chế độ Direct-D1 (`3A`):** Bổ sung `POST /api/commercial/quota/refund` trên Worker (atomic + idempotent theo `refund:<refundId>` trong `quota_turn_dedup`, không cần migration mới, khóa sàn `>= 0`, chống hoàn kép 5 request đồng thời); nối `commercialRefundQuota` & `refundQuotaIfConsumed` cho cả 4 loại hạn mức (`tutor_turns`, `sw_grades`, `util`, `yt`) ở chế độ Direct-D1.
  2. **Bảo mật & UX OTP trên Electron Desktop (`3B`):** Không bao giờ kỳ vọng `RESEND_API_KEY` trên máy học viên; `/api/auth/providers` trả `emailOtpEnabled: false` + `webAuthUrl` ở chế độ `cloud_gateway`; `/api/auth/register/request-otp` & `/api/auth/forgot-password/request-otp` trả `400 DESKTOP_USE_WEB_AUTH`; `LoginGate.tsx` hiện thẻ hướng dẫn chuyển mượt sang cổng Web chính thức để đăng ký / đặt lại mật khẩu.
  3. **Khóa tách biệt Staging/Production (`3C`):** `scripts/preflight-prod-check.mjs` tự chặn nếu `[env.staging]` dùng chung `database_id` hoặc `database_name = "wordnest-db"` với Production.
- **Trạng thái hạ tầng Staging (kiểm tra chỉ-đọc Cloudflare):** Hiện tài khoản mới chỉ có tài nguyên Production (`wordnest-db`, `wordnest-media`, `wordnest-exam-assets-private`), chưa có tài nguyên Staging riêng; không chạm vào Production và đã soạn sẵn bộ lệnh copy-paste từng bước tại `docs/launch-playbook/STAGING_ENVIRONMENT_SETUP.md`.
- **Kết quả kiểm định (100% XANH):** `tsc` + Worker `tsc` (`exit 0`), `eslint` (`exit 0`), **`npm test`: 787/787 PASS (0 fail, 0 skipped)**, `verify:commercial` PASS, `preflight:prod` PASS, `build:commercial` PASS, `build:electron` PASS, **`test:e2e`: 11/11 PASS**.
- **Tài liệu mới/cập nhật:** `STAGING_DEPLOYMENT_REPORT.md`, `STAGING_ENVIRONMENT_SETUP.md`, `STAGING_TEST_EVIDENCE.md`, `PROJECT_STATUS.md`, `AGENT_TASK_BOARD.md`.
- **Quyết định cuối:** **`READY FOR STAGING DEPLOYMENT`** (chờ Chủ dự án tạo D1/R2/Worker Staging theo `STAGING_ENVIRONMENT_SETUP.md` rồi chạy smoke test thực tế).

---

## Bàn giao 29/12/2026 (Hoàn tất Prompt 3 — Sẵn Sàng Staging & Gia Cố Tích Hợp Thực Chiến · Vá 12 Nhóm Lỗi Thực Tế · 784/784 XANH · 0 Bỏ Qua · Quyết Định: `READY FOR STAGING`)
- **Trạng thái Git & Nhánh:** Xuất phát từ `integration/wordnest-production-readiness` (`41845d5`), triển khai trên nhánh `feature/staging-readiness`, gộp `--no-ff` vào `integration/wordnest-production-readiness` và đẩy lên `origin`. **`main` giữ nguyên tuyệt đối tại `795005f`**, `package-lock.json` giữ nguyên 100%.
- **12 nhóm lỗi thực chiến phát hiện bởi 4 đặc vụ độc lập (A/B/C/D) & đã vá + bổ sung test hồi quy (`tests/p3-staging-hardening.test.ts`):**
  1. **Bảo mật & Phiên đăng nhập (`P3-SEC-01`..`04`, `P3-REL-01`):** Chặn hồi sinh `wn_device_id` đã bị thu hồi khi đăng nhập lại (`login`, `verify-2fa`, `me` xóa cả `wn_device_id`); tách biệt lỗi D1 tạm thời (`dbCheckDeviceStatus` → `'error'` → HTTP `503`) để không xóa nhầm cookie phiên người dùng khi D1 chập chờn; hạ timeout bộ giới hạn tốc độ phân tán `/api/security/rate-limit` xuống `2.5s` + `Promise.all` chống treo 48s; chặn `remoteExamAssetCache` trả bộ đệm trả phí cho `planTier='free'`; nâng trần `maxDevices` Direct D1 lên `10` & thêm fallback `auth.deviceId` ở `PATCH /api/admin/users/[id]`.
  2. **Thanh toán, Lớp học & Hạn mức (`P3-PAY-01`..`03`):** Cho phép nút Admin `manual-fulfill` cứu đơn `expired`/`cancelled` đã chuyển khoản trễ trong khi giữ nguyên chốt an toàn `MEDIUM-5` (webhook tự động trả `422`); bổ sung `grantedClubEntitlement`/`grantedByClassId` vào `teacher-portal-db.server.ts` bảo vệ học viên tự nạp mã CLB; bắt lỗi `JSON.parse` → HTTP `400` + `parsePayosWebhookAmount` ở webhook Next.js; sửa ẩn đơn `cancelled` khi đối soát; giữ nguyên `usedCount` khi sửa mã giảm giá local; tách rạch ròi `confirmPlanSwitch` vs `acknowledgePlanSwitch` khi hạ gói; xóa `clubName` cũ khi Admin đổi gói khỏi CLB; trả HTTP `502` khi PayOS checkout lỗi 5xx.
  3. **Độ tin cậy Hạ tầng, R2, Electron & UX (`P3-REL-02`..`04`, `P3-UX-01`):** Sửa `exam-pack-asset` trả `503`/`429` kèm hủy stream thay vì biến lỗi R2 5xx thành `404`; vá crash khởi động Electron khi thiếu `electron-updater` (`Boolean(autoUpdater)`); thêm truy vấn nhẹ `SELECT 1` & báo `r2Bound` ở Worker `GET /health` (`503` khi D1 sập); chặn phình RAM `otpRateBuckets` bằng trần cứng LRU `3.000`; link biên lai Email dùng `NEXT_PUBLIC_APP_URL` tách biệt Staging/Production; kiểm tra `displayName`/`password` TRƯỚC khi tiêu hủy mã OTP 6 số ở `register/verify`; hiện banner nâng cấp khi stream Cô My trả `quotaExceeded`; bọc `try/catch` trả JSON `503` cho `GET /api/teacher/classes`; đồng bộ `media.wordnest.io.vn` & dung lượng R2 (`13.44 / 153.86 MB`).
- **Kết quả kiểm định toàn bộ cổng chất lượng (100% XANH):**
  - `npx tsc --noEmit` (`exit 0`) | Worker `tsc` (`exit 0`) | `npm run lint` (`exit 0`)
  - `npm test` → **`784/784 PASS (0 fail, 0 skipped)`**
  - `verify:commercial` PASS | `verify:toeic` 24/24 PASS | `preflight:prod` 5/5 PASS | `build:commercial` PASS | `build:electron` PASS | `test:e2e` **11/11 PASS**
- **Tài liệu mới/cập nhật:** `STAGING_READINESS_REPORT.md`, `STAGING_TEST_EVIDENCE.md`, `PRODUCTION_BLOCKERS.md`, `PROJECT_STATUS.md`, `AGENT_TASK_BOARD.md`.
- **Quyết định cuối:** **`READY FOR STAGING`** (chờ Chủ dự án tạo D1/R2/Worker Staging & test PayOS `2.000đ` thật trước khi lên Production).

---

## Bàn giao 29/12/2026 (Hoàn tất Prompt 2 — Kiểm Chứng Độc Lập, Vá 11 Lỗi Thực Tế, Đóng Bài Test Bị Bỏ Qua `MR-15 Repro` & Kiểm Thử Tải 100 Người Dùng Đồng Thời · 780/780 XANH · 0 Bỏ Qua)
- **Trạng thái Git & Nhánh:** Xuất phát từ `integration/wordnest-production-readiness` (`58cbf95`), triển khai trên nhánh `feature/release-validation`, sau đó gộp `--no-ff` vào `integration/wordnest-production-readiness` và đẩy lên `origin`. **`main` giữ nguyên tuyệt đối tại `795005f`**, `package-lock.json` giữ nguyên 100%.
- **Đóng bài test bị bỏ qua `MR-15 Repro` (`tests/d1-payload-limits-repro.test.ts`):**
  - Tự động phát hiện `wrangler 4.177.0` cục bộ đã cache (`~/.npm/_npx/*/node_modules/.bin/wrangler`), chạy thật `wrangler d1 execute --local --file` & `wrangler d1 export --local` trên D1 tạm: **3/3 ĐẠT, 0 bỏ qua** (80 KB & 95 KB đạt, 105 KB báo `SQLITE_TOOBIG` — khẳng định thực nghiệm giới hạn 100 KB SQL inline của Cloudflare D1).
- **11 lỗi thực tế phát hiện độc lập & đã vá kèm test hồi quy (`tests/p2-release-validation.test.ts`):**
  - **Bảo mật (`VAL-SEC-01`..`04`):** Khóa trần phiên làm mới 24h (`ADMIN_SESSION_MAX_TTL_SEC`) & giữ `deviceId` khi Admin đổi mật khẩu; xóa cookie `wn_device_id` khi đăng xuất; chuyển `/api/auth/register/request-otp` sang rate-limit phân tán D1; gửi đủ header `X-WordNest-User-Plan` khi Next.js đọc đề trả phí qua Worker `/api/assets/*`.
  - **Thanh toán & Dữ liệu (`VAL-PAY-01`..`04`):** Nối trọn luồng cảnh báo chuyển gói chéo (`PLAN_SWITCH_CONFIRMATION_REQUIRED` / `confirmPlanSwitch`) từ Worker → Next.js API → `payos.server.ts` → `BillingCheckoutModal.tsx` (kiểm tra hạn dùng/hết lượt mã CLB trước khi hỏi xác nhận chuyển gói); gửi đủ `userId` khi đánh dấu dùng mã ưu đãi trên D1 và khi hoàn tất đơn trả phí; bổ sung route `GET /public/ai/aoede-turn-active` trên Worker & truyền `turnId` trong `precheckOrConsumeQuota`; nối hủy gói CLB trên D1 (`POST /api/commercial/subscriptions/cancel-club`) & lưu đủ cột `granted_club_entitlement` / `granted_by_class_id` ở `teacher-routes.ts`.
  - **Hạ tầng & Tài liệu DR (`VAL-INFRA-01`, `VAL-INFRA-02`, `VAL-OPS-01`):** Thêm migration `0014_parity_indexes.sql` (`idx_orders_paid_at`), nâng `preflight-prod-check.mjs` kiểm tra đủ `0002`→`0014` & `0013` one-shot guard, sửa `system-health` đọc cả `GEMINI_API_KEYS`, và chuẩn hóa toàn bộ lệnh `wrangler -c cloudflare/d1-worker/wrangler.toml`, D1 Time Travel (7 ngày Free / 30 ngày Paid), cảnh báo MR-15 100 KB, khôi phục R2 (13.44 MB / 153.86 MB), rollback Desktop & RPO/RTO trong `FOUNDER_LAUNCH_HANDBOOK.md`.
- **Kiểm thử tải có kiểm soát (10 / 30 / 50 / 100 người dùng giả lập đồng thời — `LOAD_TEST_REPORT.md`):**
  - Toàn bộ 4 mức tải (`c10`/`c30`/`c50`/`c100`) đạt **0.00% lỗi** trên `/api/health`, `/api/auth/me` (p95 `140.42 ms` @ c100), `/api/auth/progress` (p95 `463.39 ms` @ c100), `/api/chat/conversations` (p95 `195.88 ms` @ c100) và Worker D1 kết hợp (p95 `35.49 ms` @ c100, `5,198.5 ops/s`). RAM RSS: `107.8 MB` → `211.0 MB`. Đủ sức gánh **300 tài khoản đăng ký & 300 DAU**; mốc **300 người dùng đồng thời cùng giây** chưa đo thực tế (giữ nguyên trạng thái UNVERIFIED).
- **Kết quả toàn bộ cổng chất lượng sau Prompt 2 (100% XANH):**
  - `npx tsc --noEmit` → `exit 0` | `npx tsc -p cloudflare/d1-worker/tsconfig.json --noEmit` → `exit 0` | `npm run lint` → `exit 0`
  - `npm test` → **`780/780 PASS (0 fail, 0 skipped)`**
  - `npm run verify:commercial` → PASS | `npm run verify:toeic` → 24/24 PASS | `npm run preflight:prod` → PASS (0 lỗi)
  - `npm run build:commercial` → PASS (0 rò rỉ) | `npm run build:electron` → PASS (2.612 tệp sạch) | `npm run test:e2e` → **11/11 PASS**
- **Kết luận phát hành:** `ENGINEERING: PASS` | `SECURITY: PASS` | `PAYMENT: PASS (local)` | `PERFORMANCE: PASS (<=100 concurrent local)` | `PRODUCTION CONFIGURATION: BLOCKED` | `COMMERCIAL LAUNCH: NO-GO` (chờ Chủ dự án cấu hình hạ tầng & test PayOS 2.000đ thật theo `PRODUCTION_BLOCKERS.md`).
- **Tài liệu mới tạo:** `docs/launch-playbook/RELEASE_VALIDATION_REPORT.md`, `docs/launch-playbook/PRODUCTION_BLOCKERS.md`, `docs/launch-playbook/LOAD_TEST_REPORT.md`.

---

## Bàn giao 29/12/2026 (Hoàn tất Chiến dịch Tự hành CTO S00–S05 trên nhánh `integration/wordnest-production-readiness` · 100% Kiểm thử XANH · Chưa gộp vào `main`)
- **Trạng thái Git & Nhánh:** Xuất phát từ `main` (`795005f`, giữ nguyên `main` theo quy tắc RED). Đã tách, kiểm thử và đẩy đủ **6 nhánh tính năng** (`origin/feature/security-hardening`, `origin/feature/backend-commercial`, `origin/feature/learning-ai`, `origin/feature/frontend-ux`, `origin/feature/qa-release`, `origin/feature/launch-readiness`) và gộp sạch (0 xung đột) vào nhánh tích hợp **`origin/integration/wordnest-production-readiness`**.
- **Tổng hợp các lỗi P0/P1/P2 đã sửa & xác minh:**
  1. **Bảo mật & Hạ tầng (`feature/security-hardening`):** Thu hồi phiên Admin ngay khi đăng xuất + giới hạn phiên Admin tối đa 24 giờ (`SEC-01`); thêm bộ giới hạn tốc độ phân tán trên Cloudflare D1 (`POST /api/security/rate-limit`) chống dò mật khẩu/2FA/OTP trên Vercel đa instance (`SEC-02`); bổ sung migration `0012_hardening_parity.sql` & `cloudflare/d1-worker/tsconfig.json` không dính DOM (`SEC-03`/`QA-06`); phân trang `export-snapshot` chống tràn RAM 128 MB & gắn nhãn rõ không phải bản sao lưu DR đầy đủ (`SEC-04`/`BE-06`); tách proxy Private R2 nội bộ `/api/assets/*` tránh lỗi 401 lệch secret (`SEC-05`); khóa fail-closed `electron/secret-store.js` khi thiếu OS keyring (`SEC-06`); chặn đổi mật khẩu Admin qua Email OTP (`SEC-07`); vá `verifySameOriginRequest` & khóa `d1-config` đúng Desktop (`SEC-08`/`SEC-10`).
  2. **Backend & Thương mại (`feature/backend-commercial`):** Lưu đủ ghi chú/đơn vị/gói B2B trong `/api/waitlist` + migration `0013_waitlist_note.sql` (`PROD-02`); khóa `clubName` của giáo viên theo CLB được giao & hủy gói `club` đồng bộ khi thu hồi ghế (`BE-02`); nối nút đối soát PayOS Admin & poll đơn tự thân qua Cloudflare Worker (`BE-03`); thêm chốt chống mất ngày khi cộng dồn gói đồng thời & cảnh báo hạ/đổi gói (`BE-04`); chống trừ lặp giọng Aoede đa câu theo `turnId` trên D1 (`BE-05`); chặn trùng email khi chuyển ghế (`BE-07`); vá đồng bộ `saved_exam`, vòng lặp lỗi 403 gói Free & đọc cột `wordsCount` (`BE-08`); thêm chống dùng lại mã ưu đãi theo từng tài khoản ở bản local + giữ chỗ mã giảm giá đang chờ + băm OTP bằng HMAC có khóa (`BE-09`/`SEC-10`); khử N+1 danh bạ Chat & vá kẹt thông báo chưa đọc cùng mili-giây (`BE-10`).
  3. **Học tập, Đề thi LaTeX & Cô My AI (`feature/learning-ai`):** Vá 307 chuỗi `[4pt]` rò ra đề đọc, hỗ trợ `\texttt` và cứu 6 ký tự `%` bị cắt chữ ở 3 đề trả phí (`AI-01`); nối Cô My đọc đủ file `.tex`, transcript và toàn bộ 66 ảnh Part 1 của cả 22 đề trả phí (`AI-02`/`BE-01`); chặn nút nghe thử giọng làm ngắt giọng Aoede của học viên trả phí trong 5 phút (`AI-03`); lọc cứng `mini_listening` trả phí ở bộ Tự lắp đề cho gói Free (`AI-04`); khóa trần token/thinking/độ dài Aoede trên Worker (`AI-05`); ngắt gọn lỗi 413 audio (`AI-06`); trả đúng báo hết lượt 429 khi stream Cô My (`AI-08`); khớp lại chữ cái A/B/C/D trong lời giải đề tự lắp sau khi trộn đáp án (`AI-09`); chống trùng câu lỗi cùng ngân hàng câu hỏi (`AI-10`); vá proxy `translate`/`youtube` (`AI-11`).
  4. **Giao diện, Trang Công Khai & Dark Mode (`feature/frontend-ux`):** Mở đủ tham số `auth_error`, `google_auth`, `yt` vào thẳng màn đăng nhập và đổi toàn bộ nút vào app/đăng nhập `/` → `/?app=1`/`/?login=1` (`FE-01`/`PROD-01`); sửa form báo giá CLB có ô Zalo riêng & báo lỗi mạng (`PROD-02`/`FE-06`); sửa 4 chỗ mô tả gói CLB khớp Phương án 1 & xóa sạch chữ `BYOK` (`PROD-03`/`PROD-06`); giữ nguyên phòng thi/bài tự lắp khi chuyển tab (`FE-02`); khôi phục `progressResetAt` & bỏ giọng nam mặc định cũ (`FE-03`/`FE-08`); khử nháy trắng Dark Mode trên trang công khai (`FE-04`); vá Chat tải tin cũ bị giật xuống đáy/trộn phòng (`FE-05`); chuyển màu cứng ở 11 component sang Design Tokens (`FE-07`); vá rò rỉ Blob URL âm thanh Cô My & bổ sung hỗ trợ bàn phím/Escape cho các hộp thoại (`FE-09`/`FE-10`); bổ sung OG/Twitter từng trang & đồng bộ `v3.4`/`2.400 câu` (`PROD-09`/`PROD-10`).
  5. **QA, CI/CD, Release & Hồ Sơ Ra Mắt (`feature/qa-release`, `feature/launch-readiness`):** Bắt buộc có `ffprobe` khi chạy `verify:toeic --strict` & cài `ffmpeg` + Worker `tsc` + `preflight:prod` + `build:commercial` trên CI (`QA-01`/`QA-06`); chặn `.env*`, tài sản đề trả phí và `exams-manifest.json` nội bộ trong `.vercelignore` + thêm `vercel.json` (`QA-02`); chặn `build.yml` công bố release thiếu bộ cài macOS/Win/Linux (`QA-03`); mở rộng Playwright E2E (`/huong-dan`, `/api/health`, nút mở bảng thanh toán `QA-04`); thêm `GET /api/health`, đồng bộ toàn bộ 6 tài liệu ra mắt sang `v3.4.0` + `wordnest.io.vn` + Phương án 1 + cẩm nang Giám sát/Ứng cứu sự cố/Sao lưu DR (`PROD-04/05/07/08`); và cố định `export const dynamic = 'force-dynamic'` trên `src/app/page.tsx`.
- **Kết quả kiểm định sau khi gộp toàn bộ 6 nhánh (100% XANH):**
  - `npx tsc --noEmit` → **`exit 0`**
  - `npx tsc -p cloudflare/d1-worker/tsconfig.json --noEmit` → **`exit 0`**
  - `npm run lint` → **`exit 0`** (0 lỗi, 0 cảnh báo)
  - `npm run verify:commercial` → **`exit 0`** (24 đề độc quyền, 0 rò rỉ)
  - `npm run verify:toeic` → **`exit 0`** (24/24 đề, 2.400/2.400 dẫn chứng, 12/12 LC audio <=44p)
  - `npm run preflight:prod` → **`exit 0`** (5/5 đạt)
  - `npm test` → **`exit 0`** (**774/775 đạt**, **0 thất bại**, 1 bỏ qua: `MR-15 Repro`)
  - `npm run build:commercial` → **`exit 0`** (0 rò rỉ)
  - `npm run build:electron` → **`exit 0`** (2.612 tệp standalone sạch, 131 client chunks sạch)
  - `npm run test:e2e` → **`exit 0`** (**11/11 bộ Playwright Chromium E2E ĐẠT**, 0 lỗi trang, 0 lỗi console, 0px tràn ngang Desktop & Mobile)
- **Tài liệu chi tiết:** `docs/audits/S00_FULL_AUDIT_REPORT.md`, `docs/launch-playbook/LAUNCH_READINESS_REPORT.md`, `docs/launch-playbook/AGENT_TASK_BOARD.md`, `docs/launch-playbook/PROJECT_STATUS.md`.
- **Hạng mục cần Chủ dự án thực hiện trước khi mở bán thật (`BLOCKED-01..08`):** Trỏ DNS `wordnest.io.vn`, điền D1 `database_id` + bật R2 `EXAM_ASSETS` + nạp secrets Cloudflare Worker, test PayOS 2.000đ thật rồi tắt `WORDNEST_ENABLE_2K_TEST_SKU=0`, xác minh Resend & Google OAuth, đặt trần chi phí Gemini trước 01/01/2027, điền thông tin pháp lý đơn vị vận hành, chốt mã ưu đãi Founders Phương án 1, và duyệt gộp `integration/wordnest-production-readiness` vào `main`.

---

## Bàn giao 29/12/2026 (Chốt Phương án 1 Giá & Hạn mức AI · Hoàn thiện UI/Public Pages · Kiểm định Toàn Tập & Đẩy lên `origin main`)
- **Quyết định Chủ dự án đã chốt & áp dụng đồng bộ từ SSOT (`shared-payos-core.ts` & `shared-entitlements-core.ts`):**
  1. **Phương án 1 — Giá & Hạn mức AI bền vững (khóa trần rủi ro tăng giá giọng đọc 01/01/2027):**
     - `Trải Nghiệm` (`free` · `0đ`): `3 lượt Cô My/ngày`, `1 lượt giọng Aoede/ngày` (sau đó tự chuyển Hoài My 0đ), `0 chấm Nói/Viết`, `15 tiện ích AI/ngày`, `1 YouTube AI/ngày`, `2 thiết bị`.
     - `Tự Học` (`self_study` · `149.000đ/năm`): `3 lượt Cô My/ngày`, **`0 lượt Aoede quỹ hệ thống`** (dùng giọng Hoài My 0đ hoặc khóa Gemini cá nhân BYOK — bịt kín lỗ hổng 365 ngày), `0 chấm Nói/Viết`, `40 tiện ích AI/ngày`, `2 YouTube AI/ngày`, `3 thiết bị`.
     - `Gia Sư Pro` (`pro` · **`69.000đ/tháng`** · **`179.000đ/3 tháng`** ~59,6k/th tiết kiệm 14%): `300 lượt Cô My/tháng`, `80 lượt giọng Aoede/tháng`, `10 lượt chấm TOEIC Nói & Viết/tháng`, `150 tiện ích AI/ngày`, `5 YouTube AI/ngày`, `3 thiết bị`.
     - `Lớp Học / CLB` (`club` · `39.000đ/HV/tháng` · Học kỳ **`149.000đ/4 tháng`**): `150 lượt Cô My/tháng`, `30 lượt giọng Aoede/tháng`, `5 lượt chấm Nói & Viết/tháng`, `100 tiện ích AI/ngày`, `3 YouTube AI/ngày`, `3 thiết bị`.
  2. **Tên miền & Email chính thức:** Giữ nguyên **`wordnest.io.vn`** và **`support@wordnest.io.vn`**.
  3. **Đồng bộ xuyên suốt:** Cập nhật `shared-payos-core.ts`, `shared-entitlements-core.ts`, `plan-entitlements.ts`, `billing-catalog.ts`, `ai-quota-guard.server.ts`, `cloudflare/d1-worker/src/ai-routes.ts`, `AccountProfileModal.tsx`, `src/app/dieu-khoan/page.tsx`, `docs/launch-playbook/PRICING_STRATEGY_REVIEW.md` và toàn bộ 10 tệp unit test liên quan.
- **Hoàn thiện 3 điểm đánh bóng giao diện cuối cùng:**
  - `src/app/globals.css`: Thêm bộ reset token sáng `[data-theme="dark"] [data-paper-surface="light"|"sepia"]` giúp nút `Giải thích` và chữ trên trang giấy đề trắng luôn đạt chuẩn tương phản WCAG AA ngay cả khi bật app Dark Mode.
  - `src/app/layout.tsx`: Thêm `data-scroll-behavior="smooth"` trên `<html>` (khử cảnh báo cuộn Next.js 16).
  - `src/components/TeacherClubPortal.tsx`: Chuyển toàn bộ 7 huy hiệu/icon màu cứng (`emerald/red/amber`) sang token ngữ nghĩa (`--green-soft/text`, `--red-soft/text`, `--amber-soft/text`) tương thích hoàn hảo Sáng & Tối.
- **Kết quả kiểm định phát hành đầy đủ (toàn bộ `exit 0`):**
  - `npx tsc --noEmit` (Next.js) → **`exit 0`**
  - `cd cloudflare/d1-worker && npx tsc --noEmit` (Cloudflare Worker) → **`exit 0`**
  - `npm run lint` → **`exit 0`** (0 lỗi, 0 cảnh báo)
  - `npm run verify:commercial` → **`exit 0`** (24 đề độc quyền, 22 tài sản sạch, 0 rò rỉ)
  - `npm run preflight:prod` → **`exit 0`** (D1 schema + migration 0002→0011 + `.vercelignore` + audio đủ)
  - `npm test` → **`exit 0`** (**741/742 đạt**, **0 thất bại**, **1 bỏ qua**: `MR-15 Repro` do chưa cài `wrangler`)
  - `npm run build:commercial` → **`exit 0`**
  - `npm run build:electron` → **`exit 0`** (73/73 trang tĩnh, 2.607 tệp standalone sạch 0 rò rỉ)
  - `npm run test:e2e` → **`exit 0`** (**11/11 kịch bản Playwright E2E đạt**, 0 lỗi console, 0 lỗi trang)
- **Trạng thái Git & Server Local:** Đã rà soát vệ sinh bảo mật (0 `.env*`, 0 `.wordnest-data/`, 0 secret), commit toàn bộ bản cập nhật Backend Security + UI Foundation + Public Pages + Phương án 1 Giá & Hạn mức AI và đẩy sạch lên **`origin main`**. Server local đang chạy sẵn ở **`http://localhost:3000`** để Chủ dự án xem nghiệm thu.
- **Lưu ý triển khai production khi mở bán (nhắc lại từ `preflight:prod`):**
  1. Nếu nâng cấp D1 cũ: chạy đúng thứ tự migration `0002 → ... → 0009 → 0010 → 0011` (DB mới chỉ chạy duy nhất `schema.sql`).
  2. Điền `database_id` thật và bỏ comment `EXAM_ASSETS` (Private R2) trong `cloudflare/d1-worker/wrangler.toml` trên máy deploy trước khi chạy `wrangler deploy`.

---

## Bàn giao 29/12/2026 (Rà soát Trang Công Khai, Hành Trình Người Mới & Đánh Giá Mô Hình Giá · Chưa đổi giá / Chưa commit)
- **Trạng thái nhánh `main`:** Xuất phát từ commit `dc8105d` (`main === origin/main`). Bảo toàn nguyên vẹn toàn bộ công việc Backend (62 tệp), nền giao diện UI Foundation và `.wordnest-data/`. **Tuyệt đối CHƯA thay đổi giá bán, hạn mức AI (quota), quyền lợi gói, chính sách hoàn tiền hay logic thanh toán** (chờ Chủ dự án chốt phương án giá). **Chưa commit, chưa push, chưa deploy.**
- **Các lỗi nghiêm trọng trên trang công khai đã phát hiện & xử lý ngay:**
  1. **Sửa lỗi trắng màn hình Hero & mất thẻ trên First Paint (`src/components/marketing/MarketingMotion.tsx`, `PricingInteractive.tsx`):** Trước khi sửa, `Reveal` / `StaggerCard` và 4 thẻ giá dùng `initial={{ opacity: 0 }}` + `IntersectionObserver`, khiến Hero `/gioi-thieu` (đặc biệt trên Mobile), thẻ Bước 2–3 ở `/huong-dan` và thẻ giá 3–4 ở `/bang-gia` bị ẩn trắng trên lần tải đầu tiên và phát sinh lỗi React hydration. Đã chuyển sang `initial={false}` giúp 100% nội dung hiển thị tức thì và sạch 0 lỗi hydration.
  2. **Đồng bộ Design System & Chế độ Sáng/Tối cho toàn bộ trang công khai (`MarketingChrome.tsx`):** Thêm nút chuyển Sáng/Tối (`public-theme-toggle`) đồng bộ trực tiếp với store app, gắn `aria-current="page"` và thống nhất phần mô tả hệ sinh thái.
  3. **Đồng bộ hành trình 2 hướng học & bỏ thuật ngữ gây rối (`src/app/gioi-thieu/page.tsx`, `src/app/huong-dan/page.tsx`, `src/components/LoginGate.tsx`, `EarlyBirdWaitlistCard.tsx`):**
     - `/gioi-thieu`: Bổ sung khối **2 hướng học rõ ràng (`Hành trình 6 Chặng` vs `Luyện đề trực tiếp`)**, đưa Tin nhắn/Lớp học & Nghe chép vào tổng quan hệ sinh thái, bỏ chữ `FSRS v5` khỏi thẻ số liệu đầu trang.
     - `/huong-dan`: Viết lại 3 bước khởi đầu đúng luồng thật (`Test đầu vào 3 phút` → `Hành trình 6 Chặng` hoặc `Kho đề chuẩn` → `15 phút/ngày` & `Cô My 1-1`), gập gọn mục gắn khóa Gemini 60 giây vào `<details>` ("Tùy chọn nâng cao — không bắt buộc khi bắt đầu").
     - `LoginGate.tsx`: Hiển thị liên kết `Giới thiệu · Bảng giá` cả trên Mobile, nhắc đủ 2 hướng học và dùng token màu ngữ nghĩa.
  4. **Tối ưu đọc nhanh `/bang-gia` & các trang pháp lý (`src/app/bang-gia/page.tsx`, `PricingInteractive.tsx`, `chinh-sach-*`):** Thêm dải gợi ý chọn gói 5 giây (đọc 100% từ SSOT `PLAN_ENTITLEMENTS` & `BILLING_SKUS`, không đổi giá), thêm `aria-pressed`, vá màu cứng modal báo giá sang token Dark-Mode, bổ sung nút quay về học ở cuối 3 trang pháp lý.
- **Đánh giá Mô hình giá & Cảnh báo rủi ro chi phí AI (`docs/launch-playbook/PRICING_STRATEGY_REVIEW.md`):**
  - Đã đối chiếu toàn bộ `shared-payos-core.ts`, `shared-entitlements-core.ts`, `billing-catalog.ts`, `plan-entitlements.ts`, `ai-models.ts`, `app-config.ts` và `MASTER_AI_BRIEF.md`.
  - **Cảnh báo rủi ro lớn cần Chủ dự án chốt trước 30/01/2027:**
    1. Model giọng đọc `gemini-3.8-flash-lite-tts` (Google) tăng giá gấp đôi Audio Output từ `$6 → $12 / 1M tokens` kể từ **01/01/2027** → 200 lượt Aoede/tháng có thể tốn `46k–100kđ/tháng` nếu người dùng Pro (`59k/th`, Quý `49,6k/th`, CLB `39k/th`, Học kỳ `32,2k/th`) dùng hết hạn mức.
    2. Gói `Tự Học (149k/năm ≈ 12,4k/th)` trong code hiện đang cấp `3 lượt Aoede/ngày` + `10 YouTube AI/ngày` suốt 365 ngày (lệch với `MASTER_AI_BRIEF.md` và có nguy cơ lỗ ngay nếu học đều mỗi ngày).
    3. Lệch tên miền mặc định: tài liệu ghi `wordnest.vn` nhưng `src/lib/app-config.ts` đang để `wordnest.io.vn`.
  - Đã đề xuất **1 Phương án khuyến nghị chính (Phương án 1: Giữ giá sinh viên + khóa trần Aoede/YouTube AI an toàn)** cùng 2 phương án so sánh, chính sách bảo lưu khách cũ (grandfathering) và chu kỳ rà soát 90 ngày.
- **Kết quả kiểm thử chính xác:**
  - `npx tsc --noEmit` → `exit 0`
  - `npm run lint` → `exit 0` (**0 lỗi, 0 cảnh báo**)
  - `npm run verify:commercial` → `exit 0` (24 đề độc quyền, 22 tài sản sạch, 0 rò rỉ)
  - `npm test` → `exit 0` (**741/742 đạt**, **0 thất bại**, **1 bỏ qua**: `MR-15 Repro` do chưa cài `wrangler`)
  - Playwright `verify_public_pages.mjs` (Desktop `1440×900` Sáng/Tối + Mobile `390×844` trên `/gioi-thieu`, `/bang-gia`, `/huong-dan`, `/chinh-sach-hoan-tien`, `/dieu-khoan`, `/chinh-sach-bao-mat` + luồng về app `/`) → `exit 0`, **0 lỗi console, 0 lỗi trang, 0 lỗi HTTP, 0px tràn ngang**, xác minh chụp ảnh hiển thị đầy đủ ngay First Paint.
- **Trạng thái Local Server:** Đang chạy sẵn ở **`http://localhost:3000`** (`HTTP 200`).
- **Việc cần Chủ dự án chốt ở bước tiếp theo:**
  1. Chọn **Phương án giá & hạn mức AI** (Phương án 1 khuyến nghị, Phương án 2 hay Phương án 3) trong `docs/launch-playbook/PRICING_STRATEGY_REVIEW.md`.
  2. Chốt tên miền hiển thị chính thức (`wordnest.vn` hay `wordnest.io.vn`).

---

## Bàn giao 29/12/2026 (Chuẩn hóa Nền Giao Diện, Design System & Quy Tắc Mở Rộng · Chưa commit/push/deploy)
- **Trạng thái nhánh `main`:** Xuất phát từ commit `dc8105d` (`main === origin/main`). Bảo toàn toàn bộ 62 tệp Backend/Database/Tài liệu/Test và `.wordnest-data/`. Phiên này chỉ bổ sung/chuẩn hóa nền giao diện Frontend, tài liệu quy chuẩn và 1 tệp unit test cho hệ thống UI; **chưa commit, chưa push, chưa deploy, chưa gọi dịch vụ/key thật.**
- **Các hạng mục nền tảng giao diện đã xây dựng & triển khai:**
  1. **Design Tokens hợp nhất Sáng/Tối (`src/app/globals.css`):** Bổ sung đầy đủ token còn thiếu trên chính bảng biến cũ (không tạo hệ màu song song): `--amber`, `--amber-border`, `--blue-border`, `--surface-subtle`, `--surface-elevated`, `--locked-bg/border/text`, `--backdrop`, `--focus-ring`, `--disabled-opacity`, bán kính (`--radius-control/card/modal/pill`), bố cục (`--sidebar-w`, `--content-narrow/standard/wide`, `--touch-min`), tầng z-index (`--z-nav/sheet/toast/modal/alert`), thời lượng chuyển động và class `.wn-heading-page`, `.wn-heading-section`, `.wn-surface-subtle`.
  2. **Thư viện thành phần dùng chung (`src/components/ui/`):** Tạo 6 module gọn, có kiểu chặt và dễ dùng lại: `Button`, `Badge`, `Card` + `SectionHeading`, `PageHeader` + `PageTabs` + `FilterChip`, `EmptyState` + `StatusBanner` + `InlineErrorState`, `TextInput` + `SelectInput` + `FieldError` (export chung tại `src/components/ui/index.ts`). Đồng thời chuyển `ConfirmDialog.tsx` và `OfflineStatusBanner.tsx` sang dùng token ngữ nghĩa chuẩn.
  3. **Navigation Registry SSOT (`src/lib/app-navigation.ts`) & AppShell (`AppShell.tsx`, `AppShellNavigation.tsx`):** Gom toàn bộ khai báo điều hướng học viên, 4 nhóm Desktop cố định (`Học tập`, `Luyện kỹ năng`, `Kết nối`, `Cá nhân`), khóa cứng thanh đáy Mobile tối đa 5 mục (`Hôm nay · Hành trình · Luyện đề · Từ vựng · Thêm` + bảng `Thêm` theo nhóm), nhãn tab 5 tự hiển thị mục đang mở (`Tin nhắn`, `Nghe chép`, `Kết quả`), và hàm `resolveCanvasContainerClass` chuẩn hóa độ rộng mọi trang.
  4. **Chuyển đổi các trang ưu tiên sang quy chuẩn mới & vá tương phản Dark Mode:**
     - Đã chuyển: `JourneyView.tsx`, `VocabHubView.tsx`, `ProgressView.tsx`, `ExamView.tsx` (tab gạch chân + badge `Đề chuẩn` / `★ Phù hợp mục tiêu` giữ nguyên thứ tự `450→850`), `ChatView.tsx` (`StatusBanner` offline + `FilterChip`), `DictationView.tsx`, `HomeView.tsx` (Hero `Card`/`Badge`/`Button`).
     - Khử màu cứng không thích ứng Dark Mode tại: `QuickExplanationCard.tsx`, `ExamWarmupModal.tsx`, `InlineAnswerDock.tsx`, `JourneyMapCard.tsx`, `EducatorPortraitCard.tsx`.
  5. **Tài liệu quy chuẩn & Kiểm thử tự động:**
     - Tạo **`docs/UI_DESIGN_SYSTEM.md`**: hướng dẫn dùng token, component nền tảng, khung AppShell và **Quy tắc mở rộng tính năng (Feature Extension Rulebook)** cho các phiên AI / lập trình viên sau.
     - Tạo **`tests/ui-foundation-system.test.ts`**: tự động khóa các bất biến của Navigation Registry (4 nhóm, 5 slot Mobile, độ rộng canvas) và đầy đủ token Sáng/Tối + `:focus-visible` + `prefers-reduced-motion` trong `globals.css`.
- **Kết quả kiểm thử chính xác (sau lần sửa cuối):**
  - `npx tsc --noEmit` → `exit 0`
  - `npm run lint` → `exit 0` (**0 lỗi, 0 cảnh báo**)
  - `npm test` → `exit 0` (**741/742 đạt**, **0 thất bại**, **1 bỏ qua**: `MR-15 Repro` trong `tests/d1-payload-limits-repro.test.ts` do máy local chưa cài binary `wrangler`)
  - **Playwright Chromium (`verify_design_system.mjs`)** trên Desktop `1440×900` (Sáng & Tối) và Mobile `390×844` → `exit 0`, **0 lỗi console, 0 lỗi trang, 0 lỗi HTTP, 0px tràn ngang**:
    - Sáng Desktop (`Home`, `Journey`, `Exam`, `Vocab`, `Progress`, `Messages`): `0` lỗi tương phản WCAG AA; riêng `Dictation` có 13 nhãn chữ trắng nằm trên ảnh thumbnail tối bị script đọc nền xuyên thấu thành trắng (false positive).
    - Tối Desktop (`Home`, `Journey`, `Exam`, `Vocab`, `Progress`, `Messages`): `0` lỗi tương phản; `ExamRoom` Tối đạt `0` lỗi trong vùng hiển thị chính (còn 1 nút `Giải thích` bên dưới giấy đề nền trắng mặc định khi bật theme Tối).
    - Mobile (`Home`, `Journey`, `Exam`, `Vocab`, `More Sheet`, `Progress`, `Chat Offline`): `0` lỗi tương phản, `0px` tràn ngang, đúng 5 nút đáy, `1` banner offline duy nhất.
    - Tiếp cận: `Tab` focus hiện viền `solid 2px`; `prefers-reduced-motion: reduce` chuyển `scroll-behavior: auto`.
  - *Chưa chạy:* `npm run build:commercial`, `npm run build:electron`, `npm run test:e2e` (để không làm gián đoạn server dev local đang chạy nghiệm thu).
- **Trạng thái Local Server:** Đang chạy sẵn ở **`http://localhost:3000`** (`HTTP 200`, `local_file`, `WORDNEST_DEV_AUTO_LOGIN=1`, tắt toàn bộ key/dịch vụ ngoài).
- **Việc còn lại cho phiên sau:**
  - Chuyển dần các màn phụ chưa chuyển hết (`AdminPortalShell`, `TeacherClubPortal`, `AccountProfileModal`, `OnboardingWizard`, `FlashcardView`, `WordlistView`, `CustomExamBuilderPanel`) sang dùng `src/components/ui/` khi có đợt chỉnh tính năng tương ứng.
  - Khắc phục 1 nút `Giải thích` khi nền giấy đề `Giấy in` (trắng) đi kèm app theme Tối.
  - Khi Chủ dự án chốt gộp cả Backend + UI Foundation, chạy trọn bộ `build:commercial`, `build:electron`, `test:e2e` trước khi tách commit sạch.

---

## Bàn giao 29/12/2026 (Nghiệm thu & Hoàn tất Phiên UX/UI Frontend · Chưa commit/push/deploy)
- **Trạng thái nhánh `main`:** Xuất phát từ commit `dc8105d` (`main === origin/main`). Toàn bộ **85 tệp chưa commit** trong workspace (gồm 62 tệp Backend/Database/Tài liệu/Test của phiên Backend + **22 tệp Frontend UX/UI** + `SESSION_HANDOFF.md`) đều được bảo toàn nguyên vẹn; phiên này **chỉ** sửa các tệp giao diện Frontend nằm trong phạm vi rà soát và `SESSION_HANDOFF.md`. **Chưa commit, chưa push, chưa deploy, chưa gọi dịch vụ/key thật, không đụng `.wordnest-data/`.**
- **Các quyết định sản phẩm đã áp dụng và xác minh trực tiếp:**
  1. **Kho đề (`src/components/ExamView.tsx`):** Giữ cố định thứ tự tăng dần theo trình độ `450–550 → 600–700 → 750–850 → 850–990` (12 bộ đề, `Bộ 1 → Bộ 4`) để danh sách ổn định; bổ sung huy hiệu `★ Phù hợp mục tiêu` (`data-goal-recommended="true"`, viền nhấn `var(--accent)`) cho các bộ đề khớp `studyGoalTrack` của học viên mà không đảo thứ tự danh sách; giữ dòng phân biệt `Học kèm: xem giải ngay · Thi thử: bấm giờ chuẩn`.
  2. **Điều hướng Mobile (`src/components/shell/AppShellNavigation.tsx`, `src/components/AppShell.tsx`):** Giữ đúng 5 mục thanh đáy `Hôm nay · Hành trình · Luyện đề · Từ vựng · Thêm`; Chat nằm trong `Thêm` (nhóm `Kết nối`) và nút nhanh trên thanh trên có badge tin chưa đọc + trạng thái active rõ ràng (icon trên tô nền `--accent`, và nhãn tab 5 thanh đáy tự chuyển thành **`Tin nhắn`** khi đang mở Chat, bên cạnh `Nghe chép` / `Kết quả`).
  3. **Trang chủ & Onboarding (`src/components/HomeView.tsx`, `src/components/OnboardingWizard.tsx`, `QuickHelpModal.tsx`, `StarterChecklistCard.tsx`, `src/lib/guided-tour.ts`):**
     - Hồ sơ mới tinh (0 từ, 0 đề, 0 lỗi, 0 nháp) hiển thị sạch `Chọn bộ từ vựng khởi đầu`, không hiện số tồn đọng/bài làm dở giả, tự mở `Kế hoạch hôm nay`, ghi rõ đơn vị `lượt` (`0/15 lượt`).
     - Rút ngắn dòng phụ thẻ lối tắt Hành trình thành `Chặng X · Đã qua Y/6` để không bị cắt dấu `...` ở bố cục 3 cột Desktop.
     - Học viên quỹ `15p/ngày` thấy CTA chính `Luyện nhanh 15 phút ngay` (bài ngắn 10–15 câu) thay vì bị đẩy vào đề 100 câu.
     - Bước 1 Onboarding giữ gọn 2 nút (`Bỏ qua, vào học ngay` & `Tiếp tục →`, kèm nút đóng `×` / `Escape`) và nối lại `onboarding-skip-test-btn` về màn kết quả lộ trình (`placement-result-panel`) để khớp cả UX lẫn kịch bản `scripts/e2e-verify.mjs` bước 4/11.
     - Thống nhất tên gọi `Test đầu vào 3 phút`, `Nghe chép`, `Hành trình`, `Kết quả học`; bỏ thuật ngữ `FSRS` và `Khóa Gemini cá nhân` khỏi hướng dẫn người mới.
  4. **Hành trình, Phòng thi, Lời giải & Cô My (`JourneyView.tsx`, `JourneyMapCard.tsx`, `ExamHeaderBar.tsx`, `ExamReturnToDraftBanner.tsx`, `TutorDrawerPanel.tsx`, `InlineAnswerDock.tsx`, `QuickExplanationCard.tsx`, `ExamStudio.tsx`, `TutorChatInputBar.tsx`, `ExamWarmupModal.tsx`):**
     - Xóa lặp tiêu đề Hành trình trên Mobile (`embeddedInPage`), hạ nhấn nút phụ `Thu gọn`, giải thích rõ `Xuất phát Chặng X · Đã vượt Y/6 chặng`.
     - Phòng thi Mobile xếp 2 hàng thanh tiêu đề (không cắt tên đề), đổi nhãn `Đề thi (LaTeX)` → `Đề thi` và `Cô My & Lời giải`, thanh mở Cô My neo đáy không che nội dung/nút `Hỏi Cô My` (`overlaps: false`), nới ô chọn câu hỏi `<select>` lên `max-w-[172px]` để `Câu 101 (1/100) · A` không bị cắt, giữ nguyên `Đã làm 1/100` trọn vẹn và vùng chạm `>= 40px/44px`.
     - Ẩn lời giải trùng trên Desktop khi cột phải `QuickExplanationCard` đang mở, gom ghi chú nhiễu vào mục gập gọn, phân cấp 1 hành động chính + 2 hành động phụ, dùng nghĩa ngữ cảnh cho chip lưu từ (`+ Lưu "review" (xem lại)`), bỏ câu gợi ý nhắc nhầm `"băng nghe"` ở đề Reading.
  5. **Chat Offline, Từ vựng, Nghe chép & Màu sắc (`ChatView.tsx`, `ChatComposer.tsx`, `FlashcardView.tsx`, `DictationView.tsx`, `src/app/globals.css`):**
     - Chat Offline chỉ hiện 1 banner gọn trong khung flex, giữ khung nhập nằm trọn trong viewport Mobile (`inputBottom: 835 / 844px`) và khi bàn phím bật (`471 / 480px`), rút gọn placeholder offline thành `'Mất mạng — chờ kết nối lại'` hiển thị gọn 1 dòng, tách rõ thông báo mất mạng với không có quyền nhắn tin; nút lọc `Tất cả / Chưa đọc` có nền nhấn + chữ trắng + dấu `✓` + `aria-pressed`.
     - Flashcard Mobile hiện gợi ý chạm (`Chạm thẻ để lật · Bấm loa để nghe`), chip lọc xuống dòng không cắt chữ và báo rõ khi đang lọc kèm nút `Xem tất cả`; Nghe chép thống nhất tiêu đề `Nghe chép` và hạ nhấn nút nạp YouTube/MP3.
     - Tối đậm `--text3` nền sáng (`#63584C`) và đổi badge xanh Warmup sang `--green-soft` / `--green-text` để đạt WCAG AA `>= 4.5:1` trên toàn bộ màn hình đã đo ở cả Sáng và Tối.
- **Kết quả kiểm thử sau lần chỉnh cuối (29/12/2026):**
  - `npx tsc --noEmit` → `exit 0`
  - `npm run lint` → `exit 0` (0 lỗi, 0 cảnh báo)
  - `npm test` → `exit 0` (**738/739 đạt**, 0 thất bại, **1 bỏ qua**: `MR-15 Repro` trong `tests/d1-payload-limits-repro.test.ts` do máy local chưa cài binary `wrangler`)
  - **Playwright Chromium mô phỏng 5 persona** trên Desktop `1440×900` & Mobile `390×844` (0 lỗi console, 0 lỗi trang, 0 lỗi HTTP, 0px tràn ngang trên các màn hình đã kiểm):
    - **Hồ sơ tạm sạch** (`/tmp/wn-fresh-ux-profile`, đã dọn sau khi test, không đụng `.wordnest-data/`): `verify_fresh_profile.mjs` → `exit 0` (Home mới Desktop/Mobile, Onboarding Bước 1–4 + nút `onboarding-skip-test-btn` → `placement-result-panel`, luồng 15 phút, `0` lỗi tương phản trong 4 màn hình đã đo).
    - **Hồ sơ có dữ liệu** (`@hocvien1` cục bộ): `verify_data_profile.mjs` → `exit 0` (Home Sáng/Tối, QuickHelp, Hành trình, Kho đề 12 bộ + highlight `Phù hợp mục tiêu`, Warmup + Esc, Phòng thi P5 Desktop/Mobile + Cô My, Từ vựng, Nghe chép, Bảng `Thêm` Mobile, Chat lọc + Offline + Bàn phím `390×480`, `0` lỗi tương phản trong các màn hình đã đo).
  - *Chưa chạy trong phiên này:* `npm run build:commercial`, `npm run build:electron`, `npm run test:e2e` (do giữ nguyên server dev local không gián đoạn theo yêu cầu nghiệm thu; lỗi bước 4/11 `onboarding-skip-test-btn` đã xác minh pass trực tiếp bằng Playwright trên dev server).
- **Trạng thái Local Server:** Đang chạy sẵn ở **`http://localhost:3000`** (`HTTP 200`, chế độ `local_file`, `WORDNEST_DEV_AUTO_LOGIN=1`, tắt toàn bộ key/URL cloud & Gemini thật) để Chủ dự án mở xem nghiệm thu ngay.
- **Danh sách 22 tệp Frontend UX/UI chưa commit (giữ cùng 62 tệp Backend):**
  - `src/app/globals.css`, `src/lib/guided-tour.ts`, `src/components/{AppShell,ChatView,DictationView,ExamView,FlashcardView,HomeView,OnboardingWizard,QuickHelpModal,StarterChecklistCard}.tsx`, `src/components/shell/AppShellNavigation.tsx`, `src/components/journey/{JourneyMapCard,JourneyView}.tsx`, `src/components/chat/ChatComposer.tsx`, `src/components/exam/{ExamStudio,ExamWarmupModal,InlineAnswerDock}.tsx`, `src/components/exam/studio/{ExamHeaderBar,ExamReturnToDraftBanner,QuickExplanationCard,TutorChatInputBar,TutorDrawerPanel}.tsx`.
- **Việc còn lại cho phiên sau (sau khi Chủ dự án nghiệm thu giao diện local):**
  1. Nếu Chủ dự án duyệt cả hai nhánh thay đổi (Backend + UX/UI), chạy trọn bộ kiểm tra phát hành (`npx tsc --noEmit && npm run lint && npm test && npm run build:commercial && npm run build:electron && npm run test:e2e`) trước khi tách commit sạch theo từng nhóm.
  2. Thử nghiệm thực tế với người dùng thật (hoặc điện thoại iOS/Android thật với bàn phím ảo & mạng chập chờn) và kiểm tra tương phản cho các màn hình ngoài phạm vi phiên này (Admin, Teacher Portal, Billing/Pricing, Landing công khai).

---

## Bàn giao 29/12/2026 (Hoàn tất Phiên Cuối Gia Cố Backend/Database/Bảo mật · 100% Kiểm thử cục bộ ĐẠT · Chưa commit/push/deploy)
- **Trạng thái nhánh `main`:** Xuất phát từ commit `dc8105d` (`main === origin/main`; `c430818` là commit cũ hơn 6 bước). Workspace hiện có **85 tệp chưa commit** (62 tệp Backend/Database/Tài liệu/Test + **23 tệp giao diện Frontend** thuộc phiên UI song song được bảo toàn nguyên vẹn, không chỉnh sửa). **Chưa commit, chưa push, chưa tạo tag, chưa deploy, chưa chạy migration production, chưa gọi dịch vụ/key thật.**
- **Các hạng mục Backend đã hoàn tất (Đợt 1 → Đợt cuối):**
  1. **Xác thực, 2FA, Phiên & Admin RBAC:**
     - **P0 Admin 2FA khóa cứng (`fail-closed 503`) ở CẢ Next.js lẫn Cloudflare Worker:** Chặn đăng nhập Admin nếu `totpEnabled=true` mà `totpSecret` thiếu hoặc lỗi giải mã (`src/app/api/auth/login/route.ts`, `cloudflare/d1-worker/src/auth-routes.ts`), chặn `setup/enable` đè 2FA (`409` ở `src/app/api/admin/2fa/route.ts`).
     - **P1 Chống phát lại mã 2FA (TOTP replay) bền vững trên nhiều instance Vercel (0 migration):** Dùng lại bảng `used_totp_codes` có sẵn trên D1 qua tuyến mới `POST/DELETE /api/admin/totp/consume` (`cloudflare/d1-worker/src/helpers.ts`, `admin-routes.ts`) và nối vào `verifyAndConsumeTotpCodeDistributed` (`src/lib/admin-totp.server.ts`, `src/app/api/auth/login/verify-2fa/route.ts`, `src/app/api/admin/2fa/route.ts`).
     - **P1 Thu hồi phiên & Kiểm tra quyền tươi:** `requireAdminUser` mặc định `bypassCache: true` (`src/lib/auth-session.server.ts`); đăng xuất Web thu hồi thiết bị non-admin phía server (`src/app/api/auth/logout/route.ts`); chuyển toàn bộ 3 tuyến hủy Admin sang `claimAdminIdempotencyDistributed` D1; đồng bộ bảo vệ `owner` cuối / quyền mặc định `['support']` / xóa 2FA khi hạ cấp / khóa actor idempotency / che `progress` khi thiếu quyền trên Worker (`admin-routes.ts`, `commercial-routes.ts`).
  2. **P0 Reset tiến độ (`progressResetAt`) & Toàn vẹn đồng bộ đa thiết bị:** Thêm mốc đơn điệu `progressResetAt` (`src/types/wordnest.ts`, `src/store/slices/{types,settingsSlice}.ts`, `src/store/useWordNestStore.ts`, `src/components/shell/useCloudAuthSync.ts`, `src/lib/sync-merge.ts`) để dữ liệu cũ không sống lại sau đồng bộ nhưng vẫn bảo toàn học tập mới phát sinh sau mốc reset (kể cả trên thiết bị offline); khóa ghi phân vùng Desktop tức thì khi đổi tài khoản (`electron/ipc-storage.js`); dọn lát dữ liệu khi `importBackup(..., 'replace')`.
  3. **P0 Chốt an toàn xóa tài khoản (không phá hủy):** Chặn xóa cứng (`409 USER_DELETE_PROTECTED_DATA` + ghi `audit_logs` `[DENIED]`) trên cả Worker lẫn Local khi tài khoản còn đơn hàng, sở hữu lớp, ghế lớp active, phòng chat nhóm lớp hoặc báo cáo Chat; dọn sạch `used_totp_codes`, `teacher_class_members`, `admin_idempotency_keys` khi xóa tài khoản sạch.
  4. **Thanh toán, AI, Chat, Lớp học, OTA & Cache:** Hủy toàn bộ OTP cũ khi tạo/dùng OTP mới; giữ `used_count` khi cập nhật mã giảm giá; siết `billing_ops` khi CSV cấp gói `club`, `mustChangePassword: true` + xoay mật khẩu khi nối Google OAuth + chặn đè `googleSub`; CAS lớp học trước hạ gói CLB; lọc email & công thức CSV; chống vượt `seat_limit` nguyên tử + yêu cầu `emailVerified`; kiểm tra quyền gói trước cache ấm Aoede; chặn lạm dụng `quotaScope="youtube"` & rò cache `exam-knowledge` trả phí trên Worker; kẹp trần/tốc độ `/public/ai/usage`; chặn `billing_ops`/`sys_ops` mở DM hỗ trợ; gửi email biên lai khi đơn PayOS được cứu qua poll + fail-closed `amountPaid`; chống nhiễm độc cache BYOK & `Cache-Control: private`; căn khớp audio dictation Free; xác minh SHA-256 OTA Worker; thu gọn fallback `quotaScope="util"` về `GEMINI_LITE_MODELS`.
  5. **P1 Hiệu năng, Vận hành & Preflight:** Khử N+1 tại `listConversationsD1` (`<= 12` truy vấn cho 20 hội thoại) và `hydrateClassrooms`/`listLearnerMembershipsD1` (`<= 5` truy vấn cho 12 lớp); thêm `0011_operational_indexes.sql` (4 index vận hành idempotent) và cập nhật đồng bộ vào `schema.sql`, `src/schema.ts`, `cloudflare/d1-worker/README.md`, `docs/launch-playbook/FOUNDER_LAUNCH_HANDBOOK.md`; nâng `scripts/preflight-prod-check.mjs` xác minh rõ cả lỗi `0009` lặp lẫn lỗi `0005` làm mất `admin_scopes`; thêm phân trang `limit/offset` cho `GET /api/users` & `GET /api/admin/users`; bỏ ghi file cục bộ trong chế độ `cloudflare_d1` ở cả `telemetry.server.ts` lẫn `src/app/api/question-reports/route.ts`; nối `after()` trong `observability.server.ts`; hiển thị `workerInternalHealth` cho `sys_ops`/`owner`.
- **Danh sách tệp Backend/Database/Tài liệu/Test đã sửa hoặc tạo mới (62 tệp, chưa commit):**
  - *Cloudflare D1 Worker (13 tệp):* `cloudflare/d1-worker/{README.md,schema.sql}`, `cloudflare/d1-worker/migrations/0011_operational_indexes.sql` *(mới)*, `cloudflare/d1-worker/src/{admin-routes,ai-routes,auth-routes,chat-routes,commercial-routes,cron,helpers,payos-routes,schema,teacher-routes}.ts`.
  - *Next.js API Routes (23 tệp):* `src/app/api/admin/{2fa,d1-config,system-health,users,users/[id],users/[id]/data,users/[id]/devices}/route.ts`, `src/app/api/auth/{login,login/verify-2fa,logout}/route.ts`, `src/app/api/teacher/classes/{route,[id]/route}.ts`, `src/app/api/{ai-coach,exam-pack-asset,learner/assignments,lookup,question-reports,translate,tts,tutor-companion,tutor-stt,tutor-tts,youtube/transcript}/route.ts`.
  - *Server/Sync/Store/Desktop/Preflight/Docs (23 tệp):* `docs/launch-playbook/{FOUNDER_LAUNCH_HANDBOOK,SESSION_HANDOFF}.md`, `electron/ipc-storage.js`, `scripts/preflight-prod-check.mjs`, `src/components/shell/useCloudAuthSync.ts`, `src/lib/{admin-rbac,admin-totp.server,auth-db.server,auth-self-signup.server,auth-session.server,auth/auth-storage.server,chat-db.server,commercial-db.server,exam-ota-store.server,observability.server,payos.server,sync-merge,teacher-portal-db.server,telemetry.server}.ts`, `src/store/{slices/settingsSlice,slices/types,useWordNestStore}.ts`, `src/types/wordnest.ts`.
  - *Kiểm thử (3 tệp):* `tests/backend-security-audit-fixes.test.ts` *(mới)*, `tests/p0-p1-remediation-verify.test.ts` *(mới)*, `tests/entitlement-parity.test.ts`.
- **Kết quả kiểm tra cuối cùng trên mã nguồn hiện tại (sau lần sửa cuối):**
  - `npx tsc --noEmit` → `exit 0` · `cd cloudflare/d1-worker && npx tsc --noEmit` → `exit 0`
  - `npm run lint` → `exit 0` (**0 lỗi, 0 cảnh báo**)
  - `npm run verify:commercial` → `exit 0` (24 đề độc quyền, 22 tài sản hợp lệ, 0 rò rỉ)
  - `npm run preflight:prod` → `exit 0` (**5/5 PASS** trên SQLite cục bộ, kèm 3 nhắc nhở: `MIGRATION HAZARD` `0005/0009`, điền `database_id`, bỏ comment `EXAM_ASSETS`)
  - Bộ test chuyên sâu Backend/Bảo mật/Database/Sync/Worker (39 tệp `tests/*.test.ts`, gồm `backend-security-audit-fixes.test.ts` 7/7 và `p0-p1-remediation-verify.test.ts` 7/7) → `exit 0` (**211/211 đạt**, 0 lỗi, 0 bỏ qua)
  - `npm test` (toàn dự án) → `exit 0` (**738/739 đạt**, 0 lỗi, **1 bỏ qua**: `MR-15 Repro` trong `tests/d1-payload-limits-repro.test.ts` do máy local chưa cài binary `wrangler`)
  - `npm run build:commercial` → `exit 0` (73/73 trang, 128 client chunks, 0 vi phạm/rò rỉ)
  - `npm run build:electron` → `exit 0` (73/73 trang, quét 2.599 tệp standalone, 0 rò rỉ secret/runtime/đề trả phí)
  - `npm run test:e2e` (Playwright Desktop `1440×900` & Mobile `390px`) → `exit 0` (**11/11 kịch bản ĐẠT**, 0 lỗi trang, 0 lỗi console, 0px tràn ngang — cả 2 lỗi unit test `ExamHeaderBar.tsx` và lỗi bước 4/11 `OnboardingWizard.tsx` từ phiên Frontend trước đó đã hết sau khi phiên UI hoàn thiện và bản build mới được tạo)
- **Rủi ro & giới hạn CÒN MỞ (chưa giải quyết hoặc chưa xác minh trên môi trường thật):**
  1. **Migration `0005`/`0009` (CÒN MỞ cho DB cũ nâng cấp):** `0011_operational_indexes.sql` chỉ thêm 4 index, KHÔNG khắc phục rủi ro `0005` làm mất `admin_scopes` nếu chạy sau `0009`/Worker cold-start; chưa có bảng `d1_migrations` / `migrations_dir`; `preflight:prod` chỉ mô phỏng trên SQLite cục bộ. *(Cài mới từ đầu dùng duy nhất `schema.sql` là an toàn; nâng cấp DB cũ bắt buộc diễn tập trên staging D1 trước và chuyển sang `wrangler d1 migrations` trước các thay đổi schema sau Go-Live.)*
  2. **Backup/Restore (`/api/admin/export-all` KHÔNG phải backup toàn hệ thống):** Chỉ xuất `users` (ẩn mật khẩu/2FA), `progressByUsername`, `devices` (active), `settings` (và 60 `auditLogs` phía Worker); **thiếu** `orders`, `subscriptions`, `coupons`, `coupon_redemptions`, `teacher_*`, `chat_*`, `ai_usage_logs`, `question_feedback`, `password_hash`, `totp_secret`. Không thể khôi phục nguyên trạng hệ thống từ file JSON này — bắt buộc dùng `wrangler d1 export` + D1 Time Travel + sao lưu R2 trên production.
  3. **Chính sách xóa tài khoản (chờ Chủ dự án quyết định):** Mới gắn chốt tạm `409` chặn xóa cứng tài khoản có đơn hàng/lớp/chat/báo cáo; chưa làm xóa mềm/ẩn danh.
  4. **Giới hạn khi chạy nhiều instance Vercel (RAM cục bộ):** Rate-limit trên Next.js (`api-rate-limit.server.ts`, `auth-storage.server.ts`, `server-cache.ts`), khóa login failure trên Next.js và cache ấm TTS/exam-knowledge vẫn nằm trên RAM từng instance (riêng idempotency Admin và chống lặp mã TOTP 2FA đã bền vững trên D1); đăng xuất Admin chưa có `session_revoked_before` phía server; dữ liệu học chạm trần 900KB chưa tự tách sang R2.
  5. **Chưa xác minh trên môi trường thật:** Cloudflare D1/R2 staging & production, PayOS thật (webhook/poll/2.000đ), Resend Email, Google OAuth thật, Gemini API key thật, tải nhiều instance song song, và bộ cài Desktop trên Windows/macOS thật.
- **Bước duy nhất kế tiếp:** Rà soát chung toàn bộ `git diff` (Backend + Frontend) để kiểm duyệt lần cuối, tách commit gọn sạch trên nhánh `main` cục bộ rồi kiểm thử diễn tập toàn bộ luồng trên môi trường **staging** (Cloudflare D1/R2 staging + PayOS/Resend/Google OAuth test) trước khi triển khai production.

---

## Bàn giao 28/12/2026 (Hoàn tất Kế hoạch Cải tiến Đợt 0–2 + Chốt commit cục bộ toàn bộ đợt rà soát & nâng cấp · Chưa push/deploy)
- **Trạng thái nhánh `main`:** Đã hoàn thành trọn gói **3 quyết định Chủ dự án chốt** (`HomeView` tinh gọn + chuyển Lịch theo tuần sang `ProgressView` + đồng bộ `MASTER_AI_BRIEF.md`; giữ hiện bài giao CSV kèm nút 1 chạm *"Xác nhận vào lớp"*; và commit cục bộ sạch trên `main` — **chưa `git push`, chưa deploy, giữ nguyên `.wordnest-data/`**).
- **Hạng mục đã triển khai & tự kiểm chứng (Đợt 0 → Đợt 2):**
  1. **Đợt 0 — Nền móng & Kiểm thử tự động:**
     - Thêm kiểm soát chống ghi đè đồng thời (`expectedUpdatedAt` CAS + mốc thời gian tăng đều) trên `PUT /api/teacher/classes/:id` (`cloudflare/d1-worker/src/teacher-routes.ts`, `src/lib/teacher-portal-db.server.ts`) để nếu 2 giáo viên sửa cùng lúc thì người chậm hơn nhận báo xung đột `409` mà **không** xóa nhầm danh sách học viên/bài tập.
     - Vá lỗi selector `<option>` ẩn & text `FSRS` cũ trong `scripts/e2e-verify.mjs`, đồng thời mở rộng từ 9 lên **11 kịch bản E2E Playwright thật** (bổ sung Hành trình 6 Chặng + Tin nhắn & Kết bạn + Lịch theo tuần ở Kết quả học).
  2. **Đợt 1 — Trải nghiệm học cốt lõi & Sổ lỗi khép kín:**
     - **Hành trình 6 Chặng Ải 1 (`src/lib/game-journey.ts`, `src/components/journey/JourneyMapCard.tsx`):** Bổ sung đủ cặp ví dụ **Đúng / Sai + Giải thích vì sao** và **3 câu kiểm tra hiểu bài nhanh** cho cả 6 chặng (18 câu độc lập với Đề chuẩn); yêu cầu trả lời đúng `≥ 2/3` mới mở nút hoàn thành Ải 1 (`+20 XP`), tách riêng nút *"Nạp +15 từ"* không tự qua ải.
     - **Khép vòng Sổ tay lỗi sai (`src/types/exam.ts`, `src/lib/exam-catalog.ts`, `src/store/slices/examSlice.ts`, `src/lib/sync-merge.ts`, `src/components/exam/ExamStudio.tsx`, `src/components/ExamView.tsx`, `src/components/ProgressView.tsx`):** Làm đúng lại câu từng sai **2 lần** trong bài luyện/ôn lỗi sẽ tự động đánh dấu **Đã khắc phục** (`resolvedCorrectCount`, `resolvedAt`), đồng bộ an toàn qua nhiều thiết bị, tự mở lại nếu làm sai lại, ưu tiên ôn các câu chưa khắc phục trước, và giữ `ExamStudio.tsx` ở `1.589` dòng (`< 1.600`).
     - **Tinh gọn Trang chủ & đồng bộ tài liệu (`HomeView.tsx`, `ProgressView.tsx`, `CustomExamBuilderPanel.tsx`, `docs/launch-playbook/MASTER_AI_BRIEF.md`):** Chuyển *"Lịch học theo tuần"* sang trang `Kết quả học`, bỏ dải nút trùng lặp trên Trang chủ, sửa câu mô tả trung thực ở *"Đi chợ Tự lắp đề"*, và đồng bộ `MASTER_AI_BRIEF.md` theo hiện trạng thực tế `v3.2+` (12 bộ đề TOEIC / 2.400 câu / 373 câu Tự lắp / Free 2 thiết bị · Paid 3 thiết bị / ẩn IELTS đợt đầu / Cổng Giáo viên D1 / Chat & Kết bạn).
  3. **Đợt 2 — Chat nhóm lớp & Gửi câu hỏi 1 chạm:**
     - **Xác nhận vào lớp 1 chạm:** Trả về cờ `membershipConfirmed` ở `teacher-routes.ts` & `teacher-portal-db.server.ts`; học viên được giáo viên nhập bằng CSV vẫn thấy bài tập trên Trang chủ kèm nút 1 chạm **"Xác nhận vào lớp"** để liên kết tài khoản và mở khóa phòng Chat lớp ngay lập tức.
     - **Phòng chat nhóm lớp (`class_group`):** Triển khai đầy đủ trên cả **Cloudflare D1 Worker** (`chat-routes.ts`) lẫn **Local DB** (`chat-db.server.ts`), API `/api/chat/conversations` & `/api/chat/contacts`, hiển thị mục *"Phòng chat nhóm lớp"* trong `NewConversationModal.tsx`, nút **"Mở Chat lớp"** trong `TeacherClubPortal.tsx` và nút **"Chat lớp"** trên thẻ bài tập ở `HomeView.tsx`. Siết quyền phía máy chủ: chỉ giáo viên chủ lớp, học viên đang hoạt động đã xác nhận hoặc Admin được vào/nhắn; khi bị thu hồi ghế lập tức bị chặn `403` cả đọc lẫn gửi.
     - **Gửi câu hỏi 1 chạm từ phòng chấm bài (`QuickExplanationCard.tsx` → `ChatComposer.tsx`):** Nút **"Hỏi qua Tin nhắn"** ngay bên cạnh *"Hỏi sâu thêm Cô My"* tự đính kèm thẻ câu hỏi TOEIC vào khung soạn tin nhắn để gửi cho giáo viên hoặc bạn bè.
- **Kết quả kiểm tra cục bộ toàn diện (100% XANH):**
  - `npx tsc --noEmit` (`exit 0`) & `cd cloudflare/d1-worker && npx tsc --noEmit` (`exit 0`)
  - `npm run lint` (`exit 0`, 0 lỗi, 0 cảnh báo)
  - `npm run verify:commercial` (`exit 0`, 0 rò rỉ)
  - `npm test` (`exit 0`, **705/706 đạt**, 1 bỏ qua, 0 lỗi — gồm 4 ca mới trong `tests/roadmap-wave0-2-upgrades.test.ts` kiểm chứng cả Local DB lẫn D1 Worker SQLite)
  - `npm run build:commercial` (`exit 0`, 73/73 routes, 124 client chunks, 0 rò rỉ đáp án/sách ngoài)
  - `npm run build:electron` (`exit 0`, 2.572 tệp standalone, 0 rò rỉ)
  - `npm run test:e2e` (`exit 0`, **11/11 kịch bản Playwright Chromium Desktop `1440×900` & Mobile `390×844` ĐẠT**, 0 lỗi console, 0 lỗi trang, 0px tràn ngang)
- **Giới hạn chưa kiểm tra (chờ môi trường thật):** Chưa push Git, chưa deploy Cloudflare Worker/Vercel, chưa gọi dịch vụ/key thật (PayOS, Resend, Google OAuth, Gemini, Cloudflare D1/R2 production) và chưa chạy bộ cài Desktop trên máy Windows/macOS thật.

---

## Bàn giao 28/12/2026 (Rà soát toàn diện Backend → Frontend → 8 luồng tích hợp & Vá các lỗi P1/P2 đã xác minh · Chưa commit theo yêu cầu)
- **Trạng thái nhánh `main`:** Giữ nguyên `.wordnest-data/` và không commit/push/deploy. Đã hoàn thành rà soát mã nguồn thật toàn hệ thống (Next.js APIs, Cloudflare D1 Worker, Electron, Frontend, 8 luồng xuyên suốt) và vá gọn **15 lỗi đã xác minh** (5 Backend/Tích hợp, 10 Frontend/UX).
- **Đã vá & xác minh bằng kiểm thử tự động + trình duyệt thật:**
  - **Backend & Worker (`BE-01`..`BE-05`):** Chặn `reallocateClassSeat` tước nhầm gói `club` của CLB khác (`teacher-portal-db.server.ts`); vá lỗ hổng lách paywall `mini_listening` qua `action='mistake_drill'` (`custom-exam/assemble/route.ts`, `custom-question-bank.server.ts`), thêm rate-limit trên `POST /api/exams/[id]/grade` và đồng bộ guard `FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS` ở `GET /api/exam-explanations`; thêm tuyến atomic `POST /public/teacher/join` & `POST /api/teacher/classes/join` trên D1 Worker (`teacher-routes.ts`) nối Desktop Cloud Gateway + tránh lost-update khi nhiều học viên vào lớp cùng lúc; thay N+1 tuần tự trong `listTeacherClasses` bằng xử lý theo lô 10; bảo vệ `previewCustomExam` & `GAME_JOURNEY_STAGES[5].practicePreset` khi thiếu `topics`/`grammars`.
  - **Frontend & UX (`FE-01`..`FE-11`):** Vá mất 100% bản nháp đề TOEIC đầu tiên trong `SpeakingWritingStudio.tsx`; vá kẹt nút "Nộp bài" sau khi gia hạn gói trong `ExamStudio.tsx`; vá treo nút loa Cô My & rò rỉ Blob URL khi bị âm thanh khác ngắt (`useTutorVoice.ts`); đồng bộ số thiết bị (`3` thiết bị cho gói trả phí ở `/dieu-khoan`, thông báo đăng xuất chung theo gói ở `AppShell.tsx`, `373` câu ở `LoginGate.tsx`, gỡ thuật ngữ `BYOK`/`lời giải tĩnh 0đ`); thêm đồng bộ đăng xuất/đổi tài khoản đa tab (`BroadcastChannel` ở `storage-adapter.ts` & `useCloudAuthSync.ts`, ref-count rehydrate ở `useWordNestStore.ts`); nối cờ `antiTabSwitch` từ bài giao lớp (`HomeView.tsx` → `useAntiTabSwitchGuard.tsx` → `ExamStudio.tsx`); sửa bộ đếm `ConfirmDialog` khi luyện 1 Part; thêm `catch` mạng + dịch nhãn vai trò tiếng Việt ở `TeacherClubPortal.tsx`; sửa badge & silent polling 15s ở `ChatView.tsx`; thêm `useDialogA11y` cho `JourneyBossModal` và 3 modal Chat; dọn audio/timer ở `QuickTrialModal` & `JourneyBossModal` và đóng `streak-freeze-popover` bằng Escape/click-outside.
- **Kết quả kiểm tra cục bộ:** `npx tsc --noEmit` (`0`), Worker `tsc --noEmit` (`0`), `npm run lint` (`0`), `npm run verify:commercial` (`0` rò rỉ), `npm test` (`701/702` đạt, `1` bỏ qua, `0` lỗi — gồm `tests/comprehensive-audit-fixes.test.ts`), `npm run build:commercial` (`73/73` routes, `0` leaks), `npm run build:electron` (`2.573` tệp, `0` leaks), Playwright live Desktop `1440×900` & Mobile `390×844` (`0` lỗi console/trang, `0px` tràn ngang). Ghi chú giới hạn: `npm run test:e2e` đạt 4/9 bước và dừng ở dòng 471 do selector `getByText(/Việt → Anh|Anh → Việt/).first()` trong `scripts/e2e-verify.mjs` khớp `<option>` ẩn trên Chromium 1.65 (chưa sửa script test ngoài phạm vi); các dịch vụ production thật (Cloudflare D1/R2, PayOS, Resend, Google OAuth, Gemini key thật) chưa gọi theo nguyên tắc an toàn.

---

## Bàn giao 28/12/2026 (Hoàn tất 2 nhánh song song: Chat & Lời mời kết bạn + Hành trình game 6 Chặng · Build Thương Mại Sạch sẵn sàng gắn tên miền)
- **Trạng thái nhánh `main`:** Hoàn thành trọn gói và tích hợp 2 nhánh độc lập **Chat trong app + Lời mời kết bạn theo `@username`** (`0007_in_app_chat.sql`, `0008_chat_friends.sql`, D1 Worker + Local backend + UI Desktop/Mobile) và **Hành trình học game 6 Chặng** (ánh xạ trung thực vào 4 mức đề `450–550`, `600–700`, `750–850`, `850–990`, Boss tách biệt hoàn toàn với Đề TOEIC chuẩn, chặng bỏ qua ghi `"Chưa học"` 0 sao/0 XP giả, bảo toàn bản nháp đề qua chuyển tab).
- **Đã hoàn tất & tự kiểm chứng:**
  1. **Chat & Lời mời kết bạn:** Chặn tìm bằng email/dò danh sách tài khoản, vá lỗ hổng oracle 404/403 và ẩn `isBlockingMe`, vá race condition chấp nhận/hủy trên D1 Worker, thêm lịch sử đủ 4 trạng thái (`pending`/`accepted`/`declined`/`cancelled`), khóa khung nhắn thành *"Chỉ xem lịch sử"* sau khi gỡ kết bạn, tự mở tab Lời mời khi có lời mời đến, cộng badge lời mời chờ trên `AppShell` và nút sao chép `@username` ở cả Chat lẫn Hồ sơ tài khoản. Giữ nguyên chat hỗ trợ Admin và chat lớp học.
  2. **Hành trình học game 6 Chặng:** Bổ sung trình phát Audio cho câu Mini-Listening trong Boss Chặng 4–6, cân đủ 10/10 câu thật cho cả 6 Boss và 6 Ải luyện, chặn gian lận cày XP/sao giả, loại `wn-custom-*`/`wn-mistake-*` khỏi mốc đề TOEIC chuẩn, hoàn thành thực chất Ải 2/Ải 3, thêm thanh 1 chạm *"Quay lại đề đang làm"* + flush đồng hồ/audio lúc unmount `ExamStudio`, và giữ `ExamStudio.tsx` ở 1.578 dòng (`< 1.600`).
  3. **Kiểm định tổng hợp:** `npx tsc --noEmit` (`0`), Worker `tsc --noEmit` (`0`), `npm run lint` (`0`), `npm test` (`697/698` đạt, `1` bỏ qua, `0` lỗi), Playwright Desktop `1440×900` & Mobile `390×844` (`0` lỗi console/trang, `0px` tràn ngang), cộng `npm run verify:commercial` & `npm run build:commercial` sạch 100% bản quyền & đáp án.
- **Bước kế tiếp ngay khi Chủ dự án mua xong tên miền:** Gắn DNS lên Cloudflare Free → tạo D1 (`schema.sql` đã gộp sẵn `0001`–`0008`) & 2 kho R2 → `npm run upload:r2:all` → deploy Worker → nối Resend/Google/PayOS → deploy Web Vercel (`COMMERCIAL_BUILD=true`) → chạy bài test sống 2.000đ PayOS.

## Bàn giao 28/12/2026 (Hoàn tất 3 hạng mục chốt trước Go-Live: Đồng bộ chữ công khai 12 bộ đề · Cổng Giáo viên lên Cloudflare D1 + Bài tập lớp học trên Trang chủ · Sẵn sàng gắn tên miền)
- **Trạng thái nhánh `main`:** Toàn bộ thay đổi củng cố nền móng (Phiên A–E), nối vòng học khép kín + đo phễu (Phiên 1–4), đồng bộ chữ công khai (12 bộ đề / 2.400 câu / 373 câu / v3.2 / Free 2 thiết bị vs Paid 3 thiết bị), và chuyển Cổng Giáo viên `/giao-vien` lên Cloudflare D1 đã được kiểm thử toàn diện (`tsc`, `lint`, `677/677` unit tests, `verify:commercial`, `build:commercial`, `9/9` Playwright E2E) và commit sạch sẽ trên nhánh `main` cục bộ (**chưa push, chưa deploy** để chờ Chủ dự án đăng ký tên miền & cấu hình dịch vụ thật).
- **Đã hoàn tất trong lượt chốt này:**
  1. **Đồng bộ 100% nội dung công khai, bảng giá, điều khoản & README (`v3.2`):** Cập nhật `/gioi-thieu`, `/bang-gia`, `/dieu-khoan`, `/huong-dan`, `layout.tsx`, `opengraph-image.tsx`, `not-found.tsx`, `MarketingChrome.tsx`, `billing-catalog.ts`, `plan-entitlements.ts`, `seo-jsonld.ts`, `LoginGate.tsx`, `ExamView.tsx`, `ExamHeaderBar.tsx`, `ExamRoadmapMindMap.tsx`, `AccountProfileModal.tsx` và `README.md` sang số liệu thật (**12 Bộ Đề Thực Chiến · 2.400 câu · 72 ảnh Part 1 · 12 bộ Audio 4 giọng · 373 câu Đi chợ Tự lắp đề**); thống nhất giới hạn **Free = 2 thiết bị, Paid = 3 thiết bị** và mô tả minh bạch gói nhóm linh hoạt từ 3 thành viên + CLB từ 20 thành viên.
  2. **Chuyển Cổng Giáo viên (`/giao-vien`) lên Cloudflare D1 & nối thẳng bài tập sang học viên:**
     - Thêm migration `cloudflare/d1-worker/migrations/0006_teacher_portal.sql`, cập nhật `schema.sql` & `src/schema.ts` với 3 bảng `teacher_classes`, `teacher_class_members`, `teacher_assignments`.
     - Thêm tuyến Worker `cloudflare/d1-worker/src/teacher-routes.ts` (`/api/teacher/*` + `/public/teacher/learner-assignments`) và gắn vào `cloudflare/d1-worker/src/index.ts`.
     - Nâng cấp `src/lib/teacher-portal-db.server.ts` tự chạy Cloudflare D1 ở chế độ `cloudflare_d1` (giữ fallback file JSON có khóa ở chế độ `local_file` dev/test).
     - Thêm `GET /api/learner/assignments` và thẻ **"Bài tập từ lớp học"** trên `src/components/HomeView.tsx` (chỉ hiện khi học viên đã vào lớp có bài giao, tự đối chiếu trạng thái *Đã nộp / Cần làm* với `examHistory` và bấm 1 chạm mở thẳng đề).
     - Cập nhật danh sách migration `0005` & `0006` trong `docs/launch-playbook/FOUNDER_LAUNCH_HANDBOOK.md` và `cloudflare/d1-worker/README.md`.

## Bàn giao 28/12/2026 (Ca Củ Cố Nền Móng Kiến Trúc & Hoàn Thiện Wave 2B) — Sẵn sàng đăng ký tên miền & lên sóng
- **Nhánh và workspace duy nhất:** `/home/nguyendat/.gemini/antigravity/scratch/WORDNEST`, nhánh `main` (đã thu gom sạch 9 worktree về 1 thư mục duy nhất, giải phóng ~9,4 GB; nhánh dự phòng rollback `backup/pre-wave2b`). **Lưu ý:** Các thay đổi củng cố kiến trúc Phiên A–E đang để **chưa commit** trong workspace để Chủ dự án xem xét (không tự ý push/deploy/publish).
- **Đã hoàn tất Wave 2B & Hạ tầng Go-Live (3 commit nội bộ `7c456eb`, `b4ea05f`, `52787e7`):**
  - **24/24 đề Thực Chiến TOEIC (2.400 câu):** Trộn lại đáp án `A/B/C/D` tự nhiên chuẩn ETS (`0/24` lỗi, `0/24` cảnh báo, `meanZl = 25,69%`), `2.400/2.400` dẫn chứng nguyên văn tiếng Anh, dựng lại `12/12` file Audio MP3 & Transcript mốc giây chuẩn `<= 44:00` (`37:18–41:31`, lệch mốc `<= 0,49s`), cập nhật `catalogVersion = 2026.12.28-1`.
  - **Hạ tầng Go-Live:** Định tuyến thanh toán PayOS bản Web qua Worker Cloud Gateway; nâng cấp `npm run upload:r2:private` & `upload:r2:all` (`19` file công khai `13,58 MB` + `160` file đề trả phí riêng tư `184,71 MB`); đóng gói đủ `24` kho lời giải Web trong `next.config.ts`; cập nhật Sổ tay Ra mắt (`FOUNDER_LAUNCH_HANDBOOK.md`) & mẫu biến môi trường (`ENV_PRODUCTION_TEMPLATE.md`).
- **Đã hoàn tất Chương Trình Đánh Giá & Củ Cố Nền Móng 5 Phiên (chưa commit, xem chi tiết tại `docs/launch-playbook/ARCHITECTURE_HARDENING_REPORT.md`):**
  - **Phiên A (An toàn dữ liệu & Phân quyền):** Mở đủ 4 vai trò (`admin`/`teacher`/`club_leader`/`learner`) trên Cloudflare D1 (`schema.sql`, `migrations/0005_expand_user_roles.sql`, `types.ts`, `helpers.ts`); khóa `quotaScope: "util"` chỉ cho model Flash Lite (chặn lách model nặng); bổ sung trần Free FSRS/YouTube trên Worker `PUT /public/progress`; vá IDOR email + khóa file + chặn tự tạo gói `club` vĩnh viễn + thu hồi gói khi chuyển ghế ở `teacher-portal-db.server.ts`; chặn quét `mini_listening` & giới hạn chống spam ở `custom-exam/assemble` & `exams/[id]/grade`; sửa dọn OTA khi logout Desktop Cloud Gateway & thêm tuyến Admin duyệt đơn tay atomic `POST /api/commercial/orders/:orderCode/manual-fulfill`.
  - **Phiên B (Ổn định luồng học cốt lõi):** Vá lỗi P0 Desktop mở khóa phân vùng gọi ngay `persist.rehydrate()` tránh trống/ghi đè đĩa; vá lỗi P0 Web chờ IndexedDB hydrate xong trước khi đồng bộ server; tự đẩy dữ liệu offline tồn đọng khi mở lại app; gọi `dedupeExamHistoryByAttemptId` + `navigator.locks` chống ghi trùng bài thi; chặn bão đồng bộ đa tab `BroadcastChannel`; giới hạn gọn `examDrafts <= 20`, `trash <= 100`, `streak.history <= 365` + thông báo rõ khi chạm trần 413; bảo vệ chunk tĩnh `/_next/static/` khỏi bị trim trong `public/sw.js`.
  - **Phiên C (AI & S&W đa lộ trình + Kiểm thử):** Nối `promptId` & `track` từ `SpeakingWritingStudio.tsx` sang `/api/tutor-companion` với rubric riêng cho TOEIC S&W vs IELTS; kiểm cache TTS trước khi trừ quota Aoede & tách telemetry `'tutor-tts'`; dừng sớm khi Worker trả 429 `quotaExceeded`; cập nhật `scripts/e2e-verify.mjs` chọn đáp án Q101 động theo nội dung + bổ sung `tests/arch-hardening-foundation.test.ts`.
  - **Phiên D (Vận hành & Phát hành):** Thêm dọn bảng định kỳ (`email_otps`, `quota_turn_dedup`, `ai_usage_logs`, `user_devices` đã thu hồi, `audit_logs`) vào `cloudflare/d1-worker/src/cron.ts`; đồng bộ `OBSERVABILITY_RELEASE = wordnest@3.2.0`; thêm `verify:toeic` & `verify:bundle` vào `ci.yml`; đổi `build.yml` sang tạo Draft Release rồi mới công bố ở job cuối `publish-release`; bổ sung mã băm `sha256` (`assetChecksums`) cho gói OTA trong `publish-exam-pack.mjs`.
  - **Phiên E (Sẵn sàng mở rộng):** Mở rộng kiểu `ExamTrack` / `ExamSkill` / `ExamQuestionType` trong `src/types/exam.ts` cho IELTS General / TOEIC S&W / Giao tiếp; chuyển danh sách đề giao bài trong `TeacherClubPortal.tsx` sang tải động từ `/api/exam-catalog`.
- **Đã hoàn tất Đánh giá & Nối liền Sản phẩm · Hành trình học · Phễu chuyển đổi (bổ sung cùng ca, chưa commit — không tự đổi giá/chính sách/nội dung công khai):**
  - **Khép kín vòng học cốt lõi (`HomeView.tsx`, `ExamView.tsx`, `ExamStudio.tsx`, `ExamResultSummaryBanner.tsx`):** Bấm *"Làm tiếp ngay"* từ Trang chủ nhảy thẳng vào đúng đề đang làm dở (`wn_exam_resume_id`); bấm *"Luyện lại lỗi sai"* ở Trang chủ hoặc ngay trên thanh kết quả sau khi nộp bài nhảy thẳng vào mục Đi chợ Sổ lỗi (`wn_exam_initial_shelf='builder'`).
  - **Kết nối phân hệ Lớp học/Giáo viên từ bên trong App (`AccountProfileModal.tsx`):** Thêm thẻ gọn *"Lớp học & Câu lạc bộ (`/giao-vien`)"* giúp cả học viên (nhập mã lớp 6 ký tự) lẫn Giáo viên/CLB vào thẳng phân hệ lớp học mà không làm rối 5 tab chính.
  - **Hoàn thiện đo lường phễu chuyển đổi nội bộ (`QuickTrialModal.tsx`, `OnboardingWizard.tsx`, `ExamView.tsx`):** Gắn sự kiện `quick_trial_started`, `quick_trial_completed`, `quick_trial_signup_clicked`, `placement_completed`, `onboarding_completed`, `paywall_prompt_viewed` (chỉ gửi khi cấu hình PostHog, 0 PII).
  - **Điểm cần Chủ dự án quyết định (CHƯA tự ý sửa):** (1) Các trang công khai (`/gioi-thieu`, `/bang-gia`, `/dieu-khoan`, `billing-catalog.ts`) đang ghi cũ `5 Bộ Đề / 1.000 câu / 300+ câu / v3.1` trong khi kho thật đã có `12 Bộ Đề / 2.400 câu / 373 câu / v3.2.0`; (2) FAQ `/bang-gia` ghi `3 thiết bị` cho mọi gói trong khi gói Free thực tế là `2 thiết bị`; (3) 4 gói B2B/nhóm trên `/bang-gia` chưa có thanh toán tự động và Cổng Giáo viên hiện mới lưu JSON cục bộ (chưa lên D1 cho hosting đa máy chủ).
- **Chưa xác minh cục bộ (chỉ xác minh được khi nối tài khoản thật):** Cấu hình DNS tên miền, chạy migration thật lên D1 & bật Private R2 trên Cloudflare, test sống PayOS 2.000đ & Resend Email, test sống Gemini API bằng key thật (chưa gọi dịch vụ ngoài có chi phí trong ca củng cố này), và test bản cài đặt Desktop trên Windows/macOS thật.

## Bàn giao 28/12/2026 — W2A đã nhập `main` local, nghiệm thu code đạt; chưa phát hành
- **Nhánh và commit hiện tại:** worktree `/home/nguyendat/.gemini/antigravity/scratch/WORDNEST-main-w2a`, nhánh `main`, commit `1f92498` (`test(e2e): respect private exam catalog cache`). `main` local đang ahead `origin/main`; **chưa push, chưa deploy**.
- **Đã nhập W2A:** cô lập dữ liệu desktop theo tài khoản, niêm phong phiên đăng nhập offline, phân quyền gói đề trả phí phía máy chủ, luồng OTA, xử lý hàng đợi khi mất mạng và giao diện xử lý dữ liệu đề cũ. Antigravity đã review W2A, đóng các phát hiện; sau đó review độc lập sửa bài E2E dưới đây và kết luận PASS.
- **Kiểm chứng trên đúng `main`:** `npx tsc --noEmit` đạt; `npm run lint` đạt; `npm test` **666 đạt, 0 lỗi, 1 bỏ qua**; `npm run build:electron` đạt, quét đóng gói **2.436 tệp**, không thấy rò secret/dữ liệu runtime/tài sản trả phí; `npm run test:e2e` **9/9 nhóm**, **0 lỗi trang, 0 lỗi console**, desktop/mobile không tràn ngang.
- **Sửa trong phiên này:** `scripts/e2e-verify.mjs` trước đó đòi `/api/exam-catalog` có ETag/public cache, trái với hợp đồng dữ liệu riêng tư theo tài khoản. Đổi assertion để kiểm tra endpoint này có `private`, `no-store`, không ETag; giữ nguyên ETag/304 công khai cho `/api/auth/providers`. E2E chạy lại và đạt. Commit chứa sửa này là `1f92498`.
- **Server local:** đã bật lại ở `http://localhost:3000` bằng auto-login local. Hãy kiểm tra tiến trình/HTTP trước khi giả định server còn chạy ở phiên sau.
- **Giới hạn còn lại:** không có API key Gemini trong môi trường nên chưa test AI bằng model thật. Worktree chỉ có `.env.example`; các credential/endpoint production còn thiếu gồm Cloudflare D1/R2, Gemini, Resend, Google OAuth và PayOS. Windows/macOS installer, ký số và triển khai production chưa được xác minh/thực hiện.
- **Bước kế tiếp:** app đang ở giai đoạn nghiệm thu local, **không phải đã phát hành**. Không cần mở thêm hạng mục tối ưu code nếu chưa có lỗi cụ thể. Bước tiếp là cấu hình hạ tầng production và chạy live checks với tài khoản/credentials thật theo `ENV_PRODUCTION_TEMPLATE.md` và `FOUNDER_LAUNCH_HANDBOOK.md`; thao tác deploy, push, bật thanh toán hoặc chuyển tiền cần quyền riêng và chưa được thực hiện.
- **Lưu ý lịch sử:** các mục `Đợt 30/30` bên dưới là nhật ký cũ của v3.0.0, không khẳng định `main` hiện tại đã ra mắt thương mại.

## Đợt 30 / 30 (HOÀN TẤT 100% LỘ TRÌNH 30 ĐỢT — PHÁT HÀNH `WordNest v3.0.0`) — 26/12/2026 — Build Thương Mại Sạch Bản Quyền · Stress Test 20 Người Dùng Đồng Thời · Sổ Tay Ra Mắt 1 Trang A4
- **Nhiệm vụ đã hoàn thành:**
  - [x] **Chốt phiên bản phát hành chính thức `WordNest v3.0.0`:**
    - Nâng [`package.json`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/package.json) lên `3.0.0` và cập nhật toàn bộ lịch sử 30 đợt (6 chương) vào [`CHANGELOG.md`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/CHANGELOG.md).
  - [x] **Bàn giao Mẫu Biến Môi Trường Thương Mại & Sổ Tay Ra Mắt 1 Trang A4 cho Chủ Dự Án:**
    - Tạo [`docs/launch-playbook/ENV_PRODUCTION_TEMPLATE.md`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/docs/launch-playbook/ENV_PRODUCTION_TEMPLATE.md) ghi chú rõ ràng từng dòng bằng tiếng Việt để dán 1 lần sang Vercel/VPS (không để sót bất kỳ file `.env*` nào trong Git).
    - Tạo [`docs/launch-playbook/FOUNDER_LAUNCH_HANDBOOK.md`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/docs/launch-playbook/FOUNDER_LAUNCH_HANDBOOK.md): hướng dẫn từng nút bấm cho **6 bước Go-Live** (`wordnest.vn`, Cloudflare D1 + R2 `upload:r2`, Resend, Google OAuth, PayOS + bài test sống 2.000đ), **quy trình vận hành 5 phút mỗi sáng**, và **4 mẫu tin nhắn trả lời khách hàng thường gặp**.
  - [x] **Build Thương Mại Sạch Thật (`npm run build:commercial`) & Kiểm Chứng Khả Năng Chịu Tải Thực Tế:**
    - Biên dịch bản Production Standalone với `COMMERCIAL_BUILD=true NEXT_PUBLIC_COMMERCIAL_BUILD=true` thành công trong `3,9s` (`61/61` trang tĩnh/động), tự động quét sạch **255 tệp bên ngoài** khỏi `.next/standalone/public`, giữ đúng **65 tệp độc quyền WordNest (0% sách bản quyền ngoài)**.
    - Khởi chạy máy chủ Production Standalone thật trên cổng `3001` và chạy Stress Test **20 người dùng ảo đồng thời × 6 tuyến = 120 request** (gồm cả tua Audio Range 206): **0 lỗi (`0/120`)**, hoàn thành trong `270ms`, độ trễ **`p50 = 34ms`, `p95 = 88ms`, `max = 92ms`**.
    - Xác minh trực tiếp trên bản Production: `/api/billing/sandbox-confirm` khóa cứng **`403`**; `/api/drive-media` chặn cứng **`404`**; `/api/exam-catalog` chỉ trả đúng `10` đề độc quyền (5 bộ); Playwright Desktop `1440×900` & Mobile `390×844` hiển thị `meta[name="wordnest-app"]="3.0.0"`, đăng nhập học viên thành công, **0px tràn ngang**, **0 lỗi console / page error**.
- **Kết quả tự kiểm chứng cuối cùng:**
  - `npx tsc --noEmit`: **0 lỗi**.
  - `npm run lint`: **0 lỗi, 0 cảnh báo**.
  - `npm test`: **259 / 259 PASS** (đã thêm [`tests/phase30-launch-readiness.test.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/tests/phase30-launch-readiness.test.ts)).
  - `npm run build:commercial`: **100% PASS** (`0` sách ngoài, `0` lỗi build).
- **Trạng thái tổng thể:** **30 / 30 ĐỢT HOÀN TẤT 100% — `WordNest v3.0.0` SẴN SÀNG RA MẮT THƯƠNG MẠI!**

---

## Đợt 29 / 30 (Chương 6 — Sạch Bản Quyền · Cloudflare R2 · Bảo Mật CSP · PWA · Giám Sát — WordNest v3.0) — 26/12/2026
- **Nhiệm vụ đã hoàn thành:**
  - [x] **Khóa bản dựng thương mại sạch 100% bản quyền (`COMMERCIAL_BUILD=true`):**
    - Bổ sung `isCommercialBuild()` & `isExternalCopyrightedExamsEnabled()` trong [`src/lib/feature-flags.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/feature-flags.ts) — khi bật `COMMERCIAL_BUILD=true` tuyệt đối không thể làm lộ sách bản quyền bên ngoài ở cả giao diện [`ExamView.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/ExamView.tsx), API [`/api/exam-catalog`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/exam-catalog/route.ts) lẫn cổng [`/api/drive-media`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/drive-media/route.ts) (trả thẳng `404`).
    - Tạo bộ kiểm toán & lọc sạch tệp ngoài cho bản đóng gói [`scripts/verify-commercial-clean.mjs`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/scripts/verify-commercial-clean.mjs) (`npm run verify:commercial` & `npm run build:commercial`): xác minh đúng **65 tệp độc quyền** (10 `.tex`, 10 lời giải, 5 ảnh bìa, 5 MP3, 5 Transcript, 30 ảnh Part 1) — **0% sách ngoài, 0 link Google Drive proxy**.
  - [x] **Lớp tách Media lên Cloudflare R2 (`media.wordnest.vn`):**
    - Tạo [`src/lib/media-url.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/media-url.ts) và gắn vào [`ai-generated-exams.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/ai-generated-exams.ts) + [`latex-exam.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/latex-exam.ts): khi gắn `NEXT_PUBLIC_MEDIA_BASE_URL=https://media.wordnest.vn`, toàn bộ Audio MP3, 30 ảnh Part 1 và 5 ảnh bìa tự trỏ thẳng về Cloudflare R2 (hỗ trợ tua nhanh Range 206, 0đ băng thông); khi chạy nội bộ / Desktop offline vẫn giữ đường dẫn cục bộ mượt mà.
    - Tạo lệnh đẩy media lên R2 1 dòng [`scripts/upload-media-to-r2.mjs`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/scripts/upload-media-to-r2.mjs) (`npm run upload:r2` — gom đúng **40 tệp binary độc quyền = 72,41 MB**, nằm gọn trong hạn mức 10GB miễn phí của R2).
  - [x] **Siết chặt Bảo mật CSP/Headers & Nâng cấp PWA ([`next.config.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/next.config.ts), [`public/manifest.json`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/manifest.json)):**
    - Bổ sung danh sách trắng CSP chuẩn xác cho `media.wordnest.vn`, PayOS (`api-merchant.payos.vn`, `pay.payos.vn`, `img.vietqr.io`), avatar Google (`lh3.googleusercontent.com`), Sentry & PostHog; mở quyền `microphone=(self)` trong `Permissions-Policy` cho giọng nói Cô My/Shadowing; bật HSTS 1 năm & bộ nhớ đệm `immutable` 1 năm cho audio/ảnh tĩnh.
    - Nâng cấp `manifest.json` thêm 3 lối tắt PWA (`Luyện đề TOEIC`, `Ôn từ vựng`, `Bảng giá`) để sinh viên thêm WordNest ra màn hình chính iPhone/Android như ứng dụng thật.
  - [x] **Móc giám sát lỗi Sentry Free & đo lường PostHog Free siêu nhẹ ([`src/lib/observability.client.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/observability.client.ts), [`src/components/ObservabilityProvider.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/ObservabilityProvider.tsx)):**
    - Chỉ hoạt động khi gắn `NEXT_PUBLIC_SENTRY_DSN` / `NEXT_PUBLIC_POSTHOG_KEY` (0 request thừa ở bản local, tự xóa sạch khóa API/Bearer token trước khi gửi báo lỗi).
- **Kết quả tự kiểm chứng:**
  - `npm run verify:commercial`: **100% PASS** (`10 exclusive exams, 65 whitelisted assets, 0 third-party books`).
  - `npm run upload:r2 -- --dry-run`: liệt kê chuẩn **40 tệp (`72,41 MB`)**.
  - `npx tsc --noEmit`: **0 lỗi** · `npm run lint`: **0 lỗi, 0 cảnh báo** · `npm test`: **257 / 257 PASS** (đã thêm [`tests/phase29-commercial-r2-security.test.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/tests/phase29-commercial-r2-security.test.ts)).
  - **Test Live với `COMMERCIAL_BUILD=true`:** `/api/drive-media` trả `404`; `/api/exam-catalog` trả đúng `totalExams=10`; CSP & `Permissions-Policy` đạt chuẩn; Range 206 Audio trả `206`; Desktop `1440×900` & Mobile `390×844` **0px tràn ngang**, **0 lỗi console / page error**.
- **Bước kế tiếp (Đợt 30 / 30 — ĐỢT CUỐI CÙNG!):** Nâng phiên bản `WordNest v3.0.0`, chạy Build thương mại sạch thật (`npm run build:commercial`), Stress Test đa tài khoản đồng thời, kiểm thử hồi quy End-to-End toàn diện và bàn giao **Sổ Tay Ra Mắt & Vận Hành 1 Trang A4** (`FOUNDER_LAUNCH_HANDBOOK.md`) hướng dẫn từng nút bấm để Chủ dự án tự tin Go-Live lên `wordnest.vn` & `app.wordnest.vn`!

---

## Đợt 28 / 30 (Chương 6 — Bán Hàng, Pháp Lý & SEO — WordNest v3.0) — 26/12/2026 — Trang Bán Hàng TOEIC-First · Form Waitlist · 3 Trang Pháp Lý · SEO & OpenGraph Tiếng Việt
- **Nhiệm vụ đã hoàn thành:**
  - [x] **Nâng cấp bộ trang bán hàng 100% TOEIC-First gắn Form Danh sách chờ Early-Bird thật:**
    - Tạo [`EarlyBirdWaitlistCard.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/marketing/EarlyBirdWaitlistCard.tsx) nối trực tiếp `POST /api/waitlist` (ghi thẳng về Cổng Admin kèm chống trùng email và thông báo giữ suất Founders).
    - Nâng cấp [`/gioi-thieu`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/gioi-thieu/page.tsx) bổ sung dải 4 con số thực tế sau 27 đợt (`2.000+ từ vựng`, `1.000 câu · 5 Bộ Đề Thực Chiến TOEIC`, `300+ câu Đi chợ`, `1-1 Cô My`), gỡ toàn bộ chữ IELTS ở đợt 1 và gắn Form Early-Bird Waitlist.
    - Nâng cấp [`/bang-gia`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/bang-gia/page.tsx) thêm dải cam kết hoàn tiền 100% trong 7 ngày đầu + Form Early-Bird Waitlist; cập nhật [`/huong-dan`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/huong-dan/page.tsx) chuẩn theo trình gắn khóa Gemini 60 giây (`AIza...` / `AQ...`).
  - [x] **Hoàn thiện đủ 3 trang Pháp lý bắt buộc & gắn liên kết ở Chân trang ([`MarketingChrome.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/marketing/MarketingChrome.tsx)):**
    - [`/chinh-sach-bao-mat`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/chinh-sach-bao-mat/page.tsx): Bảo mật mật khẩu `scrypt`, khóa Gemini cá nhân lưu cục bộ, cam kết không bán dữ liệu và quyền xóa tài khoản/xuất JSON.
    - [`/dieu-khoan`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/dieu-khoan/page.tsx): Tài khoản cá nhân tối đa 2 thiết bị, bản quyền 100% kho đề độc quyền WordNest, quy định sử dụng hợp lý 600 lượt Cô My/tháng.
    - [`/chinh-sach-hoan-tien`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/chinh-sach-hoan-tien/page.tsx): Thanh toán VietQR PayOS kích hoạt sau 5–15 giây, cứu đơn chuyển nhầm nội dung trong tối đa 12 giờ, hoàn tiền 100% trong 7 ngày đầu.
  - [x] **Hoàn thiện SEO kỹ thuật & Ảnh xem trước OpenGraph tiếng Việt có dấu:**
    - Cập nhật metadata gốc tại [`src/app/layout.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/layout.tsx) (`metadataBase`, `openGraph`, `twitter: summary_large_image`).
    - Tạo [`src/app/sitemap.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/sitemap.ts), [`src/app/robots.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/robots.ts) (chặn `/api/` và `/admin/`), và ảnh xem trước động [`src/app/opengraph-image.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/opengraph-image.tsx) (`1200×630` PNG tải font `Be Vietnam Pro` hiển thị tiếng Việt có dấu sắc nét khi chia sẻ Facebook/Zalo/TikTok).
- **Kết quả tự kiểm chứng:**
  - `npx tsc --noEmit`: **0 lỗi**.
  - `npm run lint`: **0 lỗi, 0 cảnh báo**.
  - `npm test`: **253 / 253 PASS** (đã thêm [`tests/phase28-marketing-legal-seo.test.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/tests/phase28-marketing-legal-seo.test.ts)).
  - **Test Live HTTP & Trình duyệt thật Playwright:** `/sitemap.xml` (`200`), `/robots.txt` (`200`), `/opengraph-image` (`200`, `84.6KB` PNG tiếng Việt có dấu đẹp mắt), toàn bộ 6 trang công khai Desktop `1440×900` & Mobile `390×844` đều HTTP `200`, **0px tràn ngang**, gửi thử Form Early-Bird Waitlist trên `/gioi-thieu` thành công **PASS**, **0 lỗi console / page error**.
- **Bước kế tiếp (Đợt 29 / 30):** Đóng gói sạch bản quyền (`COMMERCIAL_BUILD=true` + test tự động 0% sách ngoài), lớp tách Media lên Cloudflare R2 (`NEXT_PUBLIC_MEDIA_BASE_URL` = `https://media.wordnest.vn` + script đẩy R2), siết chặt CSP/Headers trong `next.config.ts`, tối ưu PWA & gắn móc giám sát Sentry/PostHog (bật qua biến môi trường).

---

## Đợt 27 / 30 (Chương 6 — Kiểm Định Chất Lượng 3 Lớp — WordNest v3.0) — 26/12/2026 — Kiểm Định Mù 3 Lớp Toàn Bộ 1.000 Câu Đề Thực Chiến TOEIC & 300 Câu Đi Chợ
- **Nhiệm vụ đã hoàn thành:**
  - [x] **Lớp 1A — Giải Đề Mù Độc Lập (5 phiên AI tách biệt hoàn toàn không nhìn đáp án):**
    - Tách 10 gói đề trắng hoàn toàn sạch đáp án/giải thích (`.tex` + Transcript LC) và giao 5 phiên AI độc lập giải trắng toàn bộ **970 câu văn bản/nghe (Q7–Q200 × 5 bộ đề)**.
    - **Kết quả khớp đáp án gốc:** **970 / 970 câu (100,00%)** — **0 câu lệch đáp án gốc**.
    - Phát hiện và sửa triệt để 6 điểm tinh chỉnh học thuật & định dạng:
      1. **Sửa lỗi ngữ pháp C1 (Cờ Đỏ)** ở `toeic-ai-850-t1-rc.tex` **Câu 125** (sửa phân từ thiếu động từ chia thì thành 2 mệnh đề song song chuẩn xác với liên từ `while`) và đồng bộ lời giải tĩnh [`public/exam-explanations/toeic-ai-850-t1-rc.json`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exam-explanations/toeic-ai-850-t1-rc.json).
      2. **Siết chặt phương án nhiễu (Cờ Vàng)** ở `toeic-ai-750-t1-rc.tex` **Câu 141** (thay nhiễu gần nghĩa `(C) free` thành `(C) hollow` để `(D) clear of housekeeping carts` là đáp án duy nhất tuyệt đối).
      3. **Làm rõ biểu phí hải cảng** ở `toeic-ai-850-t1-rc.tex` **Câu 183 (Document 1)** (`business-day demurrage charges (Monday--Friday)`).
      4. **Chuẩn hóa thoát ký tự LaTeX** ở `toeic-ai-750-t1-lc.tex` Q67 (`\$25`) và `toeic-ai-750-t1-rc.tex` Q157 (`\$750`), Q181–Q183 (`Oak \& Loom`).
      5. **Chuẩn hóa gạch nối** `in \blank[146]-September` ở `toeic-ai-600-t1-rc.tex` Q146.
      6. **Chuẩn hóa nhãn 2 người nói** `[speaker1]` / `[speaker2]` trên 11 đoạn hội thoại Part 3 trong [`public/exams-transcripts/toeic-ai-450-t1-lc.json`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exams-transcripts/toeic-ai-450-t1-lc.json).
  - [x] **Lớp 1B — Soi Mắt Trực Tiếp Toàn Bộ 30 Ảnh Part 1:**
    - Soi chi tiết toàn bộ 30 ảnh thật đối chiếu với 4 câu thoại `(A)–(D)`: 29/30 khớp 100%, phát hiện **1 Cờ Đỏ** ở [`public/exam-images/toeic-ai-600-t2-lc-q6.jpg`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exam-images/toeic-ai-600-t2-lc-q6.jpg) (đầu bếp trên ảnh gốc không đeo tạp dề dù đáp án `(D)` nói *"wearing an apron while cooking at a griddle"*).
    - **Đã tạo mới & thay thế ảnh Q6 sắc nét (`960×540`)** đúng 1 đầu bếp nam đeo tạp dề tối màu nấu trên chảo phẳng, không dính chi tiết nhiễu — **30/30 ảnh Part 1 nay khớp 100%**.
  - [x] **Lớp 1C — Kiểm Tra Tự Động Toàn Kho & Khóa Chặt CI:**
    - Lập báo cáo kiểm định chính thức [`docs/launch-playbook/PHASE27_BLIND_QA_REPORT.md`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/docs/launch-playbook/PHASE27_BLIND_QA_REPORT.md) và khóa vĩnh viễn vào bộ test tự động [`tests/phase27-exam-qa-1000.test.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/tests/phase27-exam-qa-1000.test.ts) (kiểm tra 1.000 câu đề full, 1.000 lời giải tĩnh, 30 ảnh Part 1, 5 MP3, 295 đoạn Transcript, 300 câu Đi chợ, 0 markdown thô, 0 gắn chữ AI lên tên đề).
- **Kết quả tự kiểm chứng:**
  - `npx tsc --noEmit`: **0 lỗi**.
  - `npm run lint`: **0 lỗi, 0 cảnh báo**.
  - `npm test`: **250 / 250 PASS**.
  - **Test Live Playwright:** Toàn bộ asset cập nhật trả HTTP `200`, mở live `WordNest TOEIC 600–700 · Bộ 2 (LC)` thấy ảnh Q6 mới hiển thị rõ nét (`960×540`), Desktop `1440×900` & Mobile `390×844` **0px tràn ngang**, **0 lỗi console / page error**.
- **Bước kế tiếp (Đợt 28 / 30):** Hoàn thiện bộ trang bán hàng chuẩn chuyển đổi TOEIC-First (`/gioi-thieu`, `/bang-gia`, `/huong-dan`) gắn Form Waitlist thật & nút mua PayOS + xây đủ 3 trang pháp lý (`/chinh-sach-bao-mat`, `/dieu-khoan`, `/chinh-sach-hoan-tien`) + SEO (`sitemap.xml`, `robots.txt`, ảnh xem trước OpenGraph động).

---

## Đợt 26 / 30 (Chương 5 — Hoàn tất Chương 5 Thương Mại Hóa — WordNest v3.0) — 26/12/2026 — Cổng Quản Trị Doanh Thu Toàn Diện (Admin Commercial Cockpit)
- **Nhiệm vụ đã hoàn thành:**
  - [x] **Bộ động cơ thống kê doanh thu & quản trị bán hàng ([`src/lib/admin-commercial.server.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/admin-commercial.server.ts)):**
    - Tính trực tiếp doanh thu theo múi giờ Việt Nam (hôm nay / 7 ngày / 30 ngày / toàn thời gian), đếm đơn đã thanh toán & đơn chờ, phân bổ học viên theo 4 hạng gói (`Miễn phí` / `Tự Học` / `Gia Sư Pro` / `CLB`), ước tính chi phí AI hằng tháng và **biên lãi ròng 30 ngày**.
    - Hỗ trợ **Bật / Gia hạn gói tay 1 chạm** (`adminManualGrantPlan`), **Xuất lô 1–100 mã kích hoạt Lớp Học / CLB dùng 1 lần** (`adminGenerateClubCodeBatch`), tổng hợp điểm nóng **Báo lỗi câu hỏi** xếp theo số lượt báo chưa xử lý (`feedbackHotspots`), đổi trạng thái xử lý báo lỗi (`adminResolveQuestionFeedback`), và xuất **CSV chuẩn UTF-8 BOM mở thẳng Excel không lỗi tiếng Việt** cho danh sách Waitlist (`buildWaitlistCsv`).
  - [x] **Hoàn thiện 5 cổng API quản trị & đăng ký chờ:**
    - [`GET /api/admin/commercial/dashboard`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/admin/commercial/dashboard/route.ts) (khóa chặt chỉ Admin)
    - [`POST /api/admin/commercial/orders/manual-activate`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/admin/commercial/orders/manual-activate/route.ts) (duyệt tay đơn PayOS treo hoặc bật/gia hạn gói tay 1 chạm cho học viên)
    - [`POST /api/admin/commercial/coupons`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/admin/commercial/coupons/route.ts) (tạo mã giảm giá `%`/`VNĐ` hoặc xuất lô hàng loạt mã CLB)
    - [`PATCH /api/admin/commercial/feedback`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/admin/commercial/feedback/route.ts) (đánh dấu `Đã sửa` / `Bỏ qua` báo lỗi câu hỏi từ học viên)
    - [`POST /api/waitlist`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/waitlist/route.ts) (cổng công khai chống spam theo IP cho học viên để lại email nhận ưu đãi Early-Bird).
  - [x] **Giao diện Bảng Điều Khiển Doanh Thu & Bán Hàng 4 Tab tiếng Việt đời thường ([`src/components/admin/AdminCommercialCockpit.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/admin/AdminCommercialCockpit.tsx)):**
    - Gắn trực tiếp vào thanh điều hướng [`AdminPortalShell.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/AdminPortalShell.tsx) dưới mục **`Doanh thu & Bán hàng`** ngay sau `Tổng quan`.
    - Gồm 4 thẻ KPI trên cùng và 4 tab gọn gàng: **`Đơn hàng & Bật gói tay`** (lọc đơn + nút Đối soát đơn treo + duyệt tay + form cấp gói 1 chạm), **`Mã giảm giá & CLB`** (tạo mã khuyến mãi + xuất lô mã CLB + nút Sao chép danh sách & Tải CSV), **`Báo lỗi câu hỏi`** (xếp hạng câu bị báo nhiều nhất + nút Đã sửa / Bỏ qua), **`Danh sách chờ (Waitlist)`** (xem khách tiềm năng + tải CSV 1 chạm).
- **Kết quả tự kiểm chứng:**
  - `npx tsc --noEmit`: **0 lỗi**.
  - `npm run lint`: **0 lỗi, 0 cảnh báo**.
  - `npm test`: **248 / 248 PASS** (đã thêm [`tests/phase26-admin-commercial-cockpit.test.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/tests/phase26-admin-commercial-cockpit.test.ts) kiểm tra KPI doanh thu/lãi ròng, điểm nóng báo lỗi, cấp/hạ gói tay và xuất 10 mã CLB rồi học viên nhập kích hoạt dùng 1 lần thành công).
  - **Test Live API & Trình duyệt thật Playwright:** `POST /api/waitlist` trả `201/200`; `GET /api/admin/commercial/dashboard` không đăng nhập chặn `403`; đăng nhập `admin` mở `Doanh thu & Bán hàng` hiển thị đủ doanh thu `298.000đ` & lãi ròng `289.500đ`, xuất live 10 mã CLB, thấy email Waitlist mới, Desktop `1440×900` & Mobile `390×844` đều **0px tràn ngang**, **0 lỗi console / page error**.
- **Bước kế tiếp (Đợt 27 / 30 — Mở đầu Chương 6):** Kiểm định mù 3 lớp (3-Layer Blind Verification) toàn bộ **1.000 câu hỏi của 5 Bộ Đề Thực Chiến TOEIC** (tự động + rà soát độc lập đáp án, giải thích tĩnh, transcript, 30 ảnh Part 1 và 5 file MP3 4 giọng).

---

## Đợt 25 / 30 (Chương 5 — Lộ Trình WordNest v3.0) — 26/12/2026 — Cổng Thanh Toán VietQR Tự Động PayOS · Mã Giảm Giá · Mã Kích Hoạt CLB · Biên Lai Email
- **Nhiệm vụ đã hoàn thành:**
  - [x] **Tích hợp trọn bộ Động cơ PayOS v2 VietQR, chống giả mạo & chống cộng dồn trùng đơn ([`src/lib/payos.server.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/payos.server.ts)):**
    - Chữ ký yêu cầu & xác thực Webhook chuẩn **HMAC-SHA256** (`signPayosPaymentRequest`, `verifyPayosWebhookSignature` so sánh hằng thời gian chống sửa số tiền hay chữ ký giả).
    - Cơ chế kích hoạt **đồng nhất 1 lần (`fulfillPaidOrderOnce`)**: nếu PayOS bắn trùng tín hiệu webhook hoặc cron đối soát chạy cùng lúc, tuyệt đối không cộng dồn 2 lần ngày dùng hay gửi 2 biên lai; tự động nối dài hạn dùng nếu học viên gia hạn cùng gói.
    - Hỗ trợ đầy đủ **Mã giảm giá** (`%` / `VNĐ`, tự động mở khóa tức thì nếu giảm 100%), **Mã kích hoạt Lớp Học / CLB** (`redeemClubActivationCode` gắn tên CLB), **tác vụ đối soát đơn treo mỗi 5 phút** (`reconcilePendingPayosOrders`) và chế độ **Sandbox VietQR nội bộ** để test trọn luồng trước khi dán khóa PayOS thật.
    - Gửi **Email biên lai thanh toán tiếng Việt** mang thương hiệu WordNest qua Resend ([`sendWordNestReceiptEmail`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/email-resend.server.ts)).
  - [x] **Hoàn thiện 6 cổng API thanh toán thương mại:**
    - [`POST /api/billing/checkout`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/billing/checkout/route.ts) (tạo đơn & sinh ảnh PNG VietQR sắc nét)
    - [`GET /api/billing/orders/[orderCode]`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/billing/orders/%5BorderCode%5D/route.ts) (kiểm tra tự động mỗi 3 giây + tự đối soát trực tiếp PayOS)
    - [`POST /api/billing/payos/webhook`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/billing/payos/webhook/route.ts) (nhận tín hiệu PayOS tự động mở gói sau ~5 giây)
    - [`POST /api/billing/redeem`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/billing/redeem/route.ts) (kích hoạt mã Lớp Học / CLB)
    - [`POST /api/billing/reconcile`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/billing/reconcile/route.ts) (đối soát đơn treo định kỳ 5 phút bằng `X-WordNest-Cron-Secret` hoặc Admin)
    - [`POST /api/billing/sandbox-confirm`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/billing/sandbox-confirm/route.ts) (chỉ chạy ở môi trường dev cục bộ khi chưa gắn khóa PayOS, bị khóa `403` hoàn toàn ở bản Production).
  - [x] **Giao diện Nâng cấp VietQR & Nhập mã CLB ([`src/components/BillingCheckoutModal.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/BillingCheckoutModal.tsx)):**
    - Nối thẳng từ cả trang công khai [`/bang-gia`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/marketing/PricingInteractive.tsx) (cập nhật chuẩn giá `149.000đ/năm` gói Tự Học & mô tả TOEIC-First) lẫn nút **`Nâng cấp / Mã CLB`** trong [`AccountProfileModal.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/AccountProfileModal.tsx).
    - Hiển thị mã QR động, số tiền, nội dung chuyển khoản kèm nút sao chép 1 chạm, tự động dò trạng thái mỗi 3 giây và chuyển màn hình chúc mừng ngay khi tiền về.
- **Các file chính đã tạo / chỉnh sửa:**
  - `src/lib/payos.server.ts`, `src/lib/commercial-db.server.ts`, `src/lib/email-resend.server.ts`, `src/app/api/billing/checkout/route.ts`, `src/app/api/billing/orders/[orderCode]/route.ts`, `src/app/api/billing/payos/webhook/route.ts`, `src/app/api/billing/sandbox-confirm/route.ts`, `src/app/api/billing/redeem/route.ts`, `src/app/api/billing/reconcile/route.ts`, `src/components/BillingCheckoutModal.tsx`, `src/components/marketing/PricingInteractive.tsx`, `src/components/AccountProfileModal.tsx`, `tests/phase25-payos-vietqr-coupons-club.test.ts`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `npx tsc --noEmit`: 0 lỗi · `npm run lint`: 0 lỗi, 0 cảnh báo · `npm test`: **245/245 PASS** (kiểm chứng chữ ký HMAC-SHA256 PayOS chống giả mạo, tính giảm giá coupon, chống cộng dồn khi webhook trùng lặp, kích hoạt mã CLB & chặn hết lượt, và mẫu email biên lai tiếng Việt).
  - **Test Live Playwright Desktop (`1440×900`) & Mobile (`390×844`):** Mở `/bang-gia` → bấm *Mua Gia Sư Pro (VietQR)* → tạo mã QR sắc nét (`260×260px`) → giả lập ngân hàng báo thành công → thấy màn hình chúc mừng kích hoạt gói ngay lập tức; mở tab *Mã kích hoạt CLB* trên điện thoại `390px` gọn đẹp → **0 tràn ngang, 0 lỗi console, 0 lỗi trang**.
- **Ghi chú bàn giao cho Đợt 26 / 30 (Khép Lại Chương 5):**
  - Đợi Chủ dự án duyệt ĐẠT Đợt 25 rồi chuyển sang **Đợt 26**: Nâng cấp **Cổng Quản Trị Doanh Thu Toàn Diện (`AdminPortalShell.tsx`)** với 4 công cụ tiếng Việt đời thường: (1) Bảng Doanh thu & Đơn hàng PayOS + nút **Bật/Gia hạn gói tay 1 chạm**, (2) Tạo mã giảm giá & xuất nhanh 10–100 mã kích hoạt CLB, (3) Giám sát quỹ AI & ước tính chi phí/lãi ròng, (4) Hòm thư Báo lỗi câu hỏi & Danh sách chờ Waitlist (xuất CSV)!

---

## Đợt 24 / 30 (Chương 5 — Lộ Trình WordNest v3.0) — 26/12/2026 — Bộ Bảo Vệ Quỹ API AI (200 Aoede → 400 Hoài My 0đ) & Hướng Dẫn Gắn Khóa Gemini Cá Nhân 60 Giây
- **Nhiệm vụ đã hoàn thành:**
  - [x] **Bộ bảo vệ quỹ AI & tự động xoay chuyển giọng nói theo chu kỳ ngày/tháng ([`src/lib/ai-quota-guard.server.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/ai-quota-guard.server.ts)):**
    - Đếm thật trực tiếp trên bảng `quota_counters` (theo múi giờ Việt Nam UTC+7): gói `Trải Nghiệm`/`Tự Học` giới hạn **3 lượt Cô My/ngày**, gói `Gia Sư Pro`/`CLB` giới hạn **600 lượt Cô My/tháng**.
    - **Xoay chuyển giọng tự động trên [`/api/tutor-tts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/tutor-tts/route.ts):** Lượt **1 → 200** dùng giọng **Aoede** siêu tự nhiên; lượt **201 → 600** tự chuyển mượt sang giọng **Hoài My + Ava 0đ** (`X-WordNest-Voice-Policy: pro_hoaimy_eco`, 0 lỗi đỏ) giúp biên lợi nhuận luôn dương.
    - Khi hết lượt hệ thống trên [`/api/exam-tutor`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/exam-tutor/route.ts), gợi ý lịch sự học viên gắn khóa Gemini cá nhân hoặc nâng cấp — khi gắn khóa cá nhân (`x-gemini-key`), **không trừ quỹ hệ thống**.
    - Nối số liệu thực tế từ `quota_counters` vào [`/api/auth/profile`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/auth/profile/route.ts) để hiển thị chính xác lượt Cô My & lượt giọng Aoede còn lại trong Hồ sơ cá nhân.
  - [x] **Hướng dẫn gắn khóa Gemini cá nhân 60 giây + Nút kiểm tra đèn Xanh/Đỏ thật ([`src/components/PersonalGeminiKeyWizard.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/PersonalGeminiKeyWizard.tsx) & [`src/app/api/ai/verify-key/route.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/ai/verify-key/route.ts)):**
    - Hỗ trợ cả 2 chuẩn khóa thật của Google (`AIza...` và `AQ....`), gọi thử trực tiếp tới `gemini-3.5-flash-lite` để trả phản hồi **Đèn Xanh** (kèm tốc độ `ms` & tự lưu an toàn trên máy) hoặc **Đèn Đỏ** giải thích rõ lý do bằng tiếng Việt.
    - Tích hợp gọn gàng 3 bước trực quan ngay trong [`AccountProfileModal.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/AccountProfileModal.tsx) kèm nút mở thẳng Google AI Studio và nút gỡ khóa 1 chạm.
- **Các file chính đã tạo / chỉnh sửa:**
  - `src/lib/ai-quota-guard.server.ts`, `src/app/api/ai/verify-key/route.ts`, `src/app/api/exam-tutor/route.ts`, `src/app/api/tutor-tts/route.ts`, `src/app/api/auth/profile/route.ts`, `src/components/PersonalGeminiKeyWizard.tsx`, `src/components/AccountProfileModal.tsx`, `tests/phase24-ai-quota-voice-and-key-wizard.test.ts`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `npx tsc --noEmit`: 0 lỗi · `npm run lint`: 0 lỗi, 0 cảnh báo · `npm test`: **243/243 PASS** (kiểm chứng mốc 3 lượt Free/ngày, mốc 200→201 Pro tự chuyển giọng Aoede→Hoài My 0đ, mốc 600→601 Pro mời gắn khóa cá nhân, và cơ chế bỏ qua giới hạn khi dùng khóa cá nhân).
  - **Test Live API & Playwright Desktop (`1440×900`) & Mobile (`390×844`):**
    - Phát hiện và sửa ngay trong test live định dạng khóa Google mới `AQ....` (53 ký tự) bên cạnh `AIza...`.
    - Kiểm chứng thực tế nút **Kiểm tra khóa ngay**: dán khóa giả báo **Đèn Đỏ** (`200ms`), dán khóa thật báo **Đèn Xanh** (`gemini-3.5-flash-lite`), soi trực tiếp 3 ảnh chụp màn hình Desktop (Đỏ + Xanh) & Mobile → **0 tràn ngang, 0 lỗi console, 0 lỗi trang**.
- **Ghi chú bàn giao cho Đợt 25 / 30:**
  - Đợi Chủ dự án duyệt ĐẠT Đợt 24 rồi chuyển sang **Đợt 25**: Cổng thanh toán **VietQR tự động PayOS** (chữ ký HMAC-SHA256 chống giả mạo, tự mở gói sau 5 giây, chống cộng dồn trùng đơn, đối soát đơn treo), **Mã giảm giá** (`%` / tiền mặt), **Mã kích hoạt CLB** và gửi **Email biên lai tiếng Việt qua Resend**!

---

## Đợt 23 / 30 (Chương 5 — Lộ Trình WordNest v3.0) — 26/12/2026 — Động Cơ Phân Quyền 4 Gói · Chống Share 2 Thiết Bị · Chống Spam API
- **Nhiệm vụ đã hoàn thành:**
  - [x] **Động cơ phân quyền 4 gói thương mại đồng bộ cả Máy chủ lẫn Giao diện ([`src/lib/plan-entitlements.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/plan-entitlements.ts)):**
    - **`Trải Nghiệm` (`free` · 0đ):** Mở miễn phí trọn bộ mẫu `WordNest TOEIC 450–550 · Bộ 1` (LC & RC), xem lời giải tĩnh **15 câu đầu** (từ câu 16 làm mờ tinh tế + thẻ mời nâng cấp), **3 lượt Cô My/ngày**, tối đa **100 từ FSRS** & **5 bài Nghe video**.
    - **`Tự Học` (`self_study` · 149k/năm):** Mở **100% 5 Bộ Đề Thực Chiến** + **200/200 lời giải chi tiết** + không giới hạn FSRS/YouTube + hỗ trợ gắn khóa Gemini cá nhân.
    - **`Gia Sư Pro` (`pro` · 59k/tháng) & `Lớp Học / CLB` (`club` · 39k/HV/tháng):** Toàn bộ quyền lợi Tự Học + **600 lượt Cô My/tháng** (200 Aoede + 400 Hoài My) + **15 lượt chấm Speaking/Writing/tháng** + chứng nhận gắn tên CLB.
    - Tự động hạ về `Trải Nghiệm` nếu `planExpiresAt` đã hết hạn (`resolveEffectivePlanTier`), đồng bộ tự động từ `/api/auth/me` vào `activePlanTier` của [`useWordNestStore.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/store/useWordNestStore.ts).
    - Nối giao diện mượt mà trên [`ExamView.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/ExamView.tsx) (nút `Mở khóa từ gói Tự Học` cho 4 bộ đề trả phí khi dùng gói Miễn phí) và [`ExamStudio.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/exam/ExamStudio.tsx) (khung làm mờ lịch sự từ câu 16+).
  - [x] **Cưỡng chế giới hạn tối đa 2 thiết bị đăng nhập đồng thời ([`src/lib/auth-db.server.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/auth-db.server.ts), [`src/lib/auth-session.server.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/auth-session.server.ts) & [`src/app/api/auth/me/route.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/auth/me/route.ts)):**
    - Gắn mã thiết bị (`did`) trực tiếp vào token phiên HMAC trên cả Đăng nhập, Đăng ký OTP và Google OAuth. Khi máy thứ 3 đăng nhập, máy thứ 1 tự động bị thu hồi phiên (`deviceEvicted: true`) và hiện thông báo tiếng Việt rõ ràng trên [`LoginGate.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/LoginGate.tsx).
    - Cấu hình sẵn 3 tài khoản mẫu cục bộ đại diện đủ 3 gói (`hocvien1`: Pro, `hocvien2`: Tự Học, `hocvien3`: Trải Nghiệm) để Chủ dự án đối chiếu nhanh.
  - [x] **Lớp chống spam API cửa sổ trượt ([`src/lib/api-rate-limit.server.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/api-rate-limit.server.ts)):**
    - Gắn giới hạn tốc độ theo từng tài khoản (`userId`) song song với IP lên [`/api/exam-tutor`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/exam-tutor/route.ts) và [`/api/tutor-tts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/tutor-tts/route.ts), bảo vệ quỹ AI trước các đợt bấm liên tục hay đổi IP.
- **Các file chính đã tạo / chỉnh sửa:**
  - `src/lib/plan-entitlements.ts`, `src/lib/api-rate-limit.server.ts`, `src/lib/auth-db.server.ts`, `src/lib/auth-session.server.ts`, `src/app/api/auth/me/route.ts`, `src/app/api/auth/login/route.ts`, `src/app/api/auth/register/verify/route.ts`, `src/app/api/auth/google/callback/route.ts`, `src/app/api/exam-tutor/route.ts`, `src/app/api/tutor-tts/route.ts`, `src/store/useWordNestStore.ts`, `src/components/AppShell.tsx`, `src/components/LoginGate.tsx`, `src/components/ExamView.tsx`, `src/components/exam/ExamStudio.tsx`, `tests/phase23-entitlements-devices-ratelimit.test.ts`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `npx tsc --noEmit`: 0 lỗi · `npm run lint`: 0 lỗi, 0 cảnh báo · `npm test`: **242/242 PASS** (3 test mới kiểm chứng đủ 4 gói + tự hạ khi hết hạn, cưỡng chế 2 thiết bị và bộ chống spam API).
  - **Test Live API & Playwright Desktop (`1440×900`) & Mobile (`390×844`):**
    - Đăng nhập thử 3 thiết bị thật vào `hocvien2` → kiểm chứng trực tiếp máy thứ 1 nhận `authenticated: false, deviceEvicted: true` ngay lập tức, máy 2 & 3 giữ phiên bình thường.
    - Đăng nhập `hocvien3` (`Trải Nghiệm`): thấy đúng 1 bộ đề mẫu mở + 4 bộ khóa tinh tế; vào đề mẫu thấy Câu 1–15 hiện rõ lời giải, nhảy sang Câu 16 hiện khung làm mờ & nút xem gói nâng cấp. Đăng nhập `hocvien1` (`Gia Sư Pro`): mở đủ 5/5 bộ đề (**0 lỗi console, 0 lỗi trang, 0 tràn ngang**).
- **Ghi chú bàn giao cho Đợt 24 / 30:**
  - Đợi Chủ dự án duyệt ĐẠT Đợt 23 rồi chuyển sang **Đợt 24**: Bộ bảo vệ quỹ API AI theo ngày/tháng trên `quota_counters` (lượt 1–200 Pro dùng giọng **Aoede**, lượt 201–600 Pro tự chuyển mượt giọng **Hoài My 0đ**, hết 600 lượt gợi ý cắm khóa Gemini cá nhân) + **Hướng dẫn gắn khóa Gemini cá nhân trong 60 giây** kèm nút **"Kiểm tra khóa ngay"** báo đèn xanh/đỏ trực quan!

---

## Đợt 22 / 30 (Chương 5 — Lộ Trình WordNest v3.0) — 26/12/2026 — Tự Đăng Ký Email OTP 6 Số (Resend) · Đăng Nhập Google 1 Chạm · Quên Mật Khẩu
- **Nhiệm vụ đã hoàn thành:**
  - [x] **Mở khóa màn hình đăng nhập 3 tab gọn đẹp ([`src/components/LoginGate.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/LoginGate.tsx)):**
    - Gỡ khóa *Invite-only*, mở đầy đủ 3 tab: **Đăng nhập** (hỗ trợ cả Email lẫn Tên đăng nhập) · **Tạo tài khoản miễn phí** · **Quên mật khẩu** (vẫn giữ nguyên trọn vẹn xác thực 2FA cho tài khoản Admin).
    - Gắn nút **Tiếp tục / Đăng ký nhanh bằng Google (1 chạm)** trên cả tab Đăng nhập & Tạo tài khoản.
  - [x] **Tích hợp gửi Email OTP 6 số mang thương hiệu WordNest qua Resend ([`src/lib/email-resend.server.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/email-resend.server.ts)):**
    - Thiết kế mẫu email HTML tiếng Việt tông giấy kem–gỗ ấm chuẩn WordNest (hiệu lực 10 phút, chống lộ mã), giới hạn chống spam tối đa 5 lượt gửi/10 phút theo IP & Email.
    - Hỗ trợ chế độ xem mã OTP trực tiếp trên màn hình khi chạy local chưa gắn khóa `RESEND_API_KEY` để Chủ dự án test trọn quy trình ngay tại máy tính.
  - [x] **Hoàn thiện 7 cổng API xác thực thương mại ([`src/lib/auth-self-signup.server.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/auth-self-signup.server.ts)):**
    - Tự đăng ký: [`/api/auth/register/request-otp`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/auth/register/request-otp/route.ts) & [`/api/auth/register/verify`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/auth/register/verify/route.ts) (tự tạo `username` duy nhất, xác minh email, tặng gói `Trải Nghiệm`, đăng nhập thẳng vào bàn học).
    - Quên mật khẩu: [`/api/auth/forgot-password/request-otp`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/auth/forgot-password/request-otp/route.ts) & [`/api/auth/forgot-password/reset`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/auth/forgot-password/reset/route.ts) (tự đổi `passwordVersion` khiến mọi phiên trên thiết bị cũ lập tức đăng xuất).
    - Google OAuth 2.0 1 chạm: [`/api/auth/google/start`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/auth/google/start/route.ts), [`/api/auth/google/callback`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/auth/google/callback/route.ts) (chống CSRF bằng `state` cookie, tự nối tài khoản trùng email hoặc tạo học viên mới) và [`/api/auth/providers`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/auth/providers/route.ts).
    - Nâng cấp [`/api/auth/login`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/auth/login/route.ts) cho phép đăng nhập bằng cả Email lẫn tên đăng nhập.
- **Các file chính đã tạo / chỉnh sửa:**
  - `src/lib/email-resend.server.ts`, `src/lib/auth-self-signup.server.ts`, `src/app/api/auth/providers/route.ts`, `src/app/api/auth/register/request-otp/route.ts`, `src/app/api/auth/register/verify/route.ts`, `src/app/api/auth/forgot-password/request-otp/route.ts`, `src/app/api/auth/forgot-password/reset/route.ts`, `src/app/api/auth/google/start/route.ts`, `src/app/api/auth/google/callback/route.ts`, `src/app/api/auth/login/route.ts`, `src/components/LoginGate.tsx`, `tests/phase22-self-signup-otp-google-reset.test.ts`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `npx tsc --noEmit`: 0 lỗi · `npm run lint`: 0 lỗi, 0 cảnh báo · `npm test`: **239/239 PASS** (kiểm chứng mẫu email Resend, chống spam OTP, tự đăng ký chống trùng email, Quên mật khẩu hủy phiên cũ tức thì, và Google OAuth liên kết/tạo mới).
  - **Test Live E2E trên trình duyệt thật (Playwright Desktop `1440×900` & Mobile `390×844`):** Chạy trọn luồng đăng xuất → tab Tạo tài khoản gửi mã OTP → nhập tên & mật khẩu đăng nhập thẳng vào bàn học → đăng xuất → tab Quên mật khẩu đặt lại mật khẩu mới → đăng nhập lại bằng Email + mật khẩu mới thành công 100%, soi 3 ảnh chụp màn hình và tối ưu gọn chữ tab trên màn hình 390px → **0 tràn ngang, 0 lỗi console, 0 lỗi trang**.
- **Ghi chú bàn giao cho Đợt 23 / 30:**
  - Đợi Chủ dự án duyệt ĐẠT Đợt 22 rồi chuyển sang **Đợt 23**: Động cơ phân quyền 4 gói (`Trải Nghiệm`, `Tự Học`, `Gia Sư Pro`, `Lớp Học / CLB`) đồng bộ cả Máy chủ lẫn Giao diện (khóa tinh tế từ câu 16 trên lời giải mẫu cho gói Trải Nghiệm, giới hạn 100 từ / 5 bài nghe), bật cưỡng chế **giới hạn tối đa 2 thiết bị đăng nhập đồng thời** (máy thứ 3 tự thoát máy thứ 1), và lớp chống spam API!

---

## Đợt 21 / 30 (Mở Màn Chương 5 — Lộ Trình WordNest v3.0) — 26/12/2026 — Nâng Cấp Cơ Sở Dữ Liệu Cloudflare D1 (8 Bảng Thương Mại) & Cách Ly Đa Tài Khoản
- **Nhiệm vụ đã hoàn thành:**
  - [x] **Mở rộng lược đồ Cloudflare D1 đủ 8 bảng thương mại + nâng cấp bảng `users` không mất dữ liệu cũ ([`cloudflare/d1-worker/schema.sql`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/cloudflare/d1-worker/schema.sql) & [`cloudflare/d1-worker/migrations/0002_commercial_v3.sql`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/cloudflare/d1-worker/migrations/0002_commercial_v3.sql)):**
    - Bổ sung 6 cột thương mại an toàn cho bảng `users`: `email` (chỉ mục duy nhất), `email_verified`, `google_sub` (chỉ mục duy nhất), `plan_tier` (`free | self_study | pro | club`), `plan_expires_at`, `club_name`.
    - Tạo đủ 8 bảng thương mại có khóa ngoại & chỉ mục đầy đủ: **`email_otps`**, **`user_devices`**, **`subscriptions`**, **`orders`**, **`coupons`**, **`quota_counters`**, **`question_feedback`**, **`waitlist`**.
  - [x] **Nâng cấp Cloudflare Worker API ([`cloudflare/d1-worker/src/index.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/cloudflare/d1-worker/src/index.ts) & [`wrangler.toml`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/cloudflare/d1-worker/wrangler.toml)):**
    - Tự động kiểm tra và bổ sung cột mới + 8 bảng thương mại qua `ensureCommercialTables(db)` mà không làm mất dữ liệu tài khoản cũ.
    - Mở đầy đủ nhóm cổng bảo mật `/api/commercial/*` (chỉ gọi từ máy chủ/Admin): quản lý mã OTP, giới hạn tối đa 2 thiết bị, gói cước, đơn hàng PayOS, mã giảm giá/CLB, bộ đếm hạn mức AI, báo lỗi câu hỏi, danh sách chờ và kiểm tra sức khỏe 8 bảng (`/api/commercial/health`).
  - [x] **Xây dựng tầng dữ liệu thương mại chạy song song 2 chế độ Cloudflare D1 & Local File ([`src/lib/commercial-db.server.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/commercial-db.server.ts) & [`src/lib/auth-db.server.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/auth-db.server.ts)):**
    - Thêm tra cứu nhanh theo email (`dbFindUserByEmail`) và tài khoản Google (`dbFindUserByGoogleSub`), đồng bộ danh sách thiết bị 2 chiều lên D1.
    - Nối thẳng nút báo lỗi câu hỏi [`src/app/api/question-reports/route.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/question-reports/route.ts) lưu trực tiếp vào bảng `question_feedback`, và tạo cổng kiểm tra tình trạng DB thương mại dành riêng cho Admin [`src/app/api/admin/commercial-health/route.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/admin/commercial-health/route.ts).
- **Các file chính đã tạo / chỉnh sửa:**
  - `cloudflare/d1-worker/schema.sql`, `cloudflare/d1-worker/migrations/0002_commercial_v3.sql`, `cloudflare/d1-worker/wrangler.toml`, `cloudflare/d1-worker/src/index.ts`, `src/lib/auth-db.server.ts`, `src/lib/commercial-db.server.ts`, `src/app/api/question-reports/route.ts`, `src/app/api/admin/commercial-health/route.ts`, `tests/phase21-commercial-d1-schema.test.ts`, `tests/cloud-gateway.test.ts`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `npx tsc --noEmit`: 0 lỗi (kiểm tra sạch cả Next.js lẫn Cloudflare D1 Worker) · `npm run lint`: 0 lỗi, 0 cảnh báo · `npm test`: **237/237 PASS** (3 test mới chạy trực tiếp `schema.sql` & `0002_commercial_v3.sql` trên động cơ SQLite thật, kiểm chứng nâng cấp v2→v3 không mất dữ liệu và kiểm chứng cách ly tuyệt đối 5 tài khoản độc lập ghi đồng thời trên đủ 8 bảng).
  - **Test Live API & Trình duyệt thật:** `/api/auth/me` trả đủ trường thương mại (`planTier`, `email`, `emailVerified`); `/api/admin/commercial-health` chặn chuẩn `403` với tài khoản học viên; `/api/question-reports` lưu thẳng vào bảng `question_feedback` (`qfb_...`); Playwright Desktop & Mobile **0 lỗi console, 0 lỗi trang, 0 tràn ngang**.
- **Ghi chú bàn giao cho Đợt 22 / 30:**
  - Đợi Chủ dự án duyệt ĐẠT Đợt 21 rồi chuyển sang **Đợt 22**: Mở khóa tự đăng ký cho mọi học viên trên [`LoginGate.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/LoginGate.tsx) (3 tab **Đăng nhập · Tạo tài khoản miễn phí · Quên mật khẩu**), tích hợp gửi **Email mã OTP 6 số qua Resend** (có chế độ hiển thị mã test khi chạy local chưa gắn khóa), và tích hợp nút **Đăng nhập nhanh bằng Google 1 chạm**!

---

## Đợt 20 / 30 (Hoàn Tất Chương 4 — Lộ Trình WordNest v3.0) — 26/12/2026 — Chế Độ Học Ngoại Tuyến Không Mất Dữ Liệu (Offline-First Resilience) & Màn Hình Hồ Sơ Cá Nhân Học Viên
- **Nhiệm vụ đã hoàn thành:**
  - [x] **Xây dựng bộ đệm chống mất dữ liệu & đồng bộ gộp không ghi đè khi rớt mạng ([`src/lib/offline-sync-queue.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/offline-sync-queue.ts) & [`src/components/OfflineStatusBanner.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/OfflineStatusBanner.tsx)):**
    - Lắng nghe trực tiếp trạng thái mạng (`online`/`offline`) ngay trong [`AppShell.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/AppShell.tsx). Khi mất Wi-Fi/4G, hiện dải thông báo kem-vàng dịu mắt báo đang học ngoại tuyến, đếm rõ số thay đổi đã lưu an toàn trên máy để học viên vẫn ôn thẻ FSRS & làm tiếp đề đang mở bình thường.
    - Ngay khi có mạng lại, chạy `syncAuthProgressConflictFree()` **tải bản trên máy chủ về trước → gộp an toàn hai chiều qua `mergeWordNestBackups()` → mới đẩy bản gộp lên `/api/auth/progress`**, bảo đảm 100% không bao giờ ghi đè mất tiến độ đã học lúc mất mạng, kèm dải xác nhận xanh lá `"Đã kết nối lại & đồng bộ tiến độ thành công"`.
  - [x] **Xây dựng API & Màn hình Hồ sơ & Cài đặt Tài khoản Học viên ([`src/app/api/auth/profile/route.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/auth/profile/route.ts), [`src/app/api/auth/devices/route.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/auth/devices/route.ts), [`src/components/AccountProfileModal.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/AccountProfileModal.tsx)):**
    - Mở 1 chạm khi bấm vào tên/ảnh đại diện ở góc thanh điều hướng (cả Desktop lẫn Mobile).
    - **Xem gói đang dùng & lượt Cô My còn lại** kèm thanh tiến độ và lối tắt sang `/bang-gia`.
    - **Tự đổi tên hiển thị** (cập nhật tức thì lên góc thanh bên & Thẻ Chứng Nhận thành tích) và **tự đổi mật khẩu** (kiểm tra mật khẩu hiện tại, tự xoay phiên bảo mật và vô hiệu hóa phiên cũ trên thiết bị khác).
    - **Quản lý tối đa 2 thiết bị đang đăng nhập** (`dbTouchUserDevice`, `dbRevokeUserDevice` tại [`src/lib/auth-db.server.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/auth-db.server.ts) & tự ghi nhận khi đăng nhập tại [`src/app/api/auth/login/route.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/auth/login/route.ts)), gắn nhãn `Thiết bị này` và nút **`Đăng xuất thiết bị kia`** 1 chạm.
    - **Tùy chỉnh mục tiêu ôn thẻ mỗi ngày** (`10 / 15 / 20 / 30 / 50 từ`), **chuyển chế độ Sáng/Tối**, xem giờ đồng bộ gần nhất và nút **`Đồng bộ ngay`**.
- **Các file chính đã tạo / chỉnh sửa:**
  - `src/lib/offline-sync-queue.ts`, `src/components/OfflineStatusBanner.tsx`, `src/components/AccountProfileModal.tsx`, `src/app/api/auth/profile/route.ts`, `src/app/api/auth/devices/route.ts`, `src/lib/auth-db.server.ts`, `src/app/api/auth/login/route.ts`, `src/components/AppShell.tsx`, `tests/phase20-offline-resilience-and-profile.test.ts`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `npx tsc --noEmit`: 0 lỗi · `npm run lint`: 0 lỗi, 0 cảnh báo · `npm test`: **234/234 PASS** (thêm 3 test mới kiểm chứng hàng đợi ngoại tuyến, đồng bộ gộp 2 chiều không ghi đè, giới hạn 2 thiết bị, đăng xuất thiết bị từ xa và đổi tên/đổi mật khẩu tự phục vụ).
  - **Test Live API & Playwright Desktop (`1440×900`) & Mobile (`390×844`):** Ngắt thử mạng trình duyệt → thấy dải báo ngoại tuyến → bật mạng lại thấy tự gộp & báo đồng bộ thành công; mở Hồ sơ cá nhân đổi tên trực tiếp thấy thanh bên cập nhật ngay, đổi mục tiêu ngày, kiểm tra danh sách 2 thiết bị; soi trực tiếp 3 ảnh chụp màn hình và tinh chỉnh gọn hàng hạn mức trên màn hình 390px → **0 tràn ngang, 0 lỗi console, 0 lỗi trang**.
- **Ghi chú bàn giao cho Đợt 21 / 30 (Bắt Đầu Chương 5 — Thương Mại Đa Tài Khoản & PayOS):**
  - Đợi Chủ dự án duyệt ĐẠT Đợt 20 (khép lại trọn vẹn Chương 4!) rồi chuyển sang **Đợt 21**: Nâng cấp cơ sở dữ liệu **Cloudflare D1 (8 bảng thương mại)** (`email_otps`, `user_devices`, `subscriptions`, `orders`, `coupons`, `quota_counters`, `question_feedback`, `waitlist`) + trường thương mại bảng `users` + tương thích đồng bộ cả local fallback.

---

## Đợt 19 / 30 (Chương 4 — Lộ Trình WordNest v3.0) — 26/12/2026 — Gia Sư Cô My Phản Hồi Nhanh (TTFT ~1.1–1.5s), Tự Chuyển Giọng Aoede → Hoài My Không Lỗi Đỏ & Gợi Ý Hỏi Nhanh Chuẩn 7 Part TOEIC
- **Nhiệm vụ đã hoàn thành:**
  - [x] **Tăng tốc độ phản hồi đầu tiên (TTFT) cho Gia sư Cô My ([`src/app/api/exam-tutor/route.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/exam-tutor/route.ts)):**
    - Loại bỏ bước dò cầu nối local (`127.0.0.1:41938`) không cần thiết ở chế độ tự động khi không bật `WORDNEST_BRIDGE_TOKEN` / `WORDNEST_ENABLE_LOCAL_BRIDGE=1`, kèm giới hạn thời gian dò tối đa `2.5s` và cầu dao ngắt tạm `5 phút` nếu cổng cục bộ tắt → giảm trễ khởi động lạnh, đưa TTFT thực tế xuống còn **`~1.1–1.5 giây`** trên bản phát trực tuyến (`NDJSON streaming`).
  - [x] **Cầu dao tự bảo vệ giọng nói Aoede → Hoài My/Ava không bao giờ báo lỗi đỏ ([`src/lib/tutor-voice-resilience.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/tutor-voice-resilience.ts) & [`src/app/api/tutor-tts/route.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/tutor-tts/route.ts)):**
    - Bổ sung cơ chế Circuit Breaker thông minh (nghỉ `90s` khi nghẽn mạng/5xx, `120s` khi chạm giới hạn 429, `300s` khi lỗi khóa 401/403) kết hợp siết timeout Aoede (`4.5s` lượt 1, `3.2s` lượt 2) và tổng hợp song song (`Promise.all`) các đoạn song ngữ Anh–Việt khi dự phòng sang Edge Neural **Hoài My + Ava** để người học vẫn nghe tiếng mượt mà tức thì.
    - Trả thêm header chẩn đoán (`X-WordNest-TTS-Provider`, `X-WordNest-TTS-Fallback`, `X-WordNest-TTS-Latency-Ms`) phục vụ giám sát vận hành.
  - [x] **Gợi ý câu hỏi nhanh 1 chạm đúng ngữ cảnh từng Part TOEIC ([`src/lib/tutor-quick-prompts.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/tutor-quick-prompts.ts) & [`src/components/exam/ExamStudio.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/exam/ExamStudio.tsx)):**
    - Xây dựng `getContextualQuickPrompts()` cung cấp 3 câu hỏi gợi ý tiếng Việt sát thực tế cho **đủ cả 7 Part TOEIC** (Part 1 soi tranh, Part 2 bẫy đồng âm/gián tiếp, Part 3–4 định vị đoạn hội thoại/bài nói, Part 5 nhắc công thức & soi bẫy từ loại, Part 6 mạch liên kết đoạn văn, Part 7 dịch đoạn chứng cứ & đối chiếu đa đoạn).
    - Tự động đổi gợi ý tức thì khi học viên chuyển từ câu Part 1 → Part 7, vẫn ưu tiên hiển thị gợi ý hỏi nối tiếp từ Cô My sau khi đã giải câu đó.
  - [x] **Sửa lỗi gán nhãn Part toàn đề phát hiện trong Test Live ([`src/lib/drive-exam-catalog.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/drive-exam-catalog.ts) & [`src/lib/toeic-analytics.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/toeic-analytics.ts)):**
    - Sửa lỗi gán cứng `toeic_part5` cho toàn bộ câu 101–200 (giờ gán đúng `toeic_part1..7` theo dải câu hỏi chuẩn TOEIC) và nâng ưu tiên `partLabel` trong `resolveToeicPartId()`, giúp cả gợi ý Cô My lẫn bảng phân tích điểm yếu 7 Part đạt độ chính xác 100%.
- **Các file chính đã tạo / chỉnh sửa:**
  - `src/lib/tutor-voice-resilience.ts`, `src/lib/tutor-quick-prompts.ts`, `src/app/api/tutor-tts/route.ts`, `src/app/api/exam-tutor/route.ts`, `src/components/exam/ExamStudio.tsx`, `src/lib/drive-exam-catalog.ts`, `src/lib/toeic-analytics.ts`, `tests/phase19-tutor-ttft-voice-and-quick-prompts.test.ts`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `npx tsc --noEmit`: 0 lỗi · `npm run lint`: 0 lỗi, 0 cảnh báo · `npm test`: **231/231 PASS** (thêm bộ test kiểm chứng Circuit Breaker Aoede→Edge và gợi ý chuẩn 7 Part TOEIC).
  - **Test Live API thật:** `POST /api/tutor-tts` trả giọng thật `gemini-tts` (Aoede, HTTP 200, `201KB`, cache hit `14–29ms`); `POST /api/exam-tutor` Lượt 1 phát trực tuyến đạt **TTFT `1.11s–1.56s`** (`gemini-3.5-flash-lite`), Lượt 2 hỏi nối tiếp trả lời tự nhiên trong `1.86s–2.12s` không lặp bài giải cũ.
  - **Test Live Playwright Desktop (`1440×900`) & Mobile (`390×844`):** Đã soi trực tiếp 3 ảnh chụp màn hình (Part 2 Desktop, Part 7 Desktop, Part 5 Mobile) — nút gợi ý đổi chuẩn theo từng Part, **0 tràn ngang, 0 lỗi console, 0 lỗi trang**.
- **Ghi chú bàn giao cho Đợt 20 / 30:**
  - Đợi Chủ dự án duyệt ĐẠT Đợt 19 rồi chuyển sang **Đợt 20 (Hoàn tất Chương 4)**: Băng rôn **Chế độ Ngoại tuyến thông minh (Offline-First Resilience)** tự lưu tạm khi rớt Wi-Fi & đồng bộ lại khi có mạng mà không ghi đè mất tiến độ, cùng **Hồ sơ & Cài đặt Tài khoản Học viên** (đổi tên hiển thị, đổi mật khẩu, xem & đăng xuất thiết bị đang đăng nhập, mục tiêu hàng ngày, chế độ Sáng/Tối, gói cước & hạn mức Cô My còn lại).

---

## Đợt 18 / 30 (Chương 4 — Lộ Trình WordNest v3.0) — 26/12/2026 — Báo Cáo Điểm Yếu 7 Part TOEIC · Dự Báo Điểm 990 · Thẻ Chứng Nhận Khoe Kết Quả (Vuông 1:1 & Story 9:16)
- **Nhiệm vụ đã hoàn thành:**
  - [x] **Xây dựng bộ máy phân tích TOEIC 7 Part & Dự báo điểm 990 ([`src/lib/toeic-analytics.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/toeic-analytics.ts)):**
    - Nâng cấp [`gradeExamAttempt()`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/exam-catalog.ts) tự động chấm & lưu tỷ lệ đúng chi tiết từng phần **`toeic_part1` → `toeic_part7`** cho mọi bài thi TOEIC (từ đề 200 câu tới bài Đi chợ / Ôn lỗi sai), kèm nhãn tiếng Việt rõ ràng trong `SKILL_TAG_LABELS_VI`.
    - Hỗ trợ tương thích ngược cho cả lịch sử bài thi cũ (tự ánh xạ theo dải số câu hỏi 1–200 trên Sổ lỗi sai), tự động tìm ra **Part yếu nhất** cần ưu tiên kéo điểm và tính **Điểm TOEIC dự báo (/990 = Nghe /495 + Đọc /495)** so với mục tiêu lộ trình (`450 / 550 / 750 / 900`).
  - [x] **Nâng cấp màn hình Tiến độ ([`src/components/ProgressView.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/ProgressView.tsx)):**
    - **Thẻ 1 — Dự báo điểm TOEIC & Biểu đồ tiến bộ:** hiển thị điểm ước tính `~XXX / 990` (tách Nghe & Đọc), khoảng cách tới mục tiêu lộ trình, thanh độ sẵn sàng, biểu đồ đường SVG trực quan có đường gạch ngang mốc mục tiêu, và nút 1 chạm **`Tạo Thẻ Khoe Thành Tích`**.
    - **Thẻ 2 — Phân tích điểm yếu 7 Part TOEIC:** 7 thanh tiến độ màu trực quan (`Xanh lá >=80%`, `Vàng 60–79%`, `Đỏ <60%`, `Chưa luyện`), gắn nhãn **`Cần kéo điểm`** nổi bật ở Part yếu nhất kèm khung mẹo làm bài & nút **`Luyện ngay Part này →`** nhảy thẳng sang phòng Luyện đề tương ứng.
  - [x] **Xây dựng Thẻ Chứng Nhận Thành Tích xuất ảnh HD ([`src/components/ShareableResultCardModal.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/ShareableResultCardModal.tsx)):**
    - Vẽ trực tiếp bằng Canvas 2D sắc nét chuẩn HD theo bảng màu kem–gỗ–xanh ngọc sang trọng của WordNest, hỗ trợ đổi tên hiển thị (tự nhớ vào máy), chuyển nhanh 2 khung ảnh **Vuông 1:1 (`1080×1080`, Facebook/Zalo)** và **Dọc 9:16 (`1080×1920`, Story/TikTok)**, tải ảnh PNG 1 chạm & sao chép sẵn lời khoe.
    - Gắn nút mở trực tiếp ở cả trang **Tiến độ** (`Tạo Thẻ Khoe Thành Tích`) lẫn thanh kết quả ngay sau khi nộp bài trong [`ExamStudio.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/exam/ExamStudio.tsx) (`Tải Thẻ Thành Tích`).
- **Các file chính đã tạo / chỉnh sửa:**
  - `src/lib/toeic-analytics.ts`, `src/lib/exam-catalog.ts`, `src/components/ShareableResultCardModal.tsx`, `src/components/ProgressView.tsx`, `src/components/exam/ExamStudio.tsx`, `tests/phase18-toeic-analytics-and-share-card.test.ts`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `npx tsc --noEmit`: 0 lỗi · `npm run lint`: 0 lỗi, 0 cảnh báo · `npm test`: **229/229 PASS** (3 test mới kiểm chứng ánh xạ 7 Part TOEIC, tự lưu `toeic_part1..7` khi chấm bài, xác định Part yếu nhất, dự báo 990 & chuỗi tiến bộ theo thời gian).
  - Test Live Playwright Desktop (`1440×900`) & Mobile (`390×844`): mở trang Tiến độ thấy đủ biểu đồ dự báo 990 + phân tích 7 Part TOEIC + nút `Luyện ngay Part này` điều hướng chuẩn sang Luyện đề; mở hộp thoại Thẻ Chứng Nhận xuất chuẩn cả 2 khổ Canvas `1080×1080` và `1080×1920` (ảnh nét, không cắt chữ); soi 4 ảnh chụp màn hình: **0 lỗi console, 0 lỗi trang, 0 tràn ngang**.
- **Ghi chú bàn giao cho Đợt 19 / 30:**
  - Đợi Chủ dự án duyệt ĐẠT Đợt 18 rồi chuyển sang **Đợt 19**: Tối ưu tốc độ phản hồi (TTFT) cho **Gia sư Cô My**, củng cố cơ chế tự chuyển mượt giọng **Aoede → Hoài My/Ava** dưới 1 giây không báo lỗi đỏ, và bổ sung **Gợi ý câu hỏi nhanh đúng ngữ cảnh từng Part TOEIC** (Part 1–7)!

---

## Đợt 17 / 30 (Hoàn Tất Chương 3 — Lộ Trình WordNest v3.0) — 26/12/2026 — Ngân Hàng 300 Câu "Đi Chợ Tự Lắp Đề" Chống Trùng Lặp & Chế Độ "Luyện Lại Đúng Câu Hay Sai"
- **Nhiệm vụ đã hoàn thành:**
  - [x] **Mở rộng Ngân hàng "Đi chợ Tự lắp đề" từ 48 → tròn 300 câu TOEIC chất lượng cao (0đ API)** qua 3 gói dữ liệu phân tách sạch sẽ:
    - [`src/lib/bank-expansion/bank-food-tech.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/bank-expansion/bank-food-tech.ts) (+42 câu Ăn uống & +42 câu Xây dựng/Kỹ thuật)
    - [`src/lib/bank-expansion/bank-office-travel.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/bank-expansion/bank-office-travel.ts) (+42 câu Văn phòng/HR & +42 câu Du lịch/Khách sạn)
    - [`src/lib/bank-expansion/bank-finance-health.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/bank-expansion/bank-finance-health.ts) (+42 câu Tài chính/Mua sắm & +42 câu Y tế/Dịch vụ)
    - **Ma trận cân đối hoàn hảo:** đúng **50 câu × 6 chủ đề**, **60 câu × 5 dạng ngữ pháp**, trải đều **4 mức độ khó (`450–550`, `600–700`, `750–850`, `850–990`)**, bổ sung đủ **3 dạng bài** (`Part 5`: 239 câu, `Part 6 Đoạn văn ngắn`: 42 câu, `Mini-Listening Phản xạ`: 19 câu), cân bằng đáp án `A:79 / B:80 / C:78 / D:63`, **0 câu trùng lặp, 0 markdown `**` thô, 0 lệch chữ đáp án** trong giải thích.
  - [x] **Thuật toán lắp đề thông minh chống trùng lặp ([`src/lib/custom-bank-history.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/custom-bank-history.ts) & [`src/lib/custom-question-bank.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/custom-question-bank.ts)):**
    - Tự động lưu lịch sử các câu đã làm (`localStorage`) và đẩy ưu tiên theo 3 tầng: **Câu từng làm sai → Câu mới tinh chưa từng làm → Câu cũ** (kiểm chứng thực tế: lắp 5 lượt × 10 câu liên tiếp cùng 1 chủ đề `Ăn uống` thu được đủ **50/50 câu khác nhau hoàn toàn, 0 câu lặp lại**).
    - Nâng cấp [`CustomExamBuilderPanel.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/exam/CustomExamBuilderPanel.tsx): hiển thị tiến độ `Ngân hàng 300 câu · Đã luyện X/300` kèm nút `Làm mới lịch sử`, thêm bộ lọc **Dạng bài (`Part 5 / Part 6 / Mini-Listening`)**, thêm mức **`850–990`** và báo rõ số `câu mới tinh` ngay trên thanh tóm tắt.
  - [x] **Chế độ 1 chạm "Luyện lại đúng câu hay sai của tôi" (`assembleMistakeDrillPaper`):**
    - Gắn mã câu ngân hàng (`__bankId`) vào từng câu Đi chợ để truy vết chính xác 100% câu từng làm sai, đồng thời tự động ánh xạ kỹ năng yếu từ các bài thi 200 câu để gom đủ 1 đề ôn tập cá nhân hóa (`ÔN LỖI SAI · CÁ NHÂN HÓA`).
    - Gắn nút bấm 1 chạm ở cả **Đi chợ Tự lắp đề** (`Luyện lại lỗi sai ngay`) và tab **Sổ lỗi & Lịch sử** (`Luyện lại toàn bộ lỗi sai` tại [`ExamView.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/ExamView.tsx)).
- **Các file chính đã tạo / chỉnh sửa:**
  - `src/lib/custom-bank-history.ts`, `src/lib/bank-expansion/types.ts`, `src/lib/bank-expansion/bank-food-tech.ts`, `src/lib/bank-expansion/bank-office-travel.ts`, `src/lib/bank-expansion/bank-finance-health.ts`, `src/lib/custom-question-bank.ts`, `src/components/exam/CustomExamBuilderPanel.tsx`, `src/components/ExamView.tsx`, `tests/custom-exam-builder.test.ts`, `tests/phase17-bank-300-and-mistake-drill.test.ts`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `npx tsc --noEmit`: 0 lỗi · `npm run lint`: 0 lỗi, 0 cảnh báo · `npm test`: **226/226 PASS** (đã kiểm chứng đủ ma trận 300 câu, 5 lượt liên tiếp không trùng câu, lọc Part 6 & Mini-Listening, ưu tiên lỗi sai & xuất LaTeX chuẩn).
  - Test Live Playwright Desktop (`1440×900`) & Mobile (`390×844`): xác nhận thẻ `Ngân hàng 300 câu · Đã luyện 0/300` nhảy lên `Đã luyện 15/300` sau khi vào làm 1 bộ, bấm 1 chạm `Luyện lại lỗi sai ngay` mở thẳng phòng thi `Ôn Tập Lỗi Sai Cá Nhân · 15 câu` hiện ngay khung Giải nhanh + Công thức ngữ pháp; soi 3 ảnh chụp màn hình: **0 lỗi console, 0 lỗi trang, 0 tràn ngang**.
- **Ghi chú bàn giao cho Đợt 18 / 30 (Mở đầu Chương 4):**
  - **HOÀN TẤT 100% CHƯƠNG 3 (Đợt 11–17)!** Tổng kho TOEIC độc quyền hiện có **5 Bộ Full 1.000 câu + 300 câu Ngân hàng Đi chợ = 1.300 câu hỏi chuẩn hóa 100% có lời giải tĩnh 0đ API**.
  - Đợi Chủ dự án duyệt ĐẠT Đợt 17 rồi chuyển sang **Đợt 18 (Chương 4)**: Báo cáo điểm yếu **7 Part TOEIC** trực quan + Biểu đồ dự báo điểm thi 990 + **Thẻ Chứng Nhận Kết Quả Đẹp (`ShareableResultCard`)** tải ảnh khoe Facebook/TikTok 1 chạm!

---

## Đợt 16 / 30 (Chương 3 — Lộ Trình WordNest v3.0) — 26/12/2026 — Chốt Chiến Lược TOEIC-First (Ẩn IELTS Đợt 1) & Hoàn Thiện Bộ Đề Độc Quyền Thứ 5: `WordNest TOEIC 600–700 · Bộ 2` (Full 200 Câu · Đạt Mốc 1.000 Câu TOEIC Độc Quyền)
- **Nhiệm vụ đã hoàn thành:**
  - [x] **Tối ưu phạm vi TOEIC-First theo chỉ đạo của Chủ dự án (26/12/2026):**
    - Thêm cờ tính năng [`src/lib/feature-flags.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/feature-flags.ts) (`SHOW_IELTS_TRACK = false`, mở lại ở Wave 2 chỉ với 1 biến môi trường `NEXT_PUBLIC_SHOW_IELTS=true`).
    - Ẩn sạch các điểm cụt IELTS ở [`src/components/ExamView.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/ExamView.tsx) (thay nút lọc `IELTS` rỗng bằng nhãn gọn `TOEIC Listening & Reading`, ẩn nút `Luyện Nói / Luyện Viết` IELTS), [`src/components/exam/ExamRoadmapMindMap.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/exam/ExamRoadmapMindMap.tsx), [`src/components/OnboardingWizard.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/OnboardingWizard.tsx), và [`src/components/RoadmapStepperCard.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/RoadmapStepperCard.tsx) — bảo toàn 100% mã nguồn & unit test IELTS để mở lại nhanh sau khi ra mắt TOEIC.
    - Cập nhật kế hoạch Đợt 16 tại [`docs/launch-playbook/ROADMAP_30_PHASES.md`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/docs/launch-playbook/ROADMAP_30_PHASES.md).
  - [x] **Biên soạn trọn gói Bộ đề thứ 5: `WordNest TOEIC 600–700 · Bộ 2` (200 câu mới hoàn toàn cho phân khúc mục tiêu đông nhất Việt Nam -> nâng tổng kho ra mắt lên tròn 5 Bộ = 1.000 câu hỏi TOEIC độc quyền):**
    - **Listening (LC · 100 câu · 45 phút):** [`public/exams-latex/toeic-ai-600-t2-lc.tex`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exams-latex/toeic-ai-600-t2-lc.tex) gồm 6 ảnh thực tế Part 1 đã soi kiểm duyệt từng ảnh (`public/exam-images/toeic-ai-600-t2-lc-q1..6.jpg`), 25 câu Part 2 bẫy đa nghĩa & gián tiếp (`A:8, B:8, C:9`), 13 hội thoại Part 3 (có hội thoại 3 người, câu hàm ý & 3 sơ đồ/bảng biểu Q62–70), 10 bài nói Part 4 (2 bảng lịch xe sân bay & bảng lớp học gốm Q95–100) — phân bổ đáp án chuẩn `A:25, B:25, C:28, D:22`.
    - **Reading (RC · 100 câu · 75 phút):** [`public/exams-latex/toeic-ai-600-t2-rc.tex`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exams-latex/toeic-ai-600-t2-rc.tex) gồm 30 câu Part 5 kèm đủ **30 công thức ngữ pháp**, 4 đoạn Part 6 có chèn câu, 10 Single + 2 Double + 3 Triple Passages Part 7 đối chiếu chéo & tính toán (`AV Rental $562.50 > $400`, `Bakery $184 > $150`, suy luận chéo trình duyệt tablet PulseDesk v4.2) — phân bổ chuẩn `A:24, B:25, C:26, D:25`.
  - [x] **Dựng Audio 4 giọng quốc tế Mỹ·Anh·Úc·Canada (`+0%`)** dài **43 phút 31 giây** ([`public/exam-audio/toeic-ai-600-t2-lc.mp3`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exam-audio/toeic-ai-600-t2-lc.mp3), 15MB) + **Transcript mốc từng giây 59 đoạn** ([`public/exams-transcripts/toeic-ai-600-t2-lc.json`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exams-transcripts/toeic-ai-600-t2-lc.json)) + **Ảnh bìa Edition II xanh ngọc–đồng** ([`public/exam-covers/toeic-ai-600-t2.jpg`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exam-covers/toeic-ai-600-t2.jpg), `360×480`, `18.6KB`, sạch 100% không chữ `"AI"`).
  - [x] **Nạp đủ 200/200 lời giải tĩnh tiếng Việt (0đ API)** ([`public/exam-explanations/toeic-ai-600-t2-lc.json`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exam-explanations/toeic-ai-600-t2-lc.json) & [`toeic-ai-600-t2-rc.json`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exam-explanations/toeic-ai-600-t2-rc.json), 0 markdown `**` thô) + **28 từ vựng & 6 khung bẫy Ôn trước** (`TOEIC_600_T2_LC_WARMUP`, `TOEIC_600_T2_RC_WARMUP`) + nối vào Lộ trình `TOEIC 750+` + nâng `catalogVersion` lên `2026.12.26-4` (`totalExams: 69`) + xuất sẵn PDF duyệt (`drafts/toeic-ai-600-t2-lc.pdf` & `rc.pdf`).
- **Các file chính đã tạo / chỉnh sửa:**
  - `src/lib/feature-flags.ts`, `src/components/ExamView.tsx`, `src/components/exam/ExamRoadmapMindMap.tsx`, `src/components/OnboardingWizard.tsx`, `src/components/RoadmapStepperCard.tsx`, `src/lib/study-roadmaps.ts`, `src/lib/ai-generated-exams.ts`, `src/lib/exam-answer-keys.ts`, `src/lib/exam-warmup-data.ts`, `src/lib/exam-static-explanations.ts`, `src/lib/exam-catalog-version.ts`, `public/exams-manifest.json`, `public/exams-latex/toeic-ai-600-t2-lc.tex`, `public/exams-latex/toeic-ai-600-t2-rc.tex`, `public/exam-explanations/toeic-ai-600-t2-lc.json`, `public/exam-explanations/toeic-ai-600-t2-rc.json`, `public/exam-audio/toeic-ai-600-t2-lc.mp3`, `public/exams-transcripts/toeic-ai-600-t2-lc.json`, `public/exam-covers/toeic-ai-600-t2.jpg`, `public/exam-images/toeic-ai-600-t2-lc-q1..6.jpg`, `docs/launch-playbook/ROADMAP_30_PHASES.md`, `tests/phase16-toeic-first-and-600-set2.test.ts`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `npx tsc --noEmit`: 0 lỗi · `npm run lint`: 0 lỗi, 0 cảnh báo · `npm test`: **222/222 PASS** (tất cả bài test kiểm định toàn vẹn 69 đề & 5 test mới của Đợt 16).
  - Test Live Playwright Desktop (`1440×900`) & Mobile (`390×844`): xác nhận giao diện tập trung 100% TOEIC (0 nút lọc IELTS rỗng, 0 `ielts_65` trong lộ trình), hiển thị tròn **5 bộ đề thực chiến (10 đề)**, ảnh bìa Bộ 2 & đủ 6/6 ảnh Part 1 sắc nét, mở LC Q1 & RC Q101 hiện ngay khung Giải nhanh + Công thức ngữ pháp với **`0` lượt gọi `POST /api/exam-tutor`**, đã xử lý triệt để lỗi lồng `<figure>` trong `<p>` -> **0 lỗi console, 0 lỗi trang, 0 tràn ngang**.
- **Ghi chú bàn giao cho Đợt 17 / 30:**
  - Đợi Chủ dự án duyệt ĐẠT Đợt 16 rồi chuyển sang **Đợt 17**: Mở rộng Ngân hàng câu hỏi **"Đi chợ Tự lắp đề" (`src/lib/custom-question-bank.ts`)** lên **300+ câu TOEIC** trải đều 6 chủ đề × 5 dạng ngữ pháp (không trùng câu) + thêm chế độ **"Luyện lại đúng câu hay sai"** (Mistake Drill Mode) khép kín trọn vẹn Chương 3!

---

## Đợt 15 / 30 (Chương 3 — Lộ Trình WordNest v3.0) — 26/12/2026 — Hoàn Tất Trọn Bộ 4 Bậc TOEIC Độc Quyền Với `WordNest TOEIC 850–990 · Bộ 1` (Full 200 Câu C1 · 6 Ảnh · Audio 4 Giọng `+6%` · 200 Lời Giải Tĩnh)
- **Nhiệm vụ đã hoàn thành:**
  - [x] Biên soạn trọn gói **200 câu hỏi TOEIC 850–990 (Xuất sắc C1)** khép kín trọn bộ 4 cấp độ TOEIC độc quyền (`450–550 → 600–700 → 750–850 → 850–990`, tổng **800/800 câu** kèm giải thích tĩnh 0đ API):
    - **Listening (LC · 100 câu · 45 phút):** [`public/exams-latex/toeic-ai-850-t1-lc.tex`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exams-latex/toeic-ai-850-t1-lc.tex) gồm 6 ảnh chụp thực tế Part 1 (`public/exam-images/toeic-ai-850-t1-lc-q1..6.jpg`, đã soi từng ảnh khớp 100% mô tả `lumber`, `elevated glass walkway`, `terminal concourse`, `selecting cut flowers`, `upholstered seats`, `arched brick bridge spans a canal`), 25 câu Part 2 bẫy đa nghĩa thương mại 2 tầng (`minutes/scale/pitch/table/quarters/issue`), 13 đoạn Part 3 (M&A, kiểm chuẩn ISO, bảo tồn bảo tàng, chuỗi lạnh dược phẩm, 2 hội thoại 3 người, 3 câu hàm ý/mỉa mai `Say no more` / `That’s all we need` / `dodge a bullet`, 3 bộ bảng lọc 2 tiêu chí Q62–70), và 10 bài nói Part 4 (2 bộ bảng tài chính `margin contraction` & lịch bay hàng hóa Q95–100).
    - **Reading (RC · 100 câu · 75 phút):** [`public/exams-latex/toeic-ai-850-t1-rc.tex`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exams-latex/toeic-ai-850-t1-rc.tex) gồm 30 câu Part 5 C1 chuyên sâu (đủ 5 cấu trúc đảo ngữ `Had S V3`, `Were S to V`, `Not until`, `Little did`, `Only after`, giả định thức `imperative that`, `by which`, `contingent upon`, `commensurate with`, `preclude from`, `irrespective of`), 4 đoạn Part 6 có chèn câu, và 15 bộ Part 7 tính toán kiểm toán CAM (`$2,000` overpayment credit), tín chỉ carbon (`$39,000` sau khi lọc vintage & registry + trần 1.000 tấn), phí lưu bãi cảng biển reefer (`$450`), và quỹ nghiên cứu đối ứng (`$135,000` / giữ lại `$27,000`) (`A:26, B:24, C:25, D:25`).
  - [x] Dựng **Audio 4 giọng quốc tế Mỹ·Anh·Úc·Canada tốc độ cao (`+6%`)** dài **42 phút 23 giây** ([`public/exam-audio/toeic-ai-850-t1-lc.mp3`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exam-audio/toeic-ai-850-t1-lc.mp3), 15MB) kèm **Transcript mốc từng giây 59 đoạn** ([`public/exams-transcripts/toeic-ai-850-t1-lc.json`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exams-transcripts/toeic-ai-850-t1-lc.json)) và **ảnh bìa sách độc quyền tông đỏ rượu vang–vàng đồng** ([`public/exam-covers/toeic-ai-850-t1.jpg`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exam-covers/toeic-ai-850-t1.jpg), `360×480`, `17KB`, sạch 100% không chữ `"AI"`).
  - [x] Nạp đủ **200/200 lời giải tĩnh tiếng Việt chi tiết (0đ API)** ([`public/exam-explanations/toeic-ai-850-t1-lc.json`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exam-explanations/toeic-ai-850-t1-lc.json) & [`toeic-ai-850-t1-rc.json`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exam-explanations/toeic-ai-850-t1-rc.json)), dọn sạch 100% ký tự markdown thô (`**`) trong toàn bộ kho lời giải tĩnh (kể cả `750-rc`), nạp **28 từ vựng trọng tâm C1 + 6 khung cấu trúc bẫy Ôn trước** (`TOEIC_850_T1_LC_WARMUP`, `TOEIC_850_T1_RC_WARMUP`), đăng ký kho đề & nâng `catalogVersion` lên `2026.12.26-3` (`totalExams: 67`).
- **Các file chính đã tạo / chỉnh sửa:**
  - `public/exams-latex/toeic-ai-850-t1-lc.tex`, `public/exams-latex/toeic-ai-850-t1-rc.tex`, `public/exam-explanations/toeic-ai-850-t1-lc.json`, `public/exam-explanations/toeic-ai-850-t1-rc.json`, `public/exam-explanations/toeic-ai-750-t1-rc.json`, `public/exam-audio/toeic-ai-850-t1-lc.mp3`, `public/exams-transcripts/toeic-ai-850-t1-lc.json`, `public/exam-covers/toeic-ai-850-t1.jpg`, `public/exam-images/toeic-ai-850-t1-lc-q1..6.jpg`, `src/lib/ai-generated-exams.ts`, `src/lib/exam-answer-keys.ts`, `src/lib/exam-warmup-data.ts`, `src/lib/exam-static-explanations.ts`, `src/lib/exam-catalog-version.ts`, `public/exams-manifest.json`, `tests/phase15-toeic-850-set1.test.ts`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `npx tsc --noEmit`: 0 lỗi · `npm run lint`: 0 lỗi, 0 cảnh báo · `npm test`: **217/217 PASS** (kiểm định đủ cả 4 cấp độ TOEIC, khớp 100% 200/200 đáp án chuẩn, 0 markdown `**` thô, đủ 30 công thức C1 Part 5, 6 ảnh Part 1, ảnh bìa `< 25KB`, MP3 42:23, 59 mốc transcript, 0 chữ `"AI"` lọt ra tiêu đề/nhãn).
  - Test Live Playwright Desktop (`1440×900`) & Mobile (`390×844`): mở thư viện thấy trọn **4 bộ đề thực chiến (8 bài thi)** với 4 ảnh bìa đồng bộ cực đẹp, kiểm tra `Ôn trước` (28 từ C1), xác nhận đủ 6/6 ảnh Part 1 (`w: 640`), kiểm tra thực tế LC Q1 & Q62 (`Apex MicroParts` lọc 2 tiêu chí) và RC Q101 (Đảo ngữ Loại 3 `Had + S + V3`) / Q194 (Tính tín chỉ carbon `$39,000`), **`0` lượt gọi `POST /api/exam-tutor`**; soi 4 ảnh chụp màn hình: **0 lỗi console, 0 lỗi trang, 0 tràn ngang**.
- **Ghi chú bàn giao cho Đợt 16 / 30:**
  - Đợi Chủ dự án duyệt ĐẠT Đợt 15 rồi chuyển sang **Đợt 16**: Biên soạn trọn gói bộ đề **`WordNest IELTS Academic · Bộ 1`** (`Listening 40 câu · 4 Section + Audio đa giọng + Transcript mốc từng giây` & `Reading 40 câu · 3 Passage học thuật chuẩn T/F/NG, Matching Headings, Gap-Fill` + `80/80 lời giải tĩnh tiếng Việt` + ảnh bìa IELTS + bộ từ vựng học thuật Ôn trước)!

---

## Đợt 14 / 30 (Chương 3 — Lộ Trình WordNest v3.0) — 26/12/2026 — Bộ Đề Thực Chiến Độc Quyền Thứ 3: `WordNest TOEIC 750–850 · Bộ 1` (Full 200 Câu B2 · 6 Ảnh · Audio 4 Giọng `+3%` · 200 Lời Giải Tĩnh)
- **Nhiệm vụ đã hoàn thành:**
  - [x] Biên soạn trọn gói **200 câu hỏi chuẩn cấu trúc TOEIC 750–850 (Khá–Giỏi B2)** tách 2 phần Nghe & Đọc trong cùng nhóm sách `WordNest TOEIC 750–850 · Bộ 1`:
    - **Listening (LC · 100 câu · 45 phút):** [`public/exams-latex/toeic-ai-750-t1-lc.tex`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exams-latex/toeic-ai-750-t1-lc.tex) gồm 6 ảnh chụp thực tế Part 1 (`public/exam-images/toeic-ai-750-t1-lc-q1..6.jpg`, có khái quát danh từ `laboratory equipment`, bị động tiếp diễn `Hedges are being trimmed`, và tranh không người Q6 `Sailboats are moored`), 25 câu Part 2 trả lời vặn ngược & bẫy từ đa nghĩa (`board/draft/charge/file/cover`), 13 đoạn Part 3 (2 hội thoại 3 người, 3 câu hàm ý/thành ngữ `Tell me about it` / `cuts it pretty close`, 3 bộ bảng/sơ đồ Q62–70), và 10 bài nói Part 4 (báo cáo quý, podcast, pháp chế, nhà máy, 2 bộ bảng đối chiếu `Target vs. Actual` & lịch xe buýt Q95–100).
    - **Reading (RC · 100 câu · 75 phút):** [`public/exams-latex/toeic-ai-750-t1-rc.tex`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exams-latex/toeic-ai-750-t1-rc.tex) gồm 30 câu Part 5 B2 nâng cao (đảo ngữ `Should you...`, `Not only did...`, giả định thức `recommend that S + V-bare`, `Neither of + V số ít`, `notwithstanding`, `pertaining to`, `in compliance with`), 4 đoạn Part 6 có chèn câu, 10 Single + 2 Double + 3 Triple Passages Part 7 có bẫy mức trần solar rebate (`$42,000 + $4,000 = $46,000`), SLA credit loại trừ bảo trì Chủ nhật (`$600`), và tính giờ tàu cộng độ trễ 5 phút (`A:26, B:25, C:25, D:24`).
  - [x] Dựng **Audio 4 giọng quốc tế Mỹ·Anh·Úc·Canada tốc độ nhanh phòng thi (`+3%`)** dài **41 phút 10 giây** ([`public/exam-audio/toeic-ai-750-t1-lc.mp3`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exam-audio/toeic-ai-750-t1-lc.mp3), nén tối ưu 15MB) kèm **Transcript mốc từng giây 59 đoạn** ([`public/exams-transcripts/toeic-ai-750-t1-lc.json`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exams-transcripts/toeic-ai-750-t1-lc.json)) và **ảnh bìa sách độc quyền** ([`public/exam-covers/toeic-ai-750-t1.jpg`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exam-covers/toeic-ai-750-t1.jpg), `360×480`, `23KB`, sạch 100% không chữ `"AI"`).
  - [x] Nạp đủ **200/200 lời giải tĩnh tiếng Việt chi tiết (0đ API)** ([`public/exam-explanations/toeic-ai-750-t1-lc.json`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exam-explanations/toeic-ai-750-t1-lc.json) & [`toeic-ai-750-t1-rc.json`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exam-explanations/toeic-ai-750-t1-rc.json)), nạp **28 từ vựng trọng tâm B2 + 6 khung cấu trúc/bẫy Ôn trước khi thi** (`TOEIC_750_T1_LC_WARMUP`, `TOEIC_750_T1_RC_WARMUP`), cập nhật đáp án chuẩn, đăng ký kho đề & tăng `catalogVersion` lên `2026.12.26-2` (`totalExams: 65`).
- **Các file chính đã tạo / chỉnh sửa:**
  - `public/exams-latex/toeic-ai-750-t1-lc.tex`, `public/exams-latex/toeic-ai-750-t1-rc.tex`, `public/exam-explanations/toeic-ai-750-t1-lc.json`, `public/exam-explanations/toeic-ai-750-t1-rc.json`, `public/exam-audio/toeic-ai-750-t1-lc.mp3`, `public/exams-transcripts/toeic-ai-750-t1-lc.json`, `public/exam-covers/toeic-ai-750-t1.jpg`, `public/exam-images/toeic-ai-750-t1-lc-q1..6.jpg`, `src/lib/ai-generated-exams.ts`, `src/lib/exam-answer-keys.ts`, `src/lib/exam-warmup-data.ts`, `src/lib/exam-static-explanations.ts`, `src/lib/exam-catalog-version.ts`, `public/exams-manifest.json`, `tests/phase14-toeic-750-set1.test.ts`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `npx tsc --noEmit`: 0 lỗi · `npm run lint`: 0 lỗi, 0 cảnh báo · `npm test`: **213/213 PASS** (kiểm định trọn vẹn 200/200 câu khớp 100% đáp án chuẩn, đủ 30 công thức ngữ pháp B2 Part 5, 6 ảnh Part 1, ảnh bìa `< 25KB`, MP3 41:10, 59 mốc transcript, 0 chữ `"AI"` lọt ra tiêu đề/nhãn).
  - Test Live Playwright Desktop (`1440×900`) & Mobile (`390×844`): mở thư viện thấy đủ **3 bộ đề thực chiến** (`450–550`, `600–700`, `750–850`) với 3 ảnh bìa đồng bộ, kiểm tra hộp thoại `Ôn trước` (28 từ B2), xác nhận đủ 6/6 ảnh Part 1 (`w: 640`), kiểm tra thực tế LC Q1 & Q95 (`Midwest` Target vs. Actual) và RC Q101 (Đảo ngữ `Should`) / Q102 (Giả định thức `conduct`) / Q188 (SLA Credit `$600`), **`0` lượt gọi `POST /api/exam-tutor`**; soi 4 ảnh chụp màn hình: **0 lỗi console, 0 lỗi trang, 0 tràn ngang**.
- **Ghi chú bàn giao cho Đợt 15 / 30:**
  - Đợi Chủ dự án duyệt ĐẠT Đợt 14 rồi chuyển sang **Đợt 15**: Biên soạn trọn gói bộ đề độc quyền thứ 4 **`WordNest TOEIC 850–990 · Bộ 1`** (trình độ Xuất sắc C1 · tốc độ nghe `+6%`, 6 ảnh Part 1, Audio 4 giọng + Transcript từng giây, 200/200 lời giải tĩnh tiếng Việt & bộ từ vựng/bẫy Ôn trước).

---

## Đợt 13 / 30 (Chương 3 — Lộ Trình WordNest v3.0) — 26/12/2026 — Bộ Đề Thực Chiến Độc Quyền Thứ 2: `WordNest TOEIC 600–700 · Bộ 1` (Full 200 Câu · 6 Ảnh · Audio 4 Giọng · 200 Lời Giải Tĩnh)
- **Nhiệm vụ đã hoàn thành:**
  - [x] Biên soạn trọn gói **200 câu hỏi chuẩn cấu trúc TOEIC 600–700 (Trung cấp B1–B1+)** tách 2 bài thi trong cùng nhóm sách `WordNest TOEIC 600–700 · Bộ 1`:
    - **Listening (LC · 100 câu · 45 phút):** [`public/exams-latex/toeic-ai-600-t1-lc.tex`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exams-latex/toeic-ai-600-t1-lc.tex) gồm 6 ảnh chụp thực tế Part 1 (`public/exam-images/toeic-ai-600-t1-lc-q1..6.jpg`, có tranh Q6 không người bị động trạng thái), 25 câu Part 2 trả lời gián tiếp & bẫy từ đa nghĩa (`site/store/network`), 13 đoạn Part 3 (2 hội thoại 3 người, 2 câu hàm ý, 3 bộ kết hợp bảng/sơ đồ Q62–70), và 10 bài nói Part 4 (2 câu hàm ý, 2 bộ bảng hóa đơn/giờ tàu Q95–100).
    - **Reading (RC · 100 câu · 75 phút):** [`public/exams-latex/toeic-ai-600-t1-rc.tex`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exams-latex/toeic-ai-600-t1-rc.tex) gồm 30 câu Part 5 ngữ pháp & từ vựng công sở B1+, 4 đoạn Part 6 có chèn câu, 10 Single + 2 Double + 3 Triple Passages Part 7 có đối chiếu chéo & tính phí/hoàn tiền thực tế (`A:26, B:25, C:25, D:24`).
  - [x] Dựng **Audio 4 giọng quốc tế Mỹ·Anh·Úc·Canada tốc độ chuẩn thi thật (`+0%`)** dài **39 phút 27 giây** ([`public/exam-audio/toeic-ai-600-t1-lc.mp3`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exam-audio/toeic-ai-600-t1-lc.mp3), nén tối ưu 14MB) kèm **Transcript mốc từng giây 59 đoạn** ([`public/exams-transcripts/toeic-ai-600-t1-lc.json`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exams-transcripts/toeic-ai-600-t1-lc.json)) và **ảnh bìa sách độc quyền** ([`public/exam-covers/toeic-ai-600-t1.jpg`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exam-covers/toeic-ai-600-t1.jpg), `360×480`, `19KB`, sạch 100% không chữ `"AI"`).
  - [x] Nạp đủ **200/200 lời giải tĩnh tiếng Việt chi tiết (0đ API)** ([`public/exam-explanations/toeic-ai-600-t1-lc.json`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exam-explanations/toeic-ai-600-t1-lc.json) & [`toeic-ai-600-t1-rc.json`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/exam-explanations/toeic-ai-600-t1-rc.json)), nạp **28 từ vựng trọng tâm + 6 khung cấu trúc/bẫy Ôn trước khi thi** (`TOEIC_600_T1_LC_WARMUP`, `TOEIC_600_T1_RC_WARMUP` trong [`exam-warmup-data.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/exam-warmup-data.ts)), cập nhật đáp án chuẩn, đăng ký kho đề & tăng `catalogVersion` lên `2026.12.26-1` (`totalExams: 63`).
- **Các file chính đã tạo / chỉnh sửa:**
  - `public/exams-latex/toeic-ai-600-t1-lc.tex`, `public/exams-latex/toeic-ai-600-t1-rc.tex`, `public/exam-explanations/toeic-ai-600-t1-lc.json`, `public/exam-explanations/toeic-ai-600-t1-rc.json`, `public/exam-audio/toeic-ai-600-t1-lc.mp3`, `public/exams-transcripts/toeic-ai-600-t1-lc.json`, `public/exam-covers/toeic-ai-600-t1.jpg`, `public/exam-images/toeic-ai-600-t1-lc-q1..6.jpg`, `src/lib/ai-generated-exams.ts`, `src/lib/exam-answer-keys.ts`, `src/lib/exam-warmup-data.ts`, `src/lib/exam-static-explanations.ts`, `src/lib/exam-catalog-version.ts`, `public/exams-manifest.json`, `tests/exam-ota.test.ts`, `tests/phase13-toeic-600-set1.test.ts`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `npx tsc --noEmit`: 0 lỗi · `npm run lint`: 0 lỗi, 0 cảnh báo · `npm test`: **209/209 PASS** (kiểm định trọn vẹn 200/200 câu, khớp 100% đáp án chuẩn, đủ 30 công thức ngữ pháp Part 5, 6 ảnh Part 1, ảnh bìa `< 25KB`, MP3 39:27, 59 mốc transcript, 0 chữ `"AI"` lọt ra tiêu đề/nhãn).
  - Test Live Playwright Desktop (`1440×900`) & Mobile (`390×844`): mở thư viện thấy đủ 2 bộ đề (`450–550` & `600–700`) với ảnh bìa nét, kiểm tra hộp thoại `Ôn trước` (28 từ B1+), xác nhận đủ 6/6 ảnh Part 1 (`w: 640`), kiểm tra thực tế LC Q1/Q69 (Sơ đồ Podcast Studio)/Q99 (Bảng giờ tàu Riverton) và RC Q103 (`Despite vs. Although`) / Q188 (Tính tiền 3 văn bản `$151.00`), **`0` lượt gọi `POST /api/exam-tutor`**; soi 4 ảnh chụp màn hình: **0 lỗi console, 0 lỗi trang, 0 tràn ngang**.
- **Ghi chú bàn giao cho Đợt 14 / 30:**
  - Đợi Chủ dự án duyệt ĐẠT Đợt 13 rồi chuyển sang **Đợt 14**: Biên soạn trọn gói bộ đề độc quyền thứ 3 **`WordNest TOEIC 750–850 · Bộ 1`** (LC 100 câu tốc độ `+3%` + 6 ảnh Part 1 + Audio 4 giọng + Transcript từng giây & RC 100 câu B2 nâng cao + 200/200 lời giải tĩnh tiếng Việt + bộ từ vựng/bẫy Ôn trước).

---

## Đợt 12 / 30 (Chương 3 — Lộ Trình WordNest v3.0) — 26/12/2026 — Full 200/200 Lời Giải Tĩnh Tiếng Việt (0đ API) Cho `WordNest TOEIC 450–550 · Bộ 1`
- **Nhiệm vụ đã hoàn thành:**
  - [x] Biên soạn hoàn chỉnh **200/200 lời giải tĩnh tiếng Việt chi tiết** cho bộ đề **`WordNest TOEIC 450–550 · Bộ 1`** (`public/exam-explanations/toeic-ai-450-t1-lc.json` đủ **100 câu Listening Q1–100** & `public/exam-explanations/toeic-ai-450-t1-rc.json` đủ **100 câu Reading Q101–200**), đối chiếu **khớp 100%** với bảng đáp án chuẩn (`OFFICIAL_EXAM_ANSWER_KEYS`): mỗi câu đều có giải thích tiếng Việt gọn dễ hiểu, trích dẫn dẫn chứng nguyên văn từ transcript/bài đọc, cảnh báo bẫy hay sai, và riêng **30 câu Part 5 (Q101–130)** có thêm khung **Ngữ pháp + Công thức ghi nhớ**.
  - [x] Nâng cấp bộ tải lười **Tầng 1 (0đ API)** trong [`src/lib/exam-static-explanations.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/exam-static-explanations.ts) (`EXAMS_WITH_STATIC_EXPLANATIONS`, `loadStaticExamExplanations`, `hasStaticExamExplanations`) và kết nối trực tiếp vào [`ExamStudio.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/exam/ExamStudio.tsx) + [`ExamView.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/ExamView.tsx):
    - Nạp nền file JSON tĩnh (~35KB) ngay khi mở đề — không làm nặng gói JS ban đầu.
    - Hiển thị tức thì trên cả thẻ **`Giải nhanh · Câu X`** bên bảng Cô My lẫn nút **`Giải thích`** ngay dưới từng câu hỏi trên tờ đề.
    - Khóa chống tốn tiền AI ẩn: khi câu đã có lời giải tĩnh Tầng 1, bấm chọn đáp án hiện giải thích trong **0ms · 0đ API** (không tự động bắn `POST /api/exam-tutor`), chỉ gọi Cô My khi học viên bấm **`Hỏi sâu thêm Cô My`** hoặc nhắn hỏi riêng.
  - [x] Làm sạch nốt chữ `"AI"` còn sót trong tiêu đề/nhãn LaTeX của `public/exams-latex/toeic-ai-450-t1-lc.tex` và `toeic-ai-450-t1-rc.tex` thành `WORDNEST · 450--550 LC/RC` & `WordNest TOEIC 450--550 · Bộ 1`, kèm nhãn `Đáp án & giải thích chi tiết 100/100 câu` trên thẻ bộ đề.
- **Các file chính đã tạo / chỉnh sửa:**
  - `public/exam-explanations/toeic-ai-450-t1-lc.json`, `public/exam-explanations/toeic-ai-450-t1-rc.json`, `public/exams-latex/toeic-ai-450-t1-lc.tex`, `public/exams-latex/toeic-ai-450-t1-rc.tex`, `src/lib/exam-static-explanations.ts`, `src/components/exam/ExamStudio.tsx`, `src/components/ExamView.tsx`, `tests/phase12-toeic-450-explanations.test.ts`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `npx tsc --noEmit`: 0 lỗi · `npm run lint`: 0 lỗi, 0 cảnh báo · `npm test`: **205/205 PASS** (kiểm định tự động đủ 200/200 câu khớp 100% đáp án chuẩn, đủ dẫn chứng/bẫy/ngữ pháp Part 5, đủ 6 ảnh Part 1 + ảnh bìa + audio MP3 + transcript, 0 chữ `"AI"` lọt ra tiêu đề đề).
  - Test Live Playwright Desktop (`1440×900`) & Mobile (`390×844`): xác nhận ảnh Part 1 nét (`naturalWidth: 640`), kiểm tra thực tế LC Câu 1 & Câu 96 (dóng bảng lịch), RC Câu 107 (có khung Ngữ pháp & công thức) & Câu 193 (tính cộng 3 văn bản `$550 + $25 = $575`), kiểm đếm **`0` lần gọi `POST /api/exam-tutor`** khi xem giải thích Tầng 1; soi ảnh chụp màn hình: **0 lỗi console, 0 lỗi trang, 0 tràn ngang**.
- **Ghi chú bàn giao cho Đợt 13 / 30:**
  - Đợi Chủ dự án duyệt ĐẠT Đợt 12 rồi chuyển sang **Đợt 13**: Biên soạn trọn gói bộ đề độc quyền thứ 2 **`WordNest TOEIC 600–700 · Bộ 1`** (LC 100 câu + RC 100 câu, 6 ảnh Part 1 + ảnh bìa, Audio 4 giọng US/UK/AU/CA + Transcript mốc giây, 200/200 lời giải tĩnh tiếng Việt, bộ từ vựng & cấu trúc Ôn nhanh trước khi thi).

---

## Đợt 11 / 30 (Mở Đầu Chương 3 — Lộ Trình WordNest v3.0) — 26/12/2026 — Phòng Thi Chống Mất Bài · Audio Di Động Chống Trùng Tiếng · Chữa Bài 2 Tầng & Báo Lỗi Câu Hỏi
- **Nhiệm vụ đã hoàn thành:**
  - [x] Xây dựng động cơ **Tự lưu nháp phòng thi chống mất bài ([`src/lib/exam-draft-storage.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/exam-draft-storage.ts))** và tích hợp vào [`ExamStudio.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/exam/ExamStudio.tsx) + [`ExamView.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/ExamView.tsx): tự lưu tức thì sau từng cú bấm đáp án (kèm nhãn xanh **`Đã tự lưu nháp`**), tự xóa khi nộp bài, hiện băng rôn **"Bài thi đang làm dở"** ngay đầu kho đề và hộp thoại **"Tiếp tục từ Câu X (còn MM:SS) / Làm lại từ đầu"** nếu học viên lỡ F5, rớt mạng hoặc thoát ra vào lại.
  - [x] Tối ưu **Audio di động iOS/Android & chống chồng tiếng ([`src/lib/audio-coordinator.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/audio-coordinator.ts), [`InlineAnswerDock.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/exam/InlineAnswerDock.tsx))**: mở khóa Web Audio ngay lần chạm đầu tiên, gắn `playsInline` + `preload="metadata"`, chuẩn hóa chọn tốc độ nghe **`0.8x · 1.0x · 1.2x`**, và khóa chéo 2 kênh `exam_audio` ⇄ `tutor_voice` để tiếng bài nghe và giọng Cô My tuyệt đối không bao giờ phát chồng lên nhau.
  - [x] Hoàn thiện khung **Chữa bài 2 tầng ([`src/lib/exam-static-explanations.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/exam-static-explanations.ts))**: khi học viên đã chọn đáp án hoặc ở chế độ Xem lại, hiển thị ngay **Tầng 1 — Giải nhanh (0đ API)** đọc từ kho lời giải tĩnh / dữ liệu câu hỏi, kèm nút **`Hỏi sâu thêm Cô My`** (Tầng 2 — chỉ gọi AI khi thực sự cần đào sâu).
  - [x] Bổ sung nút **Báo lỗi câu hỏi ([`QuestionReportModal.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/exam/QuestionReportModal.tsx) + [`/api/question-reports`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/question-reports/route.ts))** ngay góc thanh điều hướng câu: 4 lý do chọn nhanh 1 chạm + ghi chú, lưu an toàn cả offline (`localStorage`) lẫn máy chủ (`data/question-reports.jsonl`).
- **Các file chính đã tạo / chỉnh sửa:**
  - `src/lib/exam-draft-storage.ts`, `src/lib/audio-coordinator.ts`, `src/lib/exam-static-explanations.ts`, `src/components/exam/QuestionReportModal.tsx`, `src/app/api/question-reports/route.ts`, `src/components/exam/InlineAnswerDock.tsx`, `src/components/exam/ExamStudio.tsx`, `src/components/ExamView.tsx`, `tests/phase11-exam-resilience-audio-report.test.ts`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `npx tsc --noEmit`: 0 lỗi · `npm run lint`: 0 lỗi, 0 cảnh báo · `npm test`: **202/202 PASS** (kiểm chứng lưu/khôi phục/xóa nháp, khóa chéo chống chồng âm thanh, và phân tầng lời giải tĩnh 0đ).
  - Test Live Playwright Desktop (`1440×900`) & Mobile (`390×844`): mở đề TOEIC LC, đổi tốc độ `0.8x / 1.0x / 1.2x`, chọn đáp án Câu 1 thấy nhãn `Đã tự lưu nháp` + thẻ `Giải nhanh · Câu 1`, bấm `Báo lỗi` gửi thật tới `/api/question-reports` (**HTTP 200**), bấm **F5 tải lại trang** thấy băng rôn *"Bài thi đang làm dở"* & hộp thoại *"Tiếp tục từ Câu X"*, bấm khôi phục giữ nguyên 100% đáp án; soi ảnh chụp màn hình: **0 lỗi console, 0 lỗi trang, 0 tràn ngang**.
- **Ghi chú bàn giao cho Đợt 12 / 30:**
  - Đợi Chủ dự án duyệt ĐẠT Đợt 11 rồi chuyển sang **Đợt 12**: Biên soạn & nạp **Full 200/200 lời giải tĩnh tiếng Việt chi tiết** (0đ API) cho bộ **`WordNest TOEIC 450–550 · Bộ 1`** (`100 câu Listening + 100 câu Reading`: đáp án đúng, dịch nghĩa ngắn, dẫn chứng trong bài/transcript, cảnh báo bẫy) kết nối thẳng vào `STATIC_EXAM_EXPLANATIONS` vừa dựng ở Đợt 11!

---

## Đợt 10 / 30 (Hoàn Tất Chương 2 — Lộ Trình WordNest v3.0) — 26/12/2026 — Nâng Cấp Phòng Luyện Speaking & Writing (24 Đề Thực Chiến, Dàn Ý, Từ Band 7.5+ & Lịch Sử Chấm)
- **Nhiệm vụ đã hoàn thành:**
  - [x] Mở rộng kho đề Phòng luyện Speaking & Writing từ 7 đề lên trọn vẹn **24 đề chuẩn thi IELTS** (`src/lib/sw-speaking-prompts.ts`, `src/lib/sw-writing-prompts.ts`, `src/lib/speaking-writing-prompts.ts`):
    - **12 đề IELTS Speaking:** 4 đề Part 1 · 4 đề Part 2 Cue Card (đủ 4 gợi ý chuẩn thi) · 4 đề Part 3 Thảo luận chuyên sâu.
    - **12 đề IELTS Writing:** 4 đề Task 1 Academic (Biểu đồ đường · Biểu đồ cột · Bảng số liệu · Quy trình tái chế) · 8 đề Task 2 phủ đủ **4 dạng luận chính thức** (*Opinion · Discussion · Advantages/Disadvantages · Problem/Solution*).
  - [x] Trang bị **Bộ công cụ tự luyện 3 thẻ** ngay dưới từng đề (trong [`SpeakingWritingStudio.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/exam/SpeakingWritingStudio.tsx)): **Dàn ý gợi ý** từng bước bằng tiếng Việt, **8 cụm từ Band 7.5+** (192 cụm toàn kho, đủ IPA/nghĩa/loa đọc & **lưu 1 chạm vào FSRS**), và **Bài mẫu Band 8.0 (ẩn mặc định)** có nút mở xem & đọc tiếng Anh.
  - [x] Chuẩn hóa **Bảng chấm 4 tiêu chí chính thức** (kèm phụ đề tiếng Việt rõ ràng), nút **Nghe Cô My nhận xét** bằng giọng Cô My (`gemini-aoede-co-my` / `hoaimy_vi`), hiển thị sửa từng câu (*gốc gạch đỏ → nâng cấp màu xanh*), và lưu bền bỉ **Lịch sử bài Speaking & Writing đã chấm (`swGradingHistory`)** vào Zustand Store & Backup Sync ([`src/types/wordnest.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/types/wordnest.ts), [`src/store/useWordNestStore.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/store/useWordNestStore.ts)) kèm nút *"Xem lại bài"* mở lại trọn vẹn nhận xét cũ.
- **Các file chính đã tạo / chỉnh sửa:**
  - `src/lib/sw-prompt-types.ts`, `src/lib/sw-speaking-prompts.ts`, `src/lib/sw-writing-prompts.ts`, `src/lib/speaking-writing-prompts.ts`, `src/components/exam/SpeakingWritingStudio.tsx`, `src/types/wordnest.ts`, `src/store/useWordNestStore.ts`, `tests/phase10-speaking-writing-studio.test.ts`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `npx tsc --noEmit`: 0 lỗi · `npm run lint`: 0 lỗi, 0 cảnh báo · `npm test`: **199/199 PASS** (kiểm chứng đủ 24 đề, 192 cụm từ Band 7.5+ chuẩn IPA/nghĩa/ví dụ, đủ 4 dạng Task 2 & Part 1–2–3).
  - Test Live Playwright Desktop (`1440×900`) & Mobile (`390×844`) + **Test Live API chấm thật (`POST /api/tutor-companion 200` trong 2.8s)**: lọc đủ 12 Speaking / 12 Writing, lưu 1 chạm 8 cụm từ vào FSRS (`Đã có đủ 8 cụm`), mở bài mẫu ẩn, gửi bài luận chấm thật trả về **Band 6.5 (4 tiêu chí + sửa câu đỏ→xanh + đoạn nâng cấp 8.0+)** và tự lưu vào tab **Lịch sử (1)**, soi ảnh chụp màn hình: **0 lỗi console, 0 lỗi trang, 0 tràn ngang**.
- **Ghi chú bàn giao cho Đợt 11 / 30 (Mở đầu Chương 3 — Kho Đề Thực Chiến Độc Quyền & Phòng Thi 10/10):**
  - Đã hoàn tất trọn vẹn **Chương 2 (Đợt 6 → Đợt 10)** — đạt 10/30 đợt (1/3 lộ trình!). Đợi Chủ dự án duyệt ĐẠT Đợt 10 rồi mở đầu **Chương 3 — Đợt 11**: Xây dựng **Phòng thi chống mất bài (tự lưu nháp từng cú bấm đáp án + khôi phục khi F5/rớt mạng)**, tối ưu **Audio di động iOS/Android** (mở khóa chạm đầu + tốc độ `0.8x / 1.0x / 1.2x` + chống phát chồng), hoàn thiện **Chữa bài 2 tầng** (lời giải tĩnh 0đ → nút hỏi sâu Cô My) và gắn nút **Báo lỗi câu hỏi** ở góc mỗi câu.

---

## Đợt 9 / 30 (Chương 2 — Lộ Trình WordNest v3.0) — 26/12/2026 — Tái Cấu Trúc Kho Nghe Video Theo Lộ Trình & Hoàn Thiện Luyện Nói Nhại (Shadowing)
- **Nhiệm vụ đã hoàn thành:**
  - [x] Xây dựng động cơ lọc & gợi ý bài nghe theo lộ trình [`src/lib/dictation-recommendations.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/dictation-recommendations.ts): kiểm tra toàn vẹn 18/18 tệp phụ đề JSON trong `public/lessons/*.json`, chuẩn hóa 3 bộ lọc thuần học tập (**Trình độ:** `A2 Mất gốc · B1–B2 Trung cấp · C1 Học thuật`; **Thời lượng:** `Ngắn ≤ 5p · Vừa 5–10p · Dài > 10p`; **Chủ đề học tập**) và dọn sạch các nhãn/bộ lọc kiểu YouTube giải trí (`Tỷ views`, `Siêu hot`, `Lượt xem YouTube`, `MrBeast`).
  - [x] Nâng cấp [`src/components/DictationView.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/DictationView.tsx): đưa khối **"Gợi ý cho lộ trình của bạn"** (3 bài nghe khớp đúng Tuần & Trình độ lộ trình đang học) lên đầu danh sách, hiển thị thanh lọc Trình độ + Thời lượng + Chủ đề trực quan ngay trên lưới bài học và thay nhãn lượt xem trên ảnh video bằng nhãn **`Phù hợp lộ trình`**.
  - [x] Tinh chỉnh [`src/components/ShadowingPanel.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/ShadowingPanel.tsx) tối ưu cho Điện thoại & Cô My: bổ sung thanh nhịp 3 bước (**1. Nghe mẫu → 2. Nói theo → 3. So sánh & Sửa**), mở rộng nút bấm vừa ngón cái (`min-h-[40px]`, nút *Ghi âm nói theo* tràn ngang ở màn nhỏ), cho phép chạm trực tiếp vào từng từ đỏ gạch chân để nghe đọc chậm `0.8x`, và chuẩn hóa giọng đọc nhận xét về đúng **Cô My (`gemini-aoede-co-my` / `hoaimy_vi`)**.
- **Các file chính đã tạo / chỉnh sửa:**
  - `src/lib/dictation-recommendations.ts`, `src/components/DictationView.tsx`, `src/components/ShadowingPanel.tsx`, `tests/phase9-dictation-roadmap-and-filters.test.ts`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `npx tsc --noEmit`: 0 lỗi · `npm run lint`: 0 lỗi, 0 cảnh báo · `npm test`: **197/197 PASS** (xác nhận đủ 18/18 tệp JSON phụ đề nguyên vẹn, 0 nhãn giải trí câu view, bộ lọc thời lượng & gợi ý lộ trình chuẩn xác).
  - Test Live Playwright Desktop (`1440×900`) & Mobile (`390×844`): xác nhận kệ *"Gợi ý cho lộ trình của bạn"* hiện đủ 3 bài khớp lộ trình, lọc `Ngắn (≤ 5p)` ra 4 bài, mở bài nghe & bật khung Shadowing hiển thị thoáng 3 bước trên cả máy tính và điện thoại `390px`: **0 lỗi console, 0 lỗi trang, 0 tràn ngang**.
- **Ghi chú bàn giao cho Đợt 10 / 30 (Khép lại Chương 2):**
  - Đợi Chủ dự án duyệt ĐẠT Đợt 9 rồi chuyển sang **Đợt 10**: Mở rộng **Phòng luyện Speaking & Writing (`SpeakingWritingStudio.tsx`)** lên **24 đề chuẩn thi** (12 Speaking + 12 Writing) kèm Dàn ý gợi ý, cụm từ Band 7.5+ lưu 1 chạm vào FSRS, Bài mẫu ẩn mặc định, bảng chấm 4 tiêu chí chính thức và Lịch sử bài đã chấm.

---

## Đợt 8 / 30 (Chương 2 — Lộ Trình WordNest v3.0) — 26/12/2026 — 400 Từ IELTS Academic (8 Bộ) & Nối Mạch 2 Chiều Lộ Trình ⇄ Từ Vựng ⇄ Đề Thi
- **Nhiệm vụ đã hoàn thành:**
  - [x] Biên soạn & nạp trọn vẹn **8 bộ từ IELTS Academic Band 6.5–8.5 (`ielts-01` → `ielts-08`, mỗi bộ 50 từ = 400 từ độc nhất)**: *Giáo dục & Nghiên cứu · Môi trường & Khí hậu · Đô thị hóa & Quy hoạch · Công nghệ & AI · Y tế & Đời sống · Kinh tế & Xã hội · Văn hóa & Truyền thông · Từ nối & Cụm lập luận Writing/Speaking Band 7.5+*.
  - [x] Đăng ký `CURATED_IELTS_DECKS` vào [`src/lib/vocab-deck-catalog.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/vocab-deck-catalog.ts), nâng tổng Kho Bộ Từ Vựng Sẵn lên **44 bộ · 2.075 từ chuẩn hóa** (trong đó toàn bộ **40 bộ JSON = 2.000 từ/cụm tuyệt đối 0 trùng lặp chéo**, 100% có IPA `/.../`, nghĩa tiếng Việt sát ngữ cảnh & câu ví dụ).
  - [x] **Nối mạch 2 chiều Lộ trình ⇄ Kho Từ Vựng:**
    - Cập nhật toàn bộ **34 tuần của 5 lộ trình học** trong [`src/lib/study-roadmaps.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/study-roadmaps.ts) trỏ thẳng vào đúng bộ từ 50 từ tương ứng (`daily-*`, `toeic-*`, `phrasal-*`, `ielts-*`).
    - Trong [`src/components/RoadmapStepperCard.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/RoadmapStepperCard.tsx): bấm mục **`1. Từ vựng`** của bất kỳ tuần nào sẽ tải & nạp 1 chạm `+15 từ` vào đúng thư mục FSRS của tuần đó, kèm hiển thị trực tiếp tỷ lệ `X/50` đã nạp.
    - Ở chiều ngược lại trong [`src/components/VocabDeckLibrary.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/VocabDeckLibrary.tsx): tự ghim bộ từ của tuần đang học lên đầu danh sách kèm nhãn **`Gợi ý Tuần X`** (viền nâu nổi bật) và gắn nhãn xanh **`Lộ trình Tuần X`** cho các bộ thuộc lộ trình đang theo.
  - [x] **Nối mạch Sổ từ ⇄ Ôn nhanh trước khi thi (`ExamWarmupModal.tsx`):** bổ sung thanh **`Độ phủ Sổ từ của bạn: X/N đã có · Y từ đã thuộc`**, tự phân biệt 3 trạng thái trên từng thẻ từ (**`Đã thuộc`** màu xanh ngọc · **`Đã có trong Sổ từ`** màu nâu ấm · **`Lưu Sổ từ`**), và nút lưu thông minh chỉ nạp thêm số từ còn thiếu.
- **Các file chính đã tạo / chỉnh sửa:**
  - `public/vocab-decks/ielts-01-education.json` → `ielts-08-academic-linking.json` (8 tệp · 400 từ)
  - `src/lib/vocab-deck-catalog.ts`, `src/lib/study-roadmaps.ts`, `src/components/RoadmapStepperCard.tsx`, `src/components/VocabDeckLibrary.tsx`, `src/components/exam/ExamWarmupModal.tsx`, `tests/phase8-ielts-and-roadmap-links.test.ts`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `npx tsc --noEmit`: 0 lỗi · `npm run lint`: 0 lỗi, 0 cảnh báo · `npm test`: **195/195 PASS** (kiểm chứng đủ 40 bộ JSON = 2.000 từ duy nhất 0 trùng lặp, đủ 34/34 tuần lộ trình nối đúng bộ JSON, kiểm chứng phân loại `mastered`/`in_book`/`new`).
  - Test Live Playwright Desktop (`1440×900`) & Mobile (`390×844`): đổi sang lộ trình IELTS 6.5+, bấm nạp 1 chạm từ Tuần 1, sang Kho bộ từ thấy `2.075 từ chuẩn hóa`, `IELTS Academic (420)`, thẻ đầu gắn nhãn `Gợi ý Tuần 1` & `15/50 từ`, mở bảng Ôn nhanh trước khi thi thấy thanh Độ phủ Sổ từ & nhãn `Đã có trong Sổ từ`, soi ảnh chụp màn hình: **0 lỗi console, 0 lỗi trang, 0 tràn ngang**.
- **Ghi chú bàn giao cho Đợt 9 / 30:**
  - Đợi Chủ dự án duyệt ĐẠT Đợt 8 rồi chuyển sang **Đợt 9**: Tái cấu trúc **Kho Nghe Video (`DictationView.tsx`)** theo Trình độ & Thời lượng (`3–5p · 5–10p · >10p`), gỡ bỏ các bộ lọc kiểu YouTube giải trí gây phân tâm, đưa mục **"Gợi ý cho lộ trình của bạn"** lên đầu, và hoàn thiện giao diện **Nói Nhại (`ShadowingPanel.tsx`)** trên điện thoại.

---

## Đợt 7 / 30 (Chương 2 — Lộ Trình WordNest v3.0) — 26/12/2026 — 700 Từ TOEIC Cốt Lõi (14 Bộ) & 300 Cụm Động Từ / Collocations (6 Bộ)
- **Nhiệm vụ đã hoàn thành:**
  - [x] Biên soạn & nạp trọn vẹn **14 bộ từ TOEIC Cốt lõi (`toeic-01` → `toeic-14`, mỗi bộ 50 từ = 700 từ độc nhất)**: chia làm **4 bộ phân tầng theo mục tiêu điểm** (*450–550 · 600–700 · 750–850 · 850–990*) và **10 bộ chuyên sâu theo chủ đề công sở** (*Văn phòng & Hành chính · Nhân sự & Tuyển dụng · Hợp đồng & Pháp lý · Tài chính & Kế toán · Kho vận & Giao hàng · Khách sạn & Sự kiện · Sản xuất & Kỹ thuật · Marketing & Bán hàng · Chăm sóc khách hàng · Hội nghị & Công tác*).
  - [x] Biên soạn & nạp trọn vẹn **6 bộ Cụm Động Từ & Collocations hay bẫy thi (`phrasal-01` → `phrasal-06`, mỗi bộ 50 cụm = 300 cụm độc nhất)**: *Cụm động từ Công sở · Giao tiếp & Thảo luận · Hành động & Xử lý sự cố · Cụm động-danh từ kinh điển TOEIC · Cụm từ Kinh doanh chuẩn bản xứ · Cụm giới từ & từ nối bẫy Part 5*.
  - [x] Đăng ký toàn bộ 20 bộ mới vào mục lục lazy-load [`src/lib/vocab-deck-catalog.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/vocab-deck-catalog.ts) (nâng tổng kho bộ từ có sẵn lên **36 bộ · 1.675 từ chuẩn hóa**, trong đó toàn bộ **32 bộ JSON = 1.600 từ/cụm tuyệt đối 0 trùng lặp chéo**), đồng thời tinh chỉnh lưới thẻ `items-start` & tự ẩn nhãn trùng trong [`src/components/VocabDeckLibrary.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/VocabDeckLibrary.tsx).
- **Các file chính đã tạo / chỉnh sửa:**
  - `public/vocab-decks/toeic-01-level-450.json` → `toeic-14-meetings-travel.json` (14 tệp · 700 từ)
  - `public/vocab-decks/phrasal-01-workplace.json` → `phrasal-06-preposition-traps.json` (6 tệp · 300 cụm)
  - `src/lib/vocab-deck-catalog.ts`, `src/components/VocabDeckLibrary.tsx`, `tests/phase7-toeic-phrasal-decks.test.ts`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `npx tsc --noEmit`: 0 lỗi · `npm run lint`: 0 lỗi, 0 cảnh báo · `npm test`: **193/193 PASS** (kiểm chứng đủ 700 từ TOEIC + 300 cụm Phrasal/Collocations, 1.600 mục JSON 0 trùng lặp, 100% IPA `/.../` và ví dụ hợp lệ).
  - Test Live Playwright Desktop (`1440×900`) & Mobile (`390×844`): xác nhận tổng `1.675 từ chuẩn hóa`, kệ `TOEIC Cốt lõi (720)` (15 bộ) & `Cụm Động Từ (315)` (7 bộ), bấm mở xem 50 từ lazy-load, nạp `+15 từ` cập nhật đúng `15/50 từ`, tìm kiếm `hợp đồng`, soi ảnh chụp màn hình: **0 lỗi console, 0 lỗi trang, 0 tràn ngang**.
- **Ghi chú bàn giao cho Đợt 8 / 30:**
  - Đợi Chủ dự án duyệt ĐẠT Đợt 7 rồi chuyển sang **Đợt 8**: Biên soạn & nạp thêm **400 từ IELTS Academic cốt lõi (8 bộ × 50 từ)** để chạm mốc **2.075 từ chuẩn hóa** + tạo liên kết 2 chiều trực tiếp giữa **Lộ trình từng tuần ↔ Bộ từ đề xuất ↔ Bảng Ôn nhanh trước khi thi (`ExamWarmupModal`)**.

---

## Đợt 6 / 30 (Mở Đầu Chương 2 — Lộ Trình WordNest v3.0) — 26/12/2026 — Giao Diện Kho Bộ Từ Vựng Sẵn (`VocabDeckLibrary`) & 600 Từ Mất Gốc / Giao Tiếp
- **Nhiệm vụ đã hoàn thành:**
  - [x] Thiết kế kiến trúc **tải bộ từ theo nhu cầu (Lazy-load JSON tại `public/vocab-decks/*.json`)** qua mục lục [`src/lib/vocab-deck-catalog.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/vocab-deck-catalog.ts) để kho từ lớn (tiến tới 2.000+ từ) không làm nặng tốc độ tải trang ban đầu.
  - [x] Biên soạn & nạp trọn vẹn **12 bộ từ Kệ Mất gốc & Giao tiếp thực tế (`daily-01` → `daily-12`, mỗi bộ đúng 50 từ = 600 từ độc nhất, 0 trùng lặp)**: *Đời sống hằng ngày, Ăn uống, Du lịch & Hỏi đường, Gia đình & Bạn bè, Cảm xúc & Tính cách, Mua sắm & Tiền bạc, Sức khỏe & Khám bệnh, Học tập & Công việc, Nhà cửa & Phòng trọ, Công nghệ & Internet, Thời gian & Thiên nhiên, Cụm giao tiếp tự nhiên* — 100% có phiên âm IPA, nghĩa tiếng Việt sát ngữ cảnh, ví dụ thực tế và phân loại từ.
  - [x] Xây dựng giao diện **Kho Bộ Từ Vựng Sẵn (`src/components/VocabDeckLibrary.tsx`)** gắn vào Trung tâm Từ vựng (`VocabHubView.tsx`): bộ lọc 5 kệ kèm đếm số từ, ô tìm nhanh chủ đề/từ khóa, thanh tiến độ `X/50 từ đã có`, xem trước 50 từ kèm nút loa phát âm từng từ + nhãn xanh `Đã có`, và nút nạp thông minh **`+15 từ`** (chia nhỏ học đỡ ngợp) bên cạnh **`+ Nạp cả bộ`** (tự lọc trùng, tự chia thư mục vào FSRS v5 qua action `importCuratedDeck` trong `useWordNestStore.ts`).
- **Các file chính đã tạo / chỉnh sửa:**
  - `public/vocab-decks/daily-01-essentials.json` → `daily-12-natural-speaking.json` (12 tệp · 600 từ)
  - `src/lib/vocab-deck-catalog.ts`, `src/components/VocabDeckLibrary.tsx`, `src/components/VocabHubView.tsx`, `src/store/useWordNestStore.ts`, `tests/phase6-vocab-deck-library.test.ts`, `tests/phase2-nav-and-vocab-hub.test.ts`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `npx tsc --noEmit`: 0 lỗi · `npm run lint`: 0 lỗi, 0 cảnh báo · `npm test`: **191/191 PASS** (kiểm chứng đủ 600 từ duy nhất, 0 trùng lặp, 100% IPA hợp lệ).
  - Test Live Playwright Desktop (`1440×900`) & Mobile (`390×844`): duyệt 12 bộ từ 600 từ, lọc kệ Giao tiếp, mở danh sách tải lười 50 từ, bấm `+15 từ` cập nhật đúng `15/50 từ` & badge `15` trên menu, tìm kiếm tức thì `công nghệ`, soi ảnh chụp màn hình: **0 lỗi console, 0 lỗi trang, 0 tràn ngang**.
- **Ghi chú bàn giao cho Đợt 7 / 30:**
  - Đợi Chủ dự án duyệt ĐẠT Đợt 6 rồi chuyển sang **Đợt 7**: Biên soạn & nạp thêm **1.000 từ mới** gồm **700 từ TOEIC Cốt lõi** (chia theo 4 mức điểm & 7 chủ đề công sở) và **300 Cụm Động Từ / Collocations hay bẫy thi** dưới dạng lazy-load JSON.

---

## Đợt 5 / 30 (Hoàn Tất Chương 1 — Lộ Trình WordNest v3.0) — 26/12/2026 — Động Cơ Lộ Trình 30/60/90 Ngày & Bàn Học "Nhiệm Vụ Hôm Nay"
- **Nhiệm vụ đã hoàn thành:**
  - [x] Xây dựng động cơ **5 Lộ Trình Học Chuẩn (`src/lib/study-roadmaps.ts`)** chi tiết theo từng Tuần & Chặng (*Lấy lại gốc 4 tuần · TOEIC 550+ 6 tuần · TOEIC 750+ 8 tuần · TOEIC 900+ 8 tuần · IELTS 6.5+ 8 tuần*), mỗi tuần đều gắn rõ 3 trọng tâm (*Từ vựng · Luyện đề · Nghe video*) và cột mốc kết quả đạt được.
  - [x] Nâng cấp Trang chủ (`src/components/HomeView.tsx`) thành **Bàn Học "Nhiệm Vụ Hôm Nay"**: tự chia đúng **3 nhiệm vụ nhỏ mỗi ngày** theo quỹ thời gian (`15 / 30 / 45 phút`), tự động tích xanh khi học viên thực sự ôn thẻ FSRS, nộp bài thi hoặc nghe chép video (và hỗ trợ tự đánh dấu hoàn thành).
  - [x] Xây dựng **Bản Đồ Lộ Trình Bậc Thang Trực Quan (`src/components/RoadmapStepperCard.tsx`)** dễ đọc mượt trên cả Máy tính & Điện thoại: đổi qua lại 5 lộ trình trong 1 chạm, xem rõ *Tuần đã qua · Đang học · Sắp tới*, bấm nhảy thẳng vào bài học từng tuần và bấm *"Xong Tuần X"* để tự mở khóa tuần kế tiếp (tích hợp cả trên Trang chủ lẫn thẻ Lộ trình trong `ExamView.tsx`).
  - [x] Hiển thị biểu tượng **Khiên bảo vệ chuỗi (`Streak Freeze`)** gọn đẹp cạnh chuỗi ngày học và đồng bộ toàn bộ `roadmapProgress` vào Store & Backup Sync (`useWordNestStore.ts`).
- **Các file chính đã tạo / chỉnh sửa:**
  - `src/lib/study-roadmaps.ts`, `src/components/RoadmapStepperCard.tsx`, `src/components/HomeView.tsx`, `src/components/ExamView.tsx`, `src/store/useWordNestStore.ts`, `src/types/wordnest.ts`, `tests/phase5-study-roadmap.test.ts`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `npx tsc --noEmit`: 0 lỗi · `npm run lint`: 0 lỗi, 0 cảnh báo · `npm test`: **190/190 PASS**.
  - Test Live Playwright Desktop (`1440×900`) & Mobile (`390×844`): xác nhận thẻ Nhiệm vụ hôm nay (0/3 → 3/3 đạt 100%), đổi lộ trình sang IELTS 6.5+, bấm hoàn thành Tuần 1 tự mở khóa Tuần 2 (1/8 tuần), soi ảnh chụp màn hình: **0 lỗi console, 0 lỗi trang, 0 tràn ngang**.
- **Ghi chú bàn giao cho Đợt 6 / 30 (Mở đầu Chương 2 — Kho 2.000+ Từ Vựng Sẵn):**
  - Đã hoàn tất trọn vẹn **Chương 1 (Đợt 1 → Đợt 5)**. Đợi Chủ dự án duyệt ĐẠT Đợt 5 rồi bắt đầu **Đợt 6**: Xây giao diện **Kho Bộ Từ Vựng Sẵn nâng cao (`VocabDeckLibrary`)** có bộ lọc theo mục tiêu/trình độ + Nạp **600 từ Kệ Mất gốc & Giao tiếp thực tế** (12 bộ × 50 từ, đủ IPA, nghĩa, ví dụ, nghe phát âm & nạp 1 chạm vào FSRS).

---

## Đợt 4 / 30 (Lộ Trình Hoàn Thiện WordNest v3.0) — 26/12/2026 — Hướng Dẫn Chỉ Tay Tại Chỗ (Spotlight Tour), Nút `? Trợ Giúp` & Checklist 5 Bước
- **Nhiệm vụ đã hoàn thành:**
  - [x] Xây dựng hệ thống **Hướng dẫn chỉ tay tại chỗ (`src/components/GuidedTourOverlay.tsx` & `src/lib/guided-tour.ts`)** phủ đủ 4 không gian học chính (*Hôm nay · Từ vựng · Luyện đề · Nghe video*): tự chiếu sáng đúng khu vực cần bấm (Spotlight), tự né mép trên cả máy tính & điện thoại (tự nhận diện thanh trái Desktop vs thanh đáy Mobile), hỗ trợ phím `← / → / Enter / Esc`.
  - [x] Xây dựng bảng **Hướng dẫn nhanh (`src/components/QuickHelpModal.tsx`)** gắn trực tiếp vào nút **`?`** luôn sẵn trên thanh trái Desktop và thanh đầu Mobile (`AppShell.tsx`): cho phép chạy lại hướng dẫn chỉ tay của đúng màn hình đang đứng, mở lại bài test đầu vào 3 phút, và xem 4 mẹo học cốt lõi dạng đóng/mở.
  - [x] Xây dựng thẻ **Checklist "5 bước làm quen WordNest" (`src/components/StarterChecklistCard.tsx`)** gắn lên Trang chủ (`HomeView.tsx`): tự động đọc tiến độ thật từ Store (test đầu vào, nạp bộ từ, ôn ít nhất 3 thẻ, thử 1 bài luyện đề, nghe chép 1 câu video), tự tích xanh từng bước, có nút *"Chỉ tay 30s"* và nút ẩn gọn bất cứ lúc nào.
  - [x] Lưu trạng thái `seenTours` và `starterChecklistDismissed` vào Store (`useWordNestStore.ts`).
- **Các file chính đã tạo / chỉnh sửa:**
  - `src/lib/guided-tour.ts`, `src/components/GuidedTourOverlay.tsx`, `src/components/QuickHelpModal.tsx`, `src/components/StarterChecklistCard.tsx`, `src/components/AppShell.tsx`, `src/components/HomeView.tsx`, `src/store/useWordNestStore.ts`, `tests/phase4-guided-tour.test.ts`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `npx tsc --noEmit`: 0 lỗi · `npm run lint`: 0 lỗi, 0 cảnh báo · `npm test`: **188/188 PASS**.
  - Test Live Playwright Desktop (`1440×900`) & Mobile (`390×844`): xác nhận thẻ Checklist 5 bước, mở bảng Hướng dẫn nhanh qua nút `?`, chạy hết 4 bước Spotlight Tour (khung giải thích luôn nằm gọn 100% trong màn hình, tự chiếu sáng đúng thanh trái Desktop & thanh đáy Mobile), soi trực tiếp ảnh chụp màn hình: **0 lỗi console, 0 lỗi trang, 0 tràn ngang**.
- **Ghi chú bàn giao cho Đợt 5 / 30:**
  - Đợi Chủ dự án duyệt ĐẠT Đợt 4 rồi chuyển sang **Đợt 5 (khép lại Chương 1)**: Xây dựng **Động Cơ Lộ Trình Học Cá Nhân 30/60/90 Ngày** (5 lộ trình chuẩn chia theo từng Tuần) + nâng cấp Trang chủ thành **Bàn Học "Nhiệm Vụ Hôm Nay"** (3 việc nhỏ/ngày tự cập nhật) + **Bản đồ Lộ trình Bậc thang trực quan** + **Cứu chuỗi Streak Freeze**.

---

## Đợt 3 / 30 (Lộ Trình Hoàn Thiện WordNest v3.0) — 26/12/2026 — Bài Kiểm Tra Đầu Vào Nhanh 3 Phút & Onboarding Cá Nhân Hóa
- **Nhiệm vụ đã hoàn thành:**
  - [x] Xây dựng động cơ **Bài Kiểm Tra Đầu Vào Nhanh 3 Phút (`src/lib/placement-test.ts`)** gồm 10 câu hỏi thực chiến phân tầng từ A2 → C1 chia đủ 3 mảng (**3 câu Nghe phản xạ** có nút nghe chuẩn + nghe chậm 0.8x, **4 câu Từ vựng ngữ cảnh**, **3 câu Ngữ pháp & bẫy đề**), kèm bộ chấm điểm tự động ước lượng CEFR / TOEIC–IELTS và chỉ rõ kỹ năng cần bù trước.
  - [x] Nâng cấp [`OnboardingWizard.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/OnboardingWizard.tsx) thành luồng 3 bước mượt mà: Chọn mục tiêu (5 lộ trình chuẩn) + Quỹ thời gian mỗi ngày (`15 / 30 / 45 phút`) → Làm bài test 3 phút (hoặc bỏ qua nếu đã biết trình độ) → Phiếu kết quả phân tích 3 kỹ năng + Lộ trình đề xuất + Bộ từ khởi đầu tự tick sẵn.
  - [x] Lưu đồng bộ hồ sơ đầu vào (`placementProfile`, `studyGoalTrack`, `dailyMinutes`) vào Zustand Store & Backup Sync (`src/types/wordnest.ts`, `src/store/useWordNestStore.ts`).
  - [x] Gắn dải mời làm bài kiểm tra đầu vào (hoặc tóm tắt kết quả sau khi làm xong) lên Trang chủ (`HomeView.tsx`) và thẻ kết quả đầu vào kèm nút *"Đo lại trình độ (3 phút)"* vào trang Tiến độ (`ProgressView.tsx`).
- **Các file chính đã tạo / chỉnh sửa:**
  - `src/lib/placement-test.ts`, `src/types/wordnest.ts`, `src/store/useWordNestStore.ts`, `src/components/OnboardingWizard.tsx`, `src/components/AppShell.tsx`, `src/components/HomeView.tsx`, `src/components/ProgressView.tsx`, `tests/phase3-placement-test.test.ts`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `npx tsc --noEmit`: 0 lỗi · `npm run lint`: 0 lỗi, 0 cảnh báo · `npm test`: **186/186 PASS**.
  - Test Live Playwright Desktop (`1440×900`) & Mobile (`390×844`): bấm mở test từ Trang chủ → làm trọn vẹn 10 câu → hiện kết quả 8/10 + 3 thanh kỹ năng + gợi ý lộ trình & bộ từ → lưu xong hiện dải tóm tắt trên Trang chủ & thẻ kết quả trong Tiến độ, soi ảnh chụp màn hình: **0 lỗi console, 0 lỗi trang, 0 tràn ngang**.
- **Ghi chú bàn giao cho Đợt 4 / 30:**
  - Đợi Chủ dự án duyệt ĐẠT Đợt 3 rồi chuyển sang **Đợt 4**: Xây dựng **Hướng Dẫn Chỉ Tay Tại Chỗ (Interactive Spotlight Tour)** cho 4 màn hình chính + Nút `? Hướng dẫn nhanh` luôn sẵn ở góc trên + Thẻ **Checklist "5 bước làm quen WordNest"** trên Trang chủ.

---

## Đợt 2 / 30 (Lộ Trình Hoàn Thiện WordNest v3.0) — 26/12/2026 — Tái Cấu Trúc 5 Mục Điều Hướng & Trung Tâm Từ Vựng Hợp Nhất
- **Nhiệm vụ đã hoàn thành:**
  - [x] Thu gọn thanh điều hướng trái trên Máy tính (`src/components/AppShell.tsx`) từ **10 mục dàn trải** xuống đúng **5 mục cốt lõi siêu gọn** kèm mô tả ngắn rõ ý: **`Hôm nay`** · **`Từ vựng`** · **`Luyện đề`** · **`Nghe video`** · **`Tiến độ`**.
  - [x] Đồng bộ 1-1 thanh điều hướng đáy trên Điện thoại đúng **5 mục** vừa ngón cái (kèm chấm đếm số thẻ đến hạn trên `Từ vựng`), gỡ bỏ nút trùng thừa trên thanh đầu di động và thanh chuyển phụ chồng chéo cũ.
  - [x] Xây dựng **Trung tâm Từ vựng hợp nhất (`src/components/VocabHubView.tsx`)** gom trọn 6 mảng từ vựng rời rạc trước đây về một mái nhà với 4 thẻ gạch chân gọn mắt (*Ôn hôm nay / Bộ từ có sẵn / Sổ từ của tôi / Luyện nhanh gồm Trắc nghiệm · Chính tả · Trò chơi*) và nút `+ Thêm từ mới` ở góc phải.
  - [x] Mở khóa ngay mục **Bộ từ có sẵn** trong Trung tâm Từ vựng: cho phép xem trước danh sách từ, bấm nghe phát âm từng từ và nạp trọn bộ vào sổ ôn FSRS chỉ trong 1 chạm (tự lọc trùng, tự chia thư mục), nối thẳng từ nút *"Chọn bộ từ khởi đầu"* trên Trang chủ & Trạng thái trống.
  - [x] Đồng bộ bảng tìm nhanh `Ctrl+K` (`CommandPalette.tsx`) theo tên gọi 5 mục mới và giữ tương thích 100% với mọi đường dẫn cũ (`/?tab=flashcard`, `quiz`, `spelling`, `game`, `wordlist`, `add`).
- **Các file chính đã tạo / chỉnh sửa:**
  - `src/components/VocabHubView.tsx`, `src/components/AppShell.tsx`, `src/components/EmptyVocabState.tsx`, `src/components/HomeView.tsx`, `src/components/CommandPalette.tsx`, `tests/phase2-nav-and-vocab-hub.test.ts`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `npx tsc --noEmit`: 0 lỗi · `npm run lint`: 0 lỗi, 0 cảnh báo · `npm test`: **184/184 PASS**.
  - Test Live Playwright Desktop (`1440×900`) & Mobile (`390×844`): xác nhận đúng 5 mục điều hướng, chuyển mượt toàn bộ phân khu trong Trung tâm Từ vựng (Ôn hôm nay, Bộ từ có sẵn, Nạp bộ 20 từ 1 chạm, Sổ từ, Luyện nhanh Trắc nghiệm/Chính tả/Trò chơi, Thêm từ mới), soi trực tiếp ảnh chụp màn hình: **0 lỗi console, 0 lỗi trang, 0 tràn ngang**.
- **Ghi chú bàn giao cho Đợt 3 / 30:**
  - Đợi Chủ dự án duyệt ĐẠT Đợt 2 rồi chuyển sang **Đợt 3**: Xây dựng **Bài Kiểm Tra Đầu Vào Nhanh 3 Phút** (10 câu Nghe–Từ–Ngữ pháp tự chấm trình độ A1–C1 / TOEIC–IELTS) & nâng cấp luồng chào mừng `OnboardingWizard` cá nhân hóa.

---

## Đợt 1 / 30 (Lộ Trình Hoàn Thiện WordNest v3.0) — 26/12/2026 — Dọn Sạch Dữ Liệu Giả & Chuẩn Hóa Thương Hiệu Gốc
- **Nhiệm vụ đã hoàn thành:**
  - [x] Gỡ bỏ hoàn toàn 15 từ mặc định giả có sẵn tiến độ ảo (`serendipity`, `ephemeral`, `seen: 12`, `mastery: 3`...) trong `src/store/useWordNestStore.ts` để tài khoản mới bắt đầu sạch sẽ từ `0 từ`, kèm cơ chế tự dọn sạch nếu tài khoản cũ chưa học gì mà vẫn dính 15 từ mẫu cũ.
  - [x] Chuẩn hóa toàn bộ nhận diện thương hiệu WordNest gốc — xóa sạch tên đối thủ cũ (`DOL` / `chuẩn DOL` / `Supabase Sync`) khỏi `src/app/layout.tsx`, `public/manifest.json`, `package.json`, `src/components/CommandPalette.tsx`, `src/components/dictation/AudioUploadModal.tsx`, và thay ví dụ gợi ý trong `src/components/AddWordView.tsx` bằng từ thực tế (`deadline`).
  - [x] Tạo khung trạng thái trống thân thiện dùng chung (`src/components/EmptyVocabState.tsx`) và tích hợp đồng bộ vào Trang chủ (`HomeView.tsx`), Sổ từ (`WordlistView.tsx`), Thẻ lật (`FlashcardView.tsx`), Trắc nghiệm (`QuizView.tsx`) và Chính tả (`SpellingView.tsx`) với 2 nút rõ ràng: **Chọn bộ từ khởi đầu** và **Tự thêm từ mới**.
  - [x] Đồng bộ màu nền PWA/Theme Light (`#F5F0E6`) & kiểm chứng độ tương phản cả Chế độ Sáng và Chế độ Tối; lưu bản Kế hoạch 30 Đợt đã duyệt vào `docs/launch-playbook/ROADMAP_30_PHASES.md`.
- **Các file chính đã tạo / chỉnh sửa:**
  - `src/store/useWordNestStore.ts`, `src/components/EmptyVocabState.tsx`, `src/components/HomeView.tsx`, `src/components/WordlistView.tsx`, `src/components/FlashcardView.tsx`, `src/components/QuizView.tsx`, `src/components/SpellingView.tsx`, `src/components/AppShell.tsx`, `src/components/CommandPalette.tsx`, `src/components/AddWordView.tsx`, `src/components/dictation/AudioUploadModal.tsx`
  - `src/app/layout.tsx`, `public/manifest.json`, `package.json`, `tests/phase1-brand-clean-state.test.ts`, `docs/launch-playbook/ROADMAP_30_PHASES.md`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `npx tsc --noEmit`: 0 lỗi · `npm run lint`: 0 lỗi, 0 cảnh báo · `npm test`: **182/182 PASS** · `npm run build`: **PASS 100%**.
  - Test Live Playwright Desktop (`1440×900`) & Mobile (`390×844`) ở tài khoản sạch 0 từ (cả Chế độ Sáng & Tối, Trang chủ, Flashcard, Sổ từ, Trắc nghiệm, Chính tả, mở modal bộ từ khởi đầu, `/manifest.json`): **PASS 100%**, 0 lỗi console, 0 lỗi trang, 0 tràn ngang, đã soi trực tiếp ảnh chụp màn hình.
- **Ghi chú bàn giao cho Đợt 2 / 30:**
  - Đợi Chủ dự án duyệt ĐẠT Đợt 1 rồi chuyển sang **Đợt 2**: Tái cấu trúc Thanh Điều Hướng từ 10 mục xuống đúng **5 mục cốt lõi** (`Hôm nay` · `Từ vựng` · `Luyện đề` · `Nghe video` · `Tiến độ`) + **Trung tâm Từ vựng hợp nhất (`VocabHubView`)** + Thanh đáy điện thoại chuẩn 1 tay.

---

## Phiên Tinh Chỉnh App #3 — 26/12/2026 — Đại Tu Toàn Diện Giao Diện 3 Đợt (Học Viên · Trang Giới Thiệu · Cổng Admin)
- **Nhiệm vụ đã hoàn thành (trọn gói cả 3 đợt):**
  - [x] **Đợt 1 (Không gian Học viên & Dọn sạch yếu tố kỹ thuật):** Thiết kế lại Bàn học Trang chủ (`HomeView.tsx`) 2 cột thoáng mắt, thanh điều hướng (`AppShell.tsx`) tiếng Việt đời thường, đại tu toàn bộ bố cục **Luyện đề (`ExamView.tsx`)** gọn từ 5 thanh công cụ rối mắt xuống còn 1 tiêu đề + 4 tab gạch chân + 1 hàng lọc gọn + thẻ đề sạch 1 nút chính (`Sổ lỗi & Lịch sử` tách sang tab riêng). Gỡ sạch toàn bộ mục xuất/nhập JSON, Supabase, Ollama, Vault AES-256 khỏi giao diện học viên (`ProgressView.tsx`, `WordlistView.tsx`, `AntigravityConnectionModal.tsx`), chỉ giữ ô **Khóa Gemini cá nhân (Tùy chọn)**.
  - [x] **Đợt 2 (Bộ trang Giới thiệu · Bảng giá · Hướng dẫn · Đăng nhập mới):** Xây dựng trang `/gioi-thieu` (có khung làm thử đề tương tác bấm A/B/C/D trực tiếp + FAQ đóng mở + hiệu ứng cuộn mượt 60fps), trang `/bang-gia` (4 gói minh bạch + nút gạt 1 tháng / 3 tháng), trang `/huong-dan` (hướng dẫn 3 phút + cách gắn khóa Gemini cá nhân trong 60 giây), nâng cấp màn hình đăng nhập `LoginGate.tsx` 2 cột thoáng mắt, và thêm lối tắt `Giới thiệu · Bảng giá · Hướng dẫn` ở đáy thanh trái ứng dụng.
  - [x] **Đợt 3 (Cổng Quản trị Admin):** Đại tu `AdminPortalShell.tsx` theo ngôn ngữ vận hành tiếng Việt đời thường cho chủ dự án (3 nhóm menu rõ ràng, 4 thẻ chỉ số gọn, bảng trạng thái vận hành 3 mục + thao tác nhanh + danh sách học viên sạch chữ kỹ thuật; giữ nguyên công cụ JSON/Database & bảo mật 2FA trong khu vực Kỹ thuật & Bảo mật).
  - [x] **Giữ nguyên bản sắc Theme WordNest gốc + nâng độ dễ nhìn:** Giữ nguyên logo nâu sách–lá gốc, nền kem ấm `#F5F0E6`, chữ nâu đậm `#231D18`, thẻ trắng sạch `#FFFFFF` đổ bóng nhẹ tách lớp rõ nét và nhấn màu nâu gỗ `#8B6F47` (gỡ bỏ toàn bộ màu xanh lá/vàng/xanh dương lộn xộn trước đây).
- **Kết quả tự kiểm chứng (Self-Test):**
  - `npx tsc --noEmit`: 0 lỗi · `npm run lint`: 0 lỗi, 0 cảnh báo · `npm test`: **179/179 PASS** · `npm run build`: **PASS 100%**.
  - Test Live Playwright Desktop (`1440×900`) & Mobile (`390×844`) trên 11 màn hình (`/gioi-thieu`, `/bang-gia`, `/huong-dan`, `/`, `/?tab=exam`, Cổng Admin): **0 lỗi console, 0 lỗi trang, 0 tràn ngang, đã soi ảnh chụp thực tế toàn bộ**.
- **Ghi chú cho phiên kế tiếp:**
  - Server local không đăng nhập vẫn chạy bằng: `WORDNEST_AUTH_MODE=local_file WORDNEST_D1_WORKER_URL="" WORDNEST_D1_API_SECRET="" WORDNEST_CLOUD_URL="" WORDNEST_DEV_AUTO_LOGIN=1 npm run dev`.
  - Đã commit & push toàn bộ lên `origin main`.

---

## Phiên Tinh Chỉnh App #2 — 25/12/2026 (Khuya) — Sửa Cô My Hết Lặp & Khóa Quy Chuẩn Gen Đề Cho Mọi Phiên Sau
- **Nhiệm vụ đã hoàn thành:**
  - [x] Sửa triệt để lỗi Cô My lặp lại bài giải cũ & câu sáo rỗng Part 1 khi học viên hỏi nối tiếp: tách chế độ **Lượt 1 (giải gọn 3 mục sạch chữ, không chêm tiếng Anh trần)** vs **Lượt 2+ (đối thoại nối tiếp tự nhiên, nhớ 6 lượt gần nhất theo đúng `questionId`, trả lời thẳng 1–3 câu nói & 3–6 dòng chữ, không lặp khung 3 mục)**.
  - [x] Gửi đầy đủ `customExamContext` cho đề **Đi chợ Tự lắp đề** để hỏi Cô My hoạt động 100% (hết lỗi 404).
  - [x] Ghi khóa toàn bộ quy chuẩn gen đề (2 kiểu đề: **Đề Thực Chiến Full** + **Ngân hàng Đi chợ Tự lắp đề**, bắt buộc kèm **Ôn nhanh từ vựng/bẫy trước khi thi**, **ẩn sách bản quyền ngoài**, **bỏ chữ AI khỏi tên đề**, **lệnh chạy local không đăng nhập**) vào `AGENTS.md` (Mục 4) để mọi phiên AI sau tự hiểu ngay khi Chủ dự án yêu cầu gen đề!
- **Các file chính đã sửa:** `src/app/api/exam-tutor/route.ts`, `src/components/exam/ExamStudio.tsx`, `src/types/exam.ts`, `AGENTS.md`, `docs/launch-playbook/SESSION_HANDOFF.md`.
- **Kết quả tự kiểm chứng (Self-Test):**
  - `tsc --noEmit`: 0 lỗi · `eslint`: 0 lỗi, 0 cảnh báo · `npm test`: **179/179 PASS**.
  - Test Live API thật (`/api/exam-tutor` 3 lượt liên tiếp trên Q1 Nghe + 1 lượt trên đề Đi Chợ + `/api/tutor-tts` giọng Aoede HTTP 200 356KB WAV): **PASS 100%**, giọng & chữ tự nhiên, không lặp lại.
- **Ghi chú cho phiên kế tiếp:**
  - Đang ở giai đoạn **25/12 – 31/12 (Chủ dự án tự tinh chỉnh App)** — tiếp tục làm đúng các chỉnh sửa hoặc gen thêm đề (hỏi ngắn 1 câu nếu chưa rõ gen Đề Full 200 câu hay bổ sung câu cho Đi chợ Tự lắp đề).
  - Server local không đăng nhập chạy bằng: `WORDNEST_AUTH_MODE=local_file WORDNEST_D1_WORKER_URL="" WORDNEST_D1_API_SECRET="" WORDNEST_CLOUD_URL="" WORDNEST_DEV_AUTO_LOGIN=1 npm run dev`.

---

## Phiên Tinh Chỉnh App #1 — 25/12/2026 (Tối) — Tự Tinh Chỉnh Sản Phẩm (Trước 01/01)
- **Nhiệm vụ đã hoàn thành:**
  - [x] Ẩn toàn bộ 59 đề sách nạp bên ngoài có bản quyền (ETS / Hackers / YBM / Sinagong / Cambridge) khỏi giao diện người dùng (chỉ giữ lại kho **Đề Thực Chiến WordNest** sạch bản quyền, đổi sạch tên bỏ chữ "AI" khỏi tên đề).
  - [x] Xây tính năng **Ôn nhanh Từ vựng & Dạng câu trước khi thi (`ExamWarmupModal`)**: xem từ vựng trọng tâm + loa phát âm + nghĩa + ví dụ + nút lưu 1 chạm vào **Kho Từ Vựng FSRS v5**, kèm tab **Dạng câu & Bẫy thường gặp** (mở được ngay từ thẻ đề, màn hình chào và thanh công cụ phòng thi).
  - [x] Xây không gian **Đi chợ Tự lắp đề & Trộn ngẫu nhiên (`CustomExamBuilderPanel`)** chạy từ ngân hàng **48 câu hỏi thực chiến tạo sẵn (`custom-question-bank.ts`)** gồm 6 chủ đề từ vựng (*Ăn uống & Nấu ăn*, *Xây dựng & Kỹ thuật*, *Nghề nghiệp & Văn phòng*, *Du lịch & Khách sạn*, *Tài chính & Mua sắm*, *Y tế & Dịch vụ*) và 5 dạng cấu trúc ngữ pháp + bẫy đề thật.
  - [x] Nâng cấp Phòng thi: thêm hộp **Giải thích chi tiết Tiếng Việt + Công thức + Cảnh báo bẫy** ngay dưới từng câu (`InlineAnswerDock`) và thanh lọc **Luyện từng phần (`Part 1..7`)** trong `WordPaperEditor`.
  - [x] Chạy local dev **không cần đăng nhập** tại `http://localhost:3000` (`WORDNEST_DEV_AUTO_LOGIN=1`).
- **Các file chính đã tạo / chỉnh sửa:**
  - `src/types/exam.ts`, `src/lib/ai-generated-exams.ts`, `src/lib/exam-warmup-data.ts`, `src/lib/custom-question-bank.ts`
  - `src/components/ExamView.tsx`, `src/components/exam/ExamWarmupModal.tsx`, `src/components/exam/CustomExamBuilderPanel.tsx`, `src/components/exam/ExamStudio.tsx`, `src/components/exam/InlineAnswerDock.tsx`, `src/components/exam/WordPaperEditor.tsx`, `src/components/exam/ExamRoadmapMindMap.tsx`, `src/components/dictation/AudioUploadModal.tsx`
  - `tests/custom-exam-builder.test.ts`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `tsc --noEmit / eslint / npm test`: **PASS 100%** (179/179 unit tests xanh).
  - Test Live Playwright Desktop (`1440×900`) & Mobile (`390×844`): **PASS 100%** (0 lỗi console, 0 lỗi page, 0 tràn ngang, 0 đề bản quyền bên ngoài lộ ra, FSRS lưu +12 từ thành công, Đi chợ lắp đề & xem giải thích mượt).
- **Ghi chú bàn giao:** Vẫn đang trong giai đoạn **25/12 – 31/12 Chủ dự án tự tinh chỉnh App**; tiếp tục nghe góp ý và chỉnh đúng chỗ Chủ dự án muốn.

---

## Trạng thái Hiện tại (Cập nhật tối 25/12/2026)
- **Phiên bản mã nguồn hiện tại:** `v2.14.3` (nhánh `main` — chưa đụng vào code thương mại).
- **CHẾ ĐỘ LÀM VIỆC HIỆN TẠI (25/12/2026 → 31/12/2026): CHỦ DỰ ÁN TỰ TINH CHỈNH APP**
  - Chủ dự án cho biết hiện tại app hoạt động chưa đúng ý nên muốn dành toàn bộ giai đoạn **25/12 – 31/12/2026** để trực tiếp dùng thử và chỉ định chỉnh sửa app theo đúng ý muốn.
  - **Quy tắc cho mọi phiên AI từ 25/12 đến 31/12:** Lắng nghe và làm **ĐÚNG** phần tinh chỉnh app mà Chủ dự án yêu cầu trong phiên đó (tuyệt đối KHÔNG tự ý chạy các task setup PayOS/đa tài khoản/thương mại trước ngày 01/01/2027 trừ khi Chủ dự án yêu cầu).
- **Lịch Setup Nhiều Người Dùng, Nhiều Tài Khoản & Quảng Bá (BẮT ĐẦU TỪ 01/01/2027 → 30/01/2027):**
  - Toàn bộ lịch trình setup đa người dùng, đăng ký/đăng nhập, đồng bộ đám mây, phân cấp 4 gói, PayOS, tên miền `wordnest.vn`, kho đề sạch bản quyền, test 10 ngày và quảng bá ra mắt đã được chốt chi tiết tại **`docs/launch-playbook/LICH_SETUP_MULTIUSER_VA_QUANG_BA_2027.md`**.
- **Thông số Chủ dự án ĐÃ CHỐT sẵn cho đợt 01/01/2027:**
  - Tên miền: **`wordnest.vn`** (`app.wordnest.vn` / `media.wordnest.vn`)
  - Cổng thanh toán: **PayOS**
  - Phân cấp 4 gói: `Trải Nghiệm (0đ)` · `Tự Học (119k–149k/năm)` · `Gia Sư Pro (59k/th · 149k/3th)` · `Lớp Học / CLB (39k/HV/th)`
  - Tên kho đề (không gắn chữ AI): **`Đề Thực Chiến WordNest`** (chỉ dùng chữ AI cho Gia sư **Cô My**)
  - Mục tiêu ra mắt chính thức: **30/01/2027**
- **Đầu việc hành chính Chủ dự án chuẩn bị dần từ 01/01/2027:**
  - [ ] Mua tên miền `wordnest.vn` & trỏ về Cloudflare
  - [ ] Tạo tài khoản gửi mail OTP miễn phí (Resend) & kho lưu Audio/Ảnh miễn phí (Cloudflare R2)
  - [ ] Đăng ký Hộ Kinh Doanh (HKD) & tài khoản nhận tiền tự động **PayOS**
  - [ ] Nạp quỹ API Gemini (~1.000.000đ) cho gói Gia Sư Pro
  - [ ] Lập kênh TikTok / Facebook Page WordNest & liên hệ CLB Tiếng Anh sinh viên để quảng bá từ tuần 2 tháng 1/2027

---

### Mẫu Nhật ký Bàn Giao (Mỗi phiên AI copy mẫu này dán lên trên đây sau khi xong việc)

```markdown
## Phiên [Mã Phiên: VD S01] — [Ngày/Giờ] — [Chế độ: High / Medium]
- **Nhiệm vụ đã hoàn thành:**
  - [x] Task 1...
  - [x] Task 2...
- **Các file chính đã tạo / chỉnh sửa:** `...`
- **Kết quả tự kiểm chứng (Self-Test):**
  - `tsc / lint / test`: PASS / FAIL
  - Test Live (API / Playwright Desktop & Mobile): PASS / Chi tiết...
- **Điểm cần Chủ dự án kiểm tra / quyết định:** (Viết dễ hiểu, không dùng từ chuyên ngành khó hiểu)
- **Ghi chú bàn giao cho phiên tiếp theo ([Mã Phiên kế]):** ...
```
