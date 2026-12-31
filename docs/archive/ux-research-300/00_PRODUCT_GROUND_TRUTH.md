# WordNest v3.1.0 — Hồ Sơ Thực Địa Sản Phẩm (Product Ground Truth)

> **Tài liệu gốc bắt buộc cho toàn bộ 10 Cohort (`U001–U300`).**
> Mọi số liệu, tên màn hình, nút bấm, luồng thao tác, bộ đề, lời giải và chỉ số đo đạc dưới đây đều được kiểm tra trực tiếp từ mã nguồn và chạy thực tế bằng Playwright Chromium trên cả **Desktop (`1440×900`)** và **Mobile (`390×844`)** (bản thương mại `COMMERCIAL_BUILD=true`, `NEXT_PUBLIC_SHOW_IELTS=false`, ngày 26/12/2026).

---

## 1. Tổng Quan Sản Phẩm & Định Vị Thương Mại (`WordNest v3.1.0`)

- **Định vị Wave 1:** Nền tảng **Web-First, TOEIC-First** (`wordnest.vn` / `app.wordnest.vn`, có thêm bản Desktop Electron). Tách sạch 100% sách bản quyền ngoài (`SHOW_EXTERNAL_COPYRIGHTED_EXAMS = false`); ẩn tạm lộ trình & đề IELTS (`SHOW_IELTS_TRACK = false`, để dành cho Wave 2).
- **Hệ sinh thái 4 gói cước (`src/lib/billing-catalog.ts` & `src/lib/plan-entitlements.ts`):**
  1. **Trải Nghiệm (`free` · 0đ trọn đời):** Mở 1 bộ đề mẫu (`WordNest TOEIC 450–550 · Bộ 1`, gồm LC 100 câu + RC 100 câu), xem lời giải chi tiết tiếng Việt **15 câu đầu mỗi đề** (từ câu 16 trở đi khóa), tối đa **100 từ FSRS**, tối đa **5 bài Nghe chép custom (YouTube/MP3)**, Đi chợ tự lắp đề tối đa **15 câu/lần**, **3 lượt hỏi Cô My/ngày** (gồm 3 giọng Aoede), KHÔNG được gắn khóa Gemini cá nhân, tối đa **2 thiết bị đăng nhập đồng thời**.
  2. **Tự Học (`self_study` · 149.000đ/năm · ~12.400đ/tháng):** Mở **100% 5 Bộ Đề Thực Chiến TOEIC (1.000 câu)**, **100% lời giải chi tiết 200/200 câu**, không giới hạn Sổ từ FSRS, không giới hạn bài Nghe chép riêng, không giới hạn Đi chợ tự lắp đề (tối đa 30 câu/lần), vẫn giữ **3 lượt Cô My/ngày** + **được gắn khóa Gemini cá nhân (BYOK)** để hỏi không giới hạn bằng giọng Hoài My/Ava, tối đa 2 thiết bị.
  3. **Gia Sư Pro (`pro_month` 59.000đ/tháng · `pro_quarter` 149.000đ/3 tháng — tiết kiệm 16%):** Full quyền lợi Tự Học + bấm học ngay không cần cài khóa + **600 lượt hỏi Cô My/tháng** (**200 lượt đầu giọng Aoede tự nhiên**, lượt 201–600 chuyển mượt Hoài My) + phân tích 7 Part TOEIC & Thẻ chứng nhận HD + 2 thiết bị. *(Lưu ý: 15 lượt chấm IELTS Speaking/Writing hiện ẩn ở Wave 1).*
  4. **Lớp Học & CLB (`club` · 39.000đ/HV/tháng từ 20 thành viên):** Full quyền lợi Gia Sư Pro cho từng thành viên, miễn phí tài khoản cho BCN/Giáo viên, cấp mã kích hoạt CLB, Thẻ chứng nhận tên CLB. *(Ở v3.1.0, Admin tạo mã CLB tay trong `AdminCommercialCockpit`; chưa có giao diện quản lý lớp riêng cho Giáo viên/Chủ nhiệm CLB).*

