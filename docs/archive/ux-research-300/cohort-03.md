# Báo Cáo Thực Nghiệm Người Dùng — Cohort 3 (`U061–U090`)
## Nhóm đối tượng: 30 Sinh viên năm 2–3 Đại học tập trung Từ vựng & Game hóa (WordNest v3.1.0)

> **Phạm vi thực địa:** Trải nghiệm trực tiếp trên **WordNest v3.1.0** (`COMMERCIAL_BUILD=true`, `NEXT_PUBLIC_SHOW_IELTS=false`), xoay quanh trung tâm `Từ vựng` (`VocabHubView`: 4 tab `Ôn hôm nay` · `Bộ từ có sẵn` · `Sổ từ của tôi` · `Luyện nhanh` + `Thêm từ mới`), thuật toán lật thẻ `FlashcardView` (FSRS v5), kho `VocabDeckLibrary` (44 bộ / ~2.200 từ + giới hạn 100 từ Free), `WordlistView` & `VocabMindMap`, cùng 6 mini-game trong `VocabArcadeView` (`Wordle Học Thuật`, `Match Rush 60s`, `Xếp Chữ Phá Đảo`, `Đấu Trùm RPG`, `Gỡ Bom Từ Vựng`, `Không Chiến 2.0`), đối chiếu thực chiến với Anki, Quizlet, MochiMochi, Duolingo và Memrise.

---

## Bảng Tổng Hợp Cohort 3 (`U061–U090`)

| Chỉ số thực nghiệm | Kết quả Cohort 3 (n = 30) | Ghi chú phân tích nhanh |
|---|---|---|
| **Điểm hài lòng trung bình** | **7.77 / 10** *(dao động 7.0 – 8.5)* | Nhóm mê game hóa & học trực quan chấm cao (8.0–8.5); nhóm hardcore Anki/Quizlet khắt khe hơn (7.0–7.5). |
| **Xác suất quay lại (D7 Retention dự kiến)** | **82.9%** *(dao động 75% – 90%)* | Giữ chân tốt nhờ FSRS v5 + 6 mini-game hoạt hình 60fps, nhưng bị tụt nhịp khi đụng trần 100 từ Free hoặc mất đồng bộ điểm game giữa laptop và điện thoại. |
| **Xác suất sẵn sàng trả tiền (WTP)** | **49.3%** *(dao động 25% – 65%)* | Gói **Tự Học 149.000đ/năm** (~12.400đ/tháng) cực kỳ vừa túi sinh viên so với Quizlet Plus/MochiMochi, nhưng luồng chạm trần 100 từ báo sai toast và không mở thẳng `BillingCheckoutModal` khiến rớt chuyển đổi đáng tiếc. |
| **Top 3 điểm được khen nhiều nhất** | 1. **6 mini-game 2D hoạt hình 60fps** (`Match Rush 60s`, `Đấu Trùm RPG`, `Không Chiến 2.0`, `Gỡ Bom`…) có cảm giác "chơi thật" vượt xa trắc nghiệm nhàm chán ở Quizlet.<br>2. **Kho 44 bộ từ biên tập sẵn (~2.200 từ)** có sẵn IPA, nghĩa sát ngữ cảnh TOEIC/đời sống, ví dụ chuẩn và nút `+15 từ` chống ngợp.<br>3. **Trải nghiệm học thẻ FSRS v5 + `Sơ đồ tư duy XMind` + `Che nghĩa tự ôn`** hội tụ đủ phương pháp khoa học (Active Recall + Spaced Repetition) trong cùng một tab, kèm tự động tra từ ở `Thêm từ mới` và chống nhảy dấu Unikey. | 27/30 sinh viên khen hệ thống mini-game và bộ từ `+15 từ` tiết kiệm rất nhiều thời gian tự gõ thẻ như Anki/Quizlet. |
| **Top 3 điểm gây nản / rời bỏ nhất** | 1. **Trần 100 từ FSRS gói Free thiếu minh bạch & lỗi toast báo nhầm:** Không có thanh đếm `X/100 từ`; khi đủ 100 từ bấm nạp thêm ở `VocabDeckLibrary`, toast lỗi 100 từ bị ghi đè ngay lập tức bởi thông báo sai `"Toàn bộ từ trong ... đã có sẵn trong sổ của bạn"`, lại không có nút mở thẳng bảng thanh toán.<br>2. **Đứt gãy giữa Game/Luyện nhanh và hệ thống FSRS/Đa thiết bị:** Điểm cao, XP, cấp bậc (`Lv.X`), Sao (`?/18`) và Nhiệm vụ ngày của 5/6 game chỉ lưu `localStorage` (mất sạch khi đổi từ laptop sang điện thoại), chơi game/Quiz/Chính tả không tick hoàn thành Nhiệm vụ từ vựng ở `Hôm nay` (`markDailyMissionDone`), và sai trong game không cộng `srsLapses` để gắn nhãn `Hay quên`.<br>3. **Thiếu thao tác chuẩn cho người học nghiêm túc & Mobile 375–390px:** `Ôn hôm nay` mở mặc định `Tất cả` thay vì `Đến hạn`, thiếu nút `Hoàn tác (Undo)` khi vuốt/chấm nhầm, `Đấu Trường Game` bị giấu sâu 3 lần chạm (`Từ vựng → Luyện → Trò chơi`), chữ trên canvas `Wordle`/`Đấu Trùm RPG` thu nhỏ khó đọc trên điện thoại, và 8 bộ `IELTS Academic` + Boss 5 `Bạch Tuộc IELTS 9.0` vẫn lọt trong bản Wave 1 TOEIC-First. | 25/30 sinh viên gặp ít nhất 1 trong 3 rào cản này ngay trong buổi trải nghiệm đầu tiên. |

---

