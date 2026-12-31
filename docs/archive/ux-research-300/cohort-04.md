# Báo Cáo Thực Nghiệm Người Dùng — Cohort 4 (`U091–U120`)
## Nhóm đối tượng: 30 Sinh viên luyện Nghe chép chính tả (`DictationView`) & Nói nhại (`ShadowingPanel`) trên WordNest v3.1.0

> **Phạm vi kiểm thử thực địa:** Tab `Nghe video` (`DictationView.tsx`, 18 video biên tập sẵn + dán link YouTube + nạp MP3/SRT cục bộ), Phòng luyện nghe (`DictationPlayerStudio.tsx`, 3 chế độ `Chạm từ` / `Điền khuyết` / `Gõ full`, Vietsub song ngữ `useVietsubPipeline`, bộ lọc Unikey Telex/VNI `vietnamese-ime-guard.ts`, che sub video, phím tắt, tra từ 1 chạm lưu FSRS), Nói nhại (`ShadowingPanel.tsx`, Web Speech API, ghi âm & so sánh, Cô My chấm phát âm) và đối chiếu với `Mini-Listening` (19 câu trong `custom-question-bank.ts`).

---

## Bảng Tổng Hợp Cohort 4 (`U091–U120` · n = 30)

| Chỉ số tổng hợp | Kết quả Cohort 4 | Ghi chú phân tích nhanh |
|---|---|---|
| **Điểm hài lòng trung bình** | **7,07 / 10** (Thấp nhất: 5,5 · Cao nhất: 8,5) | Rất khen nền tảng `Gõ full` theo ô từ + Vietsub ngữ cảnh + Cô My giải nối âm, nhưng bị trừ điểm nặng ở lỗi vận hành Mobile, thiếu video TOEIC công sở & Shadowing trên Electron/iOS. |
| **Xác suất quay lại trung bình** | **74,5%** (Thấp nhất: 52% · Cao nhất: 90%) | Nhóm học Laptop/MacBook để chép TED/YouTube có độ dính cao (80–90%); nhóm Mobile 4G & Electron Desktop tụt xuống 52–68%. |
| **Xác suất trả tiền trung bình** | **39,2%** (Thấp nhất: 15% · Cao nhất: 65%) | Sinh viên sẵn sàng trả gói **Tự Học 149k/năm** nếu gỡ giới hạn 5 bài custom + có kho luyện nghe TOEIC theo Part và AI bóc sub cho MP3; chưa đủ thuyết phục nâng lên Pro 59k/tháng vì Shadowing chưa có chấm âm vị/waveform như ELSA. |
| **Tổng số góp ý chi tiết** | **150 góp ý cụ thể** (30 người × 5 góp ý đủ 3 vế) | 100% gắn đích danh màn hình, nút bấm, luồng thao tác và chỉ số đo lường. |

### Top 3 Điểm Được Khen Nhiều Nhất (Cohort 4)
1. **Chống nhảy dấu Unikey Telex (`EN Auto · Bỏ qua Unikey ✓`) & ô gõ tách từng từ + gợi ý tiến trình 3 nấc (`getProgressiveWordHint`):** Được 24/30 bạn học Laptop chấm điểm cao nhất vì không phải bấm `Ctrl+Shift` đổi bộ gõ liên tục như trên DailyDictation hay TedICT, và sửa 1 từ sai không làm lệch cả câu phía sau.
2. **Tra từ 1 chạm ngay trong câu chép + đánh dấu từ đã lưu FSRS (`BookmarkCheck` tô vàng) + `InlineTeacherCoachButton` phân tích nối âm:** 21/30 sinh viên khen vòng lặp "nghe không ra → xem đáp án → chạm lưu từ vào FSRS → hỏi Cô My cách nuốt âm/nối âm" liền mạch hơn hẳn việc vừa xem YouTube vừa mở tab từ điển rời.
3. **Khả năng dán link YouTube bất kỳ (`Tạo bài nghe`) kèm `AI nghe lại` & Vietsub ngữ cảnh 4 tầng có cho sửa tay:** 19/30 bạn thích việc biến ngay clip chuyên ngành/Vlog yêu thích thành bài chép có chia `Phần 1..N` (25 câu/phần) và có thể tự biên tập lại câu dịch tiếng Việt chưa sát nghĩa.

### Top 3 Điểm Gây Nản / Rời Bỏ Nhiều Nhất (Cohort 4)
1. **Kho 18 video biên tập sẵn lệch pha định vị TOEIC-First & Mobile quá dài (`8.482px`) + vỡ ảnh thumbnail `i.ytimg.com`:** 23/30 bạn phàn nàn 11/18 bài là TED Talk dài 10–20 phút, 3 bài hát, 1 bài MrBeast tới 658 câu, **0 bài hội thoại TOEIC công sở**, lại còn sót nhãn `IELTS` (Steve Jobs, `Audio IELTS / MP3`, `Bài tự tạo & IELTS Audio`); trên Mobile cuộn gần 10 màn hình mới hết danh sách, mạng KTX yếu là vỡ trắng cả 18 khung ảnh.
2. **Trải nghiệm `ShadowingPanel` gãy khúc theo từng thiết bị:** 22/30 bạn gặp cản trở nghiêm trọng — bản **Electron Desktop** tắt hoàn toàn Web Speech API chấm điểm tức thì mà không có giải thích; **iOS Safari** hay xung đột `MediaRecorder` + `SpeechRecognition`; nút `Đọc chậm 0.8x` lại dùng giọng robot trình duyệt (`speakEnglish`) thay vì giảm tốc audio gốc; nút `So sánh (Mẫu → Bạn)` hay bị phát chồng tiếng khi YouTube buffer trên 4G.
3. **Lỗi ma sát khi gõ & điều khiển trong `DictationPlayerStudio`:** 20/30 bạn ức chế vì chế độ `Gõ full` tự nhảy ô ngay khi khớp tiền tố (`the` trong `these` bị khóa xanh làm rơi `se` sang ô sau), VNI bị mặc định ép sang Telex (`imeMode: 'telex'`), tốc độ & chế độ chép bị reset mỗi khi đổi bài, nút đổi tốc độ phải bấm xoay vòng 5 lần, phím tắt `Alt + ←/→` đá văng trang trình duyệt, và Mobile Floating Pill che mất khung gõ khi bàn phím ảo bật lên.

---