---

## 2. Các Trang Công Khai & Phễu Tiếp Cận (Đo Thực Tế Desktop 1440px & Mobile 390px)

| Tuyến đường | HTTP | Overflow X | Chiều cao Desktop / Mobile | Độ dài chữ | Điểm mạnh & Quan sát thực tế |
|---|---|---|---|---|---|
| `/gioi-thieu` | 200 | 0px | 4.370px / **7.309px** | 5.955 ký tự | Giao diện ấm (Warm Paper + Oxford Forest), có Demo tương tác (`InteractiveExamPreview`), FAQ Accordion, form Waitlist. **Lỗi nhỏ phát hiện:** Hero badge vẫn ghi `WordNest v3.0` (app đã lên `v3.1.0`); chiều dài Mobile lên tới 8,6 màn hình điện thoại; chưa có ảnh chụp/video ngắn giao diện phòng thi thật hay mẫu âm thanh Cô My nghe thử ngay tại trang giới thiệu. |
| `/bang-gia` | 200 | 0px | 3.153px / **5.516px** | 4.649 ký tự | Bảng giá 4 cột minh bạch, nút chuyển Tháng / 3 Tháng, bảng so sánh chi tiết, FAQ hoàn tiền 7 ngày. **Quan sát:** Nút "Thanh toán VietQR ngay" mở `BillingCheckoutModal` ngay trên `/bang-gia`, nhưng người chưa đăng nhập chỉ nhận thông báo lỗi 401 *sau khi* đã bấm "Tạo mã VietQR" thay vì gợi ý đăng nhập ngay từ đầu modal. |
| `/huong-dan` | 200 | 0px | 3.193px / 5.133px | 4.465 ký tự | Hướng dẫn 3 bước bắt đầu, 3 mẹo hỏi Cô My, 3 bước lấy khóa Google Gemini cá nhân. **Quan sát:** Chỉ có chữ, chưa có ảnh chụp màn hình/GIF hướng dẫn từng nút bấm (đặc biệt bước lấy khóa Google AI Studio đối với sinh viên không rành IT). |
| `/chinh-sach-hoan-tien`, `/dieu-khoan`, `/chinh-sach-bao-mat` | 200 | 0px | ~2.240–2.430px / ~3.400px | ~3.700–4.300 ký tự | Đầy đủ cam kết hoàn tiền 7 ngày, xử lý chuyển nhầm nội dung, chống share 2 thiết bị, bản quyền 5 bộ đề. Rõ ràng nhưng văn bản dài dạng danh sách gạch đầu dòng, chưa có khung tóm tắt nhanh 3 dòng ở đầu trang. |
| `/404` (`not-found.tsx`) | 404 | 0px | 989px | 823 ký tự | Có header thương hiệu và 4 thẻ điều hướng sạch sẽ về `/`, `/gioi-thieu`, `/bang-gia`, `/huong-dan`. |

---

## 3. Luồng Người Mới (`SplashIntro` → `LoginGate` → `OnboardingWizard` → `HomeView`)