### U061
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U061` — Nguyễn Minh Khôi (Sinh viên năm 3, nhóm Hardcore Anki/FSRS)
   - **Trình độ/Chức danh:** SV năm 3 Khoa Khoa học & Kỹ thuật Máy tính — ĐH Bách Khoa TP.HCM (TOEIC hiện tại ~680, mục tiêu 800+ để nộp chuẩn đầu ra & thực tập kỹ sư)
   - **Thiết bị & Bối cảnh thật:** MacBook Air M2 (Chrome, 1440×900) ở phòng trọ Thủ Đức + Google Pixel 7 (4G khi đi xe buýt số 8 lên cơ sở Lý Thường Kiệt); đã dùng Anki Desktop + AnkiDroid hơn 1,5 năm, quen phím tắt tốc độ cao.
   - **Mục tiêu & Nỗi đau chính:** Cần nạp nhanh 600–800 từ TOEIC 750–900 theo FSRS chuẩn xác, lật thẻ bằng bàn phím nhanh như Anki mà không phải tự cào CSV hay chỉnh CSS thẻ. Sợ nhất việc bấm nhầm mức đánh giá làm hỏng lịch ôn FSRS và mất công nạp lại bộ thẻ cũ từ Anki.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào tab `Từ vựng` (`VocabHubView`) → `Bộ từ có sẵn` (`VocabDeckLibrary`), nạp `TOEIC Cao Cấp (750 – 850)` (50 từ) và `TOEIC Chinh Phục 900+` (50 từ) → chạm mốc 100 từ Free.
   - Chuyển sang `Ôn hôm nay` (`FlashcardView`), dùng bàn phím `Space` lật thẻ, `S` nghe phát âm, `1/2/3/4` đánh giá FSRS, thử chuyển chiều `Việt → Anh` và bộ lọc `Đến hạn`.
   - Mở `Sổ từ của tôi` (`WordlistView`) và `Thêm từ mới` (`AddWordView`) để thử nhập 40 từ sẵn có từ file xuất Anki.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Có thuật toán **FSRS v5** thật sự với chỉ số xác suất nhớ `FSRS · XX%` ngay mặt sau thẻ và cơ chế tự chèn lại thẻ `Quên` sau 3 thẻ (`requeueForgottenCard`); (2) Có sẵn các bộ `TOEIC 750+` và `TOEIC 900+` chất lượng tốt, đỡ tốn 2 tiếng tự soạn deck như trên Anki; (3) Hỗ trợ phím tắt `Space`, `S`, `1/2/3/4` và nút xáo trộn (`Shuffle`) phản hồi rất nhanh trên MacBook.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Ơ, tab tên là 'Ôn hôm nay' mà bấm vô nó lại load hết 100 từ kể cả mấy từ vừa mới ôn xong luôn hả? Với lại lỡ tay nhấn nhầm phím 4 (Dễ) lúc chưa kịp nghĩ mà không có Ctrl+Z để hoàn tác là cay lắm nha!"*
   - **Điểm hài lòng:** `7.5/10` | **Xác suất quay lại:** `82%` | **Xác suất trả tiền:** `45%` *(gói Tự Học 149k/năm rẻ, nhưng chỉ bỏ tiền nếu có Undo FSRS và nhập được deck từ Anki/CSV để không phải bỏ 500 từ cũ).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Bộ lọc mặc định `modeFilter` trong `FlashcardView.tsx` (tab `Ôn hôm nay`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `FlashcardView` khởi tạo `modeFilter = 'all'` thay vì `'srs'` (`Đến hạn`). Dù trên tiêu đề `VocabHubView` báo rõ "28 thẻ đến hạn ôn hôm nay", khi vào tab `Ôn hôm nay` người học lại phải ôn trộn cả 100 thẻ (gồm cả thẻ mới lẫn thẻ hẹn 5 ngày sau), phá vỡ kỷ luật ôn đúng lịch FSRS.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Mặc định khởi tạo `modeFilter = 'srs'` khi `dueCount > 0` (chỉ fallback sang `'new'` hoặc `'all'` nếu `dueCount === 0`) và hiển thị số lượng thẻ ngay trên từng pill lọc (`Đến hạn (28)`, `Từ mới (15)`). Đo hiệu quả: tỷ lệ hoàn thành 100% thẻ đến hạn/ngày tăng ≥ 25% và giảm số lần bấm đổi filter đầu phiên xuống dưới 10%.
   2. **Vị trí/Tính năng cụ thể:** Thanh đánh giá 4 mức (`Quên / Khó / Tốt / Dễ`) và điều hướng `ChevronLeft` trong `FlashcardView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi bấm nhanh phím `1–4` hoặc vuốt nhầm trên màn hình, `handleRate` ghi đè ngay lịch FSRS và nhảy thẻ sau 120ms mà không có nút `Hoàn tác` (`Ctrl+Z`). Bấm mũi tên trái `←` chỉ quay lại xem thẻ cũ chứ không khôi phục trạng thái `srsInterval/srsStability` trước khi bấm nhầm.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lưu stack undo 5 bước gần nhất của phiên (snapshot `WordItem` + `index` + `sessionIds`), thêm nút icon `Hoàn tác (Z)` ở góc thanh tiến độ và hỗ trợ phím `Z` / `Ctrl+Z`. Đo hiệu quả: 100% thao tác bấm nhầm được khôi phục nguyên vẹn lịch FSRS trong 1 chạm, tỷ lệ lỗi rating báo cáo giảm về 0.
   3. **Vị trí/Tính năng cụ thể:** Dòng gợi ý phím tắt ở đáy `FlashcardView.tsx` (`Space lật · S phát âm`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở mặt trước ghi `Space lật · S phát âm`, nhưng khi lật mặt sau hiện 4 nút `Quên / Khó / Tốt / Dễ` thì dòng gợi ý biến mất và trên 4 nút không đánh số `[1] [2] [3] [4]`, khiến người dùng desktop không biết có sẵn phím tắt `1–4` trừ khi tự mò.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị badge nhỏ `1`, `2`, `3`, `4` ở góc trên trái của 4 nút đánh giá trên Desktop (`hidden sm:inline`), và ẩn hẳn dòng `Space lật · S phát âm` trên thiết bị cảm ứng (`hidden sm:inline`). Đo hiệu quả: tỷ lệ người dùng Desktop sử dụng phím tắt `1–4` đạt ≥ 45% sau tuần đầu.
   4. **Vị trí/Tính năng cụ thể:** Khu vực nhập hàng loạt trong `AddWordView.tsx` (nút `Thêm từ mới`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện chỉ hỗ trợ dán từng dòng kiểu `từ | nghĩa`, không nhận file `.csv`, `.tsv` (Tab-separated từ Anki/Quizlet) hay bộ thẻ `.apkg`, khiến sinh viên đã có kho từ cũ phải mất công tìm-thay-thế ký tự phân tách thủ công.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nâng cấp `parseBulkLine` tự nhận diện cả dấu Tab (`\t`), dấu `;` và thêm nút `Nhập file CSV / Anki (.txt, .csv)` kèm bản xem trước 5 dòng đầu trước khi nạp. Đo hiệu quả: thời gian chuyển kho 100 từ từ Anki/Quizlet sang WordNest giảm từ >15 phút xuống <30 giây.
   5. **Vị trí/Tính năng cụ thể:** Hộp chọn thư mục & nút thao tác nhanh trên thẻ trong `FlashcardView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Đang ôn thẻ gặp một từ có nghĩa tiếng Việt quá rộng hoặc muốn bổ sung ghi chú ngữ cảnh công nghệ/TOEIC của riêng mình, người dùng không có nút `Sửa thẻ` hay `Tạm hoãn (Suspend)` ngay trên mặt thẻ mà phải thoát sang `Sổ từ của tôi` gõ tìm lại từ đó.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm menu 3 chấm nhỏ ở góc trên trái mặt sau thẻ gồm `Sửa nhanh thẻ` (mở `EditWordModal` tại chỗ) và `Tạm ẩn thẻ này (Đã thuộc hẳn)`. Đo hiệu quả: giảm số bước từ 6 thao tác xuống 2 thao tác, tăng tỷ lệ người học tùy biến ghi chú cá nhân lên ≥ 20%.

---

### U062
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U062` — Trần Thảo Vy (Sinh viên năm 2, nhóm Fan MochiMochi & Duolingo)
   - **Trình độ/Chức danh:** SV năm 2 ngành Marketing — ĐH Kinh tế Quốc dân (NEU) Hà Nội (mức A2+ lên B1, mục tiêu TOEIC 650+ để vào CLB tiếng Anh & đi thực tập sớm)
   - **Thiết bị & Bối cảnh thật:** iPhone 14 Pro (màn 393×852, 4G VinaPhone), chuyên học tranh thủ 20 phút mỗi sáng trên tuyến xe buýt 32 từ Cầu Giấy sang Trần Đại Nghĩa và 15 phút buổi tối trên giường.
   - **Mục tiêu & Nỗi đau chính:** Rất cần cảm giác vui, nhiều màu sắc, có streak & thông báo rõ ràng như MochiMochi/Duolingo để không bị buồn ngủ trên xe buýt. Nỗi đau lớn nhất là học một hồi thấy khô khan hoặc gặp lỗi khó hiểu làm tụt mood là đóng app luôn.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở `Từ vựng` (`VocabHubView`) trên iPhone, nhìn thanh 4 tab `Ôn thẻ · Bộ sẵn · Sổ từ · Luyện`.
   - Vào `Bộ sẵn` (`VocabDeckLibrary`), nạp trọn 2 bộ 50 từ (`TOEIC Nền Tảng` + `Mua Sắm, Giá Cả & Tiền Bạc`) rồi định nạp tiếp `+15 từ` bộ `Ăn Uống` thì đụng trần 100 từ Free.
   - Vào `Luyện` → phải chuyển tiếp từ `Trắc nghiệm` sang `Trò chơi` (`VocabArcadeView`), chơi 3 ván `Match Rush 60s` và `Gỡ Bom Từ Vựng` để hoàn thành nhiệm vụ, sau đó quay về tab `Hôm nay` (`HomeView`) xem nhiệm vụ ngày.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) `Match Rush 60s` trên iPhone chuyển sang dạng 2 cột nút bấm to, nảy tay, màu kẹo ngọt rất đã và không bị bé tí như canvas; (2) Có nút `+15 từ` trong `Bộ từ có sẵn` giúp người dễ ngợp như mình không phải nuốt một lúc 50 từ; (3) Có chế độ `Vuốt trái / Vuốt phải` trên `Flashcard` khá giống cảm giác quẹt Tinder.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Ủa gì kỳ vậy trời? Mình bấm nạp thêm bộ Ăn uống mà nó báo 'Toàn bộ từ đã có sẵn trong sổ' trong khi mình chưa hề nạp bộ này bao giờ! Xong chơi game tận 15 phút mà về trang Hôm nay nhiệm vụ từ vựng vẫn chưa tick xanh luôn!"*
   - **Điểm hài lòng:** `8.0/10` | **Xác suất quay lại:** `88%` | **Xác suất trả tiền:** `60%` *(149k/năm rẻ bằng 1/3 gói MochiMochi, sẵn sàng quét VietQR ngay nếu lúc đụng trần 100 từ hiện nút nâng cấp rõ ràng).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Luồng báo lỗi chạm trần 100 từ Free trong `VocabDeckLibrary.tsx` (`handleImportDeck`) và `vocabSlice.ts` (`importCuratedDeck`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi tài khoản Free đã đủ 100 từ và bấm `+15 từ` hoặc `Nạp 50 từ`, `importCuratedDeck` trả về `{ added: 0 }` và bắn toast đỏ, nhưng ngay tích tắc sau `VocabDeckLibrary` rơi vào nhánh `else` và ghi đè bằng toast sai sự thật: `"Toàn bộ từ trong ... đã có sẵn trong sổ của bạn"`. Người dùng tưởng app bị lỗi dữ liệu và không hề thấy nút nâng cấp.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung cờ `blockedByPlanLimit: true` trong kết quả trả về của `importCuratedDeck`; khi `blockedByPlanLimit === true`, tuyệt đối không bắn toast "đã có sẵn" mà mở luôn một thanh/modal nhắc nhẹ `Bạn đã dùng 100/100 từ Free` kèm nút 1 chạm `Mở khóa không giới hạn — 149k/năm` (mở `BillingCheckoutModal`). Đo hiệu quả: tỷ lệ chuyển đổi nâng cấp từ điểm chạm 100 từ tăng ≥ 3 lần, 0 phản ánh lỗi thông báo sai.
   2. **Vị trí/Tính năng cụ thể:** Thanh 4 tab con trong `VocabHubView.tsx` trên Mobile (`390px`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Badge đếm số thẻ đến hạn trên `Ôn thẻ` và tổng số từ trên `Sổ từ` đang gắn class `hidden sm:inline`, nên trên iPhone hoàn toàn biến mất. Người học mở app trên xe buýt không biết ngay mình đang nợ bao nhiêu thẻ ôn mà phải đọc dòng chữ nhỏ phía trên.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị badge số nhỏ gọn (dạng pill đỏ/xanh `18`) ngay cạnh icon trên Mobile cho tab `Ôn thẻ` khi `dueCount > 0`. Đo hiệu quả: tăng tỷ lệ bấm thẳng vào `Ôn thẻ` trong 5 giây đầu mở tab Từ vựng trên Mobile lên ≥ 30%.
   3. **Vị trí/Tính năng cụ thể:** Điều hướng vào `Đấu Trường Game` từ `VocabHubView.tsx` (`Luyện nhanh` mặc định `Trắc nghiệm`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** 6 mini-game là tính năng "gây nghiện" nhất với sinh viên, nhưng lại bị chôn sau 3 lần chạm (`Từ vựng → Luyện → Trò chơi`), trong khi `Luyện nhanh` luôn mở mặc định `Trắc nghiệm`. Nhiều bạn mới dùng cả tuần không biết app có hẳn 6 game đồ họa xịn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đưa `Trò chơi` lên thành 1 tab ngang hàng hoặc đổi mặc định/thêm thẻ lối tắt nổi bật `Đấu Trường 6 Game` ngay đầu `VocabHubView` & `HomeView` (hiển thị tiến độ `Nhiệm vụ Game 0/3`). Đo hiệu quả: tỷ lệ người dùng mới chơi ít nhất 1 mini-game trong ngày đầu tăng từ ~20% lên ≥ 60%.
   4. **Vị trí/Tính năng cụ thể:** Liên kết hoàn thành nhiệm vụ giữa `VocabArcadeView.tsx` (`recordSpellingResult`) và `HomeView` (`Daily Missions`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong `vocabSlice.ts`, chỉ `reviewWordSrs` (Flashcard) gọi `markDailyMissionDone('vocab')`, còn `recordSpellingResult` (dùng bởi cả 6 game, `QuizView` và `SpellingView`) không gọi. Chơi liền 3 ván `Match Rush 60s` ôn đúng 40 từ cá nhân nhưng về `Hôm nay` nhiệm vụ từ vựng vẫn trắng tinh, gây hụt hẫng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự động gọi `markDailyMissionDone('vocab')` khi người học trả lời đúng ≥ 10 từ cá nhân trong Arcade/Quiz/Spelling trong ngày, kèm thông báo toast `"Đã hoàn thành nhiệm vụ Từ vựng hôm nay!"`. Đo hiệu quả: tỷ lệ hoàn thành đủ 3 nhiệm vụ ngày trên `HomeView` tăng ≥ 20%.
   5. **Vị trí/Tính năng cụ thể:** Thao tác vuốt trái/phải (`framer-motion` drag) trong `FlashcardView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Thẻ cho phép kéo ngang sau khi lật (`drag={flipped ? 'x' : false}`), nhưng lúc kéo không có tem màu hoặc chữ nổi `TỐT ✓` (xanh bên phải) / `QUÊN ↺` (đỏ bên trái) nghiêng theo góc kéo, cũng không có hướng dẫn rằng vuốt được. Trên xe buýt rung lắc dễ trượt tay mà không biết thẻ sắp chấm mức nào.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm hiệu ứng xoay nhẹ (`rotate`) và nhãn dấu mộc bán trong suốt `QUÊN` (trái) / `TỐT` (phải) tăng độ đậm theo `offset.x` vượt 40px, kèm dòng gợi ý nhỏ ở lần học đầu tiên. Đo hiệu quả: tỷ lệ người dùng Mobile dùng cử chỉ vuốt một tay đạt ≥ 50% và giảm tỷ lệ chấm nhầm khi đang di chuyển.

---

### U063
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U063` — Lê Hoàng Phúc (Sinh viên năm 3, nhóm Chuyển từ Quizlet Plus)
   - **Trình độ/Chức danh:** SV năm 3 ngành Logistics & Quản lý Chuỗi cung ứng — ĐH Giao thông Vận tải TP.HCM (TOEIC 520, mục tiêu 700 để thực tập công ty forwarder)
   - **Thiết bị & Bối cảnh thật:** Laptop Asus Vivobook Windows 11 (1366×768) + Samsung Galaxy A54 (5G); từng dùng Quizlet 2 năm nhưng bỏ vì Quizlet khóa chế độ Learn/Test đòi gần 800k/năm.
   - **Mục tiêu & Nỗi đau chính:** Cần học từ vựng chuyên ngành Logistics/Văn phòng/Tài chính trong TOEIC và chuyển được 300 từ tự soạn từ Quizlet sang. Nỗi đau là hay bị loãng vì nạp cả bộ 50 từ trong đó 20 từ đã thuộc từ cấp 3 rồi, tốn slot Free 100 từ vô ích.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào `Bộ từ có sẵn` (`VocabDeckLibrary`), bấm `Xem 50 từ` của bộ `TOEIC Nền Tảng (450 – 550)` và `TOEIC Trung Cấp (600 – 700)`.
   - Nạp 2 bộ xong bị chạm trần 100 từ; vào `Sổ từ của tôi` (`WordlistView`) → tab `Thư mục`, thử xóa 1 thư mục với hy vọng giải phóng 50 slot để nạp bộ `Văn Phòng & Hành Chính`, nhưng phát hiện xóa thư mục chỉ xóa vỏ thư mục, 50 từ vẫn nằm nguyên trong `Tất cả`.
   - Thử dán bảng từ xuất từ Quizlet (ngăn cách bằng Tab) vào `Thêm từ mới` (`AddWordView`) nhưng báo sai định dạng.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Mức giá gói `Tự Học 149k/năm` rẻ hơn Quizlet Plus tới 5 lần mà lại có FSRS v5 và đủ chế độ ôn; (2) Trong `Bộ từ có sẵn`, bấm `Xem 50 từ` nghe thử được phát âm từng từ và thấy rõ nhãn `Đã có` cho từ bị trùng; (3) `WordlistView` có thanh 3 màu `Mới / Đang ôn / Đã thuộc` bấm lọc trực tiếp cực trực quan.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Trời ơi, mình xóa nguyên cái thư mục 50 từ để chừa chỗ nạp bộ mới mà 50 từ đó vẫn nằm lỳ trong Sổ từ, phải ngồi bấm thùng rác từng từ một muốn rụng ngón tay luôn!"*
   - **Điểm hài lòng:** `7.2/10` | **Xác suất quay lại:** `78%` | **Xác suất trả tiền:** `55%` *(rất muốn mua gói 149k/năm thay Quizlet, nhưng cần có nhập từ Quizlet và xóa hàng loạt để quản lý sổ từ gọn gàng).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Khung mở rộng `Xem 50 từ` và nút `+15 từ` trong `VocabDeckLibrary.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi mở danh sách 50 từ của một bộ, sinh viên thấy có ~15–20 từ quá dễ (như `confirm`, `memo`, `budget`), nhưng không thể bỏ chọn chúng trước khi nạp. Nút `+15 từ` luôn cắt cứng 15 từ đầu tiên, gây lãng phí thời gian ôn và ăn mòn hạn mức 100 từ Free.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm ô checkbox cạnh từng từ trong khung preview `Xem 50 từ` (mặc định chọn tất cả từ chưa có) kèm nút `Nạp các từ đã chọn (N)` để người học bỏ tích các từ đã biết trước khi đưa vào FSRS. Đo hiệu quả: giảm ≥ 35% số từ bị người dùng bấm `Dễ` ngay lần đầu hoặc xóa sau khi nạp.
   2. **Vị trí/Tính năng cụ thể:** Hộp thoại xác nhận xóa thư mục (`deletingFolder`) trong `WordlistView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Xóa một thư mục hiện chỉ gỡ nhãn `folderIds` chứ không cho tùy chọn xóa luôn các từ chỉ thuộc thư mục đó. Người dùng Free muốn đổi bộ từ học thử bị kẹt ở mốc 100/100 từ vì không có cách xóa nhanh 50 từ cũ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trong `ConfirmDialog` xóa thư mục, thêm 2 lựa chọn radio: `(1) Chỉ xóa thư mục, giữ lại từ` (mặc định) và `(2) Xóa thư mục kèm X từ chỉ nằm trong thư mục này (đưa vào Thùng rác)`. Đo hiệu quả: rút ngắn thao tác dọn 50 từ từ 50 lần bấm xuống còn 2 lần bấm.
   3. **Vị trí/Tính năng cụ thể:** Thanh hiển thị dung lượng Sổ từ Free trên `VocabHubView.tsx` và `VocabDeckLibrary.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hoàn toàn không có chỉ báo hạn mức `X / 100 từ Free` ở đầu trang. Người dùng nạp 2 bộ 50 từ xong mới bất ngờ bị chặn (lại còn dính toast báo nhầm), tạo cảm giác "bị úp sọt".
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Với tài khoản `free`, hiển thị thanh tiến độ nhỏ gọn `Sổ từ Free: 75/100 từ` ngay header `VocabDeckLibrary` (đổi màu cam từ 80% trở lên) kèm link `Mở không giới hạn`. Đo hiệu quả: giảm 100% cảm giác bất ngờ khi đụng trần và tăng tỷ lệ xem bảng giá chủ động lên ≥ 18%.
   4. **Vị trí/Tính năng cụ thể:** Danh sách từ vựng (`Danh sách`) trong `WordlistView.tsx` (cả bảng Desktop và card Mobile).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Không có chế độ chọn nhiều từ (`Multi-select checkbox`) để xóa hàng loạt, tạm ẩn hàng loạt (`Suspend`), hay chuyển nhiều từ sang thư mục mới cùng lúc. Hiện chỉ có `Thêm nhiều từ` từ bên trong từng thư mục.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm cột checkbox chọn từng từ / chọn cả trang (30 từ) và thanh tác vụ nổi phía dưới (`Gán thư mục`, `Tạm ẩn`, `Xóa vào thùng rác`). Đo hiệu quả: giảm 80% thời gian dọn dẹp và phân loại sổ từ cho người dùng có >100 từ.
   5. **Vị trí/Tính năng cụ thể:** Khung `Thêm hàng loạt` trong `AddWordView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Quizlet mặc định xuất định dạng `word[TAB]definition`, nhưng `parseBulkLine` hiện yêu cầu người dùng ngăn cách bằng dấu `|` hoặc `-`, khiến thao tác dán trực tiếp từ Quizlet báo lỗi `"Chưa có dòng nào đúng định dạng"`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hỗ trợ nhận diện tự động ký tự Tab (`\t`) và hiển thị nhãn rõ ràng `"Hỗ trợ dán trực tiếp từ Quizlet / Excel (Tab) hoặc dạng từ | nghĩa"`. Đo hiệu quả: tỷ lệ nhập thành công lần đầu ở khu vực Bulk Add tăng lên ≥ 90%.

---

### U064
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U064` — Phạm Ngọc Hân (Sinh viên năm 2, nhóm Visual Learner / Thiết kế)
   - **Trình độ/Chức danh:** SV năm 2 ngành Thiết kế Đồ họa — ĐH Kiến trúc Đà Nẵng (tiếng Anh B1, hay đọc tutorial thiết kế và cần TOEIC 600)
   - **Thiết bị & Bối cảnh thật:** iPad Air M1 (Safari ngang 1180×820) khi học ở thư viện trường + iPhone 13 (390×844) buổi tối; nghiện dùng XMind và Notion để vẽ bản đồ kiến thức bằng màu sắc.
   - **Mục tiêu & Nỗi đau chính:** Nhớ từ bằng hình ảnh, màu sắc và mạng lưới liên kết ngữ nghĩa chứ không thể nhìn danh sách chữ dài ngoằng. Nỗi đau là các app từ vựng khác toàn chữ đen nền trắng, nhìn 10 phút là chán.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở `Sổ từ của tôi` (`WordlistView`) → bật chế độ `Sơ đồ tư duy` (`VocabMindMap` chạy trên `XMindCanvas`), thử đủ 3 kiểu gom `Thư mục`, `Loại từ`, `Độ thuộc` và bấm `Che nghĩa` + xuất ảnh PNG trên iPad lẫn iPhone.
   - Chuyển sang `Ôn hôm nay` (`FlashcardView`) xem hiệu ứng lật 3D `framer-motion` trên cả chế độ Sáng (`Warm Paper`) và Tối (`Dark Mode`).
   - Dạo quanh 6 tấm poster bìa game trong `Đấu Trường Game` (`VocabArcadeView`) và chơi thử `Xếp Chữ Phá Đảo` (`WordScrambleGame`).
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Bảng màu Warm Paper kết hợp với 6 bìa game vẽ tay 2D trong `VocabArcadeView` nhìn cực kỳ có gu, không bị "rẻ tiền" như nhiều app học tiếng Anh trong nước; (2) Có hẳn `Sơ đồ tư duy XMind` ngay trong `Sổ từ của tôi`, xuất được ảnh PNG và bấm vào nhánh nào là đọc phát âm ngay; (3) Hiệu ứng lật thẻ 3D mượt mắt, thoáng đãng, không nhồi nhét rác lên mặt trước thẻ.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Cái sơ đồ tư duy nhìn xịn xò thiệt luôn, mà sao nó chỉ chia theo Thư mục với Danh từ/Động từ chứ không nối mấy từ cùng gốc hay đồng nghĩa với nhau? Trên iPhone nút dấu trừ thu gọn nhánh bé xíu bấm trượt hoài à!"*
   - **Điểm hài lòng:** `8.2/10` | **Xác suất quay lại:** `85%` | **Xác suất trả tiền:** `50%` *(rất thích thẩm mỹ và MindMap của app, sẵn sàng nâng cấp Tự Học 149k/năm nếu MindMap thực sự giúp học từ theo chùm ngữ nghĩa).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Bộ phân nhóm `groupBy` (`Thư mục / Loại từ / Độ thuộc`) trong `VocabMindMap.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện MindMap chỉ là cách vẽ lại cấu trúc thư mục/từ loại dưới dạng cây, chưa tạo ra liên kết ngữ nghĩa sư phạm (như cụm từ cùng họ từ *manage → management → manager → manageable*, hay đồng nghĩa/trái nghĩa) — thứ mà người học trực quan thực sự cần để nhớ chùm từ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung chế độ gom thứ 4 là `Chủ đề / Ngữ cảnh` kết hợp gợi ý nhánh phụ `Họ từ & Đồng nghĩa` (có thể sinh sẵn trong dữ liệu bộ từ chuẩn hóa `vocab-decks/*.json` hoặc gọi Cô My nhóm nhanh 1 lần). Đo hiệu quả: thời gian tương tác trung bình trên tab `Sơ đồ tư duy` tăng ≥ 40% và tỷ lệ nhớ từ theo chùm sau 7 ngày cải thiện ≥ 15%.
   2. **Vị trí/Tính năng cụ thể:** Nút thu gọn/mở rộng nhánh (`onToggleCollapse`) trong `XMindCanvas.tsx` (dòng 234–250).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nút tròn `−` / `+N` ở mép nhánh chỉ rộng `min-w-[20px] h-5` (20×20px). Trên màn hình cảm ứng iPhone 390px và thậm chí iPad khi zoom ra 70%, bấm trượt liên tục sang node bên cạnh hoặc kéo nhầm nền canvas.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tăng vùng bấm vô hình (hit-area padding) của nút thu gọn lên tối thiểu `36×36px` trên thiết bị cảm ứng (`@media (pointer: coarse)`), đồng thời cho phép chạm đúp (double-tap) vào nhánh chính để đóng/mở nhánh. Đo hiệu quả: tỷ lệ bấm trượt trên Mobile/Tablet giảm từ ~40% xuống <5%.
   3. **Vị trí/Tính năng cụ thể:** Nút `Ôn SRS` / `Ôn Flashcard ngay` trong khung Inspector của `VocabMindMap.tsx` (dòng 265 & 330).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đang chọn một nhánh thư mục hoặc nhánh `Từ mới cần học` trên sơ đồ và bấm `Ôn Flashcard ngay`, hàm `onPracticeFlashcards` chỉ chuyển chung sang tab `flashcard` (`modeFilter = 'all'`, `folderFilter = 'all'`), không hề lọc đúng nhánh vừa chọn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Truyền tham số lọc (`initialFolderId` hoặc `initialModeFilter`) từ nhánh đang chọn trên `VocabMindMap` sang `FlashcardView` để bấm là ôn đúng nhóm từ của nhánh đó ngay lập tức. Đo hiệu quả: tỷ lệ hoàn thành phiên ôn thẻ đi từ MindMap tăng ≥ 35%.
   4. **Vị trí/Tính năng cụ thể:** Trạng thái `Che nghĩa` (`hideMeanings`) kết hợp thanh công cụ của `VocabMindMap.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi bật `Che nghĩa` trên MindMap, các node hiện `•••` khá hay, nhưng chạm vào 1 từ thì hiện bảng Inspector bên dưới (lộ nghĩa ngay lập tức) mà không có nút tự đánh giá "Nhớ / Quên" hay đánh dấu màu node nào đã nhớ trong phiên tự kiểm tra.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi bật `Che nghĩa`, thêm 2 nút nhỏ `Quên` / `Nhớ` ngay trong Inspector (gọi `reviewWordSrs` hoặc đánh dấu viền xanh tạm thời trên node) để biến MindMap thành công cụ Active Recall thật sự. Đo hiệu quả: tăng số lượt dùng tính năng `Che nghĩa` trong MindMap lên ≥ 2 lần.
   5. **Vị trí/Tính năng cụ thể:** Thẻ `FlashcardView.tsx` khi học các từ cụ thể (đồ vật, địa điểm, hành động).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Toàn bộ thẻ Flashcard hiện thuần chữ, không cho phép đính kèm 1 biểu tượng emoji/hình minh họa nhỏ hoặc đổi màu thẻ theo từ loại (`Danh từ` xanh dương, `Động từ` xanh ngọc… như màu đang dùng rất đẹp ở `POS_META` trong `VocabMindMap`).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đồng bộ mã màu viền/badge từ loại giữa `VocabMindMap` và `FlashcardView` (`POS_META`), kèm tùy chọn dán link ảnh hoặc chọn icon minh họa cá nhân khi sửa thẻ. Đo hiệu quả: cải thiện nhận diện từ loại (đặc biệt cho câu Word Form Part 5 TOEIC) ≥ 15% theo khảo sát người học.

---

### U065
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U065` — Đặng Quốc Bảo (Sinh viên năm 3, nhóm Game thủ mất gốc A2)
   - **Trình độ/Chức danh:** SV năm 3 ngành Kỹ thuật Cơ khí — ĐH Bách Khoa Đà Nẵng (TOEIC hiện ~350, cần 500 để ra trường đúng hạn)
   - **Thiết bị & Bối cảnh thật:** Xiaomi Redmi Note 12 (Android, màn 6.67", 4G) lúc ngồi chờ giữa giờ học + PC màn 24" (1920×1080) ở phòng trọ buổi tối; hay chơi Liên Quân/Tốc Chiến, cực dị ứng với việc ngồi đọc bảng từ vựng chay.
   - **Mục tiêu & Nỗi đau chính:** Cần học từ vựng TOEIC cơ bản bằng cách vừa chơi vừa nhớ để vượt qua cảm giác buồn ngủ sau 5 phút. Nỗi đau là hay cày trên PC buổi tối rồi hôm sau mở điện thoại lên muốn chơi tiếp thì mất sạch thành tích game.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Buổi tối trên PC: vào `Từ vựng` → `Luyện nhanh` → `Trò chơi` (`VocabArcadeView`), chơi liền tù tì `Đấu Trùm RPG` (`VocabBossBattleGame` lên tới tầng 5), `Match Rush 60s` và `Không Chiến 2.0` (`AirCombatView`), cày lên `Lv.3 · Cú Thám Hiểm` và kiếm được 8/18 sao + hoàn thành 3/3 nhiệm vụ ngày.
   - Sáng hôm sau mở cùng tài khoản trên Redmi Note 12 ở trường: thấy `Đấu Trường Game` quay về `Lv.1 · Cú Tập Sự`, `0/18 sao`, `Nhiệm vụ 0/3` (chỉ riêng kỷ lục `Không Chiến 2.0` còn giữ).
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Đồ họa hoạt hình 60fps của 6 game cực vui, đánh `Đấu Trùm RPG` có thanh Nộ 100% bắn tia tuyệt chiêu, hồi máu 50% Nộ và Boss nổi giận lúc còn 35% máu cuốn như game mobile thật; (2) Có nhạc nền `Nhạc nhẹ` đổi theo từng game (`cozy / upbeat / heroic`) và tự giảm tiếng nhạc (`duckArcadeBgmTemporarily`) mỗi khi đọc phát âm từ; (3) Hết ván có bảng `GameReviewStrip` liệt kê mấy từ vừa bấm sai để bấm lưu 1 chạm.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Ủa alo? Tối qua cày sấp mặt trên PC lên Lv.3, hạ cả con Boss tầng 5 tên 'Bạch Tuộc IELTS 9.0' (mà ủa app TOEIC sao boss lại là IELTS?), sáng nay mở điện thoại lên mất sạch sao với cấp độ là sao trời?!"*
   - **Điểm hài lòng:** `8.5/10` | **Xác suất quay lại:** `90%` | **Xác suất trả tiền:** `40%` *(mê 6 game cực kỳ, nhưng chỉ nạp gói Tự Học 149k/năm khi thành tích game đồng bộ qua tài khoản để cày được cả PC lẫn điện thoại).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Lưu trữ điểm cao, XP, Rank và Nhiệm vụ ngày trong `src/lib/vocab-arcade.ts` (`localStorage`: `wordnest-arcade-scores-v1`, `wordnest-arcade-profile-v1`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Toàn bộ điểm số 5 game (`Wordle`, `Match Rush`, `Xếp Chữ`, `Đấu Trùm`, `Gỡ Bom`), XP, cấp bậc và nhiệm vụ ngày chỉ nằm cục bộ trong `localStorage` của trình duyệt, trong khi `airCombatStats` lại nằm trong Zustand store đồng bộ cloud. Đổi máy hoặc xóa cache là mất trắng công cày cuốc, làm cụt hứng game thủ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đưa `arcadeScoreBoard` và `arcadeProfile` vào Zustand store (`useWordNestStore`) và payload đồng bộ `/api/auth/progress` (merge theo `Math.max(bestScore)` và `Math.max(xp)`). Đo hiệu quả: 100% người dùng đăng nhập 2 thiết bị giữ nguyên Rank/Sao/XP đồng nhất.
   2. **Vị trí/Tính năng cụ thể:** Tên Boss Tầng 5 trong `VocabBossBattleGame.tsx` (`BOSS_ROSTER[4]`) và nhãn nguồn từ trong `VocabArcadeView.tsx` (`Kho TOEIC · IELTS (60)`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** WordNest Wave 1 định vị TOEIC-First và ẩn toàn bộ đề IELTS, nhưng Boss cuối của Đấu Trùm RPG lại mang tên `"Bạch Tuộc IELTS 9.0"` và dropdown nguồn từ ghi `"Kho TOEIC · IELTS (60)"`. Sinh viên kỹ thuật chỉ cần TOEIC 500 thấy lạc quẻ và tưởng mình vào nhầm mục.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đổi tên Boss Tầng 5 theo mục tiêu TOEIC Wave 1 (VD: `"Bạch Tuộc TOEIC 990"` hoặc tự động đổi theo `studyGoalTrack` của người dùng) và sửa nhãn bộ mẫu thành `"Kho Từ Mẫu WordNest (60)"`. Đo hiệu quả: 100% nhãn ngôn ngữ trong Arcade nhất quán với định vị TOEIC Wave 1.
   3. **Vị trí/Tính năng cụ thể:** Nút `Tạm dừng (Pause)` trong `VocabBossBattleGame.tsx` và `MatchRushGame.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Đang chơi dở `Đấu Trùm RPG` (lên tới tầng 4) hoặc `Match Rush 60s` trên điện thoại mà thầy giáo bước vào lớp hoặc có tin nhắn/cuộc gọi, không hề có nút `Tạm dừng` (chỉ `AirCombatView` có Pause). Bắt buộc phải để hết giờ chết oan hoặc thoát ra mất nguyên ván.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút `Pause` (`P` / icon tạm dừng) cạnh nút `Đấu Trường` ở cả `MatchRushGame`, `VocabBossBattleGame` và `WordBombGame`, ẩn câu hỏi khi đang Pause để chống gian lận thời gian. Đo hiệu quả: giảm tỷ lệ bỏ dở ván game giữa chừng trên Mobile ≥ 25%.
   4. **Vị trí/Tính năng cụ thể:** Màn hình tổng kết `GameReviewStrip` sau mỗi ván game (`MatchRush`, `BossBattle`, `WordBomb`, `WordScramble`, `AirCombat`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi thua vì 5–6 từ không biết, bảng `GameReviewStrip` chỉ liệt kê từ sai để nhìn lướt hoặc lưu vào sổ, chưa có nút `Đấu lại riêng 6 từ vừa sai!` hoặc `Ôn thẻ ngay 6 từ này` để khóa chặt trí nhớ lúc còn nóng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút CTA `Luyện ngay N từ vừa sai` trên `GameReviewStrip` (tạo vòng ôn Flashcard/MatchRush mini chỉ gồm đúng các từ vừa sai trong ván đó). Đo hiệu quả: tỷ lệ người chơi sửa đúng lại các từ từng sai ở ván kế tiếp đạt ≥ 70%.
   5. **Vị trí/Tính năng cụ thể:** Hiển thị HP/Boss HUD trên Canvas của `VocabBossBattleGame.tsx` ở màn hình điện thoại (`390–412px`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Canvas có kích thước nội bộ `880×275`, chữ thanh máu vẽ ở font `13px`; khi co về bề rộng điện thoại ~360px (tỷ lệ ~0.41x), chữ `HIỆP SĨ WORDNEST` và `100/100 HP` chỉ còn tương đương ~5.3px CSS, nhòe và rất khó nhìn nhanh lượng máu còn lại.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tách thanh HP của Hiệp Sĩ, HP Boss và đồng hồ đếm lượt ra dạng HTML HUD sắc nét phía trên canvas trên màn hình `< 640px` (hoặc tăng cỡ chữ canvas theo viewport). Đo hiệu quả: 100% thông số máu/giờ đọc rõ ngay từ khoảng cách 40cm trên Mobile (font thực tế ≥ 11px).

---

### U066
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U066` — Võ Thị Mỹ Duyên (Sinh viên năm 2, nhóm Tự học KTX mạng yếu)
   - **Trình độ/Chức danh:** SV năm 2 ngành Kế toán — ĐH Cần Thơ (mất gốc phát âm, mục tiêu TOEIC 550+, từng học Memrise miễn phí)
   - **Thiết bị & Bối cảnh thật:** Oppo Reno 8 (Android ColorOS, màn 390×844), sống ở KTX khu B ĐH Cần Thơ nơi WiFi buổi tối hay chập chờn; hay đeo tai nghe nằm ôn từ lúc 22h30 khi bạn cùng phòng tắt đèn.
   - **Mục tiêu & Nỗi đau chính:** Cần luyện nghe mặt âm thanh của từ vựng để đi thi TOEIC Listening không bị "nhìn chữ thì biết mà nghe thì mù". Nỗi đau là nhiều app dùng giọng đọc trình duyệt nghe cứng như robot và trên điện thoại màn hình hay bị rườm rà bộ lọc.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào `Từ vựng` → `Ôn hôm nay` (`FlashcardView`), bật chế độ `Chỉ nghe` (`studyDir = 'audio'`) và đeo tai nghe để tự đoán nghĩa từ phát âm.
   - Chuyển sang `Sổ từ của tôi` (`WordlistView`), bật chế độ `Che nghĩa tự ôn` (`recallMode`) để lướt nhanh 30 từ trước khi ngủ trong lúc bạn cùng phòng đang ngủ (tắt loa ngoài nhưng lỡ quên rút tai nghe/hoặc mở loa nhỏ).
   - Cuộn qua các trang 1, 2, 3 trong danh sách 90 từ trên Oppo Reno 8.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) `FlashcardView` có riêng chế độ `Chỉ nghe` tự động phát âm khi chuyển thẻ rất đúng ý người yếu Listening; (2) `WordlistView` có nút `Che nghĩa tự ôn` chạm vào từng dòng mới lật nghĩa, cực tiện để dò bài nhanh trước giờ kiểm tra; (3) Trên thẻ mặt sau có nút loa riêng để nghe luôn cả câu ví dụ, không chỉ đọc mỗi từ đơn.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Ủa mấy chế ơi, chế độ 'Che nghĩa tự ôn' trong Sổ từ cứ chạm xem nghĩa là nó tự hét tiếng Anh lên luôn hả? Đêm khuya quên gắn tai nghe bấm một cái giật mình cả phòng KTX luôn á!"*
   - **Điểm hài lòng:** `7.8/10` | **Xác suất quay lại:** `84%` | **Xác suất trả tiền:** `35%` *(túi tiền sinh viên tỉnh khá eo hẹp, phải học đều 2–3 tuần thấy tăng điểm Listening thật mới dám góp tiền mua gói 149k/năm).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Chức năng phát âm `speakEnglish` trong `FlashcardView.tsx` (chế độ `Chỉ nghe` và nút loa mặt trước/sau).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `FlashcardView` dùng `speakEnglish` (Web Speech API của trình duyệt Android), trên máy Oppo/ColorOS không tải sẵn gói giọng Google US chất lượng cao thì âm thanh bị rè, nuốt âm cuối hoặc chậm hẳn 1 nhịp; lại chưa có nút nghe chậm `0.75x` và không tự động đọc từ ở chế độ `Anh → Việt` (phải bấm nút loa từng thẻ).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ưu tiên dùng endpoint `/api/tts` (giọng tự nhiên Edge/Gemini có cache IndexedDB offline) làm nguồn đọc chính cho Flashcard, fallback sang Web Speech API chỉ khi mất mạng; thêm công tắc `Tự đọc khi mở thẻ` và nút `Chậm 0.75x` ngay cạnh nút loa. Đo hiệu quả: tỷ lệ lỗi phát âm/im lặng trên Android giảm về <2%, tăng tỷ lệ dùng chế độ `Chỉ nghe` lên ≥ 30%.
   2. **Vị trí/Tính năng cụ thể:** Hành vi `toggleRevealWord` khi bật `Che nghĩa tự ôn` (`recallMode`) trong `WordlistView.tsx` (dòng 155–161).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mỗi lần chạm vào khung `"Chạm để lật xem nghĩa & nghe phát âm"`, app ép chạy `speakEnglish(word.word)` mà không có tùy chọn tắt tiếng riêng. Học trên giảng đường hoặc đêm khuya ở KTX rất dễ làm phiền người xung quanh.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm toggle nhỏ `Tự phát âm khi lật` (mặc định tắt hoặc nhớ theo lựa chọn của người dùng) cạnh nút `Che nghĩa tự ôn`, đồng thời thêm nút `Hiện tất cả / Che tất cả` cho trang đang xem. Đo hiệu quả: giảm 100% tình huống phát tiếng ngoài ý muốn ở nơi công cộng.
   3. **Vị trí/Tính năng cụ thể:** Phần đầu trang `WordlistView.tsx` trên Mobile (`390×844`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên màn hình điện thoại, trước khi nhìn thấy thẻ từ đầu tiên, người dùng phải cuộn qua: tiêu đề `Trung tâm Từ vựng` → 4 tab → tiêu đề `Sổ từ của tôi` + 2 nút → 3 sub-tab (`Tất cả/Thư mục/Thùng rác`) → hộp `Danh sách/Sơ đồ` + `Che nghĩa` + thanh mastery + 4 chip mức thuộc → ô tìm kiếm + 2 dropdown → hàng chip chủ đề (~750px chiều cao!).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gom nhóm bộ lọc nâng cao (`Sắp xếp`, `Loại từ`, `Chủ đề`) vào 1 nút `Bộ lọc (N)` có thể thu gọn trên Mobile, và bỏ tiêu đề/nút `Thêm từ mới` trùng lặp trong `WordlistView` vì `VocabHubView` đã có sẵn ở trên. Đo hiệu quả: tiết kiệm ≥ 280px chiều cao màn hình đầu tiên trên Mobile, nhìn thấy ngay 2–3 từ vựng mà không cần cuộn.
   4. **Vị trí/Tính năng cụ thể:** Chế độ `Che nghĩa tự ôn` trong `WordlistView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi tự dò bài trên danh sách, chỉ che được nghĩa tiếng Việt (giữ nguyên từ tiếng Anh), không đổi chiều được sang `Che từ tiếng Anh` (nhìn nghĩa Việt để tự nhớ từ), và sau khi lật thấy mình quên từ đó cũng không có nút đánh dấu `Cần ôn lại` ngay tại dòng đó.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép chọn chiều che (`Che nghĩa Việt` / `Che từ Anh`) và thêm nút nhanh `Đưa vào ôn hôm nay` (reset `srsDue` về hôm nay) trên mỗi dòng đang ở chế độ Recall. Đo hiệu quả: tăng tỷ lệ chuyển hóa từ `WordlistView` sang phiên ôn FSRS trong ngày lên ≥ 25%.
   5. **Vị trí/Tính năng cụ thể:** Điều khiển phân trang (`PAGE_SIZE = 30`) cuối danh sách `WordlistView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Cố định 30 từ/trang, chỉ có nút `Trang trước / Trang sau`; khi có 200–300 từ muốn nhảy nhanh tới vần `S` hoặc trang 7 phải bấm Next 6 lần, và mỗi lần chuyển trang màn hình không tự cuộn mượt về đầu danh sách trên Mobile.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tự động `scrollIntoView` lên đầu danh sách khi đổi trang, bổ sung bộ chọn số từ/trang (`30 / 50 / 100`) và ô nhảy nhanh số trang. Đo hiệu quả: giảm 60% số lần bấm thừa khi duyệt sổ từ >100 từ.

---

### U067
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U067` — Bùi Đức Anh (Sinh viên năm 3, nhóm Mục tiêu cao 850+ & Nghiện Wordle NYT)
   - **Trình độ/Chức danh:** SV năm 3 ngành Kinh tế Đối ngoại — ĐH Ngoại thương (FTU) Hà Nội (TOEIC 740, mục tiêu 850–900 để nộp hồ sơ thực tập Big4 & Unilever)
   - **Thiết bị & Bối cảnh thật:** MacBook Pro 14" (Safari/Chrome) + iPhone 15; sáng nào cũng chơi 1 ván NYT Wordle trong lúc uống cà phê, dùng Quizlet ôn từ vựng kinh tế nâng cao.
   - **Mục tiêu & Nỗi đau chính:** Cần học từ vựng học thuật/kinh doanh bậc cao (750–990) và giải trí thông minh bằng Wordle từ vựng. Nỗi đau là các trò chơi từ vựng ở app Việt Nam hay bị dễ dãi về luật chơi hoặc cắt bỏ hết từ dài/từ khó.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào `Bộ từ có sẵn` (`VocabDeckLibrary`), tìm bộ TOEIC nâng cao → thấy ngay 8 bộ `IELTS Academic` nằm chình ình trong bộ lọc kệ từ dù trang giới thiệu nói bản hiện tại tập trung TOEIC.
   - Nạp bộ `TOEIC Chinh Phục 900+` (`acquiesce`, `anomalous`, `caveat`, `deference`, `inexorable`…) rồi vào `Đấu Trường Game` → `Wordle Học Thuật` (`WordleVocabGame`).
   - Chơi 8 ván Wordle trên MacBook Pro: thử gõ chuỗi vô nghĩa `AEIOU` / `XXXXX`, kiểm tra tiến độ `Nhiệm vụ 3/3` và để ý xem các từ 9–13 chữ như `inadvertently` hay `reimbursement` có xuất hiện không.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Hiệu ứng lật từng ô chữ kèm âm thanh nốt nhạc tăng dần trong `Wordle Học Thuật` làm cực có tâm, cảm giác rất "đã" giống NYT Wordle; (2) Có sẵn bộ `TOEIC Chinh Phục 900+` với những từ đắt giá thực sự (`caveat`, `deference`, `anomalous`) chứ không phải mấy từ sơ cấp nhai đi nhai lại; (3) Cơ chế khôi phục phím Latin khi quên tắt Unikey (`e.code` trong `WordleVocabGame`) hoạt động chuẩn, không bị nhảy dấu chữ Việt.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Ơ Wordle kiểu gì mà mình gõ 'AAAAA' với 'BCDEF' nó vẫn nhận để dò chữ bình thường thế? Lại còn giải xong 2 từ là tự tick luôn nhiệm vụ 'Chơi 2 ván bất kỳ', dễ farm XP quá làm mất hết cái hay của game giải đố!"*
   - **Điểm hài lòng:** `7.0/10` | **Xác suất quay lại:** `76%` | **Xác suất trả tiền:** `65%` *(có khả năng chi trả cao cho gói Pro 149k/3 tháng vì cần cả bộ đề 850–990 và Cô My, miễn là nội dung TOEIC cao cấp được trau chuốt chặt chẽ).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Kiểm duyệt từ đoán (`submitGuess`) trong `WordleVocabGame.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `submitGuess` chỉ kiểm tra `currentInput.length !== wordLen` mà không kiểm tra từ tiếng Anh hợp lệ, nên người chơi có thể spam các chuỗi vô nghĩa kiểu `AEIOU` hoặc `RSTLN` ở lượt 1–2 để lộ sạch chữ cái mà không cần vận dụng vốn từ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bật chế độ kiểm tra từ điển tiếng Anh hợp lệ (~15.000 từ phổ thông 4–8 chữ nén ~40KB JSON tải lazy, cho phép bật/tắt tùy chọn `Luật chuẩn NYT`) và rung lắc hàng nếu gõ chuỗi vô nghĩa. Đo hiệu quả: loại bỏ 100% tình trạng spam ký tự dò chữ, tăng chiều sâu tư duy chính tả.
   2. **Vị trí/Tính năng cụ thể:** Bộ lọc độ dài từ `isSingleAlphaWord(w.word, 4, 8)` trong `WordleVocabGame.tsx` (dòng 102).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Rất nhiều từ TOEIC 750–990 cốt lõi có 9–12 chữ cái (`acquiesce`, `anomalous`, `deference`, `inexorable`, `reimbursement`, `compliance`). Bộ lọc giới hạn `4–8` chữ âm thầm loại bỏ tới >40% bộ `TOEIC 900+`, khiến người học mở game lên toàn gặp lặp đi lặp lại vài từ ngắn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nới giới hạn `WordleVocabGame` lên `4–10` chữ (thu nhỏ ô chữ linh hoạt theo `wordLen`) và hiển thị thông báo rõ `Đang dùng X/Y từ hợp lệ trong thư mục (4–10 chữ cái)` để người học biết tại sao một số từ không lên bàn cờ. Đo hiệu quả: tăng độ phủ từ vựng TOEIC 750–990 trong Wordle từ ~55% lên ≥ 88%.
   3. **Vị trí/Tính năng cụ thể:** Lời gọi `onGameComplete` trong `WordleVocabGame.tsx` (dòng 472 & 489) và màn hình kết thúc ván.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mỗi khi đoán xong **1 từ duy nhất**, Wordle đã gọi `onGameComplete`, làm `daily.gamesPlayed` tăng thêm 1 ngay lập tức (giải 2 từ mất 40 giây đã xong nhiệm vụ `Chơi 2 ván bất kỳ` +40 XP!), đồng thời Wordle là game duy nhất không có màn tổng kết `GameReviewStrip` để xem lại các từ đã chơi/đã sai trong cả phiên.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gom Wordle thành chế độ phiên chuẩn `5 từ / ván` (hoặc nút `Kết thúc & Tổng kết` mở `GameReviewStrip` và chỉ cộng `gamesPlayed` khi hoàn thành đủ 3–5 từ). Đo hiệu quả: cân bằng nhịp XP/nhiệm vụ giữa 6 game, 100% người chơi Wordle có bảng ôn lại từ sai cuối phiên.
   4. **Vị trí/Tính năng cụ thể:** Kệ `IELTS Academic` (8 bộ / 400 từ) trong `VocabDeckLibrary.tsx` và `src/lib/vocab-deck-catalog.ts`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong khi toàn app Wave 1 ẩn IELTS (`NEXT_PUBLIC_SHOW_IELTS=false`), `VocabDeckLibrary` vẫn hiện nguyên 8 bộ IELTS Academic, làm người học tưởng sắp có đề IELTS đi kèm và gây phân tán bộ lọc `Tất cả bộ từ (2.200)`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn cờ `NEXT_PUBLIC_SHOW_IELTS` để ẩn kệ `ielts` trong Wave 1 (hoặc gom thành nhãn `"Mở rộng Học thuật C1"` tách riêng khỏi kệ chính TOEIC). Đo hiệu quả: giảm độ loãng danh mục từ 44 xuống 36 bộ trọng tâm TOEIC & Giao tiếp, 0 câu hỏi nhầm lẫn từ người dùng về đề IELTS Wave 1.
   5. **Vị trí/Tính năng cụ thể:** Thẻ từ vựng bậc cao (`TOEIC 750–990`) trong `FlashcardView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Với từ cấp độ cao như `deference` hay `inadvertently`, chỉ có 1 nghĩa tiếng Việt ngắn và 1 câu ví dụ tiếng Anh chưa đủ giúp người học phân biệt sắc thái hay paraphrase hay gặp trong Part 7 TOEIC.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung trường `Đồng nghĩa / Paraphrase TOEIC` (VD: `inadvertently ≈ accidentally / unintentionally`) ở mặt sau thẻ Flashcard cho các bộ 750+ và 900+. Đo hiệu quả: tăng tỷ lệ trả lời đúng câu hỏi paraphrase Part 7 của nhóm mục tiêu 800+ lên ≥ 15%.

---

### U068
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U068` — Hoàng Mai Linh (Sinh viên năm 2, nhóm Học bằng 2 tiếng Anh trên màn hình nhỏ)
   - **Trình độ/Chức danh:** SV năm 2 ngành Ngôn ngữ Nhật — ĐH Hà Nội (HANU), học thêm tiếng Anh lấy chứng chỉ TOEIC 600 làm ngoại ngữ 2
   - **Thiết bị & Bối cảnh thật:** iPhone 12 mini (màn hình nhỏ 375×812, WiFi phòng trọ Thanh Xuân) + laptop Dell Inspiron cũ; quen dùng Anki học Kanji, rất nhạy cảm với việc chữ bị bé trên điện thoại nhỏ.
   - **Mục tiêu & Nỗi đau chính:** Cần nhớ nhanh mặt chữ và cách dùng từ tiếng Anh chiều `Việt → Anh` để không bị lẫn với tiếng Nhật khi đọc/viết. Nỗi đau lớn nhất là các từ khó cứ hay nhầm nghĩa mà phải tự tìm mẹo nhớ rất lâu, cùng với việc giao diện điện thoại màn nhỏ bị chật.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào `Từ vựng` → `Ôn hôm nay` (`FlashcardView`) trên iPhone 12 mini, chuyển sang chế độ `Việt → Anh`, gặp từ hay nhầm như `authorize` / `allocate` nhưng tìm không thấy nút hỏi `Cô My gợi ý nhớ` đâu cả (do chưa đủ ngưỡng Leech!).
   - Vào `Sổ từ của tôi` (`WordlistView`) thấy tới 2 nút `Thêm từ mới` nằm gần nhau ở đầu trang (một ở `VocabHubView`, một ở `WordlistView`).
   - Chơi `Wordle Học Thuật` (`WordleVocabGame`) trên iPhone 12 mini: căng mắt đọc dòng nghĩa tiếng Việt vẽ trong canvas `880×176` và bấm bàn phím ảo 10 phím/hàng `Q–P` bị khít.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Chế độ `Việt → Anh` trong `FlashcardView` rất tinh tế: che luôn từ đích trong câu ví dụ (`maskWordInExample`) để mình phải tự nhớ ra từ tiếng Anh chứ không bị lộ; (2) Hỏi `Cô My gợi ý nhớ` (khi đã bị gắn nhãn `Hay quên`) giải thích mẹo liên tưởng ngắn gọn dễ vào đầu hơn tự tra từ điển; (3) Thanh 4 tab gạch chân ở `VocabHubView` (`Ôn thẻ · Bộ sẵn · Sổ từ · Luyện`) vừa vặn trên màn hình 375px không bị tràn ngang.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Trời ơi trên iPhone 12 mini cái dòng 'Nghĩa: ...' trong ô nói chuyện của con Cú Thám Tử ở Wordle nó bé li ti luôn á, phải dí sát mắt vô mới đọc được! Mà sao nút Cô My chỉ hiện khi nào quên nát bét thành 'Hay quên' mới cho hỏi vậy?"*
   - **Điểm hài lòng:** `7.4/10` | **Xác suất quay lại:** `80%` | **Xác suất trả tiền:** `45%` *(thích Cô My gợi ý nhớ từ vựng nhưng đang cân nhắc giữa gói Tự Học 149k/năm và Pro 59k/tháng vì chưa dùng hết tính năng luyện đề).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Khung canvas `880×176` hiển thị nghĩa tiếng Việt và bình luận của Thám Tử Cú trong `WordleVocabGame.tsx` (dòng 316–324 & 658–661).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Vẽ toàn bộ manh mối nghĩa tiếng Việt (`font 22px` trên canvas rộng 880px) bằng canvas rồi co theo `w-full aspect-[880/176]`. Trên iPhone 12 mini (rộng ~343px), tỷ lệ co còn `0.39x` nên chữ nghĩa Việt chỉ còn tương đương ~8.5px, còn phiên âm và lời Cú (`13px`) chỉ còn ~5px, cực kỳ mỏi mắt.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trên Mobile (`< 640px`), tách phần `Nghĩa tiếng Việt`, `Loại từ` và `Phiên âm` ra thành thẻ HTML chữ nét cỡ `15px–17px` đặt ngay dưới canvas thu gọn của Thám Tử Cú (tương tự cách `MatchRushGame` đã làm rất tốt cho Mobile). Đo hiệu quả: cỡ chữ manh mối đạt chuẩn ≥ 15px trên màn 375px, giảm tỷ lệ thoát sớm ở Wordle Mobile ≥ 30%.
   2. **Vị trí/Tính năng cụ thể:** Nút `InlineTeacherCoachButton` ("Cô My gợi ý nhớ") trong `FlashcardView.tsx` (dòng 728–738).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nút Cô My chỉ hiển thị khi `isLeechWord(current)` là `true` (tức phải quên lặp đi lặp lại rất nhiều lần). Với sinh viên mới gặp một từ khó nhớ hoặc hay nhầm với từ khác ngay lần đầu, không có nút gọi Cô My gợi ý mẹo nhớ hay phân biệt từ dễ nhầm.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Luôn hiển thị nút nhỏ tinh tế `Hỏi Cô My mẹo nhớ` ở mặt sau mọi thẻ Flashcard (với thẻ `Hay quên` thì làm nổi bật màu vàng cam để nhắc dùng). Đo hiệu quả: tăng số lượt tương tác hữu ích với Cô My trong tab Từ vựng lên ≥ 3 lần, giảm tỷ lệ thẻ biến thành Leech ≥ 20%.
   3. **Vị trí/Tính năng cụ thể:** Hai nút `Thêm từ mới` xuất hiện cùng lúc khi mở `Sổ từ của tôi` (`VocabHubView.tsx` dòng 233 và `WordlistView.tsx` dòng 253).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đang ở sub-tab `Sổ từ`, trên màn hình hiện liền 2 nút `Thêm từ mới` cách nhau chỉ khoảng 80px (một nút viền trắng ở góc trên phải `VocabHubView`, một nút màu xanh đặc trong `WordlistView`), gây thừa thãi không gian và rối mắt trên màn hình 375px.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ẩn nút `Thêm từ mới` và tiêu đề `h1` lặp lại trong `WordlistView` khi đang được nhúng bên trong `VocabHubView` (truyền prop `embeddedInHub`), giữ duy nhất 1 nút `Thêm từ mới` nhất quán ở header chung. Đo hiệu quả: giải phóng ~88px chiều dọc trên Mobile và loại bỏ hoàn toàn UI trùng lặp.
   4. **Vị trí/Tính năng cụ thể:** Bàn phím ảo QWERTY của `WordleVocabGame.tsx` (dòng 787–822) trên màn hình nhỏ `375px`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hàng đầu có 10 nút rộng cố định `w-8` (32px) + `gap-1` (4px) = `356px`, sát rạt mép màn hình 375px có padding, khiến người có ngón tay vừa dễ bấm trượt sang chữ cạnh bên (VD bấm `E` dính `R`).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chuyển bàn phím ảo sang `flex-1 min-w-0` với `gap-0.5` và tăng chiều cao phím lên `h-11` (`44px`) theo chuẩn ngón cái Mobile, kèm hiệu ứng pop-up phóng nhẹ chữ cái khi chạm giữ (`active:scale-110`). Đo hiệu quả: giảm tỷ lệ bấm nút `BACK` sửa lỗi gõ nhầm trên màn hình ≤ 390px xuống ≥ 25%.
   5. **Vị trí/Tính năng cụ thể:** Dòng gợi ý đáy `FlashcardView.tsx` (`Space lật · S phát âm`) trên thiết bị cảm ứng.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên iPhone 12 mini không có bàn phím vật lý, dòng chữ `Space lật · S phát âm` nằm giữa 2 nút mũi tên nhìn thừa và không hướng dẫn được thao tác đúng cho điện thoại (`Chạm thẻ để lật · Vuốt trái/phải sau khi lật`).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Phân biệt hiển thị theo thiết bị: Desktop hiện `Space lật · S nghe · 1–4 chấm`, Mobile hiện `Chạm lật thẻ · Vuốt trái Quên / phải Tốt`. Đo hiệu quả: người dùng Mobile hiểu ngay cử chỉ chạm/vuốt ngay thẻ đầu tiên mà không cần mở hướng dẫn.

---

### U069
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U069` — Nguyễn Thành Đạt (Sinh viên năm 3, nhóm Học thuộc kỷ luật cao kiểu Y-Dược)
   - **Trình độ/Chức danh:** SV năm 3 ngành Dược học — ĐH Y Dược Huế (cần TOEIC 650+ để đọc tài liệu dược điển & xin học bổng trao đổi)
   - **Thiết bị & Bối cảnh thật:** Samsung Galaxy S23 + iPad Gen 9 ở phòng trọ đường Nguyễn Huệ (TP. Huế); quen chia bài học thành từng cụm 20 thẻ, hay in danh sách từ yếu ra tờ A4 mang theo đọc khi chờ vào phòng thí nghiệm.
   - **Mục tiêu & Nỗi đau chính:** Cần hệ thống theo dõi cực chặt những từ mình hay quên ở MỌI chế độ (Flashcard, Quiz, Game) để dồn lực ôn đúng từ yếu và xuất được bảng từ yếu ra in/lưu. Nỗi đau là nạp 100 từ xong vào ôn thấy hàng đợi `1 / 100` quá dài, và từ sai nhiều trong Quiz/Game lại không thấy gắn cờ `Hay quên`.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Nạp bộ `Sức Khỏe, Cơ Thể & Khám Bệnh` (50 từ) và `TOEIC Trung Cấp (600 – 700)` (50 từ).
   - Mở `Ôn hôm nay` (`FlashcardView`) thấy thanh tiến độ hiện `1 / 100` không có chỗ chọn học gọn 20 thẻ/lượt.
   - Chuyển sang `Luyện nhanh` → `Trắc nghiệm` (`QuizView`) và `Gỡ Bom` (`WordBombGame`) làm sai liên tiếp 4 lần cùng 1 từ, nhưng quay lại `FlashcardView` và `Tiến độ` không thấy từ đó được gắn nhãn `Hay quên` (`Leech`).
   - Vào `Sổ từ của tôi` tìm nút `Xuất CSV / In PDF` danh sách từ yếu (`Chưa thuộc`) nhưng không có.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Có bộ từ `Sức Khỏe, Cơ Thể & Khám Bệnh` trúng tủ ngành Dược (`prescription`, `symptom`, `recover`) với phiên âm IPA chuẩn chỉnh; (2) Có sẵn `Sơ đồ tư duy` xuất được ảnh PNG để lưu vào iPad ôn trước buổi thi; (3) Cơ chế lặp lại thẻ quên sau đúng 3 thẻ trong phiên Flashcard rất khoa học, giúp nhồi thẳng từ khó vào trí nhớ ngắn hạn trước khi chuyển sang dài hạn.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Nhìn cái thanh '1 / 100' là tự dưng thấy oải ngang liền á, ước gì chia nhỏ từng chặng 20 thẻ cho đỡ ngợp! Với lại mấy từ mình bấm sai lên sai xuống bên Trắc nghiệm với Game sao qua Flashcard nó hông báo 'Hay quên' ta?"*
   - **Điểm hài lòng:** `7.6/10` | **Xác suất quay lại:** `82%` | **Xác suất trả tiền:** `50%` *(giá 149k/năm quá hời cho sinh viên Y-Dược hay tự học dài hơi, chỉ cần quản lý phiên ôn & xuất bảng từ yếu tốt hơn).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Logic cập nhật `srsLapses` trong `recordSpellingResult` (`src/store/slices/vocabSlice.ts` dòng 413–442).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `reviewWordSrs` (Flashcard) tăng `srsLapses` mỗi khi chọn `Quên`, giúp kích hoạt cảnh báo `Hay quên` (`isLeechWord`) và hiện gợi ý Cô My. Nhưng `recordSpellingResult` (dùng bởi `QuizView`, `SpellingView` và cả 6 mini-game) khi sai (`correct === false`) không hề tăng `srsLapses`! Kết quả là những từ học viên sai liên tục trong Quiz/Game bị bỏ lọt khỏi danh sách Leech.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cập nhật `recordSpellingResult` tăng `srsLapses: (w.srsLapses || 0) + 1` khi `correct === false` (giới hạn tăng tối đa 1 lần/ngày/từ để tránh nhiễu khi chơi game tốc độ). Đo hiệu quả: tăng độ chính xác nhận diện từ yếu `Leech` lên 100% trên mọi chế độ học.
   2. **Vị trí/Tính năng cụ thể:** Độ dài hàng đợi phiên ôn trong `FlashcardView.tsx` (`buildFlashcardSessionIds`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi có 100 thẻ đến hạn hoặc mới nạp, `FlashcardView` đổ toàn bộ vào 1 phiên duy nhất (`1 / 100`), gây áp lực tâm lý lớn và khó đạt cảm giác "hoàn thành + pháo hoa" trong các khung giờ rảnh ngắn 5–10 phút.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm bộ chọn cỡ phiên gọn nhẹ (`15 thẻ / 25 thẻ / Tất cả`) ngay hàng lọc của `FlashcardView` (mặc định 20 thẻ/chặng để tạo cảm giác thắng nhanh, cuối chặng có nút `Ôn tiếp chặng 20 thẻ sau`). Đo hiệu quả: tỷ lệ hoàn thành phiên ôn thẻ tăng ≥ 40% ở nhóm có >50 thẻ đến hạn.
   3. **Vị trí/Tính năng cụ thể:** Thanh công cụ của `WordlistView.tsx` (chế độ `Danh sách`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người học không có nút xuất danh sách từ đang lọc (VD: lọc riêng `Mới` + `Đang ôn` của 1 thư mục) ra file `.csv` hoặc bản in `PDF 2 cột` (từ Anh – nghĩa Việt – phiên âm) để tự mang theo ôn offline không cần nhìn màn hình.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút `Xuất danh sách` (CSV cho Excel/Anki và bản in A4 tối giản dùng `window.print()` stylesheet sạch) theo đúng bộ lọc đang chọn trong `WordlistView`. Đo hiệu quả: đạt ≥ 15% người dùng thường xuyên sử dụng xuất bảng từ yếu trước kỳ thi.
   4. **Vị trí/Tính năng cụ thể:** Gắn cờ thẻ lặp lại (`requeueForgottenCard`) trong `FlashcardView.tsx` (dòng 156–163).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi bấm `Quên`, thẻ được chèn lại sau 3 thẻ nhưng khi quay lại thì trông y hệt thẻ mới bình thường, không có nhãn `Ôn lại lần 2` để não chú ý tập trung hơn; đồng thời cứ mỗi thẻ bấm `Quên` là toast `"Sẽ lặp lại thẻ này..."` lại nhảy lên che màn hình.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chỉ hiển thị toast giải thích ở lần bấm `Quên` đầu tiên trong phiên, và gắn badge màu cam nhỏ `Lặp lại trong phiên` ở góc trên trái của thẻ khi nó xuất hiện lại sau 3 thẻ. Đo hiệu quả: giảm 90% nhiễu toast trong phiên ôn và tăng tỷ lệ nhớ đúng ở lần lặp lại thứ 2 lên ≥ 75%.
   5. **Vị trí/Tính năng cụ thể:** Bộ lọc `Loại từ` và `Độ thuộc` trên `VocabMindMap.tsx` khi có >60 từ.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dù có cơ chế tự thu gọn (`XMIND_AUTO_COLLAPSE_THRESHOLD`), nhưng khi người dùng muốn xem riêng các từ `Hay quên (Leech)` hoặc `Đến hạn hôm nay` trên MindMap thì chưa có tùy chọn gom theo `Đến hạn / Hay quên` để in một tấm sơ đồ "Cấp cứu từ hay quên".
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung thêm nhóm/lọc `Chỉ hiện từ yếu & đến hạn` ngay trên thanh công cụ `VocabMindMap`. Đo hiệu quả: người học xuất được sơ đồ PNG cô đọng 15–25 từ yếu dễ đọc trên giấy/iPad thay vì 100 từ dày đặc.

---

### U070
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U070` — Trương Gia Huy (Sinh viên năm 2, nhóm Tốc độ gõ phím 95 WPM)
   - **Trình độ/Chức danh:** SV năm 2 ngành Khoa học Dữ liệu — ĐH Khoa học Tự nhiên TP.HCM (TOEIC 700, cần 850+, dân code gõ phím cơ cực nhanh)
   - **Thiết bị & Bối cảnh thật:** Laptop ThinkPad X1 Carbon (Linux/Chrome 1440×900, bàn phím cơ 65%) ở phòng trọ Quận 10 + điện thoại OnePlus Nord; cực thích kiểu game đánh máy như ZType / Typeracer.
   - **Mục tiêu & Nỗi đau chính:** Muốn vừa ôn chính tả từ vựng khó TOEIC vừa rèn tốc độ phản xạ gõ phím tiếng Anh không cần nhìn bàn phím. Nỗi đau là các game gõ từ hay bị lỗi cân bằng thời gian giữa từ ngắn 4 chữ và từ dài 12 chữ, hoặc khóa nhầm mục tiêu khi nhiều từ trùng chữ cái đầu.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào thẳng `Đấu Trường Game` (`VocabArcadeView`) → `Không Chiến 2.0` (`AirCombatView`) chế độ gõ phím (`type`), thử bật `Mở rộng toàn đấu trường` (`expandedArena`), tốc độ `Nhanh`, dùng `EMP` quét màn hình và theo dõi chỉ số `WPM`.
   - Sang `Gỡ Bom Từ Vựng` (`WordBombGame`) chế độ `Gõ phím` (`type`), gỡ liên tiếp tới quả bom thứ 18 (lúc ngòi nổ tụt xuống còn `5.0 giây`) thì gặp từ 12 chữ cái và nổ tan tành; thử phím `Tab` đóng băng ngòi nổ.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) `Không Chiến 2.0` chạy Canvas 60fps thật sự mượt trên màn 1440px, có bắn laser, Boss vàng, sóng `EMP`, đếm tốc độ `WPM` và nút mở rộng khung chơi cực sướng tay như ZType; (2) Bộ chống nhảy dấu Unikey (`recoverEnglishFromVietnameseIme`) ở cả `AirCombatView`, `WordBombGame` và `SpellingView` là điểm cộng 10/10 cho người Việt hay quên bấm `Ctrl+Shift`; (3) Trong `Gỡ Bom` có các ô phản hồi từng chữ cái xanh/đỏ trực tiếp (`Wire-Cutter Letter Feedback Slots`) và phím `Tab` đóng băng ngòi nổ rất có tính chiến thuật.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Con Không Chiến 2.0 đánh máy đã tay thật sự, mà qua Gỡ Bom tới quả thứ 18 nó ép còn đúng 5 giây cho một từ dài 12 chữ kiểu 'headquarters' thì có mà gõ bằng niềm tin! Với lại bên Không Chiến 2 đĩa bay cùng bắt đầu bằng chữ 'co-' là không đổi mục tiêu được!"*
   - **Điểm hài lòng:** `8.3/10` | **Xác suất quay lại:** `87%` | **Xác suất trả tiền:** `55%` *(rất ấn tượng với độ mượt kỹ thuật của app, sẵn sàng mua Tự Học 149k/năm để nạp kho từ lớn chơi Không Chiến & Gỡ Bom).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Công thức tính thời gian ngòi nổ `nextFuse` trong `WordBombGame.tsx` (dòng 307: `Math.max(5000, 9500 - defusedSoFar * 250)`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Thời gian ngòi nổ giảm tuyến tính chỉ dựa trên số bom đã gỡ mà hoàn toàn bỏ qua độ dài của từ (`word.length`). Ở mốc 5.0 giây, gõ `memo` (4 chữ) quá dư thừa trong khi nhớ nghĩa rồi gõ `reimbursement` hay `manufacturing` (12–13 chữ) lại quá khắc nghiệt, khiến người chơi chết oan vì xác suất bốc trúng từ dài.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tính `nextFuse` theo công thức có trọng số độ dài từ: `baseMs + Math.max(0, wordLen - 5) * 380` (VD từ 12 chữ được cộng thêm ~2,6 giây so với từ 5 chữ, vẫn rút ngắn dần theo `defusedSoFar`). Đo hiệu quả: tỷ lệ chết do hết giờ ở nhóm từ ≥ 9 chữ cân bằng với nhóm từ ≤ 6 chữ (chênh lệch <10%).
   2. **Vị trí/Tính năng cụ thể:** Cơ chế khóa mục tiêu (Target Locking) trong `AirCombatView.tsx` (chế độ `type`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi màn hình có 2 đĩa bay cùng bắt đầu bằng chữ `c` (VD `confirm` ở trên cao và `contract` sắp chạm đáy), gõ chữ `c` khóa cứng mục tiêu đầu tiên mà không có phím `Esc` hoặc `Tab` để nhả khóa/chuyển sang đĩa bay gần đáy hơn, dễ mất máu oan.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ưu tiên khóa đĩa bay có vị trí `y` thấp nhất (gần tàu nhất) khớp tiền tố đang gõ, đồng thời hỗ trợ phím `Esc` để xóa chuỗi gõ/hủy khóa mục tiêu tức thì và `Shift` để kích hoạt `EMP`. Đo hiệu quả: giảm ≥ 40% số lần mất máu do xung đột trùng chữ cái đầu ở Wave 4+.
   3. **Vị trí/Tính năng cụ thể:** Bộ chọn nguồn từ riêng biệt trong `AirCombatView.tsx` vs `VocabArcadeView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `AirCombatView` lưu điểm cao vào `airCombatStats` của Zustand store và có riêng thanh chọn nguồn từ bên trong, khác biệt với 5 game còn lại (lưu `localStorage` và dùng nguồn chung của Hub). Ngoài ra, trong `AirCombatView`, nếu đổi nguồn từ bên trong game xong bấm quay lại Hub, bộ lọc ngoài Hub không đồng bộ theo.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thống nhất kiến trúc dữ liệu của cả 6 game về chung 1 slice `arcadeSlice` trong Zustand (đồng bộ Cloud), và đồng bộ hai chiều `sourceFilter` giữa `VocabArcadeView` và `AirCombatView`. Đo hiệu quả: 0 lệch số liệu thống kê giữa Hub và màn chơi `Không Chiến 2.0`.
   4. **Vị trí/Tính năng cụ thể:** Chế độ hiển thị chữ trên đĩa bay của `AirCombatView.tsx` (chế độ `type`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện ở chế độ gõ, đĩa bay hiện thẳng từ tiếng Anh (thiên về luyện đánh máy chép lại hơn là buộc não nhớ từ từ nghĩa tiếng Việt). Người học giỏi đánh máy dễ gõ theo phản xạ thị giác mà không đọc nghĩa.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tùy chọn 2 chế độ chơi trong `AirCombatView`: `Luyện gõ WPM (Hiện từ Anh + nghĩa)` và `Thử thách Trí nhớ (Chỉ hiện nghĩa Việt + chữ cái đầu để gõ bắn)`. Đo hiệu quả: tăng tỷ lệ ghi nhớ chủ động (Active Recall) sau khi chơi Không Chiến lên ≥ 30%.
   5. **Vị trí/Tính năng cụ thể:** Trải nghiệm bàn phím sau khi thua/kết thúc ván trong `WordBombGame.tsx` và `AirCombatView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dân gõ phím trên laptop đang đặt hai tay trên bàn phím, nhưng khi hiện màn `gameover` lại phải với tay cầm chuột bấm `Chơi lại ngay` (không có phím tắt `Enter` hay `R` để restart nhanh).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hỗ trợ nhấn `Enter` (sau độ trễ an toàn 700ms tránh bấm nhầm lúc đang gõ) để bắt đầu ván mới trên màn hình `ready` và `gameover` ở tất cả 6 mini-game. Đo hiệu quả: tăng số ván chơi trung bình mỗi phiên trên Desktop thêm ≥ 25%.

---

### U071
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U071` — Nguyễn Thị Thu Trang (Sinh viên năm 3, nhóm Cày nước rút TOEIC 1 tháng)
   - **Trình độ/Chức danh:** SV năm 3 ngành Tài chính – Ngân hàng — Học viện Ngân hàng Hà Nội (đang ở mức 500, cần chốt 650 trước kỳ xét tốt nghiệp sớm & học bổng)
   - **Thiết bị & Bối cảnh thật:** Laptop Dell Latitude (Windows 11, Edge) ở thư viện + iPhone 13 Pro (WiFi/4G); lịch dày đặc nên chỉ có 2 khung giờ 25 phút sáng và tối để cày từ vựng Tài chính/Văn phòng TOEIC.
   - **Mục tiêu & Nỗi đau chính:** Cần thuộc chắc nghĩa và mặt chữ bộ từ `Tài chính`, `Mua sắm`, `TOEIC 600–700` rồi kiểm tra lại nhanh bằng trắc nghiệm và chính tả. Nỗi đau là khi tự học thấy bộ từ của app có sẵn nhưng không rõ bộ nào trùng nhau, và làm Quiz xong muốn thi lại riêng mấy câu vừa sai thì không có nút.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào `Bộ từ có sẵn` (`VocabDeckLibrary`), tìm kiếm từ khóa `"tài chính"` và `"TOEIC"`, so sánh bộ `Mua Sắm, Giá Cả & Tiền Bạc` (kệ Daily) với các bộ `TOEIC Cốt lõi`.
   - Nạp 45 từ qua nút `+15 từ` (3 lần), sau đó vào `Luyện nhanh` → `Trắc nghiệm` (`QuizView`) chọn `20 câu`, lọc theo thư mục vừa nạp và bấm phím `1–4` / `Enter` để test tốc độ.
   - Chuyển tiếp sang `Chính tả` (`SpellingView`), thử bấm nút `Gợi ý` (`handleHint`) khi gặp cụm từ dài và để ý câu ví dụ đục lỗ.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) `QuizView` gọn sạch, hỗ trợ phím `1–4` chọn và `Enter` qua câu cực nhanh, có bộ lọc riêng `Yếu (mastery < 2)` rất thực tế; (2) `SpellingView` xử lý thông minh khi bấm `Gợi ý` (tự giữ phần tiền tố đúng người học đã gõ và bỏ qua dấu cách để lộ đúng chữ cái mới); (3) Nút `+15 từ` trong `VocabDeckLibrary` cho phép nạp từng đợt 15 từ mà không bị trùng với từ đã có.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Làm Quiz 20 câu xong bị sai 6 câu, hiện list 6 từ sai ở cuối bài rõ đẹp mà sao không có nút 'Làm lại riêng 6 câu sai này' vậy trời? Bấm 'Đề mới' nó lại bốc ngẫu nhiên lại mấy từ mình thuộc làu rồi!"*
   - **Điểm hài lòng:** `7.9/10` | **Xác suất quay lại:** `86%` | **Xác suất trả tiền:** `55%` *(giá 149k/năm cho Tự Học là quá rẻ so với mua sách giấy + khóa học từ vựng, dễ chốt thanh toán khi đang nước rút).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Màn hình kết thúc phiên `QuizView.tsx` (`wrongItems`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi kết thúc bài Quiz 10/20 câu, màn tổng kết liệt kê danh sách `wrongItems` nhưng chỉ có nút làm lại ngẫu nhiên toàn bộ hoặc đổi bộ lọc; không có nút `Ôn lại ngay N câu vừa sai` (giống chế độ Re-test mistake của Quizlet Learn).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút nổi bật `Luyện lại N từ vừa sai` ngay trong khung tổng kết `QuizView` (tạo ngay phiên Quiz mới chỉ gồm các từ trong `wrongItems`) và nút `Đưa vào Flashcard`. Đo hiệu quả: tỷ lệ người dùng làm thêm vòng sửa sai đạt ≥ 55%, tỷ lệ thuộc từ sai sau 24h tăng ≥ 30%.
   2. **Vị trí/Tính năng cụ thể:** Tùy chọn chiều hỏi trong `QuizView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `QuizView` hiện chỉ kiểm tra 1 chiều duy nhất (hiện từ tiếng Anh → chọn 1 trong 4 nghĩa tiếng Việt), không có nút chuyển sang chiều `Việt → Anh` hoặc `Nghe Audio → Chọn nghĩa` (cực kỳ quan trọng để luyện phản xạ TOEIC Part 1–4).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm 3 chip chọn chế độ trên thanh lọc `QuizView`: `Anh → Việt`, `Việt → Anh`, `Nghe → Nghĩa` (tương tự `FlashcardView`). Đo hiệu quả: thời lượng luyện tập trên `QuizView` tăng ≥ 35% và cải thiện phản xạ nghe từ đơn.
   3. **Vị trí/Tính năng cụ thể:** Dòng trạng thái `Đang học / Đã thuộc` và phần kết thúc vòng trong `SpellingView.tsx` (dòng 210–225).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong `SpellingView`, khi gõ hết danh sách từ trong thư mục (VD 15 từ), app chỉ bắn toast rồi lập tức reset vòng mới mà không có màn tổng kết phiên (tỷ lệ đúng/sai, danh sách từ hay gõ nhầm chính tả để nhìn lại 1 lượt).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị thẻ tổng kết cuối phiên cho `SpellingView` (tổng số từ đúng/sai, độ chính xác %, danh sách từ sai kèm so sánh chữ đã gõ vs chữ đúng, nút `Gõ lại từ sai`). Đo hiệu quả: tăng tỷ lệ hoàn tất vòng chính tả thứ 2 lên ≥ 40%.
   4. **Vị trí/Tính năng cụ thể:** Khung kết quả tìm kiếm trong `VocabDeckLibrary.tsx` (`query`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ô tìm kiếm trong `Bộ từ có sẵn` chỉ lọc theo `title`, `subtitle`, `badge`, `category` và 5 `previewWords` (chưa tìm được từ nằm ở vị trí thứ 6–50 của bộ). Nếu sinh viên gõ từ `"reimbursement"` hay `"dividend"` để xem nó nằm ở bộ TOEIC nào thì báo không tìm thấy.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung chỉ mục tìm kiếm nhẹ (`deck-search-index.json`, chỉ chứa mảng từ khóa của 44 bộ ~18KB) hoặc mở rộng `previewWords`/tags chủ đề để tìm ra đúng bộ chứa từ đang cần. Đo hiệu quả: tỷ lệ tìm thấy bộ từ phù hợp ở lần gõ đầu tiên tăng từ ~50% lên ≥ 85%.
   5. **Vị trí/Tính năng cụ thể:** Thao tác chuyển nhanh giữa 3 chế độ `Trắc nghiệm / Chính tả / Trò chơi` trong `VocabHubView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đang chọn lọc riêng thư mục `"TOEIC · Trung cấp 600–700"` ở `QuizView`, rồi bấm chuyển sang `SpellingView` hoặc `Trò chơi`, bộ lọc thư mục bị reset về `Tất cả`, buộc người dùng phải chọn lại thư mục lần thứ 3.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lưu `selectedVocabFolderId` chung ở mức `VocabHubView` (hoặc `sessionStorage`) để đồng bộ bộ lọc thư mục khi chuyển qua lại giữa `Ôn hôm nay`, `Trắc nghiệm`, `Chính tả` và `Trò chơi`. Đo hiệu quả: giảm 65% thao tác chọn lại dropdown thư mục trong mỗi phiên học.

---

### U072
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U072` — Phan Minh Quân (Sinh viên năm 2, nhóm Thích giải đố chữ nhẹ nhàng kiểu Wordscapes)
   - **Trình độ/Chức danh:** SV năm 2 ngành Quản trị Du lịch & Lữ hành — ĐH Kinh tế TP.HCM (UEH) (tiếng Anh giao tiếp B1, thích học từ vựng Du lịch, Khách sạn, Ăn uống)
   - **Thiết bị & Bối cảnh thật:** iPhone 11 (màn 414×896, dùng tay phải 1 tay là chính khi ngồi quán cà phê hoặc đi grab/bus); mê trò Wordscapes trên iOS nên rất để ý cảm giác ghép chữ và âm thanh thư giãn.
   - **Mục tiêu & Nỗi đau chính:** Muốn mở rộng vốn từ vựng Du lịch & Giao tiếp một cách thư giãn buổi tối không áp lực đồng hồ. Nỗi đau là ghép chữ dài 9–10 ký tự rất dễ bấm nhầm vị trí giữa từ và mất công gỡ từng ô.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Nạp 2 bộ `Du Lịch, Giao Thông & Hỏi Đường` và `Ăn Uống, Quán Xá & Nấu Ăn` từ `VocabDeckLibrary`.
   - Mở `Đấu Trường Game` → `Xếp Chữ Phá Đảo` (`WordScrambleGame`), chơi trọn 10 vòng để xem con thuyền chú Cú chèo tới rương kho báu trên đảo.
   - Thử bấm `Xáo chữ`, `Gợi ý`, gõ sai thứ tự chữ rồi chạm vào ô đáp án để tháo chữ, và kiểm tra xem các cụm từ 2 chữ trong bộ Du lịch (như `boarding pass`, `check in`) có được chơi không.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Hình ảnh con thuyền chú Cú đi dần qua 10 chặng tới đảo kho báu mở rương vàng cực kỳ dễ thương, đúng tinh thần giải trí thư giãn không áp lực thời gian; (2) Nút `Xáo chữ` giữ nguyên các chữ cái đã chọn ở trên ô đáp án (`stable tile IDs`) chứ không phá hỏng phần mình vừa ghép; (3) Sau khi ghép đúng hiện luôn nghĩa + đọc phát âm + câu ví dụ đầy đủ, giúp nhớ ngữ cảnh rất tốt.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Ghép chữ mà lỡ ghép sai là sau nửa giây nó xóa sạch bách nguyên cả 9 chữ cái bắt bấm lại từ đầu, ức chế dễ sợ! Với mấy cụm từ du lịch như 'boarding pass' hay 'check in' bị loại hết không xuất hiện trong game luôn á!"*
   - **Điểm hài lòng:** `8.1/10` | **Xác suất quay lại:** `85%` | **Xác suất trả tiền:** `25%` *(chỉ học từ vựng giải trí là chính, chưa gấp thi chứng chỉ nên sẽ dùng bản Free lâu dài trước khi cân nhắc mua).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Xử lý khi ghép sai ở `evaluateAnswer` trong `WordScrambleGame.tsx` (dòng 294–306).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi ghép đủ 8–10 chữ cái mà chỉ đảo nhầm 2 chữ ở cuối (VD gõ `INGREDINET` thay vì `INGREDIENT`), game rung đỏ rồi sau 480ms chạy `setPickedIds([])` xóa trắng toàn bộ tất cả các chữ đã ghép! Người chơi phải bấm lại từ chữ đầu tiên rất tốn công và bực mình.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi ghép sai, giữ nguyên các chữ đứng đúng vị trí (tô viền xanh nhẹ) và chỉ trả các chữ sai vị trí về khay dưới, hoặc giữ nguyên toàn bộ chữ đang có kèm nút `Xóa chữ cuối / Xóa hết` để người chơi tự sửa chỗ sai. Đo hiệu quả: giảm ≥ 50% số lần bấm `Bỏ qua (Skip)` ở các từ dài 7–10 chữ.
   2. **Vị trí/Tính năng cụ thể:** Bộ lọc `isSingleAlphaWord(w.word, 4, 10)` trong `WordScrambleGame.tsx` (dòng 54).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Các bộ `Du Lịch`, `Cụm Động Từ` (`phrasal`) và `Cụm Giao Tiếp Tự Nhiên` chứa rất nhiều cụm 2–3 từ (`boarding pass`, `check in`, `by the way`, `take off`), nhưng `WordScrambleGame` lọc cứng từ đơn không dấu cách nên gần như toàn bộ kệ `Cụm Động Từ` bị rơi về `CURATED_ARCADE_WORDS` thay vì từ trong sổ của người dùng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hỗ trợ cụm từ có dấu cách trong `WordScrambleGame` bằng cách hiển thị sẵn khoảng trống ngăn cách giữa các từ (chỉ xáo chữ cái bên trong từng từ hoặc cả cụm ≤ 14 ký tự). Đo hiệu quả: tăng tỷ lệ sử dụng từ cá nhân trong kệ `Cụm Động Từ` và `Du Lịch` từ <20% lên ≥ 85%.
   3. **Vị trí/Tính năng cụ thể:** Trạng thái mất toàn bộ `combo` khi ghép nhầm 1 lần trong `WordScrambleGame.tsx` (dòng 294).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Đang giữ chuỗi Combo x7 rất đẹp, chỉ vì bấm trượt ngón cái nhầm 1 chữ cuối trên iPhone là mất trắng về `combo = 0` dù chưa hề bấm `Bỏ qua`. Khác với trải nghiệm thư giãn không áp lực mà game hướng tới.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép "lần thử lại miễn phí đầu tiên" trên mỗi từ (giảm thưởng điểm `perfectBonus` chứ không reset trắng Combo về 0 ngay lần sai đầu; chỉ reset Combo khi sai lần 2 hoặc bấm `Bỏ qua`). Đo hiệu quả: tăng tỷ lệ đạt 2–3 sao ở người chơi Mobile lên ≥ 25%.
   4. **Vị trí/Tính năng cụ thể:** Âm thanh phát âm câu ví dụ sau khi giải đúng trong `WordScrambleGame.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi ghép xong từ, app đọc đúng từ đơn nhưng không có nút nghe nhanh cả câu ví dụ ngay trên thanh phản hồi kết quả (người học du lịch rất cần nghe ngữ điệu cả câu giao tiếp).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút icon loa nhỏ cạnh dòng câu ví dụ khi `feedback === 'correct' || feedback === 'skipped'` để nghe cả câu ngay trước khi bấm `Tiếp tục`. Đo hiệu quả: tăng tỷ lệ bấm nghe câu ví dụ đạt ≥ 30% số vòng chơi.
   5. **Vị trí/Tính năng cụ thể:** Nhạc nền `Nhạc nhẹ` (`bgmOn`) khi thoát ra vào lại trong `VocabArcadeView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nút bật/tắt `Nhạc nhẹ` và `SFX` chỉ nằm ở màn hình sảnh `Đấu Trường Game`. Một khi đã bấm vào chơi `Xếp Chữ Phá Đảo` (hay bất kỳ game nào trong 6 game), không có nút tắt/bật nhạc nền hay âm lượng ngay trong thanh header của game — muốn tắt nhạc giữa chừng khi có người nói chuyện phải thoát ra sảnh (mất luôn ván đang chơi ở vòng 8!).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đưa 2 nút nhỏ `BGM` và `SFX` lên thanh header của cả 6 màn chơi mini-game (đọc chung state từ `arcade-sfx.ts`). Đo hiệu quả: loại bỏ 100% trường hợp phải thoát mất ván chỉ để tắt nhạc nền.

---

### U073
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U073` — Đỗ Hải Yến (Sinh viên năm 3, nhóm Đánh giá sâu về FSRS & Giao diện ban đêm)
   - **Trình độ/Chức danh:** SV năm 3 ngành Quản trị Kinh doanh — ĐH Thương mại Hà Nội (TOEIC 610, mục tiêu 750 để ứng tuyển Management Trainee)
   - **Thiết bị & Bối cảnh thật:** Laptop HP Pavilion (Windows 11, Chrome, luôn bật Dark Mode từ 21h đến 23h30) + Samsung Galaxy A73; từng dùng Memrise và MochiMochi nên rất chú ý giao diện tối dịu mắt và cảm giác hoàn thành mục tiêu ngày.
   - **Mục tiêu & Nỗi đau chính:** Học từ vựng TOEIC đều đặn mỗi tối trước khi ngủ 30 phút mà không bị chói mắt. Nỗi đau là hay gặp tình trạng một số chỗ trong game hoặc thẻ ở Dark Mode vẫn sáng chói nền trắng/vàng, và không biết hôm nay mình còn thiếu mấy phút nữa là đạt kỷ lục.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Bật `Dark Mode` toàn app trong cài đặt, rồi lần lượt trải nghiệm `VocabHubView` → `FlashcardView`, `VocabDeckLibrary`, `WordlistView` (`Sơ đồ tư duy`), và vào `Đấu Trường Game` chơi `Match Rush 60s`, `Đấu Trùm RPG`, `Wordle Học Thuật`.
   - Kiểm tra độ tương phản chữ/nền trong Dark Mode ở từng màn hình, đặc biệt là thanh tiến độ `FlashcardView`, ô đáp án đúng/sai ở `Đấu Trùm RPG` (`#DCFCE7` / `#FEE2E2`), và bảng trắng trên `Wordle` canvas.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Dark Mode của `VocabHubView`, `FlashcardView` và `WordlistView` dùng biến CSS (`--card`, `--bg`, `--text`) dịu mắt, không bị đen kịt gắt mắt như nhiều web khác; (2) Nút `Gợi ý Tuần X` màu nổi trên `VocabDeckLibrary` tự động đẩy bộ từ đúng tuần lộ trình lên đầu danh sách cực thông minh; (3) Thanh `Nhiệm vụ 0/3` dạng popover trong `VocabArcadeView` gọn gàng, nhìn rõ từng vạch tiến độ `Chơi 2 ván / Combo x5 / Đúng 15 từ`.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Bật Dark Mode ngồi tắt đèn học mà vào Đấu Trùm RPG với Wordle xong mấy ô đáp án với khung thoại trắng bóc sáng rực cả mặt luôn, chói mắt muốn xỉu! Với lại trên chữ đáp án xanh lá nhạt ở Dark Mode nhìn chữ trắng bị mờ tịt!"*
   - **Điểm hài lòng:** `8.0/10` | **Xác suất quay lại:** `84%` | **Xác suất trả tiền:** `50%` *(rất thích tính năng lộ trình gắn thẳng vào bộ từ ở `VocabDeckLibrary`, khả năng cao mua Tự Học 149k/năm sau tuần trải nghiệm).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Màu chữ/nền khi khóa đáp án đúng/sai ở `VocabBossBattleGame.tsx` (dòng 940–948) khi bật `Dark Mode`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi chọn đáp án đúng trong `Đấu Trùm RPG`, nền nút đổi sang màu xanh nhạt cứng `#DCFCE7` (hoặc đỏ nhạt `#FEE2E2` khi sai) nhưng màu chữ không đổi sang màu tối (vẫn kế thừa màu chữ sáng của Dark Mode như `var(--text)` trắng/kem!), làm chữ đáp án bị chìm hoàn toàn vào nền sáng khi bật Dark Mode. (Khác với `WordBombGame` đã có sửa `textColor = '#14532D'`).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Sửa dứt điểm trong `VocabBossBattleGame.tsx` gán rõ `color: '#14532D'` cho nền `#DCFCE7` và `color: '#7F1D1D'` cho nền `#FEE2E2` (hoặc dùng token tối `rgba(22,163,74,0.22)` cho Dark Mode). Đo hiệu quả: đạt chuẩn tương phản WCAG AA ≥ 4.5:1 ở cả Light và Dark Mode.
   2. **Vị trí/Tính năng cụ thể:** Trạng thái nền sáng cứng trên `MatchRushGame.tsx` (thẻ nghĩa tiếng Việt `#FFFDF9` dòng 959) và khung thoại `#FFFDF7` trên canvas `WordleVocabGame.tsx` (dòng 277) trong `Dark Mode`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Các khối này hardcode nền trắng ngà trong khi phần còn lại của app đang ở Dark Mode buổi tối, tạo tương phản gắt gây mỏi mắt sau 10 phút chơi trong phòng tối.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đọc trạng thái theme (`document.documentElement.classList.contains('dark')` hoặc CSS variables) để tự chuyển nền khung thoại Wordle & cột nghĩa Match Rush sang tông tối dịu (`#1E293B` chữ `#F8FAFC`) khi Dark Mode bật. Đo hiệu quả: tỷ lệ người dùng Dark Mode duy trì phiên Arcade >10 phút vào khung 21h–24h tăng ≥ 25%.
   3. **Vị trí/Tính năng cụ thể:** Thông báo `Đã tự lưu` & thống kê nhỏ cuối phiên trong `FlashcardView.tsx` (dòng 403–439).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Màn hình `Hoàn thành phiên ôn tập!` chỉ báo tổng số lượt thẻ đã ôn (`reviewedCount`) và số thẻ lặp lại (`relearnCount`), không phân tách rõ hôm nay mình chấm bao nhiêu thẻ `Tốt/Dễ` vs `Khó/Quên` và ngày mai dự kiến có bao nhiêu thẻ đến hạn để chuẩn bị tâm lý.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị bảng tóm tắt 4 cột mini (`Quên / Khó / Tốt / Dễ`), % tỷ lệ nhớ phiên này và dòng `"Ngày mai dự kiến đến hạn: X thẻ"` ngay màn hoàn thành `FlashcardView`. Đo hiệu quả: tăng tỷ lệ quay lại đúng lịch vào ngày hôm sau (D1 retention) lên ≥ 12%.
   4. **Vị trí/Tính năng cụ thể:** Gợi ý lộ trình `Gợi ý Tuần X` trên `VocabDeckLibrary.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nút `Gợi ý Tuần 1` đẩy đúng bộ lên đầu rất hay, nhưng không giải thích bộ này gắn với kỹ năng nào trong tuần (VD "Học xong 50 từ này để làm Bộ Đề TOEIC 600–700 · Bộ 1 đỡ vấp Part 5") và cũng không có nút lọc nhanh `"Chỉ xem bộ theo Lộ trình của tôi"`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm chip lọc `"Theo Lộ trình"` trên thanh kệ `VOCAB_DECK_SHELVES` và hiển thị dòng mô tả ngắn liên kết tuần học trên thẻ có badge `Gợi ý Tuần X`. Đo hiệu quả: tỷ lệ sinh viên nạp đúng bộ từ theo lộ trình mục tiêu tăng ≥ 30%.
   5. **Vị trí/Tính năng cụ thể:** Popover `Nhiệm vụ 0/3` trong `VocabArcadeView.tsx` (dòng 431–481) trên Mobile `390px`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Popover mở bằng `absolute right-0 w-72`, không tự đóng khi bấm ra ngoài màn hình (`click outside`), và trên màn hình Mobile nếu nút nằm lệch trái trong hàng `flex-wrap` thì bảng rộng `288px` dễ bị cắt lẹm mép trái màn hình.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung listener đóng popover khi bấm ngoài / nhấn `Escape`, và trên `< 640px` hiển thị dạng bottom sheet / `fixed inset-x-4` căn giữa an toàn. Đo hiệu quả: 0 lỗi tràn/cắt popover nhiệm vụ trên mọi kích thước màn hình từ 360px trở lên.

---

### U074
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U074` — Lý Gia Bảo (Sinh viên năm 3, nhóm Hay tự thêm từ chuyên ngành)
   - **Trình độ/Chức danh:** SV năm 3 ngành Công nghệ Thông tin — ĐH FPT Đà Nẵng (đọc tài liệu tiếng Anh hàng ngày, cần TOEIC 750+ và tích lũy từ chuyên ngành phần mềm)
   - **Thiết bị & Bối cảnh thật:** Laptop Asus ROG + màn hình rời 27" ở phòng trọ Ngũ Hành Sơn; hay vừa đọc tài liệu/làm bài vừa mở tab WordNest bên cạnh để lưu từ mới và phân loại vào các thư mục riêng (`Backend`, `TOEIC Part 7`, `Phrasal Verbs`).
   - **Mục tiêu & Nỗi đau chính:** Cần luồng `Thêm từ mới` cực nhanh (gõ từ → Enter lưu luôn, không phải rời tay khỏi bàn phím) và hệ thống phân loại/tìm kiếm sổ từ mạnh mẽ. Nỗi đau là tự động tra từ hay điền nghĩa quá chung chung hoặc chậm 0.5s, và khi thêm nhiều từ liên tiếp vào cùng 1 thư mục lại phải chọn lại thư mục hoặc mất focus ô nhập.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở `Từ vựng` → bấm `Thêm từ mới` (`AddWordView`), gõ thử 12 từ đơn và cụm từ (`scalable`, `throughput`, `carry out`, `follow up on`, `reimburse`) để kiểm tra tốc độ và chất lượng auto-lookup `/api/lookup`.
   - Thử bấm nút đổi câu ví dụ (`handleRerollExample`), chọn thư mục, bấm `Lưu`, rồi tiếp tục gõ từ thứ 2 → nhận ra ô `Từ tiếng Anh` mất focus và phải bấm chuột lại, còn `category` (chủ đề) bị reset rỗng.
   - Chuyển sang `Sổ từ của tôi` (`WordlistView`), gõ tìm từ và thử gán nhiều thư mục cho cùng 1 từ qua `folderPickerWord`.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Tính năng tự động tra `/api/lookup` sau 550ms tự điền luôn phiên âm IPA, nghĩa tiếng Việt, loại từ, mức độ và ví dụ (kèm nút đổi ví dụ) giúp thêm 1 từ chỉ mất 5 giây thay vì 30 giây như Anki; (2) Có chống lặp từ và giữ lại các dòng sai định dạng khi nhập hàng loạt (`setBulkText(invalidLines.join('\n'))`) rất thông minh; (3) Khả năng gắn 1 từ vào nhiều thư mục cùng lúc (`folderIds[]`) linh hoạt giống tag của Notion.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Cái auto-lookup ngon thiệt, nhưng thêm xong 1 từ nó không tự đưa con trỏ lại ô nhập từ mới, lại còn xóa luôn cái Chủ đề mình vừa gõ nên thêm liền 15 từ mà bấm chuột mỏi tay quá!"*
   - **Điểm hài lòng:** `7.3/10` | **Xác suất quay lại:** `77%` | **Xác suất trả tiền:** `50%` *(sẵn sàng trả 149k/năm vì dùng WordNest như từ điển cá nhân FSRS dài hạn, miễn là workflow thêm/quản lý từ nhanh mượt).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Hàm `handleSubmit` trong `AddWordView.tsx` (dòng 113–145).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi thêm thành công 1 từ, `handleSubmit` xóa trắng `category` và không gọi `wordInputRef.current?.focus()`. Người dùng muốn thêm liên tục 15 từ cùng chủ đề `"IT Docs"` phải gõ lại chủ đề và click chuột lại vào ô đầu tiên 15 lần.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự động focus lại `wordInputRef.current?.focus()` ngay sau khi thêm thành công, và thêm checkbox nhỏ `"Giữ nguyên Chủ đề & Thư mục cho từ tiếp theo"` (mặc định bật). Đo hiệu quả: giảm 50% thời gian nhập liên tiếp 10 từ cá nhân (từ ~90 giây xuống ~45 giây).
   2. **Vị trí/Tính năng cụ thể:** Kết quả tra từ tự động `/api/lookup` cho cụm động từ (`Phrasal Verbs`) và đa nghĩa trong `AddWordView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi gõ cụm từ 2–3 chữ (như `follow up on` hoặc từ đa nghĩa TOEIC như `account`, `address`, `book`), auto-lookup chỉ đổ duy nhất 1 nghĩa mặc định đầu tiên vào ô `Nghĩa`, không hiện 2–3 chip gợi ý nghĩa khác để người dùng bấm chọn nhanh nghĩa TOEIC/chuyên ngành đúng ngữ cảnh.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nếu `/api/lookup` trả về nhiều nghĩa (theo từng từ loại), hiển thị 2–4 chip gợi ý nghĩa ngay dưới ô `Nghĩa tiếng Việt` để chạm 1 lần thay thế hoặc nối thêm nghĩa. Đo hiệu quả: giảm ≥ 45% tỷ lệ người dùng phải tự xóa và gõ lại nghĩa tay.
   3. **Vị trí/Tính năng cụ thể:** Cảnh báo từ trùng lặp ngay lúc gõ trong `AddWordView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `AddWordView` đã tính sẵn `ownedWordSet` (dòng 62) nhưng không kiểm tra nó trên ô nhập từ đơn! Người dùng phải gõ xong, đợi lookup xong, bấm nút Lưu rồi mới bị toast báo lỗi từ đã tồn tại.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Kiểm tra `ownedWordSet.has(word.trim().toLowerCase())` ngay khi ngừng gõ 200ms để hiện badge cảnh báo màu vàng `"Từ này đã có trong sổ của bạn"` kèm link `Xem/Sửa từ này` và vô hiệu hóa nút Lưu trùng. Đo hiệu quả: giảm 100% thao tác nhập thừa cho từ đã có sẵn.
   4. **Vị trí/Tính năng cụ thể:** Ô tìm kiếm trong `WordlistView.tsx` (dòng 175–179) đối với tiếng Việt có dấu / không dấu.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Bộ lọc tìm kiếm so khớp chuỗi trực tiếp (`w.meaning.toLowerCase().includes(q)`). Khi đang tắt bộ gõ tiếng Việt (do vừa học tiếng Anh xong) mà gõ không dấu `"hop dong"` hoặc `"hoa don"` thì không tìm ra `"hợp đồng"` / `"hóa đơn"`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chuẩn hóa chuỗi bỏ dấu tiếng Việt (`normalize('NFD').replace(/[\u0300-\u036f]/g, '')`) cho cả từ khóa tìm kiếm và trường `meaning/category` trong `WordlistView` và `VocabDeckLibrary`. Đo hiệu quả: tỷ lệ tìm kiếm không ra kết quả (zero-result search) giảm ≥ 40%.
   5. **Vị trí/Tính năng cụ thể:** Tính năng nhập hàng loạt kèm tự động tra phiên âm/ví dụ trong `AddWordView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi dán 20 dòng `từ | nghĩa` ở mục Bulk Add, toàn bộ 20 từ được lưu không có phiên âm IPA và không có câu ví dụ — người học phải vào tận tab `Tiến độ` tìm nút `Nạp phiên âm hàng loạt` (nằm khá khuất và không tự bổ sung ví dụ).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Sau khi `handleBulkSubmit` thêm xong, hiển thị ngay nút `"Tự động điền IPA & ví dụ cho N từ vừa thêm"` ngay tại `AddWordView` (chạy ngầm theo batch 5 từ/lần). Đo hiệu quả: tỷ lệ từ nhập tay có đủ IPA + ví dụ tăng từ <20% lên ≥ 85%.

---

### U075
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U075` — Ngô Phương Thảo (Sinh viên năm 2, nhóm Chuyển từ Duolingo, thích thi đua bạn bè)
   - **Trình độ/Chức danh:** SV năm 2 ngành Truyền thông Đa phương tiện — Học viện Báo chí & Tuyên truyền (mức B1, mục tiêu TOEIC 650+ cùng nhóm bạn 4 người trong CLB)
   - **Thiết bị & Bối cảnh thật:** iPhone 14 (4G Viettel) hay học nhóm ở quán trà sữa hoặc cà phê cuối tuần cùng hội bạn; từng giữ streak Duolingo 240 ngày chủ yếu vì có Bảng xếp hạng tuần (League) và nhiệm vụ đôi với bạn.
   - **Mục tiêu & Nỗi đau chính:** Rất cần cảm giác cạnh tranh vui vẻ với bạn bè trong game từ vựng để có động lực mở app mỗi ngày. Nỗi đau là chơi `Đấu Trường Game` trên WordNest rất hay nhưng chỉ chơi một mình với kỷ lục bản thân, không khoe được điểm hay thách đấu bạn cùng phòng.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Rủ 2 bạn cùng phòng cùng mở `VocabArcadeView` chơi đua điểm `Match Rush 60s` trên cùng bộ `Cảm Xúc & Tính Cách Con Người` (50 từ), rồi tự chụp màn hình điện thoại gửi vào nhóm Messenger so xem ai cao điểm hơn.
   - Kiểm tra xem `Đấu Trường Game` có bảng xếp hạng tuần, nút chia sẻ thẻ kỷ lục game hay thách đấu 1 bộ từ không → phát hiện chỉ có `Thẻ Khoe Thành Tích` bên tab `Tiến độ` (cho điểm TOEIC), không có cho Arcade.
   - Quan sát thanh `Lv.2 · 110/180 XP · 9/18 Sao` và thử xem xu (`coins` trong `ArcadeProfile`) dùng để làm gì → phát hiện app cộng `coins` ngầm nhưng hoàn toàn không hiển thị hay dùng `coins` ở đâu!
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Nhịp chơi 60 giây của `Match Rush 60s` cực kỳ hợp để rủ bạn ngồi cạnh bấm đua xem ai đạt `Fever Mode` và `Bóng Vàng x2` trước; (2) 6 tấm poster bìa game có bảng 3 sao `0–3 ★` và điểm kỷ lục cúp vàng nhìn rất muốn cày cho kín `18/18 sao`; (3) Bộ từ `Cảm Xúc & Tính Cách` và `Cụm Giao Tiếp Tự Nhiên` cực sát văn nói thực tế chứ không khô cứng sách giáo khoa.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Game ngon thế này mà chơi cứ lủi thủi một mình kiểu offline ý! Giá mà có nút 'Thách đấu bạn bè' gửi link 10 câu Match Rush hoặc Bảng xếp hạng tuần như Duolingo thì cả phòng mình kéo nhau tải app liền luôn!"*
   - **Điểm hài lòng:** `7.7/10` | **Xác suất quay lại:** `81%` | **Xác suất trả tiền:** `40%` *(dễ mua chung gói CLB 39k/tháng nếu rủ được nhóm bạn trong CLB cùng chơi và thi đua).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Tính năng chia sẻ kỷ lục & thách đấu từ màn hình tổng kết 6 game trong `VocabArcadeView.tsx` (`MatchRushGame`, `VocabBossBattleGame`, `WordBombGame`, `AirCombatView`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi phá kỷ lục `1.240 điểm · 3 Sao` ở `Match Rush 60s` hay hạ gục Boss tầng 5, không có nút `Chia sẻ thành tích` (tạo ảnh Story dọc đẹp như `ShareableResultCardModal`) hay gửi link thách đấu `"Đố bạn vượt qua 1.240 điểm ở bộ từ này!"`, bỏ lỡ kênh lan truyền tự nhiên mạnh nhất ở nhóm sinh viên.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút `Khoe điểm / Thách bạn` ngay màn tổng kết 6 game (tạo thẻ ảnh dọc 9:16 có tên game, số sao, điểm kỷ lục, chuỗi combo & QR/link mời vào đúng bộ từ đó). Đo hiệu quả: đạt tỷ lệ chia sẻ ≥ 8% trên các ván đạt kỷ lục mới hoặc 3 sao, tăng lượt đăng ký mới tự nhiên (viral K-factor).
   2. **Vị trí/Tính năng cụ thể:** Hệ thống `coins` và `xp` trong `src/lib/vocab-arcade.ts` (`ArcadeProfile`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `vocab-arcade.ts` đang tính và lưu cả `xp` lẫn `coins`, nhưng giao diện `VocabArcadeView` chỉ hiện `Lv.X` và `XP`, còn `coins` bị ẩn và không đổi được bất cứ phần thưởng gì (như `Streak Freeze`, khung avatar Cú, hay vật phẩm `Đóng băng/EMP` khởi đầu game). Lên `Lv.5` hay `Lv.7` chỉ đổi dòng chữ danh hiệu, giảm động lực cày dài hạn sau tuần đầu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị số Xu (`coins`) trên thanh Arcade và mở 1 "Góc Đổi Thưởng Nhỏ" dùng Xu đổi `Khiên bảo vệ chuỗi ngày (Streak Freeze)`, 3–4 skin mũ/phụ kiện cho Chú Cú trong game (Cú Thám Tử, Cú Phi Hành Gia, Cú Tốt Nghiệp). Đo hiệu quả: tăng tỷ lệ hoàn thành 3/3 Nhiệm vụ Arcade mỗi ngày lên ≥ 40%.
   3. **Vị trí/Tính năng cụ thể:** Bảng xếp hạng nhẹ (`Weekly Leaderboard`) trong `VocabArcadeView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên quen Duolingo thiếu cảm giác cộng đồng khi cày Arcade một mình; ngay cả nhóm dùng gói `CLB / Lớp học` cũng không thấy ai trong CLB đang dẫn đầu tuần này.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tab/modal `Bảng Xếp Hạng Tuần` (chỉ hiện Top 20 theo XP học tuần này — gom cả ôn Flashcard + Arcade để khuyến khích học thật chứ không chỉ cày game, kèm tùy chọn ẩn danh cho người hướng nội). Đo hiệu quả: tăng D14 retention nhóm sinh viên năm 2–3 thêm ≥ 15%.
   4. **Vị trí/Tính năng cụ thể:** Điều kiện tính điểm `Nhiệm vụ hôm nay` trong `src/lib/vocab-arcade.ts` (`getDailyQuestItems`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ba nhiệm vụ ngày của Arcade (`Chơi 2 ván bất kỳ`, `Đạt chuỗi Combo x5`, `Ghi nhớ đúng 15 từ`) ngày nào cũng lặp y hệt nhau không đổi mới, sau 4 ngày người chơi không còn cảm giác tò mò muốn mở hộp `Nhiệm vụ` nữa.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tạo bộ 10–12 mẫu nhiệm vụ ngày xoay vòng theo ngày (VD: `Hạ gục Boss tầng 3`, `Đạt 400 điểm ở Match Rush`, `Giải đúng 3 từ Wordle`, `Gỡ 8 quả bom liên tiếp`, `Ôn 10 từ Đến hạn bằng Game`). Đo hiệu quả: tăng độ đa dạng sử dụng cả 6 game thay vì chỉ chơi 1 game quen thuộc (số game trung bình/tuần/user tăng từ 1.8 lên ≥ 3.2).
   5. **Vị trí/Tính năng cụ thể:** Ngưỡng 3 sao (`STAR_THRESHOLDS`) trong `src/lib/vocab-arcade.ts` (dòng 296–303).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong sảnh `Đấu Trường Game`, thẻ mỗi game hiện `0/3 sao` nhưng không hề giải thích cần đạt bao nhiêu điểm để lấy 1 sao, 2 sao, 3 sao (VD `Match Rush`: 160 / 420 / 850; `Boss Battle`: 200 / 650 / 1350). Người chơi đạt 810 điểm chỉ được 2 sao mà không biết mình chỉ thiếu đúng 40 điểm nữa là lên 3 sao để bấm chơi lại ngay!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị rõ thanh mốc sao (VD `"Thiếu 40 điểm nữa để đạt ★★★ (850đ)"`) ngay dưới phần sao trong `GameReviewStrip` cuối ván và tooltip trên thẻ game. Đo hiệu quả: tăng tỷ lệ bấm `Chơi lại ngay` ở các ván sát mốc sao lên ≥ 45%.

---

### U076
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U076` — Vũ Quang Minh (Sinh viên năm 3, nhóm Tối ưu thời gian bằng bàn phím & Desktop)
   - **Trình độ/Chức danh:** SV năm 3 ngành Kỹ thuật Phần mềm — ĐH Công nghệ Thông tin (UIT — ĐHQG TP.HCM) (TOEIC 720, cần 850 để tốt nghiệp loại giỏi)
   - **Thiết bị & Bối cảnh thật:** Laptop Lenovo Legion (Windows 11, màn 16" 1920×1200) chạy bản Web và thử cả bản Electron Desktop; quen dùng phím tắt `Ctrl+K`, Vim/VSCode, cực thích các game điều khiển hoàn toàn bằng bàn phím.
   - **Mục tiêu & Nỗi đau chính:** Cần ôn thật nhanh 50 từ/ngày bằng Flashcard + `Match Rush 60s` bằng phím tắt `1–5` & `Q–T`, và dùng `CommandPalette (Ctrl+K)` tìm từ nhanh. Nỗi đau là hay gặp bất đồng bộ giữa hướng dẫn phím tắt và thực tế hoạt động trên trình duyệt.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở `Match Rush 60s` (`MatchRushGame`), đọc hướng dẫn trên màn Ready: *"Bấm trực tiếp vào bong bóng trên màn hình hoạt hình (hoặc phím tắt 1–5 & Q–T)"* → vào trận bấm thử phím `1–5` và `Q–T` với tốc độ cao để leo Combo x15.
   - Chuyển sang `Đấu Trùm RPG` (`VocabBossBattleGame`) dùng phím `1–4` / `A–D` chém Boss và `Space` tung Tuyệt chiêu, thử tìm phím tắt cho nút `Hồi máu` (`handleTacticalHeal`) nhưng không có.
   - Thử bấm `Ctrl+K` (`CommandPalette`) lúc đang mở `FlashcardView` và `Wordle` để tra nhanh một từ trong sổ.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) `Match Rush 60s` hỗ trợ hẳn phím tắt `1–5` (cột trái) & `Q–T` (cột phải) cực kỳ sướng tay cho dân gõ 10 ngón — nối 30 cặp trong 60 giây cảm giác như chơi osu!; (2) `Đấu Trùm RPG` cho dùng cả `1–4` lẫn `A–D` và `Space` bắn Tuyệt chiêu, lại tạm dừng vòng lặp `requestAnimationFrame` khi chuyển tab (`visibilitychange`) không ăn CPU laptop; (3) `Wordle`, `WordBomb` và `AirCombat` đều có guard bảo vệ Unikey nên không bao giờ phải tắt bộ gõ tiếng Việt.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Con Match Rush bấm 1–5 với Q–T cuốn vãi chưởng, nhưng trên bong bóng cột trái phải nó không in số 1..5 với chữ Q..T lên cạnh bóng nên lúc mới chơi cứ phải đếm nhẩm từ trên xuống dưới mất nửa giây!"*
   - **Điểm hài lòng:** `8.4/10` | **Xác suất quay lại:** `89%` | **Xác suất trả tiền:** `60%` *(đánh giá rất cao chất lượng kỹ thuật của app, sẵn sàng ủng hộ 149k/năm Tự Học ngay).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Hiển thị nhãn phím tắt trên 10 bong bóng trong canvas của `MatchRushGame.tsx` (chế độ Desktop).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Màn hình Ready quảng cáo phím tắt `1–5` & `Q–T`, nhưng khi vào sân chơi Canvas lại không vẽ huy hiệu phím `[1]..[5]` bên cột Anh và `[Q]..[T]` bên cột Việt (hoặc chỉ mơ hồ phải tự đếm hàng). Khi nối nhanh tốc độ cao rất dễ nhìn nhầm hàng 3 thành hàng 4, gãy chuỗi Combo.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Vẽ badge phím tắt bo tròn nhỏ `[1]`..`[5]` ở mép trái bóng tiếng Anh và `[Q]`..`[T]` ở mép phải bóng nghĩa Việt trên canvas Desktop (`>= 640px`). Đo hiệu quả: tăng tỷ lệ sử dụng phím tắt ở `Match Rush` Desktop lên ≥ 55% và tăng điểm trung bình thêm ≥ 20%.
   2. **Vị trí/Tính năng cụ thể:** Phím tắt cho kỹ năng `Hồi máu` (`handleTacticalHeal`) trong `VocabBossBattleGame.tsx` (dòng 730–752).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `VocabBossBattleGame` đã gắn phím `1–4` / `A–D` để tấn công và `Space` để tung `Tuyệt Chiêu`, nhưng nút `Hồi máu` (tốn 50% Nộ) hoàn toàn không có phím tắt. Đang máu đỏ ở tầng 4–5 phải rời tay tìm chuột bấm `Hồi máu` giữa lúc đồng hồ 7 giây đang đếm ngược rất dễ mất lượt.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn phím tắt `H` (hoặc `E`) cho `Hồi máu` khi `rage >= 50 && heroHp < HERO_MAX_HP` và in nhãn nhỏ `[H]` trên nút `Hồi máu`, `[Space]` trên nút `Tuyệt Chiêu`. Đo hiệu quả: tăng tỷ lệ dùng kỹ năng hồi máu đúng thời điểm lên ≥ 40%, tăng tỷ lệ qua Boss tầng 5.
   3. **Vị trí/Tính năng cụ thể:** Phím tắt trong `Xếp Chữ Phá Đảo` (`WordScrambleGame.tsx`) trên Desktop.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dù `WordScrambleGame` có hỗ trợ gõ phím chữ cái từ bàn phím, giao diện không hiển thị bất kỳ gợi ý nào cho biết người dùng có thể gõ thẳng từ bàn phím + `Backspace` + `Enter` thay vì bấm chuột từng viên chữ gỗ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị dòng mẹo phím tắt tinh gọn dưới khay chữ trên Desktop (`Gõ phím A–Z để ghép nhanh · Backspace xóa · Tab gợi ý · Enter qua vòng`). Đo hiệu quả: giảm 40% thời gian hoàn thành 10 vòng trên Desktop.
   4. **Vị trí/Tính năng cụ thể:** Bảo vệ phím tắt toàn cục khi `CommandPalette` (`[role="dialog"]`) mở trong các game `WordleVocabGame.tsx`, `VocabBossBattleGame.tsx`, `WordScrambleGame.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `FlashcardView` và `QuizView` đều kiểm tra cẩn thận `if (document.querySelector('[role="dialog"]')) return;`, nhưng `Wordle`, `BossBattle` và `WordScramble` lại không kiểm tra `[role="dialog"]` (chỉ check `INPUT/TEXTAREA`). Nếu một modal/dialog khác mở lên (như `QuickHelpModal` hay `AccountProfileModal`), bấm `Enter` hoặc `Space` vẫn có thể vô tình kích hoạt thao tác trong game phía sau.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung kiểm tra `if (document.querySelector('[role="dialog"]')) return;` đồng nhất vào toàn bộ keyboard listener của cả 6 mini-game. Đo hiệu quả: triệt tiêu 100% lỗi xung đột phím tắt giữa modal và game.
   5. **Vị trí/Tính năng cụ thể:** Khả năng xem nhanh thống kê FSRS chi tiết của từng từ trong `WordlistView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên bảng Desktop của `WordlistView`, cột `Thuộc` chỉ hiện 3 chấm tròn `mastery` (`0..3`), không hiện ngày đến hạn (`srsDue`), độ ổn định (`srsStability`) hay số lần quên (`srsLapses`). Dân thích dữ liệu như mình muốn sắp xếp theo "Sắp quên nhất" hoặc "Quên nhiều nhất" mà dropdown `sortBy` chỉ có 6 lựa chọn cơ bản.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung 2 tùy chọn sắp xếp `Đến hạn sớm nhất (FSRS)` và `Hay quên nhất (Lapses)` trong `WordlistView`, đồng thời hiển thị tooltip ngày ôn kế tiếp & % xác suất nhớ khi di chuột vào 3 chấm `Thuộc`. Đo hiệu quả: tăng khả năng tự kiểm soát chất lượng kho từ cho người học nâng cao.

---

### U077
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U077` — Trần Khánh Vy (Sinh viên năm 2, nhóm Hay nản, dễ mất tập trung)
   - **Trình độ/Chức danh:** SV năm 2 ngành Kinh tế Đầu tư — ĐH Kinh tế Đà Nẵng (mức A2, mục tiêu TOEIC 550+ để qua học phần tiếng Anh 3)
   - **Thiết bị & Bối cảnh thật:** Samsung Galaxy A34 (màn 6.6", 4G MobiFone), hay nằm trên giường lướt TikTok rồi tự nhắc bản thân mở app học 10 phút trước khi ngủ.
   - **Mục tiêu & Nỗi đau chính:** Cần app mở lên là biết ngay phải bấm nút gì trong 3 giây đầu, học ngắn 5–10 phút mà có cảm giác "thắng" ngay. Nỗi đau là mở app lên thấy nhiều tab, nhiều chữ và nhiều bộ từ quá lại bị ngợp rồi quay lại lướt TikTok.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Lần đầu mở tab `Từ vựng` (`VocabHubView`) khi sổ từ còn 0 từ → thấy màn `EmptyVocabState`, bấm chọn `Bộ từ có sẵn` (`VocabDeckLibrary`) thấy danh sách dài 44 bộ từ (2.200 từ) hơi choáng vì không biết chọn bộ nào ngoài 1 bộ có badge `Gợi ý Tuần 1`.
   - Nạp `+15 từ` bộ `Đời Sống & Sinh Hoạt Hằng Ngày`, qua `Ôn hôm nay` (`FlashcardView`) lật 15 thẻ và bấm đánh giá 4 mức `Quên / Khó / Tốt / Dễ` nhưng bối rối không hiểu sự khác nhau giữa `Khó` và `Tốt` khi mới học thẻ lần đầu.
   - Chuyển sang `Luyện nhanh` → `Trắc nghiệm`, rồi thử bấm `Chính tả` thấy phải gõ tay trên điện thoại hơi mệt nên quay sang `Trò chơi` chơi `Gỡ Bom` chế độ trắc nghiệm 4 lựa chọn (`choice`).
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) `Gỡ Bom Từ Vựng` trên điện thoại tự động chuyển sang chế độ 4 nút bấm trắc nghiệm (`choice`) cực kỳ tinh tế, không bắt mình vừa chạy ngòi nổ vừa gõ phím ảo loạn xạ; (2) Có pháo hoa (`confetti`) nổ bùm khi học xong phiên Flashcard tạo cảm giác hoàn thành rất vui; (3) Có nút `+15 từ` nên không bị áp lực phải học cả cục 50 từ.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Ủa mấy bạn ơi, mới lật thẻ lần đầu mà hiện 4 nút Quên / Khó / Tốt / Dễ, cả nút Khó với Tốt đều ghi '1 ngày' hay '2 ngày' thì mình biết bấm cái nào bây giờ? Với 44 bộ từ kéo mỏi tay quá mà không thấy phân theo trình độ Mất gốc / Trung bình / Giỏi!"*
   - **Điểm hài lòng:** `7.1/10` | **Xác suất quay lại:** `75%` | **Xác suất trả tiền:** `55%` *(nếu app dẫn dắt từng bước dễ hiểu như MochiMochi để mình không bỏ giữa chừng, sẵn sàng bỏ 149k/năm tự ép mình học).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** 4 nút đánh giá FSRS (`Quên / Khó / Tốt / Dễ`) cho **thẻ mới học lần đầu** trong `FlashcardView.tsx` (dòng 745–770).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người mới (chưa từng dùng Anki) gặp 4 mức đánh giá ngay từ thẻ đầu tiên dễ bị phân vân giữa `Khó` và `Tốt`, gây mệt mỏi ra quyết định (decision fatigue) và bấm đại cho xong.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung chế độ hiển thị đơn giản 2 nút `Chưa nhớ / Đã nhớ` (tương ứng `Quên / Tốt`) dành cho người mới (có công tắc chuyển sang `Chuẩn 4 mức FSRS` cho người quen Anki), kèm tooltip giải thích ngắn 1 dòng ở lần lật thẻ đầu tiên. Đo hiệu quả: giảm thời gian dừng phân vân trên mỗi thẻ của người mới từ ~4,2s xuống ~1,8s, tăng tỷ lệ hoàn thành phiên đầu tiên lên ≥ 80%.
   2. **Vị trí/Tính năng cụ thể:** Bộ lọc trình độ trong `VocabDeckLibrary.tsx` (hiện chỉ lọc theo kệ `daily / toeic / phrasal / ielts`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên Mobile, 44 bộ từ xếp dọc 1 cột kéo cực dài. Sinh viên mức A2 mất gốc mở `Tất cả bộ từ` nhìn thấy lẫn lộn `TOEIC 900+`, `IELTS C1`, `A1–A2`, dễ bị ngợp và chọn nhầm bộ quá khó rồi nản.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm bộ lọc trình độ nhanh (`Dễ · A1–A2`, `Vừa · TOEIC 500–700`, `Khó · 750+`) và mặc định hiện trước 3 bộ đề xuất phù hợp nhất với kết quả Onboarding ở khu vực `"Bắt đầu từ đây"` trên đầu `VocabDeckLibrary`. Đo hiệu quả: giảm tỷ lệ người mới nạp nhầm bộ vượt trình độ xuống <5%.
   3. **Vị trí/Tính năng cụ thể:** Chế độ `Chính tả` (`SpellingView.tsx`) trên thiết bị Mobile (`< 640px`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên điện thoại, bàn phím ảo (Gboard/iOS) mặc định bật tự sửa chính tả hoặc gợi ý từ phía trên bàn phím (vô tình làm lộ đáp án!) hoặc che mất nửa khung ví dụ, khiến sinh viên lười dùng `SpellingView` trên điện thoại.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tùy chọn `Bàn phím chữ xáo gọn` ngay trong `SpellingView` trên Mobile (chỉ hiện các chữ cái cần thiết + 3 chữ nhiễu để chạm ghép nhanh như Duolingo, không bị lộ gợi ý từ hệ điều hành và không bị bàn phím che khung). Đo hiệu quả: tăng tỷ lệ sử dụng `SpellingView` trên Mobile lên ≥ 3 lần.
   4. **Vị trí/Tính năng cụ thể:** Điều hướng tiếp nối sau khi hoàn thành phiên `Hoàn thành phiên ôn tập!` trong `FlashcardView.tsx` (dòng 412–438).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi vừa ôn xong 15 thẻ Flashcard và nổ pháo hoa, màn hình chỉ có 2 nút khô khan là `Kiểm tra thẻ đến hạn mới` và `Xem tất cả từ`. Không có nút gợi ý tự nhiên `"Chơi 1 ván Match Rush 60s để chốt chắc 15 từ vừa ôn!"`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút CTA nổi bật `"Chốt trí nhớ bằng 1 ván Game (60s)"` ở màn hình hoàn thành `FlashcardView`, nhảy thẳng sang `MatchRushGame` hoặc `WordBombGame` với đúng tập từ vừa ôn. Đo hiệu quả: tỷ lệ người học chuyển tiếp từ Flashcard sang luyện củng cố bằng Game đạt ≥ 35%.
   5. **Vị trí/Tính năng cụ thể:** Hiển thị hình ảnh minh họa / biểu tượng nhận diện trên từng thẻ bộ từ trong `VocabDeckLibrary.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Tất cả 44 thẻ bộ từ trong `VocabDeckLibrary` hiện chỉ có khung chữ đơn điệu giống hệt nhau (không có icon chủ đề hay màu viền phân biệt giữa `Ăn uống`, `Du lịch`, `Văn phòng`, `TOEIC 450→900`), nhìn lướt trên điện thoại rất khó quét mắt chọn chủ đề mình thích.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn biểu tượng chủ đề tinh gọn (vector icon Lucide có màu nền nhẹ theo kệ `daily / toeic / phrasal`) ở góc trái mỗi thẻ bộ từ trong `VocabDeckLibrary`. Đo hiệu quả: giảm 35% thời gian quét chọn bộ từ yêu thích trên Mobile.

---

### U078
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U078` — Phạm Tuấn Kiệt (Sinh viên năm 3, nhóm Thực chiến văn phòng & Cụm động từ)
   - **Trình độ/Chức danh:** SV năm 3 ngành Quản trị Nhân lực — ĐH Kinh tế – Luật (UEL — ĐHQG TP.HCM) (TOEIC 640, đang đi thực tập part-time HR nên cần học sâu từ vựng Nhân sự, Hành chính và Phrasal Verbs)
   - **Thiết bị & Bối cảnh thật:** Laptop Dell XPS 13 ở công ty thực tập (học tranh thủ 20 phút giờ nghỉ trưa 12h15–12h35) + iPhone 12; từng học qua cuốn *600 Essential Words for the TOEIC* và Memrise.
   - **Mục tiêu & Nỗi đau chính:** Muốn học tập trung vào các bộ `Nhân Sự, Tuyển Dụng & Đào Tạo`, `Văn Phòng & Hành Chính` và 6 bộ `Cụm Động Từ` (`phrasal`), áp dụng được ngay khi viết email tuyển dụng và thi TOEIC 750+. Nỗi đau là các cụm động từ 2–3 từ bị loại khỏi hầu hết các mini-game từ vựng.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào `VocabDeckLibrary`, mở kệ `TOEIC Cốt lõi` nạp bộ `Nhân Sự, Tuyển Dụng & Đào Tạo` (50 từ: `applicant`, `probation`, `layoff`, `mentorship`…) và mở kệ `Cụm Động Từ` nạp bộ đầu tiên (50 cụm động từ).
   - Qua `Đấu Trường Game` chọn nguồn từ là thư mục `Cụm Động Từ` vừa nạp, rồi lần lượt bấm vào 6 game: thấy `Wordle`, `Xếp Chữ Phá Đảo` và `Gỡ Bom` đều âm thầm nhảy về kho mẫu 60 từ (`CURATED_ARCADE_WORDS`) mà không hề báo cho mình biết!
   - Thử `Match Rush 60s` và `Đấu Trùm RPG` thì chơi được bình thường với bộ `Cụm Động Từ`.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Các bộ từ chuyên đề TOEIC như `Nhân Sự, Tuyển Dụng & Đào Tạo` chọn từ cực sát thực tế đi làm (`probation`, `opening`, `mentorship`, `layoff`), học xong dùng viết email HR được ngay; (2) Có riêng hẳn 6 bộ `Cụm Động Từ / Collocations` chuẩn hóa, điều mà rất nhiều app TOEIC bỏ quên; (3) `Đấu Trùm RPG` hỏi đảo cả 2 chiều `Anh → Việt` và `Việt → Anh` rất hiệu quả với các cụm động từ dễ nhầm nghĩa.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Ơ kìa, rõ ràng mình chọn nguồn là thư mục 'Cụm Động Từ (50)' rồi mà bấm vô Wordle, Xếp Chữ với Gỡ Bom nó lại ra toàn mấy từ 'routine', 'habit' đâu đâu không à, không thèm báo một tiếng luôn!"*
   - **Điểm hài lòng:** `7.8/10` | **Xác suất quay lại:** `83%` | **Xác suất trả tiền:** `45%` *(thích bộ từ chuyên đề công sở cực kỳ, cân nhắc gói Tự Học 149k/năm để mở trọn 14 bộ TOEIC + 6 bộ Phrasal Verbs).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Cơ chế âm thầm fallback về `CURATED_ARCADE_WORDS` khi thư mục chứa nhiều cụm từ có dấu cách trong `WordleVocabGame.tsx`, `WordScrambleGame.tsx`, `WordBombGame.tsx` (dùng `isSingleAlphaWord`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi người dùng chọn thư mục `Cụm Động Từ (50)` trên `VocabArcadeView`, cả 3 game có cờ `singleWordOnly: true` đều lọc sạch các cụm có dấu cách, thấy mảng rỗng liền âm thầm rơi về `CURATED_ARCADE_WORDS` mà không hề cảnh báo ở sảnh hay trong game. Người dùng bị hụt hẫng vì tưởng tính năng chọn thư mục bị hỏng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị ngay badge/thông báo rõ trên thẻ game ở `VocabArcadeView` nếu thư mục đang chọn có <4 từ đơn hợp lệ (VD: `"Thư mục này là Cụm từ — khuyên chơi Match Rush / Đấu Trùm RPG"`), và nâng cấp `WordBombGame` (chế độ `choice`) & `WordScrambleGame` để chơi được cả cụm từ có dấu cách. Đo hiệu quả: giảm 100% trải nghiệm fallback âm thầm gây hiểu lầm, tăng tỷ lệ chơi đúng game phù hợp với cụm từ.
   2. **Vị trí/Tính năng cụ thể:** Phân biệt sắc thái & giới từ đi kèm trên thẻ `FlashcardView.tsx` cho nhóm `Cụm Động Từ (Phrasal Verbs)` và `Collocations`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Với cụm động từ (VD `carry out`, `put off`, `turn down`), bẫy kinh điển nhất trong TOEIC Part 5 là chọn nhầm giới từ (`out` vs `on` vs `over`). Trên mặt trước `FlashcardView` chiều `Việt → Anh`, hiện chỉ che cả cụm bằng một gạch dài `________`, chưa có chế độ luyện riêng điền giới từ cho cụm động từ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Với từ có `type === 'phrase'`, hiển thị số lượng từ trong gợi ý mặt trước (VD `____ ____` cho cụm 2 từ) và thêm dòng `Cụm đồng nghĩa 1 từ` ở mặt sau (VD `put off = postpone`). Đo hiệu quả: tăng tỷ lệ nhớ chính xác giới từ của Phrasal Verbs sau 7 ngày thêm ≥ 20%.
   3. **Vị trí/Tính năng cụ thể:** Thanh tiến độ nạp từ trong `VocabDeckLibrary.tsx` (dòng 290–295: `haveCount`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trước khi bấm `Xem 50 từ`, `VocabDeckLibrary` ước lượng `haveCount` bằng số lượng từ trong thư mục cùng tên (`folderWordCountByName`). Nếu người dùng đổi tên thư mục `"TOEIC · Nhân sự & Tuyển dụng"` thành `"HR Công ty"`, thanh tiến độ trên thẻ bộ từ bị tụt về `0/50 từ` dù cả 50 từ vẫn nằm nguyên trong sổ!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lưu `sourceDeckId` trên mỗi từ được nạp (hoặc đếm bằng metadata nhẹ) để kể cả khi người dùng đổi tên hoặc gộp thư mục, `VocabDeckLibrary` vẫn biết chính xác đã nạp bao nhiêu từ của bộ đó. Đo hiệu quả: 100% thanh tiến độ trên `VocabDeckLibrary` chính xác sau khi người dùng tùy biến tên thư mục.
   4. **Vị trí/Tính năng cụ thể:** Chế độ `Đấu Trùm RPG` (`VocabBossBattleGame.tsx`) khi gặp các từ có nghĩa dài tiếng Việt trên Mobile/Desktop.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Một số từ TOEIC chuyên ngành có nghĩa tiếng Việt khá dài (VD `"thời gian thử việc, giai đoạn đánh giá nhân sự mới"`), ở chế độ `vi_to_en` đặt vào khung tiêu đề `text-2xl sm:text-3xl` làm khối câu hỏi cao vống lên, đẩy 4 nút đáp án A/B/C/D xuống dưới màn hình phải cuộn mới bấm kịp trong 7 giây!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự động co cỡ chữ tiêu đề câu hỏi trong `VocabBossBattleGame` theo độ dài chuỗi (`meaning.length > 35 ? 'text-lg sm:text-xl' : 'text-2xl sm:text-3xl'`) để đảm bảo cả Canvas + câu hỏi + 4 nút đáp án luôn nằm gọn trong 1 khung màn hình không cần cuộn. Đo hiệu quả: 0 trường hợp bị khuất nút đáp án C/D khi nghĩa dài.
   5. **Vị trí/Tính năng cụ thể:** Thao tác kiểm tra từ vừa học bằng đặt câu mẫu nhanh trong `WordlistView.tsx` / `FlashcardView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Học sinh viên đi thực tập muốn nhớ sâu 5 từ HR để dùng viết email nhưng app hiện chỉ cho đọc thụ động câu ví dụ có sẵn, chưa có chỗ ghi thêm 1 câu ví dụ tự đặt của riêng mình mà không ghi đè mất câu ví dụ chuẩn của WordNest.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm trường tùy chọn `Ghi chú / Ví dụ cá nhân` riêng biệt trong `EditWordModal` và hiển thị dưới dạng dòng ghi chú màu ấm ở mặt sau `FlashcardView`. Đo hiệu quả: giữ nguyên ví dụ chuẩn của hệ thống và tăng tỷ lệ vận dụng từ chủ động.

---

### U079
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U079` — Huỳnh Tấn Tài (Sinh viên năm 2, nhóm Quen dùng Quizlet trên điện thoại cũ cấu hình tầm trung)
   - **Trình độ/Chức danh:** SV năm 2 ngành Điện – Điện tử — ĐH Sư phạm Kỹ thuật TP.HCM (mức A2, cần TOEIC 500+, tự học hoàn toàn không đi trung tâm)
   - **Thiết bị & Bối cảnh thật:** Realme C55 (Android RAM 6GB, màn 390×866, Chrome Mobile), thường học lúc rảnh giữa các ca thực hành xưởng và buổi tối ở phòng trọ Thủ Đức; máy hay ấm lên nếu web chạy nhiều canvas nặng cùng lúc.
   - **Mục tiêu & Nỗi đau chính:** Muốn ôn từ vựng nhanh gọn, mượt máy, không tốn pin và không bị giật lag khi chơi game. Nỗi đau là hay gặp tình trạng bấm lướt trên điện thoại bị nhầm nút nhỏ, hoặc chơi game xong máy nóng ran vì 60fps liên tục.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Chơi thử cả 6 mini-game trong `VocabArcadeView` trên Realme C55: thấy `Match Rush 60s` trên Mobile chuyển sang nút bấm HTML cực mượt, nhưng sang `Không Chiến 2.0` (`AirCombatView` chế độ chạm `tap`), `Gỡ Bom` và `Wordle` thì thấy máy hơi ấm và giật nhẹ lúc bắn nhiều hạt nổ (`particles`).
   - Quay lại `Sổ từ của tôi` (`WordlistView`) trên Mobile: bấm vào các nút icon nhỏ dưới chân mỗi thẻ từ (`Loa`, `Thư mục`, `Ẩn`, `Sửa`, `Xóa` — `p-1.5` ~28×28px) rất dễ bấm nhầm `Xóa` thay vì `Sửa`!
   - Thử xóa nhầm 1 từ, may thấy toast có nút hoàn tác nhưng biến mất hơi nhanh, phải sang tab `Thùng rác` khôi phục lại.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Có `Thùng rác` khôi phục từ xóa nhầm (kèm nút hoàn tác trên toast) cứu nguy cực tốt cho người tay to hay bấm trượt trên điện thoại; (2) `Không Chiến 2.0` tự động nhận diện điện thoại để bật chế độ `Chạm bắn (tap)` thay vì ép gõ phím, và có chọn tốc độ `Chậm / Vừa / Nhanh`; (3) Các bộ từ tải lazy theo từng file JSON nên vào `VocabDeckLibrary` trên mạng 4G rất nhanh, không bị treo máy.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Mấy cái nút Loa, Thư mục, Sửa, Xóa ở dưới thẻ từ trên điện thoại nó sát rạt mà bé tí à, mình định bấm Sửa mà ngón cái chạm phát vô thùng rác xóa mất tiêu luôn! Với máy tầm trung chơi Không Chiến tới Wave 4 nhiều tia nổ quá hơi tụt khung hình xíu."*
   - **Điểm hài lòng:** `7.6/10` | **Xác suất quay lại:** `80%` | **Xác suất trả tiền:** `55%` *(giá 149k/năm là quá ổn so với mặt bằng sinh viên kỹ thuật, miễn là chạy nhẹ mượt trên điện thoại Android tầm trung).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Hàng 5 nút thao tác (`Loa`, `Thư mục`, `Tạm ẩn`, `Sửa`, `Xóa`) dưới mỗi thẻ từ Mobile trong `WordlistView.tsx` (dòng 711–757).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Cả 5 nút đều chỉ có `p-1.5` bao quanh icon `w-4 h-4` (tổng kích thước chỉ **28×28px**) và cách nhau `gap-1` (`4px`), trong đó nút `Sửa` và nút nguy hiểm `Xóa` nằm sát cạnh nhau. Trên điện thoại Android màn 390px rất dễ bấm nhầm `Xóa`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Giữ 2 nút dùng thường xuyên nhất là `Nghe` và `Sửa` ở kích thước tối thiểu `40×40px` (`min-w-[40px] min-h-[40px]`), còn `Gán thư mục`, `Tạm ẩn`, `Xóa` gom vào menu `•••` (popover/sheet) để tách xa nút hủy hoại. Đo hiệu quả: giảm ≥ 85% số lượt xóa nhầm từ trên Mobile.
   2. **Vị trí/Tính năng cụ thể:** Tùy chọn hiệu năng (`Chế độ tiết kiệm pin / Giảm hiệu ứng`) cho canvas 60fps trong `AirCombatView.tsx`, `WordBombGame.tsx`, `VocabBossBattleGame.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Cả 5 canvas game đều chạy `requestAnimationFrame` liên tục ở `dpr = Math.min(2, devicePixelRatio)` kèm hàng chục hạt `particles` mỗi vụ nổ; trên máy Android tầm trung RAM 4–6GB chơi 10 phút máy nóng lên rõ và thỉnh thoảng tụt FPS ở Wave 4+ `AirCombatView`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự động hạ `dpr` về `1` trên thiết bị di động có `hardwareConcurrency <= 4` hoặc thêm công tắc nhỏ `Chế độ nhẹ máy` (giảm 50% số hạt nổ & giới hạn 30fps) ngay trong cài đặt Arcade. Đo hiệu quả: giữ ổn định khung hình ≥ 55fps (hoặc 30fps ổn định) và giảm ~35% mức tiêu thụ CPU/pin trên Android tầm trung.
   3. **Vị trí/Tính năng cụ thể:** Bố cục thẻ đáp án `Chạm bắn (tap)` trong `AirCombatView.tsx` trên Mobile `390px`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi chơi chế độ `Chạm bắn` trên điện thoại, phần tiêu đề + thanh chỉ số + canvas + 4 nút đáp án + nút `EMP` cộng lại khá cao, đôi khi nút `EMP` bị đẩy xuống sát mép dưới phải cuộn nhẹ mới thấy, làm chậm phản xạ lúc tàu địch sắp chạm đáy.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trên `< 640px`, thu gọn chiều cao canvas `AirCombatView` theo `aspect-[4/3]` hoặc `max-h-[42vh]` và cố định cụm 4 nút chạm bắn + nút `EMP` gọn trong tầm với 1 ngón cái ở nửa dưới màn hình không cần cuộn. Đo hiệu quả: 100% khu vực chơi + điều khiển `AirCombatView` vừa khít 1 màn hình `390×844` (`0px` cuộn dọc trong trận).
   4. **Vị trí/Tính năng cụ thể:** Hộp lọc `Tất cả / Đến hạn / Từ mới / Đang học` và dropdown thư mục trong `FlashcardView.tsx` (dòng 301–383) trên Mobile.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Các pill lọc đang dùng `py-1.5` (~28px cao) và nút `Xáo trộn / Học lại` hơi nhỏ khi cầm 1 tay; đồng thời khi đã chọn thư mục có tên dài (VD `"Giao tiếp · Đời sống hằng ngày"`), thẻ `<select>` phình ngang đẩy 2 nút icon xuống dòng mới làm layout bị vỡ nhịp.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đặt `max-w-[160px] truncate` cho `<select>` thư mục trên Mobile và nâng chiều cao chạm tối thiểu của các nút lọc/icon lên `min-h-[38px]`. Đo hiệu quả: giữ thanh công cụ `FlashcardView` ổn định tối đa 2 hàng gọn gàng trên mọi điện thoại.
   5. **Vị trí/Tính năng cụ thể:** Thời lượng hiển thị toast `Hoàn tác` khi xóa từ trong `vocabSlice.ts` (`deleteWordSoft`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Toast hoàn tác hiện biến mất theo thời lượng mặc định khá ngắn, người học đang giật mình nhìn lại xem mình vừa xóa từ nào thì toast đã tắt, phải mò sang tab `Thùng rác` khôi phục.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Kéo dài thời gian hiển thị lên `6 giây` riêng cho các toast có nút hành động `Hoàn tác (Undo)` và làm nổi bật nút `Hoàn tác` bằng viền đậm dễ bấm. Đo hiệu quả: tỷ lệ bấm `Hoàn tác` thành công ngay trên toast tăng ≥ 60%.

---

### U080
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U080` — Nguyễn Ngọc Ánh (Sinh viên năm 3, nhóm Fan phương pháp học đa giác quan — Học sâu ví dụ & phát âm)
   - **Trình độ/Chức danh:** SV năm 3 ngành Ngôn ngữ Trung — ĐH Ngoại ngữ ĐHQGHN (ULIS), học song song tiếng Anh mục tiêu TOEIC 750 để tăng lợi thế xin việc công ty đa quốc gia
   - **Thiết bị & Bối cảnh thật:** MacBook Air M1 (Safari 1440×900) + iPhone 15 Plus; chuyên học từ vựng theo ngữ cảnh câu (Sentence Mining) và âm thanh, từng dùng Anki + Memrise + Quizlet.
   - **Mục tiêu & Nỗi đau chính:** Cần học từ vựng gắn chặt với câu ví dụ chuẩn và phát âm rõ ràng (có cả giọng Anh-Mỹ lẫn Anh-Anh để đi thi TOEIC Listening không bị sốc giọng Úc/Anh). Nỗi đau là nhiều thẻ từ vựng ở các app chỉ học kiểu 1 từ – 1 nghĩa chết cứng nên vào phòng thi nghe đổi giọng là không nhận ra.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào `Bộ từ có sẵn` (`VocabDeckLibrary`) xem kỹ chất lượng từng từ của bộ `TOEIC Cao Cấp (750 – 850)` và `Cụm Giao Tiếp Tự Nhiên Đời Thực`.
   - Vào `Ôn hôm nay` (`FlashcardView`), học luân phiên cả 3 chế độ `Anh → Việt`, `Việt → Anh`, `Chỉ nghe`, và bấm nghe phát âm từ lẫn nghe câu ví dụ ở mặt sau.
   - Sang `Luyện nhanh` → `Chính tả` (`SpellingView`) luyện nghe-gõ theo câu ví dụ đục lỗ, rồi chơi `Đấu Trùm RPG` (`VocabBossBattleGame`) thử bấm nút `Nghe` trên thẻ câu hỏi.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Dữ liệu 44 bộ từ biên tập sẵn cực kỳ có tâm: từ nào cũng có đủ phiên âm IPA, nghĩa sát ngữ cảnh và câu ví dụ đời thực kèm nút nghe riêng cho câu ví dụ trên mặt sau Flashcard; (2) Chế độ `Chỉ nghe` trong Flashcard kết hợp với câu ví dụ đục lỗ ở `SpellingView` rất hợp tư duy Sentence Mining; (3) Có 3 chiều ôn tập (`Anh → Việt`, `Việt → Anh`, `Chỉ nghe`) ngay trên cùng 1 kho thẻ mà không cần nhân bản thẻ rườm rà như Anki.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Thẻ mặt trước Anh → Việt mà có thêm câu ví dụ ẩn nghĩa để mình đoán nghĩa theo ngữ cảnh như lúc đọc Part 7 thì quá đỉnh luôn! Với cả trong Đấu Trùm RPG lúc hỏi chiều Việt → Anh lại giấu mất nút loa, mà mình muốn nghe xong mới chọn cho luyện tai luôn cơ!"*
   - **Điểm hài lòng:** `8.2/10` | **Xác suất quay lại:** `88%` | **Xác suất trả tiền:** `35%` *(hiện đang trả tiền cho app học tiếng Trung nên hơi cân nhắc ngân sách, nhưng gói Tự Học 149k/năm rất hợp lý để mua vào kỳ tới).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Mặt trước thẻ ở chế độ `Anh → Việt` trong `FlashcardView.tsx` (dòng 568–608).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mặt trước `Anh → Việt` hiện chỉ hiện đúng 1 từ đơn cô lập (`word` + `phonetic`), không có tùy chọn hiện kèm câu ví dụ tiếng Anh (ngữ cảnh) ở mặt trước. Đối với từ đa nghĩa TOEIC (như `opening`, `extension`, `address`), nhìn từ đứng một mình rất khó đoán đúng ngữ cảnh bài thi.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm công tắc nhỏ `Hiện ngữ cảnh ở mặt trước` trong thanh cấu hình `FlashcardView` để hiển thị câu ví dụ tiếng Anh (in đậm từ đích) ngay mặt trước thẻ `Anh → Việt`. Đo hiệu quả: cải thiện độ chính xác nhận diện nghĩa ngữ cảnh TOEIC ≥ 20% ở nhóm ôn 750+.
   2. **Vị trí/Tính năng cụ thể:** Tùy chọn đổi giọng đọc Anh-Mỹ (`US`) / Anh-Anh (`UK`) / Anh-Úc (`AU`) trong `FlashcardView.tsx` và `SpellingView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Đề thi TOEIC thật (và chính 5 Bộ Đề Thực Chiến của WordNest) dùng 4 giọng US/UK/AU/CA, nhưng ở khu vực Từ vựng toàn bộ chỉ phát 1 giọng mặc định duy nhất của trình duyệt/TTS. Sinh viên quen nghe giọng Mỹ vào thi nghe giọng Anh/Úc đọc từ `schedule` hay `advertisement` vẫn bị khớp.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm bộ chọn giọng `US / UK / Xoay vòng US–UK–AU` trong cài đặt đọc từ vựng (tận dụng luôn hạ tầng Edge TTS / `/api/tts` sẵn có của WordNest). Đo hiệu quả: tăng tỷ lệ nhận diện từ qua âm thanh đa giọng trong `Chỉ nghe` lên ≥ 25%.
   3. **Vị trí/Tính năng cụ thể:** Câu hỏi chiều `vi_to_en` và tốc độ phát âm trong `VocabBossBattleGame.tsx` (dòng 906–916).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong `Đấu Trùm RPG`, nút `Nghe` chỉ hiện ở chế độ `en_to_vi` (dễ hiểu để tránh lộ đáp án ở `vi_to_en`), nhưng khi chọn đáp án xong dù đúng hay sai, thời gian chuyển câu chỉ có `680ms` (`setTimeout(..., 680)` ở dòng 654) nên giọng đọc từ vựng thường bị cắt ngang hoặc chồng tiếng sang câu kế tiếp!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chống chồng tiếng audio (hủy câu đọc cũ sạch trước khi đọc mới, tăng nhẹ nhịp chuyển câu lên `950ms` khi chọn sai để người học kịp nghe hết phát âm và nhìn rõ đáp án đúng màu xanh). Đo hiệu quả: 0 lỗi chồng tiếng phát âm, tăng khả năng nhớ lại từ vừa bị Boss đánh trúng lên ≥ 30%.
   4. **Vị trí/Tính năng cụ thể:** Chế độ nghe câu ví dụ ở `SpellingView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong `SpellingView`, người học có thể bấm nghe từ đơn nhưng chưa có tùy chọn `Chế độ Nghe – Chép từ ẩn nghĩa Việt` (nghe phát âm + đọc câu ví dụ đục lỗ rồi gõ từ, đúng chuẩn luyện thi Listening).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm toggle `Ẩn nghĩa (Chỉ nghe + Ngữ cảnh)` ngay cạnh bộ lọc `SpellingView` để nâng độ khó thành bài tập chính tả nghe chủ động. Đo hiệu quả: tăng mức độ hài lòng của nhóm sinh viên B1–C1 trong `SpellingView` lên ≥ 25%.
   5. **Vị trí/Tính năng cụ thể:** Hiển thị bản dịch tiếng Việt cho câu ví dụ trên mặt sau `FlashcardView.tsx` và `VocabDeckLibrary.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Câu ví dụ tiếng Anh trong 44 bộ từ rất hay, nhưng đôi khi câu ví dụ ở mức 750–900 chứa thêm 1–2 từ lạ khác khiến người học chưa hiểu trọn câu, mà trên mặt sau thẻ lại không có nút dịch nhanh câu ví dụ hoặc chạm từ lạ trong ví dụ để tra.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép chạm vào bất kỳ từ nào trong câu ví dụ ở mặt sau `FlashcardView` để bật popup tra nghĩa 1 chạm (hoặc nút `Dịch câu ví dụ` nhỏ gọi `/api/translate` có cache). Đo hiệu quả: loại bỏ nhu cầu mở tab Google Dịch song song khi đang ôn Flashcard.

---

### U081
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U081` — Mai Xuân Trường (Sinh viên năm 3, nhóm Tối ưu bằng Laptop & Hay dùng `VocabMindMap` học nhóm)
   - **Trình độ/Chức danh:** SV năm 3 ngành Kinh doanh Quốc tế — ĐH Ngoại thương CS2 (FTU2 TP.HCM) (TOEIC 710, cần 850+ để tốt nghiệp & ứng tuyển tập đoàn FMCG)
   - **Thiết bị & Bối cảnh thật:** Laptop MacBook Pro 13" kết nối màn hình phụ ở nhà trọ Bình Thạnh + iPhone 13; hay soạn tài liệu chia sẻ cho nhóm học tiếng Anh 5 người trên Zalo.
   - **Mục tiêu & Nỗi đau chính:** Cần tổng hợp từ vựng theo từng chủ đề kinh doanh (Tài chính, Hành chính, Nhân sự) rồi xuất sơ đồ MindMap chia sẻ cho nhóm cùng ôn trước buổi học nhóm. Nỗi đau là khi xuất MindMap 50 từ, các nhánh đang bị tự thu gọn không hiện hết hoặc chữ bị cắt dấu `...` trên bản ảnh PNG.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Nạp bộ `TOEIC Cao Cấp (750 – 850)` (50 từ), mở `Sổ từ của tôi` → `Sơ đồ tư duy` (`VocabMindMap` trên `XMindCanvas`), bấm mở rộng các nhánh và thử chức năng `Xuất ảnh PNG` (`exportFilename`) để gửi vào nhóm Zalo.
   - Chuyển sang chế độ `Độ thuộc` trên MindMap để kiểm tra sự phân bổ 3 nhánh `Từ mới / Đang ôn / Đã thuộc`.
   - Thử lọc `Chỉ hiện từ trong thư mục TOEIC 750+` rồi sang `Đấu Trường Game` chọn đúng thư mục đó chơi `Match Rush 60s` trên màn hình lớn.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) `XMindCanvas` vẽ đường nối cong mượt như phần mềm XMind chuyên nghiệp, có hẳn nút xuất PNG/SVG ngay trên thanh công cụ để gửi nhóm bạn; (2) Có sẵn tính năng tự động thu gọn (`autoCollapseThreshold`) giúp sơ đồ 100 từ không bị rối nùi ngay khi vừa mở; (3) Trên màn hình lớn, `Match Rush 60s` hiển thị sân chơi bong bóng hoạt hình bay bổng kèm tia năng lượng cầu vồng nối cặp rất đã mắt.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Xuất sơ đồ tư duy ra ảnh PNG gửi nhóm Zalo mà mấy từ có nghĩa hơi dài đều bị cắt cụt đuôi thành '...' hết trơn, tụi bạn đọc không hiểu nghĩa đầy đủ! Với lại trên Match Rush bong bóng bên phải cũng bị cắt '...' luôn!"*
   - **Điểm hài lòng:** `7.4/10` | **Xác suất quay lại:** `79%` | **Xác suất trả tiền:** `65%` *(có nhu cầu thật về kho đề 750–990 lẫn kho từ vựng không giới hạn, sẵn sàng mua gói Gia Sư Pro 149k/3 tháng).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Cắt chữ bằng `truncate` trên node lá của `XMindCanvas.tsx` (dòng 221–228) và xuất ảnh `buildXMindExportSvg`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Node lá cố định chiều rộng và dùng `truncate` (1 dòng duy nhất) cho nghĩa tiếng Việt (`sublabel`). Với các từ TOEIC có 2–3 nét nghĩa (VD `"phân bổ, chỉ định nguồn lực, ngân sách"`), cả trên canvas lẫn ảnh PNG xuất ra đều bị cụt thành `"phân bổ, chỉ định ngu..."`, làm giảm giá trị dùng ảnh PNG làm tài liệu ôn tập.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép `sublabel` xuống tối đa 2 dòng (`line-clamp-2`) và tăng nhẹ chiều cao node lá khi nghĩa >28 ký tự, đồng thời thêm nút `"Mở rộng tất cả trước khi xuất PNG"` ngay trong menu xuất ảnh. Đo hiệu quả: ≥ 95% nghĩa tiếng Việt hiển thị trọn vẹn không bị cắt dấu `...` trên ảnh xuất PNG.
   2. **Vị trí/Tính năng cụ thể:** Hàm `drawTruncatedCenteredText` vẽ nghĩa tiếng Việt trên bong bóng phải trong `MatchRushGame.tsx` (dòng 74–89).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên bản Desktop Canvas (`920×510`), bong bóng nghĩa Việt rộng `310px` nhưng chỉ vẽ 1 dòng chữ duy nhất và cắt dấu `…` ở giữa chừng. Khi 2 từ trong cùng màn có đầu nghĩa giống nhau (VD `"sự điều chỉnh..."` và `"sự điều chỉnh..."`), người chơi không đọc hết đuôi để phân biệt được cặp đúng!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nâng cấp `drawTruncatedCenteredText` thành `drawWrappedCenteredText` hỗ trợ tự động xuống 2 dòng với cỡ chữ thích ứng (`15px` → `13px`) trong bong bóng `rowH = 74px`. Đo hiệu quả: loại bỏ 100% lỗi chọn nhầm cặp do bị cắt mất phần phân biệt của nghĩa tiếng Việt.
   3. **Vị trí/Tính năng cụ thể:** Tìm kiếm trực tiếp bên trong `VocabMindMap.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đang bật chế độ `Sơ đồ tư duy` với 80–100 từ và gõ ô tìm kiếm phía trên `WordlistView`, toàn bộ sơ đồ bị vẽ lại chỉ còn 1–2 node khớp, làm mất ngữ cảnh cây thư mục. Người dùng muốn tìm 1 từ rồi **phóng to/di chuyển tâm tới đúng node đó** (highlight trong cây gốc) chứ không muốn xóa hết nhánh khác.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm thanh `Tìm node nhanh (Ctrl+F)` trong toolbar `XMindCanvas` để tự động mở nhánh cha và `pan/zoom` thẳng vào node khớp trong khi vẫn giữ nguyên toàn bộ cấu trúc sơ đồ. Đo hiệu quả: giảm 60% thời gian định vị từ trong sơ đồ >50 từ.
   4. **Vị trí/Tính năng cụ thể:** Chia sẻ 1 thư mục từ vựng tự soạn từ `WordlistView.tsx` (sub-tab `Thư mục`) cho nhóm bạn học cùng.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên học nhóm rất hay tự tổng hợp 1 thư mục 40 từ khó từ đề thi rồi gửi cho bạn (giống tính năng share link set của Quizlet), nhưng trong tab `Thư mục` hiện chỉ có `Thêm nhiều từ / Đổi tên / Xóa`, hoàn toàn không có nút `Xuất / Chia sẻ bộ từ`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút `Sao chép dạng văn bản (từ | nghĩa)` hoặc `Tạo mã chia sẻ thư mục` ngay thanh tiêu đề thư mục để bạn bè dán 1 chạm vào `AddWordView` là nạp ngay cùng bộ từ. Đo hiệu quả: kích thích lan truyền tự nhiên trong các nhóm học sinh viên (≥ 10% người tạo thư mục sử dụng tính năng chia sẻ).
   5. **Vị trí/Tính năng cụ thể:** Chống trùng lặp nghĩa tiếng Việt gần giống khi sinh đáp án nhiễu trong `QuizView.tsx` (`buildQuizQuestions`) và `VocabBossBattleGame.tsx` (`pickDistractorWords`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện hàm chọn phương án nhiễu chỉ loại trùng khớp tuyệt đối (`meaning.trim().toLowerCase()`), nên nếu trong sổ từ có 2 từ đồng nghĩa khác dấu phẩy (VD `postpone: hoãn lại` và `delay: trì hoãn, hoãn lại`), cả hai vẫn xuất hiện cùng lúc trong 4 đáp án A/B/C/D gây tranh cãi cho người học.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung kiểm tra độ chồng lấp token nghĩa tiếng Việt (tránh chọn distractor có trùng ≥ 50% từ khóa nghĩa chính hoặc nằm trong danh sách đồng nghĩa trực tiếp với từ đích). Đo hiệu quả: giảm 90% câu hỏi gây tranh cãi đáp án trong Quiz và Boss Battle.

---

### U082
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U082` — Kiều Phương Nhi (Sinh viên năm 2, nhóm Học nhẹ nhàng qua Điện thoại & Rất để ý âm thanh/cảm giác chạm)
   - **Trình độ/Chức danh:** SV năm 2 ngành Quan hệ Công chúng (PR) — ĐH Văn Lang TP.HCM (mức B1, muốn tăng từ vựng giao tiếp & TOEIC 650+ để dẫn sự kiện song ngữ)
   - **Thiết bị & Bối cảnh thật:** iPhone 15 (iOS Safari, hay tắt nút gạt im lặng khi ở thư viện hoặc quán cà phê) + AirPods; thích MochiMochi vì hiệu ứng âm thanh "ting ting" cực dễ thương và giao diện mịn tay.
   - **Mục tiêu & Nỗi đau chính:** Cần giữ thói quen ôn 15 phút mỗi ngày bằng Flashcard + Game nhẹ mà không bị gián đoạn bởi lỗi âm thanh trên iOS Safari. Nỗi đau là hay gặp tình trạng bấm loa trên iOS Safari không kêu hoặc âm thanh BGM/SFX chồng nhau khó chịu.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở `VocabHubView` trên iPhone 15 (Safari), vào `Ôn hôm nay` (`FlashcardView`) bật chế độ `Chỉ nghe` — nhận ra thẻ đầu tiên không tự phát âm do chính sách autoplay của iOS Safari, phải bấm vào nút loa tròn lớn ở giữa mới kêu.
   - Bấm sang `Đấu Trường Game` (`VocabArcadeView`), bật `Nhạc nhẹ` (`bgmOn`) rồi vào `Wordle Học Thuật` và `Match Rush 60s` trên AirPods để cảm nhận phối âm BGM + SFX + giọng đọc tiếng Anh.
   - Chuyển sang `Sổ từ của tôi` → `Thêm từ mới` trên iPhone để nhập thêm 5 từ PR mới gặp.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Âm thanh SFX `pop`, `coin`, `crit`, `victory` của Đấu Trường Game cực kỳ bắt tai, lại có cơ chế tự nhỏ nhạc nền (`duckArcadeBgmTemporarily`) mỗi khi đọc từ tiếng Anh nên không bị lấn tiếng; (2) Nút loa tròn to `80×80px` ở giữa mặt trước chế độ `Chỉ nghe` trên Flashcard rất dễ chạm bằng 1 ngón cái; (3) Hiệu ứng thẻ nảy nhẹ (`spring stiffness 260, damping 24`) khi lật trên iPhone mượt y như app native.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Ơ trên iPhone bật chế độ 'Chỉ nghe' ở Flashcard thì cái thẻ đầu tiên im re luôn không tự đọc, làm mình ngồi chờ tưởng điện thoại hỏng loa! Với cả lật thẻ bằng ngón cái mà lỡ quẹt hơi mạnh chút nó hay trượt mất tiêu!"*
   - **Điểm hài lòng:** `7.9/10` | **Xác suất quay lại:** `84%` | **Xác suất trả tiền:** `40%` *(nếu bản Web trên iOS Safari mượt âm thanh như app cài đặt và có gói tháng mềm, dễ nâng cấp).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Tự động phát âm ở chế độ `Chỉ nghe` (`studyDir === 'audio'`) trong `FlashcardView.tsx` (dòng 137–142) trên iOS Safari.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `useEffect` gọi `speakEnglish(currentWord)` sau 180ms khi chuyển sang `Chỉ nghe` hoặc sang thẻ mới, nhưng trình duyệt iOS Safari chặn phát âm tự động nếu chưa có gesture mở khóa audio context hoặc do `setTimeout` làm mất ngữ cảnh user-gesture, khiến thẻ đầu tiên (và đôi khi các thẻ sau) im lặng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gọi kích hoạt phát âm đồng bộ ngay bên trong event handler bấm nút chuyển tab `Chỉ nghe` và bên trong sự kiện chấm thẻ `handleRate` (thay vì đẩy qua `setTimeout` trong `useEffect`), kèm hiệu ứng sóng âm nhấp nháy quanh nút loa khi đang đọc (nếu bị trình duyệt chặn thì hiện chữ `"Chạm để nghe"`). Đo hiệu quả: tỷ lệ phát âm tự động thành công trên iOS Safari đạt ≥ 95%.
   2. **Vị trí/Tính năng cụ thể:** Trạng thái bật/tắt `Nhạc nhẹ` (`bgmOn`) khi mở `VocabArcadeView.tsx` ở nơi công cộng.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người dùng bật `Nhạc nhẹ` ở nhà buổi tối, hôm sau lên giảng đường mở tab `Trò chơi` (quên tắt loa ngoài) thì `useEffect` (dòng 158–165) tự phát nhạc ngay khi có cú chạm đầu tiên, và không có thanh kéo điều chỉnh âm lượng riêng giữa `Nhạc nền` và `Giọng đọc từ vựng`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm popover chỉnh âm lượng nhanh (2 thanh trượt `Nhạc nền` / `Hiệu ứng` + nút tắt tất cả) ngay trên header Arcade và cho phép tùy chọn `"Chỉ phát nhạc khi đang trong trận"`. Đo hiệu quả: giảm 100% phàn nàn về nhạc nền tự bật ngoài ý muốn ở thư viện/lớp học.
   3. **Vị trí/Tính năng cụ thể:** Độ nhạy cử chỉ vuốt (`handleSwipeEnd`) và click lật thẻ trong `FlashcardView.tsx` (dòng 184–196 & 474–485).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đang ở mặt sau thẻ muốn bấm vào nút loa nhỏ nghe câu ví dụ (`w-7 h-7`, chỉ 28×28px!) trên iPhone, nếu ngón tay hơi xê dịch 5px thì `framer-motion` kích hoạt `onDragStart` đặt `didDragRef.current = true`, làm vô hiệu hóa cú chạm nút loa hoặc vô tình kéo thẻ lệch đi.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tăng kích thước nút loa nghe câu ví dụ ở mặt sau từ `28×28px` lên `38×38px`, thêm `onPointerDown={(e) => e.stopPropagation()}` trên tất cả nút con trong thẻ và đặt `dragDirectionLock` để vuốt dọc cuộn trang không bị nhầm thành kéo thẻ. Đo hiệu quả: 0 lỗi nuốt click khi bấm nút loa câu ví dụ trên màn hình cảm ứng.
   4. **Vị trí/Tính năng cụ thể:** Thanh tiến độ `FlashcardView.tsx` và phản hồi haptic/âm thanh khi chấm `Quên / Khó / Tốt / Dễ`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `playChime` hiện chỉ phân 2 tiếng (`error` cho `Quên`, và cùng 1 tiếng `success` giống hệt nhau cho `Khó / Tốt / Dễ`), chưa tạo được cảm giác âm thanh tăng dần phấn khích khi đạt chuỗi 5–10 thẻ nhớ liên tiếp như MochiMochi/Duolingo.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nâng cao độ âm thanh `playChime` theo chuỗi nhớ đúng liên tiếp trong phiên Flashcard (pitch nhẹ tăng dần từ thẻ 1 đến thẻ 5), kèm huy hiệu mini `Chuỗi 5 thẻ liên tiếp 🔥` bay nhẹ ở góc thanh tiến độ. Đo hiệu quả: tăng số thẻ ôn trung bình mỗi phiên trên Mobile thêm ≥ 20%.
   5. **Vị trí/Tính năng cụ thể:** Nút `Lưu từ` cho các từ mẫu trong `GameReviewStrip` sau khi chơi game bằng `CURATED_ARCADE_WORDS`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi chơi bằng bộ mẫu `Kho TOEIC · IELTS (60)` và cuối ván muốn lưu 5 từ mới thấy hay, phải bấm `Lưu từ` từng từ một mà nút không đổi màu/vô hiệu hóa rõ ràng ngay lập tức nếu từ đó đã có sẵn từ trước (chỉ hiện toast rồi mới biết).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Kiểm tra sẵn trạng thái `Đã có trong sổ` ngay khi render `GameReviewStrip` (hiện nút xanh mờ `✓ Đã lưu`) và thêm nút `Lưu nhanh tất cả N từ sai vào sổ` trong 1 chạm. Đo hiệu quả: tăng tỷ lệ chuyển từ hay gặp trong Game vào sổ ôn FSRS lên ≥ 45%.

---

### U083
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U083` — Nguyễn Văn Hùng (Sinh viên năm 3, nhóm Thực dụng, muốn liên thông Luyện đề ↔ Từ vựng)
   - **Trình độ/Chức danh:** SV năm 3 ngành Kiểm toán — ĐH Kinh tế Quốc dân (NEU) Hà Nội (TOEIC 580, mục tiêu 750+ trong 2 tháng)
   - **Thiết bị & Bối cảnh thật:** Laptop Acer Aspire 5 (Windows 11) ở phòng trọ Giải Phóng + điện thoại Samsung Galaxy M54; hay làm 1 đề Reading xong tra 15 từ mới lưu vào sổ, tối hôm sau muốn vào Game ôn đúng 15 từ mới lưu từ đề đó.
   - **Mục tiêu & Nỗi đau chính:** Cần vòng lặp khép kín: lưu từ từ Đề thi/Video → tự gom thành thư mục theo tên bài → ôn Flashcard & chơi Game đúng nhóm từ đó. Nỗi đau là từ lưu từ đề thi rơi chung vào mục `Tất cả` lẫn lộn với 50 từ nạp từ `Bộ từ có sẵn`, khó lọc riêng để ôn.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Làm thử 1 bài `Đi chợ Tự lắp đề` (`CustomExamBuilderPanel`) và bôi đen lưu 8 từ mới trong `ExamStudio`, sau đó quay sang `Từ vựng` → `Sổ từ của tôi` (`WordlistView`) tìm lại 8 từ đó.
   - Vào `Sổ từ của tôi` lọc theo `Mới thêm nhất` (`added_desc`) thì thấy được, nhưng chuyển sang `Ôn hôm nay` (`FlashcardView`) hoặc `Đấu Trường Game` (`VocabArcadeView`) lại không có bộ lọc `"Từ mới thêm 7 ngày qua"` hay thư mục tự động `"Từ lưu từ Phòng thi"`.
   - Thử tạo thư mục mới `"Từ sai đề RC"` trong `WordlistView` rồi dùng nút `Thêm nhiều từ` (`BulkFolderAssignModal`) gán thủ công từng từ.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Lưu từ ngay trong phòng thi bằng thanh bôi đen nổi (`Floating Selection Toolbar`) rồi từ xuất hiện ngay trong `Sổ từ của tôi` không cần gõ lại, cực kỳ tiện; (2) Có sẵn modal `Thêm nhiều từ` vào thư mục (`BulkFolderAssignModal`) giúp gom từ nhanh hơn bấm từng dòng; (3) `Đấu Trường Game` có tùy chọn nguồn từ `Cần ôn hôm nay` (`due`) và `Chưa thuộc` (`hard`) bám sát sổ từ cá nhân.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Lưu 10 từ mới bên Phòng thi xong qua bên Từ vựng tìm muốn lòi mắt vì nó trộn lẫn hết vào 50 từ có sẵn! Phải có sẵn cái thư mục tự động kiểu 'Từ lưu từ Đề thi' với nút 'Ôn ngay 10 từ vừa thêm' chứ!"*
   - **Điểm hài lòng:** `8.1/10` | **Xác suất quay lại:** `87%` | **Xác suất trả tiền:** `60%` *(sẽ mua Tự Học 149k/năm vì dùng đồng thời cả Luyện đề + Sổ từ FSRS không giới hạn).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Phân loại tự động khi lưu từ từ `ExamStudio` / `ExamWarmupModal` / `DictationPlayerStudio` sang `WordlistView.tsx` & `FlashcardView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Từ nạp từ `VocabDeckLibrary` được tự động tạo thư mục gọn gàng (VD `"TOEIC · Nền tảng 450–550"`), nhưng từ lưu lẻ trong Phòng thi hoặc Nghe video lại không tự gắn vào thư mục mặc định nào (mảng `folderIds: []`), nên bị trộn lẫn và không thể chọn riêng trong dropdown thư mục của `FlashcardView` hay `VocabArcadeView`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự động gắn các từ lưu từ phòng thi vào thư mục hệ thống `"Từ lưu từ Luyện đề"` (hoặc theo tên đề, VD `"Đề TOEIC 450-550 · Bộ 1"`) và từ nghe video vào `"Từ lưu từ Nghe video"`. Đo hiệu quả: 100% từ lưu trong quá trình làm bài có thể chọn ôn ngay bằng Flashcard hoặc Game chỉ với 1 lần chọn thư mục.
   2. **Vị trí/Tính năng cụ thể:** Bộ lọc `Mới thêm hôm nay / 7 ngày qua` trong `FlashcardView.tsx` và `VocabArcadeView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên sau buổi học đề muốn ôn ngay nhóm từ vừa thu hoạch trong ngày, nhưng `FlashcardView` chỉ có `Tất cả / Đến hạn / Từ mới / Đang học`, không tách riêng từ mới thêm hôm nay (nếu đang có sẵn 40 từ `Từ mới` từ bộ nạp tuần trước thì 10 từ mới lưu hôm nay bị trộn chung).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tùy chọn `"Mới thêm hôm nay"` vào nguồn từ của `FlashcardView` và `VocabArcadeView` (khi có ≥ 1 từ thêm trong 24h qua). Đo hiệu quả: tăng tỷ lệ ôn củng cố trong vòng 24h đối với từ lưu từ phòng thi lên ≥ 65%.
   3. **Vị trí/Tính năng cụ thể:** Khả năng bấm nút `Ôn thẻ ngay` theo đúng bộ lọc đang xem trong `WordlistView.tsx` (dòng 244–252).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Đang ở trong 1 thư mục cụ thể của `WordlistView` (VD `"Từ sai đề RC"` với 12 từ) và lọc `Đang ôn`, rồi bấm nút `Ôn thẻ từ` ở góc trên phải — app chỉ chạy `setActiveTab('flashcard')` mà không truyền thư mục đang mở vào `FlashcardView`, buộc người dùng phải chọn lại thư mục thêm 1 lần nữa.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi bấm `Ôn thẻ từ` từ bên trong `activeFolder` của `WordlistView`, tự động truyền `activeFolder.id` sang `FlashcardView` để bắt đầu ôn đúng thư mục đó ngay. Đo hiệu quả: giảm 50% bước điều hướng từ Sổ từ sang Flashcard.
   4. **Vị trí/Tính năng cụ thể:** Hiển thị nguồn gốc của từ (`source` / ngày thêm) trong bảng `WordlistView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi xem lại một từ khó trong `WordlistView`, người học không nhớ mình đã lưu nó từ đề nào hay bộ từ nào, làm giảm móc neo trí nhớ theo bối cảnh (episodic memory).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn nhãn nguồn nhỏ gọn (VD `Đề 450–550 · Câu 112` hoặc `Bộ TOEIC 600+`) ngay cạnh danh mục chủ đề trong dòng từ của `WordlistView` và mặt sau `FlashcardView`. Đo hiệu quả: tăng tốc độ gợi nhớ ngữ cảnh của học viên khi ôn lại sau 7–14 ngày.
   5. **Vị trí/Tính năng cụ thể:** Liên kết mở lại `Đấu Trường Game` trực tiếp từ `WordlistView.tsx` khi đang xem 1 thư mục.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Bên trong thanh tiêu đề `activeFolder` của `WordlistView` (dòng 317–349) chỉ có 3 nút quản lý (`Thêm nhiều từ`, `Đổi tên`, `Xóa`), thiếu hẳn 2 nút học trực tiếp cho thư mục đó là `Ôn thẻ` và `Chơi Game với thư mục này`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm 2 nút CTA gọn `Ôn Flashcard` và `Chơi Game` ngay trên banner `activeFolder` (với điều kiện thư mục có ≥ 4 từ cho Game). Đo hiệu quả: tăng lượng phiên chơi Game dùng từ cá nhân (thay vì bộ mẫu) thêm ≥ 30%.

---

### U084
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U084` — Cao Thị Minh Thư (Sinh viên năm 2, nhóm Quen dùng Flashcard viết tay & Rất sợ quên nghĩa Việt sang Anh)
   - **Trình độ/Chức danh:** SV năm 2 ngành Thương mại Điện tử — ĐH Công nghiệp TP.HCM (IUH) (mức A2+, mục tiêu TOEIC 600+ để đọc tài liệu sàn TMĐT & nộp chuẩn đầu ra)
   - **Thiết bị & Bối cảnh thật:** Laptop Asus Zenbook + điện thoại Vivo V27e (Android); trước giờ hay học từ vựng bằng cách chép tay ra sổ kẻ 2 cột rồi gấp giấy dò bài, mới chuyển sang dùng app gần đây.
   - **Mục tiêu & Nỗi đau chính:** Rất cần luyện nhớ chính tả và dịch ngược `Việt → Anh` để không bị tình trạng "đọc thì hiểu sơ sơ mà bảo tự nhớ từ đó là gì thì chịu chết". Nỗi đau là hay gõ nhầm 1–2 chữ cái khi luyện `Chính tả` (`SpellingView`) nhưng không biết mình sai chữ nào so với đáp án chuẩn.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở `Từ vựng` → `Luyện nhanh` → `Chính tả` (`SpellingView`), chọn lọc thư mục `Mua Sắm, Giá Cả & Tiền Bạc` (50 từ), luyện gõ 20 từ bằng cả bàn phím laptop lẫn điện thoại.
   - Thử bấm nút `Gợi ý` (`handleHint`) nhiều lần và thử gõ sai 1 ký tự (VD gõ `reciept` thay vì `receipt`) để xem cách app chỉ lỗi sai.
   - Chuyển sang `FlashcardView` chế độ `Việt → Anh` và thử đối chiếu với `Xếp Chữ Phá Đảo` (`WordScrambleGame`).
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) `SpellingView` có hẳn câu ví dụ đục lỗ (`maskedExample`) kèm nghĩa tiếng Việt và loa phát âm, học xong nhớ cả cách viết lẫn cách dùng trong câu; (2) Tính năng tự chuyển chữ tiếng Việt lỡ gõ Unikey về tiếng Anh hoạt động cực tốt, không bị báo sai oan khi gõ `receive` thành `rêcive`; (3) Trên `WordlistView`, nút `Che nghĩa tự ôn` giống hệt thói quen gấp đôi tờ giấy dò bài của mình hồi xưa!
   - **Câu nói cửa miệng/cảm xúc thật:** *"Gõ 'reciept' bị báo sai là đúng rồi, nhưng nó chỉ hiện chữ 'receipt' bên dưới chứ không tô đỏ đúng 2 chữ 'ie' bị đảo ngược nên nhiều từ dài 10 chữ mình phải ngồi dò từng ký tự xem mình sai chỗ nào!"*
   - **Điểm hài lòng:** `7.3/10` | **Xác suất quay lại:** `78%` | **Xác suất trả tiền:** `40%` *(đang quen học miễn phí, nếu sau 1 tháng thấy thuộc được 100 từ chắc chắn sẽ lên Tự Học 149k/năm).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Phản hồi so sánh chữ sai trong `SpellingView.tsx` khi `status === 'wrong'`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi người học gõ sai một từ dài (VD `accomodate` thiếu 1 chữ `m`, hoặc `maintanance` sai chữ `e` thành `a`), `SpellingView` chỉ báo sai và in đáp án đúng nguyên một màu, không tô nổi bật vị trí ký tự bị thiếu/sai (character diff) như Quizlet Write/MochiMochi.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị dòng so sánh ký tự trực quan (gạch đỏ ký tự gõ thừa/sai và tô xanh đậm ký tự đúng bị thiếu/đảo vị trí) ngay khi `status === 'wrong'`. Đo hiệu quả: giảm ≥ 35% lỗi tái phạm cùng lỗi chính tả ở lần ôn sau.
   2. **Vị trí/Tính năng cụ thể:** Chế độ bắt gõ lại 1 lần sau khi gõ sai trong `SpellingView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện tại khi gõ sai hoặc bấm `Xem đáp án` (`handleReveal`), người học bấm `Enter` là nhảy ngay sang từ tiếp theo mà không cần gõ lại từ đúng lần nào, làm mất cơ hội rèn trí nhớ cơ bắp (muscle memory).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tùy chọn bật/tắt `"Gõ lại 1 lần cho đúng trước khi qua từ mới"` (mặc định bật cho từ sai) và tự động chèn từ vừa sai quay lại cuối vòng. Đo hiệu quả: tỷ lệ nhớ chính tả đúng sau 48h tăng ≥ 25%.
   3. **Vị trí/Tính năng cụ thể:** Trạng thái `Từ đã dùng Gợi ý` (`hintLevel > 0`) khi chấm điểm trong `SpellingView.tsx` (dòng 136–159).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nếu người học bấm nút `Gợi ý` tới tận 5–6 lần (lộ gần hết cả từ) rồi gõ nốt 1 chữ cuối bấm Kiểm tra, `SpellingView` vẫn chấm `isRight = true`, cộng `streak + 1` và đẩy `mastery + 1` + kéo dài lịch FSRS như thể tự nhớ hoàn toàn! Điều này làm sai lệch đánh giá mức độ thuộc thực sự.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi `hintLevel > 0`, vẫn khích lệ người học hoàn thành từ nhưng đánh dấu mức chấm FSRS là `hard` (hoặc không tăng `mastery`) và không tính cộng `streak`, kèm nhãn `"Đã dùng X gợi ý — sẽ ôn lại sớm hơn"`. Đo hiệu quả: bảo toàn 100% độ trung thực của chỉ số `Đã thuộc (mastery)` và lịch ôn FSRS.
   4. **Vị trí/Tính năng cụ thể:** Bảng `WordlistView.tsx` trên Mobile khi bật `Che nghĩa tự ôn` (`recallMode`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi bấm lật xem nghĩa ở dòng thứ 1 đến dòng thứ 10, nếu muốn che lại toàn bộ để dò lại lần 2 thì phải bấm tắt rồi bật lại nút `Che nghĩa tự ôn` tuốt trên đầu trang (phải cuộn ngược lên tận trên).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi `recallMode` bật, hiển thị một thanh nổi gọn ở đáy màn hình Mobile: `Đã lật X/30 từ · [Che lại hết] · [Ôn Flashcard trang này]`. Đo hiệu quả: tăng số lượt tự dò lặp lại trong `WordlistView` lên ≥ 2 lần.
   5. **Vị trí/Tính năng cụ thể:** Ô nhập liệu trong `FlashcardView.tsx` chiều `Việt → Anh`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở chiều `Việt → Anh`, nhiều bạn chỉ nhìn nghĩa rồi tự nghĩ trong đầu "chắc mình nhớ từ này viết sao rồi" nên bấm `Tốt`, nhưng thực tế lại quên mất chữ `c` hay chữ `s`. Không có tùy chọn ô gõ kiểm tra nhanh trên mặt trước thẻ như tính năng `type:Front` của Anki.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm toggle tùy chọn `"Gõ kiểm tra chính tả trên thẻ Việt → Anh"` ở `FlashcardView`: mặt trước có ô nhập nhỏ, lật thẻ tự đối chiếu chữ vừa gõ với đáp án chuẩn rồi mới chọn 4 mức FSRS. Đo hiệu quả: tăng tỷ lệ chính xác chính tả của nhóm học thẻ chiều Việt → Anh thêm ≥ 30%.

---

### U085
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U085` — Dương Minh Trí (Sinh viên năm 3, nhóm Mê RPG & Thích cày thành tích)
   - **Trình độ/Chức danh:** SV năm 3 ngành Tự động hóa — ĐH Bách Khoa Hà Nội (HUST) (TOEIC 620, mục tiêu 750+, mê các game nhập vai Turn-based RPG như Pokémon, Final Fantasy)
   - **Thiết bị & Bối cảnh thật:** PC màn 27" ở KTX Bách Khoa + iPhone 13; hay giải lao 15 phút giữa các bài lab bằng cách vào `Đấu Trường Game` đánh Boss từ vựng.
   - **Mục tiêu & Nỗi đau chính:** Thích cảm giác lên cấp, xây chiến thuật trong game từ vựng để ôn không biết chán. Nỗi đau là `Đấu Trùm RPG` hiện mới chỉ có 5 tầng cố định, chơi qua tầng 5 thắng xong là hết màn, không có độ khó cao hơn hay chế độ Vô tận (Endless Tower).
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Chơi thông 3 lượt `Đấu Trùm RPG` (`VocabBossBattleGame`) trên bộ `TOEIC Trung Cấp (600 – 700)`: lượt đầu thua ở Boss 4 (`Golem Cổ Ngữ`), lượt hai vận dụng combo `Hồi máu (50% Nộ)` + `Tuyệt Chiêu (100% Nộ)` hạ gục gọn cả Boss 5 (`Bạch Tuộc IELTS 9.0`), đạt 3 sao.
   - Chuyển sang thử `Gỡ Bom` (`WordBombGame`) và `Không Chiến 2.0` (`AirCombatView`) xem cảm giác sinh tồn vô hạn khác gì với 5 tầng cố định của Boss Battle.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) `Đấu Trùm RPG` có chiến thuật cực đã: phải cân não giữa dùng `50% Nộ` để hồi +35 HP lúc máu yếu hay ráng chịu đòn tích `100% Nộ` bắn tia laser 95 sát thương kết liễu Boss đang `NỔI GIẬN!`; (2) Mỗi tầng Boss đổi hẳn khung cảnh bầu trời & mặt đất (Thảo Nguyên → Rừng Hoàng Hôn → Lâu Đài Trăng → Hang Pha Lê → Đỉnh Tinh Tú) nên không bị nhàm mắt; (3) Hiệu ứng rung màn hình, chém chí mạng `x3` và thanh đồng hồ đổi màu đỏ lúc còn 3 giây tạo nhịp độ cực hồi hộp.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Con Đấu Trùm RPG làm có hồn thật sự, đánh tới tầng 5 ăn trọn 3 sao xong tự nhiên thấy hụt hẫng vì hết Boss để đánh! Giá mà có thêm chế độ Tháp Vô Tận (Tầng 6+) với Boss yếu đi nếu mình trả lời đúng từ khó thì cày suốt kỳ luôn!"*
   - **Điểm hài lòng:** `8.0/10` | **Xác suất quay lại:** `86%` | **Xác suất trả tiền:** `55%` *(rất thiện cảm với chất lượng game và bộ đề TOEIC, sẵn sàng mua Tự Học 149k/năm để nạp thêm kho từ đánh Boss không bị lặp).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Giới hạn 5 tầng cố định `BOSS_ROSTER` trong `VocabBossBattleGame.tsx` (dòng 55–61).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi người chơi đã quen bộ từ và hạ xong Tầng 5 (~3–4 phút), chiến dịch kết thúc hẳn. Những sinh viên khá tiếng Anh hoặc thích cày điểm kỷ lục không có chế độ tiếp diễn (Endless) để thử thách giới hạn của bản thân.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Sau khi hạ Boss Tầng 5, ngoài nút `Tổng kết Chiến thắng`, cho phép chọn `"Tiến vào Tháp Vô Tận (Tầng 6+)"` với máu Boss tăng +20%/tầng, thời gian 6s và ưu tiên rút các từ `Chưa thuộc / Hay quên` làm đòn đánh Boss. Đo hiệu quả: tăng thời gian gắn bó với `Đấu Trùm RPG` thêm ≥ 40% ở nhóm đã đạt 3 sao.
   2. **Vị trí/Tính năng cụ thể:** Độ dài của từ mục tiêu và thời gian lượt (`turnSeconds`) trong `VocabBossBattleGame.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi lên Tầng 4–5 chỉ còn `7 giây/lượt`, nếu gặp chế độ `en_to_vi` với 4 đáp án tiếng Việt dài mỗi câu 8–10 chữ, người chơi đọc xong 4 phương án đã hết 5,5 giây; lại không có chỉ báo rõ ràng đang là câu hỏi dễ hay khó để tính nước dùng kỹ năng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tạm dừng đếm ngược `turnTimer` trong 0,5 giây đầu khi câu mới vừa hiện (để mắt kịp định vị), và rút gọn độ dài hiển thị phương án nhiễu tối đa 1 nghĩa chính ngắn gọn khi đấu ở Tầng 4–5 (`7 giây`). Đo hiệu quả: giảm tỷ lệ hết giờ oan do đọc không kịp phương án dài xuống <5%.
   3. **Vị trí/Tính năng cụ thể:** Quy đổi `Điểm/XP` trong `VocabBossBattleGame.tsx` theo độ khó từ vựng.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Chơi `Đấu Trùm RPG` bằng bộ `A1–A2` cực dễ hay bộ `TOEIC 900+` cực khó đều tính điểm và sát thương y hệt nhau, không có phần thưởng khuyến khích người chơi nâng cấp nguồn từ sang từ `Chưa thuộc` (`hard`) hay `Đến hạn` (`due`).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm hệ số thưởng `+25% XP & Điểm` khi người chơi chọn nguồn từ `Cần ôn hôm nay` hoặc `Chưa thuộc` thay vì `Tất cả` hay `Bộ mẫu`, hiển thị rõ badge `x1.25 XP Ôn FSRS` ngay cạnh dropdown chọn nguồn từ ở `VocabArcadeView`. Đo hiệu quả: tăng tỷ lệ người chơi chủ động chọn chế độ ôn từ `Đến hạn / Chưa thuộc` trong Arcade lên ≥ 50%.
   4. **Vị trí/Tính năng cụ thể:** Hiệu ứng chuyển tầng giữa 2 Boss trong `VocabBossBattleGame.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi hạ xong Boss tầng 1, chỉ sau 680ms đã lập tức chuyển sang câu hỏi của Boss tầng 2 với đồng hồ chạy ngay, không có 1,5 giây nghỉ lấy hơi để thấy rõ tên Boss mới và lượng máu được hồi nhẹ giữa tầng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm banner chuyển tầng 1,4 giây (`"CHIẾN THẮNG TẦNG 1! +15 HP · Chuẩn bị đấu Rồng Lửa Nhí"`) với đồng hồ tạm dừng trong lúc chuyển cảnh. Đo hiệu quả: giảm tỷ lệ bị Boss tầng mới đánh bất ngờ ở giây đầu xuống 0%.
   5. **Vị trí/Tính năng cụ thể:** Bảng lịch sử điểm cao & kỷ lục cá nhân từng game trong `VocabArcadeView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên mỗi thẻ poster game chỉ hiện duy nhất `bestScore` và số sao (`0–3 ★`), không xem được `bestStreak` (combo cao nhất), số ván đã chơi (`gamesPlayed`) hay lịch sử tiến bộ của bản thân dù dữ liệu `ArcadeGameRecord` đã lưu đầy đủ `bestStreak` và `gamesPlayed`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm modal nhỏ `Hồ sơ Đấu Trường` (mở khi bấm vào pill `Lv.X · ?/18 Sao`) hiển thị đầy đủ kỷ lục từng game (`Điểm cao nhất`, `Combo đỉnh`, `Số ván`, `Tổng từ đã luyện đúng`). Đo hiệu quả: tăng động lực phá kỷ lục cá nhân (tỷ lệ chơi lại >2 ván/phiên tăng ≥ 18%).

---

### U086
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U086` — Lê Thị Bảo Ngọc (Sinh viên năm 2, nhóm Học bằng tiếng Anh không có máy tính — 100% Mobile)
   - **Trình độ/Chức danh:** SV năm 2 ngành Sư phạm Tiểu học — ĐH Sư phạm TP.HCM (mức A2, cần chứng chỉ tiếng Anh B1/TOEIC 500, chưa có laptop riêng)
   - **Thiết bị & Bối cảnh thật:** Samsung Galaxy A24 (Android, màn 390×844, 4G giới hạn dung lượng 2GB/ngày), học 100% trên trình duyệt Chrome điện thoại tại phòng trọ Quận 5.
   - **Mục tiêu & Nỗi đau chính:** Cần học từ vựng căn bản + giao tiếp hằng ngày nhẹ nhàng, ít tốn 4G và thao tác thật thoải mái trên màn hình dọc điện thoại. Nỗi đau là hay gặp tình trạng chữ dài bị vỡ dòng hoặc các trang trên điện thoại kéo dài quá tốn công, tốn data nếu tải nhiều ảnh nặng.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở `Từ vựng` (`VocabHubView`) hoàn toàn trên Galaxy A24: đi qua cả 4 tab `Ôn thẻ`, `Bộ sẵn`, `Sổ từ`, `Luyện` và nút `Thêm từ mới`.
   - Trong `Sổ từ của tôi` → bấm sang `Sơ đồ tư duy` (`VocabMindMap`) trên màn hình dọc `390×844`: thử kéo pan, zoom 2 ngón (pinch-to-zoom) và bấm xem Inspector của từng từ.
   - Mở `Đấu Trường Game`, thấy 6 poster game xếp 1 cột dọc rất đẹp nhưng phải kéo xuống mới thấy 3 game dưới, rồi bấm chơi `Match Rush 60s` và `Xếp Chữ Phá Đảo`.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) `Match Rush 60s` trên điện thoại có riêng giao diện 2 cột nút to rõ, bấm siêu nhạy, không bị bắt bấm trên canvas bé tí; (2) 4 tab trên `VocabHubView` (`Ôn thẻ · Bộ sẵn · Sổ từ · Luyện`) rút gọn nhãn thông minh (`shortLabel`) vừa khít chiều ngang 390px; (3) Ảnh bìa 6 game dùng định dạng `.webp` và lazy-load từ thẻ thứ 3 trở đi nên tải trên mạng 4G rất nhanh, ít tốn dung lượng.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Mở Sơ đồ tư duy trên điện thoại kéo đi kéo lại hơi bị mỏi tay, lúc bấm vào một từ hiện cái bảng xem chi tiết ở dưới nó che luôn nửa sơ đồ! Mà mấy cái bộ từ ở 'Bộ sẵn' mỗi thẻ cao quá, kéo qua 44 bộ mỏi cả ngón cái luôn!"*
   - **Điểm hài lòng:** `7.2/10` | **Xác suất quay lại:** `76%` | **Xác suất trả tiền:** `50%` *(dù là sinh viên chưa có laptop nhưng gói 149k/năm tính ra chỉ 12k/tháng bằng 1 ly trà tắc, rất dễ mua nếu dùng mượt trên điện thoại).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Trải nghiệm `VocabMindMap` (`XMindCanvas.tsx`) trên màn hình dọc Mobile (`390×844`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sơ đồ XMind bố cục ngang (`balanced` trái-phải) vốn tối ưu cho màn rộng Desktop. Trên màn dọc 390px, nhánh tỏa hai bên bị thu nhỏ khó đọc, thanh toolbar trên cùng có tới 2 hàng nút chiếm chỗ, và khi bấm 1 node thì khung Inspector bật lên che khuất phần lớn vùng nhìn canvas.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trên Mobile (`< 640px`), tự động chuyển `defaultLayout` của `XMindCanvas` sang chế độ cây dọc/phải (`right` hoặc dạng Accordion cây màu có thể chạm mở từng nhánh cực mượt) kèm nút `Toàn màn hình` (`Fullscreen`) nổi gọn. Đo hiệu quả: tăng thời gian sử dụng `Sơ đồ tư duy` trên Mobile lên ≥ 2 lần, giảm tỷ lệ thoát trong 10 giây đầu xuống <15%.
   2. **Vị trí/Tính năng cụ thể:** Mật độ hiển thị 44 thẻ bộ từ trong `VocabDeckLibrary.tsx` trên Mobile.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mỗi thẻ trong `VocabDeckLibrary` hiện hiển thị đầy đủ badge + tiêu đề + mô tả 2–3 dòng + 5 chip `previewWords` + thanh footer 2 nút (`Xem 50 từ`, `+15 từ`, `Nạp 50 từ`), cao ~270px/thẻ. 44 bộ xếp 1 cột tạo thành trang cao hơn **12.000px** trên điện thoại!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trên Mobile, gom các kệ thành từng nhóm thu gọn hoặc thêm phân trang / nút `Xem thêm 10 bộ` (mặc định hiển thị 8–10 bộ phù hợp nhất trước, kèm nút `Thu gọn thẻ` ẩn bớt `previewWords` cho gọn). Đo hiệu quả: giảm chiều cao cuộn mặc định của `VocabDeckLibrary` trên Mobile từ >12.000px xuống <2.800px.
   3. **Vị trí/Tính năng cụ thể:** Bố cục lưới poster 6 game trong `VocabArcadeView.tsx` (dòng 516: `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`) trên Mobile.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên điện thoại `grid-cols-1` mỗi thẻ `aspect-[16/10]` khá to, màn hình đầu tiên chỉ thấy đúng 2 game (`Wordle` và `Match Rush 60s`), nhiều bạn học 100% trên điện thoại không kéo xuống nên bỏ qua luôn `Đấu Trùm RPG`, `Gỡ Bom` và `Không Chiến 2.0`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đổi sang `grid-cols-2 gap-3` (khổ vuông/4:3 gọn đẹp) hoặc thẻ ngang gọn trên Mobile để hiển thị cùng lúc **4–6 game ngay trong 1 màn hình điện thoại** mà không cần cuộn sâu. Đo hiệu quả: tăng tỷ lệ khám phá 3 game ở nửa dưới (`Boss Battle`, `Word Bomb`, `Air Combat`) trên Mobile thêm ≥ 45%.
   4. **Vị trí/Tính năng cụ thể:** Thanh header `VocabArcadeView.tsx` trên Mobile (`390px`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Thanh header trên Mobile gồm tiêu đề `Đấu Trường Game` + pill `Lv.1 · 0/18` + dropdown chọn nguồn từ + nút `Nhiệm vụ 0/3` + nút `Nhạc` + nút `Loa` — xếp thành 3 hàng lộn xộn chiếm tới ~190px trước khi thấy thẻ game đầu tiên.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Sắp gọn header Mobile thành đúng 2 hàng sạch: Hàng 1 (`Đấu Trường Game` + `Lv.X` + 2 icon âm thanh), Hàng 2 (Dropdown nguồn từ `flex-1` + nút `Nhiệm vụ 0/3`). Đo hiệu quả: tiết kiệm ~70px chiều dọc trên Mobile và tăng tính thẩm mỹ rõ rệt.
   5. **Vị trí/Tính năng cụ thể:** Chế độ học ngoại tuyến (`Offline`) cho 44 bộ từ trên mạng 4G chập chờn.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi sinh viên đã nạp 2 bộ từ vào sổ (lưu cục bộ), việc ôn `FlashcardView` vẫn chạy được offline tốt, nhưng nếu bấm `Xem 50 từ` hoặc bấm loa đọc trên các bộ mới lúc xe buýt đi qua vùng mất sóng thì hiện toast lỗi chung chung `"Không tải được danh sách từ..."`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị badge rõ `"Đang ngoại tuyến — bạn vẫn ôn Flashcard & chơi Game với X từ trong sổ bình thường!"` và cache các file `/vocab-decks/*.json` đã xem vào Cache Storage/Service Worker. Đo hiệu quả: giảm 100% cảm giác hoang mang khi rớt mạng 4G giữa đường.

---

### U087
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U087` — Trịnh Minh Hải (Sinh viên năm 3, nhóm Hay quên cực nặng, nghiện Cô My)
   - **Trình độ/Chức danh:** SV năm 3 ngành Xây dựng Dân dụng — ĐH Xây dựng Hà Nội (HUCE) (mất gốc sâu ~300 TOEIC, hay bị học trước quên sau chỉ sau 1 ngày)
   - **Thiết bị & Bối cảnh thật:** Laptop Asus TUF + Samsung Galaxy S21 FE; đang học lại tiếng Anh từ con số 0 để kịp xét tốt nghiệp năm 4, rất cần người hướng dẫn mẹo nhớ hài hước, dễ liên tưởng.
   - **Mục tiêu & Nỗi đau chính:** Cần nhớ những từ Xây dựng, Kỹ thuật và TOEIC 450 dễ bị nhầm mặt chữ (`maintenance`, `supervisor`, `implement`, `renovate`). Nỗi đau lớn nhất là lật Flashcard 5 lần vẫn quên cùng một từ, đến lúc nhớ nổi thì lại hết lượt Cô My miễn phí (3 lượt/ngày).
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Nạp bộ `TOEIC Nền Tảng (450 – 550)` và `Nhà Cửa, Phòng Trọ & Đồ Gia Dụng`, bắt đầu ôn trên `FlashcardView`.
   - Bấm `Quên` liên tục trên 3 từ khó (`maintenance`, `quarterly`, `supervisor`) cho tới khi thấy badge vàng `Hay quên` xuất hiện ở góc phải thẻ và nút `Cô My gợi ý nhớ` (`InlineTeacherCoachButton`) bật ra ở mặt sau.
   - Bấm hỏi `Cô My gợi ý nhớ` cho cả 3 từ đó → tiêu hết 3/3 lượt Cô My miễn phí trong ngày; qua phòng thi định hỏi tiếp 1 câu thì bị báo hết quota!
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Nút `Cô My gợi ý nhớ` ngay mặt sau thẻ `Hay quên` cực kỳ đúng lúc — Cô My cho mẹo nhớ theo kiểu tách gốc từ/liên tưởng tiếng Việt ngắn gọn rất dễ thuộc, không lan man dài dòng; (2) Tính năng tự đẩy thẻ `Quên` quay lại sau đúng 3 thẻ (`requeueForgottenCard`) buộc mình phải gặp lại ngay khi còn lờ mờ nhớ, hiệu quả hơn hẳn lật 1 lèo rồi bỏ; (3) Có chế độ `Học lại từ đầu` (`RotateCcw`) và `Xáo trộn` (`Shuffle`) tiện ôn đi ôn lại 1 bộ nhỏ.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Cô My chỉ mẹo nhớ từ 'Hay quên' cuốn thật sự, nhưng mà mỗi lần bấm gợi ý nhớ trên Flashcard cũng bị trừ luôn vào 3 lượt hỏi bài tập của Cô My trong ngày hả? Mới hỏi mẹo nhớ 3 từ vựng xong qua làm đề hết sạch lượt hỏi luôn, tiếc đứt ruột!"*
   - **Điểm hài lòng:** `7.5/10` | **Xác suất quay lại:** `81%` | **Xác suất trả tiền:** `55%` *(nếu gắn khóa Gemini cá nhân ở gói Tự Học 149k/năm hoặc mua gói Pro 59k/tháng để hỏi Cô My thoải mái thì rất đáng tiền).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Lưu lại câu trả lời mẹo nhớ của Cô My (`InlineTeacherCoachButton` `mode="leech_coach"`) trong `FlashcardView.tsx` (dòng 728–738).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi người học tốn 1 lượt quota hỏi `Cô My gợi ý nhớ` cho từ `maintenance`, mẹo nhớ rất hay hiện ra ở phiên đó, nhưng sang thẻ khác rồi hôm sau quay lại đúng thẻ `maintenance` thì gợi ý cũ của Cô My **biến mất hoàn toàn** — muốn đọc lại phải tốn thêm 1 lượt gọi AI nữa!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự động lưu mẹo nhớ Cô My vừa sinh vào trường `mnemonicNote` của `WordItem` (có nút `Đã lưu mẹo nhớ vào thẻ`), để những lần ôn sau thẻ tự hiển thị ngay mẹo nhớ đó mà không tốn thêm quota API hay thời gian chờ. Đo hiệu quả: tiết kiệm 100% quota hỏi trùng cùng 1 từ, tăng tỷ lệ thoát khỏi trạng thái `Hay quên` sau 3 lần ôn lên ≥ 70%.
   2. **Vị trí/Tính năng cụ thể:** Minh bạch chi phí quota trước khi bấm `Cô My gợi ý nhớ` trong `FlashcardView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nút `Cô My gợi ý nhớ` không ghi chú sẽ trừ vào `3 lượt hỏi Cô My/ngày` dùng chung với Phòng thi. Người dùng Free bấm thử 3 thẻ từ vựng cho vui xong sang làm đề TOEIC mới tá hỏa vì hết sạch lượt hỏi Cô My.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị chú thích nhỏ gọn ngay cạnh hoặc tooltip nút `Cô My gợi ý nhớ (còn X/3 lượt hôm nay)`, hoặc tách riêng mẹo nhớ từ vựng ngắn (hoặc sinh sẵn mẹo nhớ tĩnh cho 200 từ TOEIC hay quên nhất không tốn quota AI). Đo hiệu quả: giảm 100% cảm giác "bị trừ lượt bất ngờ", giữ trọn 3 lượt AI cho phòng thi sâu hơn.
   3. **Vị trí/Tính năng cụ thể:** Bộ lọc riêng `Hay quên (Leech)` trong `FlashcardView.tsx` và `WordlistView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hệ thống đã có hàm `isLeechWord(current)` rất hay và thống kê Leech ở tab `Tiến độ`, nhưng ngay trong `FlashcardView` (hàng lọc `Tất cả / Đến hạn / Từ mới / Đang học`) và `WordlistView` (`Tất cả / Mới / Đang ôn / Đã thuộc`) lại không có chip lọc riêng `Hay quên (N)` để tập trung diệt dứt điểm các từ cứng đầu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung chip lọc `Hay quên (N)` (chỉ hiện khi có ≥ 1 từ Leech) ở cả `FlashcardView`, `WordlistView` và nguồn từ của `VocabArcadeView`. Đo hiệu quả: giảm số lượng từ Leech tồn đọng trung bình mỗi học viên ≥ 35% sau 2 tuần.
   4. **Vị trí/Tính năng cụ thể:** Nhịp lặp lại của `requeueForgottenCard` trong `FlashcardView.tsx` (dòng 159: cố định khoảng cách `3` thẻ) khi phiên chỉ còn ít thẻ cuối.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đang ở thẻ cuối cùng của bộ (VD thẻ 15/15) mà bấm `Quên`, thẻ được chèn ngay vị trí kế tiếp (0 thẻ đệm) nên vừa lật xong lại hiện y nguyên thẻ đó lập tức — trí nhớ tức thời 2 giây khiến người học tưởng mình đã thuộc liền bấm `Tốt`, nhưng 10 phút sau lại quên sạch.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi bấm `Quên` ở 2 thẻ cuối cùng của phiên, nếu phiên có ≥ 4 thẻ thì trộn xen kẽ kèm 1 thẻ `Khó` vừa ôn trước đó làm thẻ đệm để buộc não thực sự phải truy xuất lại sau ít nhất 15–20 giây. Đo hiệu quả: tăng tỷ lệ nhớ thật sau 24h cho các thẻ quên cuối phiên thêm ≥ 20%.
   5. **Vị trí/Tính năng cụ thể:** Gợi ý âm đọc tách vần / trọng âm trên mặt thẻ `FlashcardView.tsx` cho người mất gốc.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người mất gốc như sinh viên kỹ thuật nhìn phiên âm IPA `/ˈmeɪntənəns/` hay `/ˈsuːpərvaɪzər/` vẫn rất khó tự nhẩm phát âm theo nếu không đánh dấu rõ số âm tiết và âm tiết nhấn trọng âm.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tô đậm phần âm tiết mang dấu nhấn trọng âm trong chuỗi IPA (sau ký tự `ˈ`) và thêm nút loa tốc độ chậm `0.75x` ngay cạnh loa chuẩn trên mặt thẻ. Đo hiệu quả: tăng tỷ lệ người mất gốc bật nghe và tự nhẩm đọc theo lên ≥ 40%.

---

### U088
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U088` — Phan Thị Lan Anh (Sinh viên năm 3, nhóm Tỉ mỉ, so sánh trực tiếp MochiMochi & WordNest)
   - **Trình độ/Chức danh:** SV năm 3 ngành Luật Kinh tế — ĐH Luật TP.HCM (mức B1, mục tiêu TOEIC 700+, từng mua gói MochiMochi 1 năm nhưng vừa hết hạn tháng trước)
   - **Thiết bị & Bối cảnh thật:** MacBook Air M1 (Chrome) + iPhone 14; thói quen cực kỳ coi trọng "Thời điểm vàng" (giờ nào nên vào ôn FSRS) và thích nhìn rõ biểu đồ tiến bộ từ vựng theo từng cấp độ nhớ (Level 1 → Level 5).
   - **Mục tiêu & Nỗi đau chính:** Đang tìm app thay thế MochiMochi vừa có từ vựng SRS thông minh vừa có luôn luyện đề TOEIC để khỏi phải mua 2 app riêng lẻ. Nỗi đau là trên WordNest chưa thấy rõ biểu đồ phân bổ độ nhớ 5 cấp độ hoặc dự báo số thẻ đến hạn 7 ngày tới, và chưa có nhắc nhở giờ vàng ôn thẻ.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - So sánh trực tiếp trải nghiệm học từ trên `VocabHubView` (`FlashcardView` + `WordlistView` + `VocabDeckLibrary`) với MochiMochi: nạp 2 bộ `TOEIC Nền Tảng` và `Văn Phòng & Hành Chính`.
   - Ôn 25 thẻ trên `FlashcardView` thấy có chỉ số `FSRS · 92%` nhưng qua `WordlistView` lại chỉ thấy thanh 3 mức đơn giản `Mới / Đang ôn / Đã thuộc` (mất hẳn thông tin độ ổn định FSRS và lịch ôn tuần tới).
   - Mở `Tiến độ` (`ProgressView`) kiểm tra xem có lịch dự báo thẻ đến hạn 7 ngày tới hay cài đặt nhắc giờ ôn mỗi tối không → chưa thấy.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) WordNest gộp được cả từ vựng FSRS v5 + 6 mini-game + 5 bộ đề TOEIC trong 1 gói Tự Học `149k/năm`, rẻ hơn MochiMochi (chỉ có từ vựng ~499k/năm) rất nhiều; (2) Kho 44 bộ từ có đầy đủ câu ví dụ tự nhiên và phát âm, không phải tự tạo bộ thẻ; (3) Trên mặt sau thẻ có hiển thị trước khoảng thời gian ôn lại của từng nút (`Quên: Lặp lại ngay · Khó: 1 ngày · Tốt: 3 ngày · Dễ: 7 ngày`) cực kỳ minh bạch khoa học.
   - **Câu nói cửa miệng/cảm xúc thật:** *"So với MochiMochi thì WordNest rẻ hơn hẳn lại có cả luyện đề với 6 game xịn, chỉ thiếu đúng cảm giác 'Thời điểm vàng' với cái biểu đồ cột 5 cấp độ nhớ để nhìn thấy từ của mình đang lớn dần lên từng ngày thôi!"*
   - **Điểm hài lòng:** `8.0/10` | **Xác suất quay lại:** `85%` | **Xác suất trả tiền:** `55%` *(gần như chắc chắn chuyển từ MochiMochi sang mua gói Tự Học 149k/năm nếu có thêm nhắc lịch ôn và biểu đồ dự báo 7 ngày).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Thống kê phân bổ cấp độ trí nhớ & dự báo lịch ôn 7 ngày tới trong `VocabHubView.tsx` / `WordlistView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `WordlistView` hiện gom toàn bộ từ vào 3 mức khá thô (`Mới`, `Đang ôn`, `Đã thuộc`) dựa trên `mastery 0..3`, làm mờ đi sức mạnh thực sự của thuật toán FSRS v5 (`srsStability`, `srsInterval`). Người học quen MochiMochi/Anki muốn thấy biểu đồ 5 nấc độ bền trí nhớ (`Mới → 1–3 ngày → 4–14 ngày → 15–30 ngày → >30 ngày Nhớ vĩnh viễn`) và dự báo số thẻ đến hạn 7 ngày tới.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm thẻ gọn `"Độ bền trí nhớ FSRS & Dự báo 7 ngày"` (có thể thu gọn) ở đầu `WordlistView` hoặc `ProgressView`, hiển thị 5 cột cấp độ nhớ theo `srsInterval` và số thẻ sắp đến hạn `Hôm nay / Ngày mai / +2..+6 ngày`. Đo hiệu quả: tăng D30 retention nhóm chuyển từ MochiMochi/Anki thêm ≥ 18%.
   2. **Vị trí/Tính năng cụ thể:** Tính năng nhắc giờ ôn "Thời điểm vàng" (Web Notification / Lịch nhắc hàng ngày) từ `VocabHubView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** WordNest chưa có nút cài đặt khung giờ nhắc ôn thẻ mỗi ngày (VD 20:30 hằng ngày), nên sinh viên bận học bài chuyên ngành dễ quên mất chuỗi ngày và để dồn 80 thẻ quá hạn sau 3 ngày không mở web.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút nhỏ `"Đặt giờ nhắc ôn"` ngay góc `VocabHubView` cho phép chọn giờ cố định (hỗ trợ Notification trình duyệt/Desktop Electron hoặc tải file lịch lặp lại `.ics` 1 chạm thêm thẳng vào Google Calendar / Apple Calendar trên điện thoại!). Đo hiệu quả: tăng tỷ lệ mở app đúng khung giờ cố định mỗi ngày lên ≥ 30%.
   3. **Vị trí/Tính năng cụ thể:** Sự lệch pha giữa thanh `mastery` (`0..3`) trong `WordlistView.tsx` và thuật toán FSRS trong `FlashcardView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong `vocabSlice.ts`, `mastery` tăng `+1` đơn giản mỗi lần đánh giá đúng ở Flashcard hoặc chơi Game/Quiz (`recordSpellingResult`), nên một từ mới học hôm nay chỉ cần làm đúng 3 ván `Match Rush` trong 5 phút đã nhảy lên `mastery = 3` (`Đã thuộc vững` màu xanh lá!), dù thực tế mới học được 5 phút và ngày mai vẫn có thể quên!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Định nghĩa trạng thái `Đã thuộc vững` dựa trên chỉ số FSRS thực (`srsInterval >= 14 ngày` hoặc `srsStability >= 14`) thay vì cho phép spam 3 lần trong cùng 1 ngày là lên `mastery = 3`; trong cùng 1 ngày chỉ cho phép tăng tối đa `+1` bậc mastery từ Game/Quiz. Đo hiệu quả: đảm bảo 100% từ gắn nhãn `Đã thuộc` phản ánh đúng trí nhớ dài hạn thực tế.
   4. **Vị trí/Tính năng cụ thể:** Thao tác đặt giới hạn số từ mới/ngày (`New cards/day`) khi ôn `FlashcardView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi nạp trọn 1 bộ 50 từ, tất cả 50 từ lập tức đổ vào hàng đợi `Ôn hôm nay`, nếu người học lỡ ôn hết 50 từ trong 1 ngày thì 2 ngày sau sẽ bị "ngập lụt" 50 thẻ đến hạn cùng lúc, dễ gây kiệt sức bỏ cuộc.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm cài đặt nhẹ `"Từ mới tối đa/ngày: 10 / 15 / 20 / Không giới hạn"` ngay trong `FlashcardView` (mặc định 15 từ mới/ngày, ưu tiên hiển thị hết thẻ `Đến hạn` cũ trước khi rút thêm thẻ mới). Đo hiệu quả: giảm tỷ lệ bỏ ngang vì tồn đọng >80 thẻ quá hạn xuống ≥ 50%.
   5. **Vị trí/Tính năng cụ thể:** Trạng thái `Tạm ẩn (Suspend)` từ trong `WordlistView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong `WordlistView`, người dùng có nút mắt gạch `toggleSuspendWord` để tạm ẩn 1 từ đã quá quen (như `habit`, `discount`), nhưng danh sách lại không có bộ lọc riêng xem các từ `Đang tạm ẩn` để bật lại khi cần, và biểu tượng mắt gạch trên Mobile khá giống biểu tượng `Che nghĩa tự ôn` (`EyeOff`) ở phía trên nên dễ hiểu nhầm là "che nghĩa riêng dòng này"!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đổi icon nút `Tạm ẩn khỏi lịch ôn` sang icon `PauseCircle` (tạm dừng ôn) kèm tooltip rõ ràng, đồng thời thêm chip lọc `Đang tạm dừng (N)` khi có từ suspended. Đo hiệu quả: xóa 100% nhầm lẫn giữa "Che nghĩa" và "Tạm dừng ôn FSRS".

---

### U089
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U089` — Nguyễn Hoàng Nam (Sinh viên năm 2, nhóm Vừa học vừa làm thêm, chỉ có khe giờ vụn 3–5 phút)
   - **Trình độ/Chức danh:** SV năm 2 ngành Công nghệ Ô tô — ĐH Giao thông Vận tải Hà Nội (mức A2, mục tiêu TOEIC 550+, chạy ca phục vụ quán cà phê tối thứ 3–5–7)
   - **Thiết bị & Bối cảnh thật:** Redmi Note 11 (Android, màn 390×866, 4G Viettel), thường tranh thủ đứng sau quầy lúc vắng khách lôi điện thoại ra chơi nhanh 1 ván 60 giây hoặc lật 5–8 thẻ rồi cất túi ngay.
   - **Mục tiêu & Nỗi đau chính:** Cần các phiên học/chơi siêu ngắn 1–3 phút, có thể bỏ túi đột ngột bất cứ lúc nào mà không mất điểm hay hỏng phiên. Nỗi đau là đang chơi dở ván `Đấu Trùm RPG` hoặc `Xếp Chữ 10 vòng` mà có khách gọi đồ uống, tắt màn hình 2 phút mở lại thấy hết giờ chết hoặc mất mạch.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào `Đấu Trường Game` chơi `Match Rush 60s` (hợp khe 1 phút) và `Gỡ Bom` chế độ trắc nghiệm 4 nút (`choice`) bằng 1 tay phải.
   - Thử khóa màn hình điện thoại 45 giây giữa lúc đang chơi `Match Rush 60s` và `Gỡ Bom` để kiểm tra khả năng tự tạm dừng (`visibilitychange`) → thấy `Match Rush` giữ nguyên thời gian rất tốt, nhưng `Gỡ Bom` khi mở lại màn hình có lúc ngòi nổ đã chạy hụt mất 1 nhịp hoặc không rõ còn bao nhiêu giây!
   - Thử chơi `Không Chiến 2.0` (`AirCombatView`) bằng 1 ngón cái tay phải khi đang đứng, thấy khá vui nhưng bấm nút `Pause` ở góc trên hơi với tay.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) `Match Rush 60s` đúng chuẩn 1 phút gọn lẹ, rảnh lúc nào mở ra bắn 1 ván là ôn được 15–20 từ ngay, lại tự dừng đồng hồ khi ẩn tab/tắt màn hình; (2) `Gỡ Bom Từ Vựng` có nút `Đóng băng (3 giây)` cứu nguy cực kịp khi bị phân tâm nhìn khách; (3) Trên `VocabHubView`, các nút điều hướng ở thanh dưới cùng dễ bấm bằng 1 tay không phải với lên tận góc trái màn hình.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Match Rush 60 giây hợp kiểu rảnh tay 1 phút như mình lắm, mà Xếp Chữ bắt đánh tận 10 vòng mới tổng kết hơi lâu, có khách vô tắt màn hình là tụt hứng luôn! Giá mà có chế độ 'Ôn nhanh 3 phút' bốc đại 10 từ đến hạn ra quất phát xong!"*
   - **Điểm hài lòng:** `7.8/10` | **Xác suất quay lại:** `83%` | **Xác suất trả tiền:** `45%` *(thu nhập làm thêm đủ mua Tự Học 149k/năm sau tháng lương này nếu duy trì được thói quen ôn 3 phút mỗi ca làm).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Đồng bộ hành vi tự tạm dừng (`visibilitychange` / `blur`) ở cả 6 mini-game trong `src/components/game/` (`WordBombGame`, `VocabBossBattleGame`, `AirCombatView`, `MatchRushGame`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi người dùng khóa màn hình hoặc có cuộc gọi/thông báo đẩy bật lên che trình duyệt trên điện thoại, vòng `canvas rAF` tự dừng nhưng ở một số game có timer riêng hoặc khi quay lại màn hình trò chơi chạy tiếp ngay lập tức ở giây `1.2s` mà không hiện lớp phủ `"Đã tạm dừng — Chạm để tiếp tục"`, khiến người chơi chưa kịp nhìn chữ đã nổ bom / ăn đòn Boss!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi `document.hidden` trở về `false` trong lúc `phase === 'playing'` của các game có đồng hồ (`MatchRush`, `BossBattle`, `WordBomb`, `AirCombat`), tự động chuyển sang trạng thái `Paused` kèm nút to giữa màn hình `Tiếp tục (3..2..1)` thay vì cho đồng hồ chạy ngay tức khắc. Đo hiệu quả: giảm 100% số lượt chết oan khi bị gián đoạn cuộc gọi/thông báo trên Mobile.
   2. **Vị trí/Tính năng cụ thể:** Thời lượng ván `TOTAL_ROUNDS = 10` cố định trong `WordScrambleGame.tsx` (dòng 39).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Với sinh viên bận rộn rảnh 2 phút, 10 vòng ghép từ dài đôi khi mất 4–5 phút; nếu thoát ở vòng 7 thì không ghi nhận điểm/sao/nhiệm vụ ván đó.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép chọn nhanh độ dài chuyến hải trình ở màn bắt đầu `WordScrambleGame`: `Nhanh (5 vòng · ~2 phút)` hoặc `Chuẩn (10 vòng · ~4 phút)`. Đo hiệu quả: tăng tỷ lệ hoàn thành trọn ván `WordScrambleGame` trên Mobile từ ~55% lên ≥ 80%.
   3. **Vị trí/Tính năng cụ thể:** Nút `Ôn nhanh 3 phút` ngay đầu `VocabHubView.tsx` cho khe giờ vụn.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi chỉ có 3 phút rảnh mà đang có 40 thẻ đến hạn, nhìn `1 / 40` dễ nản không muốn bắt đầu. Người dùng cần 1 nút `Phiên nhanh 8 từ` (lật 5 thẻ FSRS + 1 phút Match Rush gọn) để vào học ngay không cần suy nghĩ chọn tab.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút pill nhỏ `"Ôn nhanh 2 phút (8 thẻ)"` ngay cạnh tiêu đề `Trung tâm Từ vựng` khi `dueCount > 8`. Đo hiệu quả: tăng số phiên học ngắn trong khung giờ ban ngày (10h–17h) thêm ≥ 30%.
   4. **Vị trí/Tính năng cụ thể:** Vị trí nút `Tạm dừng (Pause)` và `Đóng băng / EMP` trong `AirCombatView.tsx` và `WordBombGame.tsx` trên Mobile.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên điện thoại màn 6.5" cầm 1 tay, nút `Pause` nằm tận góc trên phải, còn nút `Đóng băng (1)` trong `WordBombGame` chỉ nhỏ `text-[11px] px-2.5 py-1` nằm giữa hàng chữ phía trên nghĩa tiếng Việt — lúc bom còn 2 giây bấm trượt nút `Đóng băng` rất dễ xảy ra.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nâng kích thước nút `Đóng băng` lên tối thiểu `min-h-[38px] px-3.5` và đặt ngay phía dưới hàng 4 đáp án (trong vùng quét ngón cái) trên Mobile. Đo hiệu quả: tăng tỷ lệ kích hoạt thành công `Đóng băng` trong 2 giây cuối từ ~45% lên ≥ 85%.
   5. **Vị trí/Tính năng cụ thể:** Lưu dở phiên `FlashcardView.tsx` khi chuyển tab hoặc đóng trình duyệt đột ngột.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `sessionIds` và `index` của `FlashcardView` chỉ nằm trong `useState` nội bộ. Nếu đang ôn tới thẻ 14/25 mà bấm sang tab `Sổ từ` xem 1 từ rồi quay lại `Ôn hôm nay`, toàn bộ phiên ôn bị khởi tạo lại từ thẻ `1 / 25` (mất luôn các thẻ `requeueForgottenCard` đang chờ lặp lại sau 3 thẻ!).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lưu tạm trạng thái phiên `Flashcard` (`sessionIds`, `index`, `relearnCount`, `reviewedCount`) vào `sessionStorage` (hết hạn sau 2 giờ hoặc khi đổi filter) để quay lại là học tiếp đúng thẻ `14/25` liền mạch. Đo hiệu quả: loại bỏ 100% tình trạng mất mạch phiên Flashcard khi chuyển tab tra từ.

---

### U090
1. **Hồ sơ:**
   - **Mã & Họ tên:** `U090` — Trần Quang Dũng (Sinh viên năm 3, nhóm Chủ nhiệm CLB Tiếng Anh sinh viên — Đánh giá toàn diện Từ vựng & Game cho cả CLB)
   - **Trình độ/Chức danh:** SV năm 3 ngành Hệ thống Thông tin Quản lý — Học viện Công nghệ Bưu chính Viễn thông (PTIT) Hà Nội (TOEIC 810, Phó chủ nhiệm CLB Tiếng Anh PTIT quy mô ~60 thành viên năm 1–3)
   - **Thiết bị & Bối cảnh thật:** MacBook Air M2 + iPhone 15 Pro + máy chiếu phòng sinh hoạt CLB; đang thử nghiệm WordNest kỹ lưỡng ở mảng Từ vựng & Game để xem có nên đề xuất dùng làm hoạt động khởi động (warm-up) hàng tuần và đăng ký gói CLB (`39k/HV/tháng`) hay không.
   - **Mục tiêu & Nỗi đau chính:** Muốn cả 60 bạn trong CLB cùng cày 1 bộ từ vựng mỗi tuần (VD `TOEIC 450–550` cho năm 1, `TOEIC 600–700` cho năm 2–3) và lấy điểm `Đấu Trường Game` làm mini-game chấm thưởng cuối tuần. Nỗi đau là WordNest chưa có mã/link bộ từ chung cho CLB và chưa có màn hình trình chiếu game cỡ lớn cho sinh hoạt nhóm.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Kiểm tra toàn bộ 4 tab của `VocabHubView` (`Ôn hôm nay`, `Bộ từ có sẵn`, `Sổ từ của tôi`, `Luyện nhanh`), rà soát đủ 44 bộ từ trong `VocabDeckLibrary` (chú ý thấy 8 bộ IELTS vẫn hiện dù app bán gói TOEIC Wave 1) và thử đủ 6 mini-game trong `VocabArcadeView` ở màn hình lớn 1440px.
   - Thử kịch bản sinh hoạt CLB: bật `Match Rush 60s` và `Đấu Trùm RPG` trên laptop nối màn hình lớn để 2 bạn lên thi bấm thử, kiểm tra kích thước chữ, âm thanh BGM/SFX và thử tìm chỗ xuất danh sách từ + điểm tuần của thành viên.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Hiếm có nền tảng Việt Nam nào kết hợp chỉn chu cả FSRS v5 nghiêm túc lẫn 6 mini-game đồ họa hoạt hình 60fps cực kỳ thu hút sinh viên Gen Z — chiếu `Đấu Trùm RPG` hay `Match Rush 60s` lên máy chiếu CLB cả hội trường vỗ tay ầm ầm; (2) Kho 44 bộ từ biên tập sẵn cực bài bản theo đúng bậc TOEIC `450 → 600 → 750 → 900` và chủ đề công sở, giúp BCN CLB không phải ngồi soạn giáo án từ vựng từ đầu; (3) Giá gói `CLB 39k/HV/tháng` và `Tự Học 149k/năm` rất dễ thuyết phục sinh viên PTIT tham gia.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Cả 6 game chiếu lên máy chiếu cho CLB chơi warm-up đầu buổi là bao cháy luôn, mấy em năm nhất khoái tít mắt! Chỉ tiếc là chưa có chế độ 'Trình chiếu Toàn màn hình' gọn đẹp cho game, với chưa có bảng thi đua tuần riêng của CLB để tụi mình phát thưởng cuối tháng!"*
   - **Điểm hài lòng:** `8.3/10` | **Xác suất quay lại:** `88%` | **Xác suất trả tiền:** `45%` *(cá nhân dễ mua Tự Học 149k/năm, còn để chốt hợp đồng gói CLB cho 30–60 bạn thì cần có chia sẻ bộ từ CLB + đồng bộ điểm/bảng xếp hạng tuần).*
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Chế độ `Toàn màn hình (Fullscreen / Projector Mode)` thống nhất cho cả 6 mini-game trong `VocabArcadeView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện chỉ duy nhất `AirCombatView` có nút `Mở rộng toàn đấu trường` (`Maximize2`), còn 5 game còn lại (`Match Rush`, `Đấu Trùm RPG`, `Wordle`, `Xếp Chữ`, `Gỡ Bom`) bị đóng khung trong `max-w-4xl mx-auto` (dòng 327 `VocabArcadeView.tsx`) kèm sidebar điều hướng xung quanh. Khi chiếu lên máy chiếu lớp học/CLB, phần sân chơi game bị nhỏ đi 30% diện tích màn hình.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút `Toàn màn hình (F)` dùng chung ở thanh header của cả 6 mini-game (ẩn sidebar + mở rộng `max-w-6xl` / Fullscreen API) để dùng cực mượt khi học tập trung hoặc chiếu lớp/CLB. Đo hiệu quả: tăng 35% diện tích hiển thị sân chơi trên Desktop/Projector, biến 6 game thành công cụ demo thu hút thành viên CLB.
   2. **Vị trí/Tính năng cụ thể:** Liên kết trực tiếp (Deep link) vào 1 bộ từ hoặc 1 mini-game cụ thể từ `VocabHubView.tsx` và `VocabArcadeView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện `spa-url-state` mới hỗ trợ `vocabSection=decks`, chưa hỗ trợ URL kiểu `?tab=game&gameId=match_rush&deck=toeic-02-level-600`. Khi BCN CLB muốn gửi thông báo trên group Facebook/Zalo *"Tuần này cả CLB cày bộ TOEIC 600+ và thi Match Rush nhé!"*, phải viết hướng dẫn dài 5 bước bấm tay thay vì gửi 1 đường link mở thẳng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hỗ trợ query params `deck=<id>` và `gameId=<id>` trong URL SPA kèm nút `"Sao chép link bài luyện này"` trên từng bộ từ ở `VocabDeckLibrary` và từng game ở `VocabArcadeView`. Đo hiệu quả: giảm từ 5 bước điều hướng xuống 1 chạm, tăng tỷ lệ thành viên CLB tham gia thử thách tuần lên ≥ 70%.
   3. **Vị trí/Tính năng cụ thể:** Đồng nhất tên gọi của 6 mini-game giữa `VocabArcadeView.tsx` (`ARCADE_GAMES_META`) và màn hình bên trong từng game.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Tên game ở ngoài thẻ sảnh và tiêu đề bên trong đang bị lệch nhau khá nhiều: ngoài sảnh là `Wordle Học Thuật`, `Match Rush 60s`, `Xếp Chữ Phá Đảo`, `Đấu Trùm RPG`, `Gỡ Bom Từ Vựng`, `Không Chiến 2.0`; nhưng bấm vào trong thì `MatchRushGame` lại đề `Bong Bóng Nối Cặp 60s`, `VocabBossBattleGame` đề `Hiệp Sĩ Từ Vựng · 5 Tầng Boss`, `WordBombGame` lúc tổng kết đề `Gỡ Bom Hoạt Hình`. Khi hướng dẫn tân sinh viên trên lớp dễ gây rối tên gọi.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chuẩn hóa duy nhất 1 bộ tên thương hiệu chính thức cho cả 6 game từ một nguồn hằng số duy nhất (`ARCADE_GAMES_META`) dùng chung ở sảnh, header trong game, màn tổng kết và tài liệu hướng dẫn. Đo hiệu quả: 100% nhất quán tên tính năng trên toàn app.
   4. **Vị trí/Tính năng cụ thể:** Chế độ `Đấu đôi / Thi đua lớp học` (Seed cố định cho 1 ván) trong `MatchRushGame.tsx` và `WordleVocabGame.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi 20 bạn trong CLB cùng mở `Match Rush 60s` hoặc `Wordle` trên cùng 1 bộ từ để thi đua, mỗi máy lại random thứ tự từ hoàn toàn khác nhau (bạn gặp toàn từ ngắn dễ ăn điểm, bạn gặp toàn từ dài), thiếu công bằng khi tổ chức thi mini-game cuối buổi.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm chế độ `"Thử thách Hôm nay (Daily Seed)"` trong `Wordle` và `Match Rush 60s` (dùng seed theo ngày `YYYY-MM-DD` để mọi người dùng trong ngày gặp cùng bộ câu hỏi theo đúng thứ tự công bằng). Đo hiệu quả: tạo thói quen mở app chơi `"Thử thách Hôm nay"` mỗi ngày (giống NYT Daily Wordle), nâng D7 retention thêm ≥ 15%.
   5. **Vị trí/Tính năng cụ thể:** Bộ đếm tổng hợp tiến độ từ vựng theo tuần dành cho người dùng & thành viên CLB trong `VocabHubView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dòng mô tả dưới `Trung tâm Từ vựng` mới chỉ ghi tĩnh `X từ trong sổ · Y thẻ đến hạn ôn hôm nay`, chưa ghi nhận thành quả tích lũy tuần này (VD `Tuần này đã ôn 145 lượt · thuộc thêm 22 từ mới · 3/3 nhiệm vụ Game`), nên sinh viên khó tự chụp ảnh báo cáo check-in tuần cho CLB.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung thẻ tổng kết nhỏ `Thành tích Từ vựng tuần này` (gồm số thẻ FSRS đã ôn, số từ mới lên `Đã thuộc`, chuỗi ngày & tổng Sao Arcade) kèm nút chụp thẻ check-in 1 chạm. Đo hiệu quả: đáp ứng 100% nhu cầu check-in báo cáo hàng tuần của các CLB tiếng Anh sinh viên, thúc đẩy tỷ lệ chuyển đổi gói CLB (`39k/HV/tháng`).
