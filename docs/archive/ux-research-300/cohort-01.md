# Báo Cáo Thực Nghiệm Người Dùng — Cohort 1 (`U001–U030`)

> **Nhóm đối tượng:** 30 Học sinh THPT (lớp 10–12), Sinh viên năm 1 khối không chuyên / Học viên trường nghề & Người đi làm mất gốc hoàn toàn 5–15 năm (trình độ **TOEIC 150–350**).
> **Phiên bản kiểm thử:** **WordNest v3.1.0** (bản thương mại Web-First, TOEIC-First — `SHOW_IELTS_TRACK = false`, `SHOW_EXTERNAL_COPYRIGHTED_EXAMS = false`).
> **Trọng tâm nghiên cứu:** Ấn tượng 5 giây đầu (`/gioi-thieu`, `SplashIntro`), rào cản đăng ký (`LoginGate`), trải nghiệm bài test đầu vào & chọn bộ từ (`OnboardingWizard`), tình trạng "choáng chữ / quá tải thông tin" trên `HomeView`, độ dễ hiểu của lời giải `toeic-ai-450-t1`, bộ từ nền tảng (`VOCAB_STARTER_PACKS`, `VocabDeckLibrary`) và phản ứng cảm xúc khi đụng Paywall gói Free (khóa lời giải từ câu 16, giới hạn 100 từ FSRS, 3 lượt Cô My/ngày).

---

## Bảng Tổng Hợp Cohort 1 (`U001–U030`)

| Chỉ số thực nghiệm | Kết quả tổng hợp Cohort 1 | Ghi chú phân hóa nổi bật |
|---|---|---|
| **Điểm hài lòng trung bình** | **6,87 / 10** | Cao nhất ở nhóm người đi làm/SV có mục tiêu rõ (7,5–8,0/10); thấp nhất ở nhóm mất gốc 150–180 dùng máy Android giá rẻ (5,5–6,0/10). |
| **Xác suất quay lại (7 ngày)** | **66,8%** | Mạnh nhờ Sổ từ thẻ lật, 6 mini-game `VocabArcadeView` và giọng Cô My dễ nghe; hụt mạnh nếu ngày 1 bị kẹt ở `LoginGate` hoặc ngợp chữ trên `HomeView`. |
| **Xác suất chuyển đổi trả tiền** | **26,3%** | Gói `Tự Học 149.000đ/năm` (~12,4k/tháng) được đánh giá "rẻ bằng ly trà sữa", nhưng nhóm THPT/công nhân/trường nghề chỉ trả tiền khi đã học thử mượt và thấy hiểu bài thật ở 15 câu đầu. |
| **Top 3 điểm được khen nhiều nhất** | 1. **Giao diện ấm áp (Warm Paper + Oxford Forest), ít rối mắt kiểu app màu mè.**<br>2. **Gia sư Cô My giọng Aoede tự nhiên & lời giải Part 5 có công thức + bẫy đề dễ nhớ (`toeic-ai-450-t1-rc`).**<br>3. **Đi chợ Tự lắp đề + 6 Mini-Game Từ vựng (`VocabArcadeView`) giúp người sợ chữ dám bấm vào học.** | Nhiều người mất gốc nhận xét Cô My "nói chuyện giống cô giáo gia sư thật, không phán xét khi mình hỏi câu ngố". |
| **Top 3 điểm gây nản / rời bỏ nhất** | 1. **Bắt đăng ký Email OTP ngay ở `LoginGate` (không có chế độ Học thử 3 phút không cần tài khoản) & nút Google báo lỗi chưa kết nối.**<br>2. **Quá tải thông tin cho người mất gốc:** `/gioi-thieu` ghi `TOEIC 450 → 990` (tạo cảm giác không dành cho người 150–350), `HomeView` xếp chồng 4 khối nhiệm vụ (cao 3.509px trên Mobile), `OnboardingWizard` thiếu bộ từ A0–A1, không chữa 10 câu test, thuật ngữ chuyên ngành (`FSRS`, `ngoại động từ`, `từ hạn định`, `Paraphrase`) khó hiểu.<br>3. **Paywall & đứt mạch học:** Gói Free đụng trần 100 từ FSRS ngay ngày đầu khi nạp 2 bộ từ 50 từ; xem tới câu 16 bị khóa lời giải và nút `Xem gói nâng cấp →` đá văng khỏi `ExamStudio` sang `/bang-gia`. | 19/30 người nhắc tới việc "chưa được thử gì đã bắt nhập OTP", 22/30 người thấy khó hiểu hoặc choáng chữ ở `HomeView` / `StarterChecklistCard` / bài test đầu vào. |

---

### U001 — Nguyễn Minh Khang (Học sinh lớp 12 · TP.HCM)

#### 1. Hồ sơ
- **Mã:** `U001`
- **Họ tên & Nhóm đối tượng:** Nguyễn Minh Khang · Học sinh lớp 12A4, THPT Nguyễn Thượng Hiền (TP.HCM)
- **Trình độ / Chức danh:** Học sinh THPT khối A01 · Trình độ ước tính **TOEIC ~280** (mất nền tảng ngữ pháp cơ bản, đọc câu dài hay dịch ngược)
- **Thiết bị & Bối cảnh thật:** iPhone 11 (iOS Safari) + WiFi nhà, hay học lúc 21h–22h30 sau khi đi học thêm Toán–Lý về.
- **Mục tiêu & Nỗi đau chính:** Cần thoát điểm dưới trung bình môn Tiếng Anh thi tốt nghiệp THPT và tạo đà để vào đại học không bị rớt chuẩn đầu ra TOEIC. Rất sợ mở app học ra thấy toàn chữ tiếng Anh dài ngoằng và thuật ngữ ngữ pháp khô khan.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Vào từ link bạn gửi tới `/gioi-thieu` → bấm thử Demo `InteractiveExamPreview` → bấm `Bắt đầu học miễn phí` về `/` → đợi `SplashIntro` (2,1 giây) → kẹt nhẹ ở `LoginGate` (bấm `Đăng ký nhanh bằng Google (1 chạm)` báo lỗi chưa kết nối nên phải quay sang tab `Đăng ký` nhận OTP 6 số qua Gmail) → làm `OnboardingWizard` chọn `TOEIC 550+` + `15 phút/ngày` → làm bài test 10 câu 3 phút (đúng 4/10) → vào `HomeView` → bấm sang tab `Luyện đề` → mở `WordNest TOEIC 450–550 · Bộ 1` (RC, chế độ `Học kèm AI`) làm từ câu 101 đến 120 → hỏi Cô My 2 câu ở câu 107 và câu 115 → xem câu 116 đụng khóa lời giải gói Free.

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Bảng công thức và ô cảnh báo bẫy (`trapNoteVi`) ở Part 5 trong `toeic-ai-450-t1-rc` cực dễ nhớ (ví dụ câu 103 `on Monday morning` vs `in the morning`).
  2. Bôi đen chữ ngay trên đề hiện thanh công cụ nổi dịch nhanh mà không phải chuyển sang tab Google Dịch.
  3. Giọng Cô My `Aoede` đọc rất dễ chịu, giải thích ngắn không bị lan man.
- **Câu nói cửa miệng / cảm xúc thật:** *"Ơ đang đọc lời giải câu 115 thấy cuốn cuốn, bấm qua câu 116 cái nó khóa mất xong ấn xem gói nó đá bay ra khỏi bài làm luôn, tụt mood ngang!"*
- **Điểm hài lòng:** **7,5 / 10**
- **Xác suất quay lại (7 ngày):** **75%** (vì lời giải Part 5 dễ hiểu hơn sách giải ở nhà sách) · **Xác suất trả tiền:** **30%** (có thể xin mẹ mua gói `Tự Học 149k/năm` nếu ôn thấy hợp thêm 1 tuần, nhưng ngại hỏi tiền khi chưa thử đủ Part 6–7).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** Trang `/gioi-thieu` — Hero badge (`WordNest v3.0 · Chuyên sâu tự học TOEIC 450 → 990`) và nút `Bắt đầu học miễn phí`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Học sinh THPT mất gốc tầm 250–300 điểm nhìn dòng `TOEIC 450 → 990` liền nghĩ app này chỉ dành cho dân đã có nền 450 rồi; đồng thời bản app thực tế là v3.1.0 nhưng trang giới thiệu vẫn ghi v3.0 khiến cảm giác thiếu cập nhật.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Sửa badge thành `WordNest v3.1 · Tự học từ Mất gốc đến TOEIC 990` và bổ sung nhãn phụ `Có lộ trình lấy lại gốc A1–A2`; theo dõi tỷ lệ bấm nút CTA `Bắt đầu học miễn phí` trên `/gioi-thieu` tăng tối thiểu +15%.
2.
   - **Vị trí/Tính năng cụ thể:** `LoginGate` — nút `Đăng ký nhanh bằng Google (1 chạm)`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nút Google hiện rất nổi bật nhưng bấm vào lại báo lỗi `"Đăng nhập Google đang chờ gắn mã kết nối từ quản trị viên..."`, gây hụt hẫng ngay giây thứ 10 và làm giảm niềm tin rằng app đã chạy ổn định.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hoàn tất gắn Google OAuth hoặc ẩn/chuyển nút Google sang trạng thái mờ `Sắp mở` kèm chú thích trước khi bấm; giảm tỷ lệ thoát trang ở `LoginGate` từ người bấm nút Google xuống dưới 5%.