1. **`SplashIntro.tsx`:** Hiệu ứng logo cuốn sách mở & hạt sáng tối màu trong **2,1 giây** (0,6s nếu bật `prefers-reduced-motion`). Không có nút "Bỏ qua" cho người mở app nhiều lần/ngày; trên Mobile lúc mạng chậm có cảm giác phải đợi thêm một nhịp sau khi tải trang.
2. **`LoginGate.tsx`:** 3 tab `Đăng nhập` · `Đăng ký` (Email + mã OTP 6 số, cooldown 60s, yêu cầu tên ≥ 2 ký tự & mật khẩu ≥ 6 ký tự) · `Quên mật khẩu`. Có nút `Tiếp tục bằng Google` / `Đăng ký nhanh bằng Google (1 chạm)` — nếu môi trường chưa gắn Google OAuth sẽ bấm ra thông báo lỗi `"Đăng nhập Google đang chờ gắn mã kết nối từ quản trị viên..."`. Không có chế độ "Học thử ngay không cần đăng ký" (Guest Demo).
3. **`OnboardingWizard.tsx` (3 bước):**
   - **Bước 1 (Mục tiêu & Thời gian):** 4 lộ trình đang mở (`Lấy lại gốc A1–A2+ · 4 tuần`, `TOEIC 550+ · 6 tuần`, `TOEIC 750+ · 8 tuần`, `TOEIC 900+ · 8 tuần`; ẩn IELTS 6.5+) + chọn quỹ thời gian `15 / 30 / 45 phút/ngày`. Có khung mời `Làm test 3 phút` và nút bỏ qua sang bước 3.
   - **Bước 2 (Bài test đầu vào 10 câu · ~3 phút — `src/lib/placement-test.ts`):** 3 câu Nghe (`pt-l1`..`l3`, phát qua Web Speech API `speakEnglish` tốc độ 0.96 & nút nghe chậm 0.78), 4 câu Từ vựng, 3 câu Ngữ pháp. **Điểm nghẽn thực tế:**
     - Bấm chọn đáp án A/B/C/D sẽ **nhảy ngay sang câu kế tiếp** (`handleAnswerOption`), không có bước xác nhận hay nút quay lại sửa câu trước nếu bấm nhầm trên màn hình nhỏ.
     - Không hiện giải thích đúng/sai ngay từng câu hay bảng chữa 10 câu chi tiết ở màn kết quả (dù dữ liệu có `explanationVi`!).
     - Audio Nghe dùng `speakEnglish` (TTS trình duyệt) nên trên một số máy Android/iOS không có gói giọng Anh chuẩn sẽ phát giọng robot hoặc im lặng.
   - **Bước 3 (Kết quả & Chọn bộ từ khởi đầu):** Hiện trình độ CEFR ước tính, đề xuất lộ trình và bộ từ starter (`VOCAB_STARTER_PACKS`, 20 từ/bộ).
4. **`HomeView.tsx` (Tab `Hôm nay`):**
   - **Số đo live:** Desktop `scrollH: 2.243px` (45 nút tương tác); **Mobile `scrollH: 3.509px`** (hơn 4 màn hình điện thoại!).
   - **Bố cục:** Header chào theo giờ + thanh `Mục tiêu hôm nay` + chuỗi ngày & khiên `Streak Freeze` → `Placement Banner` → `Daily Missions Card` (3 nhiệm vụ có nút tick thủ công + nút đi tới tab) → `StarterChecklistCard` (5 bước làm quen) → `RoadmapStepperCard` (lộ trình từng tuần) → thẻ Luyện đề nổi bật → Cột phải (lịch 7 ngày, bài nghe gần nhất, từ vừa học).
   - **Quan sát thực tế:** Người mới vào thấy tới **4 khối hướng dẫn/nhiệm vụ xếp chồng nhau** (Banner Test 3p + 3 Nhiệm vụ hôm nay + 5 bước làm quen + Lộ trình tuần), dễ bị rối mắt không biết bấm cái nào trước. Trên Mobile, các link hành động trong `StarterChecklistCard` (`Mở bộ từ sẵn`, `Ôn thẻ ngay`, `Mở phòng thi`, `Nghe video`) chỉ cao **17px**, nút `Chỉ tay 30s` kích thước **36×28px** (dễ bấm trượt).

---

## 4. Chi Tiết 4 Tab Học Tập Còn Lại