### U091 — Nguyễn Minh Thư (Sinh viên Ngôn ngữ Anh luyện nghe chép chuyên sâu)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U091` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 3 Kinh tế Đối ngoại, ĐH Ngoại Thương Hà Nội · TOEIC hiện tại 680 (mục tiêu 850+)
   - **Thiết bị & Bối cảnh thật:** Laptop Dell XPS Windows 11, trình duyệt Chrome, bật sẵn **Unikey Telex** thường xuyên để vừa chép bài vừa chat nhóm lớp trên Messenger/Zalo; WiFi phòng trọ Cầu Giấy ổn định. Từng cày 200+ bài trên **DailyDictation** và **TedICT**.
   - **Mục tiêu & Nỗi đau chính:** Luyện nghe bắt âm nối (linking sounds) để bứt Listening từ 350 lên 450+; cực kỳ khó chịu mỗi khi đang gõ tiếng Anh mà quên tắt Unikey thành `thís`, `wỏd`, nhưng cũng quen nhịp gõ nhanh không bị gián đoạn như DailyDictation.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào Tab `Nghe video` (`DictationView`) → bấm lọc `B1–B2 Trung cấp` → mở bài `Inside the Mind of a Master Procrastinator` (Tim Urban · 176 câu) và `How to Speak So That People Want to Listen` (Julian Treasure · 142 câu) → mặc định vào chế độ `Gõ full` (`DictationTypingArea`) với nút `EN Auto · Bỏ qua Unikey ✓` đang bật → dùng phím `Tab` nghe lại, `Gợi ý` 3 nấc, chạm từ xanh tra `WordLookupPopover` lưu FSRS → bật `Dịch` xem Vietsub ngữ cảnh → bấm `Shadowing` thử thu âm 5 câu.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Bật sẵn Unikey Telex mà gõ `"this"`, `"word"`, `"free"` trong `Gõ full` vẫn ra tiếng Anh chuẩn không cần bấm `Ctrl+Shift` — tính năng cứu rỗi nhất so với DailyDictation.
     2. Cơ chế tách ô từng từ (`evaluatePerWordDictation`) cho phép bấm thẳng vào 1 từ đỏ ở giữa câu để sửa mà không phải xóa ngược cả nửa câu sau.
     3. Bấm 1 chạm vào từ tô xanh hoặc các thẻ `+ word` ở dòng `Từ vừa cần gợi ý` là mở ngay `WordLookupPopover` lưu vào FSRS v5 kèm câu ngữ cảnh.
   - **Câu nói cửa miệng:** *"Chống Unikey ngon thật sự luôn, nhưng đang gõ nhanh chữ 'these' mà mới tới chữ 'the' nó đã tự nhảy sang ô sau, gõ dính 'se' vào từ kế tiếp bực kinh khủng!"*
   - **Điểm hài lòng:** `7.5/10` · **Xác suất quay lại:** `82%` (sẽ dùng thay DailyDictation cho bài dài nếu sửa lỗi nhảy ô) · **Xác suất trả tiền:** `45%` (cân nhắc gói Tự Học 149k/năm vì có sẵn 5 bộ đề TOEIC + không giới hạn video custom, nhưng muốn kho bài nghe có thêm hội thoại TOEIC).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** `DictationPlayerStudio.tsx` (`handleFullWordChange`, auto-focus nhảy ô khi `slot.status === 'correct'`) trong chế độ `Gõ full`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đáp án ô hiện tại là từ ngắn trùng tiền tố với từ người học định gõ (VD đáp án là `"the"` nhưng học sinh nghe nhầm thành `"these"` hoặc `"there"`), vừa gõ xong chữ `e` thứ nhất là ô tự khóa xanh và bắn con trỏ sang ô tiếp theo; kết quả là `"se"` rơi sang ô bên cạnh thành lỗi đỏ dây chuyền. Tương tự, theo thói quen gõ nhanh ta bấm `Space` sau khi gõ xong từ, vì app đã tự nhảy rồi nên cú `Space` thừa lại gây gián đoạn nhịp tay.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung tùy chọn bật/tắt `Tự nhảy ô khi đúng` (mặc định chỉ nhảy khi người dùng bấm `Space` hoặc `Tab`/khớp hoàn toàn sau 180ms không gõ thêm phím nào) và nuốt 1 phím `Space` thừa trong vòng 250ms sau khi auto-jump. Đo bằng giảm ≥ 70% tỷ lệ ký tự đầu bị xóa ngay (backspace rate) ở ô kế tiếp trong `Gõ full`.
   2. **Vị trí/Tính năng cụ thể:** Dòng `Từ vừa cần gợi ý` (`struggledWords`) trong `DictationTypingArea.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi 1 câu dài có 3–4 từ phải bấm `Gợi ý` (VD `procrastinator`, `gratification`, `rational`), hiện tại phải bấm từng chip `+ word` → mở popup → bấm Lưu → đóng popup lặp lại 4 lần, rất tốn thao tác và làm đứt mạch nghe chép.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm 1 nút `Lưu tất cả (N từ) vào FSRS` ngay cuối dòng `struggledWords` để đẩy hàng loạt kèm câu ngữ cảnh hiện tại và hiển thị toast hoàn tác (`Undo`). Đo bằng tăng ≥ 2,5x số từ mới từ `DictationView` được lưu vào Sổ từ FSRS mỗi phiên học.
   3. **Vị trí/Tính năng cụ thể:** Thanh chế độ chép (`Chạm từ` / `Điền khuyết` / `Gõ full`) và tốc độ phát (`playbackRate`) trong `DictationPlayerStudio.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mỗi lần chuyển sang bài nghe khác hoặc F5, tốc độ phát lại bị reset về `1x` (trong khi mình quen nghe `0.85x` ở lượt 1 hoặc `1.15x` ở lượt 2), và nút tốc độ chỉ cho bấm xoay vòng 1 chiều (`0.65 → 0.75 → 0.85 → 1 → 1.15 → 1.25`), muốn lùi từ `1x` về `0.85x` phải click tận 5 lần.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lưu `preferredDictationMode` và `preferredPlaybackRate` vào `useWordNestStore` (localStorage) và đổi nút `{playbackRate}x` thành popover chọn nhanh 1 click 6 mức tốc độ kèm phím tắt `[` / `]`. Đo bằng giảm số click đổi tốc độ từ 5 xuống 1 và tăng tỷ lệ dùng tốc độ tùy chỉnh lên > 40%.
   4. **Vị trí/Tính năng cụ thể:** Bảng danh sách 18 bài biên tập sẵn trong `DictationView.tsx` (`CURATED_LESSONS_META`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mình học mục tiêu TOEIC 850+ nhưng mở kho `Nghe video` thấy toàn TED Talks 10–20 phút và nhạc Pop, hoàn toàn không có bài chép ngắn 1–3 phút mô phỏng hội thoại văn phòng, sân bay, họp dự án chuẩn giọng thi TOEIC.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung tối thiểu 12 bài nghe chép ngắn (1,5–3 phút, 15–30 câu) chủ đề `TOEIC Công sở & Giao tiếp` (Họp lịch, Báo giá, Đặt phòng, Sự cố kỹ thuật) có đủ 4 giọng US/UK/AU/CA ngay trong `CURATED_LESSONS_META`. Đo bằng ≥ 50% sinh viên lộ trình TOEIC hoàn thành trọn 100% ít nhất 1 bài trong tuần đầu (so với bài TED 176 câu rất ít người chép hết).
   5. **Vị trí/Tính năng cụ thể:** Khung kết quả `Gõ full` khi hoàn thành 1 phần (`Phần 1: 1–25`) trong `DictationPlayerStudio.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Chép xong câu 25/176 app chỉ ting một cái rồi chuyển câu 26, không có màn tổng kết ngắn sau mỗi Phần (độ chính xác trung bình, danh sách từ hay sai nhất trong 25 câu vừa rồi, tổng thời gian chép), làm mất cảm giác "qua ải" như DailyDictation.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị thẻ `Tổng kết Phần X (25 câu)` gọn nhẹ với % chính xác, top 5 từ phải dùng gợi ý (kèm nút lưu FSRS 1 chạm) và nút `Nghe liền mạch lại cả Phần X (25 câu không ngắt)` để thấm ngữ điệu. Đo bằng tỷ lệ người dùng tiếp tục sang Phần kế tiếp tăng ≥ 25%.

---

### U092 — Trần Hoàng Nam (Sinh viên CNTT quen gõ Unikey VNI & gõ phím nhanh)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U092` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 4 Khoa học Máy tính, ĐH Bách Khoa TP.HCM · TOEIC 580 (cần 650 tốt nghiệp)
   - **Thiết bị & Bối cảnh thật:** PC Windows 11, bàn phím cơ, trình duyệt Chrome, dùng **Unikey kiểu gõ VNI** suốt 10 năm (không dùng Telex). Học buổi tối tại phòng trọ Thủ Đức, mạng cáp quang FPT.
   - **Mục tiêu & Nỗi đau chính:** Rèn kỹ năng nghe số liệu, ngày tháng, giá tiền (TOEIC Part 2–4 hay bẫy số `15/50`, `30/13`, `$456,000`) qua chép chính tả. Nỗi đau kinh niên là Unikey VNI biến chữ + số thành dấu tiếng Việt (`top1` → `tóp`, `part2` → `pàrt`).
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở Tab `Nghe video` → mở bài `$456,000 Squid Game In Real Life!` (MrBeast · 658 câu) và `The First 20 Hours` (Josh Kaufman · 213 câu) → chọn `Gõ full` → để nguyên Unikey VNI gõ câu có số (`456000`, `20`, `top 1`) và chữ thường → bấm thử nút `EN Auto · Bỏ qua Unikey ✓` để kiểm tra hành vi → thử tải bài MP3 riêng bằng `Nạp Audio MP3 + SRT`.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. App có hẳn nút `EN Auto · Bỏ qua Unikey ✓` cho thấy đội ngũ làm sản phẩm hiểu rất rõ dân Việt Nam hay quên chuyển E/V.
     2. Chức năng `Nạp Audio MP3 + SRT` cho phép lấy thẳng audio bài nghe của trung tâm hoặc file cắt từ sách TOEIC lên chép offline trong IndexedDB.
     3. Phần `dictation-engine` chấp nhận cả gõ số `20` lẫn chữ `twenty` (`SPELLING_EQUIVALENTS`), không bắt bẻ máy móc như vài web luyện nghe cũ.
   - **Câu nói cửa miệng:** *"Ủa app ghi Bỏ qua Unikey mà không có chỗ chọn Telex hay VNI hả ta? Dân miền Nam tụi tui gõ VNI, bấm mấy từ dính số hay gõ nhanh nó nhảy ngược dấu tùm lum luôn!"*
   - **Điểm hài lòng:** `6.5/10` · **Xác suất quay lại:** `68%` (thích ý tưởng nhưng phải tắt Unikey tay mới yên tâm) · **Xác suất trả tiền:** `25%` (chỉ mua Tự Học 149k nếu xử lý triệt để VNI và cho AI tự cắt phụ đề cho file MP3).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Bộ lọc `vietnamese-ime-guard.ts` và nút `EN Auto · Bỏ qua Unikey ✓` trong `DictationTypingArea.tsx` & `DictationPlayerStudio.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong mã nguồn, `DictationPlayerStudio.tsx` gọi `recoverEnglishFromVietnameseIme(prevVal, rawVal, selectionStart, { lastKey })` mà **không hề truyền `imeMode`**, nên luôn mặc định là `'telex'`. Khi người dùng VNI gõ nhanh hoặc dán/sửa từ có dấu do VNI tạo ra (lúc OS gửi `key: 'Process'` nên `lastKey` không bắt được phím số), fallback chạy `fallbackReverseTelexWord` biến dấu sắc thành chữ `s`, dấu huyền thành `f` (`pàrt` → `paftr` thay vì `part2`)!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tùy chọn chuyển nhanh `Telex | VNI | Tắt` ngay trên pill `EN Auto` (lưu bền vững vào localStorage/store) và truyền `imeMode` thật vào `recoverEnglishFromVietnameseIme`. Đo bằng 100% pass unit test VNI cho các trường hợp `Process` key và giảm lỗi gõ sai ký tự số/dấu trên máy bật VNI xuống < 1%.
   2. **Vị trí/Tính năng cụ thể:** `AudioUploadModal.tsx` (luồng `Nạp Audio MP3 + SRT`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên có hàng đống file MP3 luyện nghe nhưng cực hiếm khi có sẵn file `.srt` hay `.lrc` đúng chuẩn từng giây; `AudioUploadModal` bắt buộc phải nạp phụ đề thủ công (nếu dán văn bản thuần không có mốc giờ thì app chia đều thời lượng, dẫn đến lệch mốc giây khủng khiếp khi bài nghe có nhạc dạo hoặc khoảng lặng).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung nút `AI tự nghe MP3 & tách câu mốc giây` ngay trong `AudioUploadModal` (dùng khóa Gemini cá nhân hoặc quota Pro, giới hạn file ≤ 15MB/10 phút), kèm thanh chỉnh trượt ±0,5s cho từng câu. Đo bằng tỷ lệ tạo bài MP3 thành công tăng ≥ 3x.
   3. **Vị trí/Tính năng cụ thể:** Cơ chế đồng bộ file Audio MP3 cá nhân (`DictationHeaderBar.tsx` dòng 465).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mình nạp file MP3 trên PC phòng trọ, hôm sau mở laptop trên thư viện trường đăng nhập cùng tài khoản thì bài vẫn hiện nhưng báo *"File âm thanh gốc không có trên thiết bị này"*, lại không có nút nào để chọn lại đúng file MP3 đó mà phải xóa tạo bài mới từ đầu (mất hết tiến độ đã chép).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị ngay nút `Gắn lại file MP3 trên máy này` tại khung cảnh báo thiếu audio để nạp lại blob vào IndexedDB mà giữ nguyên 100% `segments` và `dictationProgress`. Đo bằng 0 ca mất tiến độ khi đổi thiết bị học MP3.
   4. **Vị trí/Tính năng cụ thể:** `SPELLING_EQUIVALENTS` trong `src/lib/dictation-engine.ts` đối với số lớn & tiền tệ.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi chép bài MrBeast `$456,000` hay số năm `2005`, `1990s`, bảng `SPELLING_EQUIVALENTS` hiện chỉ ánh xạ `0..20`, `30..90`, `100`, `1000`, `1st..3rd`. Gõ `four hundred fifty six thousand` hoặc `456000` không khớp nếu transcript viết dạng khác (`$456,000` vs `456,000` hay `twenty-five` vs `25`).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung bộ chuẩn hóa số học hai chiều (number-to-words & words-to-number cho `0–999,999`, năm, thứ tự `1st–31st`, ký hiệu `$`/`%`) trong `isDictationWordMatch`. Đo bằng giảm 100% báo sai oan ở câu chứa số liệu trong bài TED & TOEIC.
   5. **Vị trí/Tính năng cụ thể:** Chế độ `Điền khuyết` (`selectBlankIndices`) cho người luyện bắt số & từ khóa kỹ thuật.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện tại `selectBlankIndices` che cứng ~35% từ bất kỳ ≥ 4 chữ cái (tối đa 4 ô/câu) và không cho người dùng chọn mức độ che (30% / 50% / 70% hoặc chỉ che Động từ / Số liệu / Giới từ).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm thanh chọn mật độ che `Nhẹ 30% · Vừa 50% · Khó 75%` ngay bên cạnh tab `Điền khuyết`. Đo bằng tỷ lệ người dùng ở lại chế độ `Điền khuyết` dài hơn ≥ 30% trước khi chuyển sang `Gõ full`.

---

### U093 — Lê Bảo Ngọc (Sinh viên Kinh tế luyện nghe trên iPhone khi đi xe buýt)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U093` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 2 Quản trị Kinh doanh, ĐH Kinh tế – ĐH Đà Nẵng · TOEIC ~480 (mục tiêu 600+)
   - **Thiết bị & Bối cảnh thật:** **iPhone 13 (màn hình 390×844)**, trình duyệt **Safari**, tai nghe AirPods; hay tranh thủ 25 phút ngồi xe buýt từ Hòa Khánh vào trung tâm hoặc giờ nghỉ trưa ở giảng đường bằng mạng 4G Vinaphone. Từng dùng **Cake** và **Duolingo**.
   - **Mục tiêu & Nỗi đau chính:** Cần luyện nghe nhanh bằng 1 tay trên điện thoại mà không bị mỏi mắt hay bấm nhầm; rất sợ các trang web dài lê thê và bàn phím điện thoại che hết nội dung câu đang làm.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào Tab `Nghe video` trên iPhone Safari → cuộn danh sách 18 video (`scrollH: 8.482px`) → bấm bộ lọc `A2 Dễ` và `≤ 5p` → mở bài `Healthy Lifestyle & Daily Routine` (38 câu) rồi thử `My Philosophy for a Happy Life` (118 câu) → mặc định vào chế độ `Chạm từ` (`tap`) → bấm chuyển sang `Điền khuyết` để thử gõ trên bàn phím iOS → bấm nút `Thu gọn` trên header → dùng thanh nổi `-2s / Nghe lại / Gợi ý` ở đáy màn hình.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Trên điện thoại app tự chọn sẵn chế độ `Chạm từ` rất thông minh, đi xe buýt rung lắc vẫn bấm ghép câu bằng 1 ngón cái được.
     2. Nút `Thu gọn` video thành thanh audio gọn gàng giúp tiết kiệm hẳn nửa màn hình điện thoại và đỡ tốn 4G hơn khi chỉ muốn nghe.
     3. Thanh nổi `-2s / Nghe lại / Gợi ý` luôn bám dưới ngón cái, không phải vuốt ngược lên tận đầu video để bấm phát lại.
   - **Câu nói cửa miệng:** *"Sao danh sách có 18 bài mà lướt muốn rụng ngón cái luôn á, với lại mấy câu dài 20 chữ ở chế độ Chạm từ nó rải chip kín màn hình, bấm tới cuối câu không thấy ô trên cùng đâu hết!"*
   - **Điểm hài lòng:** `7.0/10` · **Xác suất quay lại:** `75%` (tiện học lúc di chuyển) · **Xác suất trả tiền:** `35%` (thấy mức 149k/năm rẻ hơn Cake nhiều, nhưng giao diện Mobile cần gọn hơn mới yên tâm gắn bó cả năm).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Danh sách thẻ bài nghe trên Mobile (`DictationView.tsx`, chiều cao đo thực tế `8.482px` tại 390×844).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên Mobile, mỗi bài chiếm 1 thẻ ảnh 16:9 cực to kèm mô tả 2 dòng và thanh tiến độ, cộng thêm 3 thẻ gợi ý lộ trình phía trên và 3 hàng bộ lọc → người dùng phải cuộn gần 10 màn hình iPhone mới xem hết 18 bài, và rất khó tìm lại bài mình đang chép dở 40%.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trên Mobile (`<640px`), đặt 1 thẻ mỏng `Tiếp tục bài đang nghe` ngay đầu trang; chuyển danh sách 18 bài sang dạng **thẻ ngang gọn** (ảnh thumbnail trái `112×64px`, tiêu đề + badge + tiến độ bên phải) và gộp bộ lọc thành 1 nút `Bộ lọc (N)` mở bottom-sheet. Đo bằng giảm chiều cao trang Mobile từ `8.482px` xuống `≤ 2.800px` (giảm ~67%) và tăng tỷ lệ chọn bài trong 10 giây đầu lên ≥ 80%.
   2. **Vị trí/Tính năng cụ thể:** Chế độ `Chạm từ` (`mode === 'tap'`) trong `DictationTypingArea.tsx` đối với câu dài (> 12 từ).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Các bài TED (như Sam Berns, Tim Urban) có nhiều câu dài 16–25 từ; trên màn hình 390px, 25 chip từ trộn lộn xộn chiếm gần trọn màn hình, khi cuộn xuống chọn chip ở dưới thì không nhìn thấy câu mình đang ghép ở trên. Ngoài ra chip đã chạm mờ đi (`opacity-20`) vẫn chiếm diện tích làm màn hình càng rối.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Với câu > 12 từ ở chế độ `Chạm từ`, gom theo cụm 2 từ ngắn hoặc ghim sticky vùng đáp án đang ghép ở đầu khung, đồng thời thêm tùy chọn ẩn/thu gọn chip đã chọn đúng và cho chạm vào từ cuối vừa ghép để hoàn tác (Undo). Đo bằng giảm thời gian hoàn thành câu dài trên Mobile ≥ 30%.
   3. **Vị trí/Tính năng cụ thể:** Thanh nổi Mobile `Mobile Floating Quick-Replay Pill` (`fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))]`) khi mở bàn phím ảo iOS ở chế độ `Điền khuyết` / `Gõ full`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi bấm vào ô `<input>` trong `Điền khuyết` trên iPhone Safari, bàn phím iOS trượt lên đẩy viewport nhưng thanh nổi fixed vẫn lơ lửng chắn ngang dòng cuối của vùng gõ hoặc đè lên nút `Câu tiếp`, khiến mình rất hay bấm nhầm vào `Gợi ý` thay vì ô gõ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lắng nghe `window.visualViewport` (hoặc trạng thái `focusin`/`focusout` của `<input>` dictation) để tự động thu gọn hoặc neo thanh `-2s / Nghe lại / Gợi ý` thành thanh mỏng `36px` dính sát mép trên bàn phím ảo, không đè nội dung. Đo bằng 0 lượt chạm nhầm nút pill khi đang gõ trên iOS/Android trong bài test cảm ứng.
   4. **Vị trí/Tính năng cụ thể:** Các chip lọc trình độ (`A2 Dễ`, `B1–B2`, `C1 Khó`) và thời lượng (`≤ 5p`, `5–10p`, `> 10p`) trong `DictationView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Chiều cao các nút lọc hiện chỉ ~30px (`py-1.5 text-xs`), nằm sát 2 hàng trên nhau khiến ngón cái trên xe buýt rất dễ bấm nhầm từ `A2 Dễ` xuống `≤ 5p`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tăng vùng chạm tối thiểu `min-h-[40px]` và khoảng cách `gap-2` giữa các hàng chip đạt chuẩn cảm ứng Mobile Apple HIG. Đo bằng kiểm thử Playwright Mobile 390px xác nhận 100% nút lọc `height >= 40px`.
   5. **Vị trí/Tính năng cụ thể:** Trạng thái tự động thu gọn video khi xoay dọc / mở bàn phím trên Mobile.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mở video YouTube 16:9 lên trên iPhone chiếm mất 220px chiều cao, phải tự nhớ bấm biểu tượng `Minimize2` (vốn chỉ hiện icon nhỏ không có chữ trên màn `<640px`) mỗi lần vào bài mới.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ghi nhớ trạng thái `compactVideo` theo thiết bị và hiển thị rõ nhãn chữ ngắn `Chỉ nghe` / `Xem video` thay vì chỉ để icon. Đo bằng tăng tỷ lệ dùng chế độ Audio tiết kiệm màn hình trên Mobile lên ≥ 60%.

---

### U094 — Phạm Gia Huy (Sinh viên CNTT dùng bản Desktop Electron gặp lỗi Shadowing)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U094` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 3 Công nghệ Thông tin, ĐH Cần Thơ · TOEIC 520 (mục tiêu 700+ để thực tập công ty outsource)
   - **Thiết bị & Bối cảnh thật:** Laptop Asus VivoBook Windows 11, cài **WordNest Desktop (bản Electron)** vì muốn app chạy độc lập như phần mềm học tập, đỡ bị phân tâm bởi tab Facebook/YouTube trên trình duyệt; tai nghe chụp tai có mic rời.
   - **Mục tiêu & Nỗi đau chính:** Muốn mỗi tối luyện 20 phút vừa chép vừa Shadowing để nói mượt khi phỏng vấn tiếng Anh; từng thử phiên bản Web trên Chrome thấy có chấm % từng từ xanh/đỏ, nhưng tải bản Electron về lại mất tiêu tính năng này mà không hiểu tại sao.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở WordNest Desktop (Electron) → vào Tab `Nghe video` → mở bài `Grit: The Power of Passion and Perseverance` (Angela Duckworth · 64 câu) → chép xong 5 câu bằng `Gõ full` → bấm nút `Shadowing` (`ShadowingPanel`) → bấm `Ghi âm nói theo` → đọc xong bấm `Dừng ghi âm` → thấy hiện bản ghi âm `Nghe giọng mình`, `So sánh (Mẫu → Bạn)`, `Cô My chấm phát âm` nhưng **hoàn toàn không hiện bảng điểm % từng từ xanh/đỏ** như lúc thử trên Chrome Web.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Bản Electron Desktop chạy mượt, có chế độ `Tập trung` (`focusMode`) ẩn hết cột phụ nhìn cực kỳ gọn mắt, đúng chất ứng dụng học chuyên nghiệp.
     2. Thanh đo âm lượng trực tiếp (`Live Audio Level Equalizer` 12 cột đỏ) khi bấm ghi âm phản hồi mượt, biết chắc micro đang nhận tiếng chứ không bị câm.
     3. Phím tắt `Tab` để nghe lại câu đang chép hoạt động siêu nhạy trong chế độ `Gõ full`.
   - **Câu nói cửa miệng:** *"Ủa sao trên Chrome nó chấm xanh đỏ từng chữ ngay lập tức mà tải app Desktop về ghi âm xong nó im ru, cứ tưởng micro máy mình bị lỗi nhận diện không á!"*
   - **Điểm hài lòng:** `6.0/10` · **Xác suất quay lại:** `60%` (sẽ bỏ bản Electron quay lại dùng Chrome Web vì cần chấm điểm tức thì) · **Xác suất trả tiền:** `20%` (ngại trả tiền nếu app Desktop bị cắt tính năng mà không báo trước).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** `ShadowingPanel.tsx` dòng 18–24 (`getSpeechRecognitionCtor()` trả về `null` khi `window.wordnestDesktop?.isDesktop`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên Electron Desktop, Web Speech API bị vô hiệu hóa âm thầm để tránh lỗi `'network'`, nhưng giao diện không có bất kỳ dòng thông báo hay giải pháp thay thế nào. Người dùng thu âm xong không thấy điểm khớp từ, không biết là lỗi micro hay lỗi app, rồi bấm `Cô My chấm phát âm` thì tốn quota AI (gói Free chỉ có 3 lượt/ngày!).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị badge thông tin rõ ràng trên Electron (`Chế độ Desktop: Tự nghe so sánh & Cô My chấm phát âm — mở bản Web Chrome nếu muốn chấm tức thì không tốn lượt`), đồng thời tích hợp tùy chọn nhận diện giọng nói nhẹ cục bộ (Whisper WASM / WebGPU tiny.en tải 1 lần ~40MB) cho bản Desktop để chấm xanh/đỏ offline 0đ! Đo bằng giảm 100% báo lỗi nhầm "Shadowing hỏng trên Desktop" và giữ chân ≥ 80% người dùng Electron.
   2. **Vị trí/Tính năng cụ thể:** Nút `Cô My chấm phát âm` trong `ShadowingPanel.tsx` (dòng 729–739).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Không hề hiển thị trước lượt AI còn lại (VD `Còn 2/3 lượt hôm nay`) trước khi bấm. Mình đang ở gói Free, bấm thử chấm 3 câu ngắn là cạn sạch lượt hỏi Cô My cho cả phần Luyện đề TOEIC trong ngày luôn mà không được cảnh báo trước.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị nhãn nhỏ ngay cạnh nút (VD `Cô My chấm phát âm · Còn 3 lượt`) và tách riêng quota nhỏ cho chấm phát âm ngắn (hoặc tính 0,5 lượt/câu shadowing) kèm tooltip giải thích rõ. Đo bằng giảm ≥ 60% tình trạng người dùng Free bất ngờ hết quota trong ngày đầu.
   3. **Vị trí/Tính năng cụ thể:** Lựa chọn thiết bị Microphone đầu vào trong `ShadowingPanel.tsx` (`getUserMedia({ audio: true })`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dân dùng Laptop/PC hay cắm song song webcam, tai nghe Bluetooth và mic rời; `ShadowingPanel` chỉ gọi mặc định `audio: true` mà không có dropdown chọn đúng nguồn micro (`enumerateDevices`), khiến nhiều khi app thu nhầm mic laptop bị rè dù đang đeo tai nghe.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm icon chọn nhanh nguồn Microphone (`Mic mặc định / Tai nghe USB / ...`) ngay góc thanh Shadowing và lưu `deviceId` ưu tiên. Đo bằng giảm ≥ 50% bản thu bị rè/nhỏ tiếng trên Desktop.
   4. **Vị trí/Tính năng cụ thể:** Phản hồi lỗi quyền Micro (`setErrorMsg('Không thể mở Microphone...')` dòng 330 `ShadowingPanel.tsx`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Thông báo lỗi chỉ là 1 dòng chữ đỏ chung chung, không phân biệt `NotAllowedError` (chặn quyền), `NotFoundError` (chưa cắm mic) hay `NotReadableError` (app khác như Zoom/Discord đang chiếm mic), cũng không có hướng dẫn mở khóa quyền trên Windows/macOS.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bắt chi tiết `err.name` của `getUserMedia` và hiện hướng dẫn khắc phục 2 bước đúng theo hệ điều hành/trình duyệt + nút `Thử kiểm tra lại mic`. Đo bằng tăng tỷ lệ thu âm thành công sau lỗi quyền lần đầu lên ≥ 75%.
   5. **Vị trí/Tính năng cụ thể:** Thanh `DictationMediaPlayerCard` khi dùng trên Electron Desktop với mạng chặn YouTube / proxy trường học.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nếu mạng KTX hoặc firewall chặn nhúng YouTube iframe, trình phát hiện lỗi và chỉ cho 1 lựa chọn thay thế là `Nghe bằng giọng đọc TTS` — vốn đọc khá phẳng, không có chế độ cache trước audio cho 18 bài biên tập sẵn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Với tối thiểu 6 bài nhập môn ngắn trong kho WordNest, lưu kèm file audio MP3 tối ưu trên CDN riêng (như cách app đang làm với 5 bộ đề TOEIC) để bản Electron nghe mượt 100% không phụ thuộc YouTube IFrame API. Đo bằng tỷ lệ lỗi player = 0% ở nhóm bài nhập môn.

---

### U095 — Võ Thảo Vy (Sinh viên Sư phạm Tiếng Anh soi kỹ ngữ âm & giọng Anh-Anh)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U095` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 4 Sư phạm Tiếng Anh, ĐH Sư phạm TP.HCM · IELTS 7.0 (đang luyện giọng Anh-Anh chuẩn để đi dạy thực tập)
   - **Thiết bị & Bối cảnh thật:** **MacBook Air M2**, trình duyệt **Safari**, dùng bộ gõ **macOS Vietnamese Telex** mặc định; tai nghe có dây Apple EarPods; học tại thư viện trường & phòng trọ Quận 5. Đã dùng qua **ELSA Speak** và **YouGlish**.
   - **Mục tiêu & Nỗi đau chính:** Cần luyện Shadowing chuẩn ngữ điệu (intonation), trọng âm câu (sentence stress) và nối âm trên các diễn giả giọng Anh-Anh (Sir Ken Robinson, Julian Treasure); cực kỳ dị ứng với giọng máy đọc chậm thiếu tự nhiên vì nó phá hỏng nhịp điệu thật của người bản xứ.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở Tab `Nghe video` → lọc `TED Talks & Tư duy` → chọn `Do Schools Kill Creativity?` (Sir Ken Robinson · accent `UK` · 264 câu) và `How to Speak So That People Want to Listen` (Julian Treasure · accent `UK` · 142 câu) → bật `Gõ full` với macOS Telex → hoàn thành 6 câu → mở `ShadowingPanel` → bấm thử `Đọc chậm 0.8x` → bấm `Ghi âm nói theo` đọc theo giọng Anh-Anh → thử `Cô My chấm phát âm` → bấm mở `InlineTeacherCoachButton` xem phần giải thích nối âm.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Khung `InlineTeacherCoachButton` (phân tích nối âm/nuốt âm ngay sau khi chép xong câu) cực kỳ giá trị về mặt sư phạm — chỉ ra đúng chỗ bản xứ lướt âm chứ không chỉ dịch nghĩa.
     2. Phản hồi `Cô My chấm phát âm` bằng tiếng Việt dễ hiểu, chỉ rõ lỗi âm cuối (`fixPoints`) và có nút `Nghe nhận xét` không tự động nói làm ồn thư viện.
     3. Bộ lọc chính tả `SPELLING_EQUIVALENTS` thông minh, gõ `colour/organisation/programme` kiểu Anh-Anh trong bài giọng UK vẫn được tính đúng!
   - **Câu nói cửa miệng:** *"Ủa bấm nút 'Đọc chậm 0.8x' trong Shadowing tưởng nó làm chậm giọng chú Ken Robinson, ai dè nó đọc bằng giọng robot Siri Mỹ, mất sạch cái chất Anh-Anh luôn!"*
   - **Điểm hài lòng:** `8.0/10` · **Xác suất quay lại:** `85%` (rất mê phần giải nối âm và Cô My chấm phát âm) · **Xác suất trả tiền:** `55%` (sẵn sàng mua gói Pro 149k/3 tháng để dùng Cô My chấm phát âm thường xuyên nếu sửa lỗi giọng UK và nút đọc chậm).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Nút `Đọc chậm 0.8x` trong `ShadowingPanel.tsx` (dòng 621–636 gọi `speakEnglish(targetText, 0.78)`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên bài giọng UK của Sir Ken Robinson hay Julian Treasure, bấm `Đọc chậm 0.8x` lại phát giọng Web Speech TTS máy móc (thường là giọng Mỹ mặc định trên Safari/Chrome), làm sai lệch hoàn toàn nguyên âm, nhấn nhá và ngữ điệu của diễn giả thật — phản tác dụng với mục tiêu Shadowing.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho nút `Đọc chậm 0.75x` điều khiển trực tiếp trình phát YouTube/Audio gốc tạm hạ `playbackRate = 0.75` để phát chính câu mẫu đó bằng giọng người thật, rồi tự khôi phục tốc độ cũ (chỉ dùng TTS làm fallback khi YouTube lỗi). Đo bằng tăng ≥ 60% lượt dùng nút Đọc chậm trong phiên Shadowing.
   2. **Vị trí/Tính năng cụ thể:** Khởi tạo Web Speech API trong `ShadowingPanel.tsx` (dòng 347: `rec.lang = 'en-US'`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `rec.lang` bị khóa cứng `'en-US'`, trong khi kho có tới 6/18 bài giọng `UK`. Khi mình đọc theo giọng Anh-Anh chuẩn (không cuốn âm `/r/` cuối như `car`, `better`, `schedule`), bộ nhận diện `en-US` thường bắt sót hoặc nhận nhầm từ làm đỏ oan nhiều từ đúng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Truyền prop `accent={lesson.accent}` từ `DictationPlayerStudio` xuống `ShadowingPanel` và tự động map `rec.lang` theo bài (`'UK' → 'en-GB'`, `'AU' → 'en-AU'`, mặc định `'en-US'`), kèm nút chuyển nhanh `US / UK` ngay trên thanh Shadowing. Đo bằng cải thiện điểm khớp từ trung bình trên 6 bài UK từ ~68% lên ≥ 82%.
   3. **Vị trí/Tính năng cụ thể:** Tương thích bộ gõ **macOS Vietnamese Telex** (`compositionstart`/`compositionend`) trong `DictationTypingArea.tsx` & `vietnamese-ime-guard.ts`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khác với Unikey trên Windows gửi ký tự trực tiếp, bộ gõ tiếng Việt tích hợp trên macOS Safari dùng gạch chân tổ hợp (IME composition). Khi gõ nhanh từ `"world"` hoặc `"create"` bằng macOS Telex, `onChange` kích hoạt ngay lúc đang gạch chân composition làm đôi khi nhảy con trỏ hoặc sót ký tự cuối trên Safari.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Xử lý chuẩn `onCompositionStart` / `onCompositionEnd` kết hợp `recoverEnglishFromVietnameseIme` trên macOS Safari, chỉ chạy phục hồi hoàn tất khi commit hoặc đồng bộ lại selection sạch trên WebKit. Đo bằng 0 lỗi rớt ký tự khi gõ 50 từ liên tiếp bật macOS Telex trên Safari.
   4. **Vị trí/Tính năng cụ thể:** Định dạng phản hồi của `Cô My chấm phát âm` trong `ShadowingPanel.tsx` (dòng 744–794).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện tại Cô My chỉ trả về 1 điểm tổng (`score/100`), đoạn văn `mentorReplyVi` và danh sách gạch đầu dòng `fixPoints`, chưa gắn phiên âm IPA của từ bị sai hay đánh dấu trực tiếp lên từng từ trong câu mẫu (từ nào nhấn trọng âm, chỗ nào có nối âm `‿`).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung hiển thị phiên âm IPA cho các từ trong `fixPoints` + ký hiệu nối âm (`want‿to`, `check‿it‿out`) ngay trên câu mục tiêu ở `ShadowingPanel`, bấm vào từ có nút nghe mẫu riêng. Đo bằng cải thiện điểm chấm lại lần 2 của người học tăng trung bình ≥ +12 điểm.
   5. **Vị trí/Tính năng cụ thể:** Bộ lọc tìm kiếm bài nghe trong `DictationView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dù metadata mỗi bài đã có trường `accent: 'US' | 'UK'`, thanh bộ lọc chỉ có `Trình độ`, `Thời lượng`, `Chủ đề` — không hề có chip lọc theo **Giọng đọc (Accent)** để sinh viên luyện riêng giọng Anh-Anh hay Anh-Mỹ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm hàng chip lọc nhanh `Giọng: Tất cả · US · UK` (và mở rộng `AU · CA` khi thêm bài TOEIC) vào khối bộ lọc `DictationView`. Đo bằng ≥ 35% người dùng sử dụng bộ lọc Accent ngay trong tháng đầu.

---

### U096 — Đặng Quốc Khánh (Sinh viên Ngân hàng học bằng 4G yếu tại KTX)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U096` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 2 Tài chính – Ngân hàng, Học viện Ngân hàng Hà Nội · TOEIC 460 (mục tiêu 600)
   - **Thiết bị & Bối cảnh thật:** Điện thoại **Xiaomi Redmi Note 12 (Android)**, trình duyệt Chrome, dùng **WiFi KTX yếu** buổi tối (hay bóp băng thông quốc tế/chậm tải ảnh `i.ytimg.com`) xen kẽ 4G Viettel hết data tốc độ cao.
   - **Mục tiêu & Nỗi đau chính:** Muốn mỗi tối chép 15–20 câu tiếng Anh để quen tai, nhưng mạng yếu nên rất hay gặp trang load trắng bóc, ảnh vỡ, video quay tròn rồi đứt hứng bỏ học.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở Tab `Nghe video` lúc mạng KTX chập chờn → thấy toàn bộ 18 khung ảnh thumbnail YouTube (`https://i.ytimg.com/vi/.../hqdefault.jpg`) vỡ thành biểu tượng ảnh lỗi → bấm mở bài `Shia LaBeouf "Just Do It"` (7 câu) và `Healthy Lifestyle` (38 câu) → chờ trình phát YouTube tải hơn 15 giây thì văng lỗi `Không tải được trình phát YouTube` → thử bấm nút `Nghe bằng giọng đọc TTS` → thử dán 1 link YouTube ngắn vào ô `Tạo bài nghe` và chờ thanh tiến trình chạy tới 65s thì báo timeout.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Khi YouTube IFrame không load nổi, màn hình lỗi có ngay nút dự phòng `Nghe bằng giọng đọc TTS` và `Thử tải lại`, không bị kẹt màn hình đen chết đứng.
     2. Thanh tiến trình lấy phụ đề YouTube (`loadProgress% · loadElapsedSec`) có hiện rõ số giây đang đợi và có nút `Hủy` chủ động.
     3. Bài `Just Do It` chỉ 7 câu 1 phút là bài khởi động cực hợp tâm lý cho người mới lười học.
   - **Câu nói cửa miệng:** *"Vào kho video mà 18 cái ảnh vỡ trắng xóa nhìn cứ tưởng web đang sập server, còn dán link YouTube đợi hơn phút xong báo timeout mất công ghê!"*
   - **Điểm hài lòng:** `6.5/10` · **Xác suất quay lại:** `70%` (vẫn thích học vì nhẹ máy hơn app nặng, nhưng phụ thuộc mạng KTX quá) · **Xác suất trả tiền:** `30%` (chỉ mua nếu có chế độ tải trước bài nghe ngắn về máy học offline khi KTX mất mạng).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Thẻ ảnh thumbnail 18 bài biên tập sẵn trong `DictationView.tsx` (dòng 966–972 `<img src={lesson.thumbnail} />`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Thẻ `<img>` tải trực tiếp từ `i.ytimg.com` mà **không có `onError` fallback** cũng không có ảnh bìa nội bộ (`public/dictation-covers/`). Khi mạng KTX yếu hoặc DNS chặn `i.ytimg.com`, toàn bộ 18 thẻ hiện icon ảnh vỡ rất thiếu tin cậy và kém thẩm mỹ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự host 18 ảnh bìa nén WebP (`< 15KB/ảnh`, `360×202`) trong `public/lesson-covers/` cho kho bài biên tập sẵn, đồng thời gắn `onError` fallback sang nền gradient Warm Paper + icon chủ đề + tiêu đề gọn cho mọi video custom YouTube. Đo bằng `brokenImgs.length === 0` trong cả kịch bản Playwright chặn domain `i.ytimg.com`.
   2. **Vị trí/Tính năng cụ thể:** Khung thông báo lỗi YouTube (`playerError`) trong `DictationHeaderBar.tsx` (dòng 487–535).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi mạng yếu bị lỗi `api_load_failed` sau 15 giây chờ, người dùng phải tự bấm `Nghe bằng giọng đọc TTS` cho từng câu một — nút `Nghe câu này` chính ở thanh điều khiển bên dưới vẫn gọi YouTube bị lỗi chứ không tự chuyển sang phát TTS!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi `playerError` xảy ra và người dùng chọn `Học bằng giọng đọc TTS`, chuyển toàn bộ thanh điều khiển (`Nghe câu này`, `Lặp`, `Tốc độ`, `Tab`) sang điều khiển trực tiếp TTS (hoặc Edge TTS `/api/tts` giọng tự nhiên hơn) một cách liền mạch. Đo bằng tăng tỷ lệ hoàn thành bài khi mạng yếu từ < 15% lên ≥ 60%.
   3. **Vị trí/Tính năng cụ thể:** Luồng dán link YouTube (`handleLoadYoutubeUrl`, `DictationView.tsx` dòng 318 timeout 65s).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mạng KTX yếu nhưng người dùng không biết video mình vừa dán có sẵn phụ đề hay đang phải đợi AI bóc âm thanh mất 1 phút; tới giây 65 văng toast lỗi cụt rồi xóa trắng tiến trình, không biết có nên bấm lại không.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị ngay thẻ xem trước nhẹ (tên video, thời lượng, trạng thái `Có phụ đề gốc ~3s` hay `Cần AI nghe ~30s`) trước khi chạy, và giữ nguyên nút `Thử lại ngay` ngay tại thanh trạng thái khi timeout thay vì biến mất hoàn toàn. Đo bằng giảm tỷ lệ bỏ cuộc sau lỗi tải video xuống < 20%.
   4. **Vị trí/Tính năng cụ thể:** Mục `Khởi động nhanh` (`shorts`) trong `CURATED_LESSONS_META`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Cả chuyên mục `Khởi động nhanh` chỉ có **đúng 1 bài** (`Just Do It` · 7 câu · 1 phút), học xong 2 phút là hết sạch bài ngắn để cày hằng ngày trên 4G.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Mở rộng mục `Khởi động nhanh (≤ 2 phút)` lên ít nhất 10 clip ngắn (10–20 câu/bài) đa dạng chủ đề giao tiếp, mẹo học tập, thông báo TOEIC ngắn. Đo bằng tăng tỷ lệ người dùng hoàn thành nhiệm vụ nghe mỗi ngày trong `Daily Missions` lên ≥ 45%.
   5. **Vị trí/Tính năng cụ thể:** Quản lý dung lượng bộ nhớ & học offline cho bài nghe trong `DictationView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dù WordNest có `OfflineStatusBanner` và IndexedDB cho MP3 cá nhân, 18 bài biên tập sẵn vẫn phụ thuộc 100% online vào YouTube; khi mất mạng đột ngột ở KTX thì không tải được cả file JSON phụ đề (`/lessons/<id>.json`) nếu chưa từng mở trước đó.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút `Lưu offline (phụ đề + giọng đọc)` cho bài yêu thích (cache JSON transcript + Vietsub vào IndexedDB) và gắn icon trạng thái `Sẵn sàng offline` trên thẻ bài. Đo bằng tỷ lệ phiên học vẫn tiếp diễn khi mất kết nối tạm thời đạt ≥ 70%.

---

### U097 — Bùi Thanh Trúc (Sinh viên Du lịch so sánh Shadowing với Cake & ELSA Speak)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U097` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 3 Quản trị Dịch vụ Du lịch & Lữ hành, ĐH Huế · Giao tiếp B1, cần nâng phản xạ nghe nói để đi thực tập resort 5 sao Đà Nẵng
   - **Thiết bị & Bối cảnh thật:** **iPhone 14**, trình duyệt **Safari**, thỉnh thoảng dùng kèm tai nghe Bluetooth; học buổi chiều ở quán cà phê yên tĩnh tại Huế. Từng trả tiền dùng **Cake Plus** (6 tháng) và **ELSA Speak**.
   - **Mục tiêu & Nỗi đau chính:** Cần luyện nói nhại (Shadowing) cho tự nhiên, sửa lỗi nuốt âm cuối `/s/`, `/t/`, `/d/` và giọng đều đều kiểu Việt Nam; hay gặp trục trặc khi ghi âm trên iPhone Safari.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào Tab `Nghe video` trên iPhone Safari → mở `Healthy Lifestyle & Daily Routine` và `Dua Lipa - New Rules` → chép vài câu ở chế độ `Chạm từ` → bấm mở `Shadowing` → bấm `Nghe mẫu` → bấm `Ghi âm nói theo` → cấp quyền micro Safari → nói theo câu mẫu rồi bấm `Dừng ghi âm` → bấm `Nghe giọng mình` và `So sánh (Mẫu → Bạn)` → bấm `Cô My chấm phát âm`.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Thanh chỉ dẫn 3 bước `1. Nghe mẫu → 2. Nói theo → 3. So sánh` trong `ShadowingPanel` rất trực quan, người mới mở lên biết quy trình luyện nói ngay lập tức.
     2. Chức năng `So sánh (Mẫu → Bạn)` (phát giọng mẫu rồi tự nối sang giọng mình) đánh đúng tâm lý tự sửa ngữ điệu mà nhiều app khác không có.
     3. Điểm hay hơn Cake là vừa học xong câu nào bấm lưu từ vựng vào FSRS ôn dài hạn được ngay, không bị xem xong rồi quên sạch.
   - **Câu nói cửa miệng:** *"Trên iPhone Safari bấm ghi âm nó cứ bị giật khựng một nhịp đầu, nhiều lúc nói hết câu rồi mà bảng nhận diện chữ nó trắng trơn, có khi file ghi âm bị mất 1 giây đầu luôn á!"*
   - **Điểm hài lòng:** `7.5/10` · **Xác suất quay lại:** `78%` (thích vòng lặp Nghe + Nói + Lưu từ) · **Xác suất trả tiền:** `40%` (rất muốn mua nếu Shadowing trên iPhone ổn định và mượt bằng 80% Cake/ELSA).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Xung đột `MediaRecorder` + `webkitSpeechRecognition` đồng thời trên iOS Safari trong `ShadowingPanel.tsx` (dòng 258–385).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `toggleRecording` khởi chạy song song cả `navigator.mediaDevices.getUserMedia` (MediaRecorder) lẫn `new SpeechCtor()` (Web Speech API) cùng lúc. Trên iOS Safari, hệ điều hành chỉ cấp 1 audio input session ưu tiên nên hai API này tranh chấp nhau: kết quả là file ghi âm bị cụt 0,5–1 giây đầu hoặc Web Speech bị ngắt im lặng không ra chữ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Phát hiện nền tảng iOS WebKit (`/iPhone|iPad|iPod/i` + WebKit): trên iOS ưu tiên chạy sạch `MediaRecorder` (`audio/mp4` chuẩn Safari) làm lõi Record & Compare + chấm phát âm qua server/AI (tắt khởi chạy đồng thời `webkitSpeechRecognition` gây tranh chấp mic), đồng thời cho độ trễ đệm 250ms sau tiếng "tít" báo hiệu bắt đầu nói. Đo bằng tỷ lệ ghi âm không bị mất đầu câu trên iOS Safari đạt ≥ 98%.
   2. **Vị trí/Tính năng cụ thể:** Nhịp đếm bắt đầu thu âm trong `ShadowingPanel.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Bấm `Ghi âm nói theo` là thu ngay lập tức trong khi iOS vẫn mất ~300–500ms để khởi động mic và đóng âm lượng loa video, làm người dùng không biết giây nào nên mở miệng nói.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm hiệu ứng đếm nhịp nhanh `Sẵn sàng... Bắt đầu!` (hoặc 3 chấm nhịp 0,8s + âm báo nhỏ) chỉ kích hoạt sau khi `recorder.state === 'recording'` thực sự sẵn sàng. Đo bằng giảm ≥ 70% trường hợp phải ghi âm lại lần 2 do hụt chữ đầu câu.
   3. **Vị trí/Tính năng cụ thể:** Trực quan hóa âm thanh sau khi thu trong `ShadowingPanel.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Lúc đang ghi âm thì có thanh 12 cột đỏ nhảy múa, nhưng bấm `Dừng ghi âm` xong chỉ còn lại 1 dòng chữ khô khan *"Bản ghi âm của bạn (3.4s)"* — không thấy biểu đồ sóng âm (waveform), không biết chỗ nào mình nói quá nhỏ, ngập ngừng hay kéo dài quá so với câu mẫu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Vẽ thanh mini-waveform (Canvas 48 cột siêu nhẹ từ AudioBuffer sau khi dừng thu) hiển thị kèm tỷ lệ thời lượng (`Bạn: 3.4s · Mẫu: 2.9s — Hơi chậm 17%`) và thanh chạy tiến độ khi bấm `Nghe giọng mình`. Đo bằng tăng ≥ 40% số lượt người học chủ động ghi âm lại để bám sát tốc độ bản xứ.
   4. **Vị trí/Tính năng cụ thể:** Luồng mở `ShadowingPanel` trong `DictationTypingArea.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện tại muốn luyện Shadowing một bài, người dùng vẫn phải vào phòng Nghe chép, bấm nút `Đáp án` để lộ chữ, rồi bấm mở `Shadowing` cho từng câu; chưa có tab chế độ thứ 4 (`Chỉ Shadowing`) ngay cạnh `Chạm từ / Điền khuyết / Gõ full` để hiện luôn câu chữ + Vietsub + bộ thu âm cho người chỉ muốn luyện nói.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm chế độ `Shadowing` trực tiếp trên thanh chuyển chế độ (tự động hiện câu mẫu, nhấn trọng âm và mở sẵn bảng thu âm gọn gàng). Đo bằng tăng số câu Shadowing hoàn thành/tuần lên ≥ 2x.
   5. **Vị trí/Tính năng cụ thể:** Kho chủ đề giao tiếp dịch vụ/du lịch trong `DictationView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nhóm `Giao tiếp Đời thực` (`daily`) chỉ có vỏn vẹn 2 bài (`MrBeast Squid Game` và `NHS Healthy Lifestyle`), hoàn toàn không có tình huống check-in khách sạn, sân bay, nhà hàng, xử lý phàn nàn khách hàng — vừa trúng ngành Du lịch vừa trúng y chang TOEIC Part 3–4!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung tối thiểu 6 bài hội thoại thực tế (2–3 phút) về Khách sạn, Sân bay, Nhà hàng, Đặt tour vào nhóm `Giao tiếp Đời thực` & `TOEIC Công sở`. Đo bằng tỷ lệ người học thuộc nhóm Du lịch/TOEIC mở bài ở nhóm `daily` tăng ≥ 3x.

---

### U098 — Hoàng Đức Anh (Sinh viên Kinh tế đối chiếu `DictationView` với `Mini-Listening`)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U098` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 3 Kinh tế Quốc tế, ĐH Kinh tế Quốc dân (NEU) · TOEIC 620 (mục tiêu 800+ để ứng tuyển Big4)
   - **Thiết bị & Bối cảnh thật:** Laptop ThinkPad Windows 10, trình duyệt **Microsoft Edge**, bộ gõ **EVKey Telex**; mạng WiFi nhà riêng tại Hai Bà Trưng, Hà Nội.
   - **Mục tiêu & Nỗi đau chính:** Cần kết hợp luyện phản xạ nghe TOEIC (Part 2–3–4) với nghe chép chính tả sâu để chữa bệnh "nghe hiểu mang máng nhưng vào phòng thi hay dính bẫy phát âm gần giống".
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào Tab `Luyện đề` → `Đi chợ Tự lắp đề` → lọc `Mini-Listening · Phản xạ` → làm thử 1 đề 15 câu (giới hạn gói Free) trên ngân hàng 19 câu `Mini-Listening` → chuyển sang Tab `Nghe video` (`DictationView`) tìm bài luyện nghe TOEIC công sở → thấy phần `Gợi ý cho lộ trình · TOEIC 750+` lại đề xuất bài TED `What Makes a Good Life?` và `Steve Jobs' 2005 Stanford` (gắn nhãn `ielts`) → chép thử 15 câu bài `How to Stay Calm When You Know You'll Be Stressed`.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Ý tưởng tích hợp `Mini-Listening · Part 2` trong `Đi chợ Tự lắp đề` rất đúng gu luyện phản xạ nhanh 5 phút trước giờ ngủ.
     2. Chức năng `Gợi ý cho lộ trình` ngay đầu Tab `Nghe video` cho cảm giác app có lộ trình rõ ràng theo tuần chứ không vứt đống video lộn xộn.
     3. Chế độ `Gõ full` có đếm chính xác `correctCount/totalCount từ đúng` ngay từng giây giúp mình kiểm soát lỗi nghe sót âm đuôi `-s`/`-ed` cực rõ.
   - **Câu nói cửa miệng:** *"Đang chọn lộ trình TOEIC 750+ mà sang tab Nghe video toàn gợi ý TED Talks triết lý sống với diễn văn Steve Jobs, còn Mini-Listening bên Đi chợ có đúng 19 câu làm vèo 1 buổi là hết trơn!"*
   - **Điểm hài lòng:** `7.0/10` · **Xác suất quay lại:** `74%` · **Xác suất trả tiền:** `50%` (sẵn sàng mua gói Tự Học 149k/năm vì cần 5 bộ đề full TOEIC + không giới hạn Đi chợ, nhưng kỳ vọng phần nghe chép ăn khớp với mục tiêu TOEIC hơn).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Khối `Gợi ý cho lộ trình` (`getRecommendedDictationLessons` trong `src/lib/dictation-recommendations.ts`) & `CURATED_LESSONS_META`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên chọn lộ trình `TOEIC 550+ / 750+ / 900+` nhưng thuật toán gợi ý vẫn phải đẩy TED Talks học thuật và diễn văn `Steve Jobs` (`category: 'ielts'`) vì kho biên tập sẵn có **0 bài TOEIC công sở**. Sự đứt gãy giữa lời hứa "TOEIC-First" và nội dung tab `Nghe video` làm giảm niềm tin sư phạm.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung danh mục `TOEIC Công sở & Hội thoại` (`toeic_listening`) với tối thiểu 10–15 bài nghe chép 2–4 phút (bám sát từ vựng 6 chủ đề công sở của `custom-question-bank.ts`) và ưu tiên hiển thị đầu tiên trong `getRecommendedDictationLessons` cho 3 lộ trình TOEIC. Đo bằng tỷ lệ click thẻ gợi ý lộ trình tăng từ ~25% lên ≥ 55%.
   2. **Vị trí/Tính năng cụ thể:** Ngân hàng `Mini-Listening` trong `src/lib/custom-question-bank.ts` (hiện chỉ có 19/300 câu = 6,3%).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Gói Free lắp 15 câu/lần, gói trả phí lắp 30 câu/lần — riêng `Mini-Listening` chỉ có 19 câu nên ngay cả người dùng trả phí chọn chuyên `Mini-Listening` cũng không lắp đủ 1 đề 30 câu và lặp sạch sau 1–2 buổi! Toàn bộ 19 câu cũng chỉ là Part 2 Q&A phát bằng TTS, chưa có Mini-Part 3/4 ngắn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Mở rộng ngân hàng `Mini-Listening` lên tối thiểu 80–100 câu (gồm 50 câu Part 2 + 30 câu hội thoại/thông báo siêu ngắn Part 3–4) dùng audio đa giọng US/UK/AU/CA dựng sẵn qua `build-toeic-audio.mjs`. Đo bằng tăng tỷ lệ chọn `Mini-Listening` trong `CustomExamBuilderPanel` lên ≥ 30% tổng phiên lắp đề.
   3. **Vị trí/Tính năng cụ thể:** Cầu nối giữa `Mini-Listening` (trong `ExamStudio`) và `DictationPlayerStudio` / `ShadowingPanel`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi làm sai một câu `Mini-Listening` vì nghe nhầm bẫy đồng âm (`copy` vs `coffee`, `hire` vs `higher`), mình muốn chép lại đúng câu thoại đó hoặc nói nhại vài lần để nhớ hẳn âm, nhưng hai khu vực `Luyện đề` và `Nghe video` tách biệt 100%, không có nút chuyển qua lại.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút `Chép & Shadowing câu này` ngay trong `QuickExplanationCard` của mọi câu Listening/Mini-Listening, mở nhanh mini-modal chép 1 câu + thu âm Shadowing tại chỗ. Đo bằng ≥ 40% học viên làm sai Listening bấm dùng tính năng luyện sâu câu sai.
   4. **Vị trí/Tính năng cụ thể:** Bộ lọc `EN Auto` với **EVKey** trên Windows (`vietnamese-ime-guard.ts`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên Windows 10/11 dùng EVKey bật tính năng "Sửa lỗi gợi ý trên Chrome/Edge", EVKey gửi backspace cực nhanh để thay ký tự tiếng Việt; khi gõ các từ kết thúc bằng `s/f/r/x/j` (như `focus`, `brief`, `order`), thỉnh thoảng 1 ký tự nhảy chớp trước khi `recoverEnglishFromVietnameseIme` phục hồi, gây nháy nhẹ ở cuối ô input.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung test matrix cho EVKey (cả chế độ có và không có "Fix Chrome address bar") và chuẩn hóa cập nhật caret ngay trong microtask/layout effect để triệt tiêu nháy con trỏ. Đo bằng 0 lỗi mất/lặp chữ trong bộ test tự động 200 từ tiếng Anh có đuôi `s/f/r/x/j/w/d`.
   5. **Vị trí/Tính năng cụ thể:** Bảng phân tích lỗi nghe chép theo dạng lỗi âm (Phonetic Error Summary) trong `DictationPlayerStudio.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi chép xong 30 câu, app chỉ lưu % điểm tổng (`accuracy`) mà không thống kê mình hay nghe sót nhóm nào nhất (VD: thiếu `-s/-es/-ed`, nhầm giới từ `in/on/at`, hay nghe sót từ chức năng `a/the/to`).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Phân loại tự động các từ người dùng từng gõ sai/xin gợi ý thành 3 nhóm (`Âm cuối -s/-ed`, `Từ ngắn/nối âm`, `Từ vựng mới`) và hiển thị tóm tắt cuối buổi học. Đo bằng giúp học viên giảm ≥ 20% lỗi lặp lại cùng nhóm sau 2 tuần.

---

### U099 — Nguyễn Thị Lan Hương (Sinh viên Y Dược chạm trần 5 bài custom của gói Free)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U099` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 4 Y đa khoa, ĐH Y Dược Thái Nguyên · Tiếng Anh đọc hiểu tài liệu khá (B1) nhưng kỹ năng nghe nói yếu (~450 TOEIC)
   - **Thiết bị & Bối cảnh thật:** Điện thoại **Oppo Reno8 (Android)**, trình duyệt Chrome, mạng 4G Viettel; học tranh thủ 20 phút buổi tối sau ca trực bệnh viện thực tập.
   - **Mục tiêu & Nỗi đau chính:** Muốn dán các video tiếng Anh y khoa ngắn trên YouTube (Osmosis, TED-Ed Health) vào WordNest để vừa luyện nghe vừa tích lũy thuật ngữ; ngân sách sinh viên cực eo hẹp, chỉ muốn dùng thử kỹ trước khi quyết định móc ví.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào Tab `Nghe video` (tài khoản gói **Trải Nghiệm — Free**) → dán lần lượt 5 link YouTube bài giảng y khoa ngắn (trong đó có 2 video bị lỗi phụ đề tự động phải xóa bớt hoặc thử bài khác) → khi dán bài thứ 6 thì bấm `Tạo bài nghe` bị chặn bằng 1 dòng toast đỏ ở góc màn hình rồi tự biến mất sau vài giây → bấm tiếp nút `Nạp Audio MP3 + SRT` cũng bị chặn toast đỏ y hệt → không thấy nút mở bảng giá hay biết mình đang dùng bao nhiêu/5 bài.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Dán link video y khoa từ Osmosis lên app tự bóc phụ đề song ngữ rất nhanh, học tiếng Anh chuyên ngành Y đỡ chán hơn học sách giáo trình.
     2. Chạm trực tiếp vào từ khó trong câu đáp án để lưu vào FSRS có kèm cả câu ví dụ y khoa giúp nhớ nghĩa đúng ngữ cảnh.
     3. Mục `Bài tự tạo & IELTS Audio` có hiện số lượng `(5)` để dễ gom các bài mình tự thêm vào một chỗ.
   - **Câu nói cửa miệng:** *"Tự dưng dán link thứ 6 nó bắn cái thông báo đỏ lòm 'tối đa 5 bài' rồi vụt tắt, không báo trước là còn mấy slot, cũng chẳng có nút nào bấm nâng cấp hay chỉ mình xóa bài cũ để thay!"*
   - **Điểm hài lòng:** `6.0/10` · **Xác suất quay lại:** `58%` (sẽ xóa bớt bài cũ để lách giới hạn 5 bài) · **Xác suất trả tiền:** `15%` (vì là sinh viên Y lịch trực dày, chỉ cân nhắc mua 149k/năm nếu có ưu đãi sinh viên hoặc thấy rõ giá trị không giới hạn ngay lúc chạm trần).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Thông báo chặn giới hạn 5 bài custom (`canAddCustomLesson`) trong `DictationView.tsx` (dòng 283–291 & 508–516).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người dùng Free hoàn toàn **không thấy bộ đếm hạn mức** (`Đã dùng 4/5 bài cá nhân`) trước khi dán link; tới khi chạm trần 5/5 thì app chỉ hiện toast đỏ 3 giây rồi tắt — không mở popup `BillingCheckoutModal` để nâng cấp tại chỗ, cũng không gợi ý nút `Quản lý / xóa bớt bài cũ` để thay chỗ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị badge nhỏ `Bài cá nhân: X/5 (Miễn phí)` ngay trên thanh dán link YouTube; khi đạt 5/5 mở modal gọn gồm 2 lựa chọn rõ ràng: `Xóa 1 bài cũ để thêm mới` hoặc `Mở khóa không giới hạn — Tự Học 149k/năm` (mở thẳng `BillingCheckoutModal`). Đo bằng tăng tỷ lệ chuyển đổi từ điểm chạm giới hạn bài nghe lên ≥ 4%.
   2. **Vị trí/Tính năng cụ thể:** Trạng thái xóa bài custom (`Trash2` icon ở góc phải thẻ bài, `DictationView.tsx` dòng 919–940).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nút thùng rác `w-6 h-6` (24×24px) cực nhỏ trên Mobile và **xóa ngay lập tức không có hộp thoại xác nhận hay nút Hoàn tác (Undo)**! Mình chạm nhầm thùng rác lúc cuộn tay trên màn hình Oppo làm bay luôn bài đã chép được 60% tiến độ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tăng kích thước nút lên `36×36px` và thêm bước xác nhận nhẹ (hoặc toast `Đã xóa bài — Hoàn tác` trong 6 giây giữ nguyên tiến độ). Đo bằng giảm 100% ca xóa nhầm bài học cá nhân trên Mobile.
   3. **Vị trí/Tính năng cụ thể:** Lọc & kiểm tra chất lượng phụ đề trước khi tính vào hạn mức 5 bài (`handleLoadYoutubeUrl`, `DictationView.tsx`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Có 1 video mình dán vào bị phụ đề tự động vỡ nát (`segments.length === 0` hoặc `suspectBrokenTranscript`), nhưng app vẫn lưu vào danh sách làm tốn luôn 1/5 slot quý giá của gói Free.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nếu video trả về 0 câu phụ đề và người dùng hủy không dùng `AI nghe lại` / không dán tay, tự động không lưu rác vào `customLessons` (hoặc hiện cảnh báo trước khi lưu). Đo bằng giảm ≥ 80% số bài custom rỗng/hỏng trong kho người dùng.
   4. **Vị trí/Tính năng cụ thể:** Danh mục phân loại cho bài tự tạo (`newLesson.category: 'custom'`, `level: 'medium'`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mọi link YouTube tự dán đều bị gán cứng `level: 'medium'` và `category: 'custom'`, không cho người dùng đặt tag thư mục riêng (VD `Y khoa`, `TOEIC`, `Vlog`) hay chỉnh độ khó để lọc cùng kho sẵn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép gắn nhanh nhãn tùy chỉnh (hoặc chọn Level `Dễ/Vừa/Khó`) ngay lúc tạo hoặc sửa tên bài nghe cá nhân. Đo bằng ≥ 50% người dùng có > 3 bài custom sử dụng nhãn phân loại.
   5. **Vị trí/Tính năng cụ thể:** Mức cảnh báo giới hạn 100 từ FSRS khi bấm lưu từ từ `WordLookupPopover` trong `DictationPlayerStudio`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Học video chuyên ngành Y gặp rất nhiều từ mới, bấm lưu nhiệt tình tới từ thứ 101 mới ngỡ ngàng bị khóa gói Free mà trong lúc học ở `DictationPlayerStudio` không hề thấy mình đã lưu bao nhiêu/100 từ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị dòng nhỏ `Kho FSRS: 87/100 từ` ngay chân `WordLookupPopover` cho tài khoản Free khi vượt mốc 80% hạn mức. Đo bằng tăng nhận thức quyền lợi gói Tự Học và giảm số lượt bấm lỗi chạm trần bất ngờ ≥ 50%.

---

### U100 — Trương Minh Quân (Sinh viên FPT cày YouTube Tech & dùng `AI nghe lại`)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U100` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 3 Kỹ thuật Phần mềm, ĐH FPT Đà Nẵng · TOEIC 730 (mục tiêu 850+ & nghe mượt hội thảo tech/podcast)
   - **Thiết bị & Bối cảnh thật:** **MacBook Pro M1 14"**, trình duyệt Chrome, bộ gõ **OpenKey**; có sẵn khóa Gemini API cá nhân nên hiểu rất rõ cách gắn BYOK; học tối tại ký túc xá FPT City, WiFi mạnh.
   - **Mục tiêu & Nỗi đau chính:** Muốn dán các video công nghệ ngắn (Fireship, Marques Brownlee, phỏng vấn lập trình viên) để luyện nghe tốc độ cao `1.15x–1.25x`; rất ghét phụ đề tự động (ASR) của YouTube hay ngắt câu lửng lơ và sai thuật ngữ kỹ thuật.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Gắn khóa Gemini cá nhân qua `AccountProfileModal` → vào Tab `Nghe video` → dán 3 link YouTube tech (1 video không có phụ đề chuẩn) → trong `DictationPlayerStudio`, bấm nút `AI nghe lại` (`Wand2`) trên `DictationHeaderBar` → xem thanh tiến trình streaming bóc phụ đề Anh–Việt → bật `Tập trung` (`focusMode`) → chép ở tốc độ `1.15x` → bấm `Chia sẻ` gửi link `/?yt=...` cho bạn cùng phòng qua Zalo → mở `ManualTranscriptModal` chỉnh lại vài thuật ngữ chuyên ngành.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Tính năng `AI nghe lại` (bóc trực tiếp âm thanh video ra phụ đề Anh–Việt kèm mốc giây) kết hợp gắn khóa Gemini cá nhân là "vũ khí sát thủ" cho dân tự học qua YouTube không có sub chuẩn.
     2. Chế độ `Tập trung` (`focusMode`) + `Chia sẻ` link `/?yt=...` gửi Zalo cho bạn bấm vào mở đúng bài siêu tiện cho nhóm học cùng nhau.
     3. Cho phép mở `ManualTranscriptModal` sửa thẳng định dạng SRT và lưu đè bản dịch tiếng Việt từng câu rất linh hoạt cho người kỹ tính.
   - **Câu nói cửa miệng:** *"Quả 'AI nghe lại' bóc sub từ clip không phụ đề cháy thật, nhưng học xong cả bài muốn xuất toàn bộ transcript Anh-Việt kèm mấy từ mình vừa lưu ra PDF hay Markdown ôn lại thì không thấy nút nào!"*
   - **Điểm hài lòng:** `8.0/10` · **Xác suất quay lại:** `86%` (dùng hằng ngày để cày video tech + TOEIC) · **Xác suất trả tiền:** `60%` (rất sẵn sàng mua gói Tự Học 149k/năm để bỏ giới hạn 5 bài custom + mở khóa BYOK chính thức).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Xem lại & xuất ghi chú song ngữ cuối bài trong `DictationPlayerStudio.tsx` & `DictationHeaderBar.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi chép xong 1 bài 60–100 câu và bỏ công sửa tay nhiều bản dịch Vietsub hay, app chỉ cho xem lẻ từng câu một trong phòng chép — không có màn `Chế độ Đọc Song Ngữ Toàn Bài` (Full Bilingual Reader) hay nút `Xuất ghi chú (.md / .srt / PDF)` để ôn lại hoặc in ra học.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút `Xem song ngữ toàn bài` (hiện 2 cột Anh–Việt, tô vàng từ đã lưu FSRS, bấm câu nào nhảy audio tới đúng mốc giây đó) kèm nút `Sao chép / Tải .SRT & Ghi chú Markdown`. Đo bằng ≥ 35% người hoàn thành > 50% bài sử dụng chế độ đọc lại song ngữ.
   2. **Vị trí/Tính năng cụ thể:** Đường dẫn chia sẻ `/?yt=<id>` (`handleShareLesson`, `DictationPlayerStudio.tsx` dòng 742–763).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi mình bấm `Chia sẻ` gửi cho bạn chưa có tài khoản hoặc đang ở gói Free đủ 5 bài, link chỉ mang `youtubeId` mà không kèm thông báo xem trước, bạn mở lên bị chặn ở `LoginGate` xong quên luôn ngữ cảnh bài mình gửi.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Giữ tham số `?yt=<id>` qua bước đăng nhập/đăng ký (redirect đúng bài sau khi login thành công) và sinh thẻ OpenGraph đẹp khi dán vào Zalo/Messenger. Đo bằng tăng tỷ lệ bạn được mời mở đúng bài nghe thành công lên ≥ 85%.
   3. **Vị trí/Tính năng cụ thể:** Trải nghiệm chờ `AI nghe lại` (`handleAiTranscribeVideo`, timeout 70s) với video dài > 10 phút.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nếu lỡ bấm `AI nghe lại` trên video dài 15–20 phút, thanh tiến trình bò tới 93% rồi đứng im cho đến lúc timeout 70 giây, rất tốn thời gian và quota API key cá nhân mà không báo trước giới hạn độ dài tối ưu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cảnh báo rõ trước khi chạy nếu `lesson.durationSec > 600` (VD *"Video dài 15 phút: chọn bóc 5 phút đầu hoặc chọn khoảng phút `00:00–05:00` để AI xử lý nhanh trong 20 giây"*). Đo bằng tỷ lệ gọi `AI nghe lại` thành công tăng từ ~65% lên ≥ 92%.
   4. **Vị trí/Tính năng cụ thể:** Bộ lọc tốc độ phát (`SPEED_OPTIONS = [0.65, 0.75, 0.85, 1, 1.15, 1.25]`) cho dân nghe nhanh.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nhiều video TED hoặc bài giảng nói hơi chậm (`0.9x` thực tế), mình muốn luyện ép tai ở `1.5x` (như YouTube) để vào phòng thi nghe `1.0x` thấy nhàn tênh, nhưng app chặn tối đa ở `1.25x`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung mức `1.5x` (và `0.5x` cho người mới tinh) vào popover chọn tốc độ phát. Đo bằng tỷ lệ người dùng trình độ B2–C1 luyện ở tốc độ `≥ 1.25x` tăng ≥ 25%.
   5. **Vị trí/Tính năng cụ thể:** Khả năng đồng bộ bản dịch chỉnh tay (`manual` Vietsub) qua đám mây trong `useVietsubPipeline.ts`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện tại `saveLessonVietsubCache` chỉ lưu các câu dịch chỉnh tay vào IndexedDB cục bộ trên máy hiện tại; đổi sang laptop khác hoặc xóa cache trình duyệt là mất công ngồi sửa dịch lại từ đầu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đồng bộ các mục `source === 'manual'` (kích thước cực nhỏ, chỉ vài KB text) cùng `customLessons` lên cloud sync khi người dùng đăng nhập. Đo bằng 100% câu dịch chỉnh tay được giữ nguyên khi đăng nhập trên thiết bị thứ 2.

---

### U101 — Đỗ Hải Yến (Sinh viên Ngoại ngữ luyện nghe qua Âm nhạc & soi nút `Che sub video`)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U101` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 2 Ngôn ngữ Anh, ĐH Ngoại ngữ – ĐHQGHN (ULIS) · CEFR B2 (TOEIC 760)
   - **Thiết bị & Bối cảnh thật:** Laptop HP Envy Windows 11, Chrome, Unikey Telex; thường học buổi tối thư giãn bằng cách chép lời bài hát US-UK và nhạc kịch; mạng WiFi nhà trọ Xuân Thủy. Từng dùng **LyricsTraining** và **Voscreen**.
   - **Mục tiêu & Nỗi đau chính:** Muốn vừa thư giãn vừa luyện bắt vần, nuốt âm và tiếng lóng qua MV âm nhạc; cực kỳ ghét các MV có chữ lyrics chạy cứng (burned-in lyrics) làm lộ sạch đáp án khi đang chép.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào Tab `Nghe video` → lọc chip `Nghe qua Âm nhạc` (3 bài: `Queen – Bohemian Rhapsody`, `Dua Lipa - New Rules`, `Ed Sheeran - Thinking Out Loud`) → mở `Ed Sheeran - Thinking Out Loud (Official Lyrics)` (34 câu) và `Dua Lipa - New Rules` (25 câu) → bấm nút `Che sub video` (`maskVideoSubtitles`) trên `DictationHeaderBar` → phát câu 4–8 bằng `Gõ full` và `Điền khuyết` → bấm `Lặp` và `-2s` để nghe kỹ đoạn luyến giọng.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Có riêng chuyên mục `Nghe qua Âm nhạc` với 3 bài kinh điển (Queen, Dua Lipa, Ed Sheeran), đổi gió khỏi mấy bài TED học thuật rất đỡ ngán.
     2. Nút `Che sub video` (lớp mờ `backdrop-blur-md bg-black/55` ở cạnh dưới video) thể hiện sự tinh tế hiếm thấy ở app Việt Nam.
     3. Bộ phân tách `tokenizeSentence` lọc sạch ký tự nốt nhạc `♪ ♫` và dấu gạch ngang rác, không bao giờ bắt người học gõ mấy dấu kỳ quặc trong lyric.
   - **Câu nói cửa miệng:** *"Bấm 'Che sub video' trên bài Ed Sheeran mà chữ lời bài hát nó chạy tít giữa màn hình video, dải che dưới đáy không che được tí nào, thế là lộ sạch đáp án luôn!"*
   - **Điểm hài lòng:** `7.5/10` · **Xác suất quay lại:** `80%` (sẽ hay vào chép nhạc giải trí + luyện đề) · **Xác suất trả tiền:** `45%` (có thể mua gói Tự Học 149k nếu kho nhạc phong phú hơn và tự dán MV YouTube thoải mái).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Lớp che phụ đề `maskVideoSubtitles` trong `DictationHeaderBar.tsx` (dòng 477–486: cố định `bottom-10 h-[20%]` và mặc định tắt `useState(false)`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên các MV Official Lyrics (như Ed Sheeran) hoặc YouTube Shorts, chữ phụ đề cứng thường nằm ở giữa khung hình hoặc cao hơn 20% đáy video, khiến lớp che cố định `bottom-10 h-[20%]` hoàn toàn vô dụng. Ngoài ra nút `Che sub video` mặc định tắt nên vừa bấm Play đã lỡ nhìn thấy phụ đề câu 1.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép kéo giãn/di chuyển dải che phụ đề (hoặc chọn nhanh 3 chế độ `Che đáy 25%` / `Che giữa` / `Che toàn khung hình chỉ nghe`), đồng thời lưu trạng thái `maskVideoSubtitles` bền vững theo người dùng. Đo bằng giảm ≥ 80% phàn nàn lộ chữ trên video có sub cứng.
   2. **Vị trí/Tính năng cụ thể:** Biên độ cắt câu (`currentSeg.start - 0.15` → `currentSeg.end + 0.15`) trong `useYouTubeDictationPlayer.ts` (dòng 305 & 380).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Với bài hát hoặc diễn giả nói nối liền, chỉ cần YouTube lệch 0,3 giây là chữ đầu câu bị cắt cụt hoặc dính 1 chữ của câu tiếp theo; hiện người dùng không có nút chỉnh tinh mốc bắt đầu/kết thúc ngay trong studio (muốn sửa phải mở `ManualTranscriptModal` sửa tay từng chuỗi SRT rất rối).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút tinh chỉnh nhanh `-0.3s / +0.3s` ở đầu/cuối câu ngay trên thanh phát (hoặc trong popover `Chỉnh giờ câu này`) cho bài custom & nhạc. Đo bằng tăng độ khớp âm thanh câu nghe ở bài nhạc & YouTube tự dán lên ≥ 95%.
   3. **Vị trí/Tính năng cụ thể:** Số lượng bài trong nhóm `Nghe qua Âm nhạc` (`CURATED_LESSONS_META`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Cả mục `Nghe qua Âm nhạc` hiện chỉ có đúng 3 bài (tổng 89 câu), người mê nhạc US-UK chép 2 buổi tối là sạch bách.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung thêm 7–10 bài nhạc tốc độ chậm–vừa phát âm rõ (Adele, Taylor Swift, Coldplay, Bruno Mars, John Legend) phân bậc A2→B2. Đo bằng tăng thời gian ở lại Tab `Nghe video` mỗi tuần thêm ≥ 20 phút ở nhóm thích học qua nhạc.
   4. **Vị trí/Tính năng cụ thể:** Nút `Lặp` (`autoLoop`) với tốc độ phát nhạc khi hát nhanh ở đoạn điệp khúc.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi gặp 1 đoạn điệp khúc ngắn 3 giây hát nhanh, mình muốn lặp liên tục ở tốc độ chậm `0.75x` rồi tự động nâng về `1x` ở lượt lặp sau để tai bắt kịp nhịp thật (kỹ thuật progressive speed shadowing), hiện phải chỉnh tay liên tục.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tùy chọn `Lặp tăng tốc (0.75x → 1x)` cạnh nút `Lặp` cho các câu khó. Đo bằng ≥ 30% học viên bật chế độ luyện nghe tăng tốc ở bài hát & TED nhanh.
   5. **Vị trí/Tính năng cụ thể:** Nút `Đáp án` (`revealed`) trong `DictationTypingArea.tsx` (dòng 873–881).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Lỡ bấm `Đáp án` xem thử 1 từ mình không nghe ra rồi bấm `Ẩn` lại, toàn bộ khung đáp án che đi nhưng không có cơ chế đánh dấu rõ câu này đã "nhìn đáp án" hay phân biệt với câu tự chép đúng 100%, làm người học dễ tự lừa mình.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi người dùng mở `Đáp án` trước khi hoàn thành, ghi nhận nhãn phụ `Đã xem đáp án` (màu hổ phách thay vì xanh lá) trong `TranscriptOutlineDrawer` để cuối bài dễ lọc ra chép lại riêng những câu từng phải mở đáp án. Đo bằng ≥ 40% học viên quay lại chép lại câu màu hổ phách đến khi chuyển xanh.

---

### U102 — Lý Gia Bảo (Sinh viên GTVT nạp MP3 sách TOEIC trên Android)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U102` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 3 Kỹ thuật Ô tô, ĐH Giao thông Vận tải TP.HCM · TOEIC 430 (cần 500 ra trường gấp trong 2 tháng)
   - **Thiết bị & Bối cảnh thật:** Điện thoại **Samsung Galaxy A54 (Android 14)**, trình duyệt Chrome; có sẵn thư mục file MP3 đề luyện nghe cũ tải từ nhóm sinh viên trên Telegram; không có laptop mạnh, chủ yếu học trên điện thoại ở phòng trọ Bình Thạnh.
   - **Mục tiêu & Nỗi đau chính:** Muốn quăng file MP3 luyện nghe trong máy lên WordNest để tập chép từng câu thay vì tua tay bằng trình phát nhạc mặc định của Samsung.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào Tab `Nghe video` → bấm nút `Nạp Audio MP3 + SRT` → mở `AudioUploadModal` → chọn file MP3 `Part3_Test1.mp3` từ bộ nhớ điện thoại → không có file `.srt`, nên đành copy đoạn text transcript dán vào ô `Nội dung phụ đề` (mỗi dòng 1 câu, không có mốc thời gian) → bấm `Tạo & Luyện ngay` → vào `DictationPlayerStudio` thấy header ghi `Audio IELTS / MP3 · Câu 1/18` → phát câu 3, 4, 5 thì bị **lệch giờ hoàn toàn** (câu 4 phát nửa cuối câu 3 + đầu câu 5 vì không có timestamp).
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. App cho nạp thẳng file `.mp3/.wav/.m4a` từ điện thoại vào IndexedDB chạy cực nhanh không cần upload tốn 4G lên server.
     2. Thanh phát `<audio controls>` chuẩn HTML5 trong bài MP3 chạy mượt cả khi tắt màn hình hoặc mạng chập chờn.
     3. Giao diện `AudioUploadModal` sạch sẽ, có 2 ô kéo thả/chọn file riêng biệt nhìn dễ hiểu ngay lần đầu.
   - **Câu nói cửa miệng:** *"Tui có file MP3 với file chữ mà đâu có biết làm file .SRT mốc giây đâu! Dán chữ chay vô nó chia đều thời gian nên câu trên nói chữ dưới, lệch tùm lum không chép nổi!"*
   - **Điểm hài lòng:** `6.5/10` · **Xác suất quay lại:** `65%` (vẫn dùng để học 18 bài sẵn và 1 bộ đề TOEIC Free) · **Xác suất trả tiền:** `25%` (chỉ mua Tự Học 149k nếu nạp MP3 tự căn mốc giờ bằng AI được).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** `AudioUploadModal.tsx` khi người dùng dán văn bản thuần không có mốc giây (`parseSrtOrLrc` chia đều thời gian).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** 90% sinh viên tải MP3 từ sách TOEIC/nhóm lớp chỉ có file text transcript chứ không bao giờ có file `.srt/.lrc`! `AudioUploadModal` ghi *"hoặc văn bản mỗi dòng 1 câu"* tạo kỳ vọng chạy ngon, nhưng thực tế chia đều giây làm lệch sạch mọi câu khi bài có câu ngắn 2 giây xen câu dài 8 giây hay có đoạn giới thiệu `Questions 32 through 34 refer to...`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung chế độ `Chạm để gắn mốc giờ nhanh (Tap-to-Sync)` ngay khi nghe chạy 1 lượt (bấm nút `Đánh dấu câu kế` theo nhịp audio, mất đúng 1 phút cho file 1 phút) VÀ tùy chọn `AI tự căn mốc giây MP3` (forced alignment). Đo bằng tăng tỷ lệ học viên dùng bài MP3 quá 5 câu từ ~20% lên ≥ 80%.
   2. **Vị trí/Tính năng cụ thể:** Nhãn hiển thị & danh mục gán cứng `IELTS` cho bài MP3 (`AudioUploadModal.tsx` dòng 122 `category: 'ielts'` & `DictationHeaderBar.tsx` dòng 441 `Audio IELTS / MP3`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mình nạp bài nghe **TOEIC Part 3**, nhưng mở ra header vẫn ghi chình ình `Audio IELTS / MP3`, ra ngoài thư viện lọc `Diễn thuyết & Học thuật` (`ielts`) lại lòi bài MP3 TOEIC của mình ra! (Trong khi `DictationView` đã dùng cờ `SHOW_IELTS_TRACK = false` ở nút mở modal rồi nhưng quên đồng bộ ở 2 chỗ này).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đổi `category` mặc định khi tạo bài MP3 thành `'custom'`, đồng thời sửa dòng 441 `DictationHeaderBar.tsx` tôn trọng `SHOW_IELTS_TRACK` (hiển thị `Audio MP3 cá nhân · Câu X/Y`). Đo bằng 0 chỗ sót chữ `IELTS` trên bản thương mại TOEIC-First.
   3. **Vị trí/Tính năng cụ thể:** Dung lượng lưu trữ & quản lý bộ nhớ IndexedDB cho file MP3 cá nhân trên Android tầm trung.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `AudioUploadModal` không hề kiểm tra kích thước file đầu vào (nếu sinh viên lỡ chọn file MP3 nguyên đề TOEIC 45 phút nặng 45–60MB có thể làm đầy quota IndexedDB trình duyệt Android hoặc treo máy khi tạo ObjectURL), cũng không hiện tổng dung lượng MP3 đang chiếm trên máy.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị kích thước file đã chọn + khuyến nghị giới hạn `≤ 25MB / file` (có cảnh báo nếu > 25MB) và hiển thị tổng dung lượng lưu cục bộ trong mục `Bài tự tạo`. Đo bằng 0 lỗi tràn quota IndexedDB trên Android.
   4. **Vị trí/Tính năng cụ thể:** Nút cắt đoạn (A–B Loop) thủ công trên thanh `<audio>` khi không có transcript.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nhiều khi sinh viên chỉ có mỗi file MP3 (chưa kịp tìm transcript) và chỉ muốn lặp đi lặp lại đoạn `01:12 → 01:18` để chép ra vở giấy, nhưng `AudioUploadModal` bắt buộc phải có transcript mới cho tạo bài (dòng 93–96).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép tạo bài `Audio A-B Loop (không cần phụ đề trước)` chỉ với file MP3 + 2 nút đặt điểm A / điểm B và ô ghi chú chép tay bên dưới. Đo bằng mở rộng 100% tập file MP3 thô của sinh viên đưa được vào WordNest.
   5. **Vị trí/Tính năng cụ thể:** Thao tác tua `-2s` trên HTML5 `<audio>` kết hợp nút `Lặp` (`useYouTubeDictationPlayer.ts` dòng 354).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Thanh `<audio controls>` mặc định của Chrome Android đã có nút play/tua riêng, ngay dưới lại có thêm thanh `Playback Control Strip` của WordNest (`Câu trước / Nghe câu này / -2s / Câu tiếp`) — hai thanh điều khiển chồng nhau gây rối mắt trên màn hình điện thoại và đôi khi bấm thanh trên làm mất kiểm soát `autoLoop`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ẩn thanh `<audio controls>` mặc định của trình duyệt và thay bằng thanh scrubber mỏng gọn đồng bộ trực tiếp với `Playback Control Strip` của WordNest (hiện mốc đầu–cuối câu hiện tại). Đo bằng tiết kiệm 48px chiều cao Mobile và 0 xung đột trạng thái play/pause.

---

### U103 — Phan Khánh Linh (Sinh viên Báo chí so sánh Vietsub ngữ cảnh với Language Reactor)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U103` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 3 Báo chí Quốc tế, Học viện Báo chí & Tuyên truyền · IELTS 6.5 (đang luyện nghe hiểu bài diễn thuyết và dịch đuổi)
   - **Thiết bị & Bối cảnh thật:** **MacBook Air M1**, Chrome, mạng WiFi ký túc xá Học viện; fan cứng của extension **Language Reactor** trên Netflix/YouTube để học song ngữ.
   - **Mục tiêu & Nỗi đau chính:** Rất quan tâm chất lượng bản dịch tiếng Việt theo ngữ cảnh (không dịch word-by-word kiểu Google Dịch ngô nghê) để học cách diễn đạt báo chí tự nhiên.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở Tab `Nghe video` → mở `The Power of Vulnerability` (Brené Brown · 249 câu) và dán 1 clip phỏng vấn ngắn của BBC News → vào `DictationPlayerStudio` → bấm nút `Dịch` (`showVi`) → thấy nhãn `Google Dịch` ở một số câu → bấm nút `Dịch AI` (`Sparkles`) trên tài khoản chưa gắn Gemini key → nhận thông báo toast chỉ đường: *"Chưa cấu hình Gemini API key. Vào mục **Tiến độ & Đồng bộ** để gắn key miễn phí..."* → đi tìm khắp thanh điều hướng không thấy mục nào tên "Tiến độ & Đồng bộ" (thực tế phải bấm avatar mở `AccountProfileModal`!) → bấm biểu tượng bút `FileEdit` chỉnh tay câu dịch tiếng Việt.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Hệ thống Vietsub 4 tầng minh bạch nguồn (`Vietsub YouTube` / `AI ngữ cảnh` / `Google Dịch` / `Đã chỉnh tay`) kèm prefetch sẵn 12 câu tới nên chuyển câu hiện nghĩa tiếng Việt gần như tức thì (0ms).
     2. Cho phép bấm biểu tượng bút sửa tay lại câu dịch theo văn phong mình thích rồi lưu thẳng vào cache bài học — điểm hơn hẳn Language Reactor!
     3. Cột `TranscriptOutlineDrawer` bên phải trên Desktop nhìn rất gọn, chuyển qua lại giữa các câu trong `Phần 1 (1–25)` siêu mượt.
   - **Câu nói cửa miệng:** *"Toast báo vào 'Tiến độ & Đồng bộ' để gắn Gemini key, mình lục tung cả tab Tiến độ chẳng thấy chỗ nào gắn key hết, hóa ra nó giấu trong Hồ sơ cá nhân!"*
   - **Điểm hài lòng:** `8.0/10` · **Xác suất quay lại:** `88%` (cực kỳ thích học song ngữ & tự sửa dịch trên WordNest) · **Xác suất trả tiền:** `55%` (rất có khả năng mua gói Tự Học 149k/năm để gắn khóa Gemini cá nhân dịch AI ngữ cảnh thoải mái).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Dòng thông báo lỗi đường dẫn cũ trong `useVietsubPipeline.ts` (dòng 249–252).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi bấm `Dịch AI` mà chưa gắn Gemini key, toast báo: *"Vào mục Tiến độ & Đồng bộ để gắn key miễn phí..."* — đây là tên tab từ phiên bản cũ! Ở v3.1.0, `PersonalGeminiKeyWizard` nằm trong `AccountProfileModal` (Hồ sơ) và gói Free thực chất cũng **không được gắn khóa cá nhân** (chỉ gói Tự Học trở lên mới có BYOK). Thông báo cũ vừa chỉ sai đường vừa gây hiểu nhầm quyền lợi gói Free!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cập nhật thông báo theo đúng hạng gói: nếu là gói Free thì hiển thị nút mở `BillingCheckoutModal` (giới thiệu gói Tự Học 149k/năm mở khóa BYOK hoặc Pro 59k dùng ngay); nếu đã có quyền BYOK thì gắn nút `Gắn khóa Gemini ngay` mở thẳng `PersonalGeminiKeyWizard` trong 1 click. Đo bằng giảm 100% lượt tìm nhầm sang Tab `Tiến độ`.
   2. **Vị trí/Tính năng cụ thể:** Tính năng dịch 1 đoạn (cả ngữ cảnh câu trước + câu sau) thay vì từng câu rời khi bấm `Dịch` (`useVietsubPipeline.ts`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở các bài TED nói nhanh (Brené Brown, Ken Robinson), 1 câu ý nghĩa thường bị YouTube cắt làm 2–3 segment lửng lơ; khi bật `Dịch`, từng nửa câu bị dịch rời rạc khiến bản dịch tiếng Việt bị cụt vế hoặc đảo ngữ kỳ cục.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị dòng preview mờ 1 câu trước & 1 câu sau ngay khi đang mở khung `Dịch` (hoặc tùy chọn `Gộp câu liền mạch` khi bóc transcript) để người học hiểu mạch ý đầy đủ. Đo bằng giảm ≥ 40% lượt phải bấm `Chỉnh tay` hoặc `Dịch AI` lại do đứt mạch câu.
   3. **Vị trí/Tính năng cụ thể:** Ghi nhớ trạng thái bật/tắt nút `Dịch` (`showVi` mặc định `false` mỗi lần mở bài).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người muốn học kiểu "chép xong câu nào tự hiện nghĩa tiếng Việt câu đó" (Auto-show Vietsub on Complete) hiện chỉ có 2 thái cực: bật `Dịch` suốt (lộ nghĩa trước khi nghe, dễ đoán từ không cần nghe kỹ) hoặc tắt hẳn (chép xong mỗi câu lại phải click tay mở `Dịch` rồi click tắt trước khi sang câu mới).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm chế độ 3 trạng thái cho nút `Dịch`: `Tắt` · `Tự hiện sau khi chép xong` (mặc định khuyên dùng!) · `Luôn hiện`. Đo bằng tăng ≥ 50% tỷ lệ học viên vừa nghe trung thực vừa nắm trọn nghĩa tiếng Việt mỗi câu.
   4. **Vị trí/Tính năng cụ thể:** Tra cứu cụm từ (idioms / phrasal verbs) từ câu đã hoàn thành trong `DictationTypingArea.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện tại mỗi từ là 1 `<button>` rời (`onClick={() => onLookupWord(tok.clean)}`), nên khi gặp cụm động từ như `"give up"`, `"turn out"`, `"follow through"`, mình chỉ bấm tra được từng từ đơn lẻ (`turn` riêng, `out` riêng), mất hoàn toàn nghĩa cụm từ báo chí!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hỗ trợ bôi đen 2–4 từ liên tiếp (tương tự Floating Selection Toolbar bên `ExamStudio`) hoặc giữ Shift + click 2 từ để tra và lưu nguyên cụm từ/collocation vào FSRS. Đo bằng ≥ 25% từ lưu từ `DictationPlayerStudio` là cụm từ/collocations giá trị cao.
   5. **Vị trí/Tính năng cụ thể:** Nút `Dịch` trên dòng Action Row (`DictationTypingArea.tsx`) thiếu phím tắt bàn phím.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Tay đang đặt trên bàn phím gõ `Gõ full`, mỗi lần xong câu muốn nháy xem nghĩa tiếng Việt lại phải nhấc tay cầm chuột click nút `Dịch`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn phím tắt `Alt + V` (bật/tắt Dịch), `Alt + H` (Gợi ý), `Alt + R` (Đáp án), `Alt + S` (Shadowing) và liệt kê gọn ở dòng gợi ý phím tắt bên dưới. Đo bằng tăng tốc độ hoàn thành trung bình 25 câu trên Desktop thêm ≥ 15%.

---

### U104 — Vũ Tuấn Kiệt (Sinh viên mất gốc A2 bị ngợp bởi bài dài & `Điền khuyết`)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U104` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 1 Công nghệ Cơ khí, ĐH Công nghiệp TP.HCM · Mất gốc hoàn toàn (A1–A2, đầu vào ~260 TOEIC)
   - **Thiết bị & Bối cảnh thật:** Điện thoại **Vivo Y22s (Android giá rẻ, RAM 4GB)**, Chrome, WiFi phòng trọ Gò Vấp hơi lag; lần đầu học tiếng Anh qua app nghe chép.
   - **Mục tiêu & Nỗi đau chính:** Sợ tiếng Anh từ cấp 3, nghe người Tây nói như "vịt nghe sấm"; muốn bắt đầu từ những câu cực ngắn 4–6 chữ chậm rãi, nhưng vào app thấy toàn bài 150–658 câu nên dễ nản cực nhanh.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Chọn lộ trình `Lấy lại gốc A1–A2+` → vào Tab `Nghe video` → thấy bài `$456,000 Squid Game In Real Life!` (658 câu) nổi bật vì ảnh MrBeast quen mặt nên bấm vào thử → thấy `Câu 1 / 658` choáng váng → quay ra chọn bài `The First 20 Hours` (dù gắn nhãn `A2 Mất gốc` nhưng dài **19 phút 27 giây · 213 câu**!) → mở chế độ `Điền khuyết` trên điện thoại Vivo → gõ thử vào ô gạch chân thì cứ gõ đúng 1 ô nó nhảy vèo sang ô kế làm bàn phím nhảy tưng tưng → bấm `Gợi ý` liên tục rồi tắt app sau 7 phút.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Chế độ `Chạm từ` giúp người mất gốc như mình không bị đứng hình vì quên cách đánh vần, vẫn ghép được câu đúng có tiếng ting ting vui tai.
     2. Nhãn màu xanh `A2 Mất gốc` trên thẻ bài dễ phân biệt với bài khó màu đỏ.
     3. Có nút `Gợi ý` hiện dần từng chút chữ cái đầu chứ không quăng nguyên đáp án ra ngay.
   - **Câu nói cửa miệng:** *"Ghi là 'A2 Mất gốc' mà bài gì dài gần 20 phút với hơn 200 câu, nghe tới câu thứ 5 là hoa mắt rồi, mấy bài ngắn dễ thở cho tụi mới học đâu hết trơn!"*
   - **Điểm hài lòng:** `5.5/10` · **Xác suất quay lại:** `52%` (sẽ nản nếu không tìm thấy bài ngắn 1–2 phút dễ hơn) · **Xác suất trả tiền:** `15%` (chưa thấy bản thân học nổi tới 10% một bài thì chưa dám bỏ tiền mua gói).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Phân loại độ khó `easy` (`A2 Mất gốc`) trong `src/lib/curated-lessons-meta.ts`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong 7 bài gắn nhãn `A2 Mất gốc`, có tới 2 bài TED cực dài (`The First 20 Hours` — 19p27s · 213 câu; `My Philosophy for a Happy Life` — 12p45s · 118 câu) và 2 bài hát có luyến láy/tốc độ nhanh (`Dua Lipa - New Rules`). Người mất gốc thực sự cần bài 1–3 phút, 10–25 câu, tốc độ nói 110–130 từ/phút, từ vựng A1–A2 chứ không phải TED Talk 20 phút gắn mác `A2`!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn nhãn lại độ khó chuẩn theo tốc độ nói (WPM) & vốn từ CEFR, và tạo bộ **"7 Ngày Khởi Động Nghe Cho Người Mất Gốc"** (7 bài ngắn 60–90 giây, 8–15 câu/bài, phát âm chậm rõ) đặt ngay đầu kho khi học viên thuộc track `foundation`. Đo bằng tăng tỷ lệ học viên mất gốc hoàn thành 100% bài nghe đầu tiên từ ~12% lên ≥ 55%.
   2. **Vị trí/Tính năng cụ thể:** Ngưỡng tâm lý `Câu 1 / 658` (MrBeast) và `Câu 1 / 264` (Ken Robinson) trên thanh tiến độ `DictationTypingArea.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nhìn dòng `Câu 1 / 658` và thanh tiến độ 0% đứng im dù đã cố chép xong 10 câu tạo cảm giác bất lực cực mạnh cho người mới (chỉ đạt 1,5%!). Dù có `Part Navigator` chia 25 câu/phần, mặc định `activePart === 'all'` nên thanh tiến độ và số đếm vẫn hiện `/658`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự động mở mặc định ở `Phần 1 (1–25)` cho mọi video > 30 câu (tính tiến độ hoàn thành theo từng Phần: `Câu 5 / 25 · Phần 1`), ăn mừng nhẹ bằng pháo giấy nhỏ mỗi khi xong 1 Phần 25 câu! Đo bằng tăng số câu chép trung bình/phiên của nhóm A2 lên ≥ 1,8x.
   3. **Vị trí/Tính năng cụ thể:** Độ rộng ô nhập `Điền khuyết` trên màn hình Android nhỏ (`DictationTypingArea.tsx` dòng 310 & 374).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong `Điền khuyết`, ô `<input>` có placeholder chấm tròn `••••••` đặt nằm chung dòng `flex-wrap` với chữ thường; khi ô lấy nét trên Vivo Chrome, bàn phím đẩy trang giật cục và khi gõ đúng chữ cuối thì `focus()` nhảy gấp sang ô tiếp theo làm bàn phím Android đôi khi nháy đóng/mở lại.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cố định `scrollIntoView({ block: 'center', behavior: 'smooth' })` nhẹ nhàng khi chuyển ô và bỏ auto-blur/focus đột ngột trên thiết bị cảm ứng Android. Đo bằng 0 lần bàn phím ảo tự tụt xuống giữa chừng khi đang điền khuyết trên Android Chrome.
   4. **Vị trí/Tính năng cụ thể:** Tốc độ phát mặc định cho học viên lộ trình `Lấy lại gốc A1–A2+`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người mất gốc mở bài nào cũng bị dội tốc độ `1x` bản xứ ngay từ câu đầu, phải tự mò bấm nút tốc độ xoay 5 vòng về `0.75x` mới nghe kịp.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự động gợi ý (hoặc đặt mặc định `0.85x`) cho tài khoản đang chọn `studyGoalTrack === 'foundation'`, kèm banner 1 dòng *"Đang phát 0.85x cho dễ nghe — bấm để tăng lên 1x"*. Đo bằng tăng tỷ lệ chép đúng không cần gợi ý ở câu 1–5 của người mới thêm ≥ 30%.
   5. **Vị trí/Tính năng cụ thể:** Giải thích từ vựng cơ bản trong `Chạm từ` trước khi hoàn thành câu (`DictationTypingArea.tsx` dòng 228).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở chế độ `Chạm từ`, khi nhìn thấy 1 chip lạ hoắc mà mình không biết cách đọc của từ đó (VD `perseverance`, `vulnerability`), mình muốn bấm giữ để nghe phát âm từ đó hoặc xem nghĩa sau khi ghép, nhưng dòng 228 khóa cứng `onClick={() => completedNow && onLookupWord(tok.clean)}` — chỉ cho tra sau khi xong cả câu!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép nhấn giữ (long-press) hoặc bấm biểu tượng loa nhỏ ở chế độ `Dễ` để nghe phát âm 1 từ đơn trong chip khi người mất gốc bị bí quá 2 lần chọn sai. Đo bằng giảm tỷ lệ bấm bỏ cuộc/bấm `Đáp án` ở người A2 xuống < 25%.

---

### U105 — Ngô Phương Anh (Sinh viên Thương mại gặp lỗi chồng tiếng khi `So sánh Mẫu → Bạn`)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U105` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 3 Kinh doanh Quốc tế, ĐH Thương mại (TMU) Hà Nội · TOEIC 650 (đang luyện nói để phỏng vấn chương trình Management Trainee)
   - **Thiết bị & Bối cảnh thật:** Laptop Dell Inspiron Windows 11, trình duyệt **Edge**, bật Unikey Telex; thường học buổi chiều tại quán cà phê gần Hồ Tùng Mậu (WiFi quán hơi chậm lúc đông khách).
   - **Mục tiêu & Nỗi đau chính:** Tập trung luyện Shadowing 30 phút mỗi ngày để sửa giọng Việt hóa, đặc biệt mê tính năng nghe đối chiếu giọng bản xứ với giọng mình ngay sát nhau.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào Tab `Nghe video` → mở `How to Make Stress Your Friend` (Kelly McGonigal · 150 câu) → bật `Shadowing` → ghi âm 8 câu liên tiếp → bấm nút `So sánh (Mẫu → Bạn)` (`handleCompareWithNative` trong `ShadowingPanel.tsx`) → do WiFi quán cà phê làm YouTube buffer mất 1,8 giây trước khi phát, đúng lúc giọng diễn giả YouTube mới nói được nửa câu thì bản ghi âm giọng mình bất ngờ nhảy vào phát đè lên nhau ầm ĩ!
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Khung `ShadowingPanel` thiết kế sạch, có bước `1. Nghe mẫu → 2. Nói theo → 3. So sánh & Sửa` giúp mình có kỷ luật luyện phát âm từng câu.
     2. Bấm trực tiếp vào từng từ bị tô đỏ (`underline decoration-wavy`) trong kết quả so khớp là app đọc chậm `0.8x` đúng từ đó cho mình nhại lại ngay.
     3. Cả 3 kỹ năng Nghe chép + Tra từ FSRS + Shadowing nằm chung 1 màn hình, không phải mở 3 app rời.
   - **Câu nói cửa miệng:** *"Bấm nút 'So sánh (Mẫu → Bạn)' ở quán cà phê mạng hơi chậm một tí là tiếng video YouTube với tiếng mình nó đọc đè lên nhau loạn xì ngầu, nghe chẳng ra chữ nào!"*
   - **Điểm hài lòng:** `7.5/10` · **Xác suất quay lại:** `80%` · **Xác suất trả tiền:** `50%` (sẵn sàng mua Pro 149k/3 tháng trước kỳ phỏng vấn thực tập nếu sửa dứt điểm lỗi so sánh chồng tiếng và thêm lộ trình luyện nói công sở).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Hàm `handleCompareWithNative` trong `ShadowingPanel.tsx` (dòng 502–518 dùng `setTimeout(startSelfPlayback, waitMs)` ước lượng mù).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `ShadowingPanel` gọi `onReplayAudio()` rồi đếm hẹn giờ cứng `segmentDurationMs + 450ms` để phát giọng người dùng. Nó hoàn toàn **không chờ trình phát YouTube thực sự chạy xong đoạn đó** (`isPlaying` chuyển từ `true → false` tại `currentSeg.end`). Chỉ cần YouTube buffer 1–2 giây trên WiFi công cộng/4G, hai âm thanh sẽ phát chồng chéo lên nhau cực kỳ khó chịu!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nối callback `onSegmentPlaybackFinished` thực từ `useYouTubeDictationPlayer` xuống `ShadowingPanel` để chỉ bắt đầu `startSelfPlayback()` sau khi player thực sự chạm `currentSeg.end` và dừng (thêm khoảng lặng 300ms sạch sẽ), đồng thời hiện trạng thái trực quan `Đang phát giọng mẫu... → Đang phát giọng bạn...`. Đo bằng 0% ca chồng tiếng trong kiểm thử giả lập mạng Slow 3G.
   2. **Vị trí/Tính năng cụ thể:** Trạng thái lưu giữ bản ghi âm giữa các câu trong `ShadowingPanel.tsx` (dòng 681 `key={currentSeg.id}`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Vì `ShadowingPanel` bị remount hoàn toàn mỗi khi chuyển câu, toàn bộ bản ghi âm và nhận xét của `Cô My chấm phát âm` ở câu vừa rồi bị xóa trắng ngay lập tức; quay lại câu cũ xem Cô My vừa nhắc sửa âm nào cũng mất tiêu!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cache tạm `aiFeedback` và 5–10 bản ghi âm gần nhất trong phiên học theo `segment.id` (chỉ revoke URL khi thoát bài), để quay lại câu trước vẫn xem được điểm & nhận xét của Cô My. Đo bằng giảm 100% lượt tốn lại quota gọi Cô My chấm lại câu cũ vì lỡ bấm nhầm `Câu tiếp`.
   3. **Vị trí/Tính năng cụ thể:** Phản hồi cho nút `Ghi âm nói theo` khi video đang chạy (`DictationPlayerStudio.tsx` + `ShadowingPanel.tsx`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nếu `autoLoop` đang bật và video đang phát dở mà mình bấm `Ghi âm nói theo`, `ShadowingPanel` không tự động tạm dừng video YouTube; thế là micro thu luôn tiếng loa ngoài của YouTube vào bản ghi âm của mình!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Truyền `onPauseNativeAudio` vào `ShadowingPanel` để mặc định tự dừng audio mẫu + hủy `autoLoop` ngay khi bắt đầu thu âm (và cung cấp công tắc riêng `Chế độ Nói đè cùng mẫu` chỉ khi người dùng đeo tai nghe chủ động bật). Đo bằng giảm ≥ 85% bản ghi âm bị dính tạp âm từ loa video.
   4. **Vị trí/Tính năng cụ thể:** Nút `Bấm vào từ đỏ để nghe đọc chậm` trong bảng `evaluation` (`ShadowingPanel.tsx` dòng 820–838).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi bấm vào 1 từ đỏ (VD `vulnerability`), app chỉ phát âm thanh mà không hiện phiên âm IPA hay trọng âm từ đó — nhiều khi nghe máy đọc vẫn không rõ mình sai âm tiết nào (VD nhầm `/v/` với `/w/` hay sai trọng âm).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi bấm vào từ đỏ, hiện tooltip gọn ngay phía trên gồm phiên âm IPA + nút loa nghe lại + nút `+ Lưu từ` nếu chưa thuộc. Đo bằng tăng điểm đọc lại lần 2 trên từ đỏ lên ≥ 85%.
   5. **Vị trí/Tính năng cụ thể:** Đánh dấu tiến độ Shadowing tách biệt với tiến độ Nghe chép trong `DictationView.tsx` & `DictationTranscriptDrawer`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện tại `dictationProgress` chỉ ghi nhận câu nào đã chép xong (`completedSegmentIds`), hoàn toàn không lưu câu nào đã luyện Shadowing đạt ≥ 80%, nên người chuyên luyện nói không biết mình đã Shadowing tới câu mấy trong bài.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lưu thêm `shadowedSegmentScores: Record<string, number>` trong progress bài học và hiện icon micro xanh nhỏ bên cạnh những câu đã Shadowing đạt ≥ 80% trong `TranscriptOutlineDrawer`. Đo bằng tăng tỷ lệ quay lại hoàn thành chuỗi Shadowing cả bài lên ≥ 35%.

---

### U106 — Huỳnh Tấn Phát (Sinh viên Kinh tế – Luật cày Electron Desktop ức chế nút tốc độ & mất cấu hình)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U106` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 3 Luật Thương mại Quốc tế, ĐH Kinh tế – Luật (UEL) TP.HCM · TOEIC 600 (mục tiêu 750)
   - **Thiết bị & Bối cảnh thật:** Laptop Lenovo IdeaPad Windows 11, dùng **WordNest Desktop (Electron)** để ghim trên taskbar học mỗi sáng 6h30 trước khi lên trường ở Thủ Đức.
   - **Mục tiêu & Nỗi đau chính:** Thích học theo thói quen cố định (`0.85x` tốc độ, bật `Tự chuyển` `autoAdvance`, tắt `Lặp` `autoLoop`, bật `Tập trung` `focusMode`), nhưng mỗi lần đổi sang bài mới trên WordNest là mọi thiết lập lại quay về mặc định như người mới tinh.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở WordNest Desktop → vào Tab `Nghe video` → mở `Grit` (Angela Duckworth) → chỉnh tốc độ từ `1x` về `0.85x` (phải click nút `1x` tận **5 lần**: `1 → 1.15 → 1.25 → 0.65 → 0.75 → 0.85`!) → tắt `Lặp` → bật `Tự chuyển` → bật `Tập trung` → chép xong 10 câu quay ra mở bài `Healthy Lifestyle` → **tất cả 4 thiết lập vừa chỉnh đều reset sạch về `1x`, `Lặp: bật`, `Tự chuyển: tắt`, `Tập trung: tắt`**!
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Thanh `Playback Control Strip` có đủ các nút thực dụng nhất (`Lặp`, `Tự chuyển`, `-2s`, tốc độ) đặt sát nhau rất dễ thấy.
     2. Chế độ `Tự chuyển` (`autoAdvance` sau 1,35 giây khi chép đúng) giúp chép liền mạch không phải rời tay bấm nút `Câu tiếp`.
     3. Giao diện màu giấy ấm Warm Paper buổi sáng sớm nhìn dịu mắt cực kỳ, không chói như nền trắng gắt.
   - **Câu nói cửa miệng:** *"Sáng nào đổi 3 bài nghe cũng phải bấm 15 cú chuột chỉnh lại tốc độ 0.85x, tắt Lặp, bật Tự chuyển, bật Tập trung — sao app không nhớ gu của mình giùm một cái vậy trời!"*
   - **Điểm hài lòng:** `7.0/10` · **Xác suất quay lại:** `72%` · **Xác suất trả tiền:** `35%` (thích chất lượng app nhưng cảm thấy chi tiết lưu cấu hình nhỏ nhặt chưa được chăm chút kỹ).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Trạng thái cục bộ chưa lưu bền vững trong `DictationPlayerStudio.tsx` (`mode`, `compactVideo`, `focusMode`, `autoAdvance`, `imeGuardEnabled`, `maskVideoSubtitles`) & `useYouTubeDictationPlayer.ts` (`autoLoop`, `playbackRate`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Toàn bộ 8 tùy chọn thói quen cá nhân đều khởi tạo bằng `useState(...)` cục bộ trong component `DictationPlayerStudio` (lại còn có `key={activeLesson.id}` ở dòng 481 `DictationView.tsx` ép remount 100% mỗi khi đổi bài!). Kết quả là người học phải cài đặt lại từ đầu mỗi lần chuyển bài.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gom 8 tùy chọn vào slice `dictationPreferences` trong `useWordNestStore` (persist localStorage + cloud sync) để mở bất kỳ bài nào cũng giữ nguyên cấu hình quen tay. Đo bằng giảm trung bình 6–8 click setup thừa mỗi phiên học và tăng điểm hài lòng thao tác lặp lại lên ≥ 8,5/10.
   2. **Vị trí/Tính năng cụ thể:** Nút chỉnh tốc độ `onCyclePlaybackRate` trong `DictationPlayerStudio.tsx` (dòng 964–970).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nút `{playbackRate}x` chỉ cho xoay vòng 1 chiều qua 6 mức `[0.65, 0.75, 0.85, 1, 1.15, 1.25]`. Đang ở `1x` muốn giảm 1 nấc xuống `0.85x` phải bấm 5 lần; lỡ bấm quá tay sang `1.15x` lại phải bấm thêm 5 lần nữa!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đổi thành menu popover 1-click chọn trực tiếp 7 mức (`0.65x`, `0.75x`, `0.85x`, `1x`, `1.15x`, `1.25x`, `1.5x`) hoặc cặp nút nhỏ `− / 1x / +`. Đo bằng giảm 80% số thao tác đổi tốc độ.
   3. **Vị trí/Tính năng cụ thể:** Thời gian trễ của `Tự chuyển` (`autoAdvance`, dòng 461 `DictationPlayerStudio.tsx` cố định `1350ms`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi bật `Tự chuyển`, chép đúng câu là sau đúng 1,35 giây app tự nhảy vọt sang câu sau — chưa kịp liếc xem dòng `Từ vừa cần gợi ý` hay bấm lưu 1 từ hay vào FSRS thì câu cũ đã biến mất rồi!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị thanh đếm ngược nhỏ (`Chuyển câu sau 2s · Bấm Giữ lại`) và tự động **tạm dừng bộ đếm `autoAdvance`** ngay khi người dùng rê chuột vào vùng đáp án, mở `WordLookupPopover` hoặc mở `Shadowing`. Đo bằng giảm 100% ca bị giật mất câu khi đang định bấm lưu từ mới.
   4. **Vị trí/Tính năng cụ thể:** Độ trễ mở video lần đầu trong bản Electron Desktop (`useYouTubeDictationPlayer.ts` dòng 202–218).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Vào phòng nghe trên Electron, phải đợi `YT.Player` khởi tạo xong mới bấm `Nghe câu này` có tác dụng; nếu người dùng bấm `Nghe câu này` sớm 1 giây lúc `playerReady === false` thì nút im re không có phản hồi loading.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị trạng thái `Đang chuẩn bị trình phát...` trên nút Play khi `!playerReady` và tự xếp hàng phát câu đầu tiên ngay khi `onReady` kích hoạt nếu người dùng đã bấm trước. Đo bằng 0 lượt click "chết" lúc vừa mở bài nghe.
   5. **Vị trí/Tính năng cụ thể:** Liên kết giữa hoàn thành bài nghe và nhiệm vụ hằng ngày trên `HomeView`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dòng mô tả ở `DictationView.tsx` (dòng 882) ghi *"Tự đánh dấu hoàn thành nhiệm vụ nghe hôm nay"*, nhưng không nói rõ phải chép bao nhiêu câu (1 câu, 5 câu hay 10 câu?) mới được tính hoàn thành nhiệm vụ, làm mình chép xong 3 câu vẫn không biết đã đạt KPI ngày chưa.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị mini-pill tiến độ nhiệm vụ ngày ngay góc thanh `DictationHeaderBar` (VD `Nhiệm vụ nghe: 4/5 câu` → chuyển xanh `✓ Xong nhiệm vụ hôm nay!`). Đo bằng tăng tỷ lệ hoàn thành nhiệm vụ nghe hằng ngày thêm ≥ 22%.

---

### U107 — Mai Thu Hà (Sinh viên Biên phiên dịch dùng sâu `Cô My chấm phát âm` & nối âm)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U107` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 4 Ngôn ngữ Anh (chuyên ngành Biên – Phiên dịch), ĐH Hà Nội (HANU) · IELTS 7.5 (đang luyện nói chuẩn bản xứ để thi học bổng & làm phiên dịch sự kiện)
   - **Thiết bị & Bối cảnh thật:** **MacBook Pro M2**, Chrome, tai nghe **AirPods Pro**; tài khoản gói **Gia Sư Pro (149k/3 tháng)** đang trải nghiệm đầy đủ Cô My; học tại phòng riêng Thanh Xuân, Hà Nội. Từng dùng **ELSA Speak Pro** và **Speak**.
   - **Mục tiêu & Nỗi đau chính:** Cần luyện nói nhại các bài diễn thuyết TED khó (`C1 Học thuật`: Steve Jobs, Lara Boyd) để giữ hơi thở, nhấn trọng âm câu và kiểm soát nối âm tự nhiên; rất cần một bảng theo dõi tiến bộ phát âm theo tuần chứ không chỉ chấm lẻ từng câu rồi quên.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở Tab `Nghe video` → lọc `C1 Học thuật` (2 bài: `Steve Jobs' 2005 Stanford` & `After Watching This, Your Brain Will Not Be the Same`) → chép 12 câu ở chế độ `Gõ full` → bấm `InlineTeacherCoachButton` hỏi Cô My giải thích nối âm/giảm âm → mở `ShadowingPanel` → ghi âm 10 câu và bấm `Cô My chấm phát âm` → bấm `Nghe nhận xét` bằng giọng Aoede → sang Tab `Tiến độ` tìm xem lịch sử điểm phát âm Shadowing nhưng hoàn toàn không có mục nào ghi nhận!
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. `Cô My chấm phát âm` nghe file audio thu thật gửi lên Gemini chứ không chấm chữ đơn thuần như Web Speech API, nên bắt trúng lỗi mất âm đuôi `/t/`, `/d/` và nối âm cứng cực kỳ sát thực tế!
     2. Nút `Nghe nhận xét` đọc giọng Aoede tự nhiên, cảm giác như có cô giáo phiên dịch ngồi cạnh sửa trực tiếp cho mình.
     3. Bài diễn văn `Steve Jobs` và `Lara Boyd` chất lượng nội dung xuất sắc, rất hợp để luyện diễn đạt học thuật và thuyết trình.
   - **Câu nói cửa miệng:** *"Cô My chấm phát âm nghe audio thật sướng hơn Web Speech gấp mười lần, nhưng chấm xong 10 câu sang tab Tiến độ không lưu lấy 1 con số điểm phát âm nào, uổng dữ liệu quá trời!"*
   - **Điểm hài lòng:** `8.5/10` · **Xác suất quay lại:** `90%` (rất mê combo Nghe chép + Cô My chấm phát âm + giải nối âm) · **Xác suất trả tiền:** `65%` (sẵn sàng duy trì Gia Sư Pro 149k/3 tháng vì rẻ hơn ELSA Pro rất nhiều nếu có thêm báo cáo tiến độ phát âm & chấm IPA).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Đồng bộ lịch sử điểm `Cô My chấm phát âm` sang Tab `Tiến độ` (`ProgressView.tsx` & `ShadowingPanel.tsx`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện tại `aiFeedback` (`score`, `fixPoints`) chỉ sống trong React state tạm thời của `ShadowingPanel`, đóng câu là mất sạch. Trong `ProgressView`, chỉ có thống kê FSRS và 7 Part TOEIC — hoàn toàn trống trơn mảng **Kỹ năng Nghe chép & Phát âm Shadowing** (tổng câu đã chép, điểm phát âm trung bình 7 ngày, top 3 lỗi phát âm hay bị Cô My nhắc nhất).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lưu lịch sử chấm phát âm (`date`, `lessonId`, `score`, `topErrorTags`) vào store và hiển thị 1 thẻ `Tiến bộ Nghe & Nói (Shadowing)` trên `ProgressView` kèm danh sách 3 âm yếu nhất cần sửa. Đo bằng tăng tỷ lệ gia hạn gói Gia Sư Pro ở nhóm luyện Shadowing lên ≥ 55%.
   2. **Vị trí/Tính năng cụ thể:** Tiêu chí chấm điểm chi tiết của `Cô My chấm phát âm` (`ShadowingAiCoachFeedback`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Cô My hiện chỉ trả 1 điểm gộp `score/100` (VD `82/100`), không tách rõ 3 trụ cột sư phạm: **Âm vị & Âm cuối (Accuracy)**, **Trọng âm & Ngữ điệu (Intonation)**, **Độ trôi chảy & Nối âm (Fluency)** — trong khi người học trình độ B2–C1 cần biết mình bị trừ điểm ở âm cuối hay ở nhịp ngắt câu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nâng schema phản hồi `shadowing_coach` trả thêm 3 thanh điểm con (`Âm cuối`, `Ngữ điệu`, `Trôi chảy`) + tô màu trực tiếp các từ cần sửa trên câu mẫu. Đo bằng tăng điểm hài lòng tính năng AI Chấm phát âm lên ≥ 9/10.
   3. **Vị trí/Tính năng cụ thể:** Chế độ **Shadowing nối tiếp đoạn dài (3–5 câu liền nhau)** trong `ShadowingPanel.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Luyện nói từng câu ngắn 3 giây rất tốt cho người mới, nhưng ở trình độ B2–C1 phiên dịch/thuyết trình, mình cần ghép 3–4 câu liên tiếp (15–25 giây) để luyện lấy hơi, ngắt nghỉ giữa các câu và giữ năng lượng giọng nói.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút `Gộp 3 câu liên tiếp để Shadowing` ngay trong `ShadowingPanel` (tự nối `start` câu 1 tới `end` câu 3 và gom text mục tiêu). Đo bằng ≥ 30% học viên B2–C1 sử dụng chế độ Shadowing đoạn dài.
   4. **Vị trí/Tính năng cụ thể:** Thời gian chờ gọi `Cô My chấm phát âm` (`timeout 24s`, `ShadowingPanel.tsx` dòng 461).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Lúc mạng hơi chậm hoặc câu ghi âm dài 10 giây, nút chỉ xoay `Cô đang nghe...` trong im lặng 6–12 giây mà không có bước tiến trình hay nút `Hủy`, làm người dùng sốt ruột tưởng bị treo.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiện thanh trạng thái 2 bước gọn (`Đang gửi bản thu... → Cô My đang phân tích âm cuối & ngữ điệu...`) kèm nút `Hủy` nhỏ bên cạnh. Đo bằng giảm tỷ lệ thoát trang lúc đang đợi AI chấm xuống < 3%.
   5. **Vị trí/Tính năng cụ thể:** Độ sâu kho bài `C1 Học thuật` trong `CURATED_LESSONS_META`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Lọc `C1 Học thuật` hiện chỉ có vỏn vẹn **2 bài** (`Steve Jobs` và `Lara Boyd`), quá ít cho nhóm sinh viên Ngoại ngữ/IELTS/TOEIC 850+ muốn luyện nghe sâu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung thêm 6 bài diễn thuyết/phỏng vấn học thuật & kinh doanh C1 (Kinh tế vĩ mô, AI, Lãnh đạo, Tranh biện) chuẩn phụ đề đã hiệu đính. Đo bằng tăng thời gian sử dụng hằng tuần của nhóm B2–C1 thêm ≥ 30%.

---

### U108 — Nguyễn Văn Dũng (Sinh viên Hàng hải bị phím tắt `Alt + ←` đá văng trang & gõ VNI)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U108` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 3 Kinh tế Vận tải Biển, ĐH Hàng hải Việt Nam (Hải Phòng) · TOEIC 510 (mục tiêu 650 để vào hãng tàu nước ngoài)
   - **Thiết bị & Bối cảnh thật:** Laptop Acer Nitro Windows 10, trình duyệt **Chrome**, dùng **Unikey VNI**; học buổi tối ở nhà tại Lê Chân, Hải Phòng; thích dùng phím tắt bàn phím cho đỡ mỏi cổ tay cầm chuột.
   - **Mục tiêu & Nỗi đau chính:** Cày nghe chép nhanh bằng bàn phím là chính; rất dễ bực mình khi phím tắt web đụng độ phím tắt trình duyệt làm mất sạch câu đang gõ dở.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở Tab `Nghe video` → mở `The First 20 Hours` (213 câu) → xem dòng gợi ý cuối khung `DictationTypingArea`: `Phím tắt: Tab nghe lại câu · Enter sang câu tiếp khi xong · Alt + ←/→ chuyển câu` → đang chép câu 14 ở chế độ `Gõ full` (chưa click vào ô input mới sau khi xem đáp án), bấm `Alt + ←` để lùi lại câu 13 → **Chrome nhận lệnh `Alt + ←` làm nút Back lịch sử trình duyệt, đá văng thẳng khỏi phòng nghe về trang trước!** → quay lại phòng nghe thử gõ các phím tắt cho `-2s` và `Gợi ý` nhưng không có phím nào.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Có dòng nhắc phím tắt ngay dưới khung gõ trên Desktop giúp mình biết ngay dùng `Tab` để nghe lại rất sướng tay.
     2. Chức năng `ArrowLeft / ArrowRight` khi con trỏ ở đầu/cuối ô tự nhảy mượt sang ô từ kế bên trong `Gõ full`, điều hướng bàn phím khá tinh tế.
     3. Thanh `Part Navigator` chia 25 câu/phần giúp nhìn bài 213 câu bớt choáng hơn.
   - **Câu nói cửa miệng:** *"Gợi ý phím tắt 'Alt + mũi tên trái' để về câu trước, bấm phát Chrome nó Back thẳng về trang trước luôn, mất sạch công đang gõ dở câu 14!"*
   - **Điểm hài lòng:** `6.5/10` · **Xác suất quay lại:** `66%` · **Xác suất trả tiền:** `25%` (chỉ cân nhắc trả phí sau khi cảm giác gõ bàn phím ổn định không bị lỗi phím tắt và VNI).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Bộ phím tắt `Alt + ArrowLeft / ArrowRight` trong `DictationPlayerStudio.tsx` (dòng 794–800).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên Windows Chrome/Edge, `Alt + ←` là phím tắt mặc định của hệ thống để quay lại trang trước (Browser Back); trên macOS, `Option + ←/→` là phím di chuyển theo từ bên trong ô nhập liệu! Khi focus không nằm đúng vào `isDictationSlot` (hoặc trình duyệt chặn `preventDefault` ở mức native), bấm `Alt + ←` lập tức đá người dùng thoát khỏi trang học!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đổi phím tắt chuyển câu sang `Ctrl + ↑ / ↓` (hoặc `Ctrl + Shift + ←/→` / `PageUp / PageDown`) hoàn toàn không đụng phím Back của trình duyệt và không đụng di chuyển từ của macOS. Đo bằng 0 ca bị văng khỏi phòng nghe do bấm phím tắt chuyển câu trên Chrome/Edge Windows & Safari macOS.
   2. **Vị trí/Tính năng cụ thể:** Hệ thống phím tắt đầy đủ cho người gõ 100% bàn phím trong `DictationPlayerStudio.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện tại chỉ có 3 phím tắt (`Tab`, `Enter`, `Alt+←/→`), thiếu sạch phím tắt cho các thao tác bấm nhiều nhất khi nghe chép: tua lùi `-2s`, tạm dừng/phát (`Ctrl+Space` hoặc `Esc`), xin `Gợi ý` (`Ctrl+.` hoặc `F1`), xem `Đáp án`, bật `Dịch`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung bảng phím tắt chuẩn hoàn chỉnh (có nút `⌨ Phím tắt` mở bảng tra cứu nhanh): `Tab` (Nghe lại câu), `Shift+Tab` (Tua -2s), `Ctrl+Space` (Phát/Tạm dừng), `Ctrl+H` (Gợi ý), `Ctrl+D` (Bật/Tắt Dịch), `Ctrl+↑/↓` (Chuyển câu). Đo bằng giảm ≥ 60% số lần phải rời tay khỏi bàn phím dùng chuột khi chép 25 câu.
   3. **Vị trí/Tính năng cụ thể:** Nút `Enter` khi câu chưa xong trong `DictationTypingArea.tsx` (dòng 517–525).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đang ở giữa câu `Gõ full` mà chưa điền hết, bấm `Enter` lại gọi `onPlaySegment()` trùng chức năng với phím `Tab`, trong khi nhiều bạn quen DailyDictation bấm `Enter` để kiểm tra lỗi/nhảy tới ô đỏ đầu tiên.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi câu chưa hoàn thành, bấm `Enter` sẽ nhảy focus ngay tới ô sai/trống đầu tiên (và nháy đỏ nhẹ ô sai để người dùng biết cần sửa từ nào), còn `Tab` giữ trọn vai trò nghe lại câu. Đo bằng tăng tốc độ rà soát lỗi câu dài thêm ≥ 20%.
   4. **Vị trí/Tính năng cụ thể:** Nhảy ô khi bấm `Backspace` ở ô trống trong `Gõ full` (`DictationTypingArea.tsx` dòng 533–540).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi lỡ gõ sai 1 chữ ở ô thứ 3 (nhưng ô thứ 2 đã xanh/đúng rồi), bấm `Backspace` ở đầu ô 3 thì `findPrevEditableFullSlot` bỏ qua ô 2 nhảy tọt về tận ô 1 (nếu ô 1 chưa xong) hoặc không phản hồi gì — gây cảm giác bất ngờ vì không biết con trỏ vừa bay đi đâu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm hiệu ứng viền phát sáng nhẹ (`ring-2` 300ms) trên ô vừa nhận focus khi nhảy qua ô đã xanh để mắt bắt kịp con trỏ ngay lập tức. Đo bằng giảm lỗi gõ nhầm vào sai ô từ xuống < 2%.
   5. **Vị trí/Tính năng cụ thể:** Thanh `EN Auto · Bỏ qua Unikey` đối với số trong VNI (`vietnamese-ime-guard.ts`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi gõ số giờ, ngày tháng, tên tàu/mã container (`20 hours`, `75 years`) mà đang bật Unikey VNI, gõ chữ + số sát nhau hoặc bấm nhanh dễ bị mất dấu số nếu người dùng không nhớ tắt `EN Auto` hoặc app không biết họ đang dùng VNI.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự động nhận diện thói quen VNI ngay khi phát hiện phím số đi liền nguyên âm tạo dấu tiếng Việt và bật gợi ý 1 dòng *"Phát hiện bạn dùng VNI — đã chuyển bộ lọc sang chế độ VNI ✓"*. Đo bằng tăng độ chính xác gõ VNI lên ≥ 99%.

---

### U109 — Cao Thị Mỹ Duyên (Sinh viên Khách sạn bị rối nút icon trần trên Header Mobile)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U109` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 2 Quản trị Khách sạn, ĐH Nha Trang · TOEIC 500 (cần giao tiếp đa giọng US/UK/AU với du khách quốc tế)
   - **Thiết bị & Bối cảnh thật:** **iPhone 12 (390×844)**, trình duyệt **Safari**; học buổi tối sau ca làm thêm lễ tân part-time tại khách sạn ven biển Trần Phú, Nha Trang.
   - **Mục tiêu & Nỗi đau chính:** Cần luyện nghe giọng Úc, Anh, Mỹ trên điện thoại thật gọn, dễ hiểu nút bấm vì đi làm về mắt đã rất mỏi, nhìn hàng icon không có chữ rất ngại bấm mò.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào Tab `Nghe video` trên iPhone 12 → muốn tìm bài giọng Anh-Úc hoặc Anh-Anh ngắn nhưng không thấy bộ lọc giọng → mở 1 video YouTube tự dán về giao tiếp lễ tân khách sạn → nhìn lên thanh `DictationHeaderBar` trên màn hình 390px thấy 1 hàng dài tới **7 nút icon trần** (`Eye`, `Sparkles`, `Wand2`, `Share2`, `Minimize2`, `List 1/45`, `FileEdit`) xếp sát nhau, hoàn toàn bị ẩn chữ bởi class `hidden sm:inline`! → bấm nhầm nút `Sparkles` (`Phụ đề Full`) làm app tải lại toàn bộ phụ đề mất 15 giây trong khi mình chỉ muốn bấm nút `Thu gọn` video!
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Thanh header dính (sticky) dưới mobile header nên cuộn xuống dưới vẫn bấm `Kho bài nghe` quay ra được ngay.
     2. Chế độ `Gợi ý` trên thanh nổi dưới đáy rất hợp dùng 1 tay khi nằm nghỉ sau giờ làm thêm.
     3. Cửa sổ danh sách câu `TranscriptOutlineDrawer` mở dạng modal trên Mobile nhìn rõ ràng, nhảy thẳng tới câu mình cần ôn nhanh.
   - **Câu nói cửa miệng:** *"Trên điện thoại thanh đầu trang nó hiện 5–6 cái biểu tượng con mắt, cây đũa thần, ngôi sao không ghi một chữ nào hết, bấm nhầm cái ngôi sao tưởng là lưu bài ai dè nó chạy tải lại phụ đề luôn!"*
   - **Điểm hài lòng:** `7.0/10` · **Xác suất quay lại:** `76%` · **Xác suất trả tiền:** `40%` (có thu nhập làm thêm nên sẵn sàng chi 149k/năm nếu giao diện iPhone dễ bấm, không bị chạm nhầm icon khó hiểu).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Thanh `DictationHeaderBar.tsx` trên Mobile `<640px` (dòng 115–260 ẩn nhãn bằng `hidden sm:inline`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên Mobile, riêng bài YouTube custom hiển thị tới **7 nút nhỏ san sát** trên thanh đầu trang, trong đó 5 nút chỉ có icon 14px (`Eye`, `Sparkles`, `Wand2`, `Share2`, `Minimize2`, `FileEdit`), không có chữ và không thể hover xem `title` trên màn hình cảm ứng! Nút `Phụ đề Full` dùng icon `Sparkles` cực dễ nhầm với nút Yêu thích hay AI.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trên Mobile (`<640px`), chỉ giữ tối đa **3 nút chính có nhãn rõ ràng** trên thanh đầu trang (`← Kho`, `Chỉ nghe` / `Video`, `1/45 câu`) và gom các thao tác phụ (`Che sub video`, `Phụ đề Full`, `AI nghe lại`, `Sửa SRT`, `Chia sẻ`) vào 1 nút `⋯ Thêm` mở bottom-sheet có tên + mô tả 1 dòng cho từng nút. Đo bằng giảm ≥ 90% tỷ lệ bấm nhầm nút trên `DictationHeaderBar` Mobile.
   2. **Vị trí/Tính năng cụ thể:** Kho bài nghe đa giọng (`US / UK / AU / CA`) trong `CURATED_LESSONS_META` & bộ lọc `DictationView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Toàn bộ 18 bài sẵn chỉ có `US` (12 bài) và `UK` (6 bài), **0 bài giọng Úc (`AU`) và Canada (`CA`)** — trong khi du khách Úc ở Nha Trang và đề thi TOEIC thật cực kỳ hay có giọng Úc nói lướt nguyên âm!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung ít nhất 4 bài giọng Úc (`AU`) & Canada (`CA`) ngắn 2–4 phút vào kho biên tập sẵn và mở bộ lọc `Giọng đọc: Tất cả / US / UK / AU / CA`. Đo bằng tăng ≥ 30% độ bao phủ 4 giọng TOEIC của người học trước kỳ thi.
   3. **Vị trí/Tính năng cụ thể:** Thẻ `Playback Control Strip` trên Mobile 390px (`DictationHeaderBar.tsx` dòng 609–701).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Có 7 nút (`‹`, `Nghe câu này`, `-2s`, `›`, `Lặp`, `Tự chuyển` ẩn chữ chỉ còn icon `FastForward`, `1x`) bị rớt xuống 2 hàng trên màn hình 390px, lại trùng chức năng với thanh nổi `Mobile Floating Quick-Replay Pill` ở đáy màn hình (`-2s`, `Nghe lại`, `Gợi ý`), chiếm mất nhiều diện tích dọc quý giá trên iPhone.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gom thanh điều khiển Mobile thành 1 hàng gọn duy nhất (`‹` · `Nghe` · `›` · `Lặp` · `1x`) và chỉ hiện thanh nổi dưới đáy khi người dùng đã cuộn qua khỏi trình phát video (`IntersectionObserver`). Đo bằng tiết kiệm ≥ 72px chiều cao màn hình đầu tiên trên iPhone 390px.
   4. **Vị trí/Tính năng cụ thể:** Cảnh báo trước khi tiêu tốn thời gian bấm `Phụ đề Full` (`handleRefreshFullTranscript`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi lỡ tay chạm vào nút `Phụ đề Full` trên bài custom đã chép dở câu 15/45, app chạy tải lại ngay mà không hỏi xác nhận; nếu bản phụ đề mới khác số câu, `vietsub.resetViCache()` xóa sạch cache dịch và có thể làm lệch vị trí câu đang học.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nếu bài đã có `segments.length > 0` và đã có tiến độ chép, hiển thị dialog xác nhận ngắn *"Tải lại phụ đề có thể thay đổi thứ tự câu đang học — Tiếp tục?"*. Đo bằng 0 ca mất mạch học do bấm nhầm tải lại phụ đề.
   5. **Vị trí/Tính năng cụ thể:** Nút `Đánh dấu yêu thích / Ghim bài` trong `DictationView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mình hay ôn đi ôn lại 3 bài giao tiếp để tập phát âm mỗi tuần, nhưng không có nút ghim/yêu thích để đẩy 3 bài đó lên đầu, lần nào vào cũng phải tìm lại giữa 18+ bài.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm biểu tượng trái tim/ghim trên thẻ bài và tab lọc nhanh `Đang học / Đã ghim` ngay đầu `DictationView`. Đo bằng giảm thời gian tìm lại bài quen thuộc xuống < 2 giây.

---

### U110 — Đinh Quang Vinh (Sinh viên Bách Khoa HN thích Hardcore Dictation & Anki Subs2SRS)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U110` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 4 Kỹ thuật Điện tử – Viễn thông, ĐH Bách Khoa Hà Nội (HUST) · TOEIC 820 (mục tiêu 920+)
   - **Thiết bị & Bối cảnh thật:** Laptop ThinkPad dual-boot Linux / Windows 11, trình duyệt Chrome; từng dùng bộ công cụ **Anki + Subs2SRS** và **TedICT** để cày nghe chép thuần túy không nhìn gợi ý số từ.
   - **Mục tiêu & Nỗi đau chính:** Cần luyện nghe chép "mù hoàn toàn" (Hardcore/Blind mode) — không cho biết câu có mấy từ, từ dài bao nhiêu chữ — để ép tai nghe thật 100%, rồi đẩy câu nghe khó kèm đoạn audio cắt sẵn sang Flashcard FSRS ôn theo lịch lặp lại ngắt quãng.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào Tab `Nghe video` → mở `After Watching This, Your Brain Will Not Be the Same` (Lara Boyd · C1 · 151 câu) → dùng chế độ `Gõ full` (`DictationTypingArea`) → nhận ra độ rộng từng ô `<input>` (`widthCh = slot.token.clean.length + 1.4`) và số lượng ô trống **lộ luôn câu có chính xác mấy từ và từng từ ngắn/dài cỡ nào** (VD thấy ô rộng 16ch là đoán ngay ra `neuroplasticity`, thấy 2 ô ngắn 3ch là đoán ngay `in a` hay `to be` mà không cần nghe thật!) → bấm lưu 5 từ vào FSRS qua `WordLookupPopover` → sang Tab `Từ vựng` (`FlashcardView`) mở chế độ `Chỉ nghe Audio` thấy thẻ chỉ phát TTS đơn từ chứ không phát đoạn audio thật từ bài TED vừa cắt.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Kiến trúc nối thẳng từ `DictationPlayerStudio` sang hệ thống thẻ nhớ `FSRS v5` tiết kiệm được 80% công sức cài đặt rườm rà so với Subs2SRS + Anki.
     2. `evaluatePerWordDictation` và `diffDictation` xử lý dấu nháy đơn (`dont` == `don't`), dấu gạch nối (`well known` == `well-known`) rất thông minh, đúng kiểu dân kỹ thuật viết.
     3. Có `CommandPalette` (`Ctrl+K`) tìm nhanh bài nghe hoặc từ vựng xuyên app cực tiện cho power user.
   - **Câu nói cửa miệng:** *"Chế độ 'Gõ full' hiện sẵn số ô với độ dài từng từ thế này vẫn hơi 'nương tay' quá, nhìn cái ô dài ngoằng là đoán ra từ rồi chứ chưa ép tai nghe mù 100% như TedICT!"*
   - **Điểm hài lòng:** `7.5/10` · **Xác suất quay lại:** `82%` · **Xác suất trả tiền:** `45%` (rất ủng hộ sản phẩm Việt làm bài bản, sẵn sàng trả 149k/năm nếu có Hardcore Blind Mode và thẻ FSRS lưu câu kèm mốc giây audio).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Chế độ `Gõ full` trong `DictationTypingArea.tsx` (dòng 447–586, hiển thị số ô & `widthCh` đúng bằng độ dài đáp án).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Với người học trình độ B2–C1 (750–900+), việc hiện sẵn đúng số ô và độ dài từng từ là một dạng "gợi ý ngầm" làm giảm độ khó đáng mong muốn (desirable difficulty): não có xu hướng đoán độ dài chữ thay vì giải mã âm thanh thuần túy (đặc biệt dễ đoán các từ ngắn `a/an/the/of/to` khi thấy khe hở 3ch).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung công tắc `Chế độ Mù hoàn toàn (Hardcore)` ngay trên thanh `Gõ full` — chuyển thành 1 ô `<textarea>` duy nhất không lộ số từ hay độ dài từ, gõ xong bấm `Enter` mới chạy `diffDictation` (hàm đã có sẵn trong `dictation-engine.ts`!) tô xanh/đỏ ký tự sai. Đo bằng ≥ 35% học viên nhóm 750+ bật chế độ Hardcore và nâng độ chính xác nghe chép không gợi ý sau 3 tuần.
   2. **Vị trí/Tính năng cụ thể:** Lưu từ từ `DictationPlayerStudio` sang `FlashcardView` (`WordLookupPopover` dòng 1071–1077 có truyền `sourceVideoId` nhưng chưa lưu `startSec/endSec`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `WordLookupPopover` mới lưu `contextSentence` dạng chữ và `sourceVideoId`, chưa lưu `segmentStartSec` / `segmentEndSec`. Khi ôn lại trong `FlashcardView`, người học chỉ nghe máy đọc TTS đơn điệu chứ không nghe lại được chính giọng thật của diễn giả lúc mình gặp từ đó (bản chất cực mạnh của Sentence Mining / Subs2SRS).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lưu kèm `sourceStartSec` và `sourceEndSec` vào bản ghi từ vựng FSRS; trong `FlashcardView` hiện nút nhỏ `Nghe lại đoạn video gốc (3s)` mở mini-player/link nhảy thẳng đúng giây đó. Đo bằng tăng tỷ lệ nhớ dài hạn (retention rate FSRS ngày 14) của từ lưu từ video thêm ≥ 15%.
   3. **Vị trí/Tính năng cụ thể:** Cơ chế tự động gom các câu chép sai nhiều vào chế độ **Ôn lại câu khó của bài (Hard Sentences Drill)**.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong 1 bài TED 150 câu, khoảng 120 câu mình nghe phát ra ngay, chỉ vấp sâu ở khoảng 25–30 câu có cấu trúc lạ hoặc nói nuốt âm rất nhanh. Hiện không có nút nào lọc riêng 25 câu từng sai/dùng gợi ý để chép lại 1 lượt cho nhuần nhuyễn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lưu điểm `accuracy` theo từng `segmentId` (hiện chỉ lưu `completedSegmentIds` mảng ID!) và thêm bộ lọc `Chỉ luyện câu < 85% / từng xin gợi ý` ngay trong `TranscriptOutlineDrawer`. Đo bằng ≥ 45% học viên ôn lại đúng nhóm câu vấp trong vòng 48 giờ.
   4. **Vị trí/Tính năng cụ thể:** Xử lý từ ghép có dấu gạch nối & từ viết tắt trong `DictationPlayerStudio.tsx` (`Gõ full` tách từng ô).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong `diffDictation` có hỗ trợ gõ `well known` khớp `well-known`, nhưng ở chế độ `Gõ full` hiện tại (`evaluatePerWordDictation` dùng `tokenizeSentence`), `well-known` là **1 ô duy nhất** — người dùng gõ `well` rồi bấm `Space` sẽ bị nhảy luôn sang ô kế tiếp thay vì gộp vào từ `well-known`, thành ra bị đỏ cả 2 ô!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nếu ô hiện tại chứa dấu gạch nối (`slot.token.clean.includes('-')`), hiển thị gợi ý mảnh `-` ở giữa ô hoặc tự động nối `well` + `known` nếu người dùng gõ cách nhau. Đo bằng 0 lỗi kẹt từ ghép gạch nối trong chế độ `Gõ full`.
   5. **Vị trí/Tính năng cụ thể:** Thống kê tốc độ gõ & tổng số từ đã nghe chép (WPM / Total Words Dictated) trong tuần.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dân kỹ thuật rất thích nhìn số liệu tiến bộ định lượng (tuần này đã nghe chép được bao nhiêu phút âm thanh thật, bao nhiêu từ đúng ngay lượt đầu), hiện tại app chỉ hiện số câu hoàn thành từng bài riêng lẻ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ghi nhận tổng số từ nghe chép đúng & tỷ lệ đúng lượt đầu (First-Try Accuracy %) theo ngày/tuần để hiển thị trên Tab `Tiến độ`. Đo bằng tăng chuỗi ngày duy trì (streak) luyện nghe ở nhóm sinh viên kỹ thuật lên ≥ 14 ngày liên tục.

---

### U111 — Tạ Ngọc Ánh (Sinh viên Sư phạm soi nhãn `IELTS` bị rò rỉ trong Tab `Nghe video`)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U111` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 3 Sư phạm Tiếng Anh, ĐH Vinh (Nghệ An) · IELTS 6.0 / TOEIC 710, rất để ý sự nhất quán học thuật & câu chữ sư phạm
   - **Thiết bị & Bối cảnh thật:** Laptop Asus ZenBook Windows 11, trình duyệt Chrome, bật Unikey Telex; mạng WiFi nhà trọ gần trường ĐH Vinh. Đang tìm một nền tảng sạch để vừa tự luyện nghe vừa giới thiệu cho nhóm học sinh dạy kèm TOEIC.
   - **Mục tiêu & Nỗi đau chính:** Cần sản phẩm nhất quán, rõ ràng giữa TOEIC và IELTS để không làm học sinh mới bối rối khi tìm bài luyện nghe theo đúng kỳ thi mình đang ôn.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào Tab `Luyện đề` thấy toàn bộ đề là TOEIC (đúng định vị Wave 1 TOEIC-First) → chuyển sang Tab `Nghe video` (`DictationView`) → thấy chip danh mục cuối cùng vẫn ghi rõ **`Bài tự tạo & IELTS Audio`** (`DICTATION_CATEGORY_LABELS.custom`), mở bài `Steve Jobs' 2005 Stanford` nằm dưới nhóm `category: 'ielts'` (`Diễn thuyết & Học thuật`), và khi thử nạp 1 file MP3 luyện nghe TOEIC Part 1 thì tiêu đề trong phòng nghe lại ghi **`Audio IELTS / MP3 · Câu 1/12`** → sang Tab `Từ vựng` (`VocabDeckLibrary`) cũng thấy còn nguyên 8 bộ từ gắn mác `IELTS`!
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Nhãn mô tả từng bài trong `CURATED_LESSONS_META` viết bằng tiếng Việt rất có tâm, đọc 2 dòng là biết ngay nội dung và lợi ích của bài nói.
     2. Chế độ `Điền khuyết` tự lọc bỏ `STOP_WORDS` (`a, the, is, to, of...`) để tập trung che các từ nội dung (content words) dài ≥ 4 chữ cái — rất chuẩn phương pháp sư phạm Listening!
     3. Cột phải `TranscriptOutlineDrawer` che sẵn nội dung câu chưa hoàn thành (không làm lộ chữ câu sau khi nhìn liếc sang phải) giúp đảm bảo kỷ luật tự học.
   - **Câu nói cửa miệng:** *"Ngoài trang giới thiệu với Phòng thi thì bảo tập trung 100% TOEIC, mà vào mục Nghe video lại ghi 'Bài tự tạo & IELTS Audio', nạp file TOEIC lên nó cũng đóng dấu 'Audio IELTS' luôn, hơi lộn xộn thiệt đó!"*
   - **Điểm hài lòng:** `6.5/10` · **Xác suất quay lại:** `70%` · **Xác suất trả tiền:** `30%` (muốn app dọn sạch nhãn lệch pha và bổ sung bài nghe đúng giáo trình TOEIC rồi mới giới thiệu học trò mua gói Tự Học).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Nhãn chữ `IELTS` còn sót trong `src/lib/dictation-recommendations.ts` (`custom: 'Bài tự tạo & IELTS Audio'`), `src/components/dictation/studio/DictationHeaderBar.tsx` (dòng 441 `Audio IELTS / MP3`), và `src/components/dictation/AudioUploadModal.tsx` (dòng 122 `category: 'ielts'`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở bản Wave 1 thương mại (`NEXT_PUBLIC_SHOW_IELTS=false`), học viên đăng ký ôn TOEIC nhưng lại gặp liên tiếp chữ `IELTS` ngay trong Tab `Nghe video` và khi nạp file MP3 TOEIC của chính họ, gây cảm giác sản phẩm còn dang dở, thiếu đồng bộ thông điệp.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bọc toàn bộ chuỗi nhãn trong `DictationView`, `dictation-recommendations.ts` và `DictationHeaderBar.tsx` bằng cờ `SHOW_IELTS_TRACK` (đổi thành `Bài tự tạo & MP3` và `Audio MP3 cá nhân`), đồng thời đổi `category` của `AudioUploadModal` sang `'custom'`. Đo bằng kiểm tra tự động `grep` trả về `0` chuỗi "IELTS" hiển thị ở UI khi `SHOW_IELTS_TRACK=false`.
   2. **Vị trí/Tính năng cụ thể:** Mục `Diễn thuyết & Học thuật` (`category: 'ielts'`) trong `CURATED_LESSONS_META`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nhóm này chỉ có duy nhất 1 bài (`Steve Jobs`), trong khi 11 bài TED cũng mang tính diễn thuyết rất gần nhau; tách 1 mục chỉ chứa 1 bài làm hàng chip danh mục bị loãng và dư thừa.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đổi mã `category` thành `'speech'` hoặc gom vào `'ted'` (`TED & Diễn thuyết`), đồng thời dành hẳn 1 slot danh mục nổi bật đầu tiên cho `TOEIC Công sở` (`toeic`). Đo bằng tăng độ cân bằng phân bố bài giữa các chip danh mục (mỗi chip ≥ 4 bài).
   3. **Vị trí/Tính năng cụ thể:** Tiêu chuẩn chọn từ che trong `selectBlankIndices` (`src/lib/dictation-engine.ts` dòng 217–256) ở chế độ `Điền khuyết`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Vì `STOP_WORDS` chặn sạch các từ chức năng ngắn (`in, on, at, for, to, of, by, was, were`), người học chỉ luyện nghe được từ vựng nội dung mà **không bao giờ luyện nghe được giới từ, trợ động từ và thì (weak forms)** — vốn là thứ học sinh Việt Nam hay nghe sót nhất trong câu tiếng Anh tự nhiên!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm 2 preset sư phạm cho `Điền khuyết`: `Từ khóa chính (mặc định)` và `Âm yếu & Giới từ / Động từ (Weak Forms)` để luyện bắt chính xác những từ bản xứ hay đọc lướt. Đo bằng cải thiện điểm nghe bắt giới từ/thì của nhóm B1 tăng ≥ 18% sau 4 tuần.
   4. **Vị trí/Tính năng cụ thể:** Phần giải thích điểm ngữ pháp/từ vựng trọng tâm của câu trong `InlineTeacherCoachButton` (`mode="dictation_coach"`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi chép xong câu, nút Cô My mới chỉ giải thích khi mình chủ động bấm gọi (và tốn lượt AI); với 18 bài biên tập sẵn, hoàn toàn chưa có ghi chú tĩnh (miễn phí 0đ) về 1–2 cụm từ đắt giá hay bẫy nối âm của câu đó.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nạp sẵn ghi chú tĩnh `linkingNoteVi` / `keyPhrase` cho tối thiểu 5 bài nhập môn biên tập sẵn (như cách lời giải tĩnh 1.000 câu TOEIC) để người học Free cũng thấy ngay chất lượng sư phạm mà không tốn quota AI. Đo bằng tăng tỷ lệ học viên đọc hết ghi chú câu lên ≥ 65%.
   5. **Vị trí/Tính năng cụ thể:** Thanh tìm kiếm trong `DictationView.tsx` (`data-testid="dictation-search-input"`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Placeholder ghi `(TED, Stress, Jobs, Habits...)` nhưng khi mình gõ tiếng Việt như `"sức khỏe"`, `"trì hoãn"`, `"hạnh phúc"` hoặc gõ `"thuyết trình"` thì có bài ra có bài không (vì chỉ lọc khớp chuỗi tuyệt đối trên `title/channel/description`, không bỏ dấu tiếng Việt!).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chuẩn hóa tìm kiếm không phân biệt dấu tiếng Việt (dùng luôn hàm `stripVietnameseToAscii` có sẵn trong `vietnamese-ime-guard.ts`!) và hỗ trợ tìm theo thẻ chủ đề (`topicTags`). Đo bằng giảm tỷ lệ tìm kiếm ra 0 kết quả (`empty search rate`) xuống < 5%.

---

### U112 — Lâm Quốc Trung (Sinh viên dùng iPad Air không bàn phím rời bị ép vào `Gõ full`)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U112` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 2 Kiến trúc, ĐH Tôn Đức Thắng (TP.HCM) · TOEIC 540 (mục tiêu 650+)
   - **Thiết bị & Bối cảnh thật:** **iPad Air 10.9" (viewport `820×1180` dọc / `1180×820` ngang)**, trình duyệt **Safari**, **KHÔNG dùng bàn phím rời** (chỉ chạm cảm ứng + Apple Pencil); học buổi tối ở ký túc xá Quận 7.
   - **Mục tiêu & Nỗi đau chính:** Cầm iPad nằm hoặc ngồi bàn vẽ học cho rộng mắt hơn điện thoại, nhưng nhiều web chỉ check chiều rộng màn hình `>= 768px` rồi tưởng iPad là Laptop có bàn phím vật lý!
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở Tab `Nghe video` trên iPad Air đặt dọc (`width = 820px`) → chọn `What Makes a Good Life?` (116 câu) → do `DictationPlayerStudio.tsx` dòng 71 viết cứng `window.innerWidth >= 768 ? 'full' : 'tap'`, iPad tự rơi thẳng vào chế độ **`Gõ full`** dù không có bàn phím rời → bấm vào ô từ đầu tiên thì bàn phím ảo iPadOS khổng lồ bật lên chiếm gọn 42% màn hình, che mất nút `Câu tiếp`, che dòng `Phím tắt: Tab...` (vô nghĩa trên iPad cảm ứng!) và che luôn cả thanh nổi Mobile (`lg:hidden` bị ẩn ở ngang `1180px`!) → phải tự bấm chuyển tay sang `Chạm từ` mỗi lần đổi bài.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Bố cục 2 cột (Video + Khu gõ bên trái, Danh sách câu bên phải) trên iPad xoay ngang hiển thị rất sang và thoáng, giống app iPad chính chủ.
     2. Chữ font serif (`font-serif-display`) trên màn hình Retina của iPad đọc cực kỳ sắc nét và dịu mắt.
     3. Chế độ `Chạm từ` trên màn hình iPad rộng rãi bấm ghép chip cực nhanh, không bị chật chội như trên điện thoại.
   - **Câu nói cửa miệng:** *"iPad không có bàn phím rời mà mở bài nào nó cũng ép vô 'Gõ full', gõ cảm ứng cả câu 20 chữ mỏi nhừ tay, bên dưới còn hiện dòng 'Nhấn phím Tab để nghe lại' — iPad làm gì có phím Tab!"*
   - **Điểm hài lòng:** `7.0/10` · **Xác suất quay lại:** `75%` · **Xác suất trả tiền:** `40%` (sẵn sàng mua Tự Học 149k/năm nếu hỗ trợ chuẩn cảm ứng cho iPad).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Logic chọn chế độ mặc định (`DictationPlayerStudio.tsx` dòng 70–72: `window.innerWidth >= 768 ? 'full' : 'tap'`) & dòng gợi ý phím tắt (`DictationTypingArea.tsx` dòng 927: `hidden md:block`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Việc phân biệt Desktop vs Mobile chỉ bằng `innerWidth >= 768` hoàn toàn sai với **iPad / Tablet Android** (vốn có chiều rộng 768–1180px nhưng nhập liệu bằng màn hình cảm ứng `pointer: coarse`!). Kết quả là người dùng iPad bị ép vào `Gõ full` và nhìn thấy hàng loạt hướng dẫn phím `Tab / Alt+←/→` vô dụng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Phát hiện thiết bị cảm ứng bằng `window.matchMedia('(pointer: coarse)').matches`: nếu là tablet cảm ứng (chưa nối bàn phím vật lý), mặc định mở `Điền khuyết` hoặc `Chạm từ`, ẩn dòng hướng dẫn phím tắt bàn phím, và lưu lựa chọn chế độ cuối cùng của người dùng. Đo bằng giảm ≥ 75% lượt người dùng iPad phải đổi mode thủ công ngay giây đầu mở bài.
   2. **Vị trí/Tính năng cụ thể:** Thanh nổi `Mobile Floating Quick-Replay Pill` trên iPad xoay ngang (`lg:hidden` ẩn ở `>= 1024px`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi xoay ngang iPad Air (`1180px`), thanh nổi `-2s / Nghe lại / Gợi ý` biến mất vì bị ẩn từ breakpoint `lg` (1024px), trong khi người dùng cảm ứng vẫn cần nút nghe lại lớn gần ngón tay cái chứ không có phím `Tab`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị thanh quick-replay gọn gàng bất cứ khi nào thiết bị là cảm ứng (`pointer: coarse`) và người dùng cuộn qua khỏi player, bất kể màn hình xoay dọc hay ngang. Đo bằng giảm thời gian thao tác tua/nghe lại trên iPad xuống < 0,8 giây/lần.
   3. **Vị trí/Tính năng cụ thể:** Tương tác Apple Pencil / Scribble & bôi chọn chữ trong câu đã hoàn thành trên iPad Safari.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi dùng Apple Pencil viết tay (iPadOS Scribble) vào ô `Điền khuyết` nhỏ (`width: 6ch`), diện tích ô quá hẹp khiến iPadOS khó nhận diện nét chữ viết tay và hay nhận nhầm sang bấm vào từ bên cạnh mở `WordLookupPopover`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tăng chiều rộng tối thiểu ô input `Điền khuyết` trên thiết bị cảm ứng thêm `+2ch` (`minWidth: 7ch`) và khoảng cách `gap-x-2.5` để bấm ngón tay / Apple Pencil không chạm nhầm từ kế bên. Đo bằng giảm tỷ lệ mở nhầm popup tra từ trên iPad xuống < 2%.
   4. **Vị trí/Tính năng cụ thể:** Tỷ lệ chiều cao khung video 16:9 trên iPad đặt dọc (`DictationHeaderBar.tsx` dòng 473).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở iPad đặt dọc (`820×1180`), video 16:9 trải hết chiều ngang chiếm tới **440px chiều cao**, cộng thêm Header và Part Navigator là hết 60% màn hình — đẩy hẳn khu vực `Gõ full` / `Chạm từ` xuống sát đáy nơi bàn phím ảo chuẩn bị bật lên!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Giới hạn `max-h-[260px]` (hoặc `max-w-xl mx-auto`) cho khung video khi viewport ở dạng tablet đặt dọc (`md` mà chưa tới `lg`), giữ luôn cả Video + Khu chép + Action Row trong đúng 1 khung nhìn không cần cuộn. Đo bằng 100% khung chép nằm trên nếp gấp (above the fold) trên iPad dọc.
   5. **Vị trí/Tính năng cụ thể:** Tải trước (prefetch) file phụ đề curated khi rê/lướt danh sách trên iPad.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mở mỗi bài trong 18 bài biên tập sẵn đều phải qua 1 màn hình trắng xoay `Đang tải 176 câu phụ đề...` trong 0,5–1 giây rồi mới dựng `DictationPlayerStudio` (dynamic import), tạo cảm giác hơi khựng hai nhịp.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Kích hoạt preload chunk `DictationPlayerStudio` ngay khi vào Tab `Nghe video` (`onMouseEnter`/`onTouchStart` thẻ bài) và cache file JSON nhẹ trong Service Worker/memory. Đo bằng giảm thời gian từ lúc chạm thẻ bài đến lúc sẵn sàng nghe xuống < 250ms.

---

### U113 — Chế Thị Kim Ngân (Sinh viên Xã hội & Nhân văn gặp video YouTube chặn nhúng `150/153`)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U113` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 3 Quan hệ Quốc tế, ĐH Khoa học Xã hội & Nhân văn – ĐHQG TP.HCM · IELTS 6.5 (luyện nghe tin tức thời sự & phỏng vấn chính sách)
   - **Thiết bị & Bối cảnh thật:** **MacBook Air M2**, cài **WordNest Desktop (Electron)** và thỉnh thoảng dùng Chrome; WiFi chung cư gần Thủ Đức.
   - **Mục tiêu & Nỗi đau chính:** Rất hay dán các link tin tức (BBC, CNN, VOA, bản tin nhạc phim/phỏng vấn Hollywood) vào WordNest để luyện nghe chép, nhưng cực kỳ hay gặp tình trạng bóc phụ đề xong xuôi hết rồi tới lúc mở bài thì YouTube báo lỗi `150/153: Chủ kênh tắt phát nhúng ngoài YouTube`!
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở WordNest Desktop → vào Tab `Nghe video` → dán link 1 bài phỏng vấn BBC & 1 MV bản quyền → đợi thanh tiến trình bóc xong 62 câu mất 18 giây (lại mất luôn 1/5 slot Free!) → vừa vào phòng nghe `DictationPlayerStudio` thì khung video đen ngòm hiện cảnh báo `Chủ kênh tắt phát nhúng ngoài YouTube (mã lỗi 150)` (`useYouTubeDictationPlayer.ts` dòng 52–60) → chỉ còn 2 lựa chọn là mở tab YouTube ngoài (mất hoàn toàn khả năng tự dừng từng câu!) hoặc bấm `Nghe bằng giọng đọc TTS` nghe giọng máy khô khan.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Màn hình báo lỗi `classifyYouTubePlayerError` giải thích rất rõ nguyên nhân từng mã lỗi `100 / 150 / 153` bằng tiếng Việt lịch sự thay vì để khung xám báo lỗi tiếng Anh khó hiểu của YouTube.
     2. Chế độ `compactVideo` khi gặp lỗi vẫn hiện banner gọn nhắc có thể mở trên YouTube hoặc thử tải lại.
     3. Kho 11 bài TED Talks có sẵn chạy nhúng 100% mượt mà không bị lỗi bản quyền chặn nhúng.
   - **Câu nói cửa miệng:** *"Đợi 20 giây bóc phụ đề xong xuôi, tốn luôn 1 lượt trong 5 bài miễn phí, tới lúc vô học thì hiện lỗi 150 chủ kênh không cho nhúng — sao app không kiểm tra trước khi bóc luôn cho đỡ mất công!"*
   - **Điểm hài lòng:** `7.5/10` · **Xác suất quay lại:** `79%` · **Xác suất trả tiền:** `45%` (thích nền tảng, sẽ nâng cấp nếu có kho nguồn YouTube gợi ý "đảm bảo nhúng được" + cảnh báo sớm video chặn nhúng).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Luồng kiểm tra trước khi tạo bài YouTube (`handleLoadYoutubeUrl`, `DictationView.tsx` & `/api/youtube/transcript`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện tại API bóc phụ đề không kiểm tra cờ `playableInEmbed` (hoặc trạng thái embeddable từ YouTube oEmbed/metadata) trước khi chạy bóc phụ đề và cộng vào danh sách `customLessons`. Người dùng mất thời gian chờ, mất luôn 1 slot Free, rồi mới vỡ lẽ không phát được video.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Kiểm tra `embeddable` ngay bước đầu (1–2 giây) ở `/api/youtube/transcript`: nếu chủ kênh chặn nhúng, cảnh báo ngay trước khi lưu (*"Video này chủ kênh tắt phát nhúng — bạn có muốn dùng giọng đọc AI chuẩn thay thế hoặc chọn video khác?"*) và không trừ slot Free nếu người dùng hủy. Đo bằng giảm ≥ 85% số bài custom gặp lỗi `150/153` sau khi tạo.
   2. **Vị trí/Tính năng cụ thể:** Chất lượng giọng đọc dự phòng khi YouTube lỗi (`onSpeakCurrentSegmentTts` dòng 973 `DictationPlayerStudio.tsx` gọi `speakEnglish` trình duyệt).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên bản Electron macOS/Windows, `speakEnglish` dùng giọng TTS mặc định của hệ điều hành khá cứng và ngắt nghỉ vô cảm; trong khi WordNest đã có sẵn hạ tầng `/api/tts` (Edge Neural Voices cực tự nhiên kiểu người thật US/UK!).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nâng cấp nút `Nghe bằng giọng đọc AI chuẩn` khi video bị chặn nhúng sử dụng `/api/tts` (Neural voice chọn được giọng Nam/Nữ US/UK), giúp bài học vẫn chất lượng cao ngay cả khi YouTube tắt nhúng. Đo bằng tăng tỷ lệ học viên tiếp tục học hết bài lỗi nhúng từ < 10% lên ≥ 50%.
   3. **Vị trí/Tính năng cụ thể:** Danh sách kênh YouTube gợi ý "Đảm bảo có phụ đề chuẩn & nhúng mượt" ngay cạnh ô dán link trong `DictationView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nhiều sinh viên muốn tự tìm video dán vào nhưng không biết kênh nào cho phép nhúng và có phụ đề thủ công chuẩn (dán nhầm kênh tin tức hay MV bản quyền dính lỗi 150 liên tục).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm 1 dòng gợi ý gọn dưới ô dán link (`Gợi ý kênh chuẩn: TED-Ed · BBC Learning English · Kurzgesagt · VOA Learning English`) có thể bấm mở nhanh tìm kiếm YouTube an toàn. Đo bằng tăng tỷ lệ dán link YouTube thành công lần đầu lên ≥ 90%.
   4. **Vị trí/Tính năng cụ thể:** Khả năng đồng bộ `customLessons` khi người dùng chuyển giữa Chrome Web và Electron Desktop.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mình dán 3 link YouTube trên Chrome Web ở trường, tối về mở Electron Desktop cùng tài khoản phải chờ tải lại hoặc gặp video bị chặn nhúng riêng trên origin `http://127.0.0.1` của Electron (lỗi `153` hay xảy ra trên localhost/file origin khi thiếu Referer chuẩn!).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đảm bảo iframe YouTube trên bản Electron Desktop luôn thiết lập `origin` & `widget_referrer` hợp lệ (không để null origin gây lỗi 153 oan) và kiểm thử định kỳ 18 bài sẵn trên bản build Electron. Đo bằng giảm 100% lỗi `153` giả trên Electron Desktop.
   5. **Vị trí/Tính năng cụ thể:** Phản hồi phân biệt bài có phụ đề người thật viết vs phụ đề AI tự động (ASR) của YouTube.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi dán link YouTube, toast chỉ báo *"Đã bóc trọn bộ 84 câu Full Video!"* mà không báo cho người học biết đó là phụ đề thủ công chuẩn chấm phẩy hay phụ đề ASR tự động (hay sai chính tả, không có dấu câu), đến khi chép gặp câu 12 bị sai chính tả mới bực mình.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn nhãn rõ nguồn phụ đề trên thanh đầu bài (`Phụ đề chuẩn` màu xanh vs `Phụ đề tự động YouTube — khuyên dùng AI nghe lại` màu vàng). Đo bằng tăng chủ động dùng `AI nghe lại` đúng lúc và giảm 60% bức xúc do sub tự động sai.

---

### U114 — Dương Thế Anh (Sinh viên Xây dựng gõ `Gõ full` trên Android + Laban Key)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U114` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 3 Kỹ thuật Xây dựng, ĐH Xây dựng Hà Nội (HUCE) · TOEIC 470 (cần 550 ra trường)
   - **Thiết bị & Bối cảnh thật:** Điện thoại **Xiaomi Redmi Note 11 (Android)**, Chrome, dùng bàn phím **Laban Key (bật Telex tiếng Việt)**; không có máy tính riêng nên mọi việc luyện nghe chép đều làm trên điện thoại lúc tối ở phòng trọ Giải Phóng.
   - **Mục tiêu & Nỗi đau chính:** Chế độ `Chạm từ` hơi dễ nên muốn tự thử thách chuyển sang `Điền khuyết` và `Gõ full` trên điện thoại để luyện nhớ mặt chữ chính tả, nhưng gõ bằng bàn phím Laban Key trên Android gặp đủ kiểu nhảy chữ khó chịu.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở Tab `Nghe video` trên Redmi Chrome → chọn `Grit` (64 câu) → chuyển từ `Chạm từ` sang `Gõ full` → bật sẵn `EN Auto · Bỏ qua Unikey ✓` → dùng Laban Key gõ từ `"passion"`, `"world"`, `"first"` → do Laban Key trên Android gửi cả chuỗi tổ hợp `composition` (gạch chân cả từ đang gõ, kèm gợi ý sửa chính tả) khiến `recoverEnglishFromVietnameseIme` can thiệp giữa chừng làm từ bị nhân đôi chữ (`passssion`) hoặc con trỏ nhảy ngược về giữa từ! → chuyển sang tắt `EN Auto` nhưng mỗi lần qua bài mới nó lại tự bật lại!
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Có đủ 3 cấp độ `Chạm từ → Điền khuyết → Gõ full` ngay trên điện thoại giúp mình nâng độ khó dần mà không bị chán.
     2. Ô nhập liệu `Gõ full` tô màu rõ ràng: đang gõ đúng tiền tố thì màu nhấn (`partial`), sai thì đỏ (`wrong`), đúng hẳn thì chuyển xanh lá (`correct`).
     3. Giao diện Mobile không bị tràn ngang (`overflowX: 0px`), vuốt lên xuống nhẹ máy trên con Redmi tầm trung.
   - **Câu nói cửa miệng:** *"Trên điện thoại dùng Laban Key gõ chế độ 'Gõ full' chữ nó cứ nhảy đôi thành 'passsion' với 'worrld' ức chế lắm, tắt cái nút EN Auto đi thì qua bài sau nó lại tự bật lại!"*
   - **Điểm hài lòng:** `6.0/10` · **Xác suất quay lại:** `62%` (chủ yếu phải lùi về dùng `Chạm từ` cho đỡ lỗi gõ) · **Xác suất trả tiền:** `20%` (chỉ mua nếu gõ tiếng Anh trên điện thoại Android mượt mà không bị lỗi nhảy chữ).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Tương tác giữa `vietnamese-ime-guard.ts` và bàn phím Android IME (`Laban Key` / `Gboard`) trong `DictationPlayerStudio.tsx` (`handleFullWordChange` & `handleBlankInputChange`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên Android Chrome, mọi ký tự từ Laban Key/Gboard đi qua chế độ **IME Composition** với `e.key === 'Unidentified'` (keycode 229) và gửi toàn bộ token thay vì từng ký tự rời; chạy `recoverEnglishFromVietnameseIme` + `setSelectionRange` ngay trong sự kiện `onChange` lúc đang compose gây xung đột nghiêm trọng với bộ đệm bàn phím Android (nhân đôi chữ, kẹt con trỏ).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trên Mobile Android, mặc định đặt `imeGuardEnabled = false` (vì chuyển ngôn ngữ trên Laban Key/Gboard chỉ cần vuốt phím Space 0,2 giây!) hoặc chỉ chạy `recoverEnglishFromVietnameseIme` tại `onCompositionEnd` (không can thiệp `setSelectionRange` lúc `isComposing === true`), đồng thời lưu bền vững trạng thái bật/tắt `EN Auto`. Đo bằng 0 lỗi nhân đôi ký tự khi gõ 100 từ liên tục bằng Laban Key & Gboard trên Android Chrome.
   2. **Vị trí/Tính năng cụ thể:** Chiều cao & cách nhập của chế độ `Gõ full` trên màn hình điện thoại nhỏ (`390px`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi 1 câu có 15–18 từ ở `Gõ full`, việc render 18 thẻ `<input>` riêng rẽ nằm dàn hàng trên màn hình 390px khiến điện thoại Android phải chuyển focus giữa 18 input khác nhau — mỗi lần chuyển `<input>` trình duyệt Android giật nhẹ màn hình và chớp lại thanh gợi ý bàn phím.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trên Mobile, chế độ `Gõ full` nên dùng **1 ô nhập duy nhất gắn liền phía dưới** (nhập tự nhiên cả câu rồi hiển thị real-time xanh/đỏ lên khung từ phía trên bằng `diffDictation`) để tuyệt đối không bao giờ phải nhảy focus giữa 18 `<input>` gây giật bàn phím Android! Đo bằng tăng tốc độ gõ `Gõ full` trên Android thêm ≥ 45% và 0 lần giật bàn phím.
   3. **Vị trí/Tính năng cụ thể:** Chế độ tắt `autoCorrect / autoCapitalize` trên Android (`DictationTypingArea.tsx` dòng 561–564).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dù thẻ `<input>` đã đặt `autoComplete="off" autoCorrect="off" spellCheck={false}`, trên Android Chrome nhiều bàn phím bên thứ 3 vẫn giữ thanh gợi ý dự đoán từ tiếng Việt (làm lộ hoặc sửa sai từ tiếng Anh thành tiếng Việt); cần gợi ý nhanh 1 dòng cho người dùng Android vuốt Space chuyển sang EN khi vào chế độ gõ lần đầu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị mẹo nhỏ 1 lần (dismissible) trên Mobile khi bật `Gõ full` / `Điền khuyết`: *"Mẹo: Vuốt phím Space trên Laban Key/Gboard sang tiếng Anh (EN) để gõ siêu mượt!"*. Đo bằng giảm ≥ 65% lỗi gõ tiếng Việt nhầm trên Android.
   4. **Vị trí/Tính năng cụ thể:** Gợi ý 1 chạm cho 1 từ cụ thể trong `Gõ full` khi đang bí từ giữa câu.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi câu có 12 từ, mình nghe được từ 1–4 và 6–12 nhưng riêng từ số 5 nghe không nổi; bấm `Gợi ý` trên thanh nổi dưới đáy đôi khi focus đã rơi khỏi ô số 5 nên `handleHint` (dòng 712–717) lại gợi ý nhầm sang ô chưa xong đầu tiên ở vị trí khác!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ghi nhớ `lastFocusedSlotIdx` ngay cả khi bàn phím vừa hạ xuống lúc bấm nút `Gợi ý`, để `Gợi ý` luôn mở đúng từ người dùng vừa chạm vào. Đo bằng giảm 100% trường hợp gợi ý sai vị trí từ trên Mobile.
   5. **Vị trí/Tính năng cụ thể:** Nút `Đi chợ Tự lắp đề` chủ đề `Xây dựng & Kỹ thuật` kết hợp luyện nghe.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Bên `Đi chợ Tự lắp đề` có riêng chủ đề `Xây dựng & Kỹ thuật` (50 câu rất trúng ngành mình!), nhưng bên Tab `Nghe video` không có lấy 1 bài nghe chép nào về Kỹ thuật / Công trường / Văn phòng kỹ sư.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tạo ít nhất 2 bài nghe chép ngắn (2–3 phút) cho mỗi trong 6 chủ đề công sở đã có ở `custom-question-bank.ts` (gồm cả `Xây dựng & Kỹ thuật`) để học viên luyện đồng bộ từ vựng – ngữ pháp – nghe chép theo đúng chuyên ngành. Đo bằng tăng tỷ lệ học chéo giữa `Đi chợ` và `Nghe video` lên ≥ 45%.

---

### U115 — Kiều Minh Châu (Sinh viên Ngoại giao đòi hỏi Shadowing Echo Mode & Waveform ngữ điệu)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U115` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 3 Truyền thông Quốc tế, Học viện Ngoại giao (Hà Nội) · IELTS 7.0, đang luyện phong thái thuyết trình & phát âm chuẩn Mỹ/Anh để thi cuộc thi Hùng biện tiếng Anh sinh viên toàn quốc
   - **Thiết bị & Bối cảnh thật:** **MacBook Air M3**, Chrome, tai nghe Sony chống ồn; học buổi tối ở nhà tại Đống Đa, Hà Nội. Từng luyện Shadowing bằng **Audacity** (chồng 2 track sóng âm) và **ELSA Speak**.
   - **Mục tiêu & Nỗi đau chính:** Muốn luyện **Shadowing đúng nghĩa** (nói bám sát trễ 0,5 giây *song song* với giọng diễn giả — Echo/Simultaneous Shadowing — chứ không chỉ là Listen & Repeat), đồng thời nhìn trực quan nhịp cao độ/sóng âm để bắt chước ngữ điệu lên xuống.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở Tab `Nghe video` → mở bài `How to Speak So That People Want to Listen` (Julian Treasure) và `Do Schools Kill Creativity?` (Sir Ken Robinson) → mở `ShadowingPanel` → phát hiện quy trình 3 bước `1. Nghe mẫu → 2. Nói theo → 3. So sánh` thực chất là **Listen-and-Repeat** (nghe xong mới bấm ghi âm nói lại từ trí nhớ), không có chế độ vừa nghe tiếng mẫu trong tai nghe vừa bấm thu âm nhại theo thời gian thực → xem bảng điểm xanh/đỏ Web Speech API thấy chỉ chấm đúng/sai mặt chữ (`matchedCount/totalCount`) chứ không chấm ngữ điệu hay tốc độ nói.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Khả năng cắt đoạn câu gọn gàng theo mốc giây trên các bài TED kinh điển của Julian Treasure và Sir Ken Robinson giúp mình đỡ phải ngồi tự cắt file thủ công trong Audacity.
     2. Phản hồi chi tiết từ `Cô My chấm phát âm` + danh sách `fixPoints` có nhắc cụ thể chỗ nào nói hơi phẳng/thiếu nhấn nhá khá thông minh.
     3. Chế độ `Tập trung` (`focusMode`) trên MacBook M3 nhìn cực kỳ thẩm mỹ, tạo cảm hứng luyện nói hàng ngày.
   - **Câu nói cửa miệng:** *"Hiện tại bảng Shadowing đang là 'Nghe xong rồi lặp lại' chứ chưa có chế độ 'Nói nhại đuổi cùng lúc' khi đeo tai nghe, lại thiếu sóng âm so sánh độ dài-ngắn giữa mình với diễn giả!"*
   - **Điểm hài lòng:** `8.0/10` · **Xác suất quay lại:** `84%` · **Xác suất trả tiền:** `55%` (sẵn sàng mua gói Pro 59k/tháng hoặc 149k/3 tháng nếu nâng cấp Shadowing có Echo Mode + sóng âm so sánh tốc độ).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Chế độ **Shadowing song song (Simultaneous / Echo Mode)** trong `ShadowingPanel.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện tại `ShadowingPanel` chỉ phục vụ kiểu "Nghe mẫu xong → bấm Ghi âm → tự đọc lại" (Listen & Repeat). Kỹ thuật Shadowing đích thực (đặc biệt với sinh viên B2–C1 luyện thuyết trình/phiên dịch) yêu cầu **đeo tai nghe và nói đuổi ngay sau diễn giả 0,5 giây trong lúc âm thanh gốc đang chạy** để ép não bắt chước đúng nhịp thở và ngữ điệu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút gạt chế độ `Nghe rồi lặp` | `Nói nhại song song (đeo tai nghe)` ngay trong `ShadowingPanel`: khi bật chế độ song song, bấm `Ghi âm nói theo` sẽ tự phát âm thanh mẫu (giảm âm lượng mẫu còn 65% nếu muốn) đồng thời thu micro sạch giọng người học. Đo bằng ≥ 35% học viên B2–C1 sử dụng chế độ Nói nhại song song.
   2. **Vị trí/Tính năng cụ thể:** Biểu đồ sóng âm & chỉ số tốc độ nói so với bản xứ (`recordedDurationSec` vs `segmentDurationMs`) trong `ShadowingPanel.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện tại `ShadowingPanel` đã có sẵn cả 2 thông số `recordedDurationSec` và `segmentDurationMs` nhưng chỉ in mỗi số giây của người học (`3.8s`), bỏ phí hoàn toàn cơ hội so sánh tốc độ/nhịp thở trực quan với diễn giả.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị thanh so sánh nhịp trực quan (`Mẫu: 2.9s` vs `Bạn: 3.8s · Chậm hơn 31%`) kèm 2 dải sóng âm xếp chồng (waveform giọng mình + mốc nhịp) để người học điều chỉnh tốc độ nói cho khớp khít bản xứ. Đo bằng rút ngắn độ lệch thời lượng nói của học viên so với diễn giả xuống < 15% sau 10 buổi.
   3. **Vị trí/Tính năng cụ thể:** Đánh dấu ngữ điệu/nhấn trọng âm trực quan trên câu mục tiêu trong `ShadowingPanel.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi mở `ShadowingPanel`, câu mục tiêu không hiển thị lại ngay trong khung `ShadowingPanel` (mình phải ngước mắt lên khung đáp án phía trên rồi liếc xuống nút ghi âm phía dưới), và không có đánh dấu ngắt cụm hơi (`/`), từ nhấn trọng âm (in đậm) để tập đọc có hồn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị ngay câu mục tiêu cỡ lớn bên trong `ShadowingPanel` (có nút bật/tắt `Gợi ý ngắt nhịp & nhấn âm` từ AI hoặc rule content-word bolding) để mắt không phải đảo lên xuống giữa 2 khối. Đo bằng tăng độ trôi chảy (fluency score) khi Shadowing câu dài ≥ 15 từ.
   4. **Vị trí/Tính năng cụ thể:** Luyện tập `Shadowing` không bắt buộc phải bấm `Đáp án` trước.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nếu mình chỉ muốn vào bài Julian Treasure để luyện Shadowing 20 câu mà không cần chép chính tả, hiện tại câu chữ vẫn bị ẩn ở `Gõ full` nên mỗi khi sang câu mới mình lại phải bấm `Đáp án` → rồi mới thấy chữ để đọc theo trong `ShadowingPanel` (mất 20 lần click thừa!).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi công tắc `Shadowing` đang mở và người dùng chọn `Chế độ chuyên Shadowing`, tự động hiện sạch câu mẫu + Vietsub mờ nhẹ ngay khi chuyển câu mới, bỏ qua bước chép chữ. Đo bằng giảm 50% thao tác thừa cho nhóm chuyên luyện nói.
   5. **Vị trí/Tính năng cụ thể:** Nút tải xuống bản ghi âm của chính mình (`Download .webm/.mp3`) trong `ShadowingPanel.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên luyện thi hùng biện hay muốn tải bản thu câu hay nhất gửi cho bạn hoặc giáo viên nghe góp ý (hoặc lưu lại so sánh bản thân sau 1 tháng), nhưng hiện tại `activeRecordedUrl` chỉ cho nghe tại chỗ rồi bị hủy (`URL.revokeObjectURL`) ngay khi chuyển câu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm 1 icon nút nhỏ `Tải bản thu` cạnh nút `Nghe giọng mình`. Đo bằng ≥ 20% học viên luyện thuyết trình tải bản thu để lưu tiến bộ hoặc nộp bài cho CLB.

---

### U116 — Trần Thanh Tùng (Sinh viên Tài chính – Marketing đối chiếu `Mini-Listening` 19 câu)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U116` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 2 Marketing, ĐH Tài chính – Marketing (UFM) TP.HCM · TOEIC 500 (mục tiêu 650+ để xin thực tập agency)
   - **Thiết bị & Bối cảnh thật:** Laptop HP Pavilion Windows 11, trình duyệt Chrome, Unikey Telex; WiFi nhà trọ Tân Bình.
   - **Mục tiêu & Nỗi đau chính:** Cần luyện nghe nhanh chuẩn format TOEIC mỗi ngày 15 phút vì không có đủ thời gian cày hết đề LC 45 phút mỗi ngày; rất kỳ vọng vào mục `Mini-Listening` trong `Đi chợ Tự lắp đề` nhưng dùng thử thì thấy hụt hẫng.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào Tab `Luyện đề` → `Đi chợ Tự lắp đề` (`CustomExamBuilderPanel`) → tick chọn dạng bài `Mini-Listening · Phản xạ` → chọn 15 câu → phát hiện cả ngân hàng chỉ có **19 câu Mini-Listening** (đều là Part 2, 3 đáp án A/B/C, đọc bằng giọng máy từ `audioScript`) → làm sai 5 câu vì nghe không ra câu hỏi `Where/When/Who` → muốn lấy 5 câu sai đó đem qua `Nghe video` để nghe chép & Shadowing cho thuộc lòng cấu trúc hỏi đáp Part 2 nhưng không có cách nào ngoài copy tay!
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Trong `Mini-Listening`, câu hỏi bị ẩn chữ (`MINI_LISTENING_PART2_HIDDEN_PROMPT`) bắt buộc phải bấm `Nghe câu hỏi` mới chọn A/B/C — rất đúng tinh thần phòng thi TOEIC Part 2!
     2. Mỗi câu `Mini-Listening` đều có sẵn `trapNoteVi`, `socraticHintVi`, `explanationVi` và `vocabItems` cho ôn nhanh trước khi làm.
     3. Hệ thống chống lặp câu đã làm (`custom-bank-history.ts`) và nút `Luyện lại câu hay sai` cực kỳ thông minh.
   - **Câu nói cửa miệng:** *"Mục Mini-Listening bên Đi chợ hay cực mà cả kho có đúng 19 câu, làm 2 bữa là thuộc làu đáp án luôn rồi, còn giọng đọc thì không đã bằng audio 4 giọng bên Đề Thực Chiến!"*
   - **Điểm hài lòng:** `6.5/10` · **Xác suất quay lại:** `68%` · **Xác suất trả tiền:** `35%` (sẵn sàng mua gói Tự Học 149k/năm ngay nếu kho Mini-Listening dày hơn và có âm thanh studio đa giọng).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Quy mô ngân hàng `Mini-Listening` trong `src/lib/custom-question-bank.ts` (hiện chỉ 19/300 câu = 6,3%, 100% Part 2).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi người dùng trả phí lắp đề 30 câu và chọn chuyên `Mini-Listening`, ngân hàng thậm chí **không đủ 30 câu** để lắp 1 đề hoàn chỉnh! Chỉ sau 1–2 buổi luyện là cạn sạch câu mới, làm mất hẳn động lực quay lại mỗi ngày.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung đợt 1 lên tối thiểu **90 câu Mini-Listening** (50 câu Part 2 phản xạ nhanh + 40 câu Mini Part 3–4 hội thoại/thông báo 20–30 giây) rải đều đủ 6 chủ đề công sở và 4 mức Level `450→990`. Đo bằng tăng số phiên `Đi chợ` có bật `Mini-Listening` lên ≥ 3x.
   2. **Vị trí/Tính năng cụ thể:** Nguồn âm thanh của `Mini-Listening` so với `Đề Thực Chiến` (`audioScript` TTS vs Audio 4 giọng US/UK/AU/CA).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `Đề Thực Chiến` có audio 4 giọng US/UK/AU/CA đổi vai nam/nữ siêu chân thực, trong khi `Mini-Listening` lại đọc bằng giọng TTS đơn điệu nên tạo cảm giác chênh lệch chất lượng khá rõ khi chuyển từ `Kho Đề` sang `Đi chợ`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Dựng sẵn file audio MP3 ngắn (`3–8 giây/câu`, chỉ ~30KB/câu) bằng script `build-toeic-audio.mjs` đa giọng US/UK/AU/CA cho toàn bộ ngân hàng `Mini-Listening` (kèm giọng hỏi nam – giọng đáp nữ tự nhiên). Đo bằng tăng điểm hài lòng âm thanh `Mini-Listening` từ 6/10 lên ≥ 8,5/10.
   3. **Vị trí/Tính năng cụ thể:** Chế độ **Nghe chép câu hỏi Part 2 ngay sau khi làm sai `Mini-Listening`**.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Lý do số 1 khiến sinh viên 500 làm sai TOEIC Part 2 là nghe nhầm từ hỏi đầu câu (`Why / Where / When / Who`) hoặc bị bẫy lặp âm; nếu làm sai chỉ đọc lướt lời giải rồi qua câu khác thì 3 ngày sau lại nghe nhầm y hệt.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tại `QuickExplanationCard` của câu `Mini-Listening` làm sai, thêm 1 ô mini `Gõ lại 3 từ đầu câu hỏi để nhớ âm` (hoặc nút `Luyện nghe chép 5 câu Mini-Listening vừa sai` mở thẳng trong `DictationPlayerStudio`). Đo bằng giảm ≥ 35% tỷ lệ sai lặp lại ở câu hỏi Wh-question sau 2 tuần.
   4. **Vị trí/Tính năng cụ thể:** Hiển thị số câu khả dụng thực tế theo từng dạng bài ngay trên giao diện `CustomExamBuilderPanel.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi mình tick chọn chỉ mỗi `Mini-Listening` + 1 chủ đề `Tài chính & Mua sắm` + Level `600–700`, thực tế chỉ còn đúng 1–2 câu khớp bộ lọc nhưng giao diện không báo sớm con số khả dụng rõ ràng ngay trên chip chọn dạng bài (`Mini-Listening (19)`).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị bộ đếm sống `(N câu khớp)` trên từng chip Chủ đề / Dạng bài / Level trong `CustomExamBuilderPanel` để người dùng dễ phối hợp trước khi bấm Tạo đề. Đo bằng giảm 100% trường hợp tạo đề ra ít câu hơn kỳ vọng.
   5. **Vị trí/Tính năng cụ thể:** Gợi ý bài `Nghe video` liên quan ngay cuối màn hình nộp bài `Mini-Listening`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Làm xong 15 câu `Mini-Listening` xong app chỉ hiện điểm rồi dừng, không gợi ý bước tiếp theo sang Tab `Nghe video` để luyện nghe sâu đúng chủ đề vừa yếu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm 1 thẻ gợi ý cuối bài nộp (`Nghe sâu thêm chủ đề này trong Nghe video →`) liên kết trực tiếp tới bài nghe chép phù hợp trình độ. Đo bằng tăng tỷ lệ chuyển đổi chéo từ `Luyện đề` sang `Nghe video` lên ≥ 30%.

---

### U117 — Nguyễn Hoài An (Sinh viên Du lịch học tối trên giường bị `autoLoop 950ms` réo quá gấp)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U117` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 2 Quản trị Dịch vụ Du lịch, ĐH Đà Lạt · TOEIC 490 (mục tiêu 600)
   - **Thiết bị & Bối cảnh thật:** **iPhone 11 (Safari)**, dùng tai nghe dây học lúc 10h30 tối trên giường ở phòng trọ Đà Lạt (bật Dark Mode toàn app cho đỡ chói mắt, mạng 4G Vinaphone).
   - **Mục tiêu & Nỗi đau chính:** Thích nhịp học thong thả, tự suy nghĩ ngẫm lại câu vừa nghe khoảng 2–3 giây rồi mới ghép/gõ từ; rất áp lực nếu âm thanh cứ tự động lặp dồn dập quá sát nhau.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Bật Dark Mode → mở Tab `Nghe video` trên iPhone 11 → chọn `My Philosophy for a Happy Life` (Sam Berns · 118 câu) → bấm `Nghe câu này` → vừa nghe xong câu dài 11 từ, đang suy nghĩ nhớ lại cụm giữa câu để bấm `Chạm từ` / gõ `Điền khuyết` thì chưa đầy **1 giây sau (`950ms` trong `useYouTubeDictationPlayer.ts` dòng 391)** tiếng video lại vang lên lặp lại dồn dập → lặp tới lần thứ 5, 6 liên tục không nghỉ trong khi mình đang bấm tìm từ, làm rối đầu quá phải bấm tắt `Lặp`, rồi lúc cần nghe lại lại phải với tay bấm `Nghe lại` liên tục.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Dark Mode của WordNest làm tông nâu-than dịu mắt rất sang, nằm học ban đêm trên iPhone không bị lóa mắt như mấy app nền đen trắng gắt.
     2. Bài `My Philosophy for a Happy Life` của Sam Berns cực kỳ truyền cảm hứng, nghe buổi tối rất dễ chịu.
     3. Nút `Lặp` nằm ngay thanh điều khiển dễ bật/tắt 1 chạm.
   - **Câu nói cửa miệng:** *"Chế độ Lặp nghỉ chưa tới 1 giây đã phát lại vèo vèo, đầu chưa kịp tiêu hóa xong câu tiếng Anh nó đã réo tiếp rồi, nghe một hồi rối não luôn!"*
   - **Điểm hài lòng:** `7.0/10` · **Xác suất quay lại:** `74%` · **Xác suất trả tiền:** `30%` (thích cảm giác ấm áp, nhẹ nhàng của app nhưng cần tùy chỉnh nhịp lặp và hỗ trợ học buổi tối tốt hơn).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Độ trễ vòng lặp `autoLoop` (`950ms` cố định và lặp vô hạn) trong `useYouTubeDictationPlayer.ts` (dòng 386–392).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nghỉ `0,95 giây` trước khi phát lại quá ngắn cho người học A2–B1 (đặc biệt trên điện thoại cần 2–4 giây để nhìn chip/gõ chữ). Ngoài ra nếu người học dừng tay suy nghĩ hoặc tạm đặt điện thoại xuống 1 phút, video cứ lặp vô tận gây ồn và hao pin/4G.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm menu tùy chỉnh nhanh khi nhấn giữ/bấm mũi tên cạnh nút `Lặp`: **Khoảng nghỉ giữa 2 lần lặp (`1s / 2s / 3s / 5s`, mặc định `2s`)** và **Số lần lặp tối đa (`3 lần / 5 lần / Vô hạn`, mặc định `3 lần`)** kèm tự dừng khi màn hình không tương tác quá 60s. Đo bằng giảm tỷ lệ người dùng tắt hẳn `autoLoop` từ ~55% xuống < 20%.
   2. **Vị trí/Tính năng cụ thể:** Trạng thái `autoLoop` vẫn chạy khi mở `WordLookupPopover` (`DictationPlayerStudio.tsx`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở chế độ `Điền khuyết`, khi mình bấm vào 1 từ có sẵn để mở `WordLookupPopover` tra nghĩa và bấm nghe phát âm từ đơn, vòng lặp video ở nền vẫn không tự tạm dừng — tiếng từ điển với tiếng video YouTube phát đè vào nhau.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự động tạm dừng player và xóa `loopTimeoutRef` ngay khi `lookupWord !== null` hoặc khi mở `ManualTranscriptModal` / `TranscriptOutlineDrawer`. Đo bằng 0 ca đè âm thanh khi mở popup tra từ.
   3. **Vị trí/Tính năng cụ thể:** Phản hồi âm thanh hiệu ứng (`playChime('success')` / `playChime('error')`) khi học ban đêm.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đeo tai nghe học đêm khuya, tiếng chuông `playChime('error')` lúc bấm nhầm chip trong `Chạm từ` hơi lớn và sắc so với âm lượng lời nói nhỏ của video YouTube, khá giật mình — mà trong phòng `DictationPlayerStudio` không có nút tắt nhanh SFX (hiện chỉ có tắt tiếng trong `VocabArcadeView`!).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút bật/tắt `Âm báo SFX` nhỏ gọn trong cài đặt phòng nghe (và cân bằng âm lượng `playChime` dịu hơn 30% mặc định). Đo bằng ≥ 25% người học buổi tối bật/chỉnh SFX mà không cần giảm âm lượng hệ thống.
   4. **Vị trí/Tính năng cụ thể:** Chế độ **Nghe thụ động trước khi ngủ (Passive Bilingual Listening)** ngay trong `DictationPlayerStudio.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Đêm muộn mệt không muốn gõ nữa, mình muốn bật bài đã chép ban ngày để nghe chạy liên tục từ câu 1 đến câu 25 kèm hiện chữ Anh–Việt tự cuộn theo từng câu (như lyric Spotify) để tắm ngôn ngữ 10 phút trước khi ngủ, nhưng hiện tại player luôn tự dừng sau mỗi câu!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung chế độ `Nghe liền mạch (Tắm ngôn ngữ)` ngay trên thanh điều khiển: phát liên tục toàn bài/toàn Phần với phụ đề song ngữ tự highlight chạy theo thời gian thực. Đo bằng tăng thời gian sử dụng buổi tối (21h–24h) thêm ≥ 35%.
   5. **Vị trí/Tính năng cụ thể:** Độ tương phản viền nút và thanh tiến độ ở chế độ Dark Mode trong `DictationView.tsx` & `DictationTypingArea.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong Dark Mode trên iPhone 11 độ sáng thấp, chip đã chọn mờ đi (`opacity-20`) và viền ô trống chưa gõ (`--border2`) khá chìm vào nền tối, hơi khó phân biệt khoảng trống giữa các ô từ trong `Gõ full`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tăng nhẹ độ tương phản viền `--border2` ở Dark Mode lên tối thiểu tỷ lệ 3:1 (WCAG UI components) và dùng nền tối phân tầng rõ hơn cho ô từ chưa điền. Đo bằng đạt chuẩn tương phản WCAG AA trên cả Light & Dark Mode khi kiểm thử axe-core/Playwright.

---

### U118 — Phạm Nhật Minh (Sinh viên CNTT soi quản lý tiến độ `Part Navigator` & `TranscriptOutlineDrawer`)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U118` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 3 Kỹ thuật Máy tính, ĐH Công nghệ Thông tin – ĐHQG TP.HCM (UIT) · TOEIC 700 (mục tiêu 850)
   - **Thiết bị & Bối cảnh thật:** Laptop Dell Latitude Windows 11, Chrome, Unikey Telex; WiFi KTX Khu A ĐHQG Thủ Đức; học cực kỳ bài bản kiểu chia sprint từng phần 25 câu mỗi ngày.
   - **Mục tiêu & Nỗi đau chính:** Cày trọn các bài TED dài 150–260 câu theo từng phần (`Phần 1`, `Phần 2`, ..., `Phần 10`), cần quản lý tiến độ rõ ràng phần nào xong 100%, phần nào còn sót 2–3 câu bỏ qua để quay lại lấp kín.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở Tab `Nghe video` → mở `Do Schools Kill Creativity?` (264 câu · 11 Phần) → chép xong 22/25 câu ở `Phần 1 (1–25)` (bỏ qua 3 câu khó để quay lại sau), chép tiếp 25/25 câu `Phần 2 (26–50)` → nhìn lên thanh `Part Navigator` (`DictationHeaderBar.tsx` dòng 313–356) thấy tất cả 11 nút `Phần 1 (1–25)` ... `Phần 11 (251–264)` đều **y hệt màu nhau**, không có dấu tick xanh ở `Phần 2` đã xong 100%, cũng không có con số `22/25` ở `Phần 1` → mở cột `TranscriptOutlineDrawer` bên phải muốn lọc ra "Chỉ xem 3 câu chưa làm" nhưng cột này chỉ liệt kê cứng cả 25/264 câu không có bộ lọc!
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Ý tưởng tự động chia `Part Navigator` 25 câu/phần cho video dài là thiết kế cực kỳ đúng đắn cho các bài TED 150–260 câu.
     2. Thanh tìm kiếm `Ctrl+K` (`CommandPalette`) và tiến độ `%` ngay trên thẻ bài ngoài `DictationView` nhìn rất chuyên nghiệp.
     3. Hiệu ứng pháo giấy `canvas-confetti` khi hoàn thành 100% bài nghe (có tôn trọng `disableForReducedMotion`) tạo cảm giác thành tựu rất đã.
   - **Câu nói cửa miệng:** *"Chia 11 Phần thì hay rồi đó, nhưng Phần nào làm xong 25/25 với Phần nào đang dở 22/25 nhìn màu y chang nhau, muốn lọc ra đúng 3 câu còn sót để làm nốt cứ phải kéo dò mắt từng dòng!"*
   - **Điểm hài lòng:** `7.5/10` · **Xác suất quay lại:** `80%` · **Xác suất trả tiền:** `50%` (rất có thiện cảm với chất lượng kỹ thuật của app, sẵn sàng ủng hộ gói Tự Học 149k/năm).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Thanh `Part Navigator` trong `DictationHeaderBar.tsx` (dòng 336–354).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Các nút `Phần 1 (1–25)`, `Phần 2 (26–50)` không hiển thị tiến độ riêng của từng phần; học viên làm tới Phần 6 quay lại không nhớ Phần nào đã hoàn thành 100%, Phần nào còn dở dang 1–2 câu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị badge tiến độ gọn ngay trên mỗi nút Phần: dấu `✓` xanh lá khi đạt 25/25 (`Phần 2 ✓`), hoặc tỷ lệ nhỏ (`Phần 1 · 22/25`) khi đang làm dở. Đo bằng tăng tỷ lệ học viên lấp đầy 100% các phần làm dở thêm ≥ 40%.
   2. **Vị trí/Tính năng cụ thể:** Cột danh sách câu `TranscriptOutlineDrawer.tsx` (`DictationTranscriptDrawer`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Chỉ hiển thị danh sách tuyến tính toàn bộ câu, thiếu bộ lọc nhanh (`Tất cả` | `Chưa xong` | `Có đánh dấu / Từ vấp`) và thiếu nút `Nhảy tới câu chưa xong tiếp theo`. Với bài 264 câu hay 658 câu (MrBeast), cuộn tìm vài câu bỏ sót rất mất thời gian.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung thanh lọc 3 chip (`Tất cả` · `Chưa làm (N)` · `Đã đánh dấu`) + nút `Tiếp câu chưa làm` ngay đầu `TranscriptOutlineDrawer`, đồng thời cho phép gắn sao/bookmark 1 câu bất kỳ để ôn lại. Đo bằng giảm 70% thời gian tìm lại câu bỏ sót trong bài dài > 100 câu.
   3. **Vị trí/Tính năng cụ thể:** Khả năng **Đặt lại tiến độ bài / làm lại 1 Phần** (`Reset Lesson / Reset Part`) trong `DictationPlayerStudio.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đã chép xong 100% một bài ngắn hay (`Just Do It` hoặc `Healthy Lifestyle`), tuần sau mình muốn chép lại từ đầu để kiểm tra xem tai đã lên trình chưa (từ `Điền khuyết` lên `Gõ full`), nhưng toàn bộ câu đã hiện xanh `Đã xong` — không có nút `Chép lại bài này (Lượt 2)`!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút `Luyện lại Phần này / Cả bài (Lượt mới)` trong menu bài nghe (giữ nguyên số lượt hoàn thành `completedRuns: 2` để vinh danh, chỉ reset trạng thái xanh các câu cho lượt mới). Đo bằng tăng tỷ lệ ôn chép lặp lại bài hay lên ≥ 30%.
   4. **Vị trí/Tính năng cụ thể:** Phản hồi cho thanh tiến độ tổng bài học khi chuyển sang chế độ `Tập trung` (`focusMode`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi bật `Tập trung` (`focusMode`), cột phải `DictationTranscriptDrawer` (nơi duy nhất chứa thanh tiến độ `%` của bài!) bị ẩn hoàn toàn, nên trong lúc chép không còn nhìn thấy thanh tiến độ tổng bài đang đi được bao nhiêu % nữa.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị 1 đường progress bar siêu mỏng `3px` chạy dọc mép dưới `DictationHeaderBar` khi `focusMode === true` để vẫn cảm nhận nhịp tiến lên mà không tốn không gian. Đo bằng tăng thời gian duy trì `focusMode` thêm ≥ 25%.
   5. **Vị trí/Tính năng cụ thể:** Hiển thị phân loại bài `Đang học dở` / `Đã hoàn thành` trên thanh bộ lọc của `DictationView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Danh sách 18 bài + bài tự tạo không có chip lọc theo trạng thái học (`Đang học dở`, `Chưa học`, `Đã xong`), khiến mình phải tự lướt tìm lại 2–3 bài đang chép ở mức 30–60%.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tùy chọn lọc/sắp xếp `Đang học dở lên đầu` (hoặc đặt ngay hàng `Tiếp tục học` 2–3 bài đang dở trên đầu `DictationView`). Đo bằng giảm thời gian vào lại bài học dở xuống 1 click (< 2 giây).

---

### U119 — Lê Thị Hồng Nhung (Sinh viên Luật dùng iPhone SE màn hình siêu nhỏ 375×667)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U119` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 4 Luật Kinh tế, ĐH Luật Hà Nội · TOEIC 550 (cần 650+ để ứng tuyển công ty luật quốc tế)
   - **Thiết bị & Bối cảnh thật:** **iPhone SE 3 (màn hình nhỏ 375×667, tỷ lệ 16:9 cổ điển)**, trình duyệt Safari; hay tranh thủ học 15 phút trên giảng đường hoặc lúc đợi xe về nhà trọ Nguyễn Chí Thanh.
   - **Mục tiêu & Nỗi đau chính:** Màn hình điện thoại ngắn hơn hẳn iPhone 13/14 (chỉ cao 667px thay vì 844px), nên bất kỳ giao diện nào nhồi nhiều thanh sticky + video + panel mở cùng lúc đều khiến vùng tương tác chính bị bóp nghẹt còn đúng 1 khe hở bé xíu.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở Tab `Nghe video` trên iPhone SE 3 (`375×667`) → chọn bài `Grit` → vào `DictationPlayerStudio`: thanh top app header (~56px) + thanh `DictationHeaderBar` sticky (~48px) + thanh `Part Navigator` (~42px) + khung video 16:9 (~200px) + thanh điều khiển phát (~90px) = **436px đã bị chiếm trọn trước khi thấy chữ `Câu 1/64`!** → mở thêm `Dịch` và `Shadowing` thì khung trang dài ngoằng, lại có thêm thanh bottom nav của app (~64px) + thanh nổi `Mobile Floating Quick-Replay Pill` (~44px) chắn ngay phía trên bottom nav, khiến không gian nhìn thấy nội dung thực sự chỉ còn khoảng **280px**!
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Toàn bộ trang vẫn không hề bị tràn ngang (0px overflow) ngay cả trên màn hình hẹp 375px của iPhone SE.
     2. Khi phát hiện ra nút `Thu gọn` video (icon `Minimize2`) thì màn hình thoáng hẳn ra, học dễ chịu hơn rất nhiều.
     3. Các nút trong `ShadowingPanel` (`min-h-[40px]`, nút `Ghi âm nói theo` chiếm full `col-span-2`) rất dễ bấm bằng ngón cái trên màn nhỏ.
   - **Câu nói cửa miệng:** *"Trên iPhone SE màn hình bé xíu mà thanh trên dính, thanh dưới dính, thêm cái thanh nổi lơ lửng ở giữa nữa, nhìn qua cái khe bé tí xíu mới thấy chữ để ghép!"*
   - **Điểm hài lòng:** `6.5/10` · **Xác suất quay lại:** `71%` · **Xác suất trả tiền:** `35%` (vẫn thích học trên WordNest hơn web khác vì sạch quảng cáo, sẽ ủng hộ nếu giao diện màn hình nhỏ gọn gàng hơn).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Chồng chéo thanh điều hướng cố định trên màn hình nhỏ (`height ≤ 700px`) trong `DictationPlayerStudio.tsx` & `DictationHeaderBar.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đang ở bên trong phòng học `DictationPlayerStudio` trên Mobile, app vẫn giữ nguyên cả 3 lớp cố định chiếm màn hình: Top App Header (56px) + Sticky `DictationHeaderBar` (48px) + Bottom Navigation Bar (~64px) + Floating Quick-Replay Pill (~44px) = **212px không gian chết**, chỉ còn hơn 400px cho toàn bộ video, câu chép, dịch và Shadowing trên iPhone SE!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi vào phòng học chuyên sâu (`DictationPlayerStudio` active trên Mobile), tạm ẩn thanh Bottom Nav chính (người dùng đã có nút `← Kho bài nghe` ở góc trên trái để thoát) và neo thanh Quick-Replay Pill gọn gàng xuống sát mép đáy màn hình (`bottom-2`). Đo bằng mở rộng thêm **+72px (+16%) diện tích hiển thị thực** trên iPhone SE 375×667.
   2. **Vị trí/Tính năng cụ thể:** Chế độ mặc định thu gọn video cho màn hình chiều cao thấp (`window.innerHeight <= 700`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên iPhone SE (667px), mở video 16:9 mặc định đẩy sạch vùng `Chạm từ` / `Điền khuyết` xuống dưới nếp gấp; người mới không nhận ra icon `Minimize2` không có chữ là nút thu gọn video.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiện nhãn chữ rõ `Thu gọn video` ngay góc khung phát (hoặc tự thu video thành dải mini 110px trên màn hình có `innerHeight < 700`) để câu đang chép luôn hiện ngay trong tầm mắt mà không phải cuộn. Đo bằng 100% khung `Chạm từ` hiển thị ngay không cần cuộn trên iPhone SE.
   3. **Vị trí/Tính năng cụ thể:** Mở đồng thời `Shadowing` + `Dịch` + `Đáp án` gây đẩy nút `Câu tiếp` ra xa trong `DictationTypingArea.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi mở cả `Đáp án`, `InlineTeacherCoachButton`, `ShadowingPanel` và khung `Dịch`, dòng `Action Row` (chứa nút `Câu tiếp →`) bị đẩy tụt xuống dưới cùng, phải cuộn 2 lần mới bấm sang câu tiếp được.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đặt nút chuyển câu gọn `‹ / ›` ngay cạnh badge `Câu 1 / 64` ở đầu thẻ `DictationTypingArea` (ngoài nút `Câu tiếp` ở đáy), hoặc thu gọn `ShadowingPanel` và `Dịch` dạng 2 tab lật gọn (`Chép` · `Dịch` · `Shadowing`) trên màn hình `<420px`. Đo bằng giảm 50% khoảng cách cuộn tay trung bình trên mỗi câu ở iPhone SE.
   4. **Vị trí/Tính năng cụ thể:** Thanh `3 Modes Switcher` (`Chạm từ` / `Điền khuyết` / `Gõ full`) trên màn hình 375px (`DictationTypingArea.tsx` dòng 174–204).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hàng header của thẻ gõ chứa cả `Câu 1 / 64`, mốc thời gian `00:05 – 00:09`, nhãn `Đã xong` và cả 3 nút chuyển chế độ; trên màn 375px cụm này bị bẻ thành 2 dòng dày và các nút chuyển mode hơi hẹp (`px-2.5 py-1` cao ~26px).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trên `<400px`, để 3 nút chuyển mode trải đều `grid-cols-3` chiều cao `36px` riêng một hàng đẹp mắt, dễ chạm không bao giờ bấm nhầm. Đo bằng 100% nút chuyển mode đạt `height >= 36px` trên iPhone SE.
   5. **Vị trí/Tính năng cụ thể:** Màn hình `Empty/Loading` của `DictationView` khi chuyển từ bài học quay về danh sách (`openDictationLesson(null)`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi mình cuộn xuống tận bài thứ 14 mở học xong rồi bấm `← Kho bài nghe` quay ra, danh sách `DictationView` lại nhảy tuột lên tận đầu trang (mất vị trí cuộn cũ trên trang dài 8.482px!), muốn học tiếp bài thứ 15 lại phải cuộn mỏi tay từ đầu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lưu `scrollY` của danh sách `DictationView` trước khi mở bài và khôi phục chính xác vị trí cuộn khi bấm `Kho bài nghe` quay về. Đo bằng 0 lần phải cuộn lại danh sách sau khi thoát 1 bài nghe.

---

### U120 — Vũ Hoàng Long (Sinh viên Logistics muốn liên thông Đề TOEIC LC ↔ Nghe chép & Shadowing)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U120` · Sinh viên luyện Nghe chép chính tả & Shadowing
   - **Trình độ:** Sinh viên năm 4 Logistics & Quản lý Chuỗi cung ứng, ĐH Kinh tế TP.HCM (UEH) · TOEIC 740 (đang nước rút lên 850+ để vào công ty đa quốc gia)
   - **Thiết bị & Bối cảnh thật:** Laptop Asus ROG Windows 11, dùng song song **Chrome Web** và **WordNest Desktop (Electron)**; mạng cáp quang ổn định tại Bình Thạnh; người học phương pháp **Intensive Listening** (làm đề TOEIC LC xong → chọn đúng các đoạn Part 3–4 nghe sai → chép chính tả & Shadowing từng câu trong đoạn đó).
   - **Mục tiêu & Nỗi đau chính:** Rất thích 5 Bộ Đề Thực Chiến TOEIC của WordNest (có sẵn audio 4 giọng US/UK/AU/CA + **295 đoạn Transcript chuẩn từng giây** trong `public/exams-transcripts/`!), nhưng lại không thể đem trực tiếp các đoạn hội thoại TOEIC cực chất đó vào `DictationPlayerStudio` & `ShadowingPanel` để cày nghe chép sâu!
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào Tab `Luyện đề` → làm xong bài `WordNest TOEIC 750–850 · Bộ 1 (LC 100 câu)` → xem lại 12 câu Part 3 và Part 4 mình làm sai → nghe lại từng đoạn bằng nút loa mốc giây → muốn bấm 1 nút để chuyển đoạn hội thoại câu 32–34 hoặc câu 71–73 đó sang phòng **Nghe chép chính tả & Shadowing** để chép sạch từng chữ và nói nhại theo giọng Úc/Anh của đề thi → tìm khắp `ExamStudio` không có → chuyển sang Tab `Nghe video` thấy toàn TED Talks, phải tự tải file bên ngoài ghép thủ công mất công vô cùng.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Audio 4 giọng US/UK/AU/CA và Transcript căn chuẩn mốc từng giây của 5 bộ đề TOEIC WordNest có chất lượng biên tập cực kỳ ấn tượng — hoàn toàn đủ chuẩn làm giáo trình luyện nghe chép chính tả TOEIC tốt nhất thị trường!
     2. Sự kết hợp giữa `ExamStudio` (thi thật), `DictationPlayerStudio` (chép sâu), `ShadowingPanel` (nói nhại) và `FlashcardView` (FSRS v5) giúp WordNest có lợi thế hệ sinh thái toàn diện mà DailyDictation hay Study4 đều thiếu 1 nửa.
     3. Bộ lọc chống Unikey + `InlineTeacherCoachButton` phân tích nối âm giúp tiết kiệm rất nhiều thời gian tự phân tích tại sao mình nghe hụt câu.
   - **Câu nói cửa miệng:** *"App đang ôm trong tay kho báu 5 bộ đề TOEIC audio 4 giọng có sẵn transcript từng giây luôn rồi, chỉ cần bắc cây cầu đẩy đoạn Part 2–3–4 sang phòng Nghe chép & Shadowing là ăn đứt mọi đối thủ TOEIC luôn!"*
   - **Điểm hài lòng:** `8.0/10` · **Xác suất quay lại:** `85%` · **Xác suất trả tiền:** `60%` (rất sẵn sàng mua gói Gia Sư Pro 149k/3 tháng ngay nếu mở luồng luyện chép chính tả & Shadowing trực tiếp từ 5 bộ đề TOEIC LC!).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Liên thông dữ liệu giữa `ExamStudio` (295 đoạn Transcript mốc giây của 5 bộ đề LC) và `DictationPlayerStudio` / `ShadowingPanel`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** WordNest đã có sẵn 5 file MP3 TOEIC LC đa giọng US/UK/AU/CA + 295 đoạn transcript chuẩn từng giây ở `public/exams-transcripts/`, nhưng kho tài nguyên đắt giá này đang bị "nhốt kín" trong `ExamStudio`, trong khi Tab `Nghe video` lại hoàn toàn trắng bóng nội dung TOEIC công sở!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** (a) Đưa thẳng các đoạn hội thoại/bài nói Part 3–4 hay nhất của 5 bộ đề TOEIC (chia thành các bài nghe chép ngắn 1–2 phút, 8–15 câu/bài, mở khóa theo gói Free/Tự Học) vào chuyên mục `Nghe chép TOEIC Thực Chiến` ngay đầu `DictationView`; (b) Thêm nút `Chép & Shadowing đoạn này` ngay tại phần Xem lại câu sai Part 1–4 trong `ExamStudio`. Đo bằng tăng ≥ 80% lượt sử dụng Tab `Nghe video` ở nhóm luyện thi TOEIC và nâng tỷ lệ nâng cấp gói Tự Học/Pro lên ≥ 12%.
   2. **Vị trí/Tính năng cụ thể:** Chế độ **Intensive Listening 3 bước tự động** trong `DictationPlayerStudio.tsx` (Nghe tổng quát → Chép chi tiết → Shadowing).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người học nghiêm túc thường làm theo quy trình 3 vòng chuẩn: Vòng 1 nghe liền mạch cả đoạn không nhìn chữ để nắm ý chính → Vòng 2 chép từng câu (`Gõ full`) + lưu từ FSRS → Vòng 3 Shadowing 1 lượt tốc độ `1x`. Hiện tại app không hướng dẫn hay chuyển pha 3 vòng này, người dùng tự bấm loạn xạ các nút rời rạc.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm thanh tiến trình 3 pha nhẹ ngay đầu các bài ngắn (`Pha 1: Nghe hiểu 1 lượt → Pha 2: Chép chính tả → Pha 3: Shadowing kiểm tra`) cho học viên chọn theo lộ trình Intensive Listening chuẩn. Đo bằng tăng tỷ lệ hoàn thành trọn quy trình Nghe + Chép + Nói tăng ≥ 2x.
   3. **Vị trí/Tính năng cụ thể:** Ghi nhận điểm luyện Nghe chép TOEIC vào mô hình dự báo điểm Listening trên `ProgressView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện tại `ProgressView` chỉ tính dự báo điểm Listening từ kết quả làm đề trắc nghiệm, chưa phản ánh công sức cày hàng trăm câu nghe chép & Shadowing trong tuần.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị riêng chỉ số `Độ nhạy tai nghe (Dictation Accuracy)` và `Số phút luyện nghe chủ động / tuần` cạnh biểu đồ TOEIC Listening trên `ProgressView` để người học thấy rõ mối tương quan giữa chép chính tả và tăng điểm thi. Đo bằng tăng retention ngày 30 của nhóm luyện nghe chép lên ≥ 55%.
   4. **Vị trí/Tính năng cụ thể:** Tính năng **Chép theo vai (Role-play Shadowing)** cho đoạn hội thoại 2–3 người (Part 3 TOEIC & hội thoại đời thực).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Với các đoạn hội thoại 2 nhân vật (Nam/Nữ), `ShadowingPanel` hiện chỉ cho thu âm từng câu rời rạc, chưa có chế độ phân vai (App đọc vai A, tới lượt vai B app tự tắt tiếng để người học nhập vai nói theo thời gian thực!).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi transcript có nhãn diễn giả (`M:` / `W:` hoặc `Speaker A/B` như trong các bài TOEIC Part 3), thêm nút `Đóng vai hội thoại (Role-play)` cho người học chọn nhập vai A hoặc B. Đo bằng biến Shadowing thành tính năng khác biệt độc quyền, tăng tỷ lệ chia sẻ khoe kết quả học lên ≥ 30%.
   5. **Vị trí/Tính năng cụ thể:** Xuất danh sách từ vấp (`struggledWords`) toàn bài thành 1 Bộ thẻ ôn nhanh trước khi thi (`ExamWarmupModal` / Folder FSRS riêng).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi chép xong 1 bài 50–100 câu, các từ mình từng bấm `Gợi ý` chỉ hiện thoáng qua ở từng câu rồi trôi mất — không có bảng tổng hợp tất cả từ vấp của cả bài để đưa vào 1 Thư mục riêng trong `WordlistView` (VD thư mục `Nghe chép - TOEIC Part 3 Logistics`).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự động lưu danh sách `struggledWords` cấp bài học và hiển thị mục `Tổng hợp từ vấp của bài (N từ)` kèm nút `Lưu tất cả vào thư mục FSRS mới` ở cuối mỗi Phần/Bài. Đo bằng tăng tỷ lệ chuyển hóa từ nghe sai sang thuộc vững FSRS lên ≥ 70%.
