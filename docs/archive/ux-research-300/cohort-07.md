# Cohort 7 (`U181–U210`): 30 Học Viên Tương Tác Sâu Với Gia Sư 1-1 Cô My & Wizard Gắn Khóa Gemini Cá Nhân

> **Phiên bản thực nghiệm:** WordNest v3.1.0 (Bản thương mại Web-First + Electron Desktop, 26/12/2026)  
> **Trọng tâm kiểm thử:** Trải nghiệm trò chuyện 1-1 cùng **Cô My** (`ExamStudio`, `FlashcardView`, `DictationPlayerStudio`), tốc độ stream NDJSON, Lượt 1 vs Lượt 2+ hỏi nối tiếp, hệ thống giọng giảng (`Aoede`, `Sulafat`, `Kore`, `Leda`, `Despina` vs `Hoài My + Ava` / `Nam Minh`), Micro hỏi giọng nói (`Web Speech API` & `/api/tutor-stt`), chế độ `Socratic` vs `Direct`, `<actions>` gạch đề, và luồng tự gắn khóa Gemini cá nhân 60 giây (`PersonalGeminiKeyWizard` + `/huong-dan`) của người dùng thật (đặc biệt nhóm không rành công nghệ).

---

## Bảng Tổng Hợp Cohort 7 (`U181–U210`, n = 30)

| Chỉ số tổng hợp | Kết quả đo thực tế (30 học viên) | Ghi chú phân tầng |
|---|---|---|
| **Điểm hài lòng trung bình** | **7,67 / 10** (`230,0 / 30`) | Gia Sư Pro (13 HV): **8,19/10** · Tự Học BYOK (11 HV): **7,41/10** · Free (6 HV): **7,00/10** |
| **Xác suất quay lại trung bình** | **84,6%** (`2.538 / 30`) | Cao nhất ở nhóm Gia Sư Pro (**89,2%**), tiếp theo là Tự Học (**82,9%**) và Free (**77,8%**) |
| **Xác suất trả tiền trung bình** | **73,0%** (`2.191 / 30`) | Gia Sư Pro gia hạn: **83,2%** · Tự Học duy trì/nâng Pro: **70,6%** · Free chuyển đổi: **55,3%** |
| **Tổng số góp ý chi tiết (đủ 3 vế)** | **150 góp ý** (`30 × 5`) | 100% bám sát mã nguồn thật của WordNest v3.1.0 |

### Top 3 điểm được khen nhiều nhất về Cô My (Cohort 7)
1. **Giọng `Cô My · Aoede` tự nhiên như người thật & vào giọng cực nhanh theo luồng NDJSON (26/30 HV khen):** Việc tách 2 đoạn TTS (câu 1 phát trước trong lúc chữ vẫn đang chạy trên bảng trắng) kèm văn phong gọn 3–4 câu, không nói câu sáo rỗng kiểu AI ("vâng", "tuyệt vời", "chúc bạn học tốt") khiến học viên có cảm giác đang ngồi học kèm 1-1 thật sự.
2. **Cách trình bày bảng trắng có cấu trúc (Lượt 1) & hỏi nối tiếp nhớ mạch 6 lượt (Lượt 2+ ở chế độ `tutor`) (23/30 HV khen):** Bảng trắng 3 mục (`Đáp án & Dịch nghĩa`, `Phân tích nhanh`, `Từ vựng & Điểm cần nhớ`) dễ quét mắt; khi hỏi sâu thêm ở chế độ luyện tập, Cô My đi thẳng vào đúng phương án học viên phân vân mà không chép lại nguyên bài giải cũ.
3. **Nắm sát ngữ cảnh đề thi & mốc giây Listening (`activeAudioContext` + Transcript nạp sẵn) (19/30 HV khen):** Bôi đen đoạn văn hỏi bằng Floating Selection Toolbar hoặc đang dừng băng nghe tại mốc giây nào hỏi "khúc này nói gì" là Cô My trả lời trúng phóc kèm `<actions>` tô vàng/gạch đỏ dẫn chứng ngay trên bài.

### Top 3 điểm gây nản / rời bỏ nhiều nhất (Cohort 7)
1. **Wizard gắn khóa Gemini 60 giây (`PersonalGeminiKeyWizard` + `/huong-dan`) làm nhóm không rành IT "đứng hình" (18/30 HV nhắc):** Toàn chữ không có ảnh chụp màn hình/GIF; khi bấm qua `aistudio.google.com/apikey` gặp giao diện tiếng Anh (`Terms of Service`, `Create API key`, `Google Cloud Project`) gây sợ mất tiền/khóa Gmail; nhãn nút giữa `/huong-dan` (`Kiểm tra & Lưu khóa`) và UI (`Kiểm tra khóa ngay`) lệch nhau; khóa chỉ lưu cục bộ `localStorage` nên đổi máy phải cài lại.
2. **Hệ thống giọng nói & hạn mức thiếu minh bạch + lỗi kỹ thuật ảnh hưởng trực tiếp trải nghiệm (17/30 HV nhắc):** Bấm `Nghe thử` trong `TeacherControlPanel` bị trừ thẳng lượt `aoede_turns` do thiếu `turnId`; nút chỉnh tốc độ (`Chậm rãi 0.92x` / `Nhanh nhẹ 1.08x`) vô tác dụng với cả 5 giọng Gemini; vượt mốc 200 lượt Aoede chuyển sang `Hoài My + Ava` không có thông báo nào; và chế độ `review` sau khi nộp bài bị gửi `trigger: 'review'` làm hỏng `isFollowUpTurn` khiến Cô My lặp lại khung 3 mục ở mọi lượt hỏi nối tiếp.
3. **Micro trên trình duyệt Web (`Web Speech vi-VN`) làm hỏng câu hỏi song ngữ & tự gửi khi chưa kiểm duyệt + hết lượt chỉ hiện toast trôi nhanh (15/30 HV nhắc):** Nói xen tiếng Việt + từ tiếng Anh trên Chrome/Safari bị nhận thành chữ Việt vô nghĩa rồi tự gửi ngay khi ngắt hơi, đồng hồ thu âm đóng băng ở `0s / 60s`; khi hết lượt Free/Tự Học (HTTP 429) câu hỏi vẫn nằm treo trong khung chat còn thông báo lỗi chỉ hiện dạng toast tự tắt không kèm nút hành động tại chỗ.

---