### A. Tab `Từ vựng` (`VocabHubView.tsx`)
- **4 phân khu con** (thanh gạch chân 4 cột vừa khít Mobile 390px): `Ôn hôm nay` (`FlashcardView`), `Bộ từ có sẵn` (`VocabDeckLibrary`), `Sổ từ của tôi` (`WordlistView`), `Luyện nhanh` (`QuizView` / `SpellingView` / `VocabArcadeView`) + nút `Thêm từ mới` (`AddWordView`).
- **Kho từ biên tập sẵn (`src/lib/vocab-deck-catalog.ts`):** **44 bộ từ** (~2.200 từ): 12 bộ Đời sống (`daily`), 14 bộ TOEIC (`toeic`, theo level 450→900 và chủ đề công sở), 6 bộ Cụm động từ/Collocations (`phrasal`), **8 bộ IELTS (`ielts`) vẫn đang hiện trong `VocabDeckLibrary` dù Wave 1 là TOEIC-First!**
- **`FlashcardView.tsx` (FSRS v5):** Hỗ trợ 3 chiều học (`Anh → Việt`, `Việt → Anh`, `Chỉ nghe Audio`), vuốt trái/phải (`framer-motion` swipe), 4 mức đánh giá (`Quên / Khó / Tốt / Dễ`), hiển thị khoảng thời gian ôn kế tiếp, thẻ quên tự chèn lại sau 3 thẻ, phím tắt bàn phím, nút hỏi Cô My ngay trên thẻ (`InlineTeacherCoachButton`). Khi sổ từ trống hiện `EmptyVocabState`.
- **`WordlistView.tsx`:** 3 sub-tab (`Tất cả`, `Thư mục`, `Thùng rác`), chế độ xem `Danh sách` (phân trang 30 từ) & `Sơ đồ tư duy` (`VocabMindMap`), chế độ che nghĩa `Recall`, lọc theo mức thuộc (`Mới / Đang học / Thuộc vững`), từ loại, chủ đề.
- **`VocabArcadeView.tsx` (6 Mini-Game):**
  1. `Wordle Từ Vựng` (Giải đố 6 lượt)
  2. `Nối Bóng Siêu Tốc` (`MatchRushGame` · 60 giây)
  3. `Ghép Chữ Kho Báu` (`WordScrambleGame`)
  4. `Đấu Trường Boss` (`VocabBossBattleGame` · RPG 5 tầng)
  5. `Gỡ Ngòi Nổ` (`WordBombGame` · Sinh tồn)
  6. `Phi Thuyền Từ Vựng` (`AirCombatView` · Bắn súng 60fps)
  - Có hệ thống Rank, Sao, Daily Quest, SFX & nhạc nền BGM (có nút tắt tiếng). Ảnh bìa 6 game đều tải 100% (`brokenImgs: []`). Gói Free bị khóa giới hạn lưu 100 từ vào FSRS (Arcade vẫn dùng được bộ từ mẫu `CURATED_ARCADE_WORDS` khi sổ từ ít).

### B. Tab `Luyện đề` (`ExamView.tsx` & `ExamStudio.tsx`)
- **4 phân khu (Shelf):** `Kho Đề Thực Chiến` (`library`), `Đi chợ Tự lắp đề` (`builder`), `Lịch sử & Sổ lỗi` (`history`), `Lộ trình` (`roadmap` — có `RoadmapStepperCard` & `ExamRoadmapMindMap`).
- **5 Bộ Đề Thực Chiến Độc Quyền WordNest (10 bài LC/RC = 1.000 câu · 100% sạch bản quyền):**

| Bộ đề (`bookGroup`) | Mức | LC thời lượng (Audio 4 giọng US/UK/AU/CA) | Transcript Segments | Part 7 số từ (ước tính từ `.tex`) | Độ dài TB lời giải LC / RC | Trạng thái gói Free |
|---|---|---|---|---|---|---|
| `WordNest TOEIC 450–550 · Bộ 1` | 450–550 | 45p58s (2.758s, tốc độ -4%) | 59 đoạn | 3.169 từ | 108 / 121 ký tự | **Mở miễn phí** (giải 15 câu đầu) |
| `WordNest TOEIC 600–700 · Bộ 1` | 600–700 | **39p27s** (2.367s, tốc độ +0%) | 59 đoạn | 3.552 từ | 116 / 129 ký tự | Khóa (Tự Học / Pro) |
| `WordNest TOEIC 600–700 · Bộ 2` | 600–700 | 43p31s (2.611s, tốc độ +0%) | 59 đoạn | **4.304 từ** *(dài hơn 750 & 850!)* | 113 / 129 ký tự | Khóa (Tự Học / Pro) |
| `WordNest TOEIC 750–850 · Bộ 1` | 750–850 | 41p11s (2.471s, tốc độ +3%) | 59 đoạn | 3.753 từ | 135 / 143 ký tự | Khóa (Tự Học / Pro) |
| `WordNest TOEIC 850–990 · Bộ 1` | 850–990 | 42p23s (2.543s, tốc độ +6%) | 59 đoạn | 3.770 từ | 139 / 153 ký tự | Khóa (Tự Học / Pro) |