3.
   - **Vị trí/Tính năng cụ thể:** `OnboardingWizard` (Bước 2 — Bài test đầu vào 10 câu `PLACEMENT_TEST_QUESTIONS`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi Khang làm xong 10 câu được 4/10, màn Bước 3 chỉ hiện điểm tổng và 3 thanh kỹ năng, hoàn toàn không cho xem mình sai câu nào, đáp án đúng là gì (dù dữ liệu `placement-test.ts` đã viết sẵn `explanationVi` cho từng câu).
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút mở rộng `Xem đáp án & giải thích 10 câu vừa làm` ngay trong khung kết quả Bước 3, hiển thị lại câu hỏi, đáp án bạn chọn, đáp án đúng và `explanationVi`; mục tiêu ≥ 60% người hoàn thành test mở xem bảng chữa để tăng động lực học tiếp.
4.
   - **Vị trí/Tính năng cụ thể:** `QuickExplanationCard` trong `ExamStudio` (câu 16 trở đi ở gói Free — nút `Xem gói nâng cấp →`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Đang ngồi trong phòng thi ở câu 116 (`toeic-ai-450-t1-rc`), bấm `Xem gói nâng cấp →` lại dùng `<Link href="/bang-gia">` chuyển thẳng sang trang khác, làm mất trạng thái màn hình phòng thi và khiến học sinh lười quay lại làm tiếp.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đổi nút `Xem gói nâng cấp →` thành mở `BillingCheckoutModal` dạng popup ngay trên `ExamStudio` (đóng popup là về đúng câu 116) và ghi rõ `"Bạn vẫn làm & chấm điểm đúng/sai được cả 100 câu miễn phí"`; đo giảm tỷ lệ bỏ ngang phiên thi tại câu 16 đi 40%.
5.
   - **Vị trí/Tính năng cụ thể:** Lời giải tĩnh `toeic-ai-450-t1-rc.json` (VD câu 101–130 Part 5).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Lời giải giải thích công thức ngữ pháp rất ổn nhưng không có **bản dịch tiếng Việt trọn câu đề**, nên khi gặp câu chứa từ mới (như `résumés`, `brochure`, `warehouse`) học sinh vẫn phải bôi đen tra từng chữ mới hiểu ngữ cảnh.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung trường `sentenceTranslationVi` (1 dòng dịch nghĩa tự nhiên cả câu hỏi) cho 100 câu `toeic-ai-450-t1-rc` và hiển thị dưới dạng dòng thu gọn `Dịch nghĩa câu` trong `QuickExplanationCard`; đo giảm số lần phải bôi đen tra từng chữ lẻ trong cùng 1 câu xuống ≥ 35%.

---

### U002 — Trần Thị Ngọc Diệp (Học sinh lớp 11 · Nghệ An)

#### 1. Hồ sơ
- **Mã:** `U002`
- **Họ tên & Nhóm đối tượng:** Trần Thị Ngọc Diệp · Học sinh lớp 11 trường THPT huyện Quỳnh Lưu (Nghệ An)
- **Trình độ / Chức danh:** Học sinh THPT vùng huyện · Trình độ **TOEIC ~180** (mất gốc sâu từ lớp 6, đọc phát âm sai gần hết, kiểm tra 15 phút toàn 3–4 điểm)
- **Thiết bị & Bối cảnh thật:** Samsung Galaxy A04s (màn hình 6.5" cấu hình thấp, 3GB RAM) + 4G Viettel gói giới hạn tốc độ sau khi hết data cao tốc.
- **Mục tiêu & Nỗi đau chính:** Chỉ mong năm sau thi tốt nghiệp không bị điểm liệt môn Tiếng Anh và nghe hiểu được mấy câu cơ bản. Hay tự ti, sợ bài khó, dùng điện thoại yếu nên app nặng hoặc mở nhiều bước là dễ thoát.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Mở `app.wordnest.vn` từ nhóm Facebook ôn thi → chờ `SplashIntro` + màn hình tải khá lâu trên 4G yếu → đăng ký Email OTP (phải mở app Gmail chuyển qua lại làm trình duyệt Chrome bị reload 1 lần mất form) → làm `OnboardingWizard` chọn `Lấy lại gốc (A1–A2+)` → bấm vào bài test 3 phút nhưng câu `pt-l1` bấm `Nghe câu hỏi` trên Samsung giá rẻ bị rè tiếng robot, câu `pt-v4` gặp từ `exacerbate/mitigate` nên bấm bừa cho qua → vào `HomeView` thấy 4 khung xếp dài tít tắp → mở tab `Từ vựng` → `Bộ từ có sẵn` nạp bộ `Đời Sống & Sinh Hoạt Hằng Ngày` (50 từ) → lật 10 thẻ ở `Ôn hôm nay` → sang tab `Nghe video` thấy nhiều ảnh thumbnail YouTube bị lỗi không tải ra.

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Thẻ lật `FlashcardView` có sẵn phiên âm, nghĩa tiếng Việt rõ ràng và cho chọn 4 mức `Quên / Khó / Tốt / Dễ`, vuốt tay khá thích.
  2. Tab `Nghe video` có chế độ `Chạm ghép từ` mặc định trên điện thoại, đỡ phải gõ từng chữ tiếng Anh sai chính tả.
  3. Có lộ trình `Lấy lại gốc · 4 tuần` và `15 phút/ngày` nghe vừa sức, không bị dọa học 2 tiếng mỗi ngày.
- **Câu nói cửa miệng / cảm xúc thật:** *"Trời ơi mới bấm test đầu vào mà hỏi chi toàn từ dài ngoằng như 'exacerbate', nghe loa trên máy em nó đọc éo éo như máy trả lời tự động á, em chọn đại cho xong!"*
- **Điểm hài lòng:** **6,0 / 10**
- **Xác suất quay lại (7 ngày):** **55%** (quay lại lật thẻ từ vựng là chính, ngại mở lại phần Luyện đề) · **Xác suất trả tiền:** **10%** (học sinh vùng huyện chưa có thẻ ngân hàng/tài khoản chuyển khoản VietQR riêng, cần học miễn phí bền trước).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** `OnboardingWizard` (Bước 2 — `PLACEMENT_TEST_QUESTIONS`, câu Listening `pt-l1..pt-l3` dùng `speakEnglish`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Web Speech API trên máy Android giá rẻ không tải sẵn gói giọng Anh-Mỹ chuẩn nên phát tiếng rất méo/rè hoặc im bặt; khi Diệp bấm nhầm đáp án ở câu 2 trên màn hình cảm ứng, app tự nhảy thẳng sang câu 3 làm em giật mình.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thay `speakEnglish` của 3 câu Listening test đầu vào bằng 3 file MP3 tĩnh nén nhẹ (< 35KB/file, tổng ~100KB) đọc bằng giọng chuẩn như đề LC thật; đồng thời thêm khoảng trễ 250ms có highlight đáp án vừa chạm hoặc nút `Tiếp theo` thay vì nhảy tức khắc; đo tỷ lệ hoàn thành đủ 3 câu Listening trên Android đạt ≥ 95%.
2.
   - **Vị trí/Tính năng cụ thể:** `OnboardingWizard` (Bước 2 — độ khó câu `pt-v4` mức C1 và thiếu nút `"Tôi không biết"`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Học sinh đã chọn lộ trình `Lấy lại gốc (A1–A2+)` ở Bước 1 nhưng vẫn bị hỏi từ C1 (`exacerbate`, `mitigate`, `scrutinize`) gắn nhãn `IELTS / TOEIC 850+`, gây tâm lý "mình dốt quá" ngay phút thứ 2; buộc chọn đại A/B/C/D còn làm lệch kết quả chẩn đoán.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung lựa chọn thứ 5 `"Em chưa biết câu này (bỏ qua không đoán mò)"` và điều chỉnh thích ứng (nếu sai 2 câu A2–B1 đầu thì không hiện câu C1 `pt-v4` nữa, thay bằng câu A1); đo độ chính xác xếp nhóm A1 tăng và giảm tỷ lệ bỏ dở giữa test đầu vào xuống < 15%.
3.
   - **Vị trí/Tính năng cụ thể:** `LoginGate` — tab `Đăng ký` (Email OTP 6 số) trên điện thoại RAM thấp.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi chuyển từ Chrome sang ứng dụng Gmail để đọc mã 6 số rồi quay lại Chrome trên Samsung 3GB RAM, trình duyệt hay tải lại trang làm mất thông tin Email/Tên vừa gõ và phải bấm gửi lại mã chờ 60 giây.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự động lưu nháp `email`, `displayName` và bước đang chờ nhập OTP vào `sessionStorage` trong 10 phút để khi quay lại trình duyệt vẫn giữ nguyên ô nhập 6 số; đo giảm tỷ lệ lỗi gửi lại OTP lần 2 trên Mobile xuống 50%.
4.
   - **Vị trí/Tính năng cụ thể:** `DictationView` (Tab `Nghe video`) — danh sách 18 video trên Mobile 390px và ảnh thumbnail YouTube (`i.ytimg.com`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mạng 4G yếu làm nhiều ảnh bìa YouTube vỡ thành ô xám rỗng rất xấu; trang cuộn dài 8.482px (gần 10 màn hình điện thoại) làm máy Android yếu bị giật nhẹ khi kéo.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm ảnh fallback đồ họa SVG/gradient nhẹ theo chủ đề khi `onError` ảnh YouTube, áp dụng `loading="lazy"` + thu gọn thẻ thành layout ngang 1 hàng (thumbnail nhỏ bên trái + tiêu đề/mức độ bên phải) để rút chiều cao danh sách Mobile xuống dưới 3.200px; đo giảm lỗi broken image về 0%.
5.
   - **Vị trí/Tính năng cụ thể:** `HomeView` — `StarterChecklistCard` trên màn hình di động.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dòng chữ `"Nạp bộ từ vựng khởi đầu vào sổ ôn FSRS"` vừa bị cắt mất đuôi bằng dấu `...` trên màn hình hẹp, vừa chứa chữ `"FSRS"` khiến học sinh lớp 11 không hiểu là cái gì, còn nút `Mở bộ từ sẵn` chỉ cao 17px rất dễ bấm hụt.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đổi nhãn sang ngôn ngữ đời thường `"Nạp bộ từ vựng khởi đầu vào Sổ từ"` (cho phép xuống 2 dòng thay vì `truncate`) và nâng nút hành động thành pill button cao tối thiểu 36px; đo tăng tỷ lệ hoàn thành bước 2–5 trong `StarterChecklistCard` thêm +25%.

---

### U003 — Lê Hoàng Bảo Nam (Học sinh lớp 10 chuyên Lý · Đà Nẵng)

#### 1. Hồ sơ
- **Mã:** `U003`
- **Họ tên & Nhóm đối tượng:** Lê Hoàng Bảo Nam · Học sinh lớp 10 Lý, THPT Phan Châu Trinh (Đà Nẵng)
- **Trình độ / Chức danh:** Học sinh THPT giỏi Toán–Lý · Trình độ **TOEIC ~320** (tư duy logic tốt, làm ngữ pháp có công thức rất nhanh nhưng ghét học vẹt từ vựng và nghe kém)
- **Thiết bị & Bối cảnh thật:** Laptop Acer Aspire 3 cũ (Windows 10, màn hình 1366×768) dùng chuột rời, học tối cuối tuần.
- **Mục tiêu & Nỗi đau chính:** Muốn học tiếng Anh theo kiểu hệ thống logic (công thức, sơ đồ) thay vì chép phạt từ vựng; dễ chán nếu phải nghe giảng dài dòng.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Vào thẳng `/` từ Chrome trên Laptop → chờ `SplashIntro` → tạo tài khoản Email OTP → làm test 10 câu (đúng 6/10, ngữ pháp 3/3, nghe 1/3) → mở `HomeView` thấy 4 khối nhiệm vụ hơi lặp ý giữa `Nhiệm vụ hôm nay` và `5 bước làm quen` → sang `Từ vựng` → `Sổ từ của tôi` bật thử chế độ `Sơ đồ tư duy` (`VocabMindMap`) → sang `Luyện đề` → `Đi chợ Tự lắp đề` chọn chủ đề `Xây dựng & Kỹ thuật` + `Bị động & Điều kiện`, lắp 15 câu → mở `Ôn nhanh trước khi thi` → làm bài xong xem `Lộ trình` (`ExamRoadmapMindMap`).

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Tính năng `Đi chợ Tự lắp đề` cho chọn đúng chủ đề `Xây dựng & Kỹ thuật` và đúng mảng ngữ pháp muốn cày — đúng gu tư duy mô-đun của dân khối A.
  2. Chế độ `Sơ đồ tư duy` (`VocabMindMap`) và `ExamRoadmapMindMap` trực quan, không giống sách giáo khoa nhàm chán.
  3. Có `CommandPalette` (`Ctrl+K`) và phím tắt lật thẻ trên máy tính, thao tác nhanh.
- **Câu nói cửa miệng / cảm xúc thật:** *"Cái Đi chợ tự lắp đề hay nha, nhưng mà tôi mới nạp 2 bộ từ 50 chữ vô chơi thử sơ đồ tư duy cái nó báo chạm trần 100 từ gói Free luôn, cụt hứng ghê."*
- **Điểm hài lòng:** **7,5 / 10**
- **Xác suất quay lại (7 ngày):** **70%** (thích `Đi chợ` và `VocabArcadeView`) · **Xác suất trả tiền:** **25%** (học sinh lớp 10 chưa gấp thi TOEIC, chỉ mua nếu có gói Học sinh rẻ hơn hoặc nạp bằng thẻ cào/MoMo tiền tiêu vặt).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** `VocabDeckLibrary` (44 bộ từ, mỗi bộ 50 từ) × giới hạn 100 từ FSRS của gói Free (`plan-entitlements.ts`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở `OnboardingWizard`, Nam đã nạp 20 từ starter, sau đó vào `Bộ từ có sẵn` nạp thêm 1 bộ 50 từ là lên 70 từ; nạp tiếp bộ thứ 2 (50 từ) lập tức bị chặn nửa chừng vì trần 100 từ — cảm giác bị "bẫy" ngay ngày đầu trải nghiệm.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép người dùng chọn **"Nạp 15 từ đầu của bộ này"** (thay vì bắt buộc nạp trọn 50 từ/lần) kèm thanh hiển thị `Đang dùng 70/100 từ miễn phí` ngay đầu `VocabDeckLibrary`; đo giảm 60% số lần đụng trần 100 từ bất ngờ trong ngày đầu tiên.
2.
   - **Vị trí/Tính năng cụ thể:** `OnboardingWizard` (Bước 3) — dropdown `Đổi lộ trình mục tiêu` và danh sách `Bộ từ vựng khởi đầu đi kèm`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dù Bước 1 đã ẩn `IELTS 6.5+` đúng chuẩn Wave 1, nhưng sang Bước 3 dropdown `Đổi lộ trình mục tiêu` vẫn hiện `IELTS 6.5+ (B1+ – C1)` và danh sách Starter Pack vẫn hiện `IELTS Band 6.5 – 8.0`; gây khó hiểu về nhất quán sản phẩm.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lọc đồng bộ `SHOW_IELTS_TRACK` cho cả `<select>` lộ trình ở Bước 3, `VOCAB_STARTER_PACKS` và tab `IELTS Academic` trong `VocabDeckLibrary`; đảm bảo 0% lộ nội dung IELTS bị ẩn ở Wave 1 khi kiểm thử tự động.
3.
   - **Vị trí/Tính năng cụ thể:** `HomeView` — hai khối `Daily Missions Card` (3 nhiệm vụ tick tay) và `StarterChecklistCard` (5 bước làm quen).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hai khối đặt sát nhau đều có thanh tiến độ xanh lá và nút dẫn tới cùng các tab (`Từ vựng`, `Luyện đề`, `Nghe video`), khiến người mới nhìn vào tưởng phải làm cả 8 việc cùng lúc; thêm nữa nhiệm vụ trong `Daily Missions` lại cho bấm tick tay hoàn thành dù chưa hề làm bài!
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gộp hiển thị theo giai đoạn: khi chưa hoàn thành `5 bước làm quen`, thu gọn `Daily Missions` thành 1 dòng hoặc tự động đánh dấu hoàn thành nhiệm vụ theo tiến độ học thật (không để tick tay giả) cho đến khi hoàn tất ngày 1; giảm thời gian ra quyết định click đầu tiên trên `HomeView` từ > 20s xuống < 7s.
4.
   - **Vị trí/Tính năng cụ thể:** `SplashIntro.tsx` (2,1 giây mỗi lần tải lại app).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mỗi lần F5 hoặc mở lại tab học trên Laptop, phải ngồi nhìn logo cuốn sách mở 2,1 giây mà không có nút `Bỏ qua` hay lưu cờ `đã xem trong phiên`, khá khó chịu với người quen thao tác nhanh bằng phím tắt.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chỉ hiện `SplashIntro` tối đa 1 lần mỗi phiên trình duyệt (`sessionStorage`) và cho phép bấm bất kỳ phím nào hoặc click để bỏ qua ngay lập tức; giảm thời gian Time-to-First-Interaction của người quay lại trong ngày từ 2,1s xuống < 0,3s.
5.
   - **Vị trí/Tính năng cụ thể:** `CustomExamBuilderPanel` (`Đi chợ Tự lắp đề`) — tỷ lệ câu hỏi Listening quá ít (19/300 câu = 6,3%).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nam yếu kỹ năng Nghe (test đầu vào 1/3), muốn vào `Đi chợ Tự lắp đề` luyện riêng câu Nghe ngắn theo chủ đề kỹ thuật nhưng ngân hàng gần như toàn Part 5 (79,7%), không chọn riêng được gói 15 câu Nghe ngắn.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung bộ lọc chọn kỹ năng (`Đọc Part 5–6` / `Nghe ngắn Part 1–2`) và tăng dần ngân hàng Mini-Listening từ 19 lên ít nhất 60 câu ở mức 450–550; đo tỷ lệ người yếu Listening sử dụng `Đi chợ` tăng từ < 10% lên ≥ 30%.

---

### U004 — Phạm Thảo Nhi (Học sinh lớp 12 · Cần Thơ)

#### 1. Hồ sơ
- **Mã:** `U004`
- **Họ tên & Nhóm đối tượng:** Phạm Thảo Nhi · Học sinh lớp 12, THPT Châu Văn Liêm (Cần Thơ)
- **Trình độ / Chức danh:** Học sinh THPT · Trình độ **TOEIC ~240** (ngại đọc chữ nhỏ, sợ tiếng Anh giao tiếp vì phát âm sai)
- **Thiết bị & Bối cảnh thật:** OPPO A17k (màn hình nhỏ 6.56" HD+, nút cảm ứng hơi nhạy trượt) + tai nghe dây hỏng 1 bên, hay học lúc 22h30 sau khi phụ mẹ dọn quán bún.
- **Mục tiêu & Nỗi đau chính:** Cần gỡ điểm môn Anh học kỳ 2 và muốn luyện nghe quen tai từ từ. Buổi tối học rất mệt mắt, gặp giao diện chói hoặc chữ dày là buồn ngủ ngay.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Vào `/` trên Chrome điện thoại → đăng ký OTP → làm `OnboardingWizard` chọn `Lấy lại gốc`, bỏ qua test 3 phút (`Để sau` / `Tôi đã biết trình độ`) → vào `HomeView` → thấy `StarterChecklistCard` đã tự tick xanh bước 1 dù chưa làm test, trong khi phía trên `Banner Test 3 phút` vẫn giục làm test → bấm bật Dark Mode trong `AccountProfileModal` → sang `Từ vựng` → `Luyện nhanh` chơi `Nối Bóng Siêu Tốc` (`MatchRushGame`) và `Ghép Chữ Kho Báu` → sang `Luyện đề` mở thử `WordNest TOEIC 450–550 · Bộ 1 (LC)` bấm nghe câu 1–10.

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Có chế độ Dark Mode dịu mắt cực kỳ hợp để học lúc 11 giờ đêm trong phòng tắt đèn.
  2. Chơi `Nối Bóng Siêu Tốc` 60 giây tỉnh ngủ hẳn, nhớ mặt chữ nhanh hơn ngồi chép vở nhiều.
  3. Trong đề Listening `450–550 Bộ 1`, tốc độ đọc chậm vừa phải (-4%) và có nút loa riêng từng câu ở chế độ `Học kèm AI` nên nghe không kịp bấm nghe lại được liền.
- **Câu nói cửa miệng / cảm xúc thật:** *"Ủa sao mới bỏ qua bài test mà ở dưới cái bảng 5 bước nó tick xanh là em làm rồi, còn ở trên lại kêu em chưa làm test vậy cà? Rối ngang luôn!"*
- **Điểm hài lòng:** **6,5 / 10**
- **Xác suất quay lại (7 ngày):** **60%** (thích game nối bóng và nút Dark Mode) · **Xác suất trả tiền:** **15%** (tiền tiêu vặt ít, chỉ mua nếu được chia chung tài khoản hoặc có ưu đãi học sinh 99k/năm).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** `StarterChecklistCard.tsx` (dòng 50: `done: Boolean(placementProfile) || onboardingCompleted`) vs `HomeView.tsx` (`home-placement-banner`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi Nhi bấm `Để sau` hoặc `Tôi đã biết trình độ` trong `OnboardingWizard`, cờ `onboardingCompleted` thành `true` nên Bước 1 `"Đo trình độ đầu vào & chọn mục tiêu học"` trong `StarterChecklistCard` lập tức tick xanh hoàn thành, mâu thuẫn trực tiếp với banner phía trên vẫn nhắc `"Chưa biết mình đang ở mức nào? Làm bài kiểm tra đầu vào 3 phút"`.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tách điều kiện hoàn thành Bước 1 thành `Boolean(placementProfile)` (chỉ tick xanh khi đã làm test thật) hoặc đổi chữ Bước 1 thành `"Chọn mục tiêu học"` nếu đã hoàn thành không qua test; loại bỏ 100% mâu thuẫn trạng thái giữa 2 thẻ trên `HomeView`.
2.
   - **Vị trí/Tính năng cụ thể:** `ExamView` (thẻ bộ đề trên Mobile 390px) — các nút `Listening (LC)`, `Reading (RC)`, `Lưu`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên điện thoại OPPO màn nhỏ, nút `Listening (LC)` và `Reading (RC)` chỉ cao 24px, nút `Lưu` 54×25px — Nhi bấm vào `Listening` mà trượt sang `Reading` 2 lần liền trong phòng tối.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tăng chiều cao tối thiểu mọi nút CTA trên thẻ đề `ExamView` lên `min-h-[40px]` (chuẩn chạm ngón cái) và tăng khoảng cách `gap-2.5` giữa 2 nút LC/RC; đo tỷ lệ bấm nhầm/bấm lặp trong 2 giây trên Mobile giảm xuống < 2%.
3.
   - **Vị trí/Tính năng cụ thể:** `HomeView` — thanh `Mục tiêu hôm nay 0/15` ở header trên cùng.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Chỉ ghi con số `0/15` mà không ghi đơn vị là 15 từ, 15 phút hay 15 câu hỏi; Nhi chơi xong 2 ván `Nối Bóng Siêu Tốc` quay lại thấy vẫn không rõ cách nào để thanh đó đầy.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ghi rõ đơn vị `0/15 lượt học hôm nay` kèm tooltip/chú thích 1 dòng `"Mỗi thẻ lật, câu đề hoặc câu nghe chép tính +1 lượt"`; đo tỷ lệ người mới hoàn thành 100% mục tiêu ngày đầu tăng thêm +20%.
4.
   - **Vị trí/Tính năng cụ thể:** `ExamStudio` trên Mobile — chuyển đổi giữa tab `Đề thi` và tab `Cô My` + nút chuyển câu `‹ / ›` (`28×28px`) trong `TutorDrawerPanel`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi mở đề Listening trên điện thoại, muốn hỏi Cô My một câu phải bấm chuyển sang tab `Cô My`, đọc xong lại quên mất tranh Part 1 vừa nãy nhìn sao nên phải bấm qua lại liên tục; nút mũi tên `28×28px` quá bé.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị mini-preview câu hỏi/ảnh đang hỏi (thu gọn được) ngay đầu `TutorDrawerPanel` trên Mobile và tăng kích thước nút `‹ / ›` lên `36×36px` (`w-9 h-9`); giảm số lần chuyển qua lại giữa 2 tab trên 1 câu hỏi từ 4 lần xuống ≤ 1 lần.
5.
   - **Vị trí/Tính năng cụ thể:** Chế độ bật Dark Mode ở `AccountProfileModal` (ẩn sâu trong avatar góc trên).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở `LoginGate` có nút hình mặt trăng đổi Sáng/Tối ngay góc trên rất tiện, nhưng khi đăng nhập vào trong app rồi thì nút mặt trăng biến mất, Nhi phải mò gần 2 phút mới thấy trong mục Tài khoản.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đặt lại 1 nút toggle Sáng/Tối nhỏ gọn ở thanh topbar hoặc ngay đầu menu cài đặt nhanh trong app giống `LoginGate`; đo tăng tỷ lệ người dùng buổi tối (21h–24h) kích hoạt Dark Mode lên ≥ 40%.

---

### U005 — Đỗ Gia Huy (Học sinh lớp 11 · Hà Nội)

#### 1. Hồ sơ
- **Mã:** `U005`
- **Họ tên & Nhóm đối tượng:** Đỗ Gia Huy · Học sinh lớp 11, THPT Cầu Giấy (Hà Nội)
- **Trình độ / Chức danh:** Học sinh THPT · Trình độ **TOEIC ~340** (nghe hiểu loáng thoáng từ khóa nhưng ngữ pháp lủng củng, sai nhiều thì và từ loại)
- **Thiết bị & Bối cảnh thật:** iPad Gen 9 (iPadOS Safari) kèm bàn phím rời Bluetooth, nhà có WiFi mạnh, bố mẹ sẵn sàng chi tiền học nếu app thực sự hiệu quả.
- **Mục tiêu & Nỗi đau chính:** Muốn lấy chứng chỉ TOEIC 650+ ngay năm lớp 11–12 để miễn thi/cộng điểm xét tuyển đại học. Đã từng tải 3 app học từ vựng nhưng bỏ sau 1 tuần vì chỉ học từ rời rạc, vào đề vẫn không làm được.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Đọc kỹ `/gioi-thieu` (thích thông điệp *"Học từ vựng đi thẳng vào phòng thi"*) → xem `/bang-gia` (bấm thử `Thanh toán VietQR ngay` trước khi đăng nhập để xem giá cuối → bị báo lỗi 401 sau khi bấm `Tạo mã VietQR`) → quay sang `/` đăng ký tài khoản → làm bài test 3 phút (đúng 6/10) → vào `Luyện đề` mở `WordNest TOEIC 450–550 · Bộ 1 (RC)` bấm `Ôn nhanh trước khi thi` (`ExamWarmupModal`) lưu 15 từ khóa vào Sổ từ → làm thử 20 câu Part 5 → hỏi Cô My 3 lượt/ngày → xem tab `Tiến độ` và bấm thử nút luyện Part 5 yếu.

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Luồng `Ôn nhanh trước khi thi` (`ExamWarmupModal`) cho xem trước từ khóa + bẫy đề rồi lưu 1 chạm vào Sổ từ — giải quyết đúng nỗi đau "học từ một đằng, làm đề một nẻo".
  2. Gói `Gia Sư Pro 149.000đ/3 tháng` (chỉ ~50k/tháng) quá rẻ so với đi học thêm ở trung tâm ngoài Hà Nội (2–3 triệu/tháng).
  3. Cô My trò chuyện nối tiếp nhớ mạch câu hỏi (Lượt 2 hỏi lại *"Sao câu 107 không dùng because of ạ?"* cô trả lời thẳng luôn, không lặp lại bài dài).
- **Câu nói cửa miệng / cảm xúc thật:** *"Ơ trên trang bảng giá em chưa đăng nhập, ấn 'Tạo mã VietQR' nó mới bắn lỗi 401, mà lúc trong Tiến độ ấn nút luyện Part 5 nó lại chỉ đẩy em về kho đề bắt tự chọn chứ không mở luôn Part 5!"*
- **Điểm hài lòng:** **8,0 / 10**
- **Xác suất quay lại (7 ngày):** **80%** · **Xác suất trả tiền:** **45%** (sẵn sàng nhờ bố chuyển khoản gói `Gia Sư Pro 3 tháng` nếu thử xong Bộ 1 thấy tiến bộ rõ).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** Trang `/bang-gia` → `BillingCheckoutModal` khi người dùng chưa đăng nhập.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người chưa đăng nhập vẫn mở được `BillingCheckoutModal`, chọn gói, nhập mã giảm giá rồi bấm `Tạo mã VietQR` mới nhận thông báo lỗi 401 — vừa mất công thao tác vừa gây cảm giác hệ thống thanh toán đang bị lỗi.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ngay khi mở `BillingCheckoutModal` trong trạng thái chưa đăng nhập, thay nút `Tạo mã VietQR` bằng nút `Đăng nhập / Tạo tài khoản để nhận mã VietQR (30 giây)` và tự động mở lại đúng gói đã chọn sau khi login xong; đo tăng tỷ lệ chuyển đổi checkout từ `/bang-gia` thêm +30%.
2.
   - **Vị trí/Tính năng cụ thể:** Tab `Tiến độ` (`ProgressView`) → bảng phân tích 7 Part TOEIC → hàm `handlePracticePart`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi Huy bấm nút luyện ngay vào `Part 5` (mảng yếu nhất), app chỉ chuyển sang tab `Luyện đề` kèm dòng toast nhắc tự chọn đề, làm đứt mạch hứng thú đang muốn sửa lỗi ngay lập tức.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nối thẳng `handlePracticePart(part)` vào hành động tự mở `Đi chợ Tự lắp đề` đã tick sẵn dạng Part 5/6 hoặc nhảy đúng tới câu đầu tiên của Part đó trong bộ đề chưa hoàn thành; đo tỷ lệ hoàn thành phiên luyện ngay sau khi xem `ProgressView` tăng từ ~15% lên ≥ 55%.
3.
   - **Vị trí/Tính năng cụ thể:** `ExamView` (Thẻ bộ đề) vs tuyên bố trên `/gioi-thieu` (`"Chọn làm toàn đề hoặc tách riêng từng phần Part 1 đến Part 7"`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên `/gioi-thieu` quảng cáo tách làm riêng từng Part, nhưng vào `ExamView` mở `Listening (LC)` hay `Reading (RC)` là nhảy thẳng vào bài 100 câu bấm giờ 45p/75p, không có nút chọn `Chỉ làm Part 5 (15p)` hay `Chỉ làm Part 1–2 (10p)` ngay trước khi vào phòng thi.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm hộp thoại chọn nhanh trước khi vào `ExamStudio` gồm `Làm trọn đề 100 câu` và `Luyện lẻ từng Part (tự tính giờ riêng theo Part)`; đảm bảo trải nghiệm khớp 100% cam kết trên `/gioi-thieu` và tăng số phiên luyện đề hoàn tất của học sinh có quỹ 15–30p/ngày thêm +40%.
4.
   - **Vị trí/Tính năng cụ thể:** Hạn mức Cô My gói Free (`3 lượt/ngày`) khi hỏi nối tiếp Lượt 2–3 trên cùng 1 câu hỏi.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Huy hỏi Cô My câu 107 hết 1 lượt, hỏi nối tiếp 2 câu ngắn làm rõ thêm là hết sạch 3 lượt cả ngày — chưa kịp trải nghiệm hỏi Cô My ở phần Listening hay từ vựng.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị bộ đếm rõ ràng `Còn 2/3 lượt Cô My hôm nay` ngay cạnh nút gửi chat và tính trọn 1 câu hỏi + tối đa 1 câu hỏi nối tiếp làm rõ trong cùng 1 lượt (hoặc tặng 5 lượt trong 3 ngày đầu tài khoản mới); đo tăng tỷ lệ người dùng thử trọn vẹn Cô My ở cả LC & RC thêm +35%.
5.
   - **Vị trí/Tính năng cụ thể:** Trang `/gioi-thieu` — thiếu mẫu nghe thử giọng Cô My thật.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trang giới thiệu kể nhiều về Cô My kèm 1-1 giọng tự nhiên nhưng chỉ có văn bản và `InteractiveExamPreview` im lặng, khiến Huy lúc đọc ban đầu còn nghi ngờ "chắc lại là giọng Google dịch".
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn 1 thanh audio player 18 giây nghe thử 1 đoạn giảng mẫu giọng `Aoede` của Cô My ngay trong thẻ `InteractiveExamPreview` trên `/gioi-thieu`; đo tăng tỷ lệ bấm nút `Bắt đầu học miễn phí` của người nghe thử đạt ≥ 45%.

---

### U006 — H'Lan Êban (Học sinh lớp 12 nội trú · Đắk Lắk)

#### 1. Hồ sơ
- **Mã:** `U006`
- **Họ tên & Nhóm đối tượng:** H'Lan Êban · Học sinh lớp 12 trường THPT Dân tộc Nội trú tỉnh Đắk Lắk
- **Trình độ / Chức danh:** Học sinh THPT · Trình độ **TOEIC ~160** (mất gốc hoàn toàn, đọc câu tiếng Anh dài trên 8 chữ là dừng lại, vốn từ chưa tới 150 từ)
- **Thiết bị & Bối cảnh thật:** Xiaomi Redmi 9A cũ (2GB RAM, màn hình lag khi mở nhiều hiệu ứng) + WiFi ký túc xá chập chờn buổi tối, học chung phòng nên chỉ dám nghe qua tai nghe nhỏ.
- **Mục tiêu & Nỗi đau chính:** Cần qua môn Tiếng Anh thi tốt nghiệp để đỗ ngành Sư phạm Tiểu học. Rất sợ bị chê cười khi hỏi mấy câu cơ bản kiểu "tính từ là gì", "đọc chữ này ra sao".

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Mở link trên điện thoại → đăng ký bằng Gmail trường → vào `OnboardingWizard` chọn `Lấy lại gốc (A1–A2+)` + `15 phút/ngày` → làm bài test đầu vào được 2/10 (cả 2 câu đúng là do đoán) → ở Bước 3 hệ thống nạp bộ `Giao Tiếp Hằng Ngày (A2–B1)` gồm `appreciate`, `overwhelmed`, `enthusiastic`, `worthwhile` → mở `Ôn hôm nay` thấy nhiều từ quá dài và khó đọc → mở `Luyện đề` bấm `450–550 Bộ 1 (RC)` đọc lời giải câu 101–105 gặp cụm `"đại từ sở hữu"`, `"tân ngữ"`, `"trợ động từ"` không hiểu nổi → bấm hỏi Cô My *"Cô ơi tân ngữ là gì ạ?"* thấy cô trả lời nhẹ nhàng nhưng dùng hết 3 lượt rất nhanh.

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Hỏi Cô My mấy câu rất căn bản mà cô giải thích dịu dàng, không bị ngại như giơ tay hỏi trước cả lớp.
  2. Thẻ từ vựng có nút loa đọc từng chữ giúp biết cách phát âm đúng thay vì tự đoán theo mặt chữ tiếng Việt.
  3. Có thanh `OfflineStatusBanner` báo rõ khi WiFi ký túc xá mất mạng để không bị mất thẻ vừa lật.
- **Câu nói cửa miệng / cảm xúc thật:** *"Em chọn Lấy lại gốc rồi mà bộ từ đầu tiên đã cho chữ 'overwhelmed' với 'enthusiastic' dài 12 chữ cái, em đọc méo cả miệng vẫn không nhớ nổi..."*
- **Điểm hài lòng:** **5,5 / 10**
- **Xác suất quay lại (7 ngày):** **50%** (dễ nản nếu 3 ngày đầu gặp toàn từ vượt sức A2–B1) · **Xác suất trả tiền:** **5%** (hoàn cảnh học sinh nội trú không có ngân sách, phụ thuộc gói Free hoặc suất tài trợ CLB/trường học).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** `OnboardingWizard` (Bước 3) & `src/lib/starter-packs.ts` — bộ từ đề xuất cho lộ trình `foundation` (`pack-daily-a2-b1`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dù chọn `Lấy lại gốc (A1–A2+)`, app vẫn chỉ nạp bộ `pack-daily-a2-b1` với các từ quá khó cho người 160 điểm như `overwhelmed`, `enthusiastic`, `worthwhile`, `awkward`, `hesitate` — thiếu hẳn bậc **A0–A1 siêu cơ bản** (như `work`, `price`, `open`, `close`, `morning`, `need`, `help`, `send`).
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tạo mới bộ `pack-zero-a0-a1` (30 từ lõi siêu ngắn 1–2 âm tiết cho người mất gốc 150–250 điểm) và gán làm mặc định khi test đầu vào ≤ 3/10; đo tỷ lệ thuộc thẻ sau 3 ngày của nhóm mất gốc tăng từ ~25% lên ≥ 65%.
2.
   - **Vị trí/Tính năng cụ thể:** Lời giải `toeic-ai-450-t1-rc.json` & `QuickExplanationCard` — mật độ thuật ngữ ngữ pháp hàn lâm (`tân ngữ`, `đại từ phản thân`, `ngoại động từ`, `mệnh đề`, `V-bare`, `từ hạn định`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người mất gốc hoàn toàn đọc câu `"động từ 'deliver' là ngoại động từ; phía sau chỗ trống không có tân ngữ"` như đọc mã mật, phải tốn lượt Cô My để hỏi ngược lại định nghĩa tiếng Việt.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tooltip/chú thích 1 chạm (hoặc nút bật `Chế độ giải thích bình dân`) giải nghĩa ngắn gọn các từ khóa ngữ pháp ngay trong thẻ giải thích (VD: `tân ngữ = vật/người chịu tác động của hành động`, `V-bare = động từ nguyên gốc không thêm s/ed/ing`); đo giảm 50% câu hỏi lặp về khái niệm cơ bản và tăng điểm đánh giá "dễ hiểu" của nhóm < 300 lên ≥ 8/10.
3.
   - **Vị trí/Tính năng cụ thể:** `FlashcardView` — thiếu nút đọc chậm (`0.7x`) và tách âm tiết cho từ dài.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi gặp từ 3–4 âm tiết như `convenient`, `announcement`, loa đọc tốc độ bình thường khiến H'Lan không bắt kịp từng âm để nhại theo; nhìn phiên âm IPA `/əˈnaʊns.mənt/` càng bối rối vì chưa từng được học bảng IPA.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút `Nghe chậm (0.7x)` cạnh nút loa trên `FlashcardView` và hiển thị thêm dòng tách nhịp đọc dễ nhìn (VD: `a-NAUNS-mənt`) cạnh IPA chuẩn; đo tăng tỷ lệ bấm nghe phát âm lặp lại trên thẻ từ vựng thêm +40%.
4.
   - **Vị trí/Tính năng cụ thể:** Hiệu năng tải ban đầu (`SplashIntro` + chuyển tab có `framer-motion` swipe) trên điện thoại 2GB RAM (Redmi 9A).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Animation hạt sáng ở `SplashIntro` và hiệu ứng vuốt thẻ nặng làm khung hình trên Redmi 9A giật khựng 1–2 giây, có lúc bấm nút `Tốt` không ăn ngay khiến bấm đúp thành đánh giá luôn thẻ sau.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tùy chọn `Chế độ Tiết kiệm & Máy nhẹ` (tự động tắt hạt sáng `SplashIntro`, tắt animation kéo thả, dùng chuyển thẻ fade nhẹ) và khóa nút đánh giá trong 300ms sau khi bấm; giảm tỷ lệ bấm nhầm đúp thẻ trên máy Android RAM ≤ 3GB xuống 0%.
5.
   - **Vị trí/Tính năng cụ thể:** `HomeView` trên Mobile (`scrollH: 3.509px`, 4 khối hướng dẫn xếp chồng).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mới mở màn hình `Hôm nay` trên điện thoại đã thấy quá nhiều thẻ, chữ và thanh phần trăm nối dài 4 màn hình, tạo cảm giác áp lực như phải học cả núi bài tập.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thiết kế chế độ `Hôm nay Tối giản` cho tài khoản mới 7 ngày đầu: chỉ hiện 1 thẻ duy nhất **"Việc duy nhất hôm nay (10 phút): Ôn 10 từ + Làm 5 câu dễ"** ở nửa trên màn hình, ẩn gọn lộ trình tuần vào nút mở rộng; đo tăng tỷ lệ bấm vào phiên học đầu tiên trong vòng 15 giây từ ~45% lên ≥ 80%.

---

### U007 — Vũ Tuấn Kiệt (Học sinh lớp 12 dân lập · Bình Dương)

#### 1. Hồ sơ
- **Mã:** `U007`
- **Họ tên & Nhóm đối tượng:** Vũ Tuấn Kiệt · Học sinh lớp 12, trường THPT dân lập tại TP. Thủ Dầu Một (Bình Dương)
- **Trình độ / Chức danh:** Học sinh THPT · Trình độ **TOEIC ~210** (rất thiếu kiên nhẫn đọc chữ dài, nghiện game mobile, chú ý tối đa 3–5 phút)
- **Thiết bị & Bối cảnh thật:** iPhone SE 2020 (màn hình rất nhỏ 4.7 inch, rộng 375px) + 4G VinaPhone, hay mở app lúc giờ ra chơi hoặc trước khi vào trận Liên Quân.
- **Mục tiêu & Nỗi đau chính:** Bố mẹ bắt mỗi ngày phải học tiếng Anh 15 phút mới cho chơi game. Ghét giao diện nhiều chữ như tờ giấy thi, chỉ thích cái gì có điểm số, thanh máu, đánh boss nhanh gọn.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Vào `/gioi-thieu` trên iPhone SE 2020 thấy trang kéo dài bất tận (hơn 7.300px) → bỏ lướt luôn bấm `Bắt đầu học miễn phí` → bực vì phải đăng ký OTP không cho chơi thử ngay → vào `OnboardingWizard` tắt luôn bằng dấu `X` → trên `HomeView` bấm sang `Từ vựng` → `Luyện nhanh` → mê tít `Đấu Trường Boss` (`VocabBossBattleGame`), `Gỡ Ngòi Nổ` (`WordBombGame`) và `Phi Thuyền Từ Vựng` (`AirCombatView`) → chơi liền 25 phút → mở thử `Luyện đề` thấy bài 100 câu trên màn 4.7 inch nhỏ xíu liền thoát ra chơi tiếp Arcade.

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. 6 mini-game trong `VocabArcadeView` (đặc biệt `Đấu Trường Boss` RPG 5 tầng và `Phi Thuyền Từ Vựng` 60fps) chơi cuốn thật sự, không bị "giả trân" như mấy app giáo dục cũ.
  2. Dù sổ từ của mình chưa có từ nào, Arcade vẫn tự dùng bộ từ mẫu (`CURATED_ARCADE_WORDS`) cho vào bắn/đánh boss được ngay.
  3. Có hệ thống Rank, Sao, Daily Quest và nút tắt nhạc nền BGM tiện lúc đang ngồi trong lớp.
- **Câu nói cửa miệng / cảm xúc thật:** *"Cái mục Đấu Trường Boss với Phi Thuyền cuốn vãi, mà sao trang giới thiệu dài như cái sớ mà chẳng khoe 6 cái game này lên đầu để tui vô lẹ hơn?"*
- **Điểm hài lòng:** **6,5 / 10**
- **Xác suất quay lại (7 ngày):** **65%** (quay lại cày Rank ở `VocabArcadeView` là chính) · **Xác suất trả tiền:** **15%** (chưa thấy lý do mua gói vì game Arcade vẫn chơi miễn phí được bằng bộ từ mẫu).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** `LoginGate` — thiếu chế độ "Chơi thử / Học thử 1 phút không cần đăng ký" (Guest Demo).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người trẻ thiếu kiên nhẫn như Kiệt gặp màn hình bắt nhập Email + chờ OTP 6 số khi chưa biết bên trong có gì hay rất dễ thoát app ngay sau 15 giây.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút `"Học thử nhanh không cần tài khoản (5 phút)"` ngay dưới nút Google ở `LoginGate`, cho vào thử 1 ván `Nối Bóng` hoặc 5 câu Part 5 rồi mới mời lưu tiến độ bằng tạo tài khoản; đo tăng tỷ lệ chuyển đổi từ khách vào `/` sang người đăng ký hoàn tất thêm +25%.
2.
   - **Vị trí/Tính năng cụ thể:** Màn hình nhỏ `375×667` (iPhone SE 2020) — `StarterChecklistCard` (nút `Chỉ tay 30s` ẩn chữ chỉ còn icon la bàn `36×28px`) và `ExamView` (nút LC/RC cao `24px`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên màn hình 4.7 inch, các nút nhỏ chi chít làm ngón tay cái bấm trượt liên tục; biểu tượng la bàn không có chữ khiến Kiệt tưởng là nút cài đặt la bàn/định vị nên chẳng bao giờ bấm.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiện nhãn ngắn `"Hướng dẫn"` thay vì ẩn sạch chữ trên Mobile nhỏ, nâng tất cả touch target chính lên tối thiểu `40×40px` trên viewport ≤ 390px; đo giảm lỗi mis-tap (click trượt vùng ngoài nút) trên màn hình ≤ 390px xuống < 3%.
3.
   - **Vị trí/Tính năng cụ thể:** Kết nối giữa `VocabArcadeView` (chơi game) và `FlashcardView` / Sổ từ FSRS.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Kiệt bắn sai và thua boss ở nhiều từ mới trong `CURATED_ARCADE_WORDS`, nhưng kết thúc ván game không có nút `"Lưu các từ vừa sai vào Sổ từ để mai ôn"` — chơi xong vui nhưng kiến thức trôi tuột.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm danh sách 3–5 từ trả lời sai ngay màn hình tổng kết ván game kèm 1 nút `"Lưu vào Sổ từ"` và tự cộng điểm vào `Mục tiêu hôm nay`; đo ≥ 35% người chơi Arcade lưu từ sai vào FSRS sau mỗi phiên.
4.
   - **Vị trí/Tính năng cụ thể:** Trang `/gioi-thieu` trên Mobile (`7.309px`, ~8,6 màn hình điện thoại).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Quá nhiều khối chữ dài khiến học sinh cấp 3 không bao giờ cuộn quá 20% trang; các tính năng cực hút Gen Z như 6 mini-game từ vựng lại không hề có ảnh chụp minh họa nào trên `/gioi-thieu`.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Rút gọn chiều dài `/gioi-thieu` Mobile xuống ≤ 4.200px bằng cách gom 3 trụ cột thành dạng tab/carousel vuốt ngang có ảnh chụp thật (Phòng thi, Cô My, Đấu Trường Boss); đo tăng scroll-depth trung bình trên Mobile từ < 30% lên ≥ 65%.
5.
   - **Vị trí/Tính năng cụ thể:** `ExamView` — thiếu định dạng "Mini-Exam 5 phút (10 câu)" cho người mới sợ bài 100 câu.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mở `Luyện đề` thấy ngay `LC 100 câu · 45p` và `RC 100 câu · 75p`, Kiệt nhìn thời lượng 75 phút là bỏ chạy ngay vì chưa biết `Đi chợ Tự lắp đề` có thể chọn ít câu hơn.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đặt 1 thẻ nổi bật ngay đầu tab `Luyện đề` cho người mới: `"Khởi động 5 phút — 10 câu TOEIC siêu dễ (có Cô My chấm ngay)"` dẫn thẳng vào bài 10 câu lắp sẵn; đo tăng tỷ lệ người mất gốc hoàn thành bài luyện đề đầu tiên trong ngày 1 thêm +45%.

---

### U008 — Bùi Khánh Linh (Học sinh lớp 10 · Hải Phòng)

#### 1. Hồ sơ
- **Mã:** `U008`
- **Họ tên & Nhóm đối tượng:** Bùi Khánh Linh · Học sinh lớp 10, THPT Trần Phú (Hải Phòng)
- **Trình độ / Chức danh:** Học sinh THPT · Trình độ **TOEIC ~290** (nghe nhạc Âu Mỹ nhiều nên thích nghe video nhưng yếu ngữ pháp và viết chính tả hay sai)
- **Thiết bị & Bối cảnh thật:** Laptop HP Pavilion mượn của chị gái (tối thứ 2–4–6) + iPhone XR (ngày thường), WiFi ổn định.
- **Mục tiêu & Nỗi đau chính:** Muốn học tiếng Anh nhẹ nhàng qua video/nhạc và tích lũy dần để lớp 12 thi chứng chỉ quy đổi điểm 10 tốt nghiệp. Ngại nhất là gõ tiếng Anh trên máy tính bật Unikey toàn bị nhảy dấu thành `ă/ư/ơ`.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Đăng ký bằng Email trên Laptop → chọn lộ trình `Lấy lại gốc` → vào thẳng tab `Nghe video` (`DictationView`) → thấy 3 bài nhạc (`music`) và 2 bài `daily` → mở 1 bài nhạc và 1 bài TED ngắn → cực bất ngờ vì gõ trên Unikey Telex không hề bị nhảy dấu (`vietnamese-ime-guard.ts`) → bấm vào từng từ trên phụ đề song ngữ để tra nghĩa & lưu vào Sổ từ → thử tính năng `Shadowing` đọc theo câu → mở lại tài khoản trên iPhone XR thấy dữ liệu đồng bộ sang điện thoại gọn gàng.

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Bộ lọc chống nhảy dấu Unikey Telex khi gõ chép chính tả ở `DictationPlayerStudio` quá đỉnh — trước giờ học web khác toàn phải tắt Unikey phiền chết được.
  2. Chạm trực tiếp vào từ trên phụ đề Vietsub song ngữ là hiện nghĩa và lưu vào Sổ từ trong 1 giây.
  3. Đồng bộ giữa Laptop chị và iPhone cá nhân mượt, giới hạn 2 thiết bị vừa khít nhu cầu của mình.
- **Câu nói cửa miệng / cảm xúc thật:** *"Ủa gõ tiếng Anh trong phần Nghe video mà không cần tắt Unikey luôn kìa, xịn ghê! Chỉ tiếc là kho video có 18 bài, bài nhạc có mỗi 3 bài với lại chả có bài nào về hội thoại đời thường học đường hay TOEIC dễ cả."*
- **Điểm hài lòng:** **7,5 / 10**
- **Xác suất quay lại (7 ngày):** **75%** (mê `DictationPlayerStudio` và `Shadowing`) · **Xác suất trả tiền:** **25%** (vì gói Free cho dán tối đa 5 bài YouTube custom; khi nào dán hết 5 bài muốn thêm bài nhạc/phim mới cân nhắc gói `Tự Học 149k/năm`).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** `DictationView` — kho 18 bài biên tập sẵn (11 bài TED, chỉ 2 `daily`, 3 `music`, 1 `shorts`, 1 bài gắn nhãn `ielts`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Tỷ lệ bài TED chiếm hơn 60% khiến kho nghe hơi nặng học thuật với học sinh lớp 10 (mất gốc/A2); còn sót 1 bài gắn nhãn `IELTS` dù app đang là Wave 1 TOEIC-First, và chưa có video tình huống giao tiếp/công sở ngắn 1–2 phút.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung thêm 10 clip ngắn (1–2 phút) mức A1–A2 về đời sống học đường, quán cà phê, phỏng vấn cơ bản và tình huống TOEIC ngắn; ẩn hoặc đổi nhãn bài `IELTS` đang lạc tông; đo tăng số phút học trung bình/tuần ở tab `Nghe video` thêm +35%.
2.
   - **Vị trí/Tính năng cụ thể:** `DictationView` — thanh lọc trình độ (`A2 Mất gốc`, `B1–B2`, `C1`) trên Mobile (chiều cao 30px) và phân loại chủ đề.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nút lọc trên iPhone hơi mảnh, lại chưa có nút lọc nhanh theo thời lượng (`Dưới 2 phút` / `3–5 phút`) nên người bận phải bấm mở từng video mới biết video dài tới 8–10 phút.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn nhãn thời lượng (`01:45`, `04:20`) và số câu chép (`12 câu`) ngay góc ảnh bìa video, tăng chiều cao chip lọc lên `36px`; đo tăng tỷ lệ hoàn thành 100% bài nghe chép đầu tiên lên ≥ 60%.
3.
   - **Vị trí/Tính năng cụ thể:** `DictationPlayerStudio` — giới hạn 5 bài custom YouTube ở gói Free.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi Linh thử dán 1 link YouTube không có phụ đề tiếng Anh hoặc clip dài quá lỗi tải, hệ thống vẫn dễ gây hoang mang không biết có bị trừ mất 1/5 suất miễn phí không, và không hiển thị rõ bộ đếm `Đã dùng X/5 bài tự thêm`.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị rõ `Bài tự thêm: 1/5 (Gói Trải Nghiệm)` ngay cạnh ô dán link YouTube, chỉ trừ suất khi trích xuất phụ đề thành công và cho phép xóa bài cũ để nhường chỗ bài mới (nếu muốn giữ giới hạn theo số bài đang lưu); giảm 80% khiếu nại mất suất oan.
4.
   - **Vị trí/Tính năng cụ thể:** `ShadowingPanel` — chấm phát âm bằng AI khi hết 3 lượt Cô My/ngày.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Linh dùng 2 lượt Cô My bên `Luyện đề`, sang `Nghe video` thử đọc Shadowing bị hụt quota rất nhanh mà không hiểu quota Shadowing AI dùng chung hay tách riêng với Cô My.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị minh bạch trong `ShadowingPanel` chế độ `Chấm tức thì miễn phí (không tốn lượt Cô My)` bên cạnh `Cô My nhận xét chi tiết (tốn 1 lượt)` để học sinh chủ động chọn; đo tăng số lượt luyện Shadowing miễn phí lên gấp 2 lần.
5.
   - **Vị trí/Tính năng cụ thể:** `VocabDeckLibrary` — 8 bộ từ `IELTS Academic` vẫn hiển thị công khai trong tab `Bộ từ có sẵn`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Linh đang học lộ trình `Lấy lại gốc`, lướt sang `Bộ từ có sẵn` thấy hẳn 1 kệ `IELTS Academic` (nhiều từ rất khó) liền phân vân không biết mình có phải học mấy bộ đó không.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ẩn kệ `IELTS Academic` theo cờ `SHOW_IELTS_TRACK` ở Wave 1 và ghim 3 bộ `A1–A2` phù hợp trình độ nhất lên hàng đầu có nhãn `"Đề xuất riêng cho bạn"`; đo tăng tỷ lệ nạp đúng bộ từ vừa sức từ 40% lên ≥ 85%.

---

### U009 — Ngô Đức Anh (Học sinh lớp 12 khối A00 · Gia Lai)

#### 1. Hồ sơ
- **Mã:** `U009`
- **Họ tên & Nhóm đối tượng:** Ngô Đức Anh · Học sinh lớp 12 khối A00, THPT Chuyên Hùng Vương (Pleiku, Gia Lai)
- **Trình độ / Chức danh:** Học sinh THPT · Trình độ **TOEIC ~260** (tập trung toàn lực cho Toán–Lý–Hóa, bỏ bê tiếng Anh 3 năm liền)
- **Thiết bị & Bối cảnh thật:** Điện thoại Vivo Y16 + Laptop Dell cũ (Windows 10) ở bàn học, WiFi ổn định.
- **Mục tiêu & Nỗi đau chính:** Cần giữ điểm tiếng Anh THPT ≥ 6,0 và hè năm nay học nhanh lấy nền TOEIC 500 trước khi nhập học đại học ở TP.HCM. Rất sợ tốn thời gian vào những tính năng thừa thãi không ăn thẳng vào điểm số.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Xem `/gioi-thieu` và `/huong-dan` → đăng ký tài khoản trên Laptop → làm test 10 câu (đúng 5/10) → vào `Luyện đề` chọn `WordNest TOEIC 450–550 · Bộ 1 (RC)` ở chế độ `Thi thử (mock)` → làm nhanh 30 câu Part 5 và 16 câu Part 6 (bỏ Part 7 vì thấy dài quá) → bấm nộp bài → xem kết quả và đối chiếu lỗi sai → vào `Sổ lỗi` (`history`) để xem lại những câu sai → mở `ProgressView` xem dự báo điểm TOEIC / 990.

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Chế độ `Thi thử (mock)` ẩn sạch đáp án, có đồng hồ đếm ngược, tự lưu nháp và cho gạch bỏ phương án (strikethrough) + gắn cờ câu phân vân — rất giống cảm giác làm đề thi thật.
  2. Mục `Lịch sử & Sổ lỗi` tự gom các câu mình làm sai, kết hợp nút `Luyện lại câu hay sai` ở `Đi chợ Tự lắp đề` cực kỳ thực dụng.
  3. Dự báo điểm TOEIC trên thang 990 ở tab `Tiến độ` cho biết rõ mình đang đứng ở đâu, không bị mơ hồ.
- **Câu nói cửa miệng / cảm xúc thật:** *"Làm chế độ Thi thử sướng thật, có gạch bỏ đáp án sai như bút chì, mỗi tội em mới làm Part 5–6 xong nộp sớm thì từ câu 116 nó khóa sạch giải thích, muốn coi lại lỗi sai Part 6 cũng chịu luôn."*
- **Điểm hài lòng:** **7,0 / 10**
- **Xác suất quay lại (7 ngày):** **65%** · **Xác suất trả tiền:** **20%** (chờ thi xong tốt nghiệp THPT tháng 6 sẽ cân nhắc mua gói `Tự Học 149k/năm` học hè).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** Quy tắc mở khóa lời giải gói Free (`15 câu đầu mỗi đề`, tức câu 101–115 ở RC và câu 1–15 ở LC).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Vì 15 câu đầu của RC đều nằm trọn trong Part 5 (101–115), người dùng Free không bao giờ được nếm thử chất lượng lời giải của Part 6 (điền đoạn văn) và Part 7 (đọc hiểu) — tương tự LC chỉ xem được Part 1 (6 câu) + 9 câu đầu Part 2, chưa hề thấy chất lượng giải thích Part 3–4!
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Giữ tổng số câu mở lời giải miễn phí là 15–20 câu nhưng **phân bổ mẫu theo từng Part** (VD RC mở 8 câu Part 5 + 4 câu 1 đoạn Part 6 + 4 câu 1 đoạn Part 7; LC mở 3 câu Part 1 + 5 câu Part 2 + 3 câu Part 3 + 3 câu Part 4); đo tăng tỷ lệ chuyển đổi mua gói `Tự Học` sau khi làm xong Bộ 1 lên +25%.
2.
   - **Vị trí/Tính năng cụ thể:** `ExamStudio` — chế độ `Thi thử (mock)` khi người dùng chỉ muốn làm 1 Part rồi nộp sớm.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi Đức Anh mới làm 46/100 câu (Part 5 + 6) rồi bấm nộp bài, điểm dự báo TOEIC bị tụt thê thảm vì 54 câu Part 7 chưa làm bị tính 0 điểm hết, làm sai lệch bảng phân tích điểm yếu 7 Part ở `ProgressView`.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Phân biệt rõ trên màn hình kết quả giữa `Làm sai` và `Chưa làm (bỏ trống)`, đồng thời cho phép chọn chế độ `Luyện từng Part` để điểm % chính xác ở `ProgressView` chỉ tính trên số câu thực làm; nâng độ tin cậy của biểu đồ 7 Part lên chuẩn xác.
3.
   - **Vị trí/Tính năng cụ thể:** `toeic-ai-450-t1-rc.json` — phần Part 6 (131–146) và Part 7 (147–200) không có `theoryTitle` / `theoryFormula`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Đang quen có khung công thức màu rõ ràng ở Part 5 (`theoryTitle` + `theoryFormula`), sang Part 6–7 chỉ còn 2 câu giải thích ngắn ~120 ký tự, thiếu nhãn phân loại dạng câu hỏi (VD: `Câu hỏi tìm chi tiết`, `Câu hỏi chèn câu`, `Câu hỏi suy luận ngày tháng`).
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung trường `theoryTitle` (Dạng câu hỏi) và `theoryFormula` (Mẹo tìm nhanh 1 dòng, VD: `Quét dòng Date / Location trước`) cho 100% câu Part 6–7 của bộ `450–550`; đo tăng tỷ lệ đánh dấu "Lời giải hữu ích" ở Part 6–7 lên ≥ 85%.
4.
   - **Vị trí/Tính năng cụ thể:** Trang `/huong-dan` — hướng dẫn 3 bước lấy khóa Google Gemini cá nhân (BYOK).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Đức Anh đọc `/huong-dan` thấy có cách gắn khóa Google Gemini để dùng gói Tự Học hỏi Cô My không giới hạn, nhưng hướng dẫn toàn chữ không có ảnh chụp nút bấm nào trên Google AI Studio nên đọc xong thấy rối và bỏ ý định.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chèn 3 ảnh chụp màn hình có mũi tên khoanh đỏ từng nút trên Google AI Studio (`Get API key` → `Create API key` → `Copy`) ngay trong `/huong-dan` và `PersonalGeminiKeyWizard`; đo tăng tỷ lệ gắn khóa BYOK thành công lần đầu từ ~20% lên ≥ 75%.
5.
   - **Vị trí/Tính năng cụ thể:** `ProgressView` — nút `Tạo Thẻ Khoe Thành Tích` trên điện thoại Vivo Y16 (`height: 30px`) và chưa có chế độ xuất ảnh mục tiêu học tập.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nút quá thấp trên Mobile và khi mới làm được 1 bài điểm thấp (280/990), Đức Anh không muốn khoe điểm số mà muốn khoe chuỗi ngày học (`Streak`) hoặc số câu đã hoàn thành để tự giữ kỷ luật.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nâng chiều cao nút lên `40px` và thêm tùy chọn ẩn điểm TOEIC trên `ShareableResultCardModal` (chỉ hiện số ngày chăm chỉ + số từ đã ôn + câu slogan cố gắng); đo tăng tỷ lệ người mất gốc tạo/tải thẻ chia sẻ Story lên gấp 2 lần.

---

### U010 — Lý Mỹ Trâm (Học viên Trung tâm GDTX lớp 11 · TP.HCM)

#### 1. Hồ sơ
- **Mã:** `U010`
- **Họ tên & Nhóm đối tượng:** Lý Mỹ Trâm · Học viên lớp 11 Trung tâm Giáo dục Thường xuyên Quận 8 (TP.HCM)
- **Trình độ / Chức danh:** Học sinh GDTX · Trình độ **TOEIC ~150** (bỏ học tiếng Anh từ lớp 7, không thuộc hết 12 tháng hay bảng động từ bất quy tắc, nhìn chữ IPA như ký tự lạ)
- **Thiết bị & Bối cảnh thật:** Realme C30s giá rẻ (màn 6.5", mạng 4G chập chờn), ban ngày phụ quán nước gia đình, tối đi học GDTX, chỉ rảnh 20 phút trước khi ngủ.
- **Mục tiêu & Nỗi đau chính:** Muốn học lại tiếng Anh từ con số 0 để sau này xin làm lễ tân/bán hàng cửa hàng tiện lợi có lương khá hơn. Rất dễ xấu hổ và đóng app ngay nếu thấy mình sai liên tục 5–6 câu đầu.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Vào `/` → mất gần 4 phút loay hoay tạo tài khoản (gõ mật khẩu 5 ký tự bị báo lỗi, không biết mã OTP 6 số gửi về mục Spam/Quảng cáo Gmail) → vào `OnboardingWizard` làm test 10 câu nhưng nghe `pt-l1..l3` không hiểu gì, sai 9/10 câu (được 1/10) → thấy dòng kết quả điểm `1/10 câu đúng` hơi buồn → vào `HomeView` bị ngợp bởi 4 khối chữ → mở `Từ vựng` → `Bộ từ có sẵn` thấy chữ `44 bộ` choáng luôn → mở `Đời Sống & Sinh Hoạt Hằng Ngày` lật thử 8 thẻ nhưng nhiều từ đọc không được, bấm `Quên` liên tục nên thẻ lặp đi lặp lại sau 3 thẻ làm cảm thấy bế tắc.

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Màu nền giấy ấm (`Warm Paper`) nhìn rất dễ chịu, không bị chói mắt xanh lè như mấy app khác.
  2. Chạm nút loa trên thẻ là nghe đọc liền, đỡ sợ đọc sai một mình.
  3. Có `Hướng dẫn chỉ tay 30s` (`GuidedTourOverlay`) chỉ từng nút là gì (dù phải bấm mò mới tìm ra).
- **Câu nói cửa miệng / cảm xúc thật:** *"Mới vô làm bài test 10 câu mà em đúng có đúng 1 câu do đánh đại, nhìn 1/10 tủi thân ngang luôn á, xong qua lật thẻ cũng toàn chữ dài không biết ghép vần sao..."*
- **Điểm hài lòng:** **5,5 / 10**
- **Xác suất quay lại (7 ngày):** **45%** (dễ bỏ cuộc nếu không có lộ trình siêu nhẹ cho người dưới 200 điểm) · **Xác suất trả tiền:** **5%** (thu nhập gia đình hạn hẹp, chỉ dùng miễn phí).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** `OnboardingWizard` (Bước 3 — màn hình kết quả `testProfile.score / 10` khi điểm ≤ 3/10).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiển thị chữ to đùng `1/10 câu đúng` ngay dòng đầu tiên dễ đánh gục tâm lý người mất gốc hoàn toàn; không có thông điệp động viên sư phạm rằng "đây là bước đo vạch xuất phát, không phải bài kiểm tra chấm rớt".
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi `score <= 3`, thay tiêu đề điểm lớn bằng huy hiệu tích cực `"Vạch xuất phát: Nền tảng A0–A1 (Khởi đầu chuẩn!)"`, đặt số câu đúng nhỏ lại ở dưới kèm lời động viên ấm áp từ Cô My `"Mất gốc hoàn toàn càng dễ xây chuẩn từ đầu, mình đi chậm 5 từ/ngày nhé!"`; đo giảm tỷ lệ thoát app ngay tại Bước 3 của nhóm điểm ≤ 3/10 đi 40%.
2.
   - **Vị trí/Tính năng cụ thể:** `LoginGate` — tab `Đăng ký` (hướng dẫn kiểm tra hộp thư OTP & yêu cầu mật khẩu).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi chờ mã OTP 6 số không thấy hiện thông báo, người dùng mới không biết cần kiểm tra thư mục `Thư rác (Spam)` hoặc `Quảng cáo` trong Gmail; chỉ khi bấm đăng ký lỗi mới biết mật khẩu phải từ 6 ký tự.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiện dòng gợi ý nhỏ ngay dưới ô nhập OTP `"Chưa thấy mã? Kiểm tra mục Thư rác/Quảng cáo trong Gmail (mã gửi từ WordNest)"` và thanh chỉ báo độ dài mật khẩu trực tiếp khi gõ (`4/6 ký tự`); giảm tỷ lệ rớt ở bước xác thực OTP xuống < 8%.
3.
   - **Vị trí/Tính năng cụ thể:** `FlashcardView` — trải nghiệm khi người mới bấm `Quên` liên tục trên bộ 20–50 từ mới nạp.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nạp 1 lượt 20–50 từ mới vào sổ, thẻ nào cũng mới tinh chưa học bao giờ nên Trâm bấm `Quên` 8 thẻ liên tiếp, thẻ cứ quay vòng sau 3 thẻ mà không có bước "Làm quen mặt chữ + nghe đọc + chọn trắc nghiệm 2 đáp án dễ" trước khi bắt tự nhớ.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm chế độ **`Làm quen từ mới (5 từ/nhóm)`** trước khi đẩy vào vòng lặp FSRS: nghe phát âm → ghép nghĩa 2 lựa chọn → mới chuyển sang lật thẻ tự nhớ; đo tăng tỷ lệ nhớ đúng trong ngày đầu của người mất gốc lên ≥ 75%.
4.
   - **Vị trí/Tính năng cụ thể:** `HomeView` — nút khởi chạy `GuidedTourOverlay` (`Chỉ tay 30s`) trên Mobile.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên Mobile, `StarterChecklistCard` ẩn chữ `"Chỉ tay 30s"` chỉ còn icon la bàn bé xíu `36×28px`, và khi mới vào app lần đầu `GuidedTourOverlay` không tự mời chạy, khiến người không rành công nghệ như Trâm phải tự mò.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ngay lần đầu tiên vào `HomeView` sau khi hoàn thành (hoặc bỏ qua) `OnboardingWizard`, hiện 1 banner nổi gọn 1 dòng `"Lần đầu mở WordNest? Xem hướng dẫn chỉ tay 30 giây nhé!"` với 2 nút lớn `Xem 30s` / `Bỏ qua`; đo tăng tỷ lệ người mới dùng Guided Tour lên ≥ 50%.
5.
   - **Vị trí/Tính năng cụ thể:** `VocabHubView` → `Bộ từ có sẵn` — hiển thị 44 bộ cùng lúc.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người trình độ 150 điểm mở ra thấy danh sách dài 44 bộ từ đủ cấp độ (từ A1 đến TOEIC 900 và IELTS) lập tức bị quá tải lựa chọn (choice overload), không biết nên bắt đầu từ bộ nào sau bộ starter.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm bộ lọc mặc định **"Vừa sức với bạn (A1–A2)"** tự bật sẵn cho người có `learnerLevel === 'beginner'`, chỉ hiển thị 4–5 bộ dễ nhất theo thứ tự `Bước 1 → Bước 2 → Bước 3`, kèm nút `Xem toàn bộ 44 bộ`; đo tăng tỷ lệ nạp bộ từ phù hợp trình độ đạt ≥ 90%.

---

### U011 — Trương Quốc Bảo (Sinh viên năm 1 Cơ khí · ĐH Bách Khoa TP.HCM)

#### 1. Hồ sơ
- **Mã:** `U011`
- **Họ tên & Nhóm đối tượng:** Trương Quốc Bảo · Sinh viên năm 1 ngành Kỹ thuật Cơ khí, ĐH Bách Khoa TP.HCM (quê Tiền Giang)
- **Trình độ / Chức danh:** Sinh viên năm 1 khối Kỹ thuật · Trình độ **TOEIC ~250** (đầu vào Anh văn xếp lớp thấp nhất trường, ngữ pháp yếu, nghe Part 3–4 gần như đoán mù)
- **Thiết bị & Bối cảnh thật:** Laptop Asus VivoBook (Windows 11) ở KTX ĐHQG Thủ Đức + điện thoại Redmi Note 11 khi đi xe buýt tuyến 50 lên cơ sở Lý Thường Kiệt.
- **Mục tiêu & Nỗi đau chính:** Trường yêu cầu TOEIC 500+ mới cho đăng ký môn chuyên ngành/ra trường. Đã thử đi học thử 1 buổi trung tâm gần làng đại học nhưng học phí 4,5 triệu/khóa quá nặng với sinh viên tỉnh lên.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Xem `/gioi-thieu` và `/bang-gia` (ấn tượng gói `Tự Học 149.000đ/năm`) → đăng ký Email OTP trên Laptop → làm `OnboardingWizard` chọn `TOEIC 550+ · 6 tuần` + `30 phút/ngày` → làm bài test đầu vào được 4/10 (Nghe 1/3, Từ vựng 2/4, Ngữ pháp 1/3) → nạp 2 bộ starter (`Giao Tiếp Hằng Ngày` + `TOEIC & Tiếng Anh Công Sở`, tổng 40 từ) → sang `Luyện đề` mở `WordNest TOEIC 450–550 · Bộ 1 (LC)` làm từ câu 1 đến 30 ở chế độ `Học kèm AI` → nghe loa từng câu ở Part 1–2 rất ổn, nhưng sang câu 16 bị khóa lời giải và chưa được xem hướng dẫn Part 3 → xem tiếp `Đi chợ Tự lắp đề` lắp 15 câu `Xây dựng & Kỹ thuật`.

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Giá gói `Tự Học 149k/năm` (~12.400đ/tháng) cực kỳ vừa túi tiền sinh viên ở KTX, rẻ hơn mua 2 cuốn sách photo cộng lại.
  2. Trong phòng thi Listening, có nút loa phát đúng mốc giây của từng câu (`startSec`) theo Transcript, không phải kéo thanh thời gian MP3 mò mẫm như học bằng YouTube.
  3. Bảng `Ôn nhanh trước khi thi` cho xem trước từ khóa & bẫy của đề rồi lưu 1 chạm vào Sổ từ rất hợp lý.
- **Câu nói cửa miệng / cảm xúc thật:** *"149 ngàn một năm mà có 5 bộ đề 1.000 câu với lời giải thì quá thơm cho sinh viên Bách Khoa tụi mình, có điều câu Listening từ câu 16 bị khóa mất giải thích nên mình chưa biết Part 3–4 nó giải chi tiết cỡ nào để chốt xuống tiền."*
- **Điểm hài lòng:** **7,5 / 10**
- **Xác suất quay lại (7 ngày):** **80%** · **Xác suất trả tiền:** **40%** (rất muốn mua gói `Tự Học 149k/năm` ngay tháng tới khi nhận tiền trợ cấp gia đình, nhưng cần xem trước mẫu lời giải Part 3–4 & Part 7 cho yên tâm).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** `QuickExplanationCard` ở đề `WordNest TOEIC 450–550 · Bộ 1 (LC)` — lời giải câu 1–15 (Part 1–2) quá ngắn và khóa từ câu 16.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong dữ liệu lời giải LC `450–550`, độ dài trung bình chỉ ~108 ký tự (~1–2 câu) và chỉ 38,6% tổng số câu giải thích rõ vì sao 3 đáp án sai lại sai; với dân kỹ thuật mất gốc nghe, chỉ nói đáp án đúng là B mà không dịch nghĩa 3 câu A/C/D khiến Bảo vẫn không hiểu mình vừa nghe lọt chữ gì.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Với bộ `450–550 Bộ 1 (LC)`, bổ sung bản dịch tiếng Việt song song cho cả 4 phương án A/B/C/D (Part 1) và 3 phương án A/B/C (Part 2) trong khung giải thích, kèm mở khóa mẫu 1 đoạn Part 3 (3 câu) cho gói Free; đo tăng tỷ lệ chuyển đổi từ Free → `Tự Học 149k` lên ≥ 12%.
2.
   - **Vị trí/Tính năng cụ thể:** `OnboardingWizard` — bước chọn bộ từ khởi đầu cho lộ trình `TOEIC 550+` (`pack-toeic-office`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Bộ `TOEIC & Tiếng Anh Công Sở` gán sẵn cho người chọn `TOEIC 550+` lại mang nhãn `TOEIC 650+` với các từ khá khó cho sinh viên năm 1 mất gốc như `stakeholder`, `reimburse`, `consensus`, `escalate`, `streamline`.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tạo riêng bộ starter `TOEIC 450 Căn Bản` (20 từ siêu phổ biến Part 1–2–5 như `schedule`, `invoice`, `receipt`, `meeting`, `delivery`, `manager`) để thay thế `pack-toeic-office` khi điểm đầu vào ≤ 5/10; đo tăng tỷ lệ thuộc từ sau 7 ngày thêm +30%.
3.
   - **Vị trí/Tính năng cụ thể:** `HomeView` — thẻ `Lộ trình tuần` (`RoadmapStepperCard`) đặt quá sâu phía dưới.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Bảo chọn lộ trình `TOEIC 550+ · 6 tuần` vì cần kế hoạch rõ ràng từng tuần, nhưng vào `HomeView` bị 3 khối lớn phía trên đẩy `RoadmapStepperCard` xuống tận cuối trang, tưởng app chỉ có mỗi 3 dòng nhiệm vụ hôm nay.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm 1 thanh tóm tắt tiến độ 6 tuần siêu gọn (`Tuần 1/6 · Xây nền Part 1 & Part 5 · Xem chi tiết lộ trình ▾`) ngay đầu `Daily Missions Card` để bấm 1 chạm là xổ ra toàn bộ lộ trình 6 tuần; đo tăng tỷ lệ mở xem lộ trình của SV năm 1 lên ≥ 70%.
4.
   - **Vị trí/Tính năng cụ thể:** Trải nghiệm chuyển giữa Laptop KTX (WiFi) và điện thoại trên xe buýt (4G chập chờn) — phần Audio Listening (`45p58s`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đi xe buýt Bảo muốn tranh thủ nghe lại câu 1–30 của đề LC trên điện thoại, nhưng mỗi lần sóng 4G yếu ở đoạn xa lộ Hà Nội, audio stream bị khựng nhẹ và không có nút tải tạm 1 đề LC về máy để nghe mượt trên xe buýt.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hỗ trợ cache PWA / IndexedDB nút `"Lưu tạm đề này để nghe không cần mạng"` (dung lượng ~18–25MB/đề LC) cho trải nghiệm di chuyển của sinh viên đi xe buýt; đo giảm tỷ lệ ngắt quãng phiên nghe trên Mobile 4G đi 60%.
5.
   - **Vị trí/Tính năng cụ thể:** `BillingCheckoutModal` — tùy chọn gói mặc định khi mở từ `ExamStudio` hay `/bang-gia`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `BillingCheckoutModal` mặc định tick sẵn `Gia Sư Pro 149.000đ / 3 tháng`, khiến sinh viên có ngân sách eo hẹp thoạt nhìn lướt qua tưởng gói 149k chỉ được 3 tháng chứ không để ý ngay bên cạnh có gói `Tự Học 149.000đ / cả năm`.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn nhãn nổi bật `"Tiết kiệm nhất cho Sinh viên · ~12k/tháng"` lên thẻ `Tự Học 149k/năm` và ghi cực rõ dòng so sánh 1 dòng dưới mỗi thẻ (`Tự Học: 1 năm tự cày đề + tự gắn khóa Gemini` vs `Pro: 3 tháng bấm hỏi Cô My ngay không cần cài gì`); đo tăng tỷ lệ chọn đúng gói phù hợp túi tiền và tổng chuyển đổi thanh toán +20%.

---

### U012 — Nguyễn Thị Phương Thảo (Sinh viên năm 1 Điều dưỡng · ĐH Y Dược Huế)

#### 1. Hồ sơ
- **Mã:** `U012`
- **Họ tên & Nhóm đối tượng:** Nguyễn Thị Phương Thảo · Sinh viên năm 1 ngành Điều dưỡng, ĐH Y Dược Huế (quê Quảng Trị)
- **Trình độ / Chức danh:** Sinh viên năm 1 khối Y Dược · Trình độ **TOEIC ~220** (học thuộc bài lý thuyết chăm chỉ nhưng rất yếu kỹ năng nghe và phát âm tiếng Anh)
- **Thiết bị & Bối cảnh thật:** Samsung Galaxy A14 + WiFi phòng trọ, lịch học giải phẫu & thực hành dày đặc, chỉ rảnh 15 phút buổi trưa và 20 phút buổi tối.
- **Mục tiêu & Nỗi đau chính:** Cần đạt chuẩn đầu ra tiếng Anh của trường và mong sau này đọc hiểu được hướng dẫn chăm sóc bệnh nhân cơ bản. Quỹ thời gian siêu vụn, cần bài học đóng gói ngắn đúng 10–15 phút.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Đăng ký tài khoản trên điện thoại → chọn `Lấy lại gốc · 4 tuần` + `15 phút/ngày` → làm test 3 phút được 3/10 → vào `Từ vựng` → `Bộ từ có sẵn` nạp bộ `Sức Khỏe, Cơ Thể & Khám Bệnh` (`daily-07-health-body`, 50 từ) → lật thẻ `Ôn hôm nay` bằng cả 2 chiều `Anh → Việt` và `Chỉ nghe Audio` → sang `Luyện đề` → `Đi chợ Tự lắp đề` chọn chủ đề `Y tế & Dịch vụ Khách hàng` + `Thì động từ (Tenses)`, lắp 15 câu → đọc giải thích chi tiết và hỏi Cô My 2 câu.

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Có sẵn đúng bộ từ `Sức Khỏe, Cơ Thể & Khám Bệnh` và chủ đề `Y tế & Dịch vụ Khách hàng` trong `Đi chợ Tự lắp đề` — học thấy gần gũi ngành Điều dưỡng nên rất có hứng.
  2. Thẻ lật `FlashcardView` có chế độ `Chỉ nghe Audio` giúp ép tai phải nghe trước khi nhìn mặt chữ.
  3. Có `Streak Freeze` (khiên bảo vệ chuỗi) nên hôm nào trực/thi giữa kỳ bận đột xuất không bị mất chuỗi ngày học.
- **Câu nói cửa miệng / cảm xúc thật:** *"May quá có chủ đề Y tế trong Đi chợ Tự lắp đề, nhưng mà buổi trưa em chỉ có 15 phút mà vào tab Hôm nay kéo hoài mới hết mấy cái bảng nhiệm vụ, không biết bấm nút nào cho đủ 15 phút là nghỉ."*
- **Điểm hài lòng:** **7,0 / 10**
- **Xác suất quay lại (7 ngày):** **70%** · **Xác suất trả tiền:** **25%** (sẵn sàng góp tiền mua `Tự Học 149k/năm` cuối học kỳ nếu dùng đều đặn được 2 tuần).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** `HomeView` — khối `Nhiệm vụ hôm nay · ~15 phút` (`daily-missions-card`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Thảo đã chọn quỹ thời gian `15 phút/ngày`, nhưng 3 nhiệm vụ trên thẻ vẫn là 3 dòng rời rạc có ô tick thủ công — bấm vào nút dẫn sang tab học xong quay về ô tick KHÔNG tự đánh dấu hoàn thành, và cũng không có đồng hồ đếm 15 phút học tập.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự động đánh dấu hoàn thành từng nhiệm vụ ngay khi người dùng học đủ định mức thật (VD: lật đủ 10 thẻ → tự tick xanh nhiệm vụ 1) và thêm 1 nút lớn `"Bắt đầu phiên 15 phút hôm nay"` dẫn mạch liên hoàn Từ vựng → 5 câu đề → Tổng kết; đo tăng tỷ lệ hoàn tất 3/3 nhiệm vụ mỗi ngày từ ~20% lên ≥ 60%.
2.
   - **Vị trí/Tính năng cụ thể:** `FlashcardView` — chế độ `Chỉ nghe Audio` trên người mất gốc.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở chế độ `Chỉ nghe Audio`, khi gặp từ khó như `prescription`, `symptom`, nghe 1 lần không ra thì Thảo phải lật xem đáp án ngay, thiếu nút `Gợi ý 2 chữ cái đầu (pr________)` hoặc `Nghe câu ví dụ` để tự đoán trước khi bỏ cuộc.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút nhỏ `Gợi ý chữ đầu` và nút `Nghe ví dụ` ở mặt trước chế độ `Chỉ nghe Audio`; đo tăng tỷ lệ tự nhớ đúng từ ở chế độ Audio thêm +25%.
3.
   - **Vị trí/Tính năng cụ thể:** `VocabDeckLibrary` — 1 lần nạp `daily-07-health-body` là nạp trọn 50 từ vào sổ (cộng 20 từ starter = 70/100 từ Free).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Với sinh viên chỉ học 15 phút/ngày (mục tiêu 10 từ/ngày), đổ một phát 50 từ mới vào hàng đợi `Ôn hôm nay` khiến số thẻ cần ôn hiện đỏ `70 thẻ đến hạn` gây cảm giác áp lực nghẹt thở.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm cài đặt `Giới hạn thẻ mới/ngày` (mặc định `10 thẻ mới/ngày` cho mức `15 phút/ngày`), tách rõ bộ đếm `10 thẻ mới hôm nay` thay vì báo `70 thẻ đến hạn`; đo giảm tỷ lệ bỏ ngang giữa phiên lật thẻ xuống < 20%.
4.
   - **Vị trí/Tính năng cụ thể:** `QuickExplanationCard` trong `Đi chợ Tự lắp đề` — tính năng lưu từ khóa từ câu vừa làm sai.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi làm xong 15 câu `Y tế & Dịch vụ Khách hàng` trong `Đi chợ`, mỗi câu trong `custom-question-bank.ts` vốn đã có sẵn `vocabItems` rất hay, nhưng sau khi nộp bài xong không có 1 nút gom nhanh `"Lưu các từ mới từ 5 câu em vừa làm sai vào Sổ từ"`.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị thẻ tổng hợp `Từ vựng cần nhớ từ các câu vừa sai` ngay trên màn hình kết quả bài `Đi chợ` kèm nút `Lưu tất cả vào Sổ từ (1 chạm)`; đo tăng tỷ lệ lưu từ sau khi luyện đề của sinh viên lên ≥ 50%.
5.
   - **Vị trí/Tính năng cụ thể:** Nhắc nhở quay lại học mỗi ngày trên Web-First Mobile (trình duyệt Samsung/Chrome).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Học trên trình duyệt web nên sau 2 ngày đi lâm sàng bận rộn, Thảo quên bẵng không mở lại tab `app.wordnest.vn` nếu không có biểu tượng ngoài màn hình chính hoặc lời nhắc nhẹ.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung hướng dẫn 2 bước `"Thêm WordNest ra màn hình chính (như app thật)"` (PWA Add-to-Home-Screen) + tùy chọn gửi email nhắc học nhẹ lúc 20h00 (nếu hôm đó chưa học) khi bật trong `AccountProfileModal`; đo tăng tỷ lệ quay lại ngày thứ 7 (D7 retention) thêm +15%.

---

### U013 — Hoàng Tấn Phát (Học viên Cao đẳng Nghề Công nghệ Ô tô · Đồng Nai)

#### 1. Hồ sơ
- **Mã:** `U013`
- **Họ tên & Nhóm đối tượng:** Hoàng Tấn Phát · Học viên năm 2 Cao đẳng Nghề Công nghệ Ô tô (Biên Hòa, Đồng Nai)
- **Trình độ / Chức danh:** Học viên trường nghề · Trình độ **TOEIC ~170** (chỉ quen một ít từ vựng linh kiện rời như `engine`, `oil`, `brake`, không biết ghép câu hay chia thì)
- **Thiết bị & Bối cảnh thật:** Tecno Spark Go 2023 (Android giá rẻ) + 4G MobiFone, buổi sáng thực tập tại gara ô tô, buổi tối về phòng trọ mệt nhoài.
- **Mục tiêu & Nỗi đau chính:** Muốn xin vào xưởng dịch vụ của hãng Nhật/Hàn (Toyota, Hyundai) có lương cao hơn nên cần đọc hiểu hướng dẫn kỹ thuật đơn giản và nghe giao tiếp cơ bản. Rất ngại ứng dụng toàn chữ hàn lâm và thao tác đăng ký phức tạp.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Bấm vào `/gioi-thieu` từ bài chia sẻ trên TikTok/Facebook → thấy nhiều chữ về TOEIC văn phòng, email, họp hành nên hơi khựng → bấm `Bắt đầu học miễn phí` → đăng ký Email OTP (mất 2 lần mới tìm ra nút nhập OTP) → làm test 10 câu được 2/10 → vào `Luyện đề` → `Đi chợ Tự lắp đề` chọn chủ đề `Xây dựng & Kỹ thuật` → đọc câu hỏi Part 5 thấy nhiều cấu trúc ngữ pháp khó hiểu → thử bấm hỏi Cô My *"Cô ơi dịch giúp em nguyên câu này bằng tiếng Việt dễ hiểu đi"* → rất thích giọng Cô My nhưng nhanh chóng hết 3 lượt/ngày → sang `Từ vựng` chơi thử `Gỡ Ngòi Nổ` (`WordBombGame`).

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Nói chuyện với Cô My thấy tự nhiên, không bị khô khan kiểu máy móc, giải thích gọn tầm 20 giây nghe vừa tai lúc đi làm gara về mệt.
  2. Chức năng bôi đen cụm từ trên đề để dịch nhanh rất hữu ích vì Phát gần như câu nào cũng có 3–4 từ không biết.
  3. Có nút `Gắn cờ` câu phân vân và sổ lỗi riêng để cuối tuần xem lại.
- **Câu nói cửa miệng / cảm xúc thật:** *"Đi làm xưởng cả ngày dầu mỡ mệt lắm, tối mở app lên thấy nguyên trang giới thiệu với đề thi toàn họp hành văn phòng, email kế toán... chỉ có Cô My nói chuyện dễ hiểu mà cho hỏi có 3 câu đã khóa rồi."*
- **Điểm hài lòng:** **6,0 / 10**
- **Xác suất quay lại (7 ngày):** **55%** · **Xác suất trả tiền:** **15%** (chỉ mua nếu thấy có nhiều bài từ vựng kỹ thuật/đời sống dễ hơn và hướng dẫn thanh toán đơn giản).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** `Floating Selection Toolbar` trên Mobile Android (Tecno Spark Go) khi bôi đen từ trong `ExamStudio`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên trình duyệt Chrome Android, khi nhấn giữ để bôi đen 1 từ trên đề, thanh menu mặc định của Android (`Sao chép / Chia sẻ / Tìm kiếm`) hay bật lên đè sát lên `Floating Selection Toolbar` của WordNest, làm Phát bấm nhầm ra ngoài suốt.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trên Mobile, bổ sung chế độ **"Chạm 1 lần vào từ để tra nghĩa nhanh"** (Tap-to-Lookup toggle trong `ExamStudio` chế độ `Học kèm AI`, tương tự như bên `DictationPlayerStudio`) thay vì bắt người dùng phải kéo 2 giọt nước bôi đen khó chịu trên màn nhỏ; đo tăng số lượt tra từ thành công trên Mobile lên gấp 3 lần.
2.
   - **Vị trí/Tính năng cụ thể:** Hạn mức `3 lượt Cô My/ngày` ở gói Free + thông báo khi hết lượt.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi Phát hỏi tới lượt thứ 4 thì bị chặn và hiện lời mời nâng cấp gói `Gia Sư Pro 59k/tháng`, nhưng không nói rõ **khi nào lượt miễn phí được nạp lại** (0h sáng mai?) khiến người dùng tưởng 3 lượt là hết vĩnh viễn cả tài khoản.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ghi rõ đồng hồ đếm ngược `"Hết 3/3 lượt miễn phí hôm nay · Tự động nạp lại sau 05 giờ 12 phút (00:00)"` kèm gợi ý đọc tiếp lời giải tĩnh miễn phí trong lúc chờ; đo tăng tỷ lệ quay lại ngày hôm sau (D2 retention) của người chạm trần Cô My thêm +25%.
3.
   - **Vị trí/Tính năng cụ thể:** Nội dung câu hỏi trong `custom-question-bank.ts` chủ đề `Xây dựng & Kỹ thuật` (`construction_tech`) cho mức `450–550`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người mất gốc 170 điểm vào làm 15 câu mức thấp nhất `450–550` vẫn bị sai tới 11/15 câu vì câu dài 15–20 chữ và dính nhiều bẫy từ loại; chưa có mức **Khởi động (250–400)** câu ngắn 6–10 chữ.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung mức lọc `Cơ bản (Câu ngắn dễ hiểu)` hoặc chế độ `Gợi ý dịch nghĩa tiếng Việt` bật/tắt được khi đang làm bài ở `Đi chợ Tự lắp đề` cho học viên mất gốc; đo tăng tỷ lệ làm hết 15 câu không bỏ dở giữa chừng lên ≥ 80%.
4.
   - **Vị trí/Tính năng cụ thể:** `WordPaperEditor` trong `ExamStudio` — cỡ chữ mặc định trên màn hình điện thoại giá rẻ.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau 8 tiếng làm xưởng mệt mắt, chữ đề thi trên điện thoại Android màn HD+ hơi nhỏ và sát dòng, đọc đoạn Part 6–7 rất nhanh mỏi mắt nhưng chưa thấy nút tăng cỡ chữ `A- / A+` ngay trên thanh công cụ phòng thi.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút `A- / A+` (3 mức cỡ chữ: Nhỏ / Vừa / Lớn) ngay thanh header `ExamStudio` và lưu vào `localStorage`; đo giảm thời gian mỏi mắt/thoát sớm ở các đoạn đọc dài trên Mobile đi 30%.
5.
   - **Vị trí/Tính năng cụ thể:** `OnboardingWizard` (Bước 1) — thông điệp các mục tiêu học chưa phản ánh rõ người học trường nghề/kỹ thuật muốn lấy lại gốc.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** 3/4 lựa chọn ở Bước 1 đều là `TOEIC 550+ / 750+ / 900+`, chỉ có 1 thẻ `Lấy lại gốc (A1–A2+)`, và mô tả vẫn khá chung chung, chưa gợi ý luôn bộ từ đời sống/kỹ thuật cơ bản phù hợp.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tách rõ mô tả thẻ `Lấy lại gốc (A0 → A2 · 4 tuần)`: *"Dành cho người bỏ tiếng Anh lâu năm hoặc dưới 350 điểm — bắt đầu từ câu ngắn, phát âm chuẩn và từ vựng dùng hàng ngày"*; đo tăng tỷ lệ chọn đúng lộ trình `foundation` của nhóm 150–300 lên ≥ 85%.

---

### U014 — Đặng Minh Thư (Sinh viên năm 1 Thiết kế Đồ họa · Hà Nội)

#### 1. Hồ sơ
- **Mã:** `U014`
- **Họ tên & Nhóm đối tượng:** Đặng Minh Thư · Sinh viên năm 1 Thiết kế Đồ họa, ĐH Mỹ thuật Công nghiệp (Hà Nội)
- **Trình độ / Chức danh:** Sinh viên năm 1 khối Nghệ thuật · Trình độ **TOEIC ~310** (hay xem video thiết kế trên YouTube nên nhận diện mặt chữ khá, nhưng mù tịt ngữ pháp câu dài và chia động từ)
- **Thiết bị & Bối cảnh thật:** MacBook Air M1 (Safari/Chrome) + iPhone 13, cực kỳ nhạy cảm với thẩm mỹ giao diện, font chữ, khoảng trắng và trải nghiệm mượt mà.
- **Mục tiêu & Nỗi đau chính:** Muốn cải thiện tiếng Anh để đọc tài liệu UX/UI, nhận job freelance sau này và qua chuẩn đầu ra TOEIC 500 của trường. Cực kỳ dị ứng với các web giáo dục nhồi nhét bảng biểu, chữ dày đặc và pop-up quảng cáo rườm rà.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Vào `/gioi-thieu` trên MacBook Air M1 → rất khen bảng màu `Warm Paper + Oxford Forest` và kiểu chữ serif tiêu đề editorial → bấm sang `/` xem `SplashIntro` → đăng ký Email OTP → làm `OnboardingWizard` → vào `HomeView` cảm thấy hơi thất vọng nhẹ vì mật độ thông tin dày (45 nút tương tác trên Desktop, 4 khối hướng dẫn xếp chồng) phá vỡ vẻ thanh lịch ban đầu của `/gioi-thieu` → mở `Từ vựng` → thích `Sơ đồ tư duy` (`VocabMindMap`) và thẻ lật `FlashcardView` → sang `Luyện đề` xem `WordNest TOEIC 450–550 · Bộ 1 (LC)` khen 6 ảnh chụp Part 1 chân thực → mở thử `ShareableResultCardModal` tạo thẻ Story 1080×1920.

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Thẩm mỹ giao diện tổng thể tinh tế (nền giấy ấm, font chữ tiêu đề sang trọng, không lòe loẹt kiểu app trẻ con).
  2. 6 ảnh chụp thực tế Part 1 trong bộ đề độc quyền sắc nét, có bố cục rõ ràng chứ không bị mờ nhoè scan PDF như mấy web đề lậu.
  3. `ShareableResultCardModal` cho xuất thẻ khổ Vuông & Story HD 1080×1920 đẹp, hợp đăng Instagram khoe bạn bè.
- **Câu nói cửa miệng / cảm xúc thật:** *"Landing page nhìn vibe tạp chí học thuật xịn xò cực kỳ, cơ mà đăng nhập vô tới tab Hôm nay tự dưng thấy nhét tới 4 cái bảng nhiệm vụ chồng lên nhau hơi bị ngợp visual á!"*
- **Điểm hài lòng:** **7,0 / 10**
- **Xác suất quay lại (7 ngày):** **65%** · **Xác suất trả tiền:** **30%** (thích trải nghiệm sạch đẹp, sẵn sàng trả `59k/tháng` gói Gia Sư Pro lúc vào đợt ôn thi đầu ra nếu `HomeView` thoáng và có thêm giải thích trực quan hơn).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** `HomeView` (Desktop 1440px: 45 nút tương tác, chiều cao `2.243px`; 4 khối xếp chồng: `Placement Banner` + `Daily Missions` + `StarterChecklistCard` + `RoadmapStepperCard`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sự tinh tế tối giản của `/gioi-thieu` bị vỡ khi vào `HomeView` vì quá nhiều card có thanh tiến độ, badge tròn và nút mũi tên lặp lại chức năng nhau trên cùng 1 cột trái, tạo áp lực thị giác cho người mới.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Áp dụng nguyên tắc "Progressive Disclosure": chỉ hiển thị 1 Hero Card hành động chính (`Hôm nay học gì?`) + 1 cột phải gọn; gom `5 bước làm quen` thành 1 thanh pill thu gọn ở đầu trang (chỉ xổ khi bấm) và đưa `Lộ trình tuần` sang tab phụ hoặc drawer; giảm số nút hiển thị trên viewport đầu tiên của `HomeView` từ 45 xuống ≤ 18 nút.
2.
   - **Vị trí/Tính năng cụ thể:** `ExamStudio` — thanh điều hướng bên trên và thẻ giải thích `QuickExplanationCard` (thiếu phân cấp màu trực quan cho cấu trúc câu).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Với người học thiên về thị giác (visual learner) như sinh viên Thiết kế, lời giải ngữ pháp ở `toeic-ai-450-t1-rc.json` viết thành đoạn văn dài chữ nhỏ hơi khó quét nhanh bằng mắt, chưa tô màu trực tiếp cụm từ dấu hiệu (`last week`, `between ... and ...`) ngay trong câu đề.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự động tô sáng màu vàng nhạt (`evidenceQuote`) ngay trên câu đề thi khi mở lời giải ở `QuickExplanationCard` và tách công thức (`theoryFormula`) thành các khối pill `[Chủ ngữ] + [will be] + [V3/V-ed]`; đo giảm thời gian đọc hiểu 1 lời giải Part 5 xuống dưới 8 giây.
3.
   - **Vị trí/Tính năng cụ thể:** `OnboardingWizard` — tính năng xem lại hình minh họa/ví dụ câu của từ vựng trong `VOCAB_STARTER_PACKS`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở Bước 3 `OnboardingWizard`, người dùng chỉ thấy tên bộ từ (VD `Giao Tiếp Hằng Ngày · 20 từ`) mà không xem trước được 5 từ tiêu biểu bên trong (dù `VocabDeckLibrary` có `previewWords`), khiến Thư chọn xong mới phát hiện có nhiều từ mình đã biết hoặc ngược lại quá khó.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiện sẵn 4–5 từ tiêu biểu (`previewWords`) ngay dưới tên từng bộ starter trong Bước 3 `OnboardingWizard` để người dùng chọn chuẩn trình độ ngay lần đầu; đo giảm tỷ lệ xóa/bỏ bộ starter sau ngày đầu xuống < 10%.
4.
   - **Vị trí/Tính năng cụ thể:** Trang `/gioi-thieu` — thiếu ảnh chụp giao diện phòng thi thực tế và `VocabMindMap`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Là dân thiết kế, Thư rất muốn nhìn xem giao diện phòng thi thật, sổ từ sơ đồ tư duy và giao diện Cô My bên trong trông ra sao trước khi bỏ công đăng ký Email OTP, nhưng `/gioi-thieu` chỉ có 1 widget demo nhỏ và rất nhiều chữ.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm 1 dải showcase 3 ảnh chụp màn hình thật chuẩn Retina (Phòng thi + Cô My split-pane, Sổ từ Sơ đồ tư duy, Bảng phân tích 7 Part) trên `/gioi-thieu`; đo tăng tỷ lệ bấm `Bắt đầu học miễn phí` thêm +18%.
5.
   - **Vị trí/Tính năng cụ thể:** `DictationView` — danh sách 18 video có thumbnail YouTube không đồng nhất tỷ lệ/chất lượng và có bài gắn nhãn `IELTS`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Các khung thumbnail YouTube nhiều kiểu chữ rác chen chúc phá hỏng tổng thể Warm Paper thanh lịch của WordNest, chưa kể khi mạng chậm ảnh vỡ thành khung lỗi trình duyệt.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chuẩn hóa tỉ lệ `aspect-video` đồng nhất kèm lớp phủ gradient nhẹ + badge trình độ gọn gàng góc trái, thay thế ảnh lỗi bằng cover SVG đồng bộ bảng màu Oxford Forest; giảm tỷ lệ ảnh lỗi hiển thị về 0% và tăng điểm đánh giá thẩm mỹ tab `Nghe video` lên ≥ 8,5/10.

---

### U015 — Võ Văn Tài (Sinh viên năm 1 Xây dựng · ĐH Cần Thơ)

#### 1. Hồ sơ
- **Mã:** `U015`
- **Họ tên & Nhóm đối tượng:** Võ Văn Tài · Sinh viên năm 1 Kỹ thuật Xây dựng, ĐH Cần Thơ (quê Sóc Trăng)
- **Trình độ / Chức danh:** Sinh viên năm 1 khối Kỹ thuật · Trình độ **TOEIC ~190** (nghe tiếng Anh không phân biệt nổi nối âm, vốn từ cực ít, toàn dịch word-by-word)
- **Thiết bị & Bối cảnh thật:** Laptop Lenovo ThinkPad cũ mua lại (màn hình 1366×768, loa ngoài hơi nhỏ) dùng touchpad, WiFi nhà trọ chung 6 phòng hay chập chờn buổi tối.
- **Mục tiêu & Nỗi đau chính:** Cần đạt bậc 3/6 (tương đương TOEIC 450–500) để không bị nợ chứng chỉ ra trường. Sợ nhất là phần Listening — cứ bật băng lên là đầu óc trống rỗng.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Đăng ký tài khoản trên Laptop → vào `OnboardingWizard` làm test 3 phút → bấm nghe 3 câu đầu (`pt-l1..l3`) kể cả bấm `Nghe chậm (0.8x)` vẫn chỉ bắt được 1–2 chữ rồi bấm nhầm đáp án ở câu 2 bị nhảy thẳng sang câu 3 → vào `Luyện đề` mở `WordNest TOEIC 450–550 · Bộ 1 (LC)` ở chế độ `Học kèm AI` → bật nghe câu 1–15, thích nhất nút loa nghe riêng từng câu và xem Transcript sau khi trả lời → chuyển sang `Đi chợ Tự lắp đề` chọn chủ đề `Xây dựng & Kỹ thuật` làm 15 câu → đọc giải thích tiếng Việt nhưng có vài chỗ vẫn phải hỏi Cô My.

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Đề Listening `450–550 Bộ 1` có tốc độ chậm hơn một chút (-4%) và có nút loa bấm phát đúng ngay câu đó để nghe đi nghe lại 5–6 lần cho thấm tai.
  2. Có 4 giọng Mỹ – Anh – Úc – Canada thật chứ không phải 1 giọng đều đều nhàm chán.
  3. Màn hình chào `"Chúc bạn thi tốt"` trước khi vào phòng thi tạo cảm giác rất chỉn chu, tử tế.
- **Câu nói cửa miệng / cảm xúc thật:** *"Bấm nút loa nghe từng câu ở phòng thi đã thiệt, có điều trên cái màn hình laptop cũ 1366px của em, mở khung Cô My bên cạnh là cái đề thi bị ép nhỏ xíu phải kéo lên kéo xuống mỏi tay quá."*
- **Điểm hài lòng:** **6,5 / 10**
- **Xác suất quay lại (7 ngày):** **65%** · **Xác suất trả tiền:** **20%** (tiền trọ và sinh hoạt khá chật vật, chỉ mua `Tự Học 149k/năm` nếu rủ được thêm bạn hoặc sau khi cày hết miễn phí).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** `ExamStudio` trên màn hình Laptop phổ thông độ phân giải `1366×768` (split-pane Đề thi + `TutorDrawerPanel`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên màn hình rộng 1366px và cao chỉ 768px, khi mở đồng thời khung đề thi, thanh header, thanh audio Listening và khung Cô My bên phải, vùng đọc câu hỏi thực tế bị bó hẹp, ảnh Part 1 và 4 đáp án không lọt gọn trong 1 màn hình nên phải cuộn liên tục bằng touchpad.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung nút thu/mở nhanh khung Cô My (`Phím tắt ]` hoặc nút `Thu gọn Cô My`) và tối ưu mật độ padding header/audio bar gọn hơn 20% trên màn hình `height <= 800px` để 1 ảnh Part 1 + 4 đáp án hiển thị trọn vẹn không cần cuộn; đo giảm thao tác cuộn màn hình khi làm Part 1–2 trên laptop 1366×768 đi 50%.
2.
   - **Vị trí/Tính năng cụ thể:** Thanh phát Audio trong `ExamStudio` (chế độ `Học kèm AI`) cho đề Listening.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Tài nghe kém nên cần nút chỉnh tốc độ `0.75x / 0.85x / 1.0x` và nút `Tua lùi 5 giây` ngay trên thanh audio của phòng thi để nghe kỹ chỗ nối âm, hiện tại chỉ bấm lại từ đầu mốc câu mà không hạ tốc độ sâu hơn được.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm bộ điều khiển tốc độ `0.75x · 0.9x · 1.0x · 1.15x` và nút `↺ -5s` (chỉ bật trong chế độ `Học kèm AI` / `Xem lại`, tự khóa ở `1.0x` khi ở chế độ `Thi thử`); đo tăng thời gian luyện nghe chủ động ở nhóm mất gốc thêm +35%.
3.
   - **Vị trí/Tính năng cụ thể:** `OnboardingWizard` (Bước 2) — không có nút xác nhận trước khi nhảy câu khi bấm đáp án trên touchpad nhạy.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Tài chạm nhẹ touchpad vào đáp án C ở câu 2, app nhảy cái rụp sang câu 3 làm Tài giật mình không biết mình vừa chọn chữ gì, phải mò xuống góc dưới mới thấy nút `Câu trước`, còn đến câu 10 bấm nhầm là nộp luôn không quay lại được!
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ở câu 1–9 thêm độ trễ highlight 300ms khi chọn đáp án để mắt kịp thấy phản hồi; riêng câu 10 (`qIndex === 9`) KHÔNG tự nộp ngay mà bật nút `"Xem kết quả của tôi →"` để người dùng có thể bấm `Câu trước` kiểm tra lại; giảm tỷ lệ bấm nhầm nộp sớm ở câu 10 về 0%.
4.
   - **Vị trí/Tính năng cụ thể:** Transcript Listening trong `ExamStudio` (sau khi trả lời ở chế độ `Học kèm AI`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Tài đọc Transcript tiếng Anh của đoạn nghe Part 2–3 vẫn gặp nhiều từ chưa biết nghĩa, phải bôi đen tra từng từ lẻ mất công; chưa có chế độ hiện dòng dịch tiếng Việt ngay dưới từng câu thoại của Transcript.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút gạt `Hiện dịch tiếng Việt Transcript` cho bộ `450–550 Bộ 1 (LC)` để người mất gốc đối chiếu từng câu nghe – đọc – hiểu ngay lập tức; đo tăng điểm đánh giá độ dễ hiểu của đề Listening ở nhóm < 300 lên ≥ 8,5/10.
5.
   - **Vị trí/Tính năng cụ thể:** `OfflineStatusBanner` khi WiFi nhà trọ chập chờn lúc đang làm bài trong `ExamStudio`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** WiFi nhà trọ rớt 30 giây khiến Tài hoảng sợ tưởng bài làm 20 câu nãy giờ sẽ mất trắng; dòng `Đã tự lưu nháp` hơi nhỏ và không giải thích rõ là đã lưu trên máy.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi mất mạng trong `ExamStudio`, đổi banner thành thông báo trấn an rõ ràng `"Mất mạng tạm thời — Đáp án của bạn vẫn đang được lưu an toàn trên máy, cứ làm tiếp nhé!"` và tự đồng bộ ngay khi có mạng lại; giảm 70% hành vi F5 hoặc thoát phòng thi hoảng loạn khi rớt WiFi.

---

### U016 — Phan Ngọc Ánh (Học viên Trung cấp Du lịch – Bàn Bar · Nha Trang)

#### 1. Hồ sơ
- **Mã:** `U016`
- **Họ tên & Nhóm đối tượng:** Phan Ngọc Ánh · Học viên Trung cấp Du lịch & Nghiệp vụ Nhà hàng – Khách sạn (Nha Trang, Khánh Hòa)
- **Trình độ / Chức danh:** Học viên Trường nghề Du lịch · Trình độ **TOEIC ~270** (nói bồi được vài câu tiếp khách nước ngoài như hỏi phòng/gọi món, nhưng mù ngữ pháp và đọc hiểu chậm)
- **Thiết bị & Bối cảnh thật:** Samsung Galaxy A23 (màn hình 6.6" FHD+) + WiFi ở ký túc xá trường, làm thêm ca tối ở quán cà phê du lịch.
- **Mục tiêu & Nỗi đau chính:** Cần chứng chỉ TOEIC 450+ và vốn từ nhà hàng – khách sạn chuẩn để cuối năm xin thực tập/làm chính thức ở resort 4–5 sao tại Cam Ranh. Cần học nhanh những từ dùng được ngay khi tiếp khách.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Đăng ký tài khoản → chọn `TOEIC 550+` + `30 phút/ngày` → làm test đầu vào được 5/10 → vào `Từ vựng` → `Bộ từ có sẵn` tìm ngay 2 bộ `Ăn Uống, Quán Xá & Nấu Ăn` (`daily-02-food-dining`) và `Du Lịch, Giao Thông & Hỏi Đường` (`daily-03-travel-transport`) → nạp xong 2 bộ 50 từ cộng bộ starter thì chạm ngay giới hạn 100 từ gói Free → sang `Luyện đề` → `Đi chợ Tự lắp đề` chọn 2 chủ đề `Du lịch & Khách sạn` + `Ăn uống & Nấu ăn`, mở `Ôn nhanh trước khi thi` rồi làm 15 câu → vào `Nghe video` thử chế độ `Shadowing` luyện phát âm.

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Có trọn bộ từ `Du Lịch & Khách sạn`, `Ăn Uống & Nấu ăn` ở cả `VocabDeckLibrary` lẫn `Đi chợ Tự lắp đề` — học buổi sáng, buổi tối đi làm quán gặp khách Tây áp dụng được luôn (như `reservation`, `takeaway`, `recommend`).
  2. Chế độ `Shadowing` trong `Nghe video` cho thu âm giọng mình rồi so sánh với câu chuẩn giúp Ánh sửa phát âm bồi rõ rệt.
  3. Lời giải câu 112 (`helpful front-desk staff`) và câu 122 (`reserve a table in advance`) trong `450–550 Bộ 1 (RC)` sát rạt nghề khách sạn của Ánh.
- **Câu nói cửa miệng / cảm xúc thật:** *"Bộ từ Du lịch với Ăn uống quá đúng ngành mình luôn, nhưng mà mới nạp 2 bộ là chạm kịch trần 100 từ gói Free rồi, muốn lưu thêm mấy từ mới trong lúc làm đề cũng bị chặn luôn."*
- **Điểm hài lòng:** **7,5 / 10**
- **Xác suất quay lại (7 ngày):** **75%** · **Xác suất trả tiền:** **35%** (có lương làm thêm nên hoàn toàn có thể tự mua gói `Tự Học 149k/năm` bằng VietQR nếu cần mở rộng Sổ từ trên 100 từ).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** Trải nghiệm chạm trần 100 từ FSRS gói Free (`WordlistView` & `ExamWarmupModal` & `VocabDeckLibrary`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đã đủ 100 từ trong sổ, Ánh bấm lưu 1 từ mới cực hay gặp trong đề (`front-desk`, `itinerary`) thì bị chặn, mà không có gợi ý dọn nhanh mấy từ mình đã thuộc (VD từ trong bộ starter quá dễ) vào Thùng rác/Lưu trữ để nhường chỗ.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi chạm 100/100 từ ở gói Free, ngoài nút nâng cấp `Tự Học 149k/năm` (không giới hạn từ), bổ sung thêm nút công bằng `"Quản lý & xóa bớt từ đã thuộc để thêm từ mới"` ngay trên popup thông báo; đo tăng cảm giác thiện cảm với chính sách Free và tăng chuyển đổi sang `Tự Học` lên +20%.
2.
   - **Vị trí/Tính năng cụ thể:** `FlashcardView` — chiều học `Việt → Anh` thiếu phần kiểm tra nói/đọc thành tiếng cho người cần giao tiếp du lịch.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ánh muốn luyện phản xạ thấy nghĩa tiếng Việt (`đặt bàn trước`) là tự bật miệng đọc ra `reserve a table` rồi app kiểm tra xem đọc đúng không, nhưng `FlashcardView` hiện chỉ có lật thẻ im lặng, muốn ghi âm phải nhảy sang tận tab `Nghe video` → `Shadowing`.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút micro nhỏ tùy chọn `"Đọc thử phát âm"` ngay trên mặt sau `FlashcardView` (dùng Web Speech Recognition miễn phí trên trình duyệt di động, báo xanh/vàng đơn giản); đo tăng tỷ lệ luyện phát âm từ vựng trên điện thoại lên ≥ 45%.
3.
   - **Vị trí/Tính năng cụ thể:** `DictationView` (Tab `Nghe video`) — thiếu nhóm video hội thoại `Du lịch / Nhà hàng / Khách sạn / Công sở TOEIC`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** 18 video có sẵn chủ yếu là bài diễn thuyết TED Talks (11 bài), ít mẫu đối thoại 2 người giao tiếp thực tế như check-in khách sạn, gọi món hay đặt lịch hẹn.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung 6–8 bài hội thoại ngắn (45–90 giây) chủ đề Khách sạn, Nhà hàng, Sân bay, Văn phòng mức A2 vào kho `DictationView`; đo tăng số bài hoàn thành trung bình/người ở nhóm học sinh/nghề Du lịch thêm +50%.
4.
   - **Vị trí/Tính năng cụ thể:** `VocabDeckLibrary` — ô tìm kiếm / lọc bộ từ theo từ khóa.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Với 44 bộ từ, trên màn hình điện thoại Ánh phải kéo danh sách khá dài mới tìm thấy đúng bộ `Du Lịch` và `Ăn Uống` nằm trong kệ `Mất gốc & Giao tiếp`.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đặt thanh tìm kiếm nhanh (`Tìm bộ từ: du lịch, ăn uống, công sở, 450...`) và chip lọc theo trình độ (`A1–A2`, `TOEIC 450–550`) cố định ở đầu `VocabDeckLibrary`; giảm thời gian tìm đúng bộ từ trên Mobile từ ~25s xuống < 5s.
5.
   - **Vị trí/Tính năng cụ thể:** `VocabHubView` → `Sổ từ của tôi` (`WordlistView`) — chức năng xóa/dọn nhiều từ cùng lúc khi cần gọn sổ.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi nạp nhầm 1 bộ 50 từ quá khó, Ánh phải xóa từng từ lẻ mất rất nhiều thời gian thay vì xóa trọn thư mục bộ vừa nạp trong 1 chạm.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút `"Xóa cả thư mục này"` (có hộp thoại xác nhận) trong sub-tab `Thư mục` của `WordlistView`; đo giảm thời gian dọn sổ từ khi nạp nhầm từ > 2 phút xuống < 5 giây.

---

### U017 — Cao Trung Hiếu (Sinh viên năm 1 CNTT · ĐH Giao thông Vận tải Hà Nội)

#### 1. Hồ sơ
- **Mã:** `U017`
- **Họ tên & Nhóm đối tượng:** Cao Trung Hiếu · Sinh viên năm 1 Công nghệ Thông tin, ĐH Giao thông Vận tải (Hà Nội)
- **Trình độ / Chức danh:** Sinh viên năm 1 CNTT · Trình độ **TOEIC ~330** (đọc từ khóa lập trình như `error`, `function`, `update` quen mắt nhưng đọc văn bản giao tiếp/email dài vẫn bí và phát âm sai nhiều)
- **Thiết bị & Bối cảnh thật:** PC Windows 11 màn 24 inch + bàn phím cơ + mạng cáp quang mạnh, rất rành công nghệ, ghét quy trình đăng ký rườm rà và thích dùng bàn phím hơn chuột.
- **Mục tiêu & Nỗi đau chính:** Cần TOEIC 550+ đầu ra trường và đọc tài liệu kỹ thuật không phải dịch cả trang bằng Chrome Translate. Có hứng thú với AI, muốn xem tính năng gắn khóa Gemini cá nhân (BYOK) hoạt động ra sao.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Vào `/` → bực nhẹ vì nút `Tiếp tục bằng Google` báo chưa cấu hình nên phải gõ Email OTP → làm test 10 câu nhanh bằng chuột (đúng 6/10) → thử `Ctrl+K` (`CommandPalette`) thấy chạy mượt → mở `AccountProfileModal` tìm chỗ gắn khóa Gemini cá nhân (`PersonalGeminiKeyWizard`) thì thấy gói Free bị khóa không cho gắn BYOK → mở `/huong-dan` và `/bang-gia` đọc kỹ quyền lợi gói `Tự Học 149k/năm` (được gắn BYOK hỏi không giới hạn bằng giọng Hoài My/Ava) → thử `Luyện đề` chế độ `Học kèm AI` trên `450–550 Bộ 1 (RC)` và `Nghe video` (gõ `Gõ cả câu` bằng bàn phím cơ cực đã).

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. `CommandPalette` (`Ctrl+K`) + phím tắt lật thẻ + bộ lọc chống nhảy dấu Unikey trên bàn phím cơ ở `DictationPlayerStudio` đúng chuẩn web app xịn dành cho dân IT.
  2. Mô hình gói `Tự Học 149k/năm` cho gắn khóa Google Gemini cá nhân (BYOK) cực kỳ thông minh và sòng phẳng — dân CNTT tự lấy free-tier API key của Google trong 30 giây là hỏi Cô My thoải mái cả năm.
  3. Đề thi LaTeX render sắc nét, không dính ảnh scan mờ hay watermark lởm.
- **Câu nói cửa miệng / cảm xúc thật:** *"Ý tưởng cho gắn khóa Gemini cá nhân ở gói Tự Học 149k/năm đỉnh đấy, đúng gu dân IT bọn mình! Chỉ hơi cay quả nút Google ở màn đăng nhập hiện to đùng xong bấm vào lại báo chưa gắn mã kết nối."*
- **Điểm hài lòng:** **7,0 / 10**
- **Xác suất quay lại (7 ngày):** **70%** · **Xác suất trả tiền:** **30%** (sẵn sàng mua gói `Tự Học 149k/năm` để mở 1.000 câu + gắn BYOK ngay khi chuẩn bị thi xếp lớp/đầu ra, miễn là trải nghiệm đăng nhập và phòng thi bằng bàn phím mượt hơn).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** `ExamStudio` — hỗ trợ phím tắt bàn phím khi làm đề trắc nghiệm trên Desktop/PC.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở `FlashcardView` có phím tắt rất tiện, nhưng vào `ExamStudio` làm 100 câu RC lại chưa bấm được phím `1/2/3/4` hoặc `A/B/C/D` để chọn đáp án và mũi tên `← / →` để chuyển câu, khiến dân dùng bàn phím cơ như Hiếu phải rê chuột liên tục mỏi cổ tay.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung bộ phím tắt phòng thi (khi không focus vào ô chat): `A/B/C/D` chọn đáp án, `← / →` chuyển câu, `F` gắn cờ phân vân, `Space` phát/dừng loa Listening, kèm bảng gợi ý nhỏ khi bấm `?`; đo tăng tốc độ làm bài trên Desktop lên +25%.
2.
   - **Vị trí/Tính năng cụ thể:** `LoginGate` — nút `Tiếp tục bằng Google` khi `googleEnabled === false`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Code đã gọi `/api/auth/providers` kiểm tra `googleEnabled`, biết rõ là `false`, nhưng vẫn render nút Google sáng bình thường rồi để người dùng bấm vào nhận thông báo lỗi đỏ `"đang chờ gắn mã kết nối từ quản trị viên..."` — trải nghiệm giống lỗi chưa deploy xong.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Kích hoạt Google OAuth thật trên production; trong trường hợp môi trường chưa bật `googleEnabled`, ẩn nút Google đi thay vì để bấm ra lỗi; đưa tỷ lệ gặp thông báo lỗi kỹ thuật ở `LoginGate` về 0%.
3.
   - **Vị trí/Tính năng cụ thể:** `PersonalGeminiKeyWizard` — không cho kiểm thử kết nối (Test Key) hoặc xem trước cách hoạt động trước khi nâng cấp `Tự Học`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiếu muốn biết chắc khóa Gemini free tier của Google AI Studio có chạy mượt với Cô My không trước khi bỏ 149k mua gói `Tự Học`, nhưng gói Free khóa hẳn màn hình gắn khóa và `/huong-dan` chỉ mô tả bằng chữ.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm video GIF/3 ảnh hướng dẫn trực quan cách lấy khóa trên Google AI Studio + ghi rõ thông số kỹ thuật `"Hỗ trợ Gemini API Key miễn phí từ Google AI Studio (mã hóa an toàn, chỉ lưu cho tài khoản của bạn)"` ngay trong `AccountProfileModal` và `/bang-gia`; đo tăng tỷ lệ sinh viên kỹ thuật chọn gói `Tự Học 149k` thêm +25%.
4.
   - **Vị trí/Tính năng cụ thể:** `OnboardingWizard` (Bước 2) — không hỗ trợ chọn đáp án bằng phím `A/B/C/D` hoặc `1/2/3/4` trên PC và không hiện giải thích sau khi nộp.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Làm bài test 10 câu trên PC 24 inch, Hiếu phản xạ bấm phím `A/B/C/D` không có tác dụng, và xong bài không có breakdown từng câu sai để biết hổng chỗ nào.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm phím tắt `1–4` / `A–D` chọn đáp án, `R` nghe lại audio trong `OnboardingWizard` và hiện danh sách 10 câu kèm `explanationVi` ở màn kết quả; đo tăng tỷ lệ hoàn tất test trên Desktop lên ≥ 92%.
5.
   - **Vị trí/Tính năng cụ thể:** `WordlistView` — thiếu tính năng nhập nhanh danh sách từ vựng cá nhân (bulk import / paste text) cho sinh viên muốn nạp từ chuyên ngành CNTT.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiếu có 1 file note 30 từ tiếng Anh chuyên ngành đang học trên lớp, vào `Thêm từ mới` (`AddWordView`) chỉ thấy thêm từng từ lẻ một khá chậm.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung tùy chọn `Thêm nhanh nhiều từ (mỗi dòng 1 từ, tự động tra nghĩa & IPA)` tối đa 20 từ/lần (tôn trọng giới hạn gói Free 100 từ); đo tăng số từ tự thêm của nhóm sinh viên lên gấp 2 lần.

---

### U018 — Mai Thị Cẩm Tú (Sinh viên năm 1 Dược học · ĐH Y Dược Cần Thơ)

#### 1. Hồ sơ
- **Mã:** `U018`
- **Họ tên & Nhóm đối tượng:** Mai Thị Cẩm Tú · Sinh viên năm 1 Dược học, ĐH Y Dược Cần Thơ (quê An Giang)
- **Trình độ / Chức danh:** Sinh viên năm 1 khối Dược · Trình độ **TOEIC ~260** (trí nhớ từ vựng khá tốt nhờ quen học thuộc tên hoạt chất, nhưng yếu nặng phần chia thì, mệnh đề quan hệ và nghe hiểu)
- **Thiết bị & Bối cảnh thật:** iPhone 12 mini (màn hình nhỏ gọn 5.4", rộng 375px) + WiFi KTX, hay tranh thủ học buổi sáng sớm 5h30–6h00 trước giờ lên giảng đường.
- **Mục tiêu & Nỗi đau chính:** Cần nền tảng tiếng Anh vững để học tiếp tiếng Anh chuyên ngành Dược năm 2 và đạt TOEIC 500+ đầu ra. Hay bị lẫn lộn đuôi từ loại (`-tion`, `-tive`, `-ly`, `-ed/-ing`) và hay quên những từ nhìn giống nhau (`receipt` vs `recipe`).

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Đăng ký bằng Email OTP trên iPhone 12 mini → làm `OnboardingWizard` chọn `TOEIC 550+` + `15 phút/ngày` → làm test đầu vào được 4/10 → vào `HomeView` bấm nhầm 2 lần vào link nhỏ `Ôn thẻ ngay` trong `StarterChecklistCard` → sang `Từ vựng` → thích thẻ từ và mục `Sổ từ của tôi` có chế độ che nghĩa `Recall` → sang `Luyện đề` → `Đi chợ Tự lắp đề` chọn mảng ngữ pháp `Word Form (Từ loại)` làm 15 câu → đọc giải thích câu 108 (`receipt` vs `recipe`) trong `450–550 Bộ 1 (RC)` thấy rất tâm đắc → xem tab `Tiến độ` kiểm tra danh sách từ hay quên (`leech`).

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Bẫy từ dễ nhầm trong lời giải `toeic-ai-450-t1-rc` (như `sales receipt` vs `recipe`, `applicants` vs `application`) viết cực kỳ trúng chỗ hay bị lừa của sinh viên.
  2. Chế độ che nghĩa `Recall` trong `WordlistView` và danh sách từ hay quên (`leech`) ở `ProgressView` giống hệt cách Tú hay lấy giấy che cột nghĩa khi ôn thi Hóa Dược.
  3. Hệ thống `Đi chợ Tự lắp đề` có riêng 5 nhóm ngữ pháp (`Tenses`, `Word Form`, `Giới từ & Liên từ`, `Mệnh đề quan hệ`, `Bị động & Điều kiện`) đánh đúng điểm yếu ngữ pháp của Tú.
- **Câu nói cửa miệng / cảm xúc thật:** *"Cái chế độ che nghĩa Recall trong Sổ từ đúng kiểu sinh viên Y Dược tụi mình hay học bài luôn! Tiếc là trên iPhone 12 mini mấy cái nút ở màn hình chính với thẻ đề bé quá, sáng sớm mắt còn mờ bấm trượt hoài."*
- **Điểm hài lòng:** **7,0 / 10**
- **Xác suất quay lại (7 ngày):** **70%** · **Xác suất trả tiền:** **25%** (cân nhắc mua `Tự Học 149k/năm` sau kỳ thi giữa kỳ để mở khóa full lời giải và không bị giới hạn 100 từ).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** Các nút nhỏ trên iPhone 12 mini (`375px`) — `StarterChecklistCard` (`17px`), `ExamView` (`LC`/`RC` `24px`), `ProgressView` (`Tạo Thẻ Khoe Thành Tích` `30px`, `Làm bài đầu tiên ngay` `28px`, nút chọn mục tiêu ngày `30px`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hàng loạt nút quan trọng trên các màn hình chính đều thấp hơn rất nhiều so với chuẩn ngón tay cái iOS (`44px`), khiến người dùng iPhone màn nhỏ bấm trượt hoặc phải ngắm rất kỹ vào buổi sáng sớm.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thực hiện 1 đợt rà soát CSS chuẩn hóa `min-h-[40px]` (lý tưởng `44px`) cho toàn bộ nút hành động chính trên viewport `< 640px` ở 4 màn hình `HomeView`, `ExamView`, `TutorDrawerPanel`, `ProgressView`; đạt 100% nút chính vượt chuẩn touch target trong bài kiểm thử Playwright Mobile `390×844` & `375×812`.
2.
   - **Vị trí/Tính năng cụ thể:** `Đi chợ Tự lắp đề` (`CustomExamBuilderPanel`) — thiếu bảng tóm tắt lý thuyết 1 phút trước khi làm mảng ngữ pháp (`Word Form`, `Tenses`...).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi Tú chọn `Word Form (Từ loại)` trong `Đi chợ`, nút `Ôn nhanh trước khi thi` (`ExamWarmupModal`) rất tốt nhưng chủ yếu tập trung từ vựng; người mất gốc rất cần nhìn bảng tổng hợp đuôi từ loại (`-tion/-ment = Danh từ`, `-ful/-ive = Tính từ`, `-ly = Trạng từ`) trong 30 giây trước khi bấm vào làm 15 câu.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung thẻ `"Tờ công thức bỏ túi (30 giây)"` tương ứng với mảng ngữ pháp vừa chọn ngay trong `ExamWarmupModal` của `Đi chợ`; đo tăng tỷ lệ làm đúng ngay lần đầu ở nhóm mất gốc thêm +20%.
3.
   - **Vị trí/Tính năng cụ thể:** `ProgressView` — mục danh sách từ hay quên (`leech`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện được danh sách các từ hay quên nhưng thiếu 1 nút lớn `"Ôn tập trung riêng các từ hay quên này ngay"` để đẩy chúng vào 1 phiên thẻ lật / trắc nghiệm 2 phút riêng biệt.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút `"Luyện nhanh X từ hay quên"` ngay góc thẻ Leech ở `ProgressView` dẫn thẳng vào `FlashcardView` / `QuizView` đã lọc riêng nhóm từ này; đo giảm 45% số từ kẹt trạng thái `leech` sau 7 ngày.
4.
   - **Vị trí/Tính năng cụ thể:** `QuickExplanationCard` — không cho lưu trực tiếp **cặp từ dễ nhầm** (như `receipt` ≠ `recipe`) vào ghi chú cá nhân của từ vựng trong Sổ từ.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đọc thấy mẹo bẫy cực hay ở câu 108, Tú muốn lưu cả từ `receipt` kèm luôn dòng ghi chú `"Đừng nhầm với recipe (công thức nấu ăn)"` vào thẻ FSRS để mai lật thẻ là nhớ bẫy ngay, nhưng lưu từ hiện chỉ lưu nghĩa cơ bản.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi bấm lưu từ từ `ExamWarmupModal` hoặc `QuickExplanationCard`, tự động đính kèm `trapNoteVi` ngắn vào trường ghi chú (`note`) của thẻ từ trong FSRS; đo tăng tỷ lệ không mắc lại cùng 1 bẫy từ vựng lên ≥ 80%.
5.
   - **Vị trí/Tính năng cụ thể:** `HomeView` — thiếu đồng bộ hiển thị mục tiêu giữa `15 phút/ngày` và `10 lượt/ngày`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở `OnboardingWizard` Tú chọn `15 phút/ngày`, vào `HomeView` thì header hiện `0/10` (mục tiêu lượt), thẻ dưới lại hiện `~15 phút` (`Nhiệm vụ hôm nay 0/3`), không rõ mối liên hệ giữa con số `10`, `15 phút` và `3 nhiệm vụ`.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thống nhất cách giải thích 1 dòng gọn ở đầu `HomeView`: `"Nhịp học 15 phút/ngày = 10 lượt thẻ/câu (hoàn thành 3 việc nhỏ bên dưới)"`; xóa bỏ hoàn toàn sự mơ hồ về hệ thống mục tiêu cho người mới.

---

### U019 — Kiều Anh Quân (Học viên Cao đẳng Nghề Điện công nghiệp · Bắc Ninh)

#### 1. Hồ sơ
- **Mã:** `U019`
- **Họ tên & Nhóm đối tượng:** Kiều Anh Quân · Học viên Cao đẳng Nghề Điện công nghiệp (TP. Bắc Ninh)
- **Trình độ / Chức danh:** Học viên trường nghề · Trình độ **TOEIC ~160** (mất gốc từ tiểu học, gần như không nhận diện được chữ tiếng Anh ngoài mấy từ trên máy móc như `ON/OFF`, `START/STOP`, `WARNING`)
- **Thiết bị & Bối cảnh thật:** Nokia C31 (Android Go yếu, màn hình lớn nhưng CPU chậm) + 4G sóng yếu trong phòng trọ gần KCN Quế Võ.
- **Mục tiêu & Nỗi đau chính:** Sau này định xin vào nhà máy Samsung/Foxconn làm kỹ thuật bảo trì dây chuyền nên muốn biết chút tiếng Anh đọc bảng điều khiển và giao tiếp tối thiểu. Rất dễ nản khi mở ra toàn câu tiếng Anh dài và tốc độ tải chậm.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Mở `app.wordnest.vn` trên Chrome của Nokia C31 → chờ `SplashIntro` + bundle tải hơi lâu trên 4G yếu → đăng ký Email OTP → bỏ qua bài test 3 phút vì thấy câu `pt-l1` tải loa không ra tiếng trên Android Go → vào `HomeView` kéo 4 màn hình vẫn chưa biết bắt đầu từ đâu → mở `Từ vựng` thấy `Ôn hôm nay` đang trống (`EmptyVocabState`) → bấm qua `Bộ từ có sẵn` thấy 44 bộ hoa cả mắt → bấm đại bộ đầu tiên `Đời Sống & Sinh Hoạt Hằng Ngày` (50 từ) → thử lật 5 thẻ nhưng không biết đọc phiên âm IPA, mạng 4G yếu nên nút loa đôi khi chậm 2–3 giây → thoát app.

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Không bắt tải app nặng mấy trăm MB từ CH Play (máy Nokia C31 bộ nhớ đầy rồi), mở thẳng trên Chrome học được luôn.
  2. Khi sổ từ trống có màn `EmptyVocabState` chỉ dẫn đi nạp bộ từ có sẵn, không bị màn hình trắng trơn.
  3. Có mục `Trợ giúp nhanh` (`QuickHelpModal`) viết bằng tiếng Việt khá dễ đọc.
- **Câu nói cửa miệng / cảm xúc thật:** *"Máy em bộ nhớ yếu nên chạy web là tốt rồi, mà bấm nghe cái câu test đầu vào trên máy em nó im re chả phát tiếng gì, xong vô màn hình chính chữ nhiều quá không biết ấn đâu trước."*
- **Điểm hài lòng:** **5,5 / 10**
- **Xác suất quay lại (7 ngày):** **50%** (phụ thuộc rất lớn vào việc lần sau mở có nghe được loa và có bài siêu dễ hay không) · **Xác suất trả tiền:** **10%** (thu nhập sinh viên trường nghề thấp, chỉ trả tiền khi đi làm nhà máy có lương ổn định).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** `OnboardingWizard` (Bước 2 — `speakEnglish` trên thiết bị Android Go không cài gói Google TTS tiếng Anh).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi Quân bấm `Nghe câu hỏi` ở câu `pt-l1`, trình duyệt Android Go không có voice `en-US` nên im lặng hoàn toàn mà app cũng KHÔNG hiện cảnh báo lỗi hay phương án dự phòng, khiến Quân tưởng app bị hỏng âm thanh.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Dùng file MP3 tĩnh chuẩn cho 3 câu Listening test đầu vào (phát qua thẻ `<audio>` chuẩn HTML5, 100% chạy được trên mọi máy kể cả Android Go không có TTS); nếu `<audio>` lỗi mạng, hiện nút `Thử tải lại` hoặc `Bỏ qua phần nghe do không có loa`; đưa tỷ lệ lỗi "bấm loa nhưng im re" về 0%.
2.
   - **Vị trí/Tính năng cụ thể:** `FlashcardView` — phát âm từ vựng qua `/api/tts` khi mạng 4G yếu ở KCN.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Bấm nút loa trên thẻ từ vựng bị trễ 2–3 giây không có biểu tượng đang tải (spinner) rõ ràng, làm Quân bấm liên tiếp 4 lần rồi loa đọc chồng lên nhau giật cục.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiện ngay trạng thái loading xoay nhẹ trên nút loa khi đang tải audio và vô hiệu hóa bấm trùng (debounce) + cache audio các từ vừa nghe vào bộ nhớ tạm phiên làm việc; giảm 100% lỗi bấm đúp chồng âm thanh trên mạng 4G yếu.
3.
   - **Vị trí/Tính năng cụ thể:** Luồng khi người dùng đóng `OnboardingWizard` mà chưa nạp bộ từ nào → vào `HomeView` → bấm `Từ vựng` gặp `EmptyVocabState`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Quân bỏ qua `OnboardingWizard` nên sổ từ trống rỗng 0 từ; khi vào `Từ vựng` phải đi thêm 2 bước qua `Bộ từ có sẵn` rồi tự chọn giữa 44 bộ mới có thẻ để học.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ngay trong `EmptyVocabState`, đặt 1 nút siêu lớn **`"Nạp ngay 15 từ Mất gốc dễ nhất & Bắt đầu lật thẻ (1 chạm)"`** thay vì bắt người mất gốc đi lạc vào kho 44 bộ; đo tăng tỷ lệ lật thẻ đầu tiên trong vòng 60 giây từ ~35% lên ≥ 80%.
4.
   - **Vị trí/Tính năng cụ thể:** `SplashIntro.tsx` và hiệu năng tải trang trên Android Go + 4G chậm.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên máy yếu 4G chậm, màn hình trắng tải JS đã mất ~3 giây, xong lại bị giữ thêm 2,1 giây xem hiệu ứng logo `SplashIntro` nữa là hơn 5 giây mới thấy màn hình đăng nhập.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Rút ngắn `SplashIntro` xuống tối đa 0,8 giây (hoặc tự động bỏ qua nếu trang đã mất > 1,5 giây để hydrate) và thêm nút nhỏ `Bỏ qua` ở góc phải; giảm tổng thời gian chờ thấy giao diện tương tác trên 4G xuống dưới 2,5 giây.
5.
   - **Vị trí/Tính năng cụ thể:** Mức độ bài tập `Luyện đề` dành cho người dưới 250 điểm.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Thư viện đề bắt đầu từ `WordNest TOEIC 450–550 · Bộ 1` — với người 160 điểm như Quân, mở vào thấy 100 câu toàn câu dài 15–20 từ là đóng tab ngay lập tức.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tạo 1 mục **`Luyện câu ngắn Lấy lại gốc (20 câu siêu cơ bản)`** ngay trong `Đi chợ Tự lắp đề` (câu 5–8 từ, có dịch từng từ khóa chính) làm cầu nối trước khi lên `450–550`; đo tăng tỷ lệ người < 250 điểm hoàn thành bài tập ngữ pháp đầu tiên lên ≥ 60%.

---

### U020 — Lâm Bảo Ngọc (Sinh viên năm 1 Thanh nhạc · Nhạc viện TP.HCM)

#### 1. Hồ sơ
- **Mã:** `U020`
- **Họ tên & Nhóm đối tượng:** Lâm Bảo Ngọc · Sinh viên năm 1 Thanh nhạc, Nhạc viện TP.HCM (quê Đà Lạt, Lâm Đồng)
- **Trình độ / Chức danh:** Sinh viên năm 1 khối Nghệ thuật · Trình độ **TOEIC ~290** (tai cảm âm, bắt nhịp và nhại phát âm tiếng Anh rất nhạy nhưng vốn từ học thuật ít, đọc đoạn văn dài Part 7 nhanh hoa mắt)
- **Thiết bị & Bối cảnh thật:** iPhone 14 + tai nghe AirPods Pro + WiFi mạnh, thường xuyên mở app lúc nghỉ giữa các ca tập thanh nhạc.
- **Mục tiêu & Nỗi đau chính:** Muốn học nghe – nói chuẩn ngữ điệu để hát nhạc tiếng Anh hay hơn và đủ điểm tiếng Anh đầu ra đại học. Rất thích học bằng âm thanh (audio/voice), cực ghét ngồi nhìn màn hình toàn chữ đen trắng.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Vào `/` trên iPhone 14 → đăng ký tài khoản → làm bài test 3 phút được 6/10 (riêng Nghe 3/3, Ngữ pháp 1/3) → mở tab `Nghe video` nghe thử 3 bài nhạc (`music`) và dùng `Shadowing` trên AirPods → mở tab `Luyện đề` chọn `450–550 Bộ 1 (LC)` khen chất lượng thu âm 4 giọng Anh–Mỹ–Úc–Canada nghe qua AirPods rất sạch → mở Cô My nghe giọng `Aoede` khen cực kỳ giống giọng người thật → vào `AccountProfileModal` tìm thử đổi 5 giọng Cô My (`Aoede`, `Sulafat`, `Kore`, `Leda`, `Despina`) → thử lật thẻ bằng chế độ `Chỉ nghe Audio`.

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Giọng Cô My `Aoede` truyền cảm, nhấn nhá tự nhiên, không bị giật âm cuối câu kiểu AI đọc báo — nghe qua AirPods cực kỳ dễ chịu.
  2. Audio Listening 4 giọng US/UK/AU/CA tách vai nam/nữ sạch sẽ, không rè nhiễu, đúng cảm giác phòng thu.
  3. Có 5 giọng Cô My khác nhau và chế độ `Chỉ nghe Audio` trên thẻ lật rất hợp người học bằng thính giác.
- **Câu nói cửa miệng / cảm xúc thật:** *"Giọng Cô My nghe qua AirPods đã tai thiệt sự, nhưng mà mỗi ngày gói Free cho có 3 lượt nghe Cô My nói, đang hỏi vui tự dưng hết lượt, còn kho bài nhạc trong Nghe video ít quá mới có 3 bài à."*
- **Điểm hài lòng:** **7,0 / 10**
- **Xác suất quay lại (7 ngày):** **70%** · **Xác suất trả tiền:** **25%** (có thể mua gói `Gia Sư Pro 59k/tháng` chủ yếu vì mê giọng `Aoede` 200 lượt/tháng, nhưng vẫn phân vân vì chưa dùng hết công năng luyện đề 200 câu).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** Trải nghiệm chọn 5 giọng Cô My (`Aoede`, `Sulafat`, `Kore`, `Leda`, `Despina`) trong `TutorDrawerPanel` / Cài đặt.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện tên 5 giọng theo tên mã tiếng Anh (`Sulafat`, `Kore`, `Leda`, `Despina`) mà không có mô tả sắc thái giọng (ấm áp / nhanh nhẹn / dịu dàng) hay nút **Nghe thử 3 giây miễn phí** trước khi chọn, khiến Ngọc sợ bấm thử sẽ mất luôn 1/3 lượt Cô My trong ngày!
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn mô tả tiếng Việt ngắn dưới mỗi giọng (VD: `Aoede — Ấm áp, tự nhiên (Mặc định)`, `Kore — Rõ ràng, dứt khoát`) kèm file mẫu 3 giây phát tĩnh miễn phí (không trừ lượt quota); đo tăng tỷ lệ người dùng trải nghiệm cá nhân hóa giọng Cô My lên ≥ 50%.
2.
   - **Vị trí/Tính năng cụ thể:** `FlashcardView` — thiếu chế độ "Nghe thụ động / Auto-play" (tự đọc từ → nghĩa → ví dụ rồi chuyển thẻ sau 3 giây).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Lúc đi bộ từ phòng tập về hoặc nghỉ nhắm mắt dưỡng giọng, Ngọc rất muốn đeo AirPods nghe Sổ từ tự đọc liên tục 20 từ như podcast thay vì phải cầm điện thoại bấm từng thẻ.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút `"Nghe liên tục (Podcast Mode)"` trong `FlashcardView` / `WordlistView` (tự đọc từ tiếng Anh → dừng 2 giây → đọc ví dụ → chuyển từ tiếp theo); đo tăng thời gian học bằng audio của người dùng di động thêm +40%.
3.
   - **Vị trí/Tính năng cụ thể:** `DictationView` — hạn mức 5 bài custom YouTube ở gói Free & danh mục `music` chỉ có 3 bài.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ngọc thích chép lời nhạc US-UK và interview ca sĩ, nhưng kho sẵn chỉ có 3 bài `music` và gói Free giới hạn chỉ tự dán được 5 link YouTube là đầy.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Mở rộng kho có sẵn thêm 5 bài nhạc chậm rõ lời (mức A2–B1) và cho phép người Free xóa bớt bài custom cũ để dán link mới (giữ tối đa 5 bài đang lưu cùng lúc thay vì 5 lần tạo vĩnh viễn); đo tăng số phiên quay lại tab `Nghe video` mỗi tuần thêm +35%.
4.
   - **Vị trí/Tính năng cụ thể:** `ExamStudio` (phần Reading Part 7 `450–550 Bộ 1`) — người học qua thính giác ngại đọc khối chữ dài.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sang Part 7 gặp các đoạn email, thông báo dài ~150–250 từ, Ngọc đọc mắt rất nhanh nản và không biết cách phát âm mấy từ mới trong bài đọc.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trong `Floating Selection Toolbar` khi bôi đen từ/câu trên đề Reading, đặt nút loa `Nghe phát âm` ngay cạnh nút `Dịch nhanh` để vừa tra nghĩa vừa nghe đọc chuẩn 1 chạm; đo tăng tỷ lệ học viên hoàn thành bài đọc Part 7 lên +20%.
5.
   - **Vị trí/Tính năng cụ thể:** Thông báo sự khác biệt giữa 200 lượt giọng `Aoede` và lượt 201–600 giọng `Hoài My` trong gói `Gia Sư Pro` ở `/bang-gia`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ngọc đọc `/bang-gia` thấy ghi 200 lượt đầu `Aoede`, lượt 201–600 chuyển `Hoài My` nhưng không được nghe thử cả 2 giọng để biết `Hoài My` nghe có bị chênh lệch nhiều không trước khi mua gói Pro.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn 2 nút nghe thử 10 giây cạnh nhau (`Nghe thử giọng Aoede` và `Nghe thử giọng Hoài My`) ngay trên trang `/bang-gia` và trong `BillingCheckoutModal`; đo tăng độ tin cậy và tỷ lệ chốt gói `Gia Sư Pro` thêm +15%.

---

### U021 — Nguyễn Văn Hùng (Kỹ thuật viên bảo trì CNC · KCN VSIP Bình Dương)

#### 1. Hồ sơ
- **Mã:** `U021`
- **Họ tên & Nhóm đối tượng:** Nguyễn Văn Hùng · 31 tuổi, Kỹ thuật viên bảo trì máy CNC tại KCN VSIP (Bình Dương)
- **Trình độ / Chức danh:** Người đi làm mất gốc 9 năm · Trình độ **TOEIC ~180** (ra trường cao đẳng 9 năm chưa đụng lại sách tiếng Anh, quên sạch chia thì)
- **Thiết bị & Bối cảnh thật:** Samsung Galaxy A32 + tai nghe Bluetooth 1 bên, làm ca xoay nên chỉ tranh thủ học lúc nghỉ giải lao 15 phút và 20 phút trước giờ đi ngủ.
- **Mục tiêu & Nỗi đau chính:** Công ty FDI yêu cầu tối thiểu TOEIC 450 mới xét lên chức tổ trưởng kỹ thuật tăng lương 2,5 triệu/tháng. Không thể theo lịch cố định của trung tâm vì làm ca đêm/ca ngày luân phiên, rất sợ bỏ tiền mua khóa học rồi không có thời gian theo.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Xem `/gioi-thieu` và `/bang-gia` (đọc kỹ `/chinh-sach-hoan-tien` 7 ngày) → đăng ký Email OTP trên điện thoại → làm `OnboardingWizard` chọn `TOEIC 550+` + `15 phút/ngày` → làm bài test 10 câu được 3/10 → vào `HomeView` → bấm sang `Luyện đề` mở `WordNest TOEIC 450–550 · Bộ 1 (RC)` ở chế độ `Học kèm AI`, làm thử câu 101–115 rồi chạm khóa câu 116 → dùng 3 lượt hỏi Cô My các câu ngữ pháp bị hổng → mở `BillingCheckoutModal` xem thử mã VietQR gói `Tự Học 149k/năm` và `Gia Sư Pro 149k/3 tháng`.

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Học linh hoạt 15 phút bất cứ lúc nào rảnh ca trực trên điện thoại, có tự lưu nháp bài thi (`Đã tự lưu nháp`) nên đang làm câu 12 bị gọi ra sửa máy, quay lại vẫn còn nguyên.
  2. Chính sách hoàn tiền 7 ngày minh bạch ở `/chinh-sach-hoan-tien` và giá `149k/3 tháng` (Gia Sư Pro) hoặc `149k/năm` (Tự Học) rẻ hơn nhiều so với trung tâm 5–6 triệu.
  3. Lời giải câu 101–115 viết có mẹo nhớ nhanh 1 giây (như câu 111 thấy `___ A and B` chọn ngay `between`) rất hợp kiểu học thực dụng của người đi làm.
- **Câu nói cửa miệng / cảm xúc thật:** *"Bọn anh đi làm ca kíp mệt rồi, đọc mấy cái mẹo 1 giây kiểu thấy 'A and B' chọn 'between' là vô đầu liền! Có điều lúc anh hỏi Cô My ở điện thoại cứ phải bấm qua lại hai tab Đề thi với Cô My hơi bất tiện."*
- **Điểm hài lòng:** **7,5 / 10**
- **Xác suất quay lại (7 ngày):** **75%** · **Xác suất trả tiền:** **45%** (sẵn sàng chuyển khoản VietQR mua `Gia Sư Pro 149k/3 tháng` vì không rành cài khóa Gemini BYOK và muốn có Cô My hỏi trực tiếp ngay để kịp kỳ thi nâng bậc).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** `ExamStudio` trên Mobile — chuyển tab `Đề thi` ↔ `Cô My` khi đang xem lời giải/hỏi bài.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên điện thoại, khi chuyển sang tab `Cô My` để nghe cô giảng câu 109, toàn bộ câu hỏi và 4 đáp án biến mất hoàn toàn, Hùng quên mất đáp án B và C ghi chữ gì nên phải bấm qua bấm lại 3–4 lần cho 1 câu.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép mở `Cô My` dạng **Bottom Sheet kéo nửa màn hình (55% dưới)** trên Mobile để nửa trên vẫn nhìn thấy nguyên câu hỏi hiện tại trong lúc nghe Cô My giảng; đo giảm số thao tác chuyển tab trên Mobile đi 70%.
2.
   - **Vị trí/Tính năng cụ thể:** Trang `/chinh-sach-hoan-tien`, `/dieu-khoan`, `/chinh-sach-bao-mat`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người đi làm rất quan tâm quyền lợi hoàn tiền 7 ngày và giới hạn 2 thiết bị nhưng 3 trang chính sách dài 3.700–4.300 ký tự dạng văn bản gạch đầu dòng dày đặc, kéo mỏi mắt trên điện thoại mới tìm được ý chính.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đặt khung **`Tóm tắt nhanh trong 15 giây (3 cam kết cốt lõi)`** nổi bật ngay đầu trang `/chinh-sach-hoan-tien` và link trực tiếp câu tóm tắt 1 dòng trong `BillingCheckoutModal`; đo tăng độ tin cậy thanh toán VietQR của nhóm đi làm lên +15%.
3.
   - **Vị trí/Tính năng cụ thể:** Lời giải `toeic-ai-450-t1-rc.json` — thiếu dịch nghĩa 4 phương án A/B/C/D khi là câu từ vựng (VD câu 104, 108, 110, 118).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở câu 110 có ghi nghĩa 3 phương án loại (`possible`, `eager`, `polite`) rất tốt, nhưng hơn 61% câu trong toàn bộ kho đề không giải thích vì sao các đáp án nhiễu sai, khiến người mất gốc 9 năm không biết nghĩa mấy từ kia là gì để tích lũy vốn từ.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chuẩn hóa khung giải thích tối thiểu cho bộ `450–550` gồm đủ 3 dòng: `1. Dịch câu đề` · `2. Vì sao chọn đáp án đúng` · `3. Loại nhanh 3 đáp án sai (kèm nghĩa Việt)`; đo tăng điểm hài lòng về độ chi tiết lời giải ở nhóm mất gốc lên ≥ 9/10.
4.
   - **Vị trí/Tính năng cụ thể:** `HomeView` — cơ chế tính chuỗi `Streak` cho người làm ca đêm (học lúc 00h30–01h30 sáng).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `localDateKey()` cắt ngày cứng tại 00:00, nên hôm nào Hùng đi ca chiều về học lúc 00h20 sáng thì hệ thống tính sang ngày hôm sau và báo mất chuỗi ngày hôm trước (trừ mất `Streak Freeze`).
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cài đặt giờ reset ngày học mềm tại `03:00 sáng` (hoặc cho tùy chỉnh khung giờ trong `AccountProfileModal`) để người làm ca đêm/học khuya không bị mất chuỗi oan; giảm 60% tình trạng mất streak bất ngờ ở nhóm học sau 23h.
5.
   - **Vị trí/Tính năng cụ thể:** `BillingCheckoutModal` — hướng dẫn chuyển khoản VietQR trên cùng 1 chiếc điện thoại.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hùng mở `BillingCheckoutModal` ngay trên Samsung A32 nên không thể lấy điện thoại tự quét mã QR trên màn hình của chính mình, cần nút **"Lưu ảnh mã QR"** và nút **"Sao chép STK + Nội dung chuyển khoản 1 chạm"** thật rõ để dán sang app ngân hàng.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đảm bảo có nút lớn `Tải ảnh QR về máy` (mở app ngân hàng chọn ảnh quét) và 3 nút `Copy` riêng biệt (Số TK / Số tiền / Nội dung) kèm cảnh báo đậm không sửa nội dung chuyển khoản; đo tăng tỷ lệ hoàn tất thanh toán VietQR trên Mobile từ 65% lên ≥ 90%.

---

### U022 — Lê Thị Hồng Nhung (Kế toán nội bộ · Quận Tân Bình, TP.HCM)

#### 1. Hồ sơ
- **Mã:** `U022`
- **Họ tên & Nhóm đối tượng:** Lê Thị Hồng Nhung · 29 tuổi, Kế toán nội bộ công ty logistics nhỏ (Q. Tân Bình, TP.HCM)
- **Trình độ / Chức danh:** Nhân viên văn phòng mất gốc 7 năm · Trình độ **TOEIC ~260** (quen vài từ chứng từ như `invoice`, `tax`, `payment` nhưng không nghe được câu dài và viết email hay dùng Google Dịch)
- **Thiết bị & Bối cảnh thật:** Laptop công ty Windows 10 (học giờ nghỉ trưa 12h00–12h45) + iPhone 11 (ôn từ vựng 15 phút buổi tối), WiFi văn phòng tốt.
- **Mục tiêu & Nỗi đau chính:** Muốn lấy bằng TOEIC 550+ trong 4 tháng để nhảy việc sang công ty logistics FDI lương cao hơn. Rất cần lộ trình rõ ràng, tự học được ngay tại bàn làm việc giờ nghỉ trưa mà không ồn ào.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Vào `/gioi-thieu` trên Laptop công ty → thử `InteractiveExamPreview` thấy câu hỏi văn phòng rất sát → đăng ký tài khoản → làm `OnboardingWizard` chọn `TOEIC 550+ · 6 tuần` + `30 phút/ngày` → làm test 10 câu (đúng 5/10) → vào `Luyện đề` mở `WordNest TOEIC 450–550 · Bộ 1 (RC)` bấm `Ôn nhanh trước khi thi` lưu 18 từ công sở vào Sổ từ → làm 25 câu Part 5 (`accounting department`, `weekly timesheet`, `sales receipt`, `deadline`) thấy quá trúng chuyên ngành → hỏi Cô My câu 106 và 119 → chiều mở iPhone 11 lật thẻ đã lưu giờ trưa thấy đồng bộ tức thì → vào `/bang-gia` cân nhắc mua `Gia Sư Pro 149k/3 tháng`.

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Nội dung đề `450–550 Bộ 1` cực sát môi trường kế toán – hành chính (`accounting department`, `timesheet`, `invoice`, `deadline`, `reimburse`) nên học thấy áp dụng được ngay ở công ty.
  2. Học trên Laptop công ty giờ nghỉ trưa, tối về mở iPhone 11 lật thẻ FSRS đồng bộ liền mạch, đúng giới hạn 2 thiết bị chuẩn nhu cầu dân văn phòng.
  3. Giao diện màu giấy ấm lịch sự, ngồi mở ở văn phòng giờ nghỉ trưa nhìn rất nghiêm túc, không sợ đồng nghiệp tưởng đang chơi game.
- **Câu nói cửa miệng / cảm xúc thật:** *"Trời ơi mở đề RC câu 101 đã gặp 'accounting department', câu 108 'sales receipt', đúng tủ dân kế toán luôn! Nhưng mà ở công ty chị hay phải tắt tiếng, hỏi Cô My muốn tắt tự động đọc loa mà chỉ đọc chữ thôi thì phải nhớ bấm tắt loa."*
- **Điểm hài lòng:** **8,0 / 10**
- **Xác suất quay lại (7 ngày):** **85%** · **Xác suất trả tiền:** **55%** (rất cao — sẵn sàng mua ngay gói `Gia Sư Pro 149k/3 tháng` vì có thu nhập ổn định và mục tiêu nhảy việc cấp bách).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** `TutorDrawerPanel` (Cô My) — chế độ Im lặng văn phòng (`Mute voice` mặc định cho phiên học giờ nghỉ trưa).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi Nhung tranh thủ hỏi Cô My ở văn phòng lúc đồng nghiệp đang ngủ trưa và quên cắm tai nghe, giọng Cô My bất ngờ phát to ra loa laptop làm Nhung giật mình phải vội vặn nhỏ máy.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm công tắc nhớ trạng thái `Tự động đọc giọng Cô My (Bật/Tắt)` đặt ngay đầu khung `TutorDrawerPanel` (lưu `localStorage`, mặc định tắt hoặc hỏi nhẹ lần đầu khi chưa thấy tai nghe); giảm 100% tình huống âm thanh bật bất ngờ nơi công cộng/văn phòng.
2.
   - **Vị trí/Tính năng cụ thể:** `QuickExplanationCard` — nút `Xem gói nâng cấp →` tại câu 116 (`<Link href="/bang-gia">` thay vì mở popup `BillingCheckoutModal`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Giờ nghỉ trưa chỉ có 45 phút, Nhung đang làm hăng đến câu 116 muốn bấm nâng cấp luôn để mở khóa lời giải 85 câu còn lại, nhưng bấm nút lại bị đá văng sang trang `/bang-gia` làm thoát khỏi phòng thi.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Mở thẳng `BillingCheckoutModal` ngay trên `ExamStudio`, thanh toán VietQR xong PayOS tự kiểm tra mỗi 3 giây → tự động mở khóa câu 116–200 tại chỗ không cần F5 hay thoát bài; đo tăng tỷ lệ chốt đơn ngay tại Paywall trong phòng thi lên +35%.
3.
   - **Vị trí/Tính năng cụ thể:** `AccountProfileModal` — quản lý 2 thiết bị đăng nhập đồng thời (Laptop công ty + iPhone cá nhân + đôi khi mở ở máy tính nhà).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nhung đã đăng nhập ở Laptop công ty và iPhone 11; cuối tuần mở thêm trên máy tính ở nhà bị chạm giới hạn 2 thiết bị nhưng thông báo chưa hướng dẫn rõ 1 chạm cách đá máy công ty ra và vẫn giữ nguyên dữ liệu đã đồng bộ.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi thiết bị thứ 3 đăng nhập, hiển thị rõ danh sách 2 máy cũ kèm tên trình duyệt/thời gian hoạt động gần nhất và 1 nút `"Đăng xuất máy cũ & Dùng máy này ngay"` (nhấn mạnh dữ liệu học vẫn giữ nguyên 100% trên mây); giảm 80% tin nhắn hỗ trợ về lỗi "đầy 2 thiết bị".
4.
   - **Vị trí/Tính năng cụ thể:** `ExamView` — bộ đề `600–700 Bộ 2` có độ dài Part 7 (`4.304 từ`) bất thường so với `600–700 Bộ 1` (`3.552 từ`) và thiếu ghi chú số từ / độ khó thực tế trước khi làm.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi Nhung nhìn lộ trình 5 bộ đề từ `450–550` lên `600–700`, chưa có thông tin ước lượng mức độ (số từ bài đọc, tốc độ băng nghe `-4% / +0% / +3%`) ngay trên thẻ đề để chọn đúng bài hợp giờ nghỉ trưa 30–45 phút.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị badge thông số rõ trên từng thẻ đề (`Tốc độ nghe -4% · Dễ nghe`, `Part 7: ~3.100 từ`) và cân bằng lại độ dài Part 7 của `600–700 Bộ 2` về quanh ~3.500–3.600 từ trong đợt cập nhật kho đề OTA kế tiếp; giúp lộ trình tăng khó giữa 5 bộ mượt mà không bị sốc.
5.
   - **Vị trí/Tính năng cụ thể:** `ProgressView` — thiếu mục đặt **Ngày thi mục tiêu** (Countdown, VD: *"Còn 112 ngày tới ngày thi TOEIC 550+"*).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dân văn phòng ôn thi để nhảy việc rất cần thấy mốc đếm ngược ngày thi và số lượng bài/tuần cần hoàn thành để kịp deadline, hiện tại `ProgressView` mới chỉ có heatmap quá khứ và mục tiêu lượt/ngày.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tùy chọn đặt `Ngày dự kiến thi` trong `ProgressView` → tự tính `"Còn X ngày · Gợi ý 1 đề/tuần + 15 từ/ngày để kịp mục tiêu 550+"`; đo tăng tỷ lệ duy trì chuỗi học 30 ngày của người đi làm thêm +25%.

---

### U023 — Trần Minh Đức (Tài xế công nghệ · Quận Hai Bà Trưng, Hà Nội)

#### 1. Hồ sơ
- **Mã:** `U023`
- **Họ tên & Nhóm đối tượng:** Trần Minh Đức · 34 tuổi, Tài xế xe ôm công nghệ & giao hàng (Q. Hai Bà Trưng, Hà Nội)
- **Trình độ / Chức danh:** Lao động tự do mất gốc 12 năm · Trình độ **TOEIC ~150** (gần như quên hết tiếng Anh phổ thông, chỉ biết vài câu chào khách Tây quanh hồ Hoàn Kiếm)
- **Thiết bị & Bối cảnh thật:** Xiaomi Poco C40 (màn hình lớn ngoài trời nắng hay bị lóa, pin trâu) + 4G di động, chỉ tranh thủ học 5–10 phút lúc đợi đơn hàng dưới gốc cây hoặc buổi tối ở nhà.
- **Mục tiêu & Nỗi đau chính:** Muốn học giao tiếp cơ bản và từ vựng đời sống để tự tin chở khách du lịch nước ngoài quanh phố cổ và sau này dạy kèm tiếng Anh cơ bản cho con gái học lớp 3. Rất ngại ứng dụng chữ nhỏ, nhiều bước rườm rà hoặc bị nắng chiếu khó đọc.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Bấm vào link quảng cáo trên Facebook tới `/gioi-thieu` → kéo xuống đọc phần FAQ *"Mình mất gốc tiếng Anh hoàn toàn có dùng được WordNest không?"* thấy yên tâm → bấm `Bắt đầu học miễn phí` → loay hoay 3 phút tạo tài khoản Email OTP (quên mật khẩu Gmail phải mò trên máy) → chọn `Lấy lại gốc · 4 tuần` + `15 phút/ngày` → bỏ qua test 3 phút vì đang đứng ngoài đường ồn không nghe được → mở `Từ vựng` nạp bộ `Du Lịch, Giao Thông & Hỏi Đường` (`daily-03-travel-transport`) → lật được 12 thẻ lúc đợi cuốc xe → thấy một số từ như `commute`, `intersection`, `boarding pass` hơi nâng cao so với giao tiếp cơ bản, thích nhất nút nghe loa và vuốt thẻ bằng 1 ngón cái.

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Vuốt thẻ `FlashcardView` bằng 1 ngón tay cái rất tiện lúc đang ngồi chờ đơn xe.
  2. Mục FAQ trên `/gioi-thieu` có câu hỏi riêng cho người mất gốc hoàn toàn nên Đức mới dám bấm thử.
  3. Không bắt tải app nặng, mở trình duyệt lên là lưu luôn tiến độ từ hôm trước.
- **Câu nói cửa miệng / cảm xúc thật:** *"Đứng ngoài đường ồn lắm, muốn thử học vài từ giao tiếp cho khách Tây đi quanh Bờ Hồ mà vừa vô app đã bắt xác nhận mã Gmail 6 số, xong vô bộ Du lịch toàn 'intersection' với 'boarding pass', giá có mấy câu ngắn kiểu hỏi đường đi đâu, bao nhiêu tiền thì ngon!"*
- **Điểm hài lòng:** **6,0 / 10**
- **Xác suất quay lại (7 ngày):** **55%** · **Xác suất trả tiền:** **15%** (chỉ trả tiền nếu có gói học giao tiếp/mất gốc đời sống rõ rệt, còn hiện tại Đức chưa cần thi TOEIC 200 câu).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** `LoginGate` — rào cản bắt buộc Email OTP cho người lớn tuổi/lao động phổ thông ít dùng Gmail.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nhiều người lao động như Đức dùng tài khoản Google đã đăng nhập sẵn trên Android nhưng rất hiếm khi mở app Gmail để đọc OTP; trong khi nút `Đăng ký nhanh bằng Google (1 chạm)` hiện đang báo lỗi chưa kết nối, làm tỷ lệ bỏ cuộc ngay cổng vào cực cao.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ưu tiên mở hoàn chỉnh Google OAuth 1 chạm (đặc biệt hiệu quả trên điện thoại Android có sẵn Gmail) + chế độ Học thử 10 thẻ từ vựng không cần đăng ký; đo giảm tỷ lệ rơi rụng tại `LoginGate` trên Android xuống dưới 15%.
2.
   - **Vị trí/Tính năng cụ thể:** `FlashcardView` — thiết kế độ tương phản & kích thước nút cho người dùng ngoài trời nắng, thao tác 1 tay.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Màu chữ phụ (`var(--text3)`) trên nền giấy ấm `Warm Paper` khi đứng ngoài trời ánh sáng mạnh khá nhạt khó đọc phiên âm và câu ví dụ; 4 nút `Quên / Khó / Tốt / Dễ` xếp sát nhau ở đáy dễ bấm nhầm bằng 1 tay.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tăng tỷ lệ tương phản chữ phụ đạt chuẩn WCAG AA (`>= 4.5:1`), cho phép tùy chọn `Chế độ 2 nút đơn giản (Chưa nhớ / Đã nhớ)` cho người mới thay vì 4 mức phức tạp; đo giảm tỷ lệ bấm nhầm nút đánh giá trên Mobile đi 40%.
3.
   - **Vị trí/Tính năng cụ thể:** `OnboardingWizard` (Bước 2) — tình huống đang ở nơi ồn ào không nghe được câu `pt-l1..l3`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi Đức mở bài test lúc đang ngồi ngoài đường ồn ào, 3 câu đầu tiên lại là câu Nghe (`pt-l1..l3`), không có nút `"Đang ở nơi ồn — Bỏ qua 3 câu Nghe, chỉ test Từ vựng & Ngữ pháp"`, khiến Đức phải bỏ luôn cả bài test.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút nhỏ `"Đang không có tai nghe / Nơi ồn? Bỏ qua phần Nghe"` ngay ở câu `pt-l1` để chuyển thẳng sang 7 câu Đọc – Từ vựng – Ngữ pháp; đo tăng tỷ lệ hoàn thành bài test đầu vào trên Mobile ngoài trời thêm +30%.
4.
   - **Vị trí/Tính năng cụ thể:** Kho từ `CURATED_DAILY_DECKS` (`src/lib/vocab-deck-catalog.ts`) — độ khó thực tế của các bộ gắn nhãn `A1 – A2`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Bộ `Du Lịch, Giao Thông & Hỏi Đường` gắn nhãn `A1 – B1` nhưng ngay 5 từ preview đã là `destination`, `boarding pass`, `commute`, `intersection`, `check in` — quá khó so với người trình độ 150 chỉ cần từ/câu sinh tồn (`turn left`, `straight`, `how much`, `airport`, `wait a minute`).
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung 3 bộ từ **`A0–A1 Sinh tồn (30 từ/bộ)`**: *Hỏi đường & Di chuyển cơ bản*, *Chào hỏi & Con số*, *Mua bán & Giá cả* và đặt lên đầu kệ `Mất gốc & Giao tiếp`; đo tăng tỷ lệ học hết 100% bộ từ đầu tiên ở nhóm < 200 điểm lên ≥ 70%.
5.
   - **Vị trí/Tính năng cụ thể:** `/gioi-thieu` — sự trung thực về định vị sản phẩm cho người mất gốc không thi TOEIC.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Câu FAQ số 1 trả lời người mất gốc hoàn toàn bắt đầu từ mức `450–550` nghe hơi bị hẫng đối với người chỉ muốn học lại căn bản giao tiếp chứ chưa thi TOEIC ngay.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chỉnh lại câu FAQ số 1 rõ ràng hơn: *"Bắt đầu bằng lộ trình Lấy lại gốc 4 tuần (từ vựng đời sống A1–A2 + nghe chép câu ngắn + Cô My giải thích dễ hiểu), vững nền rồi mới bước sang bộ đề TOEIC 450–550"*; tạo kỳ vọng đúng ngay từ phút đầu và giảm thất vọng sau đăng ký.

---

### U024 — Phạm Thị Lan Anh (Nhân viên bán hàng điện máy · Đà Nẵng)

#### 1. Hồ sơ
- **Mã:** `U024`
- **Họ tên & Nhóm đối tượng:** Phạm Thị Lan Anh · 26 tuổi, Nhân viên bán hàng siêu thị điện máy (Đà Nẵng), có con nhỏ 2 tuổi
- **Trình độ / Chức danh:** Người đi làm mất gốc 6 năm · Trình độ **TOEIC ~230** (đã lâu không đọc tiếng Anh, trí nhớ sau sinh hay quên nhanh)
- **Thiết bị & Bối cảnh thật:** OPPO Reno8 + WiFi nhà, chỉ rảnh sau 21h30 lúc con đã ngủ say nên chỉ học được 15–20 phút trong phòng bật đèn ngủ dịu nhẹ.
- **Mục tiêu & Nỗi đau chính:** Muốn học lại tiếng Anh từ từ mỗi tối 15 phút để năm sau xin chuyển sang vị trí chăm sóc khách hàng/văn phòng giờ hành chính (không phải đứng bán ca tối cuối tuần). Hay quên từ vừa học hôm trước, dễ nản nếu thấy mình quên quá nhiều.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Đăng ký tài khoản → làm `OnboardingWizard` chọn `Lấy lại gốc · 4 tuần` + `15 phút/ngày` → làm bài test 3 phút được 4/10 → nạp bộ `Giao Tiếp Hằng Ngày` (20 từ) → vào `HomeView` thấy nhiều bảng hơi rối → bấm qua `Từ vựng` ôn 15 thẻ bằng `FlashcardView` và chơi `Wordle Từ Vựng` + `Nối Bóng Siêu Tốc` (nhớ tắt tiếng BGM để không đánh thức con) → hôm sau mở lại thấy FSRS tự nhắc đúng 6 thẻ hôm qua bấm `Khó/Quên` thấy cực kỳ ấn tượng → sang `Luyện đề` thử 10 câu `Đi chợ Tự lắp đề` chủ đề `Tài chính & Mua sắm`.

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Thuật toán nhắc ôn đúng lúc sắp quên trên `FlashcardView` rất hợp với mẹ bỉm "não cá vàng" — hôm sau mở lên chỉ cần ôn đúng mấy từ hôm qua hay quên chứ không phải học lại từ đầu.
  2. Có nút tắt nhạc nền & hiệu ứng âm thanh trong `VocabArcadeView` để chơi buổi tối cạnh con đang ngủ không bị ồn.
  3. Chủ đề `Tài chính & Mua sắm` trong `Đi chợ Tự lắp đề` và bộ từ `Mua Sắm, Giá Cả & Tiền Bạc` cực kỳ sát công việc bán hàng điện máy.
- **Câu nói cửa miệng / cảm xúc thật:** *"Con ngủ rồi mẹ mới tranh thủ học 15 phút mà thấy mấy cái từ hôm qua mình bấm Quên hôm nay app tự đẩy lên nhắc lại hay ghê! Chỉ ước có nút chỉ đường 1 phát đi thẳng vô bài 15 phút chứ đừng bày 4 bảng ở màn hình chính."*
- **Điểm hài lòng:** **7,0 / 10**
- **Xác suất quay lại (7 ngày):** **70%** · **Xác suất trả tiền:** **30%** (thích mức giá `Tự Học 149k/năm` vì chỉ hơn 12k/tháng, không xót tiền bỉm sữa).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** `VocabArcadeView` — âm thanh SFX/BGM mặc định bật sẵn khi mở game lần đầu.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi Lan Anh bấm vào `Nối Bóng Siêu Tốc` lúc 22h trong phòng con đang ngủ, nhạc nền BGM bất ngờ kêu lên phải vội bấm nút giảm âm lượng điện thoại rồi mới tìm thấy nút tắt tiếng trong game.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị công tắc nhỏ `Âm thanh: Bật/Tắt` ngay ngoài sảnh chọn 6 game của `VocabArcadeView` (trước khi vào game) và nhớ trạng thái tắt xuyên suốt cả 6 game; giảm 100% sự cố phát nhạc bất ngờ ban đêm.
2.
   - **Vị trí/Tính năng cụ thể:** `HomeView` — chiều cao Mobile `3.509px` với 4 khối xếp chồng và không có thông điệp chúc mừng khi hoàn thành mục tiêu 15 phút.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mẹ bỉm bận rộn vào học 15 phút chỉ cần cảm giác hoàn thành rõ ràng ("Hôm nay xong rồi, nghỉ ngơi thôi!"), nhưng trên `HomeView` kéo xuống vẫn thấy hàng loạt mục chưa tick của `5 bước làm quen` và `Lộ trình tuần` gây cảm giác "học hoài chưa xong".
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi đạt 100% `Mục tiêu hôm nay` (10/10 lượt), hiện 1 thẻ chúc mừng nhẹ nhàng ấm áp ở đầu `HomeView`: `"Tuyệt vời! Hôm nay bạn đã hoàn thành mục tiêu 15 phút · Chuỗi X ngày được giữ an toàn!"` và tự thu gọn các khung còn lại; đo tăng tỷ lệ giữ chuỗi 14 ngày của nhóm bận rộn thêm +25%.
3.
   - **Vị trí/Tính năng cụ thể:** `FlashcardView` — thiếu nút gắn **mẹo nhớ liên tưởng cá nhân** (ghi chú nhanh của người học) ngay khi lật thẻ.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người hay quên rất cần tự gõ vài chữ mẹo nhớ riêng (VD `discount = đít cao = giảm giá`, `refund = trả tiền lại`) ngay trên thẻ đang ôn để lần sau lật là nhớ bật ra ngay, hiện tại muốn sửa ghi chú phải thoát thẻ lật sang `WordlistView` tìm lại từ đó.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm icon cây bút nhỏ `Ghi chú mẹo nhớ` ngay mặt sau `FlashcardView` cho gõ 1 dòng lưu thẳng vào thẻ FSRS; đo tăng tỷ lệ nhớ từ sau 7 ngày thêm +18%.
4.
   - **Vị trí/Tính năng cụ thể:** Thuật ngữ chuyên môn `"FSRS v5"` trên `/gioi-thieu`, `StarterChecklistCard`, `VocabHubView` và `/bang-gia`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Lan Anh đọc thấy chữ `"sổ ôn FSRS"`, `"ôn FSRS v5"`, `"100 từ FSRS"` lặp đi lặp lại khắp nơi nhưng hoàn toàn không hiểu FSRS là viết tắt của cái gì, tưởng là một chứng chỉ tiếng Anh khác bên cạnh TOEIC!
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ở toàn bộ giao diện hướng người dùng phổ thông, thay `"FSRS"` bằng `"Sổ từ nhắc ôn thông minh"` (chỉ mở ngoặc `(thuật toán FSRS v5)` ở dòng mô tả phụ cho ai quan tâm kỹ thuật); loại bỏ hoàn toàn rào cản thuật ngữ khó hiểu cho người mất gốc.
5.
   - **Vị trí/Tính năng cụ thể:** `OnboardingWizard` — thiếu bước cho phép nhập tên xưng hô thân thiện (chỉ lấy tên đăng ký).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `HomeView` chỉ chào chung chung `Chào buổi tối` mà không gọi tên người dùng hay hỏi cách Cô My xưng hô (`chị / anh / bạn / em`), khiến cảm giác đồng hành cá nhân chưa thật ấm áp.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị `Chào buổi tối, Lan Anh` ở header `HomeView` và cho chọn cách xưng hô của Cô My (`Cô – Em` hoặc `Mình – Bạn`) trong `AccountProfileModal`; đo tăng điểm cảm xúc gắn bó với Cô My lên ≥ 8,5/10.

---

### U025 — Đinh Quang Vinh (Nhân viên kho vận · Hải Phòng)

#### 1. Hồ sơ
- **Mã:** `U025`
- **Họ tên & Nhóm đối tượng:** Đinh Quang Vinh · 33 tuổi, Nhân viên quản lý kho vận cảng (Hải Phòng)
- **Trình độ / Chức danh:** Người đi làm mất gốc 10 năm · Trình độ **TOEIC ~200** (thận trọng, từng tốn 1,2 triệu mua gói 1 năm của một app học tiếng Anh nổi tiếng nhưng bỏ xó sau 2 tuần nên cực kỳ cảnh giác trước Paywall)
- **Thiết bị & Bối cảnh thật:** PC bàn cũ ở nhà (màn hình 19 inch độ phân giải 1280×1024) + Samsung Galaxy A05, chỉ dùng vào buổi tối sau ăn cơm.
- **Mục tiêu & Nỗi đau chính:** Cần đọc hiểu chứng từ vận đơn/email kho bãi cơ bản và muốn test thật kỹ xem mình có dùng nổi app liên tục 1 tuần không trước khi móc ví dù chỉ 1 đồng. Ghét nhất kiểu "mồi chài" đăng ký rồi khóa hết mọi thứ.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Đọc rất kỹ `/gioi-thieu` → sang `/bang-gia` soi từng dòng bảng so sánh 4 gói → đọc tiếp `/chinh-sach-hoan-tien` và `/dieu-khoan` → quay về `/` tạo tài khoản bằng Email OTP → làm test 10 câu (đúng 3/10) → vào `Luyện đề` mở `WordNest TOEIC 450–550 · Bộ 1 (RC)` làm thử câu 101–120 → xem kỹ lời giải 15 câu đầu và thử 3 lượt Cô My → tới câu 116 đụng khóa Paywall → mở lại `Từ vựng` thấy trần 100 từ → sang `Nghe video` thử chép 1 đoạn ngắn `daily`.

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Bảng giá `/bang-gia` minh bạch, không giấu giá hay bắt để lại số điện thoại để nhân viên telesale gọi làm phiền cả tuần như mấy trung tâm/app cũ.
  2. Gói Free thực sự cho làm trọn 200 câu của Bộ 1 (chấm điểm được cả 200 câu) và cho xem 15 câu giải thích + 3 lượt Cô My mỗi ngày chứ không phải khóa trắng từ câu 1.
  3. Mức giá `149.000đ/năm` gói `Tự Học` hợp lý, rủi ro tài chính cực thấp so với việc từng mất 1,2 triệu trước đây.
- **Câu nói cửa miệng / cảm xúc thật:** *"Ưu điểm lớn nhất của bên này là ghi giá thẳng thắn 149k, không bắt điền số điện thoại để sale gọi réo suốt ngày! Nhưng mà đang làm câu 116 bấm xem gói cái nó nhảy phắt sang trang bảng giá làm thoát mất bài thi, với lại trên màn hình 19 inch hơi chật."*
- **Điểm hài lòng:** **7,0 / 10**
- **Xác suất quay lại (7 ngày):** **65%** · **Xác suất trả tiền:** **35%** (chắc chắn sẽ tự động mua gói `Tự Học 149k/năm` vào ngày thứ 7 nếu thấy mình vẫn mở app đều đặn và lời giải đủ dễ hiểu).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** Trang `/gioi-thieu` — Hero section & form `EarlyBirdWaitlistCard` ở cuối trang.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** App đã mở đăng ký học thật ở `/` và có bảng giá thật ở `/bang-gia`, nhưng ở cuối `/gioi-thieu` vẫn để form Waitlist (`EarlyBirdWaitlistCard`) và Hero vẫn ghi `v3.0`, khiến người kỹ tính như Vinh băn khoăn "vậy app này đã chạy chính thức chưa hay mới đang gom danh sách chờ?".
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đồng bộ phiên bản `v3.1` trên toàn bộ `/gioi-thieu` và chuyển `EarlyBirdWaitlistCard` thành khối **"Nhận bộ PDF 300 từ vựng TOEIC nền tảng miễn phí / Hỏi đáp trực tiếp"** hoặc CTA dẫn thẳng vào dùng thử; tăng niềm tin thương hiệu và giảm nghi ngại "sản phẩm chưa hoàn thiện".
2.
   - **Vị trí/Tính năng cụ thể:** Trải nghiệm Paywall câu 16+ trong `ExamStudio` (`QuickExplanationCard`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi Vinh chạm câu 116 bị khóa lời giải, hộp thông báo khóa không giải thích rõ rằng **mình vẫn có thể làm tiếp và xem đáp án đúng A/B/C/D của cả 100 câu**, mà lại có nút chuyển thẳng sang `/bang-gia` làm cảm giác bị ép mua hơi gắt.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị thông điệp tôn trọng người dùng: `"Gói Trải Nghiệm đã mở sẵn 15 câu giải chi tiết mẫu · Bạn vẫn làm & chấm điểm toàn bộ 100 câu bình thường. Nâng cấp Tự Học (149k/năm) để mở 100% lời giải 1.000 câu"` và mở `BillingCheckoutModal` dạng popup tại chỗ; giảm cảm giác bị ép bán và tăng chuyển đổi tự nguyện +25%.
3.
   - **Vị trí/Tính năng cụ thể:** `ExamStudio` trên màn hình PC vuông/nhỏ (`1280×1024`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi mở đồng thời khung đề thi bên trái và khung Cô My bên phải trên màn rộng 1280px, mỗi bên chỉ còn ~600px, bảng biểu/email 2 cột ở Part 7 bị bóp chật phải kéo thanh cuộn ngang nhẹ hoặc xuống dòng gãy vụn.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép kéo giãn ranh giới chia đôi (resizable split-pane) hoặc đặt tỷ lệ mặc định 65% Đề thi / 35% Cô My trên màn hình `1024px–1366px` kèm nút 1 chạm ẩn khung Cô My khi đang đọc Part 7; đảm bảo đọc Part 7 thoải mái trên 100% màn hình PC phổ thông.
4.
   - **Vị trí/Tính năng cụ thể:** Trang `/bang-gia` — làm rõ gói `Tự Học 149k/năm` KHÔNG tự động gia hạn trừ tiền thẻ.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người từng "dính đòn" mua app bị tự động gia hạn trừ tiền năm thứ 2 như Vinh rất sợ mua gói năm bị trừ tiền ngầm, dù WordNest thanh toán bằng VietQR thủ công hoàn toàn không thể trừ tự động nhưng `/bang-gia` chưa nhấn mạnh ưu điểm cực lớn này.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm dòng cam kết đậm ngay dưới nút VietQR ở `/bang-gia` và `BillingCheckoutModal`: **"Thanh toán 1 lần qua VietQR — KHÔNG lưu thẻ, KHÔNG bao giờ tự động gia hạn trừ tiền ngầm"**; đo tăng tỷ lệ bấm tạo mã VietQR ở người dùng 28–40 tuổi thêm +20%.
5.
   - **Vị trí/Tính năng cụ thể:** `AccountProfileModal` — xem lịch sử giao dịch & ngày hết hạn gói + nút xuất biên lai điện tử.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người cẩn thận trước khi chuyển tiền luôn tìm xem chỗ nào trong tài khoản sẽ lưu lại hóa đơn/ngày hết hạn để đối chiếu nếu cần hoàn tiền trong 7 ngày.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị sẵn mục `"Lịch sử đơn hàng & Cam kết hoàn tiền 7 ngày"` (có email hỗ trợ + mã đơn hàng để đối soát trong 1 chạm) ngay trong tab Gói cước của `AccountProfileModal`; tăng độ an tâm khi thanh toán lần đầu.

---

### U026 — Nguyễn Thanh Tâm (Điều dưỡng phòng khám tư · Biên Hòa, Đồng Nai)

#### 1. Hồ sơ
- **Mã:** `U026`
- **Họ tên & Nhóm đối tượng:** Nguyễn Thanh Tâm · 28 tuổi, Điều dưỡng phòng khám đa khoa tư nhân (Biên Hòa, Đồng Nai)
- **Trình độ / Chức danh:** Người đi làm mất gốc 5 năm · Trình độ **TOEIC ~300** (vốn từ cơ bản còn chút ít từ thời cao đẳng nhưng nghe Part 3–4 và đọc Part 7 rất chậm)
- **Thiết bị & Bối cảnh thật:** iPhone 13 (dùng lúc nghỉ ca) + iPad cũ (học buổi tối ở nhà), WiFi ổn định, có thu nhập riêng và sẵn sàng đầu tư học nghiêm túc.
- **Mục tiêu & Nỗi đau chính:** Muốn thi đạt TOEIC 500–550 trong 3 tháng để nộp hồ sơ ứng tuyển vào bệnh viện quốc tế có chế độ tốt hơn. Ngại nhất là tự học ở nhà gặp câu sai không có ai giải thích cặn kẽ nên dễ hiểu sai kiến thức.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Vào `/gioi-thieu` trên iPad → đăng ký Email OTP → làm bài test đầu vào 10 câu (đúng 5/10: Nghe 1/3, Từ vựng 2/4, Ngữ pháp 2/3) → chọn `TOEIC 550+ · 6 tuần` + `30 phút/ngày` → vào `Luyện đề` mở `WordNest TOEIC 450–550 · Bộ 1 (RC)` bấm `Ôn nhanh trước khi thi`, học 15 câu Part 5 và dùng hết 3 lượt Cô My → cực kỳ ưng cách Cô My giải thích câu 114 (`confirm your dental checkup appointment`) và trả lời nối tiếp Lượt 2 → mở tiếp `450–550 Bộ 1 (LC)` nghe câu 1–15 → kiểm tra `/bang-gia` tính mua `Gia Sư Pro 149k/3 tháng` đúng khớp kế hoạch thi 3 tháng.

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Gói `Gia Sư Pro 149.000đ/3 tháng` khớp trọn vẹn kế hoạch 3 tháng ôn thi của Tâm, có 600 lượt hỏi Cô My/tháng mà không cần tự cài đặt kỹ thuật gì cả.
  2. Lượt 2+ hỏi nối tiếp Cô My rất tự nhiên, hỏi thêm *"Thế câu này đổi sang quá khứ thì viết sao cô?"* cô trả lời thẳng trọng tâm trong 3 câu ngắn, không lặp lại bài giải dài dòng.
  3. Đề mẫu có nhiều tình huống phòng khám/bệnh nhân (như câu 110 bãi đỗ xe phòng khám `behind the clinic`, câu 114 `dental checkup appointment`) tạo cảm giác rất gần gũi.
- **Câu nói cửa miệng / cảm xúc thật:** *"Cô My giảng nghe êm tai mà nhớ mạch câu hỏi hay thiệt, giống như thuê gia sư riêng có 50 ngàn một tháng vậy! Chỉ tiếc lúc test đầu vào xong không thấy chấm chữa 10 câu đó để biết mình nghe sai khúc nào."*
- **Điểm hài lòng:** **8,0 / 10**
- **Xác suất quay lại (7 ngày):** **80%** · **Xác suất trả tiền:** **50%** (rất sẵn sàng mua `Gia Sư Pro 149k/3 tháng` ngay tuần này).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** `OnboardingWizard` (Bước 3) — thiếu bảng xem lại đáp án 10 câu test đầu vào (đặc biệt 3 câu Listening `pt-l1..pt-l3`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Tâm làm phần Nghe đầu vào chỉ đúng 1/3 nhưng không thể xem lại kịch bản (`audioScript`) và `explanationVi` của 2 câu nghe sai (như bẫy đồng âm `launch / lunch` ở `pt-l3`), bỏ phí 1 cơ hội học cực đắt giá ngay phút thứ 3.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị accordion `"Xem lại 10 câu vừa làm & Bẫy bạn đã gặp"` ngay trong kết quả Bước 3 (hiện `audioScript`, nút nghe lại, đáp án đúng và `explanationVi`); đo ≥ 65% người làm test bấm xem lại và tăng tỷ lệ hoàn tất onboarding lên ≥ 90%.
2.
   - **Vị trí/Tính năng cụ thể:** `HomeView` — bảng `Lịch sử bài làm` / tiếp tục ngay đề đang làm dở (`Resume last exam`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Tối qua Tâm làm dở đến câu 25 của `450–550 Bộ 1 (RC)` trên iPad; trưa nay mở iPhone 13 vào `HomeView` phải bấm vào tab `Luyện đề` → tìm đúng bộ đề → chọn lại `Reading (RC)` mới vào tiếp được câu 25.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đặt 1 thẻ gọn `"Tiếp tục bài đang làm dở: TOEIC 450–550 RC (25/100 câu) →"` ngay trên đầu `HomeView` (đồng bộ mốc câu hiện tại qua tài khoản giữa iPad và iPhone); rút thời gian quay lại đúng câu đang làm xuống chỉ 1 chạm (2 giây).
3.
   - **Vị trí/Tính năng cụ thể:** `ExamStudio` — nút `Báo lỗi câu hỏi` (`QuestionReportModal`) chưa tách rõ giữa "Báo lỗi đề" và "Hỏi Cô My chỗ chưa hiểu".
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người mới đôi khi tưởng nút báo lỗi là nơi gửi thắc mắc bài tập cho giáo viên xem, trong khi thực tế cần bấm sang Cô My để có câu trả lời ngay trong 2 giây.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đặt nhãn rõ ràng trong `QuestionReportModal`: `"Gặp lỗi chính tả/đáp án? Báo đội ngũ biên tập sửa ngay (Nếu muốn hỏi cách giải, hãy hỏi Cô My để nhận trả lời trong 3 giây)"` kèm 1 nút chuyển sang Cô My; giảm 50% báo lỗi nhầm do người dùng muốn hỏi bài.
4.
   - **Vị trí/Tính năng cụ thể:** `ProgressView` — tính năng `handlePracticePart` khi bấm vào Part yếu (VD Part 3 Listening hoặc Part 7 Reading).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Tâm xem bảng 7 Part thấy Part 3 yếu nhất, bấm nút `Luyện ngay` nhưng app chỉ đá sang tab `Luyện đề` kèm dòng toast chung chung, Tâm vẫn không biết bấm đề nào để luyện riêng Part 3.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi bấm luyện Part 3 từ `ProgressView`, tự động mở `ExamStudio` của đề phù hợp nhảy thẳng đến câu 32 (đầu Part 3) ở chế độ `Luyện lẻ Part 3`; đo tăng tỷ lệ luyện trúng điểm yếu sau khi xem `ProgressView` lên ≥ 60%.
5.
   - **Vị trí/Tính năng cụ thể:** `AccountProfileModal` — hiển thị hạn mức Cô My & giọng `Aoede` còn lại.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện tại phải mở vào sâu `AccountProfileModal` mới biết tháng này còn bao nhiêu lượt `Aoede` và bao nhiêu lượt Cô My tổng; khi đang ngồi trong `TutorDrawerPanel` không nhìn thấy số lượt còn lại nên hơi thấp thỏm.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị pill nhỏ thanh lịch góc trên `TutorDrawerPanel`: VD `Cô My: 2/3 lượt hôm nay` (Free) hoặc `Aoede: 184/200` (Pro) để người học chủ động phân bổ lượt hỏi; giảm 100% cảm giác bị hụt hẫng bất ngờ khi chạm hạn mức.

---

### U027 — Bùi Hữu Nghĩa (Thợ sửa điện lạnh · TP. Vinh, Nghệ An)

#### 1. Hồ sơ
- **Mã:** `U027`
- **Họ tên & Nhóm đối tượng:** Bùi Hữu Nghĩa · 36 tuổi, Thợ sửa điều hòa – điện lạnh tự do (TP. Vinh, Nghệ An)
- **Trình độ / Chức danh:** Người đi làm trung niên mất gốc 15 năm · Trình độ **TOEIC ~150** (gần như học lại từ con số 0 tròn trĩnh)
- **Thiết bị & Bối cảnh thật:** Samsung Galaxy A12 cài sẵn cỡ chữ hệ thống phóng to 130% (vì mắt bắt đầu hơi mỏi khi nhìn chữ nhỏ), dùng WiFi ở nhà lúc 20h30 sau giờ cơm tối.
- **Mục tiêu & Nỗi đau chính:** Muốn học đọc mấy chữ tiếng Anh cơ bản trên bảng mã lỗi máy lạnh inverter và biết chút từ vựng giao tiếp để tối kèm con trai học lớp 5 khỏi bị con cười "bố không biết đọc". Rất dễ bị ngợp bởi giao diện hiện đại nhiều nút nhỏ và chữ tiếng Anh chen giữa nút bấm.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Con gái lớn cài shortcut `app.wordnest.vn` lên màn hình điện thoại cho bố → mở lên thấy `SplashIntro` rồi `LoginGate` (con gái phải tạo hộ tài khoản OTP) → tự bấm `OnboardingWizard` chọn `Lấy lại gốc · 4 tuần` + `15 phút/ngày` → thử nghe test đầu vào nhưng câu chữ chạy nhanh quá nên bấm `Bỏ qua bài test →` → vào `HomeView` với cỡ chữ hệ thống phóng to 130% thấy vài nhãn trong `StarterChecklistCard` bị cắt mất nửa chữ và nút `Mở bộ từ sẵn` rất bé → mở `Từ vựng` lật 10 thẻ bộ `Giao Tiếp Hằng Ngày`, bấm nghe loa từng chữ rồi đọc nhẩm theo.

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Nền màu giấy hơi vàng dịu (`Warm Paper`) nhìn rất giống trang sách, đỡ chói mắt hơn mấy web trắng tinh.
  2. Có loa đọc đi đọc lại từng từ vựng trên thẻ giúp Nghĩa tập phát âm chuẩn trước khi đọc cho con nghe.
  3. Tiêu đề chính tiếng Việt lịch sự, không có quảng cáo nhấp nháy bậy bạ gây bấm nhầm virus.
- **Câu nói cửa miệng / cảm xúc thật:** *"Mắt chú kém phải chỉnh chữ điện thoại to lên, vô mấy cái ô 5 bước làm quen chữ nó cứ bị cắt cụt đuôi chấm chấm, với lại mấy chữ 'FSRS', 'Onboarding', 'Recall', 'Shadowing' chú đọc không hiểu nó là nút gì luôn!"*
- **Điểm hài lòng:** **5,5 / 10**
- **Xác suất quay lại (7 ngày):** **50%** (chủ yếu vào nghe đọc thẻ từ vựng 10 phút/tối) · **Xác suất trả tiền:** **10%** (chưa có nhu cầu thi TOEIC, chỉ học miễn phí để biết thêm từ vựng cơ bản).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** Khả năng tương thích cỡ chữ phóng to (Font Scaling 125–150%) trên Mobile — `StarterChecklistCard` (`truncate`), thanh 4 phân khu `VocabHubView`, và nút `ExamView`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi người dùng 35+ tuổi bật cỡ chữ lớn trên Android, các dòng có `truncate` bị cắt cụt mất nghĩa chính, các nút cao `17px–25px` bị chữ phình ra sát mép rất khó đọc và dễ chạm nhầm sang dòng kế bên.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Loại bỏ `truncate` trên các nhãn hướng dẫn quan trọng (cho phép xuống 2 dòng tự nhiên `line-clamp-2`), dùng đơn vị tương đối và `min-h-[44px]` cho nút hành động trên Mobile; kiểm thử đạt 0 lỗi tràn/cắt chữ ở mức phóng to chữ 130% trên Android.
2.
   - **Vị trí/Tính năng cụ thể:** Việt hóa triệt để các nhãn nút còn pha tiếng Anh kỹ thuật (`Recall`, `Shadowing`, `FSRS`, `Streak Freeze`, `Listening (LC)`, `Reading (RC)`).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người mất gốc lớn tuổi thấy chữ `Recall` trong `WordlistView` hay `Shadowing` trong `Nghe video` không dám bấm vì không biết bấm vào có làm hỏng/xóa bài không.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đổi toàn bộ nhãn nút chính sang tiếng Việt trong sáng dễ hiểu: `Recall` → `Che nghĩa tự nhớ`, `Shadowing` → `Đọc nhại theo giọng chuẩn`, `LC / RC` → `Bài Nghe (LC)` / `Bài Đọc (RC)`, `FSRS` → `Sổ từ nhắc ôn`; đo tăng tỷ lệ bấm khám phá tính năng của người dùng > 30 tuổi lên +45%.
3.
   - **Vị trí/Tính năng cụ thể:** `FlashcardView` — thiếu tùy chọn hiển thị phiên âm gợi ý dễ đọc & cỡ chữ to riêng cho mặt thẻ.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Chữ câu ví dụ và phiên âm IPA trên thẻ khá nhỏ; người chưa từng học bảng phiên âm quốc tế nhìn `/ˈhez.ɪ.teɪt/` hay `/əˈpriː.ʃi.eɪt/` không biết ghép âm kiểu gì.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tùy chọn `Chữ to dễ đọc` trong cài đặt thẻ lật và hiện nút `Đọc từng âm chậm (0.65x)` ngay cạnh loa thường để người lớn tuổi bắt chước trực tiếp bằng tai; đo tăng tỷ lệ hoàn tất 10 thẻ/ngày ở nhóm mất gốc > 30 tuổi lên ≥ 70%.
4.
   - **Vị trí/Tính năng cụ thể:** `WordlistView` — chế độ tìm kiếm từ và `AddWordView` (thêm 1 từ gặp ngoài đời thực như `cooling`, `filter`, `error` để học).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nghĩa muốn gõ mấy chữ trên điều khiển điều hòa (`swing`, `fan`, `mode`, `sleep`) vào để lưu học, nhưng khi gõ sai 1 chữ cái (VD `fliter` thay vì `filter`) ở `AddWordView`, hệ thống không gợi ý sửa lỗi chính tả từ gần đúng.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung gợi ý từ gần đúng (`Có phải bạn muốn tìm: filter?`) khi tra/thêm từ ở `AddWordView` và `CommandPalette`; giảm 70% trường hợp tra không ra từ do gõ sai chính tả ở người mới.
5.
   - **Vị trí/Tính năng cụ thể:** `QuickHelpModal` — thiếu hướng dẫn ngắn dạng 3 hình minh họa cho người ít rành công nghệ.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nghĩa mở `Trợ giúp nhanh` đọc chữ thấy dài, khó hình dung nút nào nằm ở góc nào trên màn hình điện thoại.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Rút gọn `QuickHelpModal` thành 4 thẻ trực quan có icon khớp chính xác 4 tab dưới đáy (`Hôm nay`, `Từ vựng`, `Luyện đề`, `Nghe video`), mỗi thẻ đúng 1 câu hướng dẫn; giảm tỷ lệ cần nhờ người thân chỉ lại cách bấm sau ngày 1 xuống < 10%.

---

### U028 — Huỳnh Thị Mỹ Lệ (Công nhân may mặc KCX Tân Thuận · TP.HCM)

#### 1. Hồ sơ
- **Mã:** `U028`
- **Họ tên & Nhóm đối tượng:** Huỳnh Thị Mỹ Lệ · 27 tuổi, Công nhân may mặc tại Khu chế xuất Tân Thuận (Q.7, TP.HCM, quê Bến Tre)
- **Trình độ / Chức danh:** Công nhân mất gốc 8 năm · Trình độ **TOEIC ~170** (nghỉ học sau lớp 12 đi làm công ty ngay, chỉ nhớ mặt vài chữ màu sắc và kích cỡ `S/M/L`, `check`, `quality`)
- **Thiết bị & Bối cảnh thật:** Vivo Y02s (RAM 3GB) + gói 4G tiết kiệm dung lượng (2GB/ngày), ở trọ cùng 2 bạn công nhân, hay đeo tai nghe học lúc 21h–21h30 sau giờ tăng ca.
- **Mục tiêu & Nỗi đau chính:** Công ty may xuất khẩu sắp tuyển nhân viên QC kiểm hàng & trợ lý xưởng nội bộ yêu cầu biết đọc tài liệu tiếng Anh cơ bản. Rất tiết kiệm tiền và data 4G, sợ nhất app tốn mạng hoặc bắt đóng tiền sớm.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Vào `app.wordnest.vn` từ link bạn đồng nghiệp gửi → chờ `SplashIntro` → đăng ký Email OTP → chọn `Lấy lại gốc · 4 tuần` + `15 phút/ngày` → làm test đầu vào được 2/10 (ngại nhất mấy câu dài `pt-v2..v4`) → mở `Từ vựng` nạp 20 từ starter + bộ `Đời Sống & Sinh Hoạt Hằng Ngày` (50 từ) → thử lật thẻ và chơi `Ghép Chữ Kho Báu` (`WordScrambleGame`) → mở `Nghe video` thấy nhúng YouTube nên hơi ngại tốn 4G, nhiều ảnh bìa tải chậm → mở thử `Luyện đề` xem `450–550 Bộ 1 (RC)` câu 101–110, rất thích cô My đọc giải thích tiếng Việt.

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Trò chơi `Ghép Chữ Kho Báu` giúp Lệ nhớ cách viết đúng chính tả từng chữ cái rất vui, bớt mệt sau ca tăng ca.
  2. Học miễn phí vẫn được dùng Sổ từ, 6 trò chơi, 1 bộ đề mẫu và 3 lượt Cô My mỗi ngày chứ không bị chặn sạch.
  3. Giọng Cô My nhẹ nhàng, gần gũi, tạo cảm giác được động viên học tiếp dù mình đã bỏ học 8 năm.
- **Câu nói cửa miệng / cảm xúc thật:** *"Tăng ca về mệt rã rời mà mở app lên thấy bảng nhiệm vụ dài 4 khúc với toàn chữ TOEIC 450–990 hơi bị khớp, may mà có cái trò Ghép Chữ với Cô My dễ thương nên em ráng học mỗi tối 15 phút."*
- **Điểm hài lòng:** **6,0 / 10**
- **Xác suất quay lại (7 ngày):** **55%** · **Xác suất trả tiền:** **10%** (lương công nhân phải gửi về quê nên rất đắn đo, chỉ cân nhắc `Tự Học 149k/năm` sau khi đã học miễn phí vững ít nhất 1 tháng).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** `DictationView` & `DictationPlayerStudio` — tiêu tốn dung lượng 4G khi phát video YouTube.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Học sinh/công nhân dùng gói 4G giới hạn 2GB/ngày rất ngại bấm vào tab `Nghe video` vì sợ tải video YouTube độ phân giải cao nhanh hết lưu lượng; trong khi mục tiêu chính chỉ là nghe âm thanh câu nói + nhìn phụ đề.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tùy chọn `Chế độ Tiết kiệm 4G (Chỉ tải khung nhỏ 240p/Audio)` trong `DictationPlayerStudio` và ghi chú ước lượng dung lượng (`~3MB/bài`) cho người dùng yên tâm; đo tăng tỷ lệ bấm học tab `Nghe video` trên mạng 4G thêm +35%.
2.
   - **Vị trí/Tính năng cụ thể:** `ExamView` — hiển thị 4 bộ đề bị khóa (`600–700 Bộ 1 & 2`, `750–850`, `850–990`) chiếm phần lớn diện tích màn hình Mobile của người Free.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mới mở tab `Luyện đề` trên màn hình điện thoại, Lệ thấy tới 4/5 bộ đề có ổ khóa hiện rõ, tạo tâm lý "app này toàn khóa phải mua mới học được", quên mất mình vẫn còn nguyên 300 câu `Đi chợ Tự lắp đề` và 200 câu `450–550 Bộ 1` miễn phí.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ghim nổi bật ở đầu `ExamView` khu vực `"Đang mở miễn phí cho bạn: Bộ 450–550 (200 câu) + Đi chợ Tự lắp đề"` với màu xanh ấm tích cực, đặt 4 bộ đề nâng cao vào nhóm bên dưới mang nhãn `"Chặng tiếp theo khi vững nền 550+"`; giảm 50% cảm giác bị "ngợp ổ khóa" ở người dùng Free.
3.
   - **Vị trí/Tính năng cụ thể:** `VocabHubView` — giới hạn 100 từ FSRS gói Free khi nạp thêm từ trong lúc chơi game/đọc đề.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Lệ không thấy thanh đếm mình đã lưu bao nhiêu trên 100 từ cho đến khi bị báo đầy đột ngột lúc đang bấm lưu 1 từ hay ở `Đi chợ`.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiện thanh nhỏ gọn `Sổ từ: 70/100 (Gói Trải Nghiệm)` trên đầu tab `Từ vựng` kèm gợi ý thông minh `"Xóa từ đã thuộc vững để nhường chỗ hoặc nâng cấp Tự Học 149k/năm không giới hạn"`; loại bỏ hoàn toàn cảm giác bị chặn bất ngờ.
4.
   - **Vị trí/Tính năng cụ thể:** `OnboardingWizard` (Bước 1 & 2) — thiếu lời giải thích rõ ràng về **trình độ A1/A2/B1 (CEFR)** cho người không quen thuật ngữ châu Âu.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Màn hình kết quả Bước 3 hiện chữ lớn `Trình độ ước tính: A1` hay `A2`, nhưng với người nghỉ học lâu năm như Lệ, `A1` hay `A2` không gợi lên hình dung cụ thể bằng `"Mất gốc cơ bản (tương đương ~200 điểm TOEIC)"`.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Luôn kèm diễn giải tiếng Việt bình dân bên cạnh mã CEFR (VD: `A1 — Mất gốc căn bản (~150–300 TOEIC) · Hiểu từ đơn quen thuộc`); giúp 100% người mới hiểu ngay trình độ của mình sau test 3 phút.
5.
   - **Vị trí/Tính năng cụ thể:** `WordScrambleGame` (`Ghép Chữ Kho Báu`) — hỗ trợ gợi ý phát âm trước khi ghép chữ cho người mất gốc.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi ghép các chữ cái xáo trộn của từ hơi dài (8–10 chữ cái), người mới không nhớ thứ tự chữ cái nhưng nếu nghe được loa đọc âm tiết của từ đó sẽ tự đoán vần ghép ra được.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đặt nút loa phát âm to rõ ngay phía trên các ô ghép chữ trong `WordScrambleGame` (tự động đọc 1 lần khi sang từ mới nếu không tắt tiếng); đo tăng tỷ lệ ghép đúng không cần bỏ qua ở nhóm mất gốc thêm +30%.

---

### U029 — Tạ Hoàng Sơn (Nhân viên kinh doanh VLXD · Thanh Hóa)

#### 1. Hồ sơ
- **Mã:** `U029`
- **Họ tên & Nhóm đối tượng:** Tạ Hoàng Sơn · 30 tuổi, Nhân viên kinh doanh vật liệu xây dựng (TP. Thanh Hóa)
- **Trình độ / Chức danh:** Người đi làm mất gốc 8 năm · Trình độ **TOEIC ~280** (giao tiếp tiếng Việt lanh lẹ, nhưng cứ đụng tài liệu/email tiếng Anh của đối tác nhập khẩu là phải nhờ người dịch)
- **Thiết bị & Bối cảnh thật:** Laptop Dell Latitude cũ (màn 14") + Samsung Galaxy S20 FE, hay đi công tác huyện/tỉnh sóng 4G yếu trên xe khách, thường mở Dark Mode học lúc 22h ở khách sạn.
- **Mục tiêu & Nỗi đau chính:** Sếp gợi ý nếu tự đọc hiểu báo giá & thi được TOEIC 500+ sẽ giao mảng làm việc với nhà cung cấp nước ngoài, hoa hồng cao gấp đôi. Cần app chạy mượt cả lúc đi tỉnh mạng chập chờn và học tập trung thẳng vào chủ đề Xây dựng – Mua bán – Văn phòng.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Đăng ký tài khoản trên Laptop → bật Dark Mode → làm bài test 10 câu (đúng 5/10) → vào `Luyện đề` → cực kỳ thích `Đi chợ Tự lắp đề` chọn 3 chủ đề `Xây dựng & Kỹ thuật`, `Tài chính & Mua sắm`, `Nghề nghiệp & Văn phòng` lắp đề 15 câu làm liên tục 3 đề (thấy hệ thống chống lặp câu đã làm nhờ `custom-bank-history.ts` rất thông minh) → tối lên xe đi tỉnh mở Samsung S20 FE lật thẻ khi mạng mất kết nối tạm thời (`OfflineStatusBanner` hiện lên và tự đồng bộ lại lúc về khách sạn) → vào xem bảng giá gói `Tự Học 149k/năm` (cho phép lắp tới 30 câu/lần ở Đi chợ).

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. `Đi chợ Tự lắp đề` có đủ bộ 3 chủ đề đúng nghề của Sơn (`Xây dựng`, `Tài chính & Mua sắm`, `Văn phòng`) và tự động không lặp lại câu cũ vừa làm.
  2. Có `OfflineStatusBanner` và hàng đợi đồng bộ offline (`offline-sync-queue.ts`) nên đi công tác qua đoạn đèo mất sóng vẫn lật tiếp được thẻ đã tải mà không văng lỗi.
  3. Dark Mode đồng bộ toàn app rất đẹp, ngồi trong phòng khách sạn tối bật học không bị chói.
- **Câu nói cửa miệng / cảm xúc thật:** *"Cái Đi chợ Tự lắp đề chọn đúng chủ đề Xây dựng với Tài chính làm không bị trùng câu cũ đúng đỉnh! Chỉ có điều mấy câu Đi chợ toàn Part 5 câu đơn, giá có thêm vài đoạn email báo giá ngắn Part 7 để quen mắt thì quá tuyệt."*
- **Điểm hài lòng:** **7,5 / 10**
- **Xác suất quay lại (7 ngày):** **75%** · **Xác suất trả tiền:** **40%** (sẵn sàng mua `Tự Học 149k/năm` hoặc `Gia Sư Pro 149k/3 tháng` bằng VietQR ngay tuần tới sau chuyến công tác).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** Ngân hàng `Đi chợ Tự lắp đề` (`custom-question-bank.ts`) — hiện có 0 câu Part 7 (79,7% là Part 5, 14% Part 6, 6,3% Mini-Listening).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi làm quen 30–45 câu đơn Part 5 chủ đề Xây dựng & Tài chính, Sơn muốn nâng cấp sang đọc các email/thông báo báo giá ngắn 2–3 câu hỏi (Mini-Part 7) theo đúng chủ đề đó nhưng `Đi chợ` hoàn toàn chưa có Part 7.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung thêm tối thiểu 12 đoạn đọc ngắn Mini-Part 7 (2–3 câu hỏi/đoạn, mỗi chủ đề 2 đoạn ~30 câu) vào `custom-question-bank.ts` cho mức `450–550` và `600–700`; đo tăng tỷ lệ quay lại dùng `Đi chợ` tuần thứ 2 thêm +30%.
2.
   - **Vị trí/Tính năng cụ thể:** `OfflineStatusBanner` & chế độ học offline cho `Đi chợ` / `FlashcardView` khi đi công tác mất mạng.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi xe chạy vào vùng mất sóng 30 phút, thẻ lật đã tải sẵn dùng được nhưng bấm sang tạo 1 bài `Đi chợ Tự lắp đề` mới (dù ngân hàng 300 câu nằm ngay trong bundle client!) đôi khi vẫn thấy vòng quay chờ hoặc lo lắng không biết nộp bài có lưu không.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép chạy trọn vẹn `Đi chợ Tự lắp đề` (lắp bài, làm bài, xem lời giải tĩnh) hoàn toàn offline ngay trên trình duyệt và tự đẩy kết quả vào `offline-sync-queue.ts` kèm badge `"Sẵn sàng học offline"`; đo tăng số phiên học thành công trong điều kiện mạng yếu lên ≥ 90%.
3.
   - **Vị trí/Tính năng cụ thể:** `ExamWarmupModal` (`Ôn nhanh trước khi thi`) trong `Đi chợ Tự lắp đề` — thời gian hiển thị khi người dùng đã quen từ.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Các từ vựng trong `ExamWarmupModal` rất hay nhưng chưa đánh dấu từ nào **đã nằm sẵn trong Sổ từ của mình rồi**, nên ở lần lắp đề thứ 2–3 Sơn vẫn thấy hiện nút lưu giống từ mới tinh.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiện nhãn xanh nhạt `Đã có trong Sổ từ` cho những từ đã lưu (lọc riêng nút `Lưu X từ chưa có` thay vì bấm từng từ); tiết kiệm 50% thao tác thừa khi dùng `Ôn nhanh trước khi thi` từ lần thứ 2 trở đi.
4.
   - **Vị trí/Tính năng cụ thể:** `ExamStudio` — tính năng tô sáng (`Highlight 4 màu`) trên nền Dark Mode.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi Sơn dùng `Floating Selection Toolbar` tô sáng từ khóa trên đề lúc bật Dark Mode, một số màu highlight sáng (như vàng chanh/xanh nhạt) hơi chói và làm giảm độ tương phản của chữ màu sáng bên trên, hơi khó đọc ban đêm.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tinh chỉnh bộ 4 màu highlight riêng cho `[data-theme="dark"]` (dùng nền bán trong suốt độ bão hòa thấp `rgba(..., 0.28)` giữ nguyên độ sắc nét của chữ trắng/kem); đạt chuẩn tương phản ≥ 4.5:1 cho cả 4 màu highlight ở Dark Mode.
5.
   - **Vị trí/Tính năng cụ thể:** `HomeView` — thiếu nút truy cập nhanh trực tiếp vào `Đi chợ Tự lắp đề` trên nửa trên màn hình Mobile.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dù `HomeView.tsx` có sẵn hàm `openMarketBuilder()` để mở thẳng shelf `builder`, nhưng trên Mobile nút dẫn sang `Đi chợ` nằm tận phía dưới sau 4 khối hướng dẫn (`scrollH: 3.509px`), khiến Sơn lần nào cũng phải tự bấm tab `Luyện đề` → chuyển sang sub-tab `Đi chợ Tự lắp đề`.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đặt 2 nút lối tắt nhỏ gọn ngay trên vùng đầu `HomeView`: `Ôn thẻ ngay` và `Đi chợ 10 câu (5p)` để người bận rộn vào thẳng bài chỉ trong 1 chạm; đo tăng lượng truy cập `Đi chợ Tự lắp đề` từ `HomeView` thêm +40%.

---

### U030 — Dương Thị Thu Hà (Lễ tân khách sạn 2 sao phố cổ · Hà Nội)

#### 1. Hồ sơ
- **Mã:** `U030`
- **Họ tên & Nhóm đối tượng:** Dương Thị Thu Hà · 25 tuổi, Lễ tân khách sạn 2 sao khu phố cổ Hoàn Kiếm (Hà Nội)
- **Trình độ / Chức danh:** Người đi làm mất gốc 5 năm · Trình độ **TOEIC ~350** (giao tiếp cơ bản check-in/check-out với khách Tây khá tự nhiên nhưng hay sai ngữ pháp, đọc email đặt phòng dài bị sót chi tiết và chưa từng thi TOEIC)
- **Thiết bị & Bối cảnh thật:** iPhone X cũ hơi chai pin (dùng trên đường đi làm) + PC quầy lễ tân lúc trực ca đêm vắng khách (01h–04h sáng), WiFi khách sạn mạnh.
- **Mục tiêu & Nỗi đau chính:** Muốn lấy bằng TOEIC 550–600 trong 2 tháng để ứng tuyển sang khách sạn 4 sao lương thưởng + service charge gần gấp đôi. Rất cần làm quen nhịp thi thật 200 câu, sửa các lỗi bẫy chi tiết ngày/giờ/địa điểm ở Part 7 và luyện phát âm tự nhiên hơn.

#### 2. Hành trình đã trải nghiệm thật trên WordNest v3.1.0
Vào `/` trên PC quầy lễ tân ca đêm → đăng ký tài khoản bằng Email OTP → làm `OnboardingWizard` chọn `TOEIC 550+ · 6 tuần` + `45 phút/ngày` → làm bài test đầu vào được 7/10 → vào `Luyện đề` làm thử trọn vẹn `WordNest TOEIC 450–550 · Bộ 1 (RC)` (chế độ `Thi thử (mock)`, làm xong trong 68 phút đúng 64/100 câu) → nộp bài xem dự báo điểm TOEIC ở `ProgressView` → rất muốn xem giải thích 36 câu mình làm sai ở Part 6 và Part 7 (đặc biệt các câu bẫy ngày tháng như câu 157 hạn RSVP 10/10 vs tiệc 17/10, câu 162 chuyển đồ 23/8 vs mở văn phòng 25/8) nhưng bị khóa từ câu 116 → dùng 3 lượt Cô My hỏi 3 câu Part 7 thấy cô chỉ trích dẫn cực nét → quyết định mở `BillingCheckoutModal` để cân nhắc gói `Gia Sư Pro 59k/tháng` hoặc `149k/3 tháng`.

#### 3. Cảm nhận chân thực
- **3 điểm thích nhất:**
  1. Trải nghiệm `Thi thử (mock)` 100 câu Reading trên PC cực kỳ chuyên nghiệp: đề LaTeX sạch đẹp, có gạch bỏ phương án sai, gắn cờ câu phân vân, đồng hồ đếm ngược, đúng cảm giác đi thi thật.
  2. Nội dung đề `450–550 Bộ 1` rất hiện đại, thực tế (tuyển lễ tân khách sạn Pinecrest Inn câu 158–160, đặt bàn nhà hàng câu 122, nhắn tin Slack/chat công việc câu 153–154).
  3. Bảng phân tích 7 Part TOEIC trong `ProgressView` chỉ rõ Hà mạnh Part 5 nhưng yếu Part 7 đoạn đôi/bẫy ngày tháng — rất đáng tiền.
- **Câu nói cửa miệng / cảm xúc thật:** *"Trực ca đêm làm full 100 câu Reading sướng tay thực sự, đề sạch đẹp không bị mờ chữ như mấy web lậu! Nhưng mà làm sai 36 câu chủ yếu ở Part 6–7 mà gói Free chỉ mở lời giải 15 câu đầu toàn nằm ở Part 5, em chưa kịp xem thử lời giải Part 7 nó chi tiết cỡ nào trước khi quét QR."*
- **Điểm hài lòng:** **8,0 / 10**
- **Xác suất quay lại (7 ngày):** **85%** · **Xác suất trả tiền:** **50%** (rất sẵn sàng quét VietQR mua `Gia Sư Pro 59k/tháng` hoặc `149k/3 tháng` ngay trong ca đêm nếu xem được vài câu mẫu lời giải Part 6–7 thấy xứng đáng).

#### 4. 5 điều app cần cải thiện
1.
   - **Vị trí/Tính năng cụ thể:** Quy tắc mở khóa 15 câu lời giải gói Free ở `WordNest TOEIC 450–550 · Bộ 1` (hiện khóa cứng câu 16–100 / 116–200).
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi Hà nỗ lực làm trọn 100 câu trong 68 phút, toàn bộ 36 câu sai của Hà đa số rơi vào Part 6 (131–146) và Part 7 (147–200) — nhưng 15 câu mở miễn phí lại nằm sạch ở câu 101–115 (Part 5 mà Hà làm đúng gần hết!), khiến người học vừa mất công làm cả đề mà chẳng xem được lời giải của mấy câu mình sai nhất.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép người dùng gói Free **tự chọn mở khóa lời giải bất kỳ 15 câu nào mình muốn** (VD bấm `Dùng 1/15 lượt xem giải mẫu` vào đúng câu Part 6–7 làm sai) thay vì khóa cố định 15 câu đầu tiên; đo tăng tỷ lệ chốt đơn nâng cấp sau khi nộp bài thi thử đầu tiên lên +40%.
2.
   - **Vị trí/Tính năng cụ thể:** `ExamStudio` (chế độ xem lại sau khi nộp bài `Thi thử`) — bộ lọc nhanh `"Chỉ xem các câu làm sai / gắn cờ"`.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi xem lại bài 100 câu vừa nộp, Hà phải kéo qua cả 64 câu đã làm đúng để nhặt 36 câu sai ra chữa, mất thời gian và dễ bỏ sót câu đã gắn cờ phân vân.
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm 3 chip lọc ngay đầu bảng câu hỏi sau khi nộp bài: `Tất cả (100)` · `Làm sai (36)` · `Đã gắn cờ (12)` để chữa lỗi tập trung trong 15 phút; giảm 50% thời gian rà soát sau khi nộp đề Full Test.
3.
   - **Vị trí/Tính năng cụ thể:** Lời giải Part 7 trong `toeic-ai-450-t1-rc.json` (VD câu 147–200) — chưa highlight ngược vị trí `evidenceQuote` lên đoạn văn đọc hiểu bên trái.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi xem lời giải câu 157 hay 162, thẻ `QuickExplanationCard` chỉ trích một đoạn tiếng Anh ngắn trong khung giải thích; người học vẫn phải tự dò mắt lại đoạn văn dài 200 từ xem câu dẫn chứng đó nằm ở đoạn 1, 2 hay 3 để rút kinh nghiệm kỹ năng đọc lướt (skimming/scanning).
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi mở lời giải 1 câu Part 7, tự động cuộn mượt và tô sáng màu xanh nhạt đúng câu `evidenceQuote` trực tiếp trên đoạn văn gốc trong `WordPaperEditor`; đo tăng tốc độ đọc hiểu dẫn chứng Part 7 lên gấp 2 lần và nâng mạnh cảm nhận "đáng tiền" của gói trả phí.
4.
   - **Vị trí/Tính năng cụ thể:** `OnboardingWizard` (Bước 3) — nhận diện người đã có nền 350 (được 7/10 bài test) và đề xuất mục tiêu thực tế.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hà được 7/10 ở bài test đầu vào nhưng ở Bước 3 hệ thống vẫn hiển thị chung các bộ từ starter chưa phân biệt rõ phần nào Hà đã vững (giao tiếp cơ bản) và phần nào cần tập trung (ngữ pháp câu dài & đọc hiểu Part 7).
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tinh chỉnh `adviceVi` ở `evaluatePlacementResult` chỉ đích danh kỹ năng thấp nhất trong 3 thanh điểm (`Nghe / Từ vựng / Ngữ pháp`) và gắn 1 nút đi thẳng tới bài luyện đúng kỹ năng yếu đó ngay khi bấm `Lưu lộ trình & Bắt đầu`; đo tăng tỷ lệ tương tác sâu phiên đầu tiên thêm +25%.
5.
   - **Vị trí/Tính năng cụ thể:** Quyền lợi `Thẻ Chứng Nhận Khoe Điểm HD` (`ShareableResultCardModal`) giữa gói Free và gói Pro.
   - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi Hà thi thử xong 100 câu RC rất tự hào về kết quả đầu tiên trên PC ca đêm, muốn tải thẻ thành tích về lưu kỷ niệm tiến bộ từng tuần nhưng chưa thấy rõ sự khác biệt giữa bản Free và bản HD của Pro, đồng thời nút tải trên iPhone X hơi thấp (30px).
   - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép người Free tải 1 thẻ tiến độ chuẩn để chia sẻ lan tỏa tự nhiên (có watermark nhỏ `wordnest.vn` giúp marketing 0đ), còn gói Pro mở thêm mẫu khung Chứng Nhận Cao Cấp + xuất báo cáo chi tiết 7 Part PDF; nâng chiều cao nút lên `40px` trên Mobile và đo tăng lượng chia sẻ tự nhiên (organic referral) từ người học.