### U181 — Nguyễn Minh Khôi · Sinh viên năm 3 Kế toán (Không rành công nghệ)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U181` · Sinh viên khối Kinh tế tự gắn khóa Gemini cá nhân (BYOK)
   - **Trình độ & Gói đang dùng:** TOEIC ~480, mục tiêu 650 ra trường · Gói **Tự Học** (`149.000đ/năm`) + tự gắn BYOK
   - **Thiết bị & Bối cảnh thật:** Laptop Asus VivoBook chạy Windows 11, trình duyệt Chrome, mạng Wi-Fi phòng trọ ở Bình Thạnh (TP.HCM), thường học từ 20h30–22h sau giờ đi làm thêm phụ quán cà phê.
   - **Mục tiêu & Nỗi đau chính:** Muốn tiết kiệm tiền sinh viên nên chọn gói 149k/năm rồi tự gắn khóa Gemini miễn phí để hỏi Cô My thoải mái cho Part 5–6, nhưng rất mù công nghệ và sợ bấm nhầm các trang tiếng Anh của Google.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở `AccountProfileModal` → kéo xuống mục `PersonalGeminiKeyWizard` ("Gắn khóa Gemini cá nhân trong 60 giây") → bấm link `Mở trang lấy khóa` sang `aistudio.google.com/apikey` → loay hoay mất gần 11 phút vì Google bắt tick điều khoản và chọn `Create API key in new project` → dán mã `AIza...` vào ô nhập, bấm `Kiểm tra khóa ngay` thấy đèn xanh sáng (`personal-key-status`).
   - Vào Tab `Luyện đề` → mở `WordNest TOEIC 600–700 · Bộ 1 (RC)` ở chế độ `Học kèm AI (tutor)`.
   - Làm Câu 104 (Part 5 từ loại), xem `QuickExplanationCard` chưa hiểu rõ nên bấm `Hỏi sâu thêm Cô My` (Lượt 1 — nghe giọng `Cô My · Aoede` đọc ~14 giây rất êm). Hỏi nối tiếp Lượt 2: `"Cô ơi em hay nhầm đuôi -ive với -ed làm tính từ lắm, phân biệt nhanh sao ạ?"` và Lượt 3: `"Cho em 2 câu ngắn để tự thử luôn đi cô"`.

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Sau khi vượt qua ải cài khóa, hỏi Cô My Lượt 2 và Lượt 3 trả lời thẳng vào câu mình hỏi, cho đúng 2 câu ví dụ để tự đoán mà không lặp lại nguyên bài giải cũ.
     2. Chữ bảng trắng chia 3 ô rõ ràng (`Đáp án & Dịch nghĩa`, `Phân tích nhanh`, `Từ vựng & Điểm cần nhớ`), nhìn đỡ ngán hơn một khối văn bản dài.
     3. Lúc chọn đáp án xong đã có sẵn thẻ `Giải nhanh · Câu 104` miễn phí để đọc trước, câu nào bí thật sự mới bấm hỏi Cô My.
   - **Câu nói cửa miệng/cảm xúc thật:** *"App ghi gắn khóa 60 giây mà tui làm gần 15 phút toát mồ hôi hột vì qua trang Google toàn tiếng Anh, cứ tưởng sắp bị bắt nhập thẻ ngân hàng tới nơi!"*
   - **Điểm hài lòng:** `7.5/10` · **Xác suất quay lại:** `85%` · **Xác suất trả tiền:** `70%` (Đã mua gói Tự Học 149k/năm, sẵn sàng giới thiệu bạn nếu bước lấy khóa dễ hơn).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** 3 thẻ hướng dẫn trong `PersonalGeminiKeyWizard.tsx` (`Bước 1 · 15 giây`, `Bước 2 · 20 giây`, `Bước 3 · 10 giây`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Chỉ toàn chữ thuần, không có ảnh chụp màn hình thật hay GIF chỉ mũi tên đỏ vào nút xanh `Create API key`; chưa kể người dùng lần đầu vào `aistudio.google.com/apikey` bị Google hiện popup tiếng Anh bắt tick `I agree` và hỏi chọn `Google Cloud Project` nên cực kỳ hoang mang tưởng mình vào nhầm trang lập trình.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nhúng 3 ảnh chụp màn hình có khoanh tròn đỏ (hoặc video dọc 30 giây không tiếng có phụ đề Việt) ngay dưới 3 bước trong `PersonalGeminiKeyWizard`, bổ sung 1 dòng giải thích màn hình lần đầu tick điều khoản + chọn `Create API key in new project`. Đo hiệu quả: tỷ lệ hoàn tất gắn khóa thành công ở lần thử đầu đạt ≥ 85% và thời gian trung bình giảm xuống ≤ 2 phút.
   2. **Vị trí/Tính năng cụ thể:** Dòng tiêu đề `Bước 1 · 15 giây / Bước 2 · 20 giây / Bước 3 · 10 giây` và cam kết `miễn phí 100%, không cần thẻ ngân hàng` trong `PersonalGeminiKeyWizard.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Con số 15+20+10 = 45 giây nghe có vẻ quá hứa hẹn so với thực tế sinh viên không rành IT phải đăng nhập Gmail 2 bước rồi tìm nút Copy; trên Google AI Studio lại có nút `Set up billing` kế bên nên người mới rất sợ bấm nhầm bị trừ tiền.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm hộp cảnh báo xanh lá ngắn gọn ngay dưới Bước 2: *"Bỏ qua nút Set up billing — tuyệt đối không cần thêm thẻ thanh toán, cứ bấm thẳng Copy mã AIza..."* và đổi nhãn thời gian trung thực thành `~1–2 phút lần đầu`. Đo hiệu quả: giảm ≥ 50% lượng bỏ dở sau khi bấm link `Mở trang lấy khóa`.
   3. **Vị trí/Tính năng cụ thể:** Khung chat `TutorChatMessagesList.tsx` — mục `### Từ vựng & Điểm cần nhớ` trong câu trả lời Lượt 1 của Cô My.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Cô My rút ra 2 cụm từ hay gặp trong câu Part 5 rất trúng, nhưng muốn lưu vào Sổ từ FSRS thì phải tự bôi đen, nhớ từ rồi sang tab khác hoặc mở tra từ thủ công rất mất nhịp học.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép bấm 1 nút `+ Lưu vào Sổ từ` ngay cạnh mỗi từ/cụm in trong `` `...` `` ở mục `Từ vựng & Điểm cần nhớ` (tự điền nghĩa Việt từ dòng giải thích của Cô My vào FSRS). Đo hiệu quả: tỷ lệ học viên lưu ≥ 3 từ/phiên hỏi Cô My tăng tối thiểu 40%.
   4. **Vị trí/Tính năng cụ thể:** Thông báo phản hồi trong `PersonalGeminiKeyWizard.tsx` khi bấm `Kiểm tra khóa ngay` (`handleTestAndSave`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Có lần mình copy thiếu 2 ký tự cuối hoặc dính chữ `"API key: "` phía trước, báo lỗi chung chung `"Mã khóa chưa đúng định dạng chuẩn của Google..."` khiến mình không biết là copy thiếu hay Google chưa kích hoạt.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự động trích xuất chuỗi khớp regex `AIza[0-9A-Za-z_-]{20,}` nếu người dùng lỡ dán kèm chữ thừa, và báo cụ thể `"Mã mới có 24 ký tự (chuẩn thường 39 ký tự), bạn bấm nút Copy hình 2 tờ giấy bên Google AI Studio nhé"`. Đo hiệu quả: giảm ≥ 60% lỗi `invalid_format` ở endpoint `/api/ai/verify-key`.
   5. **Vị trí/Tính năng cụ thể:** Header của `TutorDrawerPanel.tsx` trong `ExamStudio`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi gắn khóa cá nhân xong vào phòng thi, nhìn vào khung chat Cô My không thấy dấu hiệu nào cho biết hiện đang chạy bằng khóa cá nhân hay lượt gói, khiến mình cứ lo bị trừ mất 3 lượt/ngày của gói Tự Học.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị 1 pill nhỏ gọn ở góc phải header `TutorDrawerPanel` (cạnh nút `Giọng bật`): `Khóa cá nhân · Không giới hạn` (màu xanh lá) hoặc `Còn X/3 lượt hôm nay`. Đo hiệu quả: 100% người dùng BYOK nhận biết đúng trạng thái kết nối mà không phải mở lại `AccountProfileModal`.

---

### U182 — Trần Thị Ngọc Ánh · Sinh viên năm 4 Sư phạm Ngữ văn (Hỏi vặn sâu 5 lượt)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U182` · Học viên gói Pro học sâu, thích phản biện & hỏi nối tiếp nhiều lượt
   - **Trình độ & Gói đang dùng:** TOEIC ~680, mục tiêu 800+ để xin dạy trường tư thục · Gói **Gia Sư Pro tháng** (`59.000đ/tháng`)
   - **Thiết bị & Bối cảnh thật:** MacBook Air M2, trình duyệt Safari, dùng Wi-Fi nhà riêng ở Đống Đa (Hà Nội), học đều 1,5 tiếng mỗi tối, cuối tuần làm đề thi thử full 200 câu.
   - **Mục tiêu & Nỗi đau chính:** Sau mỗi đề `Thi thử (mock)`, Ánh luôn vào chế độ `Review` chữa từng câu Part 7 sai và hay hỏi vặn Cô My 4–5 câu liên tiếp để hiểu tận gốc paraphrase, nhưng rất khó chịu nếu AI trả lời lặp khuôn.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Làm xong bài `WordNest TOEIC 750–850 · Bộ 1 (RC)` ở chế độ `Thi thử (mock)` → bấm Nộp bài → tự chuyển sang chế độ `review`.
   - Bấm vào câu 184 (Part 7 double passage) làm sai → mở `TutorDrawerPanel` bấm `Hỏi sâu thêm Cô My` (Lượt 1) → hỏi tiếp Lượt 2: `"Sao đoạn email thứ hai nhắc tới deadline thứ Sáu mà đáp án lại chọn C vậy cô?"` → hỏi Lượt 3: `"Cụm 'tentatively scheduled' ở đây mang sắc thái gì?"` → phát hiện cả Lượt 2 lẫn Lượt 3 Cô My đều **lặp lại nguyên khung 3 mục `### Đáp án & Dịch nghĩa / ### Phân tích nhanh / ### Từ vựng & Điểm cần nhớ`** y như Lượt 1! (Do trong chế độ `review`, `ExamStudio` gửi `trigger: 'review'` nên server không nhận diện `isFollowUpTurn`).
   - Tuần thứ 3 của tháng, Ánh chạm mốc lượt hỏi thứ 201 trong gói Pro → đang quen giọng `Cô My · Aoede` ấm tự nhiên thì sang câu tiếp theo giọng đột ngột đổi sang `Hoài My + Ava` nghe sắc và ngắt quãng hơn mà không hề có dòng thông báo nào.

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Giọng `Cô My · Aoede` ở 200 lượt đầu nghe cực kỳ có hồn, nhấn nhá đúng chỗ bẫy đề khiến cảm giác chữa bài đỡ mệt hơn hẳn tự đọc text.
     2. Chế độ `Học kèm AI (tutor)` (lúc luyện lẻ chưa nộp bài) hỏi nối tiếp 4–5 lượt cực mượt, Cô My nhớ rõ mình vừa thắc mắc ý gì ở lượt trước.
     3. Không có mấy câu mở đầu giả tạo kiểu *"Chào bạn, câu hỏi rất hay!"* — vào thẳng vấn đề đúng phong cách giáo viên giỏi.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Sao lúc đang luyện lẻ thì Cô My đối đáp thông minh lắm, mà cứ nộp bài thi thử xong sang chế độ chữa bài là hỏi câu thứ hai cô lại chép nguyên bài giải 3 mục từ đầu ra thế?"*
   - **Điểm hài lòng:** `8.5/10` · **Xác suất quay lại:** `92%` · **Xác suất trả tiền:** `85%` (Chắc chắn gia hạn tiếp sang gói 3 tháng nếu sửa lỗi chữa bài Review và báo rõ mốc 200 lượt Aoede).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Logic nhận diện lượt nối tiếp `isFollowUpTurn` trong `src/app/api/exam-tutor/route.ts` kết hợp với `ExamStudio.tsx` khi ở chế độ `mode === 'review'`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi học viên nộp bài thi thử và vào chế độ chữa bài (`review`), mỗi tin nhắn hỏi thêm đều gửi `trigger: 'review'` nên server luôn đánh dấu `isFollowUpTurn = false`. Hậu quả là lượt 2, 3, 4, 5 hỏi vặn lại Cô My vẫn lặp lại nguyên 3 thẻ `Đáp án & Dịch nghĩa`, `Phân tích nhanh`, `Từ vựng & Điểm cần nhớ` gây dài dòng, mất cảm giác trò chuyện 1-1.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép `isFollowUpTurn = (trigger === 'student_ask' || trigger === 'review') && priorTeacherTurns.length > 0 && !asksNewQuestionNum && !asksFullReexplain` (với tin nhắn do học viên gõ/chọn chip). Đo hiệu quả: 100% lượt hỏi nối tiếp trong chế độ `review` xuất định dạng hội thoại ngắn 3–6 dòng không lặp khung 3 mục.
   2. **Vị trí/Tính năng cụ thể:** Cơ chế chuyển giọng từ `Aoede` (lượt 1–200) sang `Hoài My + Ava` (lượt 201–600) giữa `/api/tutor-tts` (`X-WordNest-Voice-Policy: pro_hoaimy_eco`) và `useTutorVoice.ts` / `TutorDrawerPanel.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Đang nghe giọng Aoede mượt suốt 3 tuần, tới lượt 201 giọng tự đổi sang Hoài My ghép Ava nghe khác hẳn chất giọng mà giao diện không báo 1 câu, làm học viên tưởng app bị lỗi âm thanh hoặc tụt chất lượng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đọc header `X-WordNest-Voice-Policy` trong `useTutorVoice.ts`; khi chạm mốc 190/200 hiện thông báo nhẹ 1 lần ở thanh trên khung chat, và khi chuyển sang `pro_hoaimy_eco` hiển thị banner lịch sự có thể đóng: *"Bạn đã dùng hết 200 lượt giọng Aoede tháng này — Cô My tiếp tục kèm bạn 400 lượt còn lại bằng giọng Hoài My + Ava mượt mà."* Đo hiệu quả: giảm ≥ 80% thắc mắc/báo lỗi "giọng Cô My tự dưng đổi" ở nhóm Pro dùng nhiều.
   3. **Vị trí/Tính năng cụ thể:** Giới hạn bộ nhớ ngữ cảnh `chatHistory.slice(-6)` trong `tutor-prompt.server.ts` cho các câu Part 7 phức tạp.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi mình tranh luận sâu 5–6 lượt trên 1 bài đọc 3 đoạn (triple passage) — hỏi từ vựng, hỏi suy luận tác giả, hỏi đối chiếu bảng giá — tới lượt thứ 5 Cô My bắt đầu quên mất câu giải thích ở lượt 1.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Giữ cố định 1 bản tóm tắt ngắn (≤ 200 ký tự) của Lượt 1 cùng câu hỏi + 6 lượt gần nhất trong prompt nối tiếp, hoặc tăng cửa sổ lên 8 lượt cùng `questionId`. Đo hiệu quả: giảm lỗi mâu thuẫn ngữ cảnh ở lượt hỏi thứ 5–6 xuống dưới 5%.
   4. **Vị trí/Tính năng cụ thể:** Nút `Nghe cô giảng` trên từng bong bóng chat trong `TutorChatMessagesList.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Giọng giảng ~15–20 giây chỉ có nút `Nghe cô giảng` / `Đang giảng · Dừng`, không có thanh tiến trình hay nút tạm dừng (Pause) — lỡ có người gọi hoặc muốn ghi chép 1 cụm từ là bấm Dừng rồi phải nghe lại từ đầu câu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm trạng thái `Tạm dừng` / `Tiếp tục` và thanh tiến trình mỏng (hoặc nút tua lùi `↺ 5s`) ngay cạnh nút loa trên bong bóng đang phát. Đo hiệu quả: tăng tỷ lệ nghe trọn lời giảng ở các câu Part 7 dài thêm ≥ 25%.
   5. **Vị trí/Tính năng cụ thể:** Bộ đếm hạn mức trong `TutorDrawerPanel.tsx` cho người dùng Pro.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Muốn biết còn bao nhiêu lượt Aoede trong 200 lượt tháng này để "để dành" cho các câu Listening khó thì phải thoát phòng thi ra mở `AccountProfileModal` mới xem được.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiện tooltip/badge nhỏ ngay cạnh nút `Giọng bật` trong `TutorDrawerPanel` (hover/bấm hiện `Cô My: 182/600 · Giọng Aoede: 182/200 tháng này`). Đo hiệu quả: học viên chủ động tắt tự phát giọng ở câu dễ để tiết kiệm Aoede cho câu khó, tăng mức độ hài lòng về sự minh bạch gói Pro.

---

### U183 — Lê Quốc Bảo · Sinh viên năm 2 CNTT (Dùng Electron Desktop & Micro STT)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U183` · Học viên rành công nghệ, trải nghiệm bản Desktop Electron & Micro song ngữ
   - **Trình độ & Gói đang dùng:** TOEIC ~620, mục tiêu 800 để đi thực tập công ty outsource · Gói **Tự Học** (`149.000đ/năm`) + BYOK khóa cá nhân
   - **Thiết bị & Bối cảnh thật:** PC Windows 11 cài app **WordNest Desktop (Electron)**, dùng tai nghe gaming có micro rời, mạng cáp quang FPT tại ký túc xá ĐH Bách khoa Đà Nẵng, nói giọng miền Trung (Quảng Nam – Đà Nẵng).
   - **Mục tiêu & Nỗi đau chính:** Rất lười gõ bàn phím khi đang chữa đề Listening, muốn bấm nút Micro hỏi thẳng Cô My bằng giọng miền Trung xen từ tiếng Anh, đồng thời hay nghe tốc độ nhanh `1.08x` hoặc `1.25x` để tiết kiệm thời gian.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Gắn khóa Gemini cá nhân thành công trong 40 giây (rất dễ với dân IT) → mở `WordNest TOEIC 600–700 · Bộ 2 (LC)` trên Electron Desktop.
   - Bấm biểu tượng Micro trong `TutorChatInputBar` → vì là Electron nên app chạy `MediaRecorder -> /api/tutor-stt` → nói giọng Đà Nẵng: *"Cô ơi câu 47 từ itinerary trong băng nghe đọc nhanh quá, sao chọn đáp án B mà không chọn D?"* → bấm Micro lần 2 để dừng → `/api/tutor-stt` nhận khá chính xác cả chữ `itinerary` nhưng **tự động gửi thẳng** mà không cho sửa chữ bị nghe nhầm ở câu sau (nói *"invoice"* bị nghe thành *"in voice"*).
   - Mở `TeacherControlPanel` nghe thử lần lượt 5 giọng Gemini (`Aoede`, `Sulafat`, `Kore`, `Leda`, `Despina`) → chọn `Kore` (sắc nét) và chỉnh `Tốc độ nói` sang **`Nhanh nhẹ (1.08x)`** → quay lại hỏi Cô My thì phát hiện tốc độ đọc của `Kore` **không hề nhanh hơn chút nào** so với `Chuẩn (1x)` hay `Chậm rãi (0.92x)`! (Thử đổi sang `Hoài My` mới thấy nút tốc độ có tác dụng).

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Tính năng thu âm song ngữ `/api/tutor-stt` trên bản Electron bắt giọng miền Trung chêm từ tiếng Anh TOEIC (`itinerary`, `reimbursement`, `warehouse`) tốt hơn hẳn nhận diện mặc định của Windows/Chrome.
     2. Tốc độ stream NDJSON với khóa Gemini cá nhân rất nhanh (TTFT ~1,2–1,8 giây là chữ chạy và giọng vào ngay).
     3. Bộ 5 giọng Gemini đa dạng sắc thái — mình cực thích giọng `Kore` dứt khoát, chốt ý nhanh không rề rà.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Ơ kìa, bấm chọn tốc độ Nhanh nhẹ trong Cài đặt Cô My mà giọng Kore với Aoede vẫn đọc y chang tốc độ cũ, chắc code chưa gắn rate vào Gemini TTS rồi!"*
   - **Điểm hài lòng:** `8.0/10` · **Xác suất quay lại:** `88%` · **Xác suất trả tiền:** `75%` (Sẽ nâng cấp lên Gia Sư Pro mùa thi để khỏi dính giới hạn phút của key miễn phí).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Nút chỉnh `Tốc độ nói` (`0.92 / 1.0 / 1.08`) trong `TeacherControlPanel.tsx` kết nối với `useTutorVoice.ts` và `/api/tutor-tts`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `synthesizeGeminiHumanVoice` bỏ qua hoàn toàn tham số `rate`, và `useTutorVoice.ts` cũng không gán `audio.playbackRate = voiceRate || 1.0` cho đối tượng `Audio`. Kết quả là người dùng chọn `Chậm rãi` hay `Nhanh nhẹ` cho cả 5 giọng Gemini (`Aoede`, `Sulafat`, `Kore`, `Leda`, `Despina`) đều không có bất kỳ thay đổi nào, tạo cảm giác nút bị hỏng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gán trực tiếp `audio.playbackRate = voiceRate` (kèm `audio.preservesPitch = true`) trong `useTutorVoice.ts` cho luồng Gemini TTS, đồng thời bổ sung thêm mốc `0.85x` (cho người yếu) và `1.2x` (cho người học nhanh). Đo hiệu quả: 100% các mốc tốc độ tạo ra thay đổi tốc độ nghe đo được chính xác mà không méo tông giọng trên cả 10 preset.
   2. **Vị trí/Tính năng cụ thể:** Luồng sau khi `/api/tutor-stt` trả về `transcript` trong `TutorChatInputBar.tsx` (dòng 287–288).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện app tự động gọi `onSendMessage(spoken)` ngay lập tức sau khi nhận diện xong, không cho người dùng kiểm tra lại. Chỉ cần STT nghe nhầm số câu (`câu 47` thành `câu 41` do giọng miền Trung) là Cô My nhảy nhầm sang câu khác và tốn oan 1 lượt hỏi.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tùy chọn mặc định *"Điền vào ô chat để xem nhanh (nhấn Enter hoặc tự gửi sau 2,5 giây nếu không sửa)"* kèm nút `Hủy` ngay trên thanh input. Đo hiệu quả: giảm ≥ 70% trường hợp gửi nhầm câu hỏi do lỗi nhận diện giọng vùng miền.
   3. **Vị trí/Tính năng cụ thể:** Nút Micro trong `TutorChatInputBar.tsx` khi dùng bản Electron Desktop (`MediaRecorder`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Không có phím tắt (như giữ phím `Space` hoặc `Ctrl+M` để nói kiểu Push-to-Talk) và không có vạch sóng âm (VU meter) nên lúc thu âm trên PC dùng tai nghe rời không biết mic có đang nhận tiếng hay đang bị chọn nhầm micro webcam.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm thanh mức âm lượng động (audio level meter 5 vạch từ `AnalyserNode`) ngay trong banner `Đang thu âm · Xs / 60s` và hỗ trợ phím tắt `Alt+M` bật/tắt mic. Đo hiệu quả: giảm ≥ 60% lượt thu âm rỗng (`blob.size < 400` hoặc `"Chưa nghe rõ giọng nói"`).
   4. **Vị trí/Tính năng cụ thể:** Trạng thái chờ giữa lúc dừng Micro và lúc `/api/tutor-stt` trả lời trong `TutorChatInputBar.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi bấm dừng mic, chỉ hiện chữ chung chung `"Đang xem câu hỏi..."` giống lúc Cô My đang nghĩ, không tách bạch bước `"Đang nghe & chép lại câu hỏi của bạn..."` khiến tưởng mạng bị đơ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị rõ 2 pha trạng thái: `Đang chép giọng nói của bạn...` (khi gọi `/api/tutor-stt`) rồi chuyển sang `Cô My đang phân tích câu 47...` (khi gọi `/api/exam-tutor`). Đo hiệu quả: giảm tỷ lệ người dùng bấm hủy/gửi lại sớm trong 3 giây đầu xuống dưới 5%.
   5. **Vị trí/Tính năng cụ thể:** Luồng hủy ghi âm khi chuyển câu hỏi (`useEffect` dòng 126–134 trong `TutorChatInputBar.tsx`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Đang bấm Micro thu âm được 15 giây thì vô tình cuộn/bấm vào số câu bên đề để đối chiếu câu liên quan trong chùm Part 3 (47–49) → micro bị hủy sạch không báo 1 câu, mất trắng câu vừa nói.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chỉ hủy ghi âm khi đổi đề thi, hoặc giữ nguyên bản thu khi chuyển câu trong cùng cụm Part 3–4/Part 7 và hiện toast nhắc nhẹ *"Đang giữ bản ghi âm, bấm Micro để gửi cho câu hiện tại"*. Đo hiệu quả: loại bỏ 100% tình huống mất oan câu hỏi đang nói dở khi xem chùm 3 câu Part 3–4.

---

### U184 — Phạm Thu Hương · Nhân viên Nhân sự HR 27 tuổi (Gói Free trên iPhone)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U184` · Người đi làm dùng thử gói Free trên điện thoại nhỏ
   - **Trình độ & Gói đang dùng:** TOEIC ~450, mất gốc ngữ pháp, cần 600 để chuyển sang công ty đa quốc gia · Gói **Trải Nghiệm (`free` · 0đ)**
   - **Thiết bị & Bối cảnh thật:** iPhone 14 Pro (màn hình dọc ~390px), Safari iOS, dùng 4G Viettel lúc nghỉ trưa 30 phút tại văn phòng ở Cầu Giấy (Hà Nội) với tai nghe Bluetooth.
   - **Mục tiêu & Nỗi đau chính:** Muốn test thử Cô My xem có thật sự dễ hiểu như lời quảng cáo trước khi bỏ tiền mua gói Pro, nhưng chỉ có đúng 3 lượt Free/ngày và màn hình điện thoại nhỏ.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào `WordNest TOEIC 450–550 · Bộ 1 (RC)` ở chế độ `Học kèm AI (tutor)` → trước khi hỏi bài, Hương tò mò mở biểu tượng cài đặt `TeacherControlPanel` để chọn giọng Cô My hợp tai → bấm nút `Nghe thử` trên 3 giọng `Aoede`, `Sulafat`, `Despina`. (Không hề biết mỗi cú bấm `Nghe thử` đã **trừ mất 1 lượt `aoede_turns`** vì `handleAuditionVoice` không truyền `turnId` và dùng chung `/api/tutor-tts`!).
   - Quay ra hỏi Cô My câu 102 (Lượt 1) → giọng tự rơi thẳng xuống `Hoài My + Ava` thay vì `Aoede` như vừa nghe thử! Hỏi tiếp câu 105 và 108 → tới câu 112 bấm hỏi lượt thứ 4 thì câu hỏi của Hương vẫn hiện trong khung chat, còn trên đỉnh màn hình chỉ thoáng qua 1 toast đỏ báo hết 3 lượt miễn phí hôm nay rồi biến mất sau vài giây.
   - Trên iPhone, khi Cô My gạch vàng dẫn chứng trên đề, Hương đang ở tab `Cô My` nên không hề thấy vết gạch nào cho tới khi tự bấm chuyển lại tab `Đề thi`, các nút `‹ / ›` nhảy câu trong `TutorDrawerPanel` nhỏ xíu (`28×28px`) bấm trượt mấy lần.

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Lúc bấm `Nghe thử` giọng `Aoede` và `Despina` thấy rất thích, dịu tai, không bị kiểu giọng Google Dịch khô khan.
     2. Có 15 câu đầu mở sẵn lời giải chi tiết miễn phí giúp người đi làm bận rộn tự đọc nhanh trước khi hỏi sâu.
     3. Giao diện màu giấy ấm dễ nhìn trên iPhone, buổi trưa đọc lâu không bị chói mắt.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Ủa sao lúc nghe thử giọng Aoede ngọt thế mà ra hỏi thật câu đầu tiên lại thành giọng khác? Với hết 3 lượt rồi mà không thấy nút nào bảo mua gói luôn ngay trong khung chat, cứ để tin nhắn của chị nằm trơ ra đó!"*
   - **Điểm hài lòng:** `6.5/10` · **Xác suất quay lại:** `72%` · **Xác suất trả tiền:** `55%` (Thích giọng Aoede nhưng bị tụt hứng vì hiểu nhầm giọng thật không giống bản nghe thử).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Nút `Nghe thử` (`handleAuditionVoice`) trong `TeacherControlPanel.tsx` gọi `/api/tutor-tts` với `TUTOR_VOICE_SAMPLE_SCRIPT`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mỗi lần bấm `Nghe thử` 1 trong 5 giọng Gemini đều gọi `/api/tutor-tts` không có `turnId`, bị `evaluateAndConsumeAoedePolicy` trừ thẳng 1 lượt `aoede_turns`! Học viên Free mới nghe thử 3 giọng đã cạn sạch 3 lượt Aoede trong ngày, tới lúc hỏi bài thật bị rơi sang Hoài My gây hiểu lầm nghiêm trọng ("treo đầu dê bán thịt chó").
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Xuất tĩnh sẵn 10 file MP3/OGG mẫu ngắn (`public/audio/voice-samples/<voiceId>.mp3`) cho câu `TUTOR_VOICE_SAMPLE_SCRIPT` để nút `Nghe thử` phát tức thì 0ms, 0đ API và tuyệt đối không trừ lượt `aoede_turns`. Đo hiệu quả: 0% lượt Aoede bị trừ oan do nghe thử, thời gian phát mẫu giảm từ ~2s xuống <150ms.
   2. **Vị trí/Tính năng cụ thể:** Xử lý lỗi HTTP 429 (`quotaExceeded: true`) trong `useExamTutorTurn.ts` (dòng 647–651) và khung hiển thị `TutorDrawerPanel.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi hết 3 lượt Free/ngày, tin nhắn vừa gửi của học viên vẫn bị giữ nguyên trong khung chat không có hồi âm, còn thông báo hết lượt chỉ là toast trôi nhanh vài giây rồi biến mất, không có nút nâng cấp tại chỗ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi API trả về `429 quotaExceeded`, chèn ngay 1 thẻ hệ thống bền vững bên dưới tin nhắn trong `TutorDrawerPanel` ghi rõ giờ reset (`00:00` giờ VN) + 1 nút mở thẳng `BillingCheckoutModal` dạng popup ngay trong phòng thi (không đá người dùng sang `/bang-gia`). Đo hiệu quả: tăng tỷ lệ bấm xem gói từ màn hết lượt Cô My lên ≥ 25% và không làm mất bài đang làm dở.
   3. **Vị trí/Tính năng cụ thể:** Bố cục chuyển đổi 2 tab `Đề thi` / `Cô My` trên Mobile 390px của `ExamStudio.tsx` khi Cô My trả về `<actions>` (`highlight` / `underline`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên điện thoại, học viên không thể xem song song đề và Cô My; khi Cô My gạch vàng dẫn chứng ở tab `Đề thi`, người dùng đang đứng ở tab `Cô My` hoàn toàn không biết cô đã đánh dấu lên bài.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi nhận `<actions>` có `highlight`/`underline` trên màn Mobile (`< lg`), hiển thị 1 chip xanh gọn ngay dưới câu trả lời của Cô My: `📍 Cô My vừa tô vàng 1 dẫn chứng trên đề — Xem ngay →` (bấm vào tự chuyển sang tab `Đề thi` và cuộn tới đúng câu). Đo hiệu quả: tăng tỷ lệ học viên Mobile xem lại dẫn chứng trên đề từ <15% lên ≥ 60%.
   4. **Vị trí/Tính năng cụ thể:** Thanh chuyển câu `‹ / select / ›` và nút `Giọng bật` trên đầu `TutorDrawerPanel.tsx` trên Mobile 390px.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nút `‹` và `›` chỉ rộng `28×28px` (`w-7 h-7`), dropdown câu hỏi cao `28px` (`h-7`), nút `Giọng bật` cao ~24px — dùng 1 tay cầm iPhone bấm rất hay trượt nhầm sang nút bên cạnh.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tăng chiều cao tối thiểu cụm điều hướng câu và nút `Giọng bật` trên Mobile lên `36–40px` (`min-h-[38px] min-w-[38px]`), tách khoảng cách `gap-2`. Đo hiệu quả: 0 lỗi tap-target dưới 36px trên Mobile audit và giảm thao tác bấm nhầm câu kế tiếp.
   5. **Vị trí/Tính năng cụ thể:** Khả năng nghe thử Cô My trên Safari iOS khi `voiceEnabled: true` và mạng 4G chậm.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Safari iOS chặn tự phát `new Audio(url).play()` nếu độ trễ phản hồi từ lúc bấm nút gửi tới lúc có audio vượt quá giới hạn gesture (~2–3 giây trên 4G); trong `useTutorVoice.ts`, lỗi `audio.play().catch(() => resolve())` bị nuốt im lặng nên mình tưởng loa bị hỏng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi `audio.play()` bị trình duyệt chặn (`NotAllowedError`), không nuốt lỗi im lặng mà làm nổi bật nút `Nghe cô giảng` (nhấp nháy nhẹ kèm chữ `Bấm để nghe Cô My (Safari chặn tự phát)`). Đo hiệu quả: 100% người dùng iOS biết ngay lý do và bấm nghe được trong 1 chạm.

---

### U185 — Võ Hoàng Nam · Bác sĩ nội trú năm 1 (Học trực đêm tắt tiếng & Flashcard)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U185` · Người học ca đêm luôn tắt tiếng, dùng Cô My đa điểm (`ExamStudio` + `FlashcardView`)
   - **Trình độ & Gói đang dùng:** TOEIC ~710, cần 850+ để săn học bổng nghiên cứu sinh nước ngoài · Gói **Gia Sư Pro 3 tháng** (`149.000đ/3 tháng`)
   - **Thiết bị & Bối cảnh thật:** iPad Air M1 (Safari) và Samsung Galaxy A54, hay tranh thủ học lúc trực đêm yên tĩnh ở bệnh viện tại Cần Thơ (23h30–1h30) nên bắt buộc tắt tiếng tuyệt đối (`Giọng tắt`).
   - **Mục tiêu & Nỗi đau chính:** Cần đọc chữ nhanh, súc tích, không bật loa làm ảnh hưởng đồng nghiệp phòng trực; hay kết hợp ôn thẻ từ hay quên (`FlashcardView`) với hỏi Cô My bẫy từ vựng chuyên sâu Part 7.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở `ExamStudio` đề `WordNest TOEIC 750–850 · Bộ 1 (RC)` → bấm tắt nút `Giọng bật` → `Giọng tắt` ở đầu `TutorDrawerPanel` → hỏi Cô My 12 câu Part 6–7 liên tiếp, đọc rất nhanh phần bảng trắng (`### Đáp án & Dịch nghĩa`, `### Phân tích nhanh`, `### Từ vựng & Điểm cần nhớ`) và hỏi thêm Lượt 2 về sắc thái khác nhau giữa `comply with`, `adhere to`, `conform to`.
   - Sang Tab `Từ vựng` → `Ôn hôm nay` (`FlashcardView`) → gặp từ hay quên `contingency` và `stipulate` → bấm `Gỡ từ hay quên cùng Cô My` (`InlineTeacherCoachButton` mode `leech_coach`) → đọc `Mẹo nhớ nhanh` + đặt thử 1 câu tiếng Anh nhờ Cô My sửa (`naturalRewrite`).

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Ở chế độ `Giọng tắt`, phần chữ bảng trắng của Cô My trình bày quá gọn, có phân tách thẻ màu xanh/vàng theo đầu mục nên liếc 5 giây là nắm ngay trọng tâm.
     2. Nút `Gỡ từ hay quên cùng Cô My` trong `FlashcardView` có ô cho mình tự đặt 1 câu rồi cô viết lại theo kiểu bản xứ (`Câu tự nhiên chuẩn bản xứ`) — nhớ từ cực sâu.
     3. Gói 3 tháng 149k (~50k/tháng) có 600 lượt/tháng rất hời cho người bận rộn trực đêm, không cần đau đầu tìm API Key.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Trực đêm tắt tiếng đọc bảng trắng Cô My sướng cực kỳ, giá mà học xong câu nào bấm 1 phát lưu thẳng mấy cụm từ cô vừa giảng vào sổ Flashcard luôn thì đỡ phải gõ lại!"*
   - **Điểm hài lòng:** `8.5/10` · **Xác suất quay lại:** `90%` · **Xác suất trả tiền:** `88%` (Sẽ gia hạn gói 3 tháng liên tục tới khi đạt 850+).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Dòng thẻ `### Từ vựng & Điểm cần nhớ` trong `TutorChatMessagesList.tsx` và liên kết sang Sổ từ FSRS.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi Cô My giảng phân biệt `comply with` vs `adhere to` kèm ví dụ siêu hay, mình muốn lưu thẳng cặp từ + ghi chú phân biệt đó thành thẻ Flashcard FSRS nhưng hiện không có nút lưu hay nút sao chép từng tin nhắn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung nút `Sao chép` ở chân mỗi tin nhắn Cô My và nút `+ Lưu thẻ FSRS` cạnh từng cụm từ trong mục `Từ vựng & Điểm cần nhớ` (gắn luôn ngữ cảnh câu đề vào phần ví dụ của thẻ). Đo hiệu quả: tăng số lượng từ xuất phát từ `ExamStudio` được ôn lại ở `FlashcardView` lên ≥ 35%.
   2. **Vị trí/Tính năng cụ thể:** Tiêu tốn luồng TTS khi người dùng đã tắt `Giọng tắt` (`voiceEnabled: false`) nhưng vẫn muốn đọc chữ nhanh hơn.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi mình đã tắt `Giọng tắt`, Cô My vẫn phải sinh trọn thẻ `<voice>...</voice>` (40–75 từ) trước rồi mới stream tới thẻ `<reply>` trên màn hình! Thành ra người tắt tiếng vẫn phải đợi thêm 1,5–2 giây "trống" lúc server sinh đoạn `<voice>` dù mình chẳng bao giờ nghe.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gửi cờ `voiceEnabled: false` lên `/api/exam-tutor`; nếu tắt tiếng thì cho prompt bỏ qua hoặc xuất `<voice>` sau `<reply>` để chữ `<reply>` chạy ra ngay từ giây thứ 0,5 (chỉ sinh TTS nếu sau đó user bấm thủ công `Nghe cô giảng`). Đo hiệu quả: giảm thời gian hiện chữ đầu tiên (TTFT chữ) cho chế độ tắt tiếng đi ≥ 45%.
   3. **Vị trí/Tính năng cụ thể:** Khung `InlineTeacherCoachButton.tsx` (`leech_coach`) trong `FlashcardView`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi mình đặt thử 1 câu và Cô My sửa ra `naturalRewrite` rất hay, chuyển sang thẻ tiếp theo rồi quay lại là toàn bộ mẹo nhớ (`memoryHookVi`) và câu sửa của Cô My bị xóa sạch, không lưu vào ghi chú của thẻ từ đó!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút `Ghim vào ghi chú thẻ này` trong `InlineTeacherCoachButton` để lưu `memoryHookVi` + `naturalRewrite` thẳng vào trường ghi chú của từ trong Sổ từ FSRS. Đo hiệu quả: giảm ≥ 50% tỷ lệ quên lại (`lapse rate`) ở các từ `leech` sau 7 ngày.
   4. **Vị trí/Tính năng cụ thể:** Thanh `activeReplyChips` trong `TutorChatInputBar.tsx` khi học viên đã quen dùng bảng trắng.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện chỉ hiện tối đa 2–3 chip (`activeReplyChips.slice(0, 3)`), đôi khi trên đề Đọc Part 7 câu gợi ý chip hơi chung chung (VD: *"Từ vựng & công thức"*) trong khi thứ người học band 700–850 cần nhất là *"So sánh câu này với bẫy gần đúng nhất"* hoặc *"Cho 1 câu luyện tương tự"*.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho prompt sinh `<chips>` thích ứng theo `learnerProfile.level`: mức 700+ ưu tiên chip dạng `Phân biệt sắc thái từ gần nghĩa`, `Chỉ paraphrase trong đoạn văn`, `Tạo 1 câu test nhanh`. Đo hiệu quả: tăng tỷ lệ bấm vào `replyChips` từ ~20% lên ≥ 45%.
   5. **Vị trí/Tính năng cụ thể:** Trạng thái nhớ thiết lập `Giọng tắt` giữa các lần mở phòng thi trên nhiều thiết bị (iPad + điện thoại Samsung).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mình tắt `Giọng tắt` trên iPad ở phòng trực, nhưng hôm sau mở điện thoại Samsung vào phòng thi thì cài đặt giọng lại mặc định bật (`voiceEnabled: true`), suýt phát tiếng Cô My giữa hành lang bệnh viện.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đồng bộ cấu hình `teacherSettings` (`voiceEnabled`, `pedagogy`, `tutorVoiceId`) lên tài khoản cloud (hoặc thêm nút `Chế độ im lặng nhanh` ngay màn hình chào "Chúc bạn thi tốt" trước khi vào phòng thi). Đo hiệu quả: 0 tình huống phát âm thanh ngoài ý muốn khi đổi thiết bị.

---

### U186 — Đặng Thị Thanh Thảo · Chuyên viên Xuất nhập khẩu 31 tuổi (Nỗi lo bảo mật & 2 thiết bị BYOK)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U186` · Người đi làm dùng 2 thiết bị (máy công ty + điện thoại), lo ngại bảo mật BYOK
   - **Trình độ & Gói đang dùng:** TOEIC ~560, mục tiêu 750 để làm việc với đối tác châu Âu · Gói **Tự Học** (`149.000đ/năm`) + BYOK
   - **Thiết bị & Bối cảnh thật:** Laptop Dell văn phòng (Windows 10, Chrome) dùng giờ nghỉ trưa + iPhone 13 dùng buổi tối ở Hải Phòng; không phải dân IT, rất nhạy cảm với việc lộ tài khoản Gmail công việc hay mất tiền oan.
   - **Mục tiêu & Nỗi đau chính:** Muốn học đồng bộ trên cả laptop công ty lẫn iPhone cá nhân bằng 1 lần cài đặt duy nhất, và yên tâm tuyệt đối rằng gắn khóa Gemini không đụng gì đến Gmail hay thẻ tín dụng của mình.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Buổi trưa trên laptop Dell công ty, Thảo mở `AccountProfileModal` → đọc phần `PersonalGeminiKeyWizard` → thấy dòng *"chỉ lưu cục bộ trên trình duyệt của bạn"* nên tạm yên tâm, tạo khóa trên Gmail cá nhân rồi dán vào kiểm tra báo xanh.
   - Hỏi Cô My 8 câu Part 5–6 về điều khoản hợp đồng/giao vận trong `WordNest TOEIC 600–700 · Bộ 1 (RC)` rất hài lòng.
   - Tối về mở WordNest trên iPhone 13 → vào học tiếp câu 135 bấm hỏi Cô My thì bị chặn báo hết 3 lượt miễn phí/ngày của gói Tự Học! Mở `AccountProfileModal` ra xem mới tá hỏa: ô `PersonalGeminiKeyWizard` trên iPhone trống trơn vì khóa không đồng bộ theo tài khoản, mà trên iPhone muốn vào lại `aistudio.google.com` để copy lại chuỗi 39 ký tự `AIza...` cực kỳ bất tiện.

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Có nút hình con mắt ẩn/hiện mã khóa và nút thùng rác xóa khóa ngay lập tức (`remove-personal-key-btn`), tạo cảm giác mình làm chủ được mã khóa.
     2. Cô My giải thích rất kỹ mấy cụm từ thương mại – xuất nhập khẩu (`shipment`, `customs clearance`, `invoice discrepancy`) sát thực tế công việc.
     3. Không ép buộc mua gói Pro mới được học full 5 bộ đề — gói Tự Học 149k/năm rất hợp lý.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Cài trên máy tính công ty xong xuôi rồi, tối về cầm iPhone lên lại bắt đi copy lại cái mã dài ngoằng từ Google lần nữa — mà máy công ty chị phải xóa lịch sử trình duyệt cuối tuần, chẳng lẽ tuần nào cũng cài lại?"*
   - **Điểm hài lòng:** `7.0/10` · **Xác suất quay lại:** `80%` · **Xác suất trả tiền:** `65%` (Cân nhắc nâng lên Pro 59k/tháng cho khỏe khỏi phải copy khóa qua lại giữa 2 máy).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Cơ chế lưu khóa chỉ cục bộ trình duyệt (`cloudSync.geminiApiKey` trong `localStorage`) tại `PersonalGeminiKeyWizard.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Vì WordNest cho phép dùng tối đa 2 thiết bị (laptop + điện thoại), việc chỉ lưu khóa trên 1 trình duyệt khiến học viên phải đăng nhập Google AI Studio trên điện thoại nhỏ xíu để copy lại khóa; hơn nữa người dùng máy công ty hay dọn cache trình duyệt sẽ bị mất khóa liên tục.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tùy chọn (opt-in toggle, mặc định tắt để giữ nguyên cam kết cục bộ) **"Đồng bộ khóa đã mã hóa AES-256 sang thiết bị thứ 2 của tôi"** hoặc tính năng **"Quét mã QR chuyển khóa nhanh từ máy tính sang điện thoại"** (mã QR hết hạn sau 60 giây, không lưu server). Đo hiệu quả: giảm thời gian gắn khóa trên thiết bị thứ 2 từ 4–5 phút xuống còn 10 giây.
   2. **Vị trí/Tính năng cụ thể:** Dòng cam kết bảo mật ở đáy `PersonalGeminiKeyWizard.tsx` (dòng 330–333).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Chỉ ghi 1 câu *"Khóa cá nhân chỉ lưu cục bộ trên trình duyệt của bạn, WordNest tuyệt đối không chia sẻ"* nhưng chưa giải đáp 2 nỗi sợ lớn nhất của người không rành IT: *"WordNest có đọc được email/Google Drive trong Gmail của tôi không?"* và *"Google có tự trừ tiền thẻ của tôi khi hết hạn mức miễn phí không?"*.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm 1 khối FAQ xổ gọn 2 dòng (`2 điều bạn hoàn toàn yên tâm`) ngay dưới ô nhập khóa: (1) Khóa chỉ cấp quyền gọi trí tuệ nhân tạo Gemini, **0% quyền đọc Gmail/Drive/Ảnh**; (2) Khóa miễn phí của Google **tự dừng khi chạm trần phút/ngày, không bao giờ tự thu phí**. Đo hiệu quả: tăng tỷ lệ bấm `Mở trang lấy khóa` ở nhóm người dùng >28 tuổi thêm ≥ 30%.
   3. **Vị trí/Tính năng cụ thể:** Trạng thái lỗi khi người dùng dùng máy công ty có tường lửa chặn hoặc khóa bị thu hồi (`formatByokAuthErrorMessage` trong `tutor-stream.server.ts`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi khóa gặp trục trặc HTTP 403 trên mạng công ty, khung chat hiện thông báo dài yêu cầu *"mở mục Hồ sơ & Cài đặt để kiểm tra hoặc xóa khóa"*, nhưng không có nút bấm trực tiếp để mở `AccountProfileModal` hay 1 nút `Tạm tắt khóa, dùng lượt hệ thống`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn 2 nút hành động ngay dưới thẻ cảnh báo lỗi khóa trong `TutorChatMessagesList`: `[Mở Cài đặt khóa]` và `[Tạm dùng lượt gói hôm nay]`. Đo hiệu quả: rút ngắn thời gian khôi phục phiên học từ ~90 giây xuống 1 cú click.
   4. **Vị trí/Tính năng cụ thể:** Hiển thị tên dự án / trạng thái kết nối sau khi lưu khóa trong `PersonalGeminiKeyWizard.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi quay lại mở `AccountProfileModal` sau 1 tuần, chỉ thấy badge xanh `Đã gắn khóa cá nhân` nhưng không biết khóa đó còn sống hay đã hết hạn/bị lỗi, và không biết lần cuối kiểm tra là bao giờ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị 4 ký tự đầu + 4 ký tự cuối (`AIza...9xQp`), thời điểm kiểm tra gần nhất, và nút nhỏ `Kiểm tra lại` luôn sẵn sàng. Đo hiệu quả: giúp người dùng tự chẩn đoán khóa hỏng trong 3 giây thay vì nhắn tin hỏi hỗ trợ.
   5. **Vị trí/Tính năng cụ thể:** Nút chuyển đổi thông minh giữa Tự Học + BYOK và Gia Sư Pro khi dùng trên Mobile.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Lúc mở iPhone thấy mất khóa và bị chặn hết 3 lượt/ngày, mình thực ra muốn bấm nâng cấp lên Pro 59k/tháng luôn cho đỡ phiền, nhưng thông báo lỗi 429 lại chỉ trôi qua như toast không dẫn lối rõ ràng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ở thẻ hết lượt cho gói `self_study` khi chưa có khóa trên thiết bị hiện tại, đưa đúng 2 lựa chọn đặt cạnh nhau: `[Gắn khóa Gemini (0đ)]` và `[Nâng Gia Sư Pro (59k/tháng · Không cần cài khóa)]`. Đo hiệu quả: tăng tỷ lệ nâng cấp tự nguyện từ Tự Học lên Pro thêm ≥ 12%.

---

### U187 — Bùi Đức Anh · Học sinh lớp 12 (Giọng Nghệ An dùng Micro Web Speech trên Android 4G)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U187` · Học sinh phổ thông vùng tỉnh dùng điện thoại Android tầm trung & giọng địa phương
   - **Trình độ & Gói đang dùng:** Mất gốc nặng (~320 TOEIC), mục tiêu 500+ để miễn học phần tiếng Anh năm nhất đại học · Gói **Trải Nghiệm (`free` · 0đ)**
   - **Thiết bị & Bối cảnh thật:** Xiaomi Redmi Note 12, trình duyệt Chrome Android, dùng 4G VinaPhone ở Vinh (Nghệ An), học buổi tối bằng tai nghe dây, nói giọng Nghệ An đặc trưng.
   - **Mục tiêu & Nỗi đau chính:** Gõ tiếng Anh trên điện thoại hay sai chính tả nên thích bấm nút Micro để hỏi Cô My bằng miệng, nhưng giọng địa phương + xen từ tiếng Anh rất dễ bị nhận sai.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào `WordNest TOEIC 450–550 · Bộ 1 (LC)` → mở Câu 8 (Part 2) → chuyển sang tab `Cô My` → bấm nút Micro trong `TutorChatInputBar`.
   - Vì là Chrome Android nên app kích hoạt `SpeechRecognition` (`lang = 'vi-VN'`) chứ không dùng `/api/tutor-stt`!
   - Đức Anh nhìn thấy thanh đỏ hiện `Đang thu âm · 0s / 60s` nhưng **con số `0s` đứng im không chạy** khiến tưởng mic bị treo.
   - Nói vào mic: *"Cô ơi câu 8 từ schedule họ đọc là sờ-ke-du hay là se-du mà em nghe không ra..."* — vừa ngập ngừng nửa giây để nghĩ chữ tiếp theo thì Chrome chốt `isFinal` và **tự động gửi phăng đi** chuỗi sai bét: *"cô ơi câu tám từ xe dù họ đọc là sợ kê du"* → mất oan 1 trong 3 lượt Free quý giá của cả ngày!

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Ở lượt thứ 2 Đức Anh gõ tay hỏi *"từ schedule đọc kiểu Anh và Mỹ khác nhau sao cô?"* thì Cô My giải thích siêu dễ hiểu, không dùng thuật ngữ ngữ âm khó nhằn.
     2. Có nút loa nhảy đúng mốc câu 8 Listening để nghe đi nghe lại đúng 1 câu không phải kéo thanh tua cả file 45 phút.
     3. Có sẵn 3 chip gợi ý câu hỏi nhanh dưới ô chat (`Soi dẫn chứng & bẫy`, `Chốt đáp án chi tiết`, `Từ vựng & công thức`) bấm 1 chạm đỡ phải gõ.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Trời ơi mới ngập ngừng có một giây mà nó tự gửi mất cái câu 'từ xe dù', tốn oan mất 1/3 lượt hỏi miễn phí cả ngày của em luôn!"*
   - **Điểm hài lòng:** `6.5/10` · **Xác suất quay lại:** `75%` · **Xác suất trả tiền:** `45%` (Học sinh chưa có tiền nhiều, chỉ mua khi chắc chắn micro và đề hợp máy Android).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Nhánh `SpeechRecognition` (`lang = 'vi-VN'`) trong `TutorChatInputBar.tsx` (dòng 363–389).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên mọi trình duyệt Web (Chrome/Android/Safari), app ưu tiên `Web Speech API` chỉ khóa cứng 1 ngôn ngữ `vi-VN`, khiến mọi từ tiếng Anh người học đọc vào đều bị ép thành tiếng Việt vô nghĩa (`schedule` → `xe dù`); tệ hơn nữa là dòng `if (finalText.trim()) { ... onSendMessage(finalText.trim()); }` tự động gửi đi không hỏi ý kiến người dùng, làm cháy lượt Free ngay lập tức khi ngập ngừng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Không bao giờ auto-send sau khi nhận diện giọng nói: chỉ đổ chữ vào ô `chatInput` (có thể chọn nối tiếp nếu nói thêm) để học viên liếc mắt sửa 1 từ rồi bấm `Gửi`. Đồng thời thêm nút chuyển `Mic AI song ngữ Việt–Anh` (gọi `/api/tutor-stt`) ngay trên trình duyệt Web thay vì chỉ bật cho Electron. Đo hiệu quả: giảm tỷ lệ câu hỏi sai chính tả từ mic xuống dưới 10% và 0% trường hợp cháy lượt do tự gửi câu cụt.
   2. **Vị trí/Tính năng cụ thể:** Banner đồng hồ `tutor-mic-timer-banner` (`Đang thu âm · {micRecordSec}s / 60s`) trong `TutorChatInputBar.tsx` (dòng 454–476).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở nhánh Web Speech API, `setListeningMic(true)` làm hiện banner `Đang thu âm · 0s / 60s`, nhưng `setInterval` đếm giây chỉ được chạy ở nhánh `!SpeechRec` (`MediaRecorder`). Kết quả là số `0s` đứng im bất động trên mọi điện thoại Android/Chrome, làm người dùng nghĩ mic đang lỗi.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khởi chạy đồng hồ đếm giây cho cả nhánh Web Speech (hoặc thay bằng chữ `"Đang nghe... nói xong hãy kiểm tra chữ ở ô dưới rồi bấm Gửi"` kèm chấm đỏ nhấp nháy). Đo hiệu quả: 100% thiết bị Web hiển thị trạng thái thu âm chính xác, không còn bug đóng băng `0s`.
   3. **Vị trí/Tính năng cụ thể:** Chế độ `Socratic` mặc định đối với người mất gốc (~320 TOEIC) khi hỏi Cô My.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người mất gốc chỉ còn 3 lượt/ngày mà nếu lỡ hỏi câu mở (không chứa chữ "đáp án" hay "giải thích") ở chế độ gợi mở, Cô My chỉ gợi ý lửng lơ khiến học sinh phải tốn thêm lượt thứ 2 để hỏi lại đáp án, trong khi họ không biết có nút đổi sang `Giải thích chi tiết thẳng` trong `TeacherControlPanel`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi `learnerProfile.level === 'beginner'` (hoặc tài khoản Free chỉ còn ≤ 2 lượt), mặc định dùng `direct` hoặc đặt 1 nút gạt nhanh `Gợi mở | Giảng thẳng` ngay trên header `TutorDrawerPanel`. Đo hiệu quả: tăng tỷ lệ học viên mất gốc hiểu bài ngay trong 1 lượt hỏi lên ≥ 85%.
   4. **Vị trí/Tính năng cụ thể:** Thông tin hạn mức 3 lượt/ngày và thời điểm reset cho gói Free.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Học sinh không biết mình đang ở lượt 1/3, 2/3 hay 3/3 trước khi bấm gửi; hết lượt rồi chỉ thấy bảo *"quay lại vào ngày mai"* chứ không nói rõ là 0h đêm hay sau 24 tiếng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị rõ `Còn 2/3 lượt Cô My hôm nay` ngay phía trên ô chat của gói Free và ghi rõ `Tự làm mới lúc 00:00 hằng ngày (giờ VN)` khi hết lượt. Đo hiệu quả: giảm 100% tình trạng học sinh bất ngờ bị chặn giữa câu hỏi quan trọng.
   5. **Vị trí/Tính năng cụ thể:** Bàn phím ảo Android đẩy giao diện `TutorChatInputBar` khi đang ở tab `Cô My` trên màn hình 390px.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên Chrome Android, khi mở bàn phím gõ câu hỏi, 3 thẻ `activeReplyChips` vẫn chiếm thêm 2 hàng ngay phía trên ô input nên khung xem câu trả lời phía trên bị ép lại chỉ còn đúng vài dòng chữ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự động thu gọn hàng `activeReplyChips` thành thanh cuộn ngang 1 dòng (`overflow-x-auto whitespace-nowrap`) hoặc ẩn tạm khi `chatInput` đang focus trên Mobile `< 640px`. Đo hiệu quả: tăng không gian đọc tin nhắn Cô My khi đang gõ trên điện thoại thêm ~90–120px.

---

### U188 — Hoàng Mỹ Duyên · Kế toán trưởng 36 tuổi (Bỏ cuộc giữa chừng ở Wizard BYOK)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U188` · Người đi làm U40 mù công nghệ, đọc `/huong-dan` làm theo Wizard gắn khóa Gemini
   - **Trình độ & Gói đang dùng:** TOEIC ~420, cần 550 để làm việc với sếp Nhật tại KCN VSIP Bình Dương · Gói **Tự Học** (`149.000đ/năm`)
   - **Thiết bị & Bối cảnh thật:** Laptop HP chạy Windows 11, trình duyệt Microsoft Edge, mạng Wi-Fi gia đình tại Thủ Dầu Một (Bình Dương), học 30 phút mỗi tối sau khi cho 2 con ngủ.
   - **Mục tiêu & Nỗi đau chính:** Mua gói 149k/năm vì nghe tư vấn là gắn khóa miễn phí xong hỏi Cô My thoải mái cả năm, nhưng khi tự làm theo hướng dẫn thì bị rối ở Google AI Studio và bỏ cuộc.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở trang `/huong-dan` đọc phần `"3. Gắn khóa Gemini cá nhân trong 60 giây"` → thấy Bước 3 ghi: *`dán khóa và bấm "Kiểm tra & Lưu khóa" thấy báo đèn xanh là xong!`*.
   - Đăng nhập WordNest → mở `AccountProfileModal` → tìm mãi không thấy nút nào tên `"Kiểm tra & Lưu khóa"`, chỉ thấy nút **`Kiểm tra khóa ngay`** (`PersonalGeminiKeyWizard.tsx`).
   - Bấm link sang Google AI Studio → thấy giao diện tiếng Anh dày đặc (`API keys`, `Projects`, `Pricing`, `Free tier`, `Create API key`), bấm thử `Create API key` thì Google bắt chọn project mà danh sách trống trơn phải tạo project mới tên tiếng Anh → Duyên sợ làm hỏng tài khoản Gmail dùng nộp thuế điện tử nên đóng tab luôn, quay lại chịu đựng giới hạn 3 lượt Cô My/ngày của gói Tự Học.

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. 3 lượt Cô My miễn phí mỗi ngày của gói Tự Học trả lời cực kỳ dễ thương và dễ hiểu, đọc 3 lượt buổi tối cũng gỡ được đúng 3 câu khó nhất.
     2. Toàn bộ 200/200 câu lời giải tĩnh tiếng Việt đã mở hết ở gói Tự Học nên dù chưa gắn được khóa vẫn tự học tốt.
     3. Giao diện `/huong-dan` chữ to, sạch sẽ, không quảng cáo rối mắt.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Trang hướng dẫn viết một đằng, nút trong app ghi một nẻo, xong qua bên Google toàn chữ tiếng Anh dự án với thanh toán, chị lớn tuổi rồi nhìn sợ bấm nhầm mất tiền lắm nên thôi nghỉ cài luôn!"*
   - **Điểm hài lòng:** `6.0/10` · **Xác suất quay lại:** `70%` · **Xác suất trả tiền:** `60%` (Sẵn sàng trả thêm tiền chênh lệch nâng lên Pro 59k/tháng nếu có nút nâng cấp bù chênh lệch dễ hiểu, khỏi phải cài khóa).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Sự sai lệch nhãn nút giữa `/huong-dan` (`src/app/huong-dan/page.tsx` dòng 93: `"Kiểm tra & Lưu khóa"`) và `PersonalGeminiKeyWizard.tsx` (dòng 283: `"Kiểm tra khóa ngay"`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người không rành công nghệ thường đọc từng chữ trong hướng dẫn rồi soi đúng chữ đó trên màn hình. Thấy khác tên nút khiến họ nghi ngờ mình đang mở nhầm chỗ hoặc app cũ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đồng bộ 100% nhãn nút thành **`Kiểm tra & Lưu khóa`** ở cả `PersonalGeminiKeyWizard.tsx` lẫn `/huong-dan` (và thêm chú thích rõ: đèn xanh sáng = đã tự động lưu). Đo hiệu quả: 0 lỗi lệch tài liệu/UI qua bộ test nội dung.
   2. **Vị trí/Tính năng cụ thể:** Trang `/huong-dan#khoa-gemini` và `PersonalGeminiKeyWizard.tsx` đối với người lần đầu vào Google AI Studio chưa có Project.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Cả hai nơi đều viết *"chọn dự án mặc định"*, nhưng từ 2025–2026 nhiều tài khoản Gmail mới vào Google AI Studio không có sẵn dự án nào mà phải bấm tạo project mới hoặc tick 2 ô điều khoản trước. Không có hình chụp từng bước khiến nhóm U35–U50 bỏ cuộc tới hơn một nửa.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Làm 1 slide ảnh 4 bước thật (chụp màn hình Google AI Studio tiếng Anh kèm khung chú thích tiếng Việt từng nút bấm + xử lý trường hợp "chưa có Project thì bấm Create project") nhúng ngay trong modal wizard và `/huong-dan`. Đo hiệu quả: tỷ lệ hoàn tất BYOK của nhóm không chuyên IT tăng từ <40% lên ≥ 80%.
   3. **Vị trí/Tính năng cụ thể:** Kênh hỗ trợ nhanh khi người dùng kẹt trong `PersonalGeminiKeyWizard.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi người dùng lớn tuổi mở `aistudio.google.com` và bị kẹt, trong `PersonalGeminiKeyWizard` không có nút *"Bí quá? Xem video 45s"* hay *"Không muốn cài đặt? Đổi sang Gia Sư Pro bấm là học ngay"*.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đặt 1 dòng giải pháp ngay chân `PersonalGeminiKeyWizard`: `[Xem video hướng dẫn 45 giây]` · `[Ngại cài đặt? Nâng Gia Sư Pro chỉ 59k/tháng]`. Đo hiệu quả: chuyển hóa trực tiếp nhóm ngại kỹ thuật sang Pro thay vì bỏ dở trải nghiệm Cô My.
   4. **Vị trí/Tính năng cụ thể:** Chính sách hiển thị giá nâng cấp từ gói `Tự Học (149k/năm)` lên `Gia Sư Pro` trong `AccountProfileModal` / `BillingCheckoutModal`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mình vừa đóng 149k gói Tự Học tuần trước, giờ ngại gắn khóa muốn lên Pro thì bảng giá vẫn hiện full 59k/tháng hoặc 149k/3 tháng mà không giải thích gói Tự Học 1 năm cũ của mình có bị mất không hay được bảo lưu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị dòng giải thích rõ trong `BillingCheckoutModal` khi tài khoản đang ở gói `self_study`: *"Thời hạn 1 năm gói Tự Học của bạn vẫn được bảo lưu đầy đủ sau khi hết chu kỳ Gia Sư Pro"*. Đo hiệu quả: tăng tỷ lệ nâng cấp từ Tự Học lên Pro của nhóm ngại BYOK thêm ≥ 20%.
   5. **Vị trí/Tính năng cụ thể:** Khuyên dùng Gmail phụ trong `PersonalGeminiKeyWizard.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người đi làm kế toán/tài chính rất sợ dùng Gmail chính (gắn ngân hàng, thuế, bảo hiểm) để đăng nhập dịch vụ API mới, nhưng hướng dẫn không nhắc họ hoàn toàn có thể dùng 1 Gmail phụ bất kỳ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm mẹo 1 dòng ở Bước 1: *"Mẹo: Bạn có thể đăng nhập bằng Gmail cá nhân hoặc Gmail phụ đều được — chỉ cần không dính tài khoản công ty bị quản trị viên khóa AI Studio."* Đo hiệu quả: giảm rào cản tâm lý an toàn tài khoản ở nhóm nhân sự văn phòng.

---

### U189 — Ngô Tấn Phát · Sinh viên năm 3 Logistics (Chuyên Listening & Dictation Coach)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U189` · Học viên chú trọng kỹ năng Nghe (Listening Part 3–4 + Nghe chép Dictation)
   - **Trình độ & Gói đang dùng:** TOEIC Reading 380 nhưng Listening mới 260, mục tiêu 750+ · Gói **Gia Sư Pro 3 tháng** (`149.000đ/3 tháng`)
   - **Thiết bị & Bối cảnh thật:** MacBook Pro 14 inch + tai nghe chụp tai Sony WH-1000XM5, dùng Wi-Fi nhà tại Gò Vấp (TP.HCM), học 1 tiếng mỗi tối tập trung trị bệnh "nghe nối âm bị hụt".
   - **Mục tiêu & Nỗi đau chính:** Cần Cô My chỉ rõ từng chỗ nối âm, nuốt âm và giọng Anh/Úc trong đề TOEIC Listening và video `DictationPlayerStudio`, đồng thời nghe Cô My đọc chậm cụm từ tiếng Anh để bắt chước theo.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào `WordNest TOEIC 600–700 · Bộ 1 (LC)` ở chế độ `Học kèm AI (tutor)` → nghe câu 53–55 (Part 3 giọng Úc/Anh) → bấm nút loa phát đúng mốc câu 53 → bấm `Hỏi sâu thêm Cô My` hỏi: `"Khúc giây 21:40 người đàn ông nói câu gì mà nghe giống 'gonna check it out' vậy cô?"`.
   - Cô My nhận diện chính xác `activeAudioContext` + Transcript nạp sẵn, chép nguyên văn câu nói, giải thích bẫy nối âm và phát giọng `Aoede` đọc rõ cụm tiếng Anh bọc `<en>...</en>` cực kỳ đã tai!
   - Sang Tab `Nghe video` → mở 1 bài TED trong `DictationPlayerStudio` → chép sai cụm `"kind of out of nowhere"` → bấm nút **`Hỏi Cô My nối âm / nghe nhầm`** (`InlineTeacherCoachButton` mode `dictation_coach`) → nhận được `phoneticBreakdown` rất chuẩn, nhưng **không có nút loa để nghe Cô My đọc mẫu chậm chỗ nối âm đó**, và cũng không có ô hỏi tiếp câu thứ 2!

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Trong phòng thi Listening, Cô My biết chính xác mình đang dừng băng ở giây bao nhiêu và chép chuẩn từng từ Transcript, không bao giờ nói kiểu "cô không nghe được file audio".
     2. Giọng `Cô My · Aoede` khi đọc đề Nghe tự đọc lại nguyên câu đáp án tiếng Anh rõ âm rồi dịch gọn — đeo tai nghe Sony nghe rất đã, đúng cảm giác học 1-1.
     3. Ở `DictationPlayerStudio`, nút `Hỏi Cô My nối âm / nghe nhầm` chỉ thẳng chỗ nào nuốt âm `/t/`, nối âm sang nguyên âm sau.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Cô My trong phòng thi Listening đỉnh 10 điểm, mà qua bên Nghe video bấm hỏi nối âm lại chỉ ra toàn chữ, không cho bấm nghe cô đọc chậm cái chỗ nối âm đó thì hơi tiếc!"*
   - **Điểm hài lòng:** `9.0/10` · **Xác suất quay lại:** `95%` · **Xác suất trả tiền:** `90%` (Rất ưng gói Pro 3 tháng, đã rủ thêm 2 bạn cùng lớp Logistics dùng).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Component `InlineTeacherCoachButton.tsx` (mode `dictation_coach`) trong `DictationPlayerStudio`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong `InlineTeacherCoachButton`, lời giải nối âm (`mentorReplyVi` + `phoneticBreakdown`) chỉ hiển thị văn bản tĩnh (`stripSpeechMarkup`), hoàn toàn không có nút phát giọng Cô My (`/api/tutor-tts`) hay nút nghe riêng từng cụm tiếng Anh tốc độ chậm `0.75x`. Học nghe nối âm mà chỉ nhìn chữ thì hiệu quả sư phạm giảm một nửa.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung nút loa `Nghe cô phân tích` (dùng cùng hook `useTutorVoice`) ở góc trên thẻ `InlineTeacherCoachButton` và nút loa nhỏ `0.75x` cạnh mỗi cụm trong `phoneticBreakdown`. Đo hiệu quả: tăng tỷ lệ chép đúng ngay ở lượt nghe lại kế tiếp của học viên `DictationPlayerStudio` lên ≥ 75%.
   2. **Vị trí/Tính năng cụ thể:** Tương tác hỏi nối tiếp trong `InlineTeacherCoachButton.tsx` (mode `dictation_coach`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện chỉ `leech_coach` có ô input đặt câu, còn `dictation_coach` hoàn toàn "đóng cứng" sau 1 lượt trả lời — muốn hỏi thêm *"từ này ở giọng Anh–Anh đọc khác sao cô?"* là chịu thua.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm 1 ô input nhỏ + 2 chip gợi ý (`Đọc chậm cụm này`, `Khác gì giọng Anh–Anh?`) ngay dưới thẻ `dictation_coach`. Đo hiệu quả: tăng tương tác chuyên sâu tại tab `Nghe video` thêm ≥ 30%.
   3. **Vị trí/Tính năng cụ thể:** Xử lý thẻ `<en>...</en>` trong `/api/tutor-tts/route.ts` (dòng 84–88) khi dùng giọng Gemini (`Aoede`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi Cô My đọc lời giảng Listening bằng `Aoede`, vì code gỡ sạch thẻ `<en>` trước khi gửi `gemini-3.8-flash-lite-tts`, thỉnh thoảng những cụm tiếng Anh dài 5–6 từ được đọc hơi nhanh theo nhịp tiếng Việt chứ không tự hạ chậm `-10%` như mô tả trong `tutor-voices.ts` (*"tiếng Anh đọc chậm rãi và rõ âm hơn"*).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chèn dấu ngắt nhịp nhẹ (`, ` hoặc `... `) quanh cụm `<en>...</en>` dài >3 từ hoặc thêm nút phát riêng câu đáp án tiếng Anh tốc độ `0.85x` ở dưới bong bóng Cô My cho đề Listening. Đo hiệu quả: cải thiện độ rõ âm tiếng Anh trong bài giảng Listening theo đánh giá người học lên ≥ 90%.
   4. **Vị trí/Tính năng cụ thể:** Đếm lượt tiêu thụ của `InlineTeacherCoachButton` (`/api/tutor-companion` dùng `GENERAL_AI_DAILY_LIMITS`) so với lượt Cô My chính.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mình bấm hỏi Cô My ở `DictationPlayerStudio` 15 lần trong 1 buổi học mà không biết có đang bị trừ vào 600 lượt Cô My/tháng hay không (thực tế mã nguồn trừ vào quỹ riêng `GENERAL_AI_DAILY_LIMITS` 400 lượt/ngày của Pro nhưng giao diện không hề giải thích!).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ghi chú 1 dòng nhỏ trong `AccountProfileModal` hoặc tooltip nút `Hỏi Cô My nối âm`: *"Không trừ vào 600 lượt Cô My phòng thi (dùng hạn mức trợ lý nhanh hằng ngày)"*. Đo hiệu quả: giúp học viên Pro thoải mái bấm hỏi nối âm ở Dictation mà không sợ tốn lượt phòng thi.
   5. **Vị trí/Tính năng cụ thể:** Điều phối âm thanh giữa Audio đề Listening và giọng Cô My (`claimAudioChannel` trong `useTutorVoice.ts`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đang nghe băng đề thi rồi bấm hỏi Cô My, giọng Cô My phát lên sẽ dừng băng đề thi (rất tốt), nhưng nghe Cô My xong muốn nghe lại đúng 5 giây vừa rồi của câu 53 thì phải di chuột sang khung đề bên trái bấm lại nút loa câu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút nhỏ `🎧 Nghe lại câu 53` ngay cạnh nút `Nghe cô giảng` trên bong bóng trả lời của Cô My đối với đề Listening có mốc giây Transcript. Đo hiệu quả: giảm 50% thao tác di chuyển chuột qua lại giữa 2 cột khi luyện nghe chuyên sâu.

---

### U190 — Lý Thị Kim Ngân · Nhân viên Ngân hàng 29 tuổi (Chế độ Socratic & Companion Level)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U190` · Học viên kỷ luật, chuộng phương pháp gợi mở Socratic & kèm sát chủ động
   - **Trình độ & Gói đang dùng:** TOEIC ~640, mục tiêu 780 để thi tuyển vị trí Chuyên viên Quan hệ Khách hàng Doanh nghiệp · Gói **Gia Sư Pro tháng** (`59.000đ/tháng`)
   - **Thiết bị & Bối cảnh thật:** Laptop Lenovo ThinkPad (Windows 11, Chrome), học tại phòng riêng bằng loa ngoài mỗi sáng 6h00–6h45 ở Quận 3 (TP.HCM).
   - **Mục tiêu & Nỗi đau chính:** Không muốn kiểu học thụ động "bấm 1 cái lộ hết đáp án rồi quên ngay"; muốn Cô My đóng vai gia sư khó tính gợi mở từng bước (`Socratic`) và chủ động nhắc bẫy ngay khi mình phân vân.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở `TeacherControlPanel` trong `ExamStudio` → chọn mức độ chủ động số 4: **`Kèm sát 1-1 xuyên suốt`** (`active` — mô tả ghi: *"Đồng hành từng câu: tự cảnh báo bẫy, đánh dấu trên PDF/Word & chữa ngay sau khi chọn đáp án"*) + chọn Phương pháp giảng bài **`Gợi mở Socratic`**.
   - Vào làm `WordNest TOEIC 600–700 · Bộ 1 (RC)` ở chế độ `Học kèm AI (tutor)` → chọn thử đáp án sai ở Câu 108, Câu 112, Câu 115 → ngạc nhiên vì **Cô My ngồi im re không hề tự giảng hay tự đánh dấu đề**! (Chỉ hiện hộp tĩnh `QuickExplanationCard`, vì trong `ExamStudio.tsx` dòng 860 có điều kiện `&& !hasInstantTier1`, mà 100% 5 bộ đề WordNest đều có `hasInstantTier1 = true`!).
   - Ngân tự gõ hỏi ở Câu 118: `"Câu này em chưa hiểu tại sao chọn C"` → vì câu hỏi có chữ *"tại sao"* nên regex `explicitAnswerAsk` trong `route.ts` ghi đè luôn chế độ `Socratic` và xả thẳng đáp án chi tiết luôn thay vì gợi mở.

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Giao diện `TeacherControlPanel` chia mục rất chuyên nghiệp, đọc mô tả 4 mức độ chủ động và 2 phương pháp giảng tạo cảm giác ứng dụng có tư duy sư phạm nghiêm túc.
     2. Khi chủ động gõ *"Cho mình gợi ý nhỏ cho câu 120, đừng nói đáp án vội"* thì Cô My gợi mở khá duyên, chỉ đúng cụm từ khóa trước chỗ trống để mình tự đoán ra.
     3. Nghe Cô My qua loa ngoài laptop buổi sáng tiếng trong, không bị rè hay vỡ âm.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Bật hẳn chế độ Kèm sát 1-1 xuyên suốt rồi mà làm sai 5 câu liền Cô My vẫn ngồi im như tượng, hóa ra chỉ có hộp giải nhanh tự hiện chứ cô chẳng tự gạch đề hay lên tiếng gì cả!"*
   - **Điểm hài lòng:** `7.5/10` · **Xác suất quay lại:** `84%` · **Xác suất trả tiền:** `78%` (Thích chất lượng giảng, nhưng cảm thấy phần cài đặt `TeacherControlPanel` chưa ăn khớp với hành vi thật).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Tùy chọn `Kèm sát 1-1 xuyên suốt` (`companionLevel: 'active'`) trong `TeacherControlPanel.tsx` và điều kiện `&& !hasInstantTier1` ở `ExamStudio.tsx` (dòng 860).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mô tả hứa hẹn *"tự cảnh báo bẫy, đánh dấu trên PDF/Word & chữa ngay sau khi chọn đáp án"*, nhưng thực tế trên toàn bộ 5 bộ đề thực chiến WordNest (1.000 câu) có sẵn `staticExplanation`, điều kiện `!hasInstantTier1` chặn đứng hoàn toàn cơ chế tự động này. Học viên chọn `active` hay `on_demand` thấy chẳng khác gì nhau.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi học viên chọn `Kèm sát 1-1 xuyên suốt` và **chọn sai đáp án** ở chế độ `tutor`, tự động highlight dẫn chứng (`evidenceQuote` từ dữ liệu tĩnh, 0đ API) ngay trên đề và hiện nút nổi bật 1 chạm `Cô My giảng ngay câu vừa sai` (hoặc tự gọi Cô My nếu bật thêm công tắc *"Tự động dùng lượt Cô My khi làm sai"*). Đo hiệu quả: tạo sự khác biệt rõ ràng giữa 4 mức `CompanionLevel` mà không gây đốt oan quota AI.
   2. **Vị trí/Tính năng cụ thể:** Quy tắc ghi đè chế độ Socratic bằng regex `explicitAnswerAsk` trong `src/app/api/exam-tutor/route.ts` (dòng 319–325).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Chỉ cần câu hỏi của học viên chứa từ *"tại sao"*, *"vì sao"* hoặc *"giải thích"* (là những từ 90% người học gõ một cách tự nhiên), hệ thống lập tức ép `suppressAnswerReveal = false` và tắt chế độ `Gợi mở Socratic`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi `pedagogy === 'socratic'` và học viên chưa chọn đáp án đúng (hoặc chưa gõ rõ *"chốt đáp án đi cô"*), giữ đúng 1 bước gợi mở (chỉ manh mối + hỏi ngược 1 câu nhỏ) kèm 1 nút chip `Chốt luôn đáp án giúp em`. Đo hiệu quả: ≥ 80% học viên bật `Socratic` được trải nghiệm đúng quy trình tư duy 2 bước trước khi thấy đáp án.
   3. **Vị trí/Tính năng cụ thể:** Tiêu đề và vị trí mở `TeacherControlPanel` trong `ExamStudio`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Muốn chuyển nhanh từ `Gợi mở Socratic` sang `Giải thích chi tiết thẳng` tùy câu khó/dễ thì phải mở modal `TeacherControlPanel` che cả màn hình rồi bấm `Áp dụng ngay` mất 3 thao tác; hơn nữa trong dòng 272 của `TeacherControlPanel.tsx` vẫn tham chiếu `TEACHER_PERSONAS.minh.name` (dù đã đổi tên thành Cô My) và nhiều tùy chọn con (`Tần suất nhắc chủ động: Ít / Vừa / Nhiều`) chưa có giải thích tác động rõ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đặt 1 pill chuyển nhanh `Socratic ↔ Giảng thẳng` ngay trên header `TutorDrawerPanel` và gắn ghi chú rõ bên dưới `Tần suất nhắc chủ động` là *"Áp dụng khi làm đề tự lắp hoặc khi bạn phân vân đổi đáp án ≥ 3 lần"*. Đo hiệu quả: giảm từ 3 bước xuống 1 bước khi đổi phong cách giảng.
   4. **Vị trí/Tính năng cụ thể:** Chế độ `QuickExplanationCard` trong lúc bật `Gợi mở Socratic`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Đã cố tình bật `Gợi mở Socratic` để tự suy nghĩ, nhưng vừa bấm thử 1 đáp án sai trên đề là `QuickExplanationCard` lập tức lộ luôn `Đáp án: C` to đùng ở ngay phía trên khung chat, làm mất hết ý nghĩa của việc gợi mở!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi `mode === 'tutor'` và `pedagogy === 'socratic'` mà học viên chọn sai, mặc định che đáp án trong `QuickExplanationCard` (hiện *"Chưa đúng — xem gợi ý bẫy hoặc thử chọn lại"*) kèm nút `Hiện đáp án ngay`. Đo hiệu quả: bảo toàn 100% tính nhất quán sư phạm của chế độ Socratic.
   5. **Vị trí/Tính năng cụ thể:** Thanh chọn `Tự động gạch chân & tô sáng đề` (`autoAnnotate`) trong `TeacherControlPanel.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Không có nút xóa nhanh các vết gạch tự động của Cô My trên đề khi muốn đọc lại đoạn văn sạch sẽ để tự dịch lại.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút nhỏ `Ẩn/Hiện vết gạch Cô My` ở góc thanh công cụ đề thi khi có ít nhất 1 `annotation` đang hiển thị. Đo hiệu quả: giúp học viên tự kiểm tra lại khả năng đọc hiểu không cần trợ giúp chỉ với 1 chạm.

---

### U191 — Đỗ Quang Huy · Kỹ sư Xây dựng 34 tuổi (Công trường mạng 4G yếu & Loa ngoài)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U191` · Người đi làm ngoài công trường, mạng 4G chập chờn, hay nghe loa ngoài
   - **Trình độ & Gói đang dùng:** TOEIC ~490, cần 600+ để sang dự án nhà thầu quốc tế · Gói **Gia Sư Pro tháng** (`59.000đ/tháng`)
   - **Thiết bị & Bối cảnh thật:** Samsung Galaxy S23, trình duyệt Chrome Android, dùng 4G MobiFone sóng 2 vạch tại công trường khu công nghiệp ở Bắc Ninh, tranh thủ học 30 phút buổi trưa trong lán kỹ sư.
   - **Mục tiêu & Nỗi đau chính:** Cần hỏi nhanh Cô My các câu từ vựng chuyên ngành xây dựng/kỹ thuật (`Đi chợ Tự lắp đề` chủ đề `Xây dựng & Kỹ thuật`) và đề chuẩn trong điều kiện mạng yếu, tiếng môi trường hơi ồn.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào Tab `Luyện đề` → `Đi chợ Tự lắp đề` → chọn chủ đề `Xây dựng & Kỹ thuật` + ngữ pháp `Bị động & Điều kiện` (15 câu) → làm câu 6 (về từ `specifications` và `subcontractor`) rồi bấm `Hỏi sâu thêm Cô My`.
   - Đang stream NDJSON giữa chừng thì 4G bị rớt gói tin → bong bóng Cô My dừng ngang câu 2 và hiện thẻ vàng `tutor-stream-interrupted-banner` (*"Kết nối tới Cô My bị gián đoạn giữa chừng"*) kèm nút **`Thử lại`** (`tutor-stream-retry-btn`). Huy bấm `Thử lại` thì bị gọi lại từ đầu và trừ thêm 1 lượt nữa (hơi xót) nhưng ít nhất chạy ra đủ bài giải.
   - Mở `TeacherControlPanel` đổi từ `Aoede` sang giọng **`Cô My · Kore (Sắc nét · Dứt khoát)`** để nghe rõ hơn qua loa ngoài giữa tiếng quạt công nghiệp ở lán.

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Có banner báo đứt kết nối giữa chừng kèm nút `Thử lại` ngay tại bong bóng chat — không bị treo trắng màn hình hay mất chữ đã chạy.
     2. Giọng `Cô My · Kore` sắc, rõ phụ âm, mở loa ngoài ở môi trường hơi ồn nghe vẫn rất nét.
     3. Đề tự lắp chủ đề `Xây dựng & Kỹ thuật` gửi đầy đủ ngữ cảnh (`customExamContext`) nên Cô My giảng đúng từ chuyên ngành như kỹ sư thật.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Ngoài công trường sóng 4G cứ nhảy lên nhảy xuống, may có nút Thử lại đỡ phải gõ lại câu hỏi — chỉ có điều lúc bấm Thử lại không biết có bị trừ 2 lần lượt không thôi!"*
   - **Điểm hài lòng:** `7.5/10` · **Xác suất quay lại:** `82%` · **Xác suất trả tiền:** `75%` (Rất ưng tính thực tế, sẽ tiếp tục mua tháng một cho đến khi thi xong).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Luồng bấm nút `Thử lại` (`tutor-stream-retry-btn`) khi luồng NDJSON bị ngắt giữa chừng trên 4G yếu (`useExamTutorTurn.ts` + `/api/exam-tutor`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi mạng 4G rớt giữa stream ở dòng thứ 3, `checkAndConsumeTutorQuota` đã trừ 1 lượt ngay từ đầu request; lúc người dùng bấm `Thử lại`, server lại trừ thêm 1 lượt thứ hai cho cùng 1 câu hỏi chưa trả lời xong.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gửi kèm `retryOfTurnId` trong cửa sổ 2 phút cho nút `Thử lại` khi stream trước chưa phát sự kiện `done` để server miễn trừ trùng lượt quota (`idempotency key`). Đo hiệu quả: 0% lượt quota bị trừ oan trên các ca mạng 4G chập chờn.
   2. **Vị trí/Tính năng cụ thể:** Chất lượng âm thanh & kích thước file WAV PCM từ `gemini-3.8-flash-lite-tts` trong `/api/tutor-tts/route.ts` (dòng 56–73, 182–186) trên mạng 4G yếu.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi Gemini TTS trả về PCM 24kHz, server đóng gói thành **WAV không nén (`wrapPcm16MonoToWav`)** — 1 đoạn giảng 15 giây nặng tới **~720KB** (gấp ~6–8 lần MP3 48kbps)! Trên 4G sóng yếu 2 vạch ở công trường, mỗi câu Cô My phải đợi tải WAV tới 4–6 giây mới bật tiếng, rất hay bị khựng giữa câu 1 và phần còn lại.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nén hoặc phát bản âm thanh nhẹ hơn (hoặc tự động ưu tiên Edge MP3 nhẹ ~60KB khi phát hiện `navigator.connection.effectiveType === '2g' | '3g'` kèm công tắc `"Chế độ tiết kiệm 4G"` trong `TeacherControlPanel`). Đo hiệu quả: giảm dung lượng tải audio mỗi lượt từ ~720KB xuống <120KB, giảm độ trễ phát tiếng trên 4G yếu ít nhất 60%.
   3. **Vị trí/Tính năng cụ thể:** Trạng thái `Đang vào giọng...` (`voiceLoadingMsgId`) trong `TutorChatMessagesList.tsx` khi mạng 4G tải audio chậm.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nút `Đang vào giọng...` quay vòng khá lâu trên 4G mà không có phản hồi tải bao nhiêu phần trăm hay tự timeout sau 8 giây, làm mình không biết nó còn đang tải hay đã kẹt.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đặt timeout thân thiện 7 giây ở client cho `fetchVoiceClauseBlobUrl` kèm chuyển mượt sang Edge MP3 dự phòng hoặc hiện thông báo `"Mạng yếu — chạm lại để nghe giọng nhẹ"`. Đo hiệu quả: 0% tình huống nút `Đang vào giọng...` quay quá 8 giây không phản hồi.
   4. **Vị trí/Tính năng cụ thể:** Mức âm lượng giữa giọng Cô My và âm lượng hệ thống khi nghe bằng loa ngoài điện thoại.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Giọng `Aoede` và `Despina` có biên độ âm lượng (LUFS) nhỏ hơn khoảng 20–30% so với giọng `Hoài My` hay băng Listening TOEIC, nên khi mở loa ngoài ở nơi hơi ồn phải vặn tối đa âm lượng điện thoại, tới lúc chuyển sang băng nghe Listening bị giật mình vì quá to.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chuẩn hóa độ lớn âm lượng (peak/RMS normalization ~ -16 LUFS) đồng đều giữa đầu ra Gemini TTS, Edge TTS và Audio Listening. Đo hiệu quả: độ chênh lệch âm lượng đo được giữa các nguồn âm thanh trong `ExamStudio` nhỏ hơn ±2 dB.
   5. **Vị trí/Tính năng cụ thể:** Lưu lại câu trả lời Cô My gần nhất khi bị mất mạng đột ngột trên công trường (`ExamStudio`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Lúc đang đọc dở đoạn Cô My giảng ở câu 6 thì ra công trường khóa màn hình điện thoại; 1 tiếng sau mở lại trình duyệt bị Chrome reload tab là toàn bộ lịch sử chat với Cô My trong đề đó bay sạch (chỉ còn đáp án nháp).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lưu tạm mảng `chatMessages` theo `examId` vào `sessionStorage` / `IndexedDB` (tối đa 30 tin nhắn gần nhất của đề đang làm dở) và tự khôi phục khi quay lại đề. Đo hiệu quả: 100% người dùng Mobile không bị mất lịch sử giải thích của Cô My khi đổi app hoặc khóa màn hình.

---

### U192 — Phan Thị Bích Ngọc · Sinh viên năm 4 Dược (BYOK dính lỗi 429 & Rơi về Offline)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U192` · Sinh viên khối Y Dược dùng BYOK học sâu từ đồng nghĩa Part 7
   - **Trình độ & Gói đang dùng:** TOEIC ~690, mục tiêu 800+ để vào công ty dược đa quốc gia · Gói **Tự Học** (`149.000đ/năm`) + BYOK khóa cá nhân
   - **Thiết bị & Bối cảnh thật:** Laptop Asus ZenBook (Windows 11, Chrome), Wi-Fi nhà trọ ở TP. Huế, học dồn 2 tiếng buổi tối trước kỳ thi 3 tuần.
   - **Mục tiêu & Nỗi đau chính:** Cần hỏi Cô My dồn dập về paraphrase và từ đồng nghĩa/trái nghĩa trong `WordNest TOEIC 750–850 · Bộ 1 (RC)` để mở rộng vốn từ học thuật/doanh nghiệp.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Gắn khóa Gemini cá nhân xong (mất 5 phút nhờ đọc kỹ Google AI Studio) → vào làm Part 7 `WordNest TOEIC 750–850 · Bộ 1 (RC)`.
   - Hỏi liên tiếp 6 câu trong vòng 4 phút (vừa hỏi Cô My ở Câu 176, vừa hỏi Lượt 2 phân biệt `compensate / reimburse / refund`, vừa hỏi tiếp Câu 177, 178) → vì khóa miễn phí Google AI Studio bị giới hạn lượt/phút (RPM) khá chặt, request thứ 6 dính **HTTP 429** từ Google!
   - Thay vì báo rõ *"Khóa Gemini cá nhân vừa chạm giới hạn lượt/phút miễn phí của Google, đợi 45 giây rồi bấm lại"*, hệ thống âm thầm rơi xuống tầng 4 **`buildSmartOfflineReply` (`offline-coach`)** — Cô My đột nhiên trả lời khuôn mẫu cứng ngắc chỉ nhắc chiến thuật chung chung kiểu *"Định vị từ khóa (Scanning)... Quét tên riêng..."* và mất luôn khả năng trả lời đúng câu hỏi nối tiếp của Ngọc!

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Lúc khóa Gemini chạy ổn định, Cô My phân biệt từ đồng nghĩa TOEIC (`reimburse` vs `refund` vs `compensate`) cực kỳ sát ngữ cảnh công sở, cho ví dụ ngắn dễ nhớ.
     2. Chức năng bôi đen cụm từ trong bài đọc Part 7 rồi bấm `Hỏi Cô My` trên Floating Selection Toolbar rất tiện, không cần tự gõ lại câu tiếng Anh dài.
     3. Cài khóa xong dùng gói Tự Học 149k/năm đúng là giải pháp siêu tiết kiệm cho sinh viên tỉnh lẻ.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Đang hỏi sâu tự nhiên câu sau Cô My trả lời ngang phè phè như cái máy đọc văn mẫu chiến thuật chung chung — mãi sau mình mới đoán ra là khóa Google miễn phí bị quá tải phút chứ app không nói thẳng!"*
   - **Điểm hài lòng:** `7.0/10` · **Xác suất quay lại:** `80%` · **Xác suất trả tiền:** `68%` (Thấy rõ sự bất ổn của khóa miễn phí Google, bắt đầu cân nhắc mua Gia Sư Pro tháng cuối sát ngày thi).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Hành vi fallback âm thầm sang `offline-coach` khi khóa BYOK dính HTTP 429 trong `src/lib/exam-tutor/tutor-stream.server.ts` và `TutorDrawerPanel.tsx` (`fallbackNotice`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi khóa Gemini cá nhân chạm trần RPM/RPD của Google Free Tier, người dùng nhận ngay câu trả lời Offline Smart Coach cứng nhắc cho câu hỏi cụ thể (như phân biệt 3 từ đồng nghĩa), gây cảm giác Cô My tự dưng "ngu đi" mà không hiểu nguyên nhân là từ giới hạn phút của Google.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Phân biệt riêng mã lỗi `byok-rate-limit-429` và hiển thị thẻ cảnh báo cam ngay trong chat: *"Khóa Gemini miễn phí của bạn vừa chạm trần lượt/phút của Google — đợi 45s rồi bấm [Thử lại], hoặc [Tạm dùng 1 lượt hệ thống WordNest]"* thay vì trộn lẫn với câu trả lời offline chung chung. Đo hiệu quả: 100% người dùng BYOK hiểu đúng nguyên nhân khi gặp 429 và quay lại hỏi thành công sau 1 phút.
   2. **Vị trí/Tính năng cụ thể:** Hướng dẫn quản lý hạn mức khóa miễn phí Google AI Studio trong `PersonalGeminiKeyWizard.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dòng mô tả hiện viết *"Hỏi Cô My không giới hạn bằng khóa miễn phí của chính Google AI Studio"* dễ tạo kỳ vọng sai rằng bấm liên thanh 20 câu/phút cũng được — thực tế Google Free Tier có giới hạn RPM (số yêu cầu/phút) và RPD (số yêu cầu/ngày), chưa kể gọi thêm TTS Gemini trên cùng khóa BYOK cũng tính vào hạn mức!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung 1 dòng chú thích trung thực trong `PersonalGeminiKeyWizard`: *"Mẹo dùng khóa miễn phí bền nhất: Hỏi cách nhau 10–15 giây và chọn giọng Hoài My + Ava (0 token) để tránh chạm giới hạn phút của Google."* Đo hiệu quả: giảm ≥ 65% lỗi 429 từ khóa BYOK trong giờ cao điểm.
   3. **Vị trí/Tính năng cụ thể:** Tự động bảo vệ khóa BYOK khỏi bị tốn RPM cho TTS (`/api/tutor-tts/route.ts` dòng 601–608 của `ai-quota-guard.server.ts`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi người dùng Tự Học gắn khóa BYOK và để mặc định giọng `Aoede`, mỗi câu hỏi Cô My bắn tới **3 request liên tiếp lên cùng 1 khóa Google miễn phí** (1 request `/api/exam-tutor` + 2 chunk request `/api/tutor-tts`!), khiến khóa miễn phí chạm giới hạn RPM nhanh gấp 3 lần!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trong `PersonalGeminiKeyWizard`, sau khi lưu khóa thành công cho gói Tự Học, thêm 1 checkbox bật sẵn: *"Dùng giọng Hoài My + Ava (0 token) để tiết kiệm hạn mức khóa Google của bạn (có thể đổi lại Aoede bất cứ lúc nào)"*. Đo hiệu quả: giảm 66% số request mỗi lượt lên khóa BYOK, kéo dài phiên hỏi liên tục gấp 3 lần.
   4. **Vị trí/Tính năng cụ thể:** Khả năng so sánh từ đồng nghĩa/bẫy Part 7 khi bôi đen từ trên `WordPaperEditor` (`handleAskTeacherSelection` ở `ExamStudio.tsx` dòng 596–628).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi mình bôi đen 1 cụm từ trên bài đọc Part 7 và bấm `Hỏi Cô My`, câu prompt tự tạo là `"Cô ơi mình vừa bôi đen đoạn ... Chỗ này liên quan sao tới câu X vậy cô?"` — nhưng nhiều lúc mình chỉ muốn hỏi nghĩa hoặc từ đồng nghĩa của cụm đó, không muốn Cô My suy diễn ép nó phải liên quan câu đang mở.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi bấm `Hỏi Cô My` trên Floating Selection Toolbar, hiện 2 nút con nhanh: `Giải thích cụm này & đồng nghĩa` và `Liên quan sao tới Câu X?`. Đo hiệu quả: tăng độ chính xác đúng ý học viên trên câu hỏi từ bôi đen lên ≥ 90%.
   5. **Vị trí/Tính năng cụ thể:** Nút `Kiểm tra khóa ngay` trong `PersonalGeminiKeyWizard.tsx` khi khóa đang bị Google 429.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Có lúc Ngọc bị 429 ở phòng thi, quay ra `AccountProfileModal` bấm kiểm tra lại khóa thì `/api/ai/verify-key` báo đỏ (`quota_exceeded`) làm tưởng khóa hỏng vĩnh viễn và suýt bấm nút thùng rác xóa mất khóa.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Với mã `reason: 'quota_exceeded'`, dùng tông màu **vàng cam (cảnh báo tạm)** thay vì màu đỏ lỗi hỏng, kèm đồng hồ đếm ngược 60 giây *"Khóa vẫn hợp lệ! Chỉ đang nghỉ giải lao theo giới hạn phút của Google"*. Đo hiệu quả: giảm ≥ 80% thao tác xóa nhầm khóa còn dùng tốt.

---

### U193 — Vũ Thành Đạt · Nhân viên Kinh doanh BĐS 28 tuổi (Gói Free trên iPhone 15)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U193` · Người đi làm bận rộn, dùng thử gói Free đánh giá chất lượng trước khi xuống tiền
   - **Trình độ & Gói đang dùng:** TOEIC ~520, mục tiêu 650 để chuyển sang mảng BĐS công nghiệp cho khách FDI · Gói **Trải Nghiệm (`free` · 0đ)**
   - **Thiết bị & Bối cảnh thật:** iPhone 15, trình duyệt Chrome iOS, mạng 4G/Wi-Fi quán cà phê khi chờ khách tại Thanh Xuân (Hà Nội).
   - **Mục tiêu & Nỗi đau chính:** Rất ghét bị làm phiền bởi chatbot nói dài dòng kiểu văn mẫu AI; chỉ có 15–20 phút rảnh mỗi lần nên muốn vào làm vài câu, hỏi thẳng Cô My điểm mấu chốt rồi chốt quyết định có mua Pro hay không.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở `WordNest TOEIC 450–550 · Bộ 1 (RC)` ở chế độ `Học kèm AI (tutor)` → làm nhanh từ câu 101 đến câu 115 (xem lời giải tĩnh rất ổn), dùng hết 3 lượt hỏi Cô My ở các câu 107, 111, 114.
   - Tới câu 116 (câu thứ 16 của đề), hộp `QuickExplanationCard` hiện khóa `Lời giải chi tiết từ câu 16` kèm nút **`Xem gói nâng cấp →`** (`<Link href="/bang-gia">`).
   - Đạt bấm thử nút đó xem giá gói Gia Sư Pro bao nhiêu thì trình duyệt **chuyển thẳng sang trang `/bang-gia`**, làm thoát hoàn toàn khỏi `ExamStudio`! Lúc bấm Back quay lại phòng thi thì toàn bộ đoạn chat 3 lượt rất hay vừa hỏi Cô My ở câu 107, 111, 114 bị reset mất sạch!

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Văn phong Cô My cực kỳ "đời" và thẳng thắn — không bị kiểu *"Dạ vâng, tuyệt vời lắm bạn ơi!"* như mấy con chatbot miễn phí ngoài kia.
     2. Lời nói `<voice>` 12–16 giây rất vừa vặn cho người bận rộn: nghe xong 15 giây là hiểu ngay vì sao sai mà không phải đọc cả trang chữ.
     3. Giao diện phòng thi trên iPhone 15 mượt, phông chữ rõ, không bị tràn ngang.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Đang chữa bài ngon trớn, bấm nút Xem gói nâng cấp để liếc giá tí thôi mà nó đá văng luôn ra trang bảng giá, quay lại mất sạch mấy câu Cô My vừa giảng, tụt hết cả cảm hứng mua!"*
   - **Điểm hài lòng:** `7.0/10` · **Xác suất quay lại:** `78%` · **Xác suất trả tiền:** `60%` (Sẽ mua gói Pro 59k/tháng nếu xem giá & thanh toán VietQR được ngay trong phòng thi mà không mất phiên học).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Nút `Xem gói nâng cấp →` (`<Link href="/bang-gia">`) trong `QuickExplanationCard.tsx` (dòng 119–125).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dùng thẻ `<Link>` chuyển trang khiến người dùng bị thoát khỏi `ExamStudio`, mất sạch luồng chat Cô My vừa hỏi và phải tải lại cả đề thi nếu đổi ý quay lại.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đổi nút `Xem gói nâng cấp →` trong `QuickExplanationCard` thành nút mở `BillingCheckoutModal` dạng popup ngay trên đầu `ExamStudio`; khi thanh toán VietQR thành công, lập tức cập nhật `activePlanTier` và mở khóa ngay câu 16+ mà không cần F5 hay thoát bài. Đo hiệu quả: tăng tỷ lệ hoàn tất thanh toán xuất phát từ câu 16+ lên ≥ 2 lần và 0% mất ngữ cảnh bài thi.
   2. **Vị trí/Tính năng cụ thể:** Cách sử dụng 3 lượt Free khi đang bị khóa lời giải tĩnh ở câu 16+ (`QuickExplanationCard.tsx` dòng 86–96).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở câu 16+, dù hộp giải tĩnh bị khóa (`!explGate.allowed`), nút **`Hỏi sâu thêm Cô My`** ở góc phải phía trên vẫn sáng và bấm được — nếu học viên Free còn lượt sẽ vẫn hỏi được Cô My, còn nếu hết 3 lượt bấm vào chỉ ra toast đỏ trôi nhanh rồi im lìm.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị rõ số lượt còn lại ngay trên nút (`Hỏi Cô My · còn 1/3` hoặc `Đã hết 3/3 lượt hôm nay · Nâng Pro`), giúp người dùng Free không bấm nhầm vào ngõ cụt. Đo hiệu quả: giảm 100% số cú click lỗi khi hết lượt tại câu 16+.
   3. **Vị trí/Tính năng cụ thể:** Tóm tắt điểm khác biệt giữa 3 gói ngay tại điểm chạm hết lượt Cô My.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người đi làm như Đạt không rảnh đọc hết bảng so sánh 4 cột dài 5.500px trên Mobile `/bang-gia`; lúc hết 3 lượt Cô My chỉ muốn biết nhanh: *"Gói 149k/năm có được hỏi Cô My giọng Aoede luôn không hay phải mua 59k/tháng?"*.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trong thẻ popup nâng cấp ngay tại `TutorDrawerPanel`, đặt bảng so sánh siêu gọn 2 cột (`Tự Học 149k/năm: tự gắn khóa Google` vs `Gia Sư Pro 59k/tháng: bấm hỏi ngay 600 lượt + 200 Aoede`) với nhãn khuyên dùng cho người bận rộn. Đo hiệu quả: giảm thời gian ra quyết định thanh toán trên Mobile xuống dưới 45 giây.
   4. **Vị trí/Tính năng cụ thể:** Độ trễ hiện chữ vs giọng trên 4G iPhone (`TutorChatMessagesList.tsx` dòng 362–368).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dưới chân mỗi tin nhắn Cô My hiện chỉ số kỹ thuật kiểu `3.4s` hoặc `820ms` (`msg.latencyMs`) — với người kinh doanh không phải dân IT, con số `3.4s` nằm lẻ loi bên góc phải nhìn rất khó hiểu (tưởng là thời lượng file ghi âm 3,4 giây!).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thay con số `msg.latencyMs` bằng **thời lượng thật của đoạn giọng nói** (VD: `0:14`) cạnh nút `Nghe cô giảng`, còn độ trễ kỹ thuật chỉ hiện ở tooltip hoặc ẩn với người dùng phổ thông. Đo hiệu quả: loại bỏ 100% nhầm lẫn giữa tốc độ mạng và thời lượng lời giảng.
   5. **Vị trí/Tính năng cụ thể:** Trải nghiệm dùng thử Cô My ngay trên `/gioi-thieu` hoặc trước khi hết 3 lượt.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trước khi đăng ký tài khoản, mình vào `/gioi-thieu` không nghe thử được 1 câu giọng thật nào của Cô My, phải tạo tài khoản OTP xong vào tận phòng thi mới biết giọng cô hay đến vậy.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn 1 nút `Nghe thử 15 giây Cô My chữa câu 101` (file tĩnh MP3 giọng Aoede) ngay trên demo `InteractiveExamPreview` ở `/gioi-thieu`. Đo hiệu quả: tăng tỷ lệ chuyển đổi từ `/gioi-thieu` sang đăng ký tài khoản thêm ≥ 20%.

---

### U194 — Trương Thị Mai Phương · Giáo viên Tiểu học 42 tuổi (Người lớn tuổi, chọn giọng Despina chậm rãi)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U194` · Người học lớn tuổi (U45), không rành công nghệ, cần tốc độ giảng chậm rãi dễ tiếp thu
   - **Trình độ & Gói đang dùng:** Tiếng Anh cơ bản (~400 TOEIC), cần chứng chỉ TOEIC 500 để thi nâng ngạch viên chức · Gói **Tự Học** (`149.000đ/năm`) + BYOK (nhờ con gái cài hộ)
   - **Thiết bị & Bối cảnh thật:** Máy tính bảng Samsung Galaxy Tab S6 Lite (màn hình ngang 10.4 inch), Chrome Android, Wi-Fi gia đình tại Bảo Lộc (Lâm Đồng), học lúc 20h00 sau khi soạn giáo án.
   - **Mục tiêu & Nỗi đau chính:** Khả năng tiếp thu tiếng Anh chậm hơn các bạn trẻ, rất sợ công nghệ phức tạp và rất cần Cô My nói thật chậm, nhẹ nhàng, giải thích ngữ pháp từ gốc như dạy người mới.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở `PersonalGeminiKeyWizard` đọc xong 3 bước vẫn không dám tự bấm vì sợ sai, phải gọi con gái học đại học về nhà mở laptop/máy tính bảng tạo khóa Google AI Studio dán giúp.
   - Vào `TeacherControlPanel` nghe thử 10 giọng → chọn giọng **`Cô My · Despina (Êm dịu · Chậm rãi)`** và bấm luôn tốc độ **`Chậm rãi (0.92)`**.
   - Vào làm `WordNest TOEIC 450–550 · Bộ 1 (RC)` hỏi Cô My câu 103, 106, 109 → thấy giọng `Despina` êm thật nhưng đọc vẫn hơi nhanh với người lớn tuổi (do `voiceRate: 0.92` không có tác dụng lên Gemini TTS!), và chữ trong bong bóng chat `text-[13px]` hơi nhỏ khi ngồi cách máy tính bảng 40cm.

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Giọng `Cô My · Despina` cực kỳ dịu dàng, bình tĩnh, không bị the thé — nghe buổi tối rất dễ chịu.
     2. Cô My không bao giờ tỏ vẻ sốt ruột khi mình hỏi đi hỏi lại những câu ngữ pháp rất cơ bản như *"Tại sao chỗ này dùng is mà không dùng are?"*.
     3. Bảng giải thích chia rõ thành 3 khung viền màu nhẹ giúp mắt người lớn tuổi dễ phân biệt đâu là dịch nghĩa, đâu là từ vựng cần ghi vở.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Cô chọn hẳn giọng Despina chậm rãi rồi bấm thêm nút Chậm rãi nữa mà nghe vẫn hơi nhanh, giá mà có nút đọc thật chậm 0.8x với cỡ chữ trong khung chat to lên một chút cho người có tuổi đỡ mỏi mắt!"*
   - **Điểm hài lòng:** `7.5/10` · **Xác suất quay lại:** `85%` · **Xác suất trả tiền:** `72%` (Con gái rất ủng hộ mua thêm gói Gia Sư Pro cho mẹ nếu khóa cá nhân bị trục trặc).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Mức tốc độ chậm nhất `0.92` (`Chậm rãi`) trong `TeacherControlPanel.tsx` và lỗi không áp dụng tốc độ cho giọng Gemini (`useTutorVoice.ts`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Không chỉ bị lỗi `voiceRate` không tác động lên `Despina` (Gemini TTS), ngay cả khi dùng `Hoài My`, mức `0.92x` vẫn khá nhanh với người lớn tuổi đang vừa nghe vừa ghi chép vào sổ tay.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Sửa `useTutorVoice.ts` áp dụng `audio.playbackRate = voiceRate` (với `preservesPitch = true`) cho cả giọng Gemini lẫn Edge, và bổ sung thêm mốc **`Rất chậm (0.8x)`** dành cho người mới/người lớn tuổi. Đo hiệu quả: giảm số lần phải bấm nghe lại 1 tin nhắn Cô My của nhóm >35 tuổi từ 3,2 lần xuống ≤ 1,5 lần.
   2. **Vị trí/Tính năng cụ thể:** Cỡ chữ hiển thị trong `TutorChatMessagesList.tsx` (`text-[13px]` ở dòng 129, 145, 152 và `text-[11px]` ở tiêu đề mục).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở `ExamStudio` có nút chỉnh cỡ chữ cho tờ đề, nhưng chữ trong khung chat Cô My lại cố định ở `13px` và `11px`, khá nhỏ đối với người trên 40 tuổi hoặc người bị cận/viễn thị trên máy tính bảng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút điều chỉnh cỡ chữ `A- / A+` (`13px / 15px / 17px`) ngay trong `TeacherControlPanel` hoặc đồng bộ cỡ chữ của `TutorDrawerPanel` theo mức zoom cỡ chữ của tờ đề. Đo hiệu quả: tăng điểm hài lòng khả năng đọc (readability) của nhóm học viên >35 tuổi lên ≥ 9/10.
   3. **Vị trí/Tính năng cụ thể:** Hỗ trợ cài đặt khóa BYOK cho người lớn tuổi / nhờ người thân hỗ trợ (`PersonalGeminiKeyWizard.tsx`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nhiều học viên lớn tuổi phải nhờ con/cháu tạo khóa trên máy của con rồi gửi sang Zalo để tự dán vào máy tính bảng, nhưng hướng dẫn hiện không có nút *"Nhờ người thân gửi khóa giúp (chỉ cần dán vào đây)"* hay hướng dẫn ngắn gửi qua Zalo.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút `Gửi hướng dẫn nhờ người thân lấy khóa hộ` (copy sẵn tin nhắn 3 dòng + link `aistudio.google.com/apikey` để dán qua Zalo) và làm nổi bật ô dán khóa cho trường hợp chỉ cần dán. Đo hiệu quả: tăng tỷ lệ hoàn tất gắn khóa ở nhóm >40 tuổi thêm ≥ 40%.
   4. **Vị trí/Tính năng cụ thể:** Cách dùng thuật ngữ tiếng Anh ngữ pháp trong bài giảng của Cô My cho người mất gốc (`tutor-prompt.server.ts`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Đôi lúc Cô My dùng các ký hiệu tắt kiểu `V3/ed`, `be + Adv + V3/ed`, `S + V`, `Paraphrase` mà người lớn tuổi lâu năm không đụng tiếng Anh đọc vào hơi khớp.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi `learnerProfile.level === 'beginner'`, bổ sung chỉ dẫn vào `tutor-prompt.server.ts`: giải thích bằng tiếng Việt đời thường, nếu dùng ký hiệu như `V3/ed` thì mở ngoặc gọn *(động từ cột 3/thêm -ed)* ở lần đầu trong phiên. Đo hiệu quả: giảm ≥ 50% câu hỏi nối tiếp dạng *"V3/ed là gì vậy cô?"*.
   5. **Vị trí/Tính năng cụ thể:** Thẻ công thức ngữ pháp `TutorTheoryCard` trong `QuickExplanationCard.tsx` (dòng 185–222).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi Cô My xuất `action: theory_card`, thẻ xanh dương hiện lên rất hữu ích nhưng nếu bấm sang câu tiếp theo là biến mất luôn (`setTheoryCard(null)` ở `ExamStudio.tsx` dòng 961), mình chưa kịp chép ra vở là mất tiêu!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút `Lưu vào Sổ công thức` trên `TutorTheoryCard` (hoặc giữ lại trong dòng lịch sử chat của câu đó thay vì chỉ hiện 1 state rời bị xóa khi chuyển câu). Đo hiệu quả: 100% thẻ lý thuyết Cô My giảng có thể xem lại được trong phiên ôn bài.

---

### U195 — Huỳnh Minh Triết · Lập trình viên Backend 25 tuổi (Soi sâu kỹ thuật Streaming, Actions & BYOK)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U195` · Kỹ sư phần mềm, dùng BYOK có sẵn, đánh giá cực kỹ kiến trúc UX/hiệu năng của Cô My
   - **Trình độ & Gói đang dùng:** TOEIC ~760, mục tiêu 900+ để phỏng vấn công ty Singapore · Gói **Tự Học** (`149.000đ/năm`) + BYOK (khóa Gemini cá nhân có sẵn)
   - **Thiết bị & Bối cảnh thật:** Laptop ThinkPad chạy Linux Ubuntu, dùng song song bản **WordNest Electron Desktop** và Chrome, mạng cáp quang 300Mbps tại TP. Thủ Đức (TP.HCM).
   - **Mục tiêu & Nỗi đau chính:** Hay kiểm tra kỹ độ phản hồi (TTFT), độ chính xác của highlight `<actions>` trên đề `850–990 · Bộ 1`, và yêu cầu cao về trải nghiệm bàn phím (keyboard-first) + minh bạch bảo mật API key.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào `AccountProfileModal` gắn khóa Gemini `AIza...` (đã có sẵn từ Google AI Studio) → bấm `Kiểm tra khóa ngay` → báo xanh `612ms` (`personal-key-status`).
   - Mở `WordNest TOEIC 850–990 · Bộ 1 (RC)` chế độ `tutor` → thử 10 câu Part 6–7 khó, dùng phím tắt `A/B/C/D` chọn đáp án, sau đó bôi đen cụm từ dài trên `WordPaperEditor` bấm `Hỏi Cô My` và bấm nút hỏi sâu.
   - Quan sát kỹ luồng NDJSON: khi `voiceEnabled: true`, Câu 1 của `<voice>` bắt đầu phát gần như song song với đoạn chữ đầu tiên của `<reply>` hiện lên (TTFT ~1,5s rất ấn tượng), nhưng phát hiện 2 điểm: (a) đôi khi `<actions>` trả về `highlight` quote hơi lệch 1 dấu câu so với text gốc trên đề nên không thấy tô vàng; (b) trong `TutorChatInputBar`, không có phím tắt tập trung nhanh vào ô chat (kiểu `/` hay `Ctrl+Shift+K`), và khi đang gõ câu hỏi mà gõ nhầm phím `A/B/C/D` lúc chưa focus input thì lại đổi đáp án bài thi.

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Kiến trúc Speech-First Streaming NDJSON tách 2 chunk cho giọng Gemini làm cảm giác phản hồi nhanh hơn hẳn kiểu đợi sinh hết JSON mới đọc.
     2. Chống Prompt Injection và tách `UNTRUSTED_STUDENT_INPUT` bài bản; hơn nữa `/api/ai/verify-key` gửi key qua header `x-goog-api-key` chứ không lộ trên URL — rất yên tâm về mặt kỹ thuật.
     3. Ở đề `850–990`, Cô My tự định tuyến sang model mạnh hơn (`shouldRouteToProModel`) nên phân tích bẫy suy luận Part 7 cực kỳ sắc bén, không bị giải ẩu.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Pipeline stream chữ song song với giọng Aoede làm rất khéo, độ trễ thấp thật — mà dân phím tắt như mình muốn có nút nhảy nhanh vào ô chat Cô My, với biết lúc nào Cô My đang dùng model Flash hay Pro!"*
   - **Điểm hài lòng:** `8.5/10` · **Xác suất quay lại:** `90%` · **Xác suất trả tiền:** `80%` (Đang dùng Tự Học + BYOK, sẵn sàng mua thêm Pro tặng bạn gái không rành IT).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Độ khớp highlight `<actions>` từ Cô My lên `WordPaperEditor` (`findBestAnnotationOffset` trong `studio-helpers.ts`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở đề `850–990` Part 7, khi Gemini trả về `quote` có dấu ngoặc kép thẳng `"` trong khi bài `.tex` hiển thị dấu nháy cong `“` hoặc ngắt dòng, hàm khớp chuỗi `indexOf` trả về `-1` khiến lệnh tô vàng biến mất hoàn toàn không thấy trên bài đọc.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chuẩn hóa dấu nháy cong/thẳng, dấu gạch ngang (`–`/`-`) và khoảng trắng nhiều dòng trước khi đối khớp trong `findBestAnnotationOffset`, kèm fallback khớp theo 4 từ liên tiếp dài nhất. Đo hiệu quả: tăng tỷ lệ highlight `<actions>` hiển thị trúng đích trên Part 7 từ ~72% lên ≥ 95%.
   2. **Vị trí/Tính năng cụ thể:** Điều hướng bằng bàn phím giữa tờ đề và `TutorChatInputBar.tsx` trong `ExamStudio.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `ExamStudio` có phím tắt `A/B/C/D` rất tiện nhưng không có phím tắt nào để focus nhanh vào ô chat Cô My, dừng giọng nói (`Esc` chỉ đóng modal chứ không tắt giọng Cô My đang nói), hay bấm nhanh 3 `replyChips` bằng phím `1/2/3`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung bộ phím tắt gọn cho người dùng Desktop (`/` để focus ô chat Cô My, `Esc` để dừng giọng Cô My khi không mở modal, `Alt+1/2/3` để gửi nhanh `replyChips`) và liệt kê trong `QuickHelpModal`. Đo hiệu quả: giảm 40% thao tác dùng chuột trong phiên chữa bài 30 câu trên Desktop.
   3. **Vị trí/Tính năng cụ thể:** Nút chọn tốc độ / độ sâu (`speedProfile`: `fast` vs `deep`) cho người dùng hiểu biết ở `TeacherControlPanel.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong backend `/api/exam-tutor` rõ ràng hỗ trợ `speedProfile: 'fast' | 'deep'` (chủ động ép chạy model Pro sâu hơn cho câu siêu khó), nhưng trong `TeacherControlPanel.tsx` lại không có công tắc nào cho phép người dùng tự bật chế độ `"Phân tích chuyên sâu (🧠 Pro)"` khi gặp câu 850–990 cực hóc búa!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm 1 nút nhỏ `🧠 Giải sâu hơn` ngay trên bong bóng chat (hoặc trong `TeacherControlPanel` cho gói Pro/BYOK) để chủ động gọi `speedProfile: 'deep'` khi câu giải nhanh chưa đủ thỏa mãn. Đo hiệu quả: tăng tỷ lệ hài lòng ở đề `850–990` thêm ≥ 15%.
   4. **Vị trí/Tính năng cụ thể:** Xử lý xóa sạch ô khóa cũ / đổi nhiều khóa dự phòng trong `PersonalGeminiKeyWizard.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người dùng BYOK đôi khi có 2 khóa từ 2 dự án Gmail khác nhau (khi khóa 1 chạm RPD thì đổi sang khóa 2), nhưng hiện `PersonalGeminiKeyWizard` chỉ cho lưu đúng 1 ô — mỗi lần đổi phải mở file notepad copy dán lại.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hỗ trợ nút `"Kiểm tra hạn mức hiện tại"` rõ ràng và lưu lịch sử tối đa 2 khóa cục bộ (cho phép bấm chuyển đổi 1 chạm giữa Khóa chính / Khóa dự phòng). Đo hiệu quả: giảm thời gian chuyển đổi khi khóa chính chạm trần ngày từ 2 phút xuống 2 giây.
   5. **Vị trí/Tính năng cụ thể:** Hiển thị minh bạch trạng thái kết nối khi dùng BYOK trên `AccountProfileModal` & `TutorDrawerPanel`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi gọi `GET /api/exam-tutor`, server có sẵn `activeProvider` (`gemini` / `local_openai` / `offline`), nhưng người dùng ở Electron Desktop không thấy chỉ báo provider đang chạy trên giao diện phòng thi (VD: `Gemini ⚡ Flash · BYOK` hay `Offline Coach`).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị 1 chấm trạng thái nhỏ + nhãn gọn khi hover ở góc `TutorDrawerPanel` (VD: chấm xanh `Cô My AI · Khóa cá nhân`, chấm vàng `Chế độ Offline dự phòng`). Đo hiệu quả: minh bạch 100% trạng thái AI, không gây nhầm lẫn giữa AI thật và chế độ Offline.

---

### U196 — Nguyễn Thị Hồng Nhung · Sinh viên năm 3 Quản trị Khách sạn (Micro trên iPhone Safari)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U196` · Sinh viên năng động thích nói chuyện bằng micro với Cô My trên iPhone
   - **Trình độ & Gói đang dùng:** TOEIC ~550, mục tiêu 700 để thực tập resort 5 sao · Gói **Gia Sư Pro 3 tháng** (`149.000đ/3 tháng`)
   - **Thiết bị & Bối cảnh thật:** iPhone 12 + tai nghe AirPods Gen 3, trình duyệt Safari iOS, Wi-Fi ký túc xá tại Đà Nẵng, thích nằm tựa lưng vừa đeo AirPods vừa bấm mic hỏi Cô My như gọi điện thoại.
   - **Mục tiêu & Nỗi đau chính:** Luyện phản xạ nghe – đáp Part 2 và hỏi nhanh từ vựng ngành khách sạn (`Du lịch & Khách sạn`) bằng giọng nói qua AirPods, không thích bấm bàn phím nhỏ trên điện thoại.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở `Đi chợ Tự lắp đề` chọn chủ đề `Du lịch & Khách sạn` (Mini-Listening + Part 5) → làm xong câu 4 bấm nút Micro trong `TutorChatInputBar` trên Safari iOS.
   - Vì Safari iOS có `webkitSpeechRecognition`, app chạy nhánh Web Speech `vi-VN` → Nhung nói qua AirPods: *"Cô ơi câu này có từ complimentary với complementary phát âm giống nhau quá, làm sao nghe phân biệt được?"*.
   - Kết quả Safari nhận thành: *"cô ơi câu này có từ cơm li men tơ ri với cơm li men tơ đi phát âm giống nhau quá"* rồi **tự bấm gửi luôn**! Thậm chí lúc Nhung chưa hỏi xong, chỉ hít hơi 1 nhịp là Safari đã cắt câu gửi đi trước.

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Nghe Cô My qua AirPods bằng giọng `Aoede` hay `Leda` cực kỳ êm, cứ như đang gọi Messenger cho chị gia sư riêng.
     2. Khi gõ chữ hỏi câu phân biệt `complimentary` vs `complementary`, Cô My giải thích siêu duyên kèm mẹo nhớ chữ `i` = *"I love free stuff"* (miễn phí) — nhớ liền trong 5 giây!
     3. Gói Pro 3 tháng 149k chia ra chưa tới 2 ly trà sữa/tháng, đỡ tốn thời gian đi học thêm ngoài trung tâm.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Đeo AirPods định hỏi Cô My như gọi điện cho sang, ai dè nói tiếng Anh vào micro nó dịch hết sang tiếng Việt kiểu 'cơm li men tơ ri' rồi tự gửi đi luôn, ngại muốn độn thổ!"*
   - **Điểm hài lòng:** `7.5/10` · **Xác suất quay lại:** `86%` · **Xác suất trả tiền:** `80%` (Rất thích Cô My, chỉ mong sửa cái mic trên iPhone là quá hoàn hảo).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Cơ chế chọn STT trên trình duyệt Web (`SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition`) trong `TutorChatInputBar.tsx` (dòng 189–196).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dù hệ thống đã có sẵn endpoint `/api/tutor-stt` chạy Gemini Multimodal nghe song ngữ Việt–Anh cực chuẩn, `TutorChatInputBar.tsx` lại chỉ dùng `/api/tutor-stt` khi `!SpeechRec` (Electron/Firefox), còn trên Chrome & Safari iOS thì ép dùng Web Speech API `vi-VN` nên hoàn toàn vô dụng khi học viên đọc kèm từ tiếng Anh!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ưu tiên dùng `MediaRecorder -> /api/tutor-stt` (song ngữ Việt–Anh) làm mặc định cho gói Pro/BYOK ngay cả trên Chrome và Safari iOS (nếu trình duyệt hỗ trợ `MediaRecorder` audio/mp4 hoặc audio/webm), chỉ fallback về Web Speech API khi offline hoặc hết quota phụ trợ. Đo hiệu quả: độ chính xác nhận diện từ tiếng Anh trong câu hỏi tiếng Việt trên iPhone tăng từ <25% lên ≥ 92%.
   2. **Vị trí/Tính năng cụ thể:** Hành vi tự gửi ngay (`onSendMessage(finalText.trim())`) trong `TutorChatInputBar.tsx` (dòng 288 & 387).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Cả nhánh Web Speech lẫn nhánh `/api/tutor-stt` đều tự gửi ngay lập tức mà không dừng lại cho người dùng kiểm tra, dễ cắt ngang ý khi người học đang ngập ngừng nhớ từ tiếng Anh.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Luôn điền văn bản nhận diện vào ô `chatInput` (kèm focus con trỏ ở cuối) để người học xem nhanh 1 giây rồi tự bấm `Gửi`, hoặc cung cấp nút gạt `Tự gửi sau khi nói` (mặc định TẮT). Đo hiệu quả: giảm ≥ 85% câu hỏi gửi nhầm/thiếu chữ trên thiết bị di động.
   3. **Vị trí/Tính năng cụ thể:** Thao tác nhấn giữ nói (Hold-to-Talk) trên Mobile trong `TutorChatInputBar.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở nhánh `MediaRecorder`, người dùng phải bấm 1 lần để bắt đầu, nói xong phải bấm thêm lần nữa để dừng — khi cầm điện thoại 1 tay nằm học, kiểu **nhấn-giữ để nói, thả tay là dừng** (như Zalo/Messenger) tự nhiên hơn nhiều.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hỗ trợ cả 2 thao tác: bấm 1 chạm để bật/tắt ghi âm (cho câu dài) hoặc nhấn giữ >400ms rồi thả tay để dừng (trượt ngón sang trái để hủy). Đo hiệu quả: tăng tần suất sử dụng micro hỏi Cô My trên Mobile lên ≥ 2 lần.
   4. **Vị trí/Tính năng cụ thể:** Chế độ nói chuyện liên tục (Hands-free / Voice Mode) khi đang ôn Part 2 với AirPods.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đang đeo AirPods hỏi đáp 4–5 lượt với Cô My trên iPhone, mỗi lần Cô My nói xong mình vẫn phải nhìn màn hình bấm lại nút Micro khá phiền.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm chế độ tùy chọn nhỏ `🎧 Chế độ đàm thoại` trong `TutorDrawerPanel` (khi bật, chỉ cần chạm vào nút Micro to ở giữa màn hình dưới mà không bị bàn phím ảo bật lên che mất đề). Đo hiệu quả: nâng cao trải nghiệm học bằng tai nghe Bluetooth trên di động.
   5. **Vị trí/Tính năng cụ thể:** Khả năng tương thích `MediaRecorder` MIME type trên Safari iOS (`TutorChatInputBar.tsx` dòng 217–224).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Đoạn code kiểm tra MIME chỉ ưu tiên `audio/webm;codecs=opus` và `audio/webm` mà chưa kiểm tra `audio/mp4` (định dạng chuẩn của Safari iOS), và tên file gửi lên luôn đặt cứng `'question.webm'` (dòng 263) dù Safari ghi `audio/mp4`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nhánh kiểm tra `MediaRecorder.isTypeSupported('audio/mp4')` và đặt đuôi file tương ứng (`question.m4a` khi là `audio/mp4`) để `/api/tutor-stt` (vốn đã mở `ALLOWED_AUDIO_MIMES` chứa `audio/mp4`) hoạt động 100% trơn tru trên iPhone/iPad. Đo hiệu quả: tỷ lệ lỗi `400/502` từ `/api/tutor-stt` trên Safari iOS giảm về 0%.

---

### U197 — Cao Văn Tùng · Chuyên viên Marketing 26 tuổi (Vượt mốc 200 lượt Aoede trên gói Pro)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U197` · Học viên cày cường độ cao nước rút 1 tháng (250+ lượt hỏi Cô My/tháng)
   - **Trình độ & Gói đang dùng:** TOEIC ~740, mục tiêu 880+ để xin học bổng MBA · Gói **Gia Sư Pro tháng** (`59.000đ/tháng`)
   - **Thiết bị & Bối cảnh thật:** MacBook Air M1, trình duyệt Chrome, Wi-Fi căn hộ chung cư ở Đống Đa (Hà Nội), mỗi tối giải 1 đề LC hoặc RC rồi chữa sâu cùng Cô My 15–20 câu/tối.
   - **Mục tiêu & Nỗi đau chính:** Cần dùng trọn 600 lượt của gói Pro trong tháng nước rút, muốn biết rõ lộ trình tiêu hao 200 lượt giọng Aoede và chất lượng chuyển tiếp sang 400 lượt Hoài My + Ava.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Trong 16 ngày đầu, Tùng dùng hết đúng 200 lượt Cô My trên các bộ `750–850 · Bộ 1` và `850–990 · Bộ 1` với giọng mặc định `Cô My · Aoede` cực kỳ mượt.
   - Tối ngày thứ 17 (lượt thứ 201), Tùng mở đề `850–990 · Bộ 1 (LC)` hỏi Cô My câu 88 → giọng nói đột ngột biến thành giọng **`Hoài My Tươi Sáng + Ava`**, cứ tới từ tiếng Anh là bị ngắt nhẹ rồi nhảy sang giọng cô `Ava` Mỹ nghe như 2 người khác nhau nói nối câu!
   - Không có 1 dòng thông báo nào trên màn hình giải thích lý do, làm Tùng tưởng `TeacherControlPanel` bị lỗi reset cài đặt giọng — mở `TeacherControlPanel` ra thấy vẫn đang tích xanh ở `Cô My · Aoede` nên càng bối rối hơn, bấm `Nghe thử` Aoede lại ra tiếng Hoài My luôn!

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. 600 lượt/tháng với giá 59k quá xứng đáng cho giai đoạn ôn nước rút — mình hỏi thoải mái 20 câu mỗi tối không phải dè sẻn.
     2. Chế độ giải đề `850–990` sâu sắc, chỉ rõ cấu trúc đảo ngữ, giả định và bẫy paraphrase tinh vi của Part 7.
     3. Ngay cả khi chuyển sang `Hoài My + Ava`, tốc độ vào giọng nhanh hơn cả Aoede và vẫn đọc chuẩn từ tiếng Anh.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Đang quen giọng Aoede mượt suốt nửa tháng, tới tối qua tự dưng nhảy sang 2 giọng Hoài My với Ava ghép nhau nói như phát thanh viên ghép tiếng mà trong Cài đặt vẫn tích xanh Aoede — tưởng app bị bug nặng!"*
   - **Điểm hài lòng:** `8.0/10` · **Xác suất quay lại:** `88%` · **Xác suất trả tiền:** `82%` (Sẽ gia hạn thêm 1 tháng nữa tới ngày thi thật).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Trạng thái hiển thị các thẻ giọng Gemini trong `TeacherControlPanel.tsx` khi `aoedeUsed >= aoedeLimit` (lượt 201–600 của gói Pro).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đã vượt 200/200 lượt Aoede tháng này, `TeacherControlPanel` vẫn đánh dấu tích xanh `Đang chọn: Cô My · Aoede` mà không hiển thị trạng thái *"Đã hết 200/200 lượt Aoede tháng này · Đang dùng dự phòng Hoài My + Ava"*, gây cảm giác lừa dối hoặc lỗi phần mềm khi người dùng bấm chọn giọng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị thanh tiến độ `Giọng Aoede tháng này: 200/200 (Làm mới ngày 01 tháng sau)` ngay đầu mục 3 của `TeacherControlPanel`, và gắn nhãn `Đang tự động chuyển sang Hoài My + Ava` trên 5 thẻ Gemini khi đã hết lượt Aoede. Đo hiệu quả: 0% báo lỗi nhầm về việc chọn Aoede nhưng phát Hoài My.
   2. **Vị trí/Tính năng cụ thể:** Độ mượt ghép giọng song ngữ `Hoài My + Ava` (`switchPauseMs: 85` và danh sách từ ngắn `<en>...</en>`) trong `src/lib/tutor-voices.ts` và `/api/tutor-tts/route.ts`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi chuyển sang `Hoài My + Ava`, nếu câu giảng chêm nhiều từ tiếng Anh ngắn (`<en>by</en>`, `<en>in</en>`, `<en>to</en>`), việc chuyển tông giọng liên tục giữa 2 người đọc khác âm sắc (Hoài My sáng sắc ↔ Ava trầm ấm) cách nhau 85ms nghe khá "sượng" và mất tập trung.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Giảm `switchPauseMs` xuống `45–55ms`, cân bằng cao độ/âm lượng giữa `Hoài My` và `Ava`, đồng thời gợi ý rõ preset **`Ava · 1 giọng song ngữ (Nữ)`** cho học viên muốn 1 giọng liền mạch 0 token ở lượt 201–600. Đo hiệu quả: nâng điểm đánh giá độ dễ nghe ở lượt 201–600 từ 6,5/10 lên ≥ 8/10.
   3. **Vị trí/Tính năng cụ thể:** Tùy chọn "Tiết kiệm lượt Aoede" cho học viên Pro muốn dành 200 lượt Aoede cho Listening/câu khó.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện không có cách nào để đặt mặc định: *"Chỉ dùng giọng Aoede khi bấm nút `Nghe cô giảng` thủ công, còn mặc định dùng Hoài My + Ava hoặc tắt tự phát ở câu dễ"* — thành ra mình đốt hết 200 lượt Aoede ở mấy câu Part 5 rất nhanh, tới tuần luyện Listening lại không còn Aoede!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tùy chọn nhỏ trong `TeacherControlPanel`: `"Chế độ tiết kiệm Aoede (chỉ dùng Aoede khi bấm nghe lại hoặc ở đề Listening)"`. Đo hiệu quả: giúp học viên Pro phân bổ đều 200 lượt Aoede suốt 30 ngày thay vì cạn sau 2 tuần.
   4. **Vị trí/Tính năng cụ thể:** Tùy chọn gói mua thêm (Add-on) lượt Aoede hoặc dùng BYOK bổ sung khi Pro hết 200 lượt Aoede.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mình sẵn sàng trả thêm 19k–29k cho 200 lượt Aoede bổ sung trong tháng nước rút (hoặc bật tạm khóa BYOK chỉ cho TTS), nhưng hiện chỉ có cách chờ sang tháng sau mới reset.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung ghi chú rõ trong `AccountProfileModal` về ngày reset `01/MM` và cân nhắc nút mở khóa `Gói nạp thêm +200 lượt Aoede` (25k) cho nhóm Pro cường độ cao. Đo hiệu quả: mở thêm nguồn doanh thu ARPU từ nhóm học viên cày nước rút.
   5. **Vị trí/Tính năng cụ thể:** Thanh `activeReplyChips` trong `TutorChatInputBar.tsx` cho học viên mục tiêu 850+.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở các câu hỏi nối tiếp của đề `850–990`, nhiều lúc `replyChips` vẫn lặp lại câu gợi ý khá cơ bản như *"Dịch lại câu này"* thay vì đi sâu vào câu hỏi nâng cao mà người 800+ muốn hỏi.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Huấn luyện prompt `<chips>` cho đề `750–850` và `850–990` sinh chip nâng cao như `So sánh bẫy đáp án gần đúng`, `Collocation ăn điểm 900+`, `Paraphrase tương đương trong đề thật`. Đo hiệu quả: tăng tỷ lệ sử dụng chip ở nhóm đề nâng cao thêm ≥ 35%.

---

### U198 — Mai Thị Quỳnh Như · Sinh viên năm 2 Ngôn ngữ Anh (Gói Free, mê giọng Sulafat & Đi chợ tự lắp đề)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U198` · Sinh viên chuyên ngữ dùng gói Free, đánh giá cao giọng đọc & phân tích ngữ pháp sâu
   - **Trình độ & Gói đang dùng:** TOEIC ~610, mục tiêu 850+ để săn học bổng khoa · Gói **Trải Nghiệm (`free` · 0đ)**
   - **Thiết bị & Bối cảnh thật:** Laptop Acer Aspire cũ chạy Windows 10, trình duyệt Microsoft Edge, Wi-Fi ký túc xá ĐH Cần Thơ, dùng tai nghe chụp tai cũ.
   - **Mục tiêu & Nỗi đau chính:** Rất thích luyện chuyên sâu từng mảng ngữ pháp yếu bằng `Đi chợ Tự lắp đề` (tối đa 15 câu/lần ở gói Free) rồi hỏi Cô My phân tích tận gốc cấu trúc, nhưng ngân sách sinh viên eo hẹp nên cần cân nhắc kỹ trước khi đóng tiền.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào Tab `Luyện đề` → `Đi chợ Tự lắp đề` → chọn ngữ pháp `Mệnh đề quan hệ` + `Bị động & Điều kiện` (15 câu) → bấm `Ôn nhanh trước khi thi` rồi vào phòng thi chế độ `Học kèm AI`.
   - Đổi giọng Cô My sang **`Cô My · Sulafat (Ấm áp · Truyền cảm)`** — nghe mê mẩn vì ấm áp và tự nhiên như giảng viên khoa Ngoại ngữ.
   - Hỏi Cô My 3 lượt về mệnh đề quan hệ rút gọn (`reduced relative clause` chủ động `V-ing` vs bị động `V3/ed`) → Cô My giải thích bản chất ngữ pháp chuẩn 100%, không nhầm từ loại.
   - Tới lượt thứ 4, Như gõ 1 câu hỏi rất dài (~150 ký tự) hỏi về ngoại lệ của `that` sau dấu phẩy → bấm Gửi → tin nhắn của Như nhảy vào khung chat nằm trơ trọi, toast đỏ hết 3 lượt hiện lên vài giây rồi mất, mà **câu hỏi dài Như vừa gõ cũng không lấy lại được vào ô input để copy sang ngày mai!**

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Giọng `Sulafat` quá ấm và truyền cảm, nghe giải thích ngữ pháp không bị buồn ngủ hay máy móc.
     2. Kiến thức ngữ pháp của Cô My rất chuẩn chỉnh (chỉ rõ phân biệt `V-ing` rút gọn mệnh đề quan hệ với danh động từ) — dân chuyên ngữ đọc thấy rất đáng tin cậy.
     3. Mục `Đi chợ Tự lắp đề` được hỏi Cô My đầy đủ ngữ cảnh câu tự lắp (`customExamContext`) và không bị khóa giải thích từ câu 16 (do Free giới hạn 15 câu/lần).
   - **Câu nói cửa miệng/cảm xúc thật:** *"Trời ơi gõ cả một câu hỏi dài ngoằng về mệnh đề quan hệ rút gọn, bấm gửi xong mới báo hết 3 lượt hôm nay mà tin nhắn cứ nằm chơ vơ đó, muốn copy lại hay giữ nháp tới mai cũng không được!"*
   - **Điểm hài lòng:** `7.5/10` · **Xác suất quay lại:** `82%` · **Xác suất trả tiền:** `58%` (Đang để dành tiền mua gói Tự Học 149k/năm chia ra chỉ hơn 12k/tháng).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Trạng thái khung chat khi gửi tin nhắn bị chặn 429 (`ExamStudio.tsx` dòng 1002 + `useExamTutorTurn.ts` dòng 647–651).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `ExamStudio` thêm ngay bong bóng tin nhắn của học viên vào `chatMessages` **trước** khi gọi API và xóa sạch `chatInput`; đến khi API trả về 429 hết lượt thì bong bóng học viên bị treo lơ lửng không có câu trả lời và người dùng mất luôn nội dung trong ô nhập.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nếu API trả về `429 quotaExceeded`, hoàn trả nội dung vừa gõ vào `chatInput` (hoặc gắn nút `Lưu câu hỏi để mai hỏi tiếp` + đánh dấu tin nhắn `Chưa gửi được do hết lượt`), đồng thời hiển thị số lượt còn lại ngay trên nút Gửi trước khi người dùng gõ. Đo hiệu quả: 0% tin nhắn "treo không hồi âm" khi hết hạn mức.
   2. **Vị trí/Tính năng cụ thể:** Khả năng so sánh trực quan 5 giọng Gemini trong `TeacherControlPanel.tsx` (`Aoede`, `Sulafat`, `Kore`, `Leda`, `Despina`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện cả 10 giọng xếp chung thành 1 lưới 2 cột phẳng lì (5 giọng Gemini + 5 giọng Edge trộn chung danh sách), người mới nhìn vào 10 thẻ chữ nhỏ rất rối, không phân biệt ngay được đâu là nhóm **Giọng AI siêu tự nhiên (tính hạn mức Aoede)** và đâu là nhóm **Giọng 0 token không giới hạn**.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chia mục Chọn giọng trong `TeacherControlPanel` thành 2 nhóm có tiêu đề rõ ràng: **Nhóm 1: Giọng Cô My siêu tự nhiên (Gemini TTS · 5 sắc thái)** và **Nhóm 2: Giọng Tiết Kiệm 0 Token (Edge Neural · 5 giọng, luôn không giới hạn)**. Đo hiệu quả: giảm thời gian chọn đúng giọng phù hợp xuống dưới 15 giây.
   3. **Vị trí/Tính năng cụ thể:** Nút mở bảng nâng cấp từ khung `PersonalGeminiKeyWizard` cho tài khoản Free (`personal-key-upgrade-notice` dòng 217–230).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Như mở `AccountProfileModal` định xem cách gắn khóa Gemini cho gói 149k/năm thì thấy hộp thông báo *"Tính năng gắn khóa Gemini cá nhân mở khóa từ gói Tự Học (149k/năm) hoặc Gia Sư Pro"* nhưng **không có nút bấm nào** để xem gói hoặc mua ngay, phải đóng modal tự đi tìm trang `/bang-gia`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút CTA nhỏ **`Nâng cấp Tự Học (149k/năm) →`** ngay trong `personal-key-upgrade-notice` để mở thẳng `BillingCheckoutModal` chọn sẵn SKU `self_study`. Đo hiệu quả: tăng tỷ lệ chuyển đổi sang `self_study` từ nhóm sinh viên khám phá tính năng BYOK thêm ≥ 25%.
   4. **Vị trí/Tính năng cụ thể:** Ô chọn câu hỏi khi hỏi Cô My trong `Đi chợ Tự lắp đề` (`TutorDrawerPanel.tsx`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong đề tự lắp 15 câu, khi Cô My trả lời xong câu 4 và mình hỏi *"Cho em 1 câu ví dụ khác tương tự để tự làm thử"*, Cô My viết câu ví dụ dưới dạng chữ thường không có nút bấm chọn A/B/C/D tương tác.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi Cô My ra mini-quiz 1 câu trong chat, cho phép định dạng nhẹ 4 nút đáp án nhỏ `(A) (B) (C) (D)` (hoặc chip trả lời nhanh `Em chọn A`, `Em chọn B`...) để học viên bấm chọn tương tác ngay trong khung chat. Đo hiệu quả: tăng chiều sâu hội thoại từ trung bình 1,4 lượt/câu lên ≥ 2,5 lượt/câu.
   5. **Vị trí/Tính năng cụ thể:** Ghi nhớ lựa chọn giọng `Sulafat` sau khi tải lại trang / đổi trình duyệt.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên máy tính cũ hay chạy phần mềm dọn rác trình duyệt, mỗi lần xóa cookie/storage là giọng Cô My lại quay về mặc định `Aoede` (do `migrateTeacherSettingsVoice` chạy lại trên `localStorage` trống).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lưu `tutorVoiceId`, `voiceRate`, `pedagogy` vào hồ sơ tài khoản server (D1/cloud user preferences) thay vì chỉ lưu cục bộ. Đo hiệu quả: 100% thiết lập cá nhân hóa Cô My được giữ nguyên sau khi xóa cache hoặc đổi máy.

---

### U199 — Đinh Hoàng Long · Quản lý Chuỗi cung ứng 38 tuổi (Gói Pro + Gắn thêm BYOK bị ưu tiên sai)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U199` · Học viên gói Gia Sư Pro có gắn thêm khóa Gemini cá nhân để "dự phòng"
   - **Trình độ & Gói đang dùng:** TOEIC ~670, mục tiêu 800+ cho đợt đánh giá năng lực cấp quản lý · Gói **Gia Sư Pro 3 tháng** (`149.000đ/3 tháng`) + có gắn thêm BYOK
   - **Thiết bị & Bối cảnh thật:** Laptop Lenovo ThinkPad Windows 11, trình duyệt Chrome, Wi-Fi nhà riêng tại Biên Hòa (Đồng Nai), học 45 phút mỗi tối.
   - **Mục tiêu & Nỗi đau chính:** Đã mua gói Gia Sư Pro để dùng 600 lượt/tháng ổn định (và 200 lượt Aoede), nhưng thấy trong `AccountProfileModal` có mục gắn khóa Gemini cá nhân miễn phí nên gắn thêm vào với tâm lý "có thêm dự phòng càng tốt".

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Đã kích hoạt gói Gia Sư Pro 3 tháng (còn nguyên `0/600` lượt Cô My và `0/200` lượt Aoede).
   - Mở `AccountProfileModal` thấy mục `PersonalGeminiKeyWizard` nên tiện tay tạo luôn khóa Gemini miễn phí dán vào thấy hiện badge xanh `Đã gắn khóa cá nhân`.
   - Vào học `WordNest TOEIC 750–850 · Bộ 1 (RC)` hỏi liên tiếp 5 câu thì bị chậm và câu thứ 6 rơi về Offline Coach do khóa Google Free Tier của Long dính 429 RPM! Mở lại `AccountProfileModal` kiểm tra mới ngớ người: **Hạn mức gói Pro vẫn ghi `0/600` lượt chưa dùng lượt nào!** Hóa ra mã nguồn (`checkAndConsumeTutorQuota` & `resolveSharedGeminiApiKey`) cứ thấy có BYOK là **bỏ qua hoàn toàn quỹ server mạnh của gói Pro** để gọi thẳng khóa miễn phí yếu hơn của cá nhân!

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Khi gỡ khóa cá nhân ra bằng nút thùng rác (`remove-personal-key-btn`), hệ thống lập tức chạy lại bằng server gói Pro siêu nhanh và ổn định, hỏi 15 câu liên tục không bao giờ dính 429.
     2. Chế độ `Thi thử (mock)` tách bạch sạch sẽ, không lộ đáp án hay gợi ý cho tới lúc nộp bài, đúng cảm giác phòng thi nghiêm túc.
     3. Giọng `Aoede` và `Kore` rõ ràng, rất hợp với phong cách làm việc nhanh gọn của dân quản lý.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Tôi bỏ tiền mua gói Gia Sư Pro 600 lượt rồi, gắn thêm khóa cá nhân chỉ để phòng khi hết 600 lượt thôi — ai dè app lại bỏ xó 600 lượt tôi đã trả tiền để chạy cái khóa miễn phí hay bị lỗi 429 của Google!"*
   - **Điểm hài lòng:** `7.5/10` · **Xác suất quay lại:** `85%` · **Xác suất trả tiền:** `80%` (Rất hài lòng với gói Pro sau khi gỡ khóa cá nhân ra).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Thứ tự ưu tiên giữa quỹ gói Pro (600 lượt/tháng) và khóa cá nhân BYOK trong `src/lib/ai-quota-guard.server.ts` & `PersonalGeminiKeyWizard.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện tại `resolveSharedGeminiApiKey` luôn ưu tiên `x-gemini-key` ngay cả khi tài khoản đang là `Gia Sư Pro` còn nguyên 600/600 lượt server tốc độ cao! Điều này khiến người dùng Pro gắn thêm khóa dự phòng vô tình nhận trải nghiệm tệ hơn (hay bị 429 Free Tier Google) trong khi bỏ phí hạn mức Pro đã mua.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Với tài khoản `pro` / `club`, thêm tùy chọn mặc định bật: **`Ưu tiên dùng hết 600 lượt máy chủ Pro trước, tự động chuyển sang khóa cá nhân khi hết lượt`** (chỉ gửi header `x-gemini-key` khi `remaining === 0` hoặc user tự chọn chế độ ưu tiên khóa cá nhân). Đo hiệu quả: 100% người dùng Pro có gắn BYOK tận dụng tối đa 600 lượt ổn định đã trả tiền.
   2. **Vị trí/Tính năng cụ thể:** Khung `PersonalGeminiKeyWizard.tsx` khi hiển thị cho tài khoản đang ở gói `Gia Sư Pro`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mô tả hiện tại chỉ ghi chung chung *"Hỏi Cô My không giới hạn bằng khóa miễn phí..."*, không cảnh báo rõ cho người dùng Pro là *"Bạn đang có sẵn 600 lượt Pro/tháng bấm học ngay — KHÔNG CẦN gắn khóa cá nhân trừ khi dùng vượt 600 lượt"*.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Với `activePlanTier === 'pro' | 'club'`, mặc định thu gọn `PersonalGeminiKeyWizard` thành 1 accordion đóng kèm dòng xanh: *"Gói Gia Sư Pro của bạn đã bật sẵn Cô My (còn X/600 lượt) — không cần cài khóa. Chỉ mở mục này nếu muốn gắn khóa dự phòng khi vượt 600 lượt."* Đo hiệu quả: giảm ≥ 75% trường hợp người dùng Pro tự gắn khóa không cần thiết.
   3. **Vị trí/Tính năng cụ thể:** Nút `Gỡ khóa cá nhân` (`remove-personal-key-btn`) trong `PersonalGeminiKeyWizard.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nút xóa chỉ có duy nhất biểu tượng thùng rác `Trash2` không có chữ, không có hộp xác nhận ngắn và không có nút `"Tạm tắt khóa"` (phải xóa hẳn mất công copy lại sau này).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung công tắc bật/tắt nhanh `Đang bật / Tạm tắt khóa cá nhân` bên cạnh nút `Xóa khóa` (có chữ rõ ràng). Đo hiệu quả: cho phép học viên chuyển đổi giữa khóa cá nhân và quỹ gói trong 1 giây mà không phải xóa đi dán lại.
   4. **Vị trí/Tính năng cụ thể:** Cảnh báo trên `TutorDrawerPanel` khi khóa cá nhân đang gây chậm hoặc lỗi ở tài khoản Pro.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Lúc khóa BYOK bị 429 trên tài khoản Pro, hệ thống rơi về Offline Coach thay vì tự động dự phòng về quỹ 600 lượt Pro còn dư của chính người dùng đó!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nếu người dùng `pro` / `club` còn lượt gói (`remaining > 0`) mà khóa BYOK bị 429/lỗi, tự động failover sang quỹ server Pro và thông báo nhẹ *"Khóa cá nhân tạm bận — đã tự động chuyển sang quỹ Gia Sư Pro của bạn"*. Đo hiệu quả: 0% người dùng Pro bị rơi về Offline Coach khi vẫn còn hạn mức Pro.
   5. **Vị trí/Tính năng cụ thể:** Hiển thị thống kê lịch sử tiêu thụ lượt Cô My theo ngày trong `AccountProfileModal`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dân quản lý thích xem tốc độ tiêu hao (VD: tuần này đã hỏi 85 lượt, tốc độ này đủ dùng hết tháng hay sẽ thiếu), nhưng hiện chỉ thấy tổng số `used / 600` và `aoedeUsed / 200` mà không có ngày reset chu kỳ tiếp theo.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ghi rõ dưới thanh hạn mức: `Làm mới về 0 vào 00:00 ngày 01/01/2027 (còn 6 ngày)` kèm tốc độ trung bình `~12 lượt/ngày`. Đo hiệu quả: giúp học viên Pro chủ động điều tiết kế hoạch ôn thi trước ngày thi thật.

---

### U200 — Tạ Thị Lan Anh · Sinh viên năm 4 Luật Kinh tế (Học ở thư viện trường, ghét loa tự phát bất ngờ)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U200` · Sinh viên học nơi công cộng yên tĩnh (thư viện), đọc nhanh, hay hỏi sâu cấu trúc câu phức
   - **Trình độ & Gói đang dùng:** TOEIC ~700, mục tiêu 850+ để ứng tuyển công ty luật quốc tế · Gói **Tự Học** (`149.000đ/năm`) + BYOK
   - **Thiết bị & Bối cảnh thật:** iPhone 13 Mini (màn hình nhỏ 5.4 inch) + Chrome iOS, dùng Wi-Fi thư viện ĐH Luật Hà Nội (không gian cực kỳ yên tĩnh, quên mang tai nghe).
   - **Mục tiêu & Nỗi đau chính:** Cần đọc kỹ các bẫy câu điều kiện, đảo ngữ, hợp đồng pháp lý trong đề Đọc Part 6–7; cực kỳ sợ bị app tự phát tiếng to giữa thư viện đông người.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Lần đầu mở `WordNest TOEIC 750–850 · Bộ 1 (RC)` trên iPhone ở thư viện → bấm `Hỏi sâu thêm Cô My` ở Câu 134 (Part 6 về điều khoản hợp đồng) → vì mặc định `voiceEnabled: true` (do `migrateTeacherSettingsVoice` ép `voiceEnabled: true` lần đầu!), giọng Cô My bất ngờ vang lên khá to giữa phòng đọc im phăng phắc làm Lan Anh cuống cuồng vội bấm nút âm lượng điện thoại và tìm nút `Giọng bật` bé xíu trên góc phải để tắt!
   - Sau khi tắt tiếng, Lan Anh hỏi nối tiếp 4 lượt về câu đảo ngữ `Should the client fail to...` và cách phân biệt `provided that` vs `unless` — đọc bảng trắng cực kỳ ưng ý vì ngắn gọn, logic chặt chẽ như văn bản pháp lý.

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Phân tích logic ngữ pháp của Cô My rất sắc sảo, đặc biệt khi mình hỏi vặn lại về câu điều kiện đảo ngữ và các từ nối pháp lý (`notwithstanding`, `provided that`).
     2. Chế độ `Hỏi nối tiếp` nhớ mạch 6 lượt trên câu khó giúp mình đào tận gốc 1 cấu trúc ngữ pháp trong 2 phút.
     3. Không hiện chữ `AI` rườm rà trên tên đề thi hay giao diện — nhìn thanh lịch, nghiêm túc.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Ngồi thư viện trường im thin thít, bấm hỏi Cô My phát tiếng cô vang ầm cả dãy bàn làm ngại chín cả mặt! Giá mà trước khi phát lần đầu hỏi mình một câu là có đang đeo tai nghe không!"*
   - **Điểm hài lòng:** `8.0/10` · **Xác suất quay lại:** `86%` · **Xác suất trả tiền:** `74%` (Đã mua Tự Học, đánh giá rất cao chất lượng học thuật).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Thiết lập mặc định `voiceEnabled: true` trong `migrateTeacherSettingsVoice` (`src/lib/tutor-voices.ts` dòng 241) và màn hình mở đề `ExamStudio`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Học viên mở đề Đọc (RC) ở thư viện, quán cà phê, văn phòng hay trên xe buýt rất thường không đeo tai nghe; việc tự động bật phát tiếng ngay khi hỏi Cô My lần đầu gây tình huống xấu hổ ở nơi công cộng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trên màn hình chào `"Chúc bạn thi tốt"` (hoặc lần đầu mở phòng thi RC), hiển thị nhanh công tắc nổi bật `🔊 Bật giọng Cô My / 🔇 Tắt tiếng (chỉ đọc chữ)` để người dùng chọn chủ động trong 1 chạm; riêng đề Reading trên Mobile có thể nhắc nhẹ *"Đang bật loa Cô My"*. Đo hiệu quả: giảm ≥ 90% tình huống phát âm thanh ngoài ý muốn ở không gian yên tĩnh.
   2. **Vị trí/Tính năng cụ thể:** Thanh `TutorDrawerPanel` trên màn hình nhỏ `iPhone 13 Mini` (`375px`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nút `Giọng bật / Giọng tắt` ở dòng trên cùng bên phải hơi nhỏ và chỉ đổi sắc thái viền nhẹ — lúc đang hoảng muốn tắt tiếng gấp rất khó nhìn thấy ngay tức thì; trong khi nút `Đang giảng · Dừng` lại nằm tuốt dưới đáy bong bóng tin nhắn (phải cuộn xuống mới bấm dừng được!).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi Cô My đang phát tiếng (`voicePlayingMsgId !== null`), biến nút `Giọng bật` cố định ở header `TutorDrawerPanel` thành nút đỏ nhấp nháy nổi bật **`⏹ Đang nói · Bấm tắt ngay`** để có thể ngắt tiếng ngay lập tức ở bất kỳ vị trí cuộn nào. Đo hiệu quả: thời gian phản xạ tắt tiếng khẩn cấp giảm từ ~3,5 giây xuống <0,5 giây.
   3. **Vị trí/Tính năng cụ thể:** Cách định dạng văn bản tiếng Anh dài trong `TutorChatMessagesList.tsx` (dòng 24–41).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi Cô My trích dẫn 1 câu tiếng Anh >28 ký tự trong dấu backtick, code render bằng `inline-block my-0.5 px-2 py-0.5 italic font-serif` — trên màn hình hẹp 375px của iPhone 13 Mini, các thẻ `inline-block` dài hay bị đẩy xuống dòng tạo khoảng trống lởm chởm ở dòng trên.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đổi `inline-block` thành `block w-full` (cho câu >45 ký tự) hoặc `inline` với padding ngang gọn (cho cụm 28–45 ký tự) để bố cục chữ trên màn hình 375px thẳng hàng, dễ đọc. Đo hiệu quả: 0 lỗi khoảng trắng gãy dòng bất thường trên viewport 375px.
   4. **Vị trí/Tính năng cụ thể:** Tính năng đánh dấu (Bookmark) câu hỏi & lời giảng hay trong `TutorChatMessagesList.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Những lần Lan Anh hỏi vặn Cô My ra bảng so sánh cực đỉnh giữa `provided that` / `assuming that` / `unless`, thoát đề là mất sạch không có chỗ nào lưu lại để ôn trước ngày thi.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút icon `📌 Lưu lời giảng này` trên từng bong bóng trả lời của Cô My, gom vào 1 mục nhỏ `"Ghi chú Cô My đã lưu"` trong tab `Lịch sử & Sổ lỗi` (`ExamView`). Đo hiệu quả: ≥ 30% học viên ôn thi lưu ít nhất 5 lời giảng quan trọng để đọc lại tuần cuối.
   5. **Vị trí/Tính năng cụ thể:** Điều chỉnh độ dài câu trả lời Lượt 2+ cho người đọc nhanh (`tutor-prompt.server.ts`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở Lượt 2+, đôi khi mình muốn Cô My so sánh hẳn 3 cấu trúc trong 1 bảng Markdown (`| Cấu trúc | Nghĩa | Ví dụ |`), nhưng `renderRichChatText` trong `TutorChatMessagesList.tsx` hiện **chưa hỗ trợ render bảng Markdown (`| ... |`)** nên nếu AI lỡ xuất bảng sẽ bị hiện thô dấu gạch đứng `|---|---|`!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung bộ parse bảng Markdown gọn (render thành `<table>` cuộn ngang sạch sẽ) vào `renderRichChatText` trong `TutorChatMessagesList.tsx`. Đo hiệu quả: 100% bảng so sánh từ vựng/ngữ pháp hiển thị đẹp, không bao giờ lộ ký tự `|---|---|` thô.

---

### U201 — Nguyễn Văn Hùng · Kỹ sư Cơ khí 45 tuổi (Sợ Google AI Studio & Thử giọng nam Nam Minh)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U201` · Người đi làm U50 lớn tuổi, ngại công nghệ, thích giọng nam giải thích
   - **Trình độ & Gói đang dùng:** TOEIC ~430, cần 550 để đủ điều kiện bổ nhiệm quản đốc phân xưởng · Gói **Tự Học** (`149.000đ/năm`)
   - **Thiết bị & Bối cảnh thật:** PC Windows 10 để bàn + loa vi tính 2.0, trình duyệt Chrome, mạng cáp quang VNPT tại Hạ Long (Quảng Ninh), học mỗi tối 40 phút sau bữa cơm.
   - **Mục tiêu & Nỗi đau chính:** Rất sợ đụng vào mấy trang tiếng Anh kiểu Google Cloud/API vì sợ bấm nhầm mất tiền hay khóa Gmail cơ quan; đồng thời quen nghe giọng nam trầm ấm nên mở `TeacherControlPanel` chọn giọng `Nam Minh`.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở `AccountProfileModal` → xem `PersonalGeminiKeyWizard` → bấm thử `Mở trang lấy khóa` sang Google AI Studio → thấy hàng chữ tiếng Anh `Google AI Studio`, `API keys`, `Billing`, `Create API key` → hoảng quá đóng luôn không dám tạo, chỉ dùng 3 lượt Cô My miễn phí/ngày của gói Tự Học.
   - Vào `TeacherControlPanel` kéo xuống dưới cùng thấy duy nhất 1 giọng nam là **`Nam Minh · Thuần Việt (Nam)`** (`vi-VN-NamMinhNeural`) → bấm `Nghe thử` rồi chọn dùng cho đề `WordNest TOEIC 450–550 · Bộ 1 (RC)` Câu 112.
   - Khi `Nam Minh` đọc lời giải có chêm các từ tiếng Anh (`<en>revised budget</en>`, `<en>maintenance schedule</en>`), vì preset `vi-VN-NamMinhNeural` trong `tutor-voices.ts` (dòng 184–194) **không khai báo `enVoiceId`** nên server rơi vào nhánh đơn giọng (dòng 454 của `/api/tutor-tts/route.ts`), khiến giọng nam đọc tiếng Anh theo kiểu Việt hóa nghe rất buồn cười (*"rơ-vai bớt-gét"*).

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Có riêng 1 giọng nam (`Nam Minh`) để lựa chọn thay vì chỉ toàn giọng nữ, nghe câu tiếng Việt rất trầm ấm, mạch lạc.
     2. 3 lượt hỏi miễn phí mỗi ngày của gói Tự Học kết hợp 200/200 lời giải chi tiết tiếng Việt vẫn đủ để chú tự học đều mỗi tối.
     3. Màn hình máy tính để bàn chia 2 cột Đề bên trái — Cô My bên phải, kéo thanh chia độ rộng (`paperWidthPct` 48%–78%) cực kỳ thoải mái.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Chú thích giọng nam cho dễ nghe, chọn ông Nam Minh đọc tiếng Việt thì hay lắm mà tới mấy chữ tiếng Anh ổng đọc kiểu Việt hóa nghe ngộ ghê; còn cái bước qua Google lấy khóa thì chú chịu, toàn tiếng Anh sợ bấm bậy lắm!"*
   - **Điểm hài lòng:** `6.5/10` · **Xác suất quay lại:** `76%` · **Xác suất trả tiền:** `65%` (Sẽ mua Gia Sư Pro 149k/3 tháng cho khỏi phải đụng vào Google AI Studio).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Cấu hình preset `vi-VN-NamMinhNeural` trong `src/lib/tutor-voices.ts` (dòng 184–194).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `Nam Minh` không có cấu hình ghép giọng tiếng Anh (`viVoiceId` + `enVoiceId`), khác với 3 preset `Hoài My` có ghép `Ava`. Hậu quả là mọi thẻ `<en>...</en>` bị gỡ sạch rồi đưa giọng thuần Việt đọc trực tiếp, làm sai hoàn toàn phát âm tiếng Anh TOEIC.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ghép `viVoiceId: 'vi-VN-NamMinhNeural'` với `enVoiceId: 'en-US-AndrewMultilingualNeural'` (hoặc `en-US-BrianMultilingualNeural` giọng nam Mỹ đọc chậm `-10%`), và bổ sung thêm 1 giọng nam Gemini TTS (như `Puck` hoặc `Charon`) cho nhóm học viên thích thầy giáo nam. Đo hiệu quả: 100% từ tiếng Anh ở preset giọng nam được phát âm chuẩn bản xứ.
   2. **Vị trí/Tính năng cụ thể:** Trải nghiệm người lớn tuổi không rành tiếng Anh khi mở `PersonalGeminiKeyWizard.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ngay cả khi có chữ *"miễn phí 100%, không cần thẻ ngân hàng"*, trang đích Google AI Studio vẫn hiển thị toàn tiếng Anh kèm mục `Pricing / Set up billing` khiến người U45–U55 cực kỳ bất an và bỏ cuộc ngay giây thứ 10.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đưa phần giải thích bằng **video màn hình thật có giọng tiếng Việt chỉ từng cú click** (dài 45 giây) ngay trong modal `PersonalGeminiKeyWizard`, và hiển thị rõ *"Nếu ngại tạo khóa Google, chọn gói Gia Sư Pro 59k/tháng để bấm hỏi ngay không cần cài đặt"*. Đo hiệu quả: giảm tỷ lệ bỏ cuộc gây hụt hẫng xuống <20%.
   3. **Vị trí/Tính năng cụ thể:** Thanh kéo chia 2 cột (`handleSplitPointerDown`) giữa đề thi và `TutorDrawerPanel` trên màn hình PC lớn (`1440px+`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Thanh kéo chia độ rộng cột đề (`48%–78%`) hơi mảnh nên người lớn tuổi không biết là kéo được để làm khung Cô My to ra cho dễ đọc.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị icon tay nắm (`GripVertical`) rõ hơn ở giữa thanh chia kèm tooltip `"Kéo để mở rộng khung Cô My"`, và lưu độ rộng người dùng chọn vào `localStorage`. Đo hiệu quả: tăng tỷ lệ sử dụng thanh chia trên màn hình Desktop thêm ≥ 30%.
   4. **Vị trí/Tính năng cụ thể:** Lỗi im lặng khi nút `Nghe thử` trong `TeacherControlPanel.tsx` gặp lỗi mạng/429 (dòng 167–170).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi chú bấm `Nghe thử` giọng `Aoede` lúc đã hết 3 lượt miễn phí hoặc mạng chập chờn, vòng xoay `Loader2` quay 1 giây rồi tắt phụt, **không hiện bất kỳ thông báo lỗi nào** (`if (!res.ok) { setSamplingVoiceId(null); return; }`), khiến chú tưởng loa máy tính bị hỏng!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Dùng file MP3 mẫu tĩnh cho `Nghe thử` để không bao giờ lỗi 429, đồng thời nếu audio lỗi vẫn hiện toast rõ ràng `"Không phát được mẫu giọng — kiểm tra lại mạng hoặc loa máy tính"`. Đo hiệu quả: 0% sự cố "bấm nút không có phản hồi gì".
   5. **Vị trí/Tính năng cụ thể:** Phản hồi âm thanh xác nhận thao tác & ngôn ngữ gần gũi hơn cho người học U45 trong `TutorDrawerPanel`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi vào `ExamStudio`, tin nhắn mở đầu mặc định chỉ là 1 dòng ngắn, không gợi ý cách hỏi dễ hiểu cho người mới lớn tuổi (VD: bấm nút nào để hỏi từ vựng, bấm nút nào để nghe lại).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm 1 thẻ chào gọn 3 nút mẫu cho lần đầu vào `TutorDrawerPanel`: `Giải thích câu này dễ hiểu nhất`, `Dịch toàn bộ câu này sang tiếng Việt`, `Chỉ mẹo tránh bẫy nhanh`. Đo hiệu quả: tăng tỷ lệ người dùng lần đầu gửi câu hỏi đầu tiên cho Cô My trong vòng 60 giây lên ≥ 80%.

---

### U202 — Phạm Ngọc Trâm · Sinh viên năm 3 Tài chính Ngân hàng (iPad + Apple Pencil, Highlight & Bôi đen Part 7)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U202` · Sinh viên dùng iPad ghi chú trực tiếp trên đề, tương tác mạnh với `<actions>` gạch đề
   - **Trình độ & Gói đang dùng:** TOEIC ~650, mục tiêu 800 để thi tuyển thực tập sinh ngân hàng nước ngoài · Gói **Gia Sư Pro tháng** (`59.000đ/tháng`)
   - **Thiết bị & Bối cảnh thật:** iPad Gen 9 + Apple Pencil, Safari iPadOS (màn hình ngang chia 2 cột Đề + Cô My), học tại quán cà phê học bài ở Quận 1 (TP.HCM).
   - **Mục tiêu & Nỗi đau chính:** Có thói quen vừa đọc Part 7 vừa gạch chân/tô sáng dẫn chứng trên đề; rất thích xem Cô My tự tô vàng dẫn chứng bằng `<actions>` nhưng cực kỳ khó chịu nếu các vết đánh dấu của Cô My bị mất khi chuyển sang câu kế tiếp trong cùng 1 bài đọc!

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở `WordNest TOEIC 750–850 · Bộ 1 (RC)` ở chế độ `Học kèm AI` → đọc chùm 4 câu Part 7 (Câu 176–179).
   - Bôi đen câu `"all applications must be submitted prior to the quarterly audit"` trên `WordPaperEditor` → Floating Selection Toolbar hiện lên → bấm **`Hỏi Cô My`** → Cô My trả lời cực nhanh và tự tô vàng dẫn chứng ngay trên đoạn văn cho Câu 176!
   - Trâm bấm chuyển sang Câu 177 (cùng chung đoạn văn đó!) để hỏi tiếp → hàm `selectQuestionRow` ở `ExamStudio.tsx` dòng 962 gọi **`setAnnotations([])`** xóa sạch luôn vết tô vàng Cô My vừa chỉ ở Câu 176; lúc Trâm quay lại Câu 176 đối chiếu thì trang đề lại trắng tinh như chưa từng được Cô My gạch!

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Thanh công cụ nổi Floating Selection Toolbar tự né mép màn hình trên iPad cực kỳ mượt, không bị che chữ khi bôi đen bằng tay hay bút.
     2. Cảm giác Cô My tự tô vàng dẫn chứng (`highlight`) và gạch lượn sóng đỏ chỗ bẫy (`underline wavy`) trực tiếp lên đề đọc giống hệt gia sư cầm bút dạ quang ngồi bên cạnh.
     3. Giao diện Warm Paper trên màn hình iPad đẹp như tờ giấy thi thật, không bị cảm giác "web thi trắc nghiệm khô cứng".
   - **Câu nói cửa miệng/cảm xúc thật:** *"Cô My vừa tô vàng dẫn chứng câu 176 đẹp ơi là đẹp, mình mới bấm qua câu 177 trong cùng bài đọc rồi quay lại là vết tô của cô bay màu sạch trơn, uổng quá trời!"*
   - **Điểm hài lòng:** `8.5/10` · **Xác suất quay lại:** `91%` · **Xác suất trả tiền:** `84%` (Sẽ lên gói Pro 3 tháng nếu giữ được lịch sử vết gạch của Cô My khi ôn lại bài).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Hành vi xóa sạch `setAnnotations([])` mỗi khi chuyển câu trong `selectQuestionRow` (`ExamStudio.tsx` dòng 962).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Vết tô vàng/gạch sóng đỏ từ `<actions>` của Cô My bị xóa trắng mỗi lần người dùng bấm sang câu khác, kể cả trong cùng 1 bài đọc Part 7 có 3–5 câu chung nhau, làm mất toàn bộ trực quan sư phạm khi quay lại đối chiếu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lưu `annotations` theo bản đồ `Record<questionId, PaperAnnotation[]>` thay vì 1 mảng phẳng duy nhất; khi quay lại câu cũ lập tức hiển thị lại các vết gạch Cô My đã chỉ (kèm nút xóa riêng nếu muốn). Đo hiệu quả: 100% dẫn chứng Cô My gạch được bảo toàn trong suốt phiên chữa bài.
   2. **Vị trí/Tính năng cụ thể:** Liên kết trực quan giữa tin nhắn chat Cô My và vết gạch trên tờ đề (`WordPaperEditor`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở bài đọc Part 7 dài (2–3 đoạn văn), khi Cô My tô vàng 1 câu dẫn chứng ở đoạn 2 nhưng màn hình tờ đề bên trái đang cuộn ở đoạn 1, người dùng không biết vết tô vàng đang nằm ở đâu mà phải tự cuộn đi tìm.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự động `scrollIntoView({ behavior: 'smooth', block: 'center' })` tới vết highlight mới nhất của Cô My kèm hiệu ứng nhấp nháy viền nhẹ 1,5 giây, và gắn nút nhỏ `📍 Soi trên đề` trên bong bóng Cô My. Đo hiệu quả: giảm thời gian tìm dẫn chứng trên bài Part 7 dài từ ~6 giây xuống <1 giây.
   3. **Vị trí/Tính năng cụ thể:** Lựa chọn hành động khi bôi đen chọn chữ trên Floating Selection Toolbar (`handleAskTeacherSelection`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên iPad, khi bôi đen 1 cụm từ rồi bấm `Hỏi Cô My`, câu hỏi tự động gửi đi luôn mà không cho mình gõ thêm 1 câu ghi chú ngắn (VD: *"Cụm này có đồng nghĩa với đáp án B không cô?"*).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép nút `Hỏi Cô My` trên toolbar đính kèm trích dẫn `"..."` dưới dạng chip ngữ cảnh vào `TutorChatInputBar` kèm 2 nút gửi nhanh (`Hỏi nghĩa & vai trò câu này` / `Tự gõ câu hỏi thêm`). Đo hiệu quả: tăng độ sát ý của các lượt hỏi từ đoạn bôi đen lên ≥ 90%.
   4. **Vị trí/Tính năng cụ thể:** Tính năng tô sáng màu cá nhân song song với tô sáng của Cô My (`studentWorkspace.highlights`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi Trâm tự tô vàng đoạn văn bằng thanh công cụ rồi bấm hỏi Cô My, Cô My cũng tô vàng chồng lên cùng 1 tông màu `gold` nên không phân biệt được đâu là chỗ mình tự gạch, đâu là chỗ Cô My chỉ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn nhãn nhỏ `Cô My` (badge mini hoặc viền gạch chân nét đứt xanh đặc trưng) cho các highlight sinh ra từ `<actions>` của Cô My để tách bạch hoàn toàn với highlight của học viên. Đo hiệu quả: 100% học viên phân biệt tức thì ghi chú của mình và của Cô My.
   5. **Vị trí/Tính năng cụ thể:** Bố cục chia màn hình iPad ngang (`1024px`) của `ExamStudio`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở chiều ngang `1024px` (iPad Gen 9), cột `TutorDrawerPanel` mặc định chiếm hơi hẹp (~30–32%) khiến các bảng trắng 3 mục của Cô My bị bóp ngang phải cuộn dọc khá nhiều.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trên viewport `1024px–1200px`, đặt tỷ lệ mặc định cân đối hơn (`paperWidthPct = 58%`, `tutorPane = 42%`) kèm 1 nút thu phóng nhanh `Mở rộng khung Cô My`. Đo hiệu quả: giảm 35% thao tác cuộn khung chat trên máy tính bảng.

---

### U203 — Trần Đình Khoa · Thực tập sinh Kiểm toán 22 tuổi (Cày đêm Dark Mode, muốn xem lại lịch sử hỏi Cô My)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U203` · Sinh viên mới ra trường đi làm Big4, cày khuya cường độ cao, học có hệ thống
   - **Trình độ & Gói đang dùng:** TOEIC ~750, mục tiêu 900+ để được giữ lại chính thức sau kỳ thực tập · Gói **Gia Sư Pro 3 tháng** (`149.000đ/3 tháng`)
   - **Thiết bị & Bối cảnh thật:** Laptop Gaming Asus ROG (Windows 11, Chrome), bật **Dark Mode** toàn app, tắt loa (`Giọng tắt`) học từ 23h00–0h30 tại chung cư mini Quận 1 (TP.HCM).
   - **Mục tiêu & Nỗi đau chính:** Cần hệ thống hóa lại toàn bộ những câu khó từng hỏi Cô My trên cả 5 bộ đề để cuối tuần mở ra đọc lại 1 lượt (như quyển vở chữa bài 1-1), chứ không muốn chữa xong đóng đề là quên sạch.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở `WordNest TOEIC 850–990 · Bộ 1 (RC)` ở Dark Mode → hỏi Cô My 18 câu khó suốt 45 phút (cả Lượt 1 lẫn Lượt 2 phân biệt cấu trúc ngữ pháp & từ vựng tài chính/kiểm toán).
   - Xong buổi học, Khoa vào Tab `Luyện đề` → `Lịch sử & Sổ lỗi` (`history`) để tìm lại 18 đoạn giải thích cực chất vừa hỏi Cô My → phát hiện `Sổ lỗi` chỉ lưu đáp án tĩnh ngắn gọn 2 dòng (`explanationVi`), **hoàn toàn không lưu lại lịch sử hội thoại đã hỏi sâu với Cô My**!
   - Cũng trong Dark Mode, Khoa để ý dòng `Mẹo nhớ nhanh:` trong `InlineTeacherCoachButton.tsx` (dòng 193: `backgroundColor: 'var(--gold-soft)', color: 'var(--gold)'`) và thẻ `Bẫy hay gặp:` (`text-amber-700` cứng ở `QuickExplanationCard.tsx` dòng 169) có độ tương phản hơi tối khó đọc trên nền đen.

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Đề `850–990` có chiều sâu thực sự, kết hợp với Cô My phân tích bẫy nâng cao rất đã, không bị cảm giác "đề quá dễ".
     2. Chế độ Dark Mode tổng thể dịu mắt cho dân cày đêm, không bị nền trắng chói lòa.
     3. Tốc độ phản hồi bảng trắng nhanh, dứt khoát, cực kỳ hợp nhịp làm việc áp lực cao của dân kiểm toán.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Hôm qua cày khuya hỏi Cô My cả chục câu Part 7 hóc búa giải thích hay mê ly, nay vào Sổ lỗi định xem lại mà mất tăm hết trơn, chỉ còn mỗi 2 dòng giải tĩnh mặc định — phí mất bao nhiêu công hỏi!"*
   - **Điểm hài lòng:** `8.5/10` · **Xác suất quay lại:** `92%` · **Xác suất trả tiền:** `88%` (Chắc chắn gia hạn gói 3 tháng tiếp theo).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Tích hợp lịch sử hội thoại Cô My vào Tab `Luyện đề` → `Lịch sử & Sổ lỗi` (`ExamView`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mọi lượt đối đáp sâu với Cô My (vốn tốn quota Pro và chứa giải thích cá nhân hóa theo đúng chỗ yếu của học viên) chỉ tồn tại trong bộ nhớ RAM của `ExamStudio`, đóng đề là mất vĩnh viễn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lưu cục bộ (IndexedDB/cloud sync nhẹ) lịch sử các cuộc trò chuyện Cô My gắn theo `(examId, questionId)`, cho phép bấm vào bất kỳ câu sai nào trong `Lịch sử & Sổ lỗi` để đọc lại nguyên văn lời Cô My đã giảng mà không tốn lượt hỏi lại. Đo hiệu quả: giảm ≥ 35% lượt hỏi trùng câu hỏi cũ và tăng tỷ lệ ôn lại `Sổ lỗi` trước ngày thi lên ≥ 70%.
   2. **Vị trí/Tính năng cụ thể:** Độ tương phản màu chữ ở Dark Mode trong `QuickExplanationCard.tsx` (dòng 169 `text-amber-700`, dòng 78 `#15803D` / `#B91C1C`) và `InlineTeacherCoachButton.tsx` (dòng 193 `var(--gold)`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Một số mã màu chữ trong thẻ giải nhanh và thẻ Cô My bị hardcode tông tối (`text-amber-700`, `#B91C1C`, `#15803D`) thay vì dùng biến CSS thích ứng Dark Mode (`var(--amber-text)`, `var(--red-text)`, `var(--green-text)`), nên ở Dark Mode chữ bị chìm vào nền tối gây mỏi mắt lúc 12h đêm.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chuyển 100% màu chữ cảnh báo/đúng/sai trong `QuickExplanationCard` và `InlineTeacherCoachButton` sang token CSS đạt chuẩn tương phản WCAG AA (`>= 4.5:1`) ở cả Light và Dark Mode. Đo hiệu quả: 0 lỗi tương phản màu trên audit Dark Mode.
   3. **Vị trí/Tính năng cụ thể:** Chức năng lọc tin nhắn theo câu hỏi đang chọn trong `TutorDrawerPanel.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi cày 18 câu liên tiếp trong cùng 1 buổi chữa đề, khung chat `TutorChatMessagesList` trở thành 1 dòng chảy dài hơn 50 tin nhắn lẫn lộn từ câu 101 đến câu 195 — muốn xem lại đoạn Cô My vừa giải cho câu 134 phải cuộn chuột mỏi tay.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút lọc nhỏ ở góc trên khung chat: `Chỉ xem Câu đang chọn (Câu 134)` ↔ `Xem toàn bộ buổi học`, kèm thẻ phân cách `── Câu 134 ──` giữa các câu hỏi khác nhau. Đo hiệu quả: tìm lại lời giảng của bất kỳ câu nào trong <2 giây.
   4. **Vị trí/Tính năng cụ thể:** Xuất tóm tắt ghi chú học tập sau phiên hỏi Cô My (`ExamStudio`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dân kiểm toán/tài chính hay tổng hợp lỗi sai vào Notion hoặc in ra 1 tờ A4 ôn trước giờ thi, nhưng hiện không có nút sao chép nhanh hoặc xuất Markdown tóm tắt các câu đã hỏi Cô My trong buổi đó.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút `📋 Sao chép sổ ghi chú Cô My (18 câu)` ở thanh đầu `TutorDrawerPanel` (hoặc màn tổng kết sau khi làm bài) xuất định dạng Markdown sạch sẽ. Đo hiệu quả: phục vụ nhóm người học có hệ thống cao, tăng mức độ gắn bó dài hạn.
   5. **Vị trí/Tính năng cụ thể:** Đếm lượt còn lại khi mở song song 2 tab trình duyệt (`ExamStudio` + `FlashcardView`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi Khoa mở 2 tab Chrome song song để vừa chữa đề vừa xem thẻ từ vựng, hỏi Cô My ở tab này không tự cập nhật bộ đếm hiển thị ở `AccountProfileModal` của tab kia nếu không F5.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cập nhật trạng thái quota từ response header/payload trả về của `/api/exam-tutor` và đồng bộ qua `BroadcastChannel` giữa các tab cùng trình duyệt. Đo hiệu quả: 100% tab hiển thị số lượt chính xác theo thời gian thực.

---

### U204 — Lê Thị Mỹ Linh · Nhân viên CSKH 24 tuổi (Gói Free, dùng Dictation Coach trên Oppo Android)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U204` · Học viên thích luyện Nghe chép video TED/đời sống, dùng gói Free trên Android
   - **Trình độ & Gói đang dùng:** TOEIC ~470, muốn cải thiện khả năng nghe nói thực tế + thi TOEIC 600 · Gói **Trải Nghiệm (`free` · 0đ)**
   - **Thiết bị & Bối cảnh thật:** Điện thoại Oppo Reno 8 (Chrome Android), mạng Wi-Fi phòng trọ tại Đà Lạt, học 25 phút trước khi đi ngủ.
   - **Mục tiêu & Nỗi đau chính:** Rất sợ nghe nói nhanh bị nuốt âm trong `DictationPlayerStudio`, hay bấm nút `Hỏi Cô My nối âm / nghe nhầm` để giải mã câu nói, nhưng hay bị bối rối vì không biết số lượt dùng ở Tab `Nghe video` tính thế nào.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào Tab `Nghe video` (`DictationView`) → chọn 1 video TED trình độ `Vừa` → dùng chế độ `Chạm ghép từ` trên điện thoại → chép sai câu `"It's kind of a wake-up call for all of us"`.
   - Bấm nút **`Hỏi Cô My nối âm / nghe nhầm`** (`InlineTeacherCoachButton` mode `dictation_coach`) → sau ~2,5 giây thẻ xanh hiện ra giải thích rất hay kèm danh sách gạch đầu dòng `phoneticBreakdown` (*"kind of → kinda"*, *"wake-up call → nối âm /p/ và /k/"*).
   - Linh thử bấm tiếp trên 15 câu khó khác trong buổi tối → tới câu thứ 16 thì hiện dòng chữ đỏ trong thẻ: *"Gói Trải Nghiệm giới hạn 15 lượt trợ lý AI bổ trợ mỗi ngày..."* — lúc này Linh mới biết có 1 hạn mức riêng tên là **"trợ lý AI bổ trợ (15 lượt/ngày)"** khác với **"3 lượt Cô My/ngày"** ở phòng thi!

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Phân tích nối âm (`phoneticBreakdown`) của Cô My ở `DictationPlayerStudio` siêu trúng tâm lý người Việt hay nghe thiếu âm cuối và nối âm.
     2. Gói Free vẫn được tới 15 lượt trợ lý AI bổ trợ/ngày ở phần Nghe video — rất hào phóng để trải nghiệm thật!
     3. Chế độ `Chạm ghép từ` mặc định trên điện thoại kết hợp nút hỏi Cô My ngay bên dưới cực kỳ tiện khi nằm học.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Cô My giải thích nối âm bằng chữ thì hay lắm, mà giá bấm vào từng cái chỗ nối âm 'kind of → kinda' cho cô đọc chậm lại cho em nghe thì em mới bắt chước theo được chứ!"*
   - **Điểm hài lòng:** `7.5/10` · **Xác suất quay lại:** `82%` · **Xác suất trả tiền:** `52%` (Đang cân nhắc Tự Học 149k/năm vì thấy 80 lượt/ngày ở mục Nghe video rất đủ dùng).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Khung kết quả `phoneticBreakdown` trong `InlineTeacherCoachButton.tsx` (dòng 182–188).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Chỉ hiển thị văn bản tĩnh, không có nút nghe phát âm chậm cụm nối âm đó cũng không có nút `Nghe lại đoạn video chứa câu này tốc độ 0.7x`, nên học viên phải tự đóng/cuộn lên bấm phát lại trên player video.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn nút nhỏ `🔊 Nghe mẫu chậm` (gọi `/api/tts` tốc độ `0.75x`) cạnh mỗi mục `phoneticBreakdown` và nút `↺ Nghe lại câu video (0.75x)` ngay trong thẻ Cô My. Đo hiệu quả: tăng tỷ lệ luyện nhại Shadowing ngay sau khi hỏi Cô My nối âm lên ≥ 65%.
   2. **Vị trí/Tính năng cụ thể:** Trạng thái `open` và `data` của `InlineTeacherCoachButton.tsx` khi chuyển sang câu phụ đề tiếp theo trong `DictationPlayerStudio`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `InlineTeacherCoachButton` gắn `key={contextKey}` ở thẻ `div` bên trong component thay vì ở component cha, nên khi `props.targetSentence` đổi sang câu tiếp theo thì React **không reset state `open` và `data`** — thẻ Cô My vẫn mở toang và **hiển thị nhầm lời giải nối âm của câu trước đó**!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm `useEffect(() => { setOpen(false); setData(null); setError(''); setSentenceDraft(''); }, [contextKey]);` trong `InlineTeacherCoachButton.tsx`. Đo hiệu quả: loại bỏ 100% lỗi hiển thị nhầm lời giải câu cũ khi chuyển câu ở `DictationPlayerStudio` và `FlashcardView`.
   3. **Vị trí/Tính năng cụ thể:** Minh bạch khái niệm "15 lượt trợ lý AI bổ trợ/ngày" (`GENERAL_AI_DAILY_LIMITS`) trong UI và `/bang-gia`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Học viên chỉ thấy quảng cáo "3 lượt Cô My/ngày" cho gói Free, tới khi hết 15 lượt ở `DictationPlayerStudio` mới nghe tới khái niệm "trợ lý AI bổ trợ" gây hơi khó hiểu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị nhẹ ở góc thẻ `InlineTeacherCoachButton` (hoặc trong `AccountProfileModal`): `Trợ lý nhanh (Nối âm / Từ hay quên): còn X/15 hôm nay` kèm nút nâng cấp gọn khi chạm mốc 0. Đo hiệu quả: 100% học viên nắm rõ quyền lợi thực tế vượt mong đợi của từng gói.
   4. **Vị trí/Tính năng cụ thể:** Trải nghiệm khi bấm vào lỗi `error` hết lượt trong `InlineTeacherCoachButton.tsx` (dòng 170–174).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện chỉ in 1 dòng chữ đỏ thuần (`<p>{error}</p>`) không có nút mở `BillingCheckoutModal` hay liên kết tới `PersonalGeminiKeyWizard` (nếu là Tự Học).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi API `/api/tutor-companion` trả về `quotaExceeded: true`, hiển thị nút hành động `Xem gói Tự Học (80 lượt/ngày)` hoặc `Gắn khóa cá nhân`. Đo hiệu quả: tăng chuyển đổi trực tiếp từ luồng `Nghe video`.
   5. **Vị trí/Tính năng cụ thể:** Giọng nói phản hồi và cảm xúc gần gũi khi học viên chép sai nhiều lần ở `DictationPlayerStudio`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi người mới nghe sai tới 3 lần liên tiếp ở 1 câu khó, nút `Hỏi Cô My nối âm / nghe nhầm` vẫn nằm im nhỏ xíu không gợi nhắc gì nên nhiều bạn chán bấm "Bỏ qua" luôn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi học viên chép sai cùng 1 câu ≥ 2 lần, làm nổi bật nhẹ viền nút `Hỏi Cô My nối âm / nghe nhầm` kèm gợi ý 1 dòng *"Câu này có nối âm khó — nhờ Cô My bóc tách nhé?"*. Đo hiệu quả: tăng tỷ lệ sử dụng `dictation_coach` ở các câu khó thêm ≥ 45%.

---

### U205 — Dương Minh Tuấn · Thạc sĩ Hóa học 30 tuổi (Dùng Firefox + MediaRecorder `/api/tutor-stt` & BYOK)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U205` · Học viên dùng trình duyệt Firefox trên macOS, sử dụng nhánh ghi âm `/api/tutor-stt`
   - **Trình độ & Gói đang dùng:** TOEIC ~660, mục tiêu 800 để sang Nhật làm việc tại viện nghiên cứu · Gói **Tự Học** (`149.000đ/năm`) + BYOK
   - **Thiết bị & Bối cảnh thật:** MacBook Pro 13 inch, trình duyệt **Mozilla Firefox** (không có Web Speech API nên tự động chạy nhánh `MediaRecorder -> /api/tutor-stt`), Wi-Fi nhà riêng ở Hà Đông (Hà Nội).
   - **Mục tiêu & Nỗi đau chính:** Hay dùng giọng nói hỏi Cô My các câu đọc hiểu học thuật/kỹ thuật, đánh giá rất cao khả năng nhận diện song ngữ Việt–Anh của `/api/tutor-stt` trên Firefox nhưng vướng ở trải nghiệm thao tác ghi âm.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở `WordNest TOEIC 750–850 · Bộ 1 (RC)` trên Firefox → gắn khóa Gemini cá nhân trơn tru trong 2 phút.
   - Bấm nút Micro trong `TutorChatInputBar` → vì Firefox không có `SpeechRecognition`, app dùng `MediaRecorder` thu âm tối đa 60s có đồng hồ đếm ngược chạy rất đẹp (`Đang thu âm · 12s / 60s`), khi chạm 50s còn cảnh báo còn 10s!
   - Tuấn nói: *"Cô ơi câu 152 trong đoạn văn có cụm subject to approval thì dùng với danh từ hay V-ing vậy cô?"* → bấm Micro lần 2 để dừng → đợi ~2,5 giây `/api/tutor-stt` chép ra **đúng từng chữ cả tiếng Việt lẫn `subject to approval`**! Nhưng có 1 lần con nhỏ chạy vào phòng gọi *"Bố ơi!"* lúc đang thu âm mà không có nút **Hủy bỏ bản ghi âm** (bấm nút Micro dừng là nó tự gửi luôn cả câu dính tiếng con gọi cho Cô My!).

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Nhánh `/api/tutor-stt` trên Firefox nhận diện câu nói song ngữ Việt–Anh chính xác đến kinh ngạc, không bị bóp méo từ tiếng Anh như nhận diện giọng nói thường.
     2. Có thanh đếm giây `Đang thu âm · 12s / 60s` và cảnh báo khi còn 10 giây cuối rất chuyên nghiệp.
     3. Cô My giải thích cấu trúc `be subject to + N/V-ing` cực kỳ gãy gọn, rõ bản chất giới từ `to`.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Trên Firefox nhận giọng song ngữ Việt–Anh chuẩn đét luôn, nhưng đang thu âm dở mà có tiếng ồn hay nói nhịu muốn hủy thì không thấy nút Hủy ở đâu — bấm tắt micro là nó tự gửi phăng đi mất!"*
   - **Điểm hài lòng:** `8.0/10` · **Xác suất quay lại:** `88%` · **Xác suất trả tiền:** `76%` (Đang dùng Tự Học BYOK rất hài lòng).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Banner `tutor-mic-timer-banner` trong `TutorChatInputBar.tsx` (dòng 454–476) khi đang thu âm `MediaRecorder`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đang thu âm, chỉ có duy nhất nút dừng Micro (dừng = lập tức gửi lên `/api/tutor-stt` rồi gửi thẳng cho Cô My), hoàn toàn **không có nút `Hủy` (`X`)** để bỏ đoạn ghi âm lỡ bị tạp âm hoặc nói nhịu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **`Hủy bỏ`** (biểu tượng thùng rác/X nhỏ) ngay bên phải banner `Đang thu âm · Xs / 60s` gọi `abortActiveMicSession()` để hủy sạch không gửi đi. Đo hiệu quả: giảm 100% các câu hỏi rác bị gửi do tạp âm gia đình/văn phòng.
   2. **Vị trí/Tính năng cụ thể:** Bước xem trước bản chép lời sau khi `/api/tutor-stt` trả kết quả (`TutorChatInputBar.tsx` dòng 285–289).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Tự động gọi `onSendMessage(spoken)` ngay khi `/api/tutor-stt` trả về không cho học viên kiểm tra hay gõ thêm dấu chấm hỏi/số câu nếu nói sót.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đưa `spoken` vào `chatInput` và focus vào ô chat để học viên nhấn `Enter` gửi đi (kèm tùy chọn bật "Tự động gửi ngay" cho người thích rảnh tay). Đo hiệu quả: tăng độ chính xác câu hỏi và giảm 60% lượt phải hỏi lại đính chính.
   3. **Vị trí/Tính năng cụ thể:** Bảo vệ khóa BYOK khi `/api/tutor-stt` và `/api/exam-tutor` cùng gọi Gemini liên tiếp trong 3 giây.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên khóa BYOK miễn phí Google AI Studio, 1 câu hỏi bằng Micro trên Firefox bắn liền 1 lúc 4 request lên cùng 1 khóa Gemini (`tutor-stt` + `exam-tutor` + 2 chunk `tutor-tts`), rất dễ kích hoạt 429 RPM nếu hỏi 2 câu liên tiếp!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi phát hiện người dùng dùng BYOK, hiển thị mẹo chọn giọng Edge `Hoài My + Ava` (0 token) để giảm từ 4 request xuống 2 request/lượt mic, và nếu `tutor-stt` dính 429 thì thông báo rõ *"Khóa Google đang chạm giới hạn phút — bạn gõ nhanh hoặc đợi 30s nhé"*. Đo hiệu quả: giảm ≥ 50% lỗi 429 khi dùng Micro + BYOK.
   4. **Vị trí/Tính năng cụ thể:** Tính năng tự dừng khi im lặng (Silence Detection) trong `MediaRecorder` ở `TutorChatInputBar.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nhiều lúc nói xong câu hỏi 5 giây mình mải nhìn tờ đề quên bấm lại nút Micro → đồng hồ cứ chạy miết tới tận 60 giây tạo file audio nặng cả MB toàn tiếng im lặng!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Dùng `AnalyserNode` phát hiện im lặng kéo dài >6 giây sau khi đã có tiếng nói để gợi ý nhấp nháy `"Đã nói xong? Bấm dừng để gửi"` (hoặc tự dừng sau 8 giây im lặng hoàn toàn). Đo hiệu quả: giảm trung bình dung lượng upload `/api/tutor-stt` đi ≥ 40%.
   5. **Vị trí/Tính năng cụ thể:** Thông báo Toast dài che khuất giao diện khi bắt đầu bấm Micro (`TutorChatInputBar.tsx` dòng 313–316).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mỗi lần bấm nút Micro lại bật 1 toast rất dài *"Đang thu âm câu hỏi song ngữ Việt–Anh (tối đa 60s) — bấm lại nút Micro để gửi cho Cô My!"* lặp đi lặp lại cả chục lần trong buổi học dù người dùng đã rành rồi.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chỉ hiện toast hướng dẫn đó ở 2 lần dùng Micro đầu tiên (lưu cờ `localStorage`), từ lần 3 trở đi chỉ dùng hiệu ứng banner gọn phía trên ô chat. Đo hiệu quả: giao diện sạch sẽ, không gây phiền cho người dùng thường xuyên.

---

### U206 — Hồ Thị Thu Trang · Sinh viên năm 3 Sư phạm Tiếng Anh (Đánh giá sâu Sư phạm Socratic vs Direct)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U206` · Sinh viên Sư phạm Tiếng Anh, góc nhìn chuyên môn sư phạm khắt khe về cách Cô My giảng bài
   - **Trình độ & Gói đang dùng:** TOEIC ~780, mục tiêu 920+ để làm trợ giảng trung tâm · Gói **Gia Sư Pro tháng** (`59.000đ/tháng`)
   - **Thiết bị & Bối cảnh thật:** Laptop Dell Inspiron + tai nghe Bluetooth, trình duyệt Chrome, Wi-Fi nhà tại TP. Huế, học để vừa tăng điểm vừa tham khảo phong cách giảng dạy của Cô My.
   - **Mục tiêu & Nỗi đau chính:** Đánh giá rất kỹ tính chuẩn xác ngữ pháp, cách đặt câu hỏi gợi mở (`Socratic`), cấu trúc trình bày bảng trắng và chất lượng `replyChips` của Cô My.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Thử cả 2 chế độ `Gợi mở Socratic` và `Giải thích chi tiết thẳng` (`Direct`) trên 20 câu của `WordNest TOEIC 750–850 · Bộ 1 (RC)` và `850–990 · Bộ 1 (LC)`.
   - Khen hết lời vì ở chế độ `Direct`, Cô My không hề bị các lỗi kinh điển của AI (như nhầm trạng từ với V-ing hay nói văn phong sáo rỗng *"Chào bạn! Hy vọng câu trả lời này giúp ích cho bạn!"*).
   - Tuy nhiên khi bật `Gợi mở Socratic`, Trang nhìn xuống 3 chip mặc định (`DEFAULT_STARTER_CHIPS` ở `studio-helpers.ts` dòng 11–15): `Soi dẫn chứng & bẫy`, **`Chốt đáp án chi tiết`**, `Từ vựng & công thức` — vừa bấm chip thứ 2 là phá vỡ luôn tinh thần Socratic; ngoài ra ở `QuickExplanationCard`, vì chỉ có 38,6% lời giải tĩnh loại trừ đủ A/B/C/D nên ở nhiều câu Part 7 Trang vẫn phải tốn lượt hỏi Cô My để biết vì sao phương án nhiễu sai.

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Tiêu chuẩn kiểm soát ngôn ngữ sư phạm trong Cô My quá tốt: tiếng Việt trong sáng, không chêm tiếng Anh trần kiểu "đang ngồi sitting", giải xong dừng dứt khoát đúng kiểu giảng viên giỏi.
     2. Tách biệt lời giảng nói (`<voice>`) với bảng ghi (`<reply>`) — đây là tư duy sư phạm cực kỳ xuất sắc vì giáo viên thật không bao giờ đọc nguyên văn từng dấu gạch đầu dòng trên bảng!
     3. Có hỗ trợ `theory_card` công thức gọn gàng giúp học sinh hệ thống hóa kiến thức.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Dân Sư phạm nhìn cách WordNest tách lời Cô My nói riêng với chữ ghi trên bảng là thấy có tâm thật sự — chỉ tiếc là ở chế độ Socratic mấy nút gợi ý phía dưới vẫn cứ mời bấm 'Chốt đáp án chi tiết'!"*
   - **Điểm hài lòng:** `8.5/10` · **Xác suất quay lại:** `90%` · **Xác suất trả tiền:** `80%` (Rất muốn giới thiệu cho học sinh kèm riêng của mình dùng).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Bộ chip khởi đầu `DEFAULT_STARTER_CHIPS` (`src/components/exam/studio/studio-helpers.ts` dòng 11–15) khi bật chế độ `Gợi mở Socratic`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `DEFAULT_STARTER_CHIPS` cố định có nút `"Chốt đáp án chi tiết"` bất kể học viên đang chọn `Socratic` hay `Direct`. Học viên dễ bị cám dỗ bấm ngay nút chốt đáp án thay vì rèn tư duy loại trừ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tách `DEFAULT_STARTER_CHIPS` theo chế độ: với `Socratic`, hiện `Gợi ý manh mối nhỏ (chưa lộ đáp án)`, `Chỉ giúp mình 1 đáp án chắc chắn sai`, `Từ khóa cần chú ý trong câu`. Đo hiệu quả: tăng tỷ lệ tự tìm ra đáp án đúng ở bước 2 trong chế độ Socratic lên ≥ 65%.
   2. **Vị trí/Tính năng cụ thể:** Phân tích loại trừ đủ 4 phương án A/B/C/D ở Lượt 1 (`tutor-prompt.server.ts` dòng 588–591).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Prompt Lượt 1 hiện yêu cầu *"Bẫy ở các đáp án khác: 1–2 câu chỉ thẳng điểm sai cụ thể"*, đôi khi Cô My chỉ giải thích 1 phương án nhiễu gần nhất mà bỏ qua 2 phương án còn lại — khiến học viên yếu hoặc người muốn kiểm chứng kỹ vẫn phải hỏi thêm lượt 2 *"Còn câu D sai ở đâu cô?"*.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung hướng dẫn rõ ở mục `Bẫy ở các đáp án khác` cho câu Part 5 & Part 7: liệt kê ngắn gọn tối đa 1 dòng/phương án cho ít nhất 2 phương án nhiễu chính (hoặc đủ 3 phương án sai với Part 5 từ vựng). Đo hiệu quả: giảm ≥ 40% câu hỏi nối tiếp dạng *"Sao không chọn D?"* trên Part 5.
   3. **Vị trí/Tính năng cụ thể:** Tính năng kiểm tra ngược độ hiểu (Concept Check Question) sau khi Cô My giải xong 1 điểm ngữ pháp khó.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong sư phạm ngoại ngữ, giải thích xong mà không có 1 câu kiểm tra nhanh (CCQ) thì học viên rất dễ rơi vào "ảo giác đã hiểu" (illusion of competence).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung 1 chip cố định thông minh trong `<chips>`: **`Ra 1 câu mini-test tương tự để em thử`** — khi bấm, Cô My sinh ngay 1 câu trắc nghiệm mới cùng cấu trúc/bẫy để học viên kiểm chứng độ hiểu thực sự. Đo hiệu quả: tăng khả năng làm đúng lại dạng câu sai ở đề tiếp theo thêm ≥ 20%.
   4. **Vị trí/Tính năng cụ thể:** Nút đánh giá chất lượng câu trả lời Cô My (👍 Hữu ích / 👎 Chưa rõ) trên `TutorChatMessagesList.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện chỉ có nút `Báo lỗi` câu hỏi đề thi (`btn-report-question`) ở header, chưa có nút phản hồi nhanh cho chính câu trả lời của Cô My nếu lỡ AI diễn đạt khó hiểu hoặc chênh với đáp án.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm cặp nút nhỏ `👍 / 👎` (khi bấm `👎` hiện 3 lý do chọn nhanh: *Giải chưa rõ / Nói hơi nhanh / Nhầm ý câu hỏi*) ở chân bong bóng Cô My. Đo hiệu quả: thu thập dữ liệu định lượng để đội ngũ tinh chỉnh prompt Cô My theo tuần.
   5. **Vị trí/Tính năng cụ thể:** Chế độ giải thích song ngữ nâng cao (Eng-Eng nuance) cho học viên band 750–900+.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Với học viên mục tiêu 850–990+, đôi khi dịch sang tiếng Việt 2 từ như `efficient` và `effective` nghe na ná nhau (*hiệu quả*), cần Cô My giải thích ngắn bằng sắc thái ngữ cảnh tiếng Anh (`doing things right` vs `doing the right things`).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung tùy chọn nhẹ trong `TeacherControlPanel` hoặc prompt cho `level === 'advanced'`: cho phép giải thích sắc thái từ đồng nghĩa bằng đối chiếu collocation & ngữ cảnh thực tế công sở. Đo hiệu quả: nâng độ sâu học thuật cho phân khúc 800+ lên ngang gia sư IELTS/TOEIC 8.5–990.

---

### U207 — Nguyễn Thanh Phong · Chuyên viên Vận hành TMĐT 29 tuổi (Hỏi Cô My về hồ sơ cá nhân & mất khóa khi dọn Chrome)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U207` · Người đi làm hay hỏi Cô My về từ vựng/tiến độ cá nhân (`clientDbSnapshot`), thích giọng `Leda`
   - **Trình độ & Gói đang dùng:** TOEIC ~580, mục tiêu 750 · Gói **Tự Học** (`149.000đ/năm`) + BYOK
   - **Thiết bị & Bối cảnh thật:** Samsung Galaxy Z Flip + Laptop công ty chạy Windows 11 (Chrome thường bật chế độ ẩn danh hoặc tự xóa site data cuối ngày), làm việc tại Bình Thạnh (TP.HCM).
   - **Mục tiêu & Nỗi đau chính:** Hay tranh thủ ôn trên máy công ty nên bị mất khóa Gemini liên tục vì trình duyệt xóa dữ liệu cục bộ; thích hỏi trực tiếp Cô My xem mình đang yếu phần nào và từ nào hay quên nhất.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Gắn khóa Gemini cá nhân → chọn giọng **`Cô My · Leda (Trẻ trung · Thân thiện)`** → vào `ExamStudio` mở 1 đề bất kỳ rồi gõ thẳng vào khung chat Cô My: *"Cô ơi xem giúp em sổ từ của em đang có mấy từ hay quên nào và em yếu Part nào nhất ạ?"*.
   - Bất ngờ và cực kỳ thích khi Cô My đọc đúng dữ liệu `learnerDbBriefing` / `clientDbSnapshot` trả lời chính xác danh sách từ yếu và số chuỗi ngày của Phong mà không ép phải giải câu đang mở!
   - Nhưng hôm sau mở Chrome công ty (đã tự dọn cache cuối ngày) thì khóa Gemini `AIza...` bị xóa trắng, lại phải lọ mọ mở Gmail lấy lại mã khóa; hơn nữa muốn hỏi Cô My về tiến độ cá nhân mà cứ phải mở đại 1 đề thi trong `ExamStudio` mới thấy khung chat Cô My!

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Cô My thực sự "nhớ" hồ sơ học viên (`clientDbSnapshot` + `learnerDbBriefing`) — hỏi về từ hay quên và tiến độ là trả lời trúng phóc, rất có cảm giác gia sư riêng theo sát mình.
     2. Giọng `Cô My · Leda` tươi tắn, trẻ trung, nghe buổi chiều ở văn phòng rất tỉnh ngủ.
     3. Xác nhận khóa bằng `/api/ai/verify-key` báo luôn tốc độ kết nối (`latencyMs`), nhìn trực quan và yên tâm.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Cô My nắm rõ luôn cả sổ từ vựng với lịch sử lỗi sai của mình thì quá đỉnh rồi, mỗi tội muốn tâm sự hỏi lộ trình với cô lại phải chui đại vô một cái đề thi mới thấy khung chat!"*
   - **Điểm hài lòng:** `7.5/10` · **Xác suất quay lại:** `84%` · **Xác suất trả tiền:** `72%` (Đang dùng Tự Học, sẽ sẵn sàng nâng Pro nếu có Cô My chat được từ ngay Tab `Hôm nay` / `Tiến độ`).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Cửa sổ chat Cô My chỉ nằm bên trong `ExamStudio` (`TutorDrawerPanel`), không có ở `HomeView` hoặc `ProgressView`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dù backend đã đầu tư hẳn `buildLearnerDatabaseBriefing` và quy tắc prompt *"Nếu học viên hỏi về từ vựng/thư mục/tiến độ cá nhân: trả lời thẳng từ HỒ SƠ HỌC VIÊN"*, học viên lại không có nút mở khung chat Cô My ở Tab `Hôm nay` hay Tab `Tiến độ` mà phải mở nhờ 1 đề thi mới hỏi được!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm 1 nút nhỏ `Hỏi Cô My về lộ trình & sổ từ` ở Tab `Tiến độ` (`ProgressView`) mở ngăn kéo chat nhẹ tái sử dụng `TutorChatMessagesList` kết nối thẳng vào hồ sơ học viên. Đo hiệu quả: tăng tỷ lệ học viên xây dựng kế hoạch ôn theo điểm yếu 7 Part lên ≥ 50%.
   2. **Vị trí/Tính năng cụ thể:** Lưu trữ khóa cá nhân trong `PersonalGeminiKeyWizard.tsx` khi dùng chế độ ẩn danh hoặc máy văn phòng hay xóa cache.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mỗi lần Chrome dọn dữ liệu cục bộ, `cloudSync.geminiApiKey` biến mất sạch không báo trước, tới lúc bấm hỏi Cô My bị chặn mới phát hiện.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm cảnh báo 1 dòng khi phát hiện trình duyệt vừa xóa storage hoặc chế độ ẩn danh, đồng thời hỗ trợ tùy chọn mã hóa bằng PIN 4 số lưu trên cloud để sang máy công ty nhập PIN là tự mở khóa cá nhân (không cần mở Google AI Studio ở máy công ty). Đo hiệu quả: giảm 90% công đoạn nhập lại khóa cho dân văn phòng.
   3. **Vị trí/Tính năng cụ thể:** Nhắn hỏi Cô My không liên quan câu đang mở nhưng vẫn bị tính theo khung câu hỏi hiện tại (`ExamStudio.tsx` dòng 1019).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi Phong hỏi *"Lộ trình 2 tuần tới em nên ôn Part nào trước?"* trong lúc đang mở Câu 101, Cô My trả lời xong vẫn hiện nút chip gợi ý liên quan đến Câu 101 (`Soi dẫn chứng & bẫy`) và đôi lúc vẫn tô vàng nhầm lên Câu 101!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi câu hỏi thuộc nhóm tư vấn tiến độ/sổ từ (không nhắc tới câu đề), backend đặt `actions: []` để tránh highlight nhầm lên tờ đề và sinh `replyChips` đúng chủ đề lộ trình (`Lập lịch ôn 7 ngày tới`, `Kiểm tra nhanh 3 từ hay quên`). Đo hiệu quả: 0% lỗi highlight rác trên đề khi hỏi chuyện lộ trình.
   4. **Vị trí/Tính năng cụ thể:** Khả năng đồng bộ giọng chọn (`Leda`) giữa máy tính và điện thoại gập Z Flip.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên máy tính Phong đã chọn giọng `Leda`, tối về mở điện thoại Z Flip lại về `Aoede`, cứ phải vào `TeacherControlPanel` chỉnh lại.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lưu `tutorVoiceId`, `voiceRate`, `companionLevel`, `pedagogy` gắn vào profile người dùng trên server và tự nạp lại sau khi đăng nhập. Đo hiệu quả: 100% trải nghiệm cá nhân hóa Cô My đồng nhất trên 2 thiết bị.
   5. **Vị trí/Tính năng cụ thể:** Định vị nút mở `PersonalGeminiKeyWizard` bên trong `AccountProfileModal`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mỗi lần bị mất khóa muốn gắn lại, phải bấm avatar → cuộn qua phần đổi tên, đổi mật khẩu, thông tin gói, danh sách thiết bị mới thấy `PersonalGeminiKeyWizard` nằm tít phía dưới modal.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đặt 1 lối tắt trực tiếp `🔑 Gắn / Kiểm tra khóa Gemini` ngay trên thanh cài đặt `TeacherControlPanel` và ngay thẻ báo hết lượt trong `TutorDrawerPanel` (bấm vào cuộn thẳng tới đúng mục Wizard). Đo hiệu quả: giảm số thao tác tìm mục gắn khóa từ 5 bước xuống 1 bước.

---

### U208 — Bùi Thị Khánh Linh · Sinh viên năm 2 Y đa khoa (Gói Free phân vân Tự Học BYOK vs Gia Sư Pro)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U208` · Sinh viên Y khoa bận rộn, đang phân vân quyết định mua gói nào trên iPhone
   - **Trình độ & Gói đang dùng:** TOEIC ~510, cần 650 chuẩn đầu ra · Gói **Trải Nghiệm (`free` · 0đ)**
   - **Thiết bị & Bối cảnh thật:** iPhone 11, Safari iOS, dùng Wi-Fi thư viện ĐH Y Hà Nội và 4G trên xe buýt về phòng trọ.
   - **Mục tiêu & Nỗi đau chính:** Rất thích Cô My sau 2 ngày dùng thử (6 lượt Free) nhưng phân vân dữ dội giữa **Tự Học (149k/năm + tự gắn khóa)** và **Gia Sư Pro (59k/tháng hoặc 149k/3 tháng)** vì không hiểu rõ gắn khóa cá nhân có khó không và có nghe được giọng Aoede không.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Dùng hết 3 lượt Free trên `WordNest TOEIC 450–550 · Bộ 1 (RC)` → vào `AccountProfileModal` xem `PersonalGeminiKeyWizard` thì thấy toàn bộ ô nhập bị làm mờ (`disabled`) và hiện `personal-key-upgrade-notice` (không có nút bấm mua gói).
   - Chuyển sang `/bang-gia` đọc so sánh gói → thấy Tự Học ghi *"Gắn khóa Gemini cá nhân hỏi không giới hạn (Hoài My/Ava)"* còn Gia Sư Pro ghi *"600 lượt/tháng (200 lượt đầu Aoede)"*. Nhưng khi đọc `/huong-dan` và `PersonalGeminiKeyWizard` lại thấy ghi *"Hỏi Cô My không giới hạn bằng khóa miễn phí của chính Google AI Studio"* mà **không hề nhắc tới sự khác biệt về giọng Aoede vs Hoài My hay giới hạn tốc độ của Google Free Tier**!

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Có hẳn 2 lựa chọn giá rất sinh viên: 149k/năm cho người chịu khó cài khóa hoặc 149k/3 tháng cho người lười cài muốn học ngay.
     2. 3 lượt trải nghiệm miễn phí mỗi ngày có cả giọng `Aoede` tự nhiên — cho học sinh thấy ngay giá trị thật của Cô My chứ không khóa kín từ đầu.
     3. Giao diện trên iPhone 11 cũ chạy vẫn rất mượt, không bị nóng máy hay giật lag.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Đọc xong vẫn hơi lấn cấn: mua gói Tự Học 149k/năm rồi tự gắn khóa Google thì có dùng được giọng Aoede tự nhiên như em đang nghe thử không, hay bắt buộc phải lên Pro 59k/tháng?"*
   - **Điểm hài lòng:** `7.0/10` · **Xác suất quay lại:** `78%` · **Xác suất trả tiền:** `62%` (Sẽ chốt ngay gói phù hợp nếu giải thích rạch ròi 2 gói ngay tại chỗ).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Thông điệp nhất quán giữa `/bang-gia`, `PersonalGeminiKeyWizard.tsx` và chính sách thực tế ở `ai-quota-guard.server.ts` (dòng 601–608).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên `/bang-gia` và mô tả gói Tự Học ghi gắn BYOK dùng *"giọng Hoài My/Ava"*, nhưng trong code `evaluateAndConsumeAoedePolicy` lại cho `hasByok` gọi thẳng `gemini-3.8-flash-lite-tts` (`allowAoede: true`, dùng quota khóa Google cá nhân — rất nhanh bị 429 và rơi về Hoài My!). Sự thiếu nhất quán này làm học viên phân vân không biết mua gói Tự Học hay Pro.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thống nhất 1 bảng giải thích minh bạch 3 dòng ngay trong `PersonalGeminiKeyWizard` và `/bang-gia`: (1) **Tự Học + BYOK:** dùng khóa Google của bạn, ổn định nhất với giọng `Hoài My + Ava (0 token)`, vẫn thử được Aoede tùy hạn mức miễn phí của Google; (2) **Gia Sư Pro:** không cần cài khóa, máy chủ WordNest lo trọn gói 600 lượt ổn định + 200 lượt Aoede mượt không lo 429. Đo hiệu quả: giảm ≥ 60% câu hỏi phân vân trước khi mua và tăng tỷ lệ chốt đơn.
   2. **Vị trí/Tính năng cụ thể:** Hộp khóa `personal-key-upgrade-notice` trong `PersonalGeminiKeyWizard.tsx` (dòng 217–230).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi người dùng Free mở `AccountProfileModal` và cuộn tới mục này, họ đang có ý định tìm hiểu để mua, nhưng hộp thông báo chỉ là text tĩnh không có nút mở `BillingCheckoutModal` hay so sánh nhanh 2 gói.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm 2 nút gọn ngay trong hộp thông báo: `[Mua Tự Học 149k/năm]` và `[Mua Gia Sư Pro 59k/tháng]` mở thẳng `BillingCheckoutModal`. Đo hiệu quả: tăng tỷ lệ mở checkout từ `AccountProfileModal` lên ≥ 30%.
   3. **Vị trí/Tính năng cụ thể:** Trải nghiệm nghe thử so sánh trực tiếp giữa giọng `Aoede` và giọng `Hoài My + Ava` trên `/bang-gia` và `BillingCheckoutModal`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Học viên đọc chữ `"200 lượt giọng Aoede tự nhiên"` vs `"Hoài My + Ava"` mà không nghe thử 2 mẫu cạnh nhau thì khó hình dung mức độ chênh lệch có đáng bỏ thêm tiền lên Pro hay không.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn 2 nút nghe mẫu tĩnh 10 giây đặt cạnh nhau (`▶ Nghe mẫu Aoede` vs `▶ Nghe mẫu Hoài My + Ava`) ngay dưới bảng chọn gói trên `/bang-gia`. Đo hiệu quả: tăng tỷ lệ chọn gói `Gia Sư Pro` thay vì gói thấp hơn thêm ≥ 18%.
   4. **Vị trí/Tính năng cụ thể:** Gợi ý chọn gói thông minh theo thói quen học trong 3 ngày đầu (Free onboarding).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên Y khoa rất bận, không có thời gian đọc kỹ hết mọi dòng chữ trên `/bang-gia` dài 5.500px trên iPhone 11.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm 1 khối "Chọn gói trong 10 giây" đầu trang `/bang-gia`: *"Thích tiết kiệm, chịu cài khóa 2 phút → Tự Học 149k/năm"* · *"Bận rộn, bấm học ngay không cài đặt → Gia Sư Pro 149k/3 tháng"*. Đo hiệu quả: rút ngắn độ dài cuộn trước khi bấm mua trên Mobile xuống còn ≤ 2 màn hình.
   5. **Vị trí/Tính năng cụ thể:** Nút quay lại đề thi sau khi ghé xem `/bang-gia` từ `ExamStudio` (trên Safari iOS).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đang học trên iPhone bị điều hướng sang `/bang-gia`, trên header `/bang-gia` chỉ có nút `"Vào ứng dụng"` đưa về Tab `Hôm nay` chứ không quay lại đúng câu đề thi đang làm dở.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Dùng modal tại chỗ trong `ExamStudio`, và nếu người dùng mở `/bang-gia` từ phòng thi thì lưu `returnTo` query để có nút `"← Quay lại đề đang làm"`. Đo hiệu quả: 0% phiên học bị đứt gãy khi học viên tham khảo bảng giá.

---

### U209 — Kiều Xuân Trường · Kỹ sư Tự động hóa 33 tuổi (Luyện nghe Listening chuyên sâu cùng Cô My & mốc giây)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U209` · Kỹ sư luyện Listening Part 1–4 chuyên sâu, phối hợp chặt băng nghe đề + giọng Cô My
   - **Trình độ & Gói đang dùng:** TOEIC Reading 360, Listening 280, mục tiêu 750+ · Gói **Gia Sư Pro 3 tháng** (`149.000đ/3 tháng`)
   - **Thiết bị & Bối cảnh thật:** Laptop Lenovo IdeaPad + tai nghe dây Sennheiser, Windows 11 + Chrome, học buổi tối ở nhà tại TP. Thủ Đức (gần Khu Công nghệ cao Quận 9).
   - **Mục tiêu & Nỗi đau chính:** Hay nghe đi nghe lại từng đoạn hội thoại Part 3–4 rồi hỏi Cô My ngay tại mốc giây đang dừng (`activeAudioContext`), cần sự phối hợp mượt mà giữa audio đề thi và audio Cô My giảng.

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở `WordNest TOEIC 750–850 · Bộ 1 (LC)` ở chế độ `Học kèm AI` → nghe đoạn Part 3 (Câu 41–43) giọng Úc nói nhanh, dừng băng ở mốc `17:25` → bấm `Hỏi sâu thêm Cô My` hỏi: `"Khúc 17:25 chị nữ nói lý do dời lịch là gì mà em nghe thành 'budget' thế cô?"`.
   - Cô My dựa vào `preloadedSegmentsRef` (295 đoạn Transcript mốc giây nạp sẵn!) trả lời lập tức không cần đợi AI nghe lại MP3, chỉ rõ chị nữ nói `outage` (mất điện) chứ không phải `budget` — siêu ấn tượng!
   - Tuy nhiên khi Cô My đang nói tới giây thứ 8 thì Trường bấm vào nút loa câu 41 bên tờ đề để đối chiếu ngay âm `/aʊtɪdʒ/` trong băng nghe → kênh âm thanh `claimAudioChannel` dừng hẳn giọng Cô My (tốt), nhưng **sau khi nghe xong băng đề, Trường bấm lại `Nghe cô giảng` thì Cô My phải đọc lại từ giây đầu tiên** chứ không tiếp tục từ chỗ vừa tạm dừng! Và khi Trường bấm thử câu 42 để liếc đề trong lúc Cô My đang nói câu 41 thì `selectQuestionRow` lập tức cắt ngang (`stopTutorVoice`) giọng Cô My!

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Cô My biết ngay băng nghe đang nói gì tại đúng giây `17:25` nhờ Transcript nạp sẵn — tốc độ trả lời gần như tức thì, bắt lỗi nghe nhầm âm `outage` vs `budget` cực kỳ chuẩn xác.
     2. Nút loa nhảy đúng mốc giây từng câu Listening là tính năng "đáng tiền nhất" để chữa bài nghe TOEIC.
     3. Ở đề Nghe, Cô My đọc luôn cụm đáp án tiếng Anh trong giọng `<voice>` kèm nghĩa Việt gọn gàng, nghe qua tai nghe dây rất rõ.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Cô My soi đúng giây 17:25 chỉ ra mình nghe nhầm 'outage' thành 'budget' thì quá đỉnh luôn! Chỉ có cái là đang nghe cô giảng mà liếc bấm qua câu kế bên hay bấm nghe lại băng đề 2 giây là giọng cô bị cắt cụt phải nghe lại từ đầu!"*
   - **Điểm hài lòng:** `8.5/10` · **Xác suất quay lại:** `91%` · **Xác suất trả tiền:** `86%` (Cực kỳ hài lòng với Pro 3 tháng, đã giới thiệu cho đồng nghiệp trong team tự động hóa).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Trạng thái Pause/Resume của `useTutorVoice.ts` khi bị tạm ngắt bởi `claimAudioChannel('tutor_voice', () => audio.pause())` (dòng 137–152).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi học viên bấm nghe lại băng đề Listening để đối chiếu 3 giây trong lúc Cô My đang giảng, `claimAudioChannel` gọi `audio.pause()`, nhưng vì không có trạng thái `paused` riêng nên `playTutorVoice` chỉ biết `stopTutorVoice()` và phát lại hoàn toàn từ câu 1!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Phân biệt 3 trạng thái trong `useTutorVoice.ts`: `playing` / `paused` / `stopped`. Khi băng đề Listening tạm chiếm kênh âm thanh, đặt Cô My sang `paused` (nút hiện `▶ Tiếp tục nghe cô giảng`) để học viên nghe tiếp đúng chỗ dở mà không phải nghe lại từ đầu và không gọi lại `/api/tutor-tts`. Đo hiệu quả: giảm 100% thao tác nghe lặp đoạn đầu khi đối chiếu song song băng đề + Cô My.
   2. **Vị trí/Tính năng cụ thể:** Hành vi cắt ngang giọng Cô My khi chuyển câu trong cùng cụm 3 câu Part 3–4 (`selectQuestionRow` ở `ExamStudio.tsx` dòng 956–957).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Part 3 và Part 4 có 3 câu hỏi chung 1 đoạn hội thoại (VD: 41–43). Đang nghe Cô My giảng giải thích ngữ cảnh câu 41, học viên bấm sang câu 42 để đọc trước câu hỏi tiếp theo → `stopTutorVoice()` và `abortTutorTurn()` cắt phăng lời giảng câu 41!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trong cùng 1 nhóm đoạn hội thoại Part 3–4 (hoặc cùng bài đọc Part 7), giữ giọng Cô My tiếp tục phát (hoặc cho 1 thanh mini-player nhỏ trên đỉnh `TutorDrawerPanel` ghi `Đang giảng Câu 41 · ⏹ Dừng`) thay vì tự ngắt đột ngột. Đo hiệu quả: giúp luyện trọn mạch 3 câu Part 3–4 liền lạc không bị đứt quãng.
   3. **Vị trí/Tính năng cụ thể:** Chép nguyên văn Transcript trong bảng trắng `<reply>` ở đề Listening (`tutor-prompt.server.ts` dòng 586).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở Part 3–4, đôi khi Cô My trích lại phần lời thoại tiếng Anh trong `<reply>` khá tốt, nhưng từ khóa gây nghe nhầm (như `outage` vs `budget`) chưa được tự động in đậm hoặc kèm phiên âm IPA ngắn (`/ˈaʊtɪdʒ/`) ngay cạnh từ đó để học viên nhận ra khác biệt âm vị.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung chỉ dẫn trong prompt Listening: khi học viên hỏi về lỗi nghe nhầm âm/từ phát âm nhanh, bắt buộc kèm cặp đối chiếu IPA gọn (VD: `outage` `/ˈaʊtɪdʒ/` ≠ `budget` `/ˈbʌdʒɪt/`) + câu dẫn chứng gốc. Đo hiệu quả: tăng tốc độ nhận diện bẫy đồng âm/gần âm ở Part 2–4 của học viên Listening yếu.
   4. **Vị trí/Tính năng cụ thể:** Nút chỉnh âm lượng độc lập cho giọng Cô My và băng đề Listening (`TeacherControlPanel.tsx`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đeo tai nghe Sennheiser, Trường muốn để băng đề Listening ở mức 100% cho giống loa phòng thi, còn giọng Cô My nhỏ dịu khoảng 75–80% cho êm tai, nhưng hiện cả hai đều chung âm lượng hệ thống.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm thanh trượt `Âm lượng giọng Cô My` (`50%–120%`) trong `TeacherControlPanel.tsx` áp dụng vào `audio.volume` (và `GainNode` nhẹ nếu >100%). Đo hiệu quả: nâng trải nghiệm đeo tai nghe liên tục trên 45 phút mà không bị mỏi tai.
   5. **Vị trí/Tính năng cụ thể:** Độ khớp câu hỏi khi bấm `Hỏi Cô My` ở đoạn Part 3–4 lúc audio đã chạy sang câu tiếp theo (`useExamTutorTurn.ts` dòng 197–229).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Đôi lúc băng Listening đã chạy qua giây của câu 44 nhưng Trường vẫn đang chọn câu 43 để hỏi → `useExamTutorTurn` gửi cả 2 đoạn transcript (`AUDIO ĐANG PHÁT` của câu 44 + `TRANSCRIPT NẠP SẴN` của câu 43), có lần làm Cô My bị nhầm nhẹ sang lời thoại câu 44 khi Trường không ghi rõ số câu trong tin nhắn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi người dùng hỏi mà không nêu mốc thời gian, luôn ưu tiên tuyệt đối `TRANSCRIPT NẠP SẴN` của `params.question.number` và chỉ đính kèm `AUDIO ĐANG PHÁT` nếu nó trùng cụm câu hỏi hiện tại (hoặc người dùng có hỏi về *"khúc đang nghe / giây..."*). Đo hiệu quả: loại bỏ 100% tình huống Cô My trích nhầm đoạn audio của câu kế tiếp.

---

### U210 — Nguyễn Thị Hải Yến · Chuyên viên Truyền thông 25 tuổi (Trải nghiệm Cô My xuyên suốt cả 3 nơi trên Mac + iPhone)

1. **Hồ sơ:**
   - **Mã & Nhóm:** `U210` · Người dùng đa thiết bị & đa tính năng, đòi hỏi trải nghiệm xuyên suốt của nhân vật Cô My toàn app
   - **Trình độ & Gói đang dùng:** TOEIC ~690, mục tiêu 850+ để chuyển sang agency quốc tế · Gói **Gia Sư Pro tháng** (`59.000đ/tháng`)
   - **Thiết bị & Bối cảnh thật:** MacBook Air M2 (tối ở nhà tại Hoàn Kiếm, Hà Nội) + iPhone 15 Pro (giờ nghỉ trưa ở công ty), dùng đều cả 3 khu vực có Cô My: `ExamStudio`, `FlashcardView`, và `DictationPlayerStudio`.
   - **Mục tiêu & Nỗi đau chính:** Rất thích hình tượng "Cô My là 1 người gia sư thật đồng hành xuyên suốt", nhưng nhận ra ở v3.1.0 Cô My ở 3 nơi đang hơi "rời rạc": trong `ExamStudio` có chân dung, có giọng nói `Aoede`, có chat nhiều lượt; sang `FlashcardView` và `DictationPlayerStudio` (`InlineTeacherCoachButton`) thì biến thành 1 hộp chữ tĩnh không giọng nói, không ảnh chân dung và không nhớ mình vừa làm sai câu nào bên phòng thi!

2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Sáng trên MacBook: Chữa 8 câu Part 7 `WordNest TOEIC 750–850 · Bộ 1 (RC)` cùng Cô My giọng `Aoede` → hỏi rất kỹ từ `contingency` trong ngữ cảnh kế hoạch dự phòng sự kiện, sau đó tự lưu từ đó vào Sổ từ FSRS.
   - Trưa trên iPhone: Mở `FlashcardView` ôn lại từ `contingency` → bấm **`Gỡ từ hay quên cùng Cô My`** (`InlineTeacherCoachButton` mode `leech_coach`) → thấy hộp mở ra chỉ có biểu tượng cái mũ tốt nghiệp + chữ tĩnh (không thấy ảnh Cô My, không có nút nghe giọng `Aoede`, không biết mình mới gặp từ đó sáng nay trong đề `750–850`).
   - Tối quay lại `DictationPlayerStudio` hỏi nối âm ở 1 video TED cũng gặp đúng hộp chữ tĩnh đó.

3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:**
     1. Thương hiệu nhân vật **Cô My** nhất quán về tên gọi và phong cách ấm áp, hiện đại, không giả tạo — tạo cảm tình cực mạnh so với các app chỉ gọi chung chung là "AI Tutor".
     2. Chế độ hỏi 1-1 trong `ExamStudio` cực kỳ trau chuốt từ chân dung biểu cảm (`EducatorPortraitCard` thay đổi cảm xúc `thinking / explaining / encouraging / celebrating`) cho tới giọng nói `Aoede`.
     3. Thanh toán VietQR kích hoạt gói Pro gần như tức thì trong 5 giây, dùng chung 2 máy Mac + iPhone cực kỳ mượt.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Trong phòng thi Cô My sống động có mặt có giọng như người thật, mà qua bên Flashcard với Nghe video tự dưng cô 'mất giọng' biến thành cái hộp chữ trơn, lại còn quên luôn sáng nay vừa dạy mình từ đó ở đề nào!"*
   - **Điểm hài lòng:** `8.5/10` · **Xác suất quay lại:** `93%` · **Xác suất trả tiền:** `86%` (Fan cứng của Cô My, chắc chắn mua gói 3 tháng nếu nâng cấp trải nghiệm đồng nhất toàn app).

4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Đồng nhất nhận diện & giọng nói của Cô My giữa `ExamStudio` (`EducatorPortraitCard` + `useTutorVoice`) và `InlineTeacherCoachButton.tsx` (trong `FlashcardView` & `DictationPlayerStudio`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `InlineTeacherCoachButton` chỉ hiển thị icon `GraduationCap` nhỏ và văn bản tĩnh, thiếu hoàn toàn ảnh đại diện `EducatorPortraitSvg` và nút `Nghe cô giảng` — tạo cảm giác như 2 tính năng rời rạc do 2 nhóm khác nhau làm.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị avatar mini `EducatorPortraitSvg` (`size={26}`) và nút loa `Nghe Cô My` (dùng đúng `tutorVoiceId` đang chọn của học viên) ngay trên tiêu đề của `InlineTeacherCoachButton`. Đo hiệu quả: nâng điểm nhận diện đồng nhất thương hiệu Cô My toàn app từ 7,2/10 lên ≥ 9,2/10.
   2. **Vị trí/Tính năng cụ thể:** Liên kết ngữ cảnh học tập của Cô My giữa `ExamStudio` và `FlashcardView` (`/api/tutor-companion` mode `leech_coach`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi từ vựng được lưu từ 1 đề thi cụ thể (hoặc xuất hiện trong câu làm sai gần đây), `InlineTeacherCoachButton` ở `FlashcardView` chỉ gửi `{ word, meaning }` mà không gửi ngữ cảnh câu ví dụ/nguồn đề gốc, nên Cô My không nhắc lại được *"Từ này sáng nay bạn mới gặp trong bài đọc hợp đồng câu 178 đấy!"*.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Truyền thêm `sourceContext` (câu gốc/ví dụ đã lưu trong thẻ FSRS) vào body gửi `/api/tutor-companion` để Cô My gắn mẹo nhớ trực tiếp với đúng câu đề học viên từng sai. Đo hiệu quả: tăng tỷ lệ nhớ từ lâu dài (FSRS stability sau 14 ngày) lên ≥ 25%.
   3. **Vị trí/Tính năng cụ thể:** Nhịp phản hồi cảm xúc ở `EducatorPortraitCard` (`ExamStudio.tsx`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Avatar `EducatorPortraitSvg` có hỗ trợ tham số `mouthLevel` để nhép miệng nhẹ khi giảng, nhưng ở cả `TutorDrawerPanel.tsx` (dòng 124) lẫn `TeacherControlPanel.tsx` (dòng 269) đều truyền cứng `mouthLevel={0}`! Khi Cô My đang nói `Aoede` sôi nổi mà hình cô vẫn mím môi im lìm hơi tiếc.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi `voicePlayingMsgId !== null` (và không bật `prefers-reduced-motion`), tạo nhịp `mouthLevel` nhẹ nhàng theo sóng âm hoặc chu kỳ nói tự nhiên để chân dung Cô My thực sự "sống động" lúc đang giảng bài. Đo hiệu quả: tăng độ thiện cảm và cảm giác tương tác 1-1 mà không tăng tải CPU (≤ 1% CPU).
   4. **Vị trí/Tính năng cụ thể:** Lưu lời giải Cô My thành thẻ học cá nhân ngay trong `TutorChatMessagesList.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Yến rất thích mấy câu ví dụ thực tế và mẹo nhớ của Cô My trong `ExamStudio`, muốn biến 1 mẹo ngắn đó thành 1 thẻ Flashcard (Mặt trước: cụm từ/cấu trúc bẫy · Mặt sau: mẹo của Cô My) nhưng chưa có nút tạo nhanh.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút `+ Tạo thẻ FSRS từ mục này` ở chân thẻ xanh `Từ vựng & Điểm cần nhớ` trong `TutorChatMessagesList` (mở form điền sẵn từ, nghĩa và ví dụ, bấm Lưu trong 2 giây). Đo hiệu quả: khép kín vòng lặp `Hỏi Cô My → Lưu FSRS → Ôn lại mỗi ngày` với tỷ lệ chuyển hóa ≥ 35%.
   5. **Vị trí/Tính năng cụ thể:** Thông báo nhắc hạn mức & chuyển đổi mượt giữa MacBook và iPhone cho gói Pro.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sáng trên MacBook Yến tắt giọng Cô My (hoặc đổi giọng sang `Sulafat`), trưa mở iPhone 15 Pro lại thấy về `Aoede` bật tiếng; đồng thời các cuộc trò chuyện Cô My buổi sáng trên Mac không xem lại được buổi trưa trên iPhone.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đồng bộ cả `teacherSettings` lẫn 20 tin nhắn gần nhất được gắn sao (`Pinned Tutor Notes`) qua cloud tài khoản để học liền mạch giữa MacBook và iPhone. Đo hiệu quả: tăng tỷ lệ sử dụng đa thiết bị (cross-device retention) của gói Gia Sư Pro lên ≥ 90%.