- **Kiểm định dữ liệu thực tế trên 1.000 câu & lời giải tĩnh (`src/server-data/exam-explanations/`):**
  - Tổng: **1.000/1.000 câu** có `explanationVi`, `evidenceQuote` và `trapNoteVi`; **30/30 ảnh Part 1** đầy đủ; **295 đoạn Transcript** mốc giây chuẩn xác.
  - Phân bổ đáp án RC rất cân (`24–26%` mỗi chữ cái A/B/C/D); LC cân chuẩn TOEIC (D chiếm 18–22% do Part 2 có 25 câu chỉ gồm A/B/C).
  - **Phát hiện sư phạm quan trọng:**
    1. Chỉ **150/1.000 câu** (đúng 30 câu Part 5 × 5 bộ) có `theoryTitle` / `theoryFormula`. Part 6, Part 7 và Part 1–4 không có công thức/mẹo cấu trúc chuẩn hóa.
    2. Chỉ **386/1.000 câu (38,6%)** giải thích rõ vì sao các phương án nhiễu sai; **61,4% còn lại** chỉ nêu lý do chọn đáp án đúng + trích dẫn ngắn (~110–150 ký tự, khoảng 2 câu), chưa loại trừ từng phương án A/B/C/D cho người mất gốc.
    3. Độ dài Part 7 của `600–700 Bộ 2` (`4.304 từ`) dài hơn đáng kể so với `750–850` (`3.753 từ`) và `850–990` (`3.770 từ`), có thể làm học viên mục tiêu 600 bị "ngộp giờ" không đồng đều giữa Bộ 1 và Bộ 2.
    4. Trong `ExamStudio`, chưa có bộ lọc **tách làm riêng 1 Part lẻ** (VD: chỉ làm Part 5 hoặc chỉ làm Part 1–2 bấm giờ riêng) từ ngay thẻ đề — người dùng mở LC là vào cả 100 câu (dù có thể nhảy câu trong dropdown).
- **Ngân hàng "Đi chợ Tự lắp đề" (`src/lib/custom-question-bank.ts` & `CustomExamBuilderPanel.tsx`):**
  - Tổng đúng **300 câu**: 6 chủ đề × 50 câu (`Ăn uống & Nấu ăn`, `Xây dựng & Kỹ thuật`, `Nghề nghiệp & Văn phòng`, `Du lịch & Khách sạn`, `Tài chính & Mua sắm`, `Y tế & Dịch vụ Khách hàng`); 5 ngữ pháp × 60 câu (`Tenses`, `Word Form`, `Giới từ & Liên từ`, `Mệnh đề quan hệ`, `Bị động & Điều kiện`).
  - Phân bổ Level: `450–550`: 83 câu · `600–700`: 108 câu · `750–850`: 67 câu · `850–990`: 42 câu.
  - Phân bổ Dạng bài: **Part 5: 239 câu (79,7%)**, **Part 6 Cloze: 42 câu (14%)**, **Mini-Listening: 19 câu (6,3%)**, **Part 7: 0 câu**.
  - Có chống lặp câu đã làm (`custom-bank-history.ts`), nút `Luyện lại câu hay sai` (`assembleMistakeDrillPaper`), và `Ôn nhanh trước khi thi` (`ExamWarmupModal`).
- **Trải nghiệm Phòng thi (`ExamStudio.tsx`, `WordPaperEditor.tsx`, `InlineAnswerDock.tsx`, `QuickExplanationCard.tsx`, `TutorDrawerPanel.tsx`):**
  - 2 chế độ: `Học kèm AI (tutor)` (chấm & hiện giải nhanh ngay sau khi chọn) và `Thi thử (mock)` (ẩn sạch đáp án/giải thích cho tới khi nộp bài, cảnh báo khi bấm Back).
  - Có màn hình chào "Chúc bạn thi tốt", đồng hồ đếm ngược, tự động lưu nháp (`Đã tự lưu nháp`), Floating Selection Toolbar (bôi đen chọn chữ → Tra từ/Dịch nhanh, Hỏi Cô My, Tô sáng 4 màu, Sao chép), gạch bỏ phương án (strikethrough), gắn cờ câu phân vân, loa phát đúng mốc câu Listening, nút báo lỗi câu hỏi (`QuestionReportModal`).
  - **Điểm nghẽn UX thực tế phát hiện:**
    - **Paywall cắt ngang phiên xem bài:** Ở `QuickExplanationCard.tsx`, khi tài khoản Free xem tới câu 16+, nút `Xem gói nâng cấp →` dùng `<Link href="/bang-gia">` chuyển thẳng sang trang bảng giá, làm thoát khỏi `ExamStudio` thay vì mở `BillingCheckoutModal` dạng popup tại chỗ!
    - **Touch targets trên Mobile 390px:** Trên thẻ đề `ExamView`, nút `Listening (LC)` / `Reading (RC)` chỉ cao **24px**, nút `Lưu` **54×25px**, nút kiểm tra cập nhật OTA **28×28px**. Trong `TutorDrawerPanel`, nút chuyển câu `‹ / ›` kích thước **28×28px** (`w-7 h-7`), dropdown chọn câu cao **28px** (`h-7`).
    - **Khung đề + Cô My trên Mobile:** Phải chuyển qua lại giữa 2 tab `Đề thi` và `Cô My` (không xem song song được như Desktop split-pane).
- **Gia sư 1-1 Cô My (`tutor-prompt.server.ts`, `tutor-voices.ts`):**
  - Tách riêng Lượt 1 (3 mục rõ ràng + `<voice>` 40–75 từ đọc kèm `<en>...</en>`) và Lượt 2+ (nhớ 6 lượt gần nhất, trả lời thẳng câu hỏi nối tiếp, cấm lặp bài giải cũ và cấm câu sáo rỗng kiểu AI).
  - 5 giọng Gemini (`Aoede` mặc định, `Sulafat`, `Kore`, `Leda`, `Despina`) + dự phòng Edge TTS (`Hoài My + Ava`).
  - Có `PersonalGeminiKeyWizard` (3 thẻ chữ hướng dẫn 60 giây — **chưa có ảnh chụp minh họa từng nút bấm trên Google AI Studio**, có thể gây lúng túng cho người không rành công nghệ).

### C. Tab `Nghe video` (`DictationView.tsx`, `DictationPlayerStudio.tsx`, `ShadowingPanel.tsx`)
- **Kho bài biên tập sẵn:** **18 video** (`ted`: 11, `music`: 3, `daily`: 2, `ielts`: 1, `shorts`: 1 · trình độ: 7 Dễ, 9 Vừa, 2 Khó). **Chưa có video/audio luyện nghe riêng cho tình huống TOEIC công sở**; còn 1 bài gắn nhãn `IELTS`.
- **Tính năng học:** Dán link YouTube bất kỳ hoặc tải Audio MP3 + SRT/LRC cục bộ (lưu IndexedDB). 3 chế độ chép (`Gõ cả câu` mặc định Desktop, `Điền khuyết`, `Chạm ghép từ` mặc định Mobile), bộ lọc chống nhảy dấu **Unikey Telex / VNI** (`vietnamese-ime-guard.ts`), Vietsub song ngữ căn câu, tra từ 1 chạm khi bấm vào từ, Shadowing ghi âm & so sánh (có AI chấm phát âm nếu có quota/key; **Web Speech API chấm tức thì bị tắt trên Electron Desktop**).
- **Số đo live & Điểm nghẽn:** Trên Mobile `390×844`, trang danh sách 18 video cao tới **8.482px** (~10 màn hình điện thoại); bộ lọc trình độ (`A2 Mất gốc`, `B1–B2`, `C1`) cao **30px**; khi mạng yếu hoặc chặn `i.ytimg.com`, **18 ảnh thumbnail YouTube bị vỡ** (chưa có placeholder fallback đẹp).

### D. Tab `Tiến độ` (`ProgressView.tsx` & `ShareableResultCardModal.tsx`)
- **Tính năng:** Dự báo điểm TOEIC / 990 (tách Listening & Reading), phân tích điểm yếu **7 Part TOEIC**, đánh giá đầu vào & đổi mục tiêu, đặt mục tiêu lượt/ngày (`10/15/20/30/50`), heatmap 20 tuần, danh sách từ hay quên (leech), nạp phiên âm hàng loạt, nút tạo **Thẻ Chứng Nhận Khoe Điểm HD** (khổ Vuông 1080×1080 & Story 1080×1920, tùy chỉnh tên).
- **Điểm nghẽn thực tế:** Khi bấm nút luyện ngay vào 1 Part yếu (VD Part 3 hoặc Part 7) trong bảng 7 Part, `handlePracticePart` chỉ chuyển sang tab `exam` (`library` hoặc `builder`) kèm toast nhắc tự chọn đề — **chưa tự lọc hoặc mở đúng Part đó**! Trên Mobile, các nút CTA (`Tạo Thẻ Khoe Thành Tích` 30px, `Làm bài đầu tiên ngay` 28px, nút chọn mục tiêu ngày 30px) hơi thấp so với chuẩn ngón cái 44px.

---

## 5. Hồ Sơ, Thanh Toán, Đa Nền Tảng & Quản Trị Giáo Viên / B2B

- **Hồ sơ & Cài đặt (`AccountProfileModal.tsx`):** Đổi tên hiển thị, đổi mật khẩu, xem hạng gói & ngày hết hạn, xem hạn mức Cô My & Aoede, xem & thu hồi danh sách thiết bị đang đăng nhập (tối đa 2 máy), chỉnh mục tiêu ngày, đổi Sáng/Tối, gắn khóa Gemini cá nhân (`PersonalGeminiKeyWizard`), mở `BillingCheckoutModal`.
- **Thanh toán (`BillingCheckoutModal.tsx`):** 2 tab (`Chuyển khoản VietQR` · `Mã CLB / Lớp học`), 3 lựa chọn SKU (`Tự Học 149k/năm`, `Gia Sư Pro 59k/tháng`, `Gia Sư Pro 149k/3 tháng` — mặc định chọn sẵn gói 3 tháng), ô nhập mã giảm giá, sinh VietQR động qua PayOS + tự kiểm tra trạng thái mỗi 3 giây. Chưa hỗ trợ xuất hóa đơn VAT/biên lai đoàn thể tự động cho CLB/trung tâm.
- **Tiện ích nâng cao:** `CommandPalette` (`Ctrl+K` tìm nhanh từ/bài), `OfflineStatusBanner` & hàng đợi đồng bộ offline (`offline-sync-queue.ts`), `QuickHelpModal` + `GuidedTourOverlay` (chỉ tay 30s), Dark Mode toàn app.
- **Hiện trạng B2B / Giáo viên (`AdminPortalShell.tsx` & `AdminCommercialCockpit.tsx`):**
  - Toàn bộ hệ thống hiện chỉ có 2 vai trò: `learner` và `admin`. **Chưa có vai trò `teacher` / `club_leader`**.
  - Chưa có khu vực Quản lý Lớp học: giao bài tập theo tuần (homework), tạo đề riêng từ file Word/PDF cho lớp, bảng tiến độ/bảng xếp hạng cả lớp, xem danh sách học viên quên ôn FSRS hoặc điểm yếu chung của lớp, chấm bài nhóm, hay mã giới thiệu/chia sẻ doanh thu (affiliate) cho giáo viên.
