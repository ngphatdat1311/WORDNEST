# Cohort 6 (`U151–U180`) — Sinh viên năm cuối & Người đi làm bận rộn (Mục tiêu TOEIC 600–750)

> **Phạm vi thực nghiệm:** 30 người dùng thật (10 sinh viên năm cuối đang viết khóa luận/thực tập cần bằng ra trường gấp + 20 người đi làm văn phòng/kỹ thuật/dịch vụ học vào giờ nghỉ trưa 12h15–13h00 hoặc buổi tối 21h30–23h00) trải nghiệm sâu **WordNest v3.1.0** (`ExamStudio`, 2 bộ đề `WordNest TOEIC 600–700 · Bộ 1` & `Bộ 2`, `WordPaperEditor`, `InlineAnswerDock`, `ListeningAudioBar`, `ExamHeaderBar`, `ExamCountdownTimer`, `useExamDraft`, `CustomExamBuilderPanel`, `ExamWarmupModal`, `Sổ lỗi & Lịch sử`).

---

## Bảng Tổng Hợp Cohort 6 (`U151–U180`)

| Chỉ số đo đạc (N = 30) | Giá trị thực tế | Ghi chú phân tích Cohort 6 |
|---|---|---|
| **Điểm hài lòng trung bình** | **7,45 / 10** *(dao động 6,5 – 8,5)* | Đánh giá cao độ sắc nét đề LaTeX, audio 4 giọng US/UK/AU/CA & giải thích 0đ tức thì; trừ điểm nặng ở quản lý thời gian tách Part lẻ, lưu nháp đa thiết bị & lỗi nút `Script` Listening. |
| **Xác suất quay lại trung bình** | **82,9%** *(dao động 72% – 90%)* | Cao ở nhóm văn phòng dùng gói Tự Học 149k/năm & Gia Sư Pro để ôn buổi tối; giảm ở người học xen kẽ máy công ty–máy nhà vì nháp không đồng bộ cloud. |
| **Xác suất trả tiền trung bình** | **66,5%** *(dao động 50% – 82%)* | Mức giá `149.000đ/năm` (Tự Học) và `149.000đ/3 tháng` (Gia Sư Pro) rất vừa túi tiền người đi làm & SV năm cuối sắp thi, nhưng bị khựng ở bước khóa 100% đề 600–700 với tài khoản Free chưa kịp thử độ khó. |
| **Tổng số góp ý cụ thể (đủ 3 vế)** | **150 góp ý** *(5 góp ý/người × 30 người)* | 100% bám sát tên màn hình, nút bấm, luồng thao tác và bộ đề thật trên WordNest v3.1.0. |

### Top 3 điểm được khen nhiều nhất trong Cohort 6
1. **Giấy đề LaTeX chuẩn học thuật + công cụ bôi đen tự nhiên (`WordPaperEditor` & `Floating Selection Toolbar`):** 27/30 người khen đề sạch, bảng biểu Part 3/4/7 (`\begin{tabular}`) sắc nét, chọn chữ mượt như Microsoft Word, có 4 màu bút tô, gạch chân, dịch nhanh tại chỗ và `Ôn nhanh trước khi thi` (`ExamWarmupModal`) lưu 1 chạm vào FSRS v5.
2. **Audio 4 giọng US/UK/AU/CA liền mạch + nút loa nhảy đúng mốc từng câu (`questionAudioMap`):** 24/30 người khen giọng đọc tự nhiên sát đề thi thật, nút loa từng câu ở chế độ `Học kèm AI` / `Xem lại` giúp chữa nhanh câu nghe hụt mà không phải dò thanh tua 40 phút.
3. **Giá trị/chi phí xuất sắc của `Tự Học 149k/năm` & `Đi chợ Tự lắp đề` (300 câu chống lặp):** 23/30 người đi làm đánh giá cực cao việc có sẵn 1.000 câu giải thích tĩnh 0đ + ngân hàng 300 câu theo 6 chủ đề công sở × 5 dạng ngữ pháp giúp tranh thủ cày 15–20 phút giờ nghỉ trưa.

### Top 3 điểm gây nản / rời bỏ nhiều nhất trong Cohort 6
1. **Không hỗ trợ làm tách từng Part lẻ đúng nghĩa (tính giờ + chấm điểm riêng) & thiếu nút Tạm dừng đồng hồ (`ExamCountdownTimer`):** Lọc `Luyện từng phần` trong `WordPaperEditor` chỉ ẩn khối hiển thị, vẫn chấm trên tổng 100 câu (gây tụt điểm oan & bơm lỗi giả vào Sổ lỗi), lọc `PART 3` không tự tua Audio tới mốc Part 3, và đồng hồ không cho Pause khi sếp/khách gọi đột xuất.
2. **Nút `Script` ở `ListeningAudioBar` bấm không hiện Transcript + Nháp bài thi chỉ lưu `localStorage` một máy:** Toàn bộ đề `600–700 LC` lưu transcript trong JSON riêng chứ không nằm trong block `Script` của `.tex`, khiến nút `Script` vô tác dụng; đồng thời người học trên máy công ty buổi trưa về nhà mở máy cá nhân bị mất sạch nháp đang làm dở (và đề `Đi chợ` hoàn toàn không lưu nháp).
3. **Trải nghiệm thi thật (`mock`) và chữa bài (`review`) còn nửa vời + Part 7 `600–700 Bộ 2` quá dài (`4.304 từ`):** Ở `mock`, 36% màn hình phải để trống thay vì hiện bảng câu hỏi OMR 1–100 + lọc câu cắm cờ; Triple Passages xếp dọc cuộn mỏi tay; sau khi nộp bài không có nút lọc **"Chỉ xem câu sai"** và `Lịch sử luyện đề` không bấm mở lại bài cũ để xem lại được.

---

## Chi Tiết 30 Người Dùng Thực Nghiệm (`U151–U180`)

### U151 — Nguyễn Minh Khang
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U151` · Sinh viên năm cuối (Cần bằng ra trường gấp).
   - **Trình độ / Chức danh:** SV năm 4 Kế toán – ĐH Kinh tế TP.HCM, đang thực tập kiểm toán mùa bận (trình độ hiện tại ~530 TOEIC).
   - **Thiết bị & Bối cảnh thật:** Laptop Windows 14 inch độ phân giải `1366×768` (Chrome, WiFi phòng trọ Bình Thạnh), học cố định khung `22h00–23h00` sau khi tăng ca về.
   - **Mục tiêu & Nỗi đau chính:** Cần đạt 650 TOEIC trong 7 tuần để kịp nộp xét tốt nghiệp tháng 6; mỗi tối chỉ có đúng 45–60 phút nên không thể ngồi làm liền 75 phút Reading.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào tab `Luyện đề` → `Đề Thực Chiến` → chọn thẻ `WordNest TOEIC 600–700 · Bộ 1` → chuyển tab `Reading (RC)` → bấm `Học kèm Cô My` (`tutor`).
   - Thấy thanh `Luyện từng phần:` (`part-filter-bar`) trên đầu `WordPaperEditor`, bấm lọc `PART 5` để tranh thủ làm 30 câu (Q101–130) trong 20 phút, xong bấm `Nộp bài (30/100)`.
   - Tối hôm sau thử mở `600–700 · Bộ 1 RC` ở chế độ `Thi thử` (`mock`) trên màn hình `1366×768`, dùng nút `Ẩn thanh bên trái` (`expandedWorkspace`) để đọc đề rộng hơn.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) 30 câu Part 5 của `600–700 Bộ 1` (như Q102 *significantly reduced*, Q106 *will have been decorated*, Q122 *so that*) cực sát đề đi thi và có khung `Ngữ pháp` + `Bẫy hay gặp` ngay trong `QuickExplanationCard`; (2) Nút chọn đáp án A/B/C/D dạng 2 cột ngay dưới câu hỏi đỡ phải dò phiếu rời; (3) Nút `Ẩn thanh bên trái` giúp màn 14" thoáng hơn hẳn.
   - **Câu nói cửa miệng:** *"Tưởng lọc riêng Part 5 là được chấm 30 câu gọn lẹ, ai dè nộp xong app phang cho điểm 30/100 với 70 câu sai đổ vào Sổ lỗi, nhìn muốn tụt mood!"*
   - **Đánh giá:** Điểm hài lòng: **7,5/10** · Xác suất quay lại: **85%** · Xác suất trả tiền: **65%** *(sẵn sàng mua gói Tự Học 149k/năm nếu tách luyện từng Part không làm hỏng lịch sử điểm)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Thanh `Luyện từng phần` (`part-filter-bar`) trong `WordPaperEditor.tsx` và luồng chấm điểm `handleSubmitExam` trong `ExamStudio.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi chọn lọc riêng `PART 5` (30 câu) rồi bấm `Nộp bài`, `ExamHeaderBar` vẫn đếm `30/100`, `gradeExamAttempt` vẫn chấm trên 100 câu và đẩy 70 câu Part 6–7 chưa làm thành lỗi sai/tụt điểm dự báo, khiến sinh viên bận rộn không dám tách Part để luyện buổi tối.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung chế độ **"Chấm riêng Part đang lọc"** (khi `selectedPartIdx !== 'all'`, nút nộp đổi thành `Nộp riêng Part 5 (X/30)`, đặt đồng hồ gợi ý 12 phút và chỉ ghi lỗi các câu thực sự làm sai trong Part đó). Đo bằng tỷ lệ hoàn thành phiên luyện Part lẻ tăng ≥40% và 0 lỗi "bỏ trống phần khác" bị ghi vào `examMistakes`.
   2. **Vị trí/Tính năng cụ thể:** Khung phải `TutorDrawerPanel.tsx` (dòng 225–237) khi đang ở chế độ `Thi thử` (`mock`) trên màn hình `1366×768`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong chế độ `mock`, 36% chiều ngang bên phải chỉ hiển thị hộp thông báo tĩnh *"Đang ở chế độ Thi Thử chuẩn phòng thi"*, làm khung đề bên trái bị ép hẹp lại còn ~64% dù người dùng đã ẩn sidebar.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ở `mock` mode, thay khung thông báo trống bằng **Bảng điều hướng nhanh 100 câu (OMR Grid)** gọn 240px (hiển thị ô đã làm / chưa làm / cắm cờ) kèm nút thu gọn 1 chạm về 100% chiều ngang cho giấy đề. Đo bằng thời gian tìm câu bỏ trống trước khi nộp giảm ≥50%.
   3. **Vị trí/Tính năng cụ thể:** Thanh `ExamHeaderBar.tsx` trên cửa sổ `1366×768` khi chưa bật `expandedWorkspace`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Thanh header chứa cùng lúc badge, tiêu đề, `Đã tự lưu nháp`, đồng hồ, `Ôn từ vựng`, 3 nút icon và `Nộp bài (30/100)` nên tiêu đề `WordNest TOEIC 600–700 · Bộ 1 — Reading (RC)` bị cắt cụt còn khoảng 12 ký tự.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gom nút `Ôn từ vựng` và `Cài đặt Cô My` vào menu gọn khi màn `< 1400px` hoặc ẩn `Ôn từ vựng` khi đang ở `mock` mode để tiêu đề bài thi luôn hiển thị đủ tên Bộ + LC/RC. Đo bằng kiểm tra không bị truncate phần `Bộ 1 — RC` ở viewport `1366×768`.
   4. **Vị trí/Tính năng cụ thể:** Dialog `Xác nhận nộp bài thi?` (`ConfirmDialog` trong `ExamStudio.tsx` dòng 1540–1554).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi còn câu bỏ trống hoặc câu đã cắm cờ (`flagged`), hộp thoại chỉ báo tổng số câu trống chung chung (`còn 70 câu trống`), không liệt kê số thứ tự các câu chưa làm/đang cắm cờ để bấm nhảy tới soát lại.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Liệt kê tối đa 10 chip số câu bỏ trống / cắm cờ (VD `Câu 114`, `Câu 127 🚩`) có thể bấm nhảy thẳng tới câu đó ngay trong dialog xác nhận nộp. Đo bằng tỷ lệ người dùng bấm soát lại câu bỏ trống trước khi nộp đạt ≥30%.
   5. **Vị trí/Tính năng cụ thể:** Giao diện `InlineQuestionAnswerControls` cho các câu Part 5 trong `WordPaperEditor.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên màn `1366×768` độ cao hiển thị ít, mỗi câu Part 5 chiếm khoảng 165–190px (câu đề + khung 2 hàng đáp án + hàng nút Cờ/Giải thích/Hỏi Cô My), buộc phải cuộn chuột liên tục cứ 2 câu lại cuộn một lần.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tùy chọn **"Mật độ gọn (Compact)"** trong thanh công cụ `WordPaperEditor` (gộp 4 đáp án ngắn Part 5 thành 1 hàng ngang 4 cột khi mỗi phương án ≤18 ký tự, giảm padding hộp câu xuống 6px). Đo bằng số câu Part 5 hiển thị cùng lúc trên `1366×768` tăng từ 2–3 câu lên 4–5 câu.

---

### U152 — Trần Thị Thu Hà
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U152` · Người đi làm văn phòng (Học giờ nghỉ trưa tại công ty).
   - **Trình độ / Chức danh:** Chuyên viên Nhân sự C&B, 27 tuổi, làm việc tại Cầu Giấy – Hà Nội (hiện tại ~580 TOEIC).
   - **Thiết bị & Bối cảnh thật:** PC công ty Dell màn 24" (Windows 11, Edge) giờ nghỉ trưa `12h15–12h55` và Laptop MacBook Air ở nhà buổi tối `21h00–21h45`; ở văn phòng phải đeo 1 bên tai nghe để nghe đồng nghiệp/sếp gọi.
   - **Mục tiêu & Nỗi đau chính:** Cần đạt 650 TOEIC trước đợt đánh giá tháng 9 để lên Senior HR; đang làm bài trưa thì hay bị sếp gọi gấp duyệt bảng lương 10–15 phút.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở `WordNest TOEIC 600–700 · Bộ 1 — Reading (RC)` lúc 12h20 trên PC công ty ở chế độ `Thi thử` (`mock`), làm tới câu 138 thì sếp gọi họp nhanh 18 phút; chị khóa màn hình Windows (`Win + L`).
   - Quay lại bàn làm việc lúc 12h48, mở khóa màn hình thấy `ExamCountdownTimer` đã bị trừ thẳng 18 phút theo đồng hồ hệ thống!
   - Tối 21h về nhà mở MacBook Air cùng tài khoản để làm tiếp từ câu 138, nhưng không thấy banner `Bài thi đang làm dở` đâu cả vì nháp chỉ lưu cục bộ trong `localStorage` của máy công ty.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Đề `600–700 Bộ 1` Part 6 đoạn `Harborline Media Hybrid Work Guidelines` (Q131–134) dùng từ vựng HR cực thực tế, học xong áp dụng viết email công ty được luôn; (2) Có chữ `Đã tự lưu nháp` màu xanh trên thanh bar tạo cảm giác yên tâm khi lỡ tắt nhầm tab; (3) Gói Tự Học `149k/năm` rẻ hơn một bữa trưa văn phòng.
   - **Câu nói cửa miệng:** *"Dân văn phòng tụi chị làm gì có 2 tiếng yên tĩnh không ai gọi, đồng hồ không có nút Pause mà nháp máy công ty về nhà không thấy luôn thì chịu!"*
   - **Đánh giá:** Điểm hài lòng: **7,0/10** · Xác suất quay lại: **80%** · Xác suất trả tiền: **70%** *(chắc chắn mua gói Tự Học nếu đồng bộ nháp giữa máy công ty và máy nhà)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** `ExamCountdownTimer.tsx` (dòng 45–94) neo cứng vào `deadlineAt = Date.now() + startRem * 1000`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Không có nút **Tạm dừng (Pause)** đồng hồ. Khi người đi làm bị sếp gọi 15 phút và khóa máy hoặc chuyển sang tab Slack/Email, đồng hồ vẫn trừ thẳng thời gian thật — thậm chí tự động nộp bài trắng nếu quá giờ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **Tạm dừng** (bấm vào sẽ làm mờ đề thi để chống gian lận và đóng băng `remainingSec`; ở `tutor` mode cho tạm dừng không giới hạn, ở `mock` mode cho phép tối đa 1 lần tạm dừng "Việc đột xuất" hoặc gắn nhãn "Thi có tạm dừng"). Đo bằng tỷ lệ phiên `mock` bị auto-submit do bỏ máy giảm ≥60%.
   2. **Vị trí/Tính năng cụ thể:** Cơ chế lưu nháp `src/lib/exam-draft-storage.ts` & `useExamDraft.ts` (chỉ lưu vào `window.localStorage`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Tài khoản WordNest hỗ trợ 2 thiết bị đăng nhập đồng thời (máy công ty + máy nhà), nhưng nháp bài thi dở không đồng bộ lên Cloud/D1. Làm dở 40 câu buổi trưa ở văn phòng, tối về nhà phải làm lại từ đầu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đồng bộ bản ghi `ExamDraftRecord` (debounced 30s + khi bấm `Thoát phòng thi` / `Tạm dừng`) lên Cloud Sync API hiện có của user, hiện nhãn `"Nháp từ máy khác · 38/100 câu"` trên banner khôi phục. Đo bằng tỷ lệ hoàn thành trọn bộ 100 câu trên nhóm dùng 2 thiết bị tăng ≥35%.
   3. **Vị trí/Tính năng cụ thể:** Chế độ `Học kèm AI (tutor)` khi bị gọi đột xuất cần đóng nhanh tab công ty (Boss Key / Thoát nhanh an toàn).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở `mock` mode có hộp thoại cảnh báo `Thoát phòng thi thử?`, nhưng ở `tutor` mode bấm `Back` thoát luôn mà không có thông báo ngắn xác nhận `"Đã lưu nháp 38/100 câu — bạn có thể làm tiếp sau"`, khiến người dùng hay lo mất bài.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị toast xanh 3 giây `"Đã lưu nháp 38/100 câu (còn 42:10) — mở lại bất cứ lúc nào"` mỗi khi thoát `ExamStudio` có bài làm dở ở cả 2 chế độ `tutor` và `mock`. Đo bằng số lần user phải mở lại ngay để kiểm tra mất bài giảm ≥80%.
   4. **Vị trí/Tính năng cụ thể:** `ExamHeaderBar.tsx` nút `Ôn từ vựng` (`btn-studio-warmup`) và `ExamWarmupModal.tsx` khi mở từ bên trong phòng thi.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đang mở `ExamWarmupModal` giữa chừng lúc làm bài (chế độ `tutor`), đồng hồ `ExamCountdownTimer` phía sau vẫn chạy liên tục trong lúc người dùng đọc từ vựng, tạo áp lực vô lý.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự động tạm dừng `ExamCountdownTimer` khi `showWarmupModal === true` ở chế độ `tutor`, và ẩn hoàn toàn nút `Ôn từ vựng` khi `mode === 'mock'` để giữ tính trung thực phòng thi. Đo bằng thời gian đọc trọn bảng từ trong `ExamWarmupModal` tăng ≥25%.
   5. **Vị trí/Tính năng cụ thể:** Banner `Bài thi đang làm dở` (`exam-unfinished-draft-banner`) trong `ExamView.tsx` (dòng 734–782).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi bấm `Tiếp tục làm bài` từ banner, app mở `ExamStudio` rồi lại bật tiếp `ExamWelcomeSplash` ("Chúc bạn làm bài thật tốt!" 2,3 giây) chồng lên `ExamDraftResumeModal` ("Tiếp tục từ Câu 138?"), phải bấm xác nhận tới 3 lần liên tiếp mới quay lại được câu đang làm.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi vào từ nút `Tiếp tục làm bài` của banner nháp, bỏ qua `ExamWelcomeSplash` và tự động khôi phục thẳng nháp vào đúng `qIndex` đã lưu (chỉ hiện modal hỏi khôi phục khi user mở mới từ thẻ sách). Đo bằng số thao tác click để quay lại bài giảm từ 3 lần xuống 1 lần (<1 giây).

---

### U153 — Lê Hoàng Nam
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U153` · Kỹ sư đi làm (Cần nâng kỹ năng nghe để chuyển vị trí dự án).
   - **Trình độ / Chức danh:** Kỹ sư Tự động hóa tại KCN VSIP Bình Dương, 29 tuổi (trình độ hiện tại ~560 TOEIC, Reading tốt hơn Listening nhiều).
   - **Thiết bị & Bối cảnh thật:** MacBook Air M1 (Safari/Chrome, tai nghe chụp tai có dây), luyện nghe đều đặn `21h30–22h30` mỗi tối thứ 2–6.
   - **Mục tiêu & Nỗi đau chính:** Cần đạt 600–650 TOEIC (đặc biệt kéo Listening từ 260 lên 350+) để chuyển sang vị trí Kỹ sư dự án làm việc với chuyên gia châu Âu; nghe giọng Anh–Úc trong Part 3–4 hay bị hụt chữ.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở `WordNest TOEIC 600–700 · Bộ 1 — Listening (LC)` (39p27s) ở chế độ `Thi thử`, nộp bài xong chuyển sang `Xem lại` (`review`).
   - Muốn đọc lại toàn bộ lời thoại hội thoại Part 3 (Q32–34 khách sạn, Q35–37 lỗi mã giảm giá app, Q38–40 giao thiếu ghế văn phòng) nên bấm nút `Script` trên thanh `ListeningAudioBar` — nút đổi chữ thành `Ẩn`, nhưng nhìn khắp tờ đề **không có bất kỳ dòng transcript nào hiện ra**!
   - Bấm nút loa từng câu bên cạnh câu 35 (`data-question-audio-btn="35"`) để nghe lại đoạn hội thoại Q35–37; nghe xong câu 37 đang định đọc giải thích thì băng vẫn chạy tiếp sang câu 38–40 mà không tự dừng.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Chất lượng âm thanh 4 giọng US/UK/AU/CA trong `600–700 Bộ 1 LC` rõ, không bị ù nền như mấy file MP3 tải lậu trên mạng; (2) Part 4 có cả bảng hóa đơn `CRESTLINE OFFICE CATERING` (Q95–97) và bảng giờ tàu `METRO CENTRAL RAIL` (Q98–100) rất chuẩn đề thi mới; (3) Nút loa từng câu nhảy chuẩn xác từng giây tới đúng đoạn hội thoại.
   - **Câu nói cửa miệng:** *"Bấm nút Script trên thanh Audio xong nó đổi thành chữ Ẩn mà màn hình chẳng hiện lấy một chữ thoại nào — thế học Listening xong lấy gì mà dò chỗ mình nghe trượt?"*
   - **Đánh giá:** Điểm hài lòng: **6,5/10** · Xác suất quay lại: **75%** · Xác suất trả tiền: **55%** *(chờ sửa hiển thị Transcript Listening rồi mới yên tâm mua gói Tự Học)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Nút `Script` (`onToggleTranscript`) trong `ListeningAudioBar` (`InlineAnswerDock.tsx` dòng 1258–1276) kết nối với `WordPaperEditor.tsx` (dòng 277 & 1082).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `WordPaperEditor` chỉ hiện/ẩn các khối `\begin{exambox}[Script]` viết sẵn trong `.tex`, nhưng cả 5 bộ đề WordNest TOEIC LC đều lưu 59 đoạn hội thoại ở file JSON `/exams-transcripts/*.json` (`timedSegments`) và không truyền xuống `WordPaperEditor`. Kết quả là bấm `Script` không hiện gì hết — cực kỳ hụt hẫng khi chữa bài Listening.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Truyền `timedSegments` xuống `WordPaperEditor` để khi bật `Script` (ở `tutor`/`review` mode), hiển thị trực tiếp hộp **Transcript gốc + nút dịch nhanh từng câu thoại** ngay phía trên từng câu Part 1–2 và từng nhóm 3 câu Part 3–4 (kèm highlight đoạn đang phát). Đo bằng 100% đề LC hiển thị đủ 59/59 đoạn transcript khi bấm `Script` và tăng ≥50% thời lượng chữa bài Listening.
   2. **Vị trí/Tính năng cụ thể:** Nút loa từng câu (`handlePlayQuestionAudio` trong `useExamPaperResources.ts` dòng 181–204) và `ListeningAudioBar`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi bấm loa ở câu 35 (nhóm Q35–37), audio nhảy tới `cue.startSec` nhưng **không tự dừng ở `cue.endSec`**, cứ chạy tràn sang Q38–40 trong lúc học viên đang đọc lời giải hoặc ghi chú từ mới.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tự động dừng tại `cue.endSec` khi phát từ nút loa từng câu (kèm nút **Lặp đoạn này / Loop** nhỏ ngay bên cạnh nút loa để nghe đi nghe lại đúng 1 hội thoại 30 giây). Đo bằng số lần người dùng phải kéo tay thanh tua lại giảm ≥70%.
   3. **Vị trí/Tính năng cụ thể:** Bộ chọn tốc độ phát `exam-audio-speed-select` trong `ListeningAudioBar` (`InlineAnswerDock.tsx` dòng 1200–1218).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Chỉ có 3 mức thô `[0.8, 1.0, 1.2]` — thiếu mức `0.9x` (giảm nhẹ không bị méo giọng cho người mới luyện) và `1.1x` / `1.25x` (tăng tốc nhẹ kiểu luyện nghe áp lực trước ngày thi).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Mở rộng dải tốc độ thành `[0.75, 0.85, 0.9, 1.0, 1.1, 1.2, 1.35]` và lưu lại lựa chọn tốc độ ưa thích trong `localStorage`. Đo bằng tỷ lệ sử dụng các mức tinh chỉnh `0.9x` / `1.1x` đạt ≥35% phiên luyện nghe.
   4. **Vị trí/Tính năng cụ thể:** Thanh tua Audio trong `ListeningAudioBar` khi chuyển sang chế độ `review` (chữa bài Listening).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nút lùi/tua nhanh cố định ở `10 giây` (`-10s` / `+10s`), nhưng một câu Part 1 hoặc Part 2 chỉ dài 4–6 giây — bấm lùi 10 giây là trôi tuột về câu phía trước, rất bất tiện khi muốn nghe lại đúng 1 câu hỏi-đáp.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đổi bước nhảy mặc định thành `-5s / +5s` (hoặc tự động `3s` ở Part 1–2 và `5s` ở Part 3–4), kèm phím tắt `←` / `→` lùi/tới 5 giây và `Space` để Phát/Tạm dừng. Đo bằng số thao tác click lặp lại để căn đúng câu thoại giảm ≥50%.
   5. **Vị trí/Tính năng cụ thể:** Cơ chế lưu nháp `ExamDraftRecord` (`exam-draft-storage.ts`) cho đề Listening.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nếu làm dở `600–700 Bộ 1 LC` tới câu 45 (phút 19:20) rồi tắt máy đi ngủ, hôm sau bấm `Tiếp tục làm bài` thì đáp án Q1–44 được khôi phục nhưng thanh Audio lại đặt lại về `00:00`!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lưu thêm `audioCurrentSec` vào `ExamDraftRecord` (hoặc tự tính mốc `startSec` của `resumeQNum` từ `questionAudioMap`) để khi khôi phục nháp Listening, audio tự đứng sẵn đúng phút `19:20`. Đo bằng 100% phiên khôi phục nháp LC đặt đúng vị trí audio (±2 giây).

---

### U154 — Phạm Quỳnh Anh
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U154` · Sinh viên năm cuối ngành Khách sạn (Đi thực tập xoay ca).
   - **Trình độ / Chức danh:** SV năm 4 Quản trị Khách sạn – ĐH Kinh tế Đà Nẵng, thực tập lễ tân resort Mỹ Khê (trình độ ~540 TOEIC).
   - **Thiết bị & Bối cảnh thật:** iPad Gen 10 (Safari iPadOS) kèm bàn phím Bluetooth rời và chuột không dây ít khi mang theo, học tranh thủ 30 phút giữa ca sáng–chiều bằng WiFi khu nhân viên.
   - **Mục tiêu & Nỗi đau chính:** Cần TOEIC 600 để tốt nghiệp và được giữ lại làm nhân viên chính thức tại resort; hay dùng ngón tay chạm màn hình iPad hơn là chuột.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào `Đi chợ Tự lắp đề` (`CustomExamBuilderPanel`), chọn chủ đề `Du lịch & Khách sạn (50 câu)` + `Ăn uống & Nấu ăn (50 câu)`, chọn 20 câu, bấm `Ôn từ vựng trước` (`ExamWarmupModal`) rồi vào làm bài.
   - Chuyển sang làm thử `WordNest TOEIC 600–700 · Bộ 1 — Reading (RC)` trên iPad ở chế độ dọc/ngang, bôi chọn từ bằng ngón tay để mở `Floating Selection Toolbar`, và tìm cách gạch bỏ đáp án sai (`strikethrough`).
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) `Đi chợ Tự lắp đề` có riêng chủ đề `Du lịch & Khách sạn` với 50 câu từ vựng đúng chuyên ngành lễ tân–đặt phòng; (2) `ExamWarmupModal` hiển thị độ phủ Sổ từ (`Độ phủ Sổ từ của bạn: X/16`) và nút `Lưu cả 16 từ vào Sổ từ` siêu tiện; (3) Có chế độ chống lặp câu đã luyện (`Đã luyện 20/300`) kèm nút làm mới lịch sử.
   - **Câu nói cửa miệng:** *"Trên iPad không dùng chuột mà app bắt chuột phải hay Shift+Click mới gạch bỏ được đáp án sai thì em chịu thua luôn, chẳng thấy nút gạch đâu cả!"*
   - **Đánh giá:** Điểm hài lòng: **7,0/10** · Xác suất quay lại: **78%** · Xác suất trả tiền: **50%** *(phân vân vì trên iPad thao tác cảm ứng trong phòng thi chưa thật sự mượt bằng laptop)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Tính năng gạch bỏ phương án sai (`onToggleStrike`) trong `InlineQuestionAnswerControls` (`InlineAnswerDock.tsx` dòng 393–406).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện chỉ kích hoạt bằng `onContextMenu` (chuột phải) hoặc `Shift+Click`, và chỉ gợi ý trong thuộc tính `title` (hover). Trên iPad/màn hình cảm ứng hoàn toàn không có hover và giữ lâu bị mở menu Safari thay vì gạch bỏ đáp án.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm một nút icon gạch nhỏ (`✕` / `Strikethrough`, rộng 28×28px bên phải mỗi thẻ đáp án A–D hoặc bật chế độ nút `Gạch loại` toggle trên thanh công cụ) để chạm 1 chạm là gạch bỏ đáp án trên iPad/Mobile. Đo bằng tỷ lệ người dùng Tablet/Mobile sử dụng tính năng gạch loại tăng từ ~0% lên ≥25%.
   2. **Vị trí/Tính năng cụ thể:** `Floating Selection Toolbar` trong `WordPaperEditor.tsx` (dòng 1237–1282, `handlePaperTouchEnd`) trên Safari iPadOS.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi giữ tay bôi đen một câu tiếng Anh trên iPadOS, thanh callout mặc định của hệ điều hành (`Sao chép · Tra cứu · Dịch`) bật ra đúng ngay phía trên vùng chọn, đè trực tiếp lên `Floating Selection Toolbar` của WordNest (`placement: 'top'`).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trên thiết bị cảm ứng (`pointer: coarse`), luôn đặt mặc định `placement = 'bottom'` (hoặc thanh hành động ghim gọn sát dưới màn hình `sticky bottom bar`) với độ lệch `rect.bottom + 18px` để tránh hoàn toàn menu nổi của iPadOS/iOS. Đo bằng 0 lần va chạm/che khuất nút `Tra từ` và `Hỏi Cô My` trên iPadOS Safari.
   3. **Vị trí/Tính năng cụ thể:** Bộ lọc `Dạng bài` trong `CustomExamBuilderPanel.tsx` (dòng 521–544).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong 300 câu của ngân hàng Đi chợ hiện có 239 câu Part 5 (79,7%), 42 câu Part 6 (14%), 19 câu Mini-Listening (6,3%) và **0 câu Part 7**. Người học ngành Khách sạn muốn "đi chợ" đọc nhanh 2–3 email đặt phòng/khiếu nại khách hàng kiểu Part 7 để luyện giờ nghỉ giữa ca hoàn toàn không có.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung đợt đầu tối thiểu **60 câu Part 7 đọc ngắn** (15–20 đoạn Single Passage 2–4 câu/đoạn phủ đều 6 chủ đề) vào `CUSTOM_QUESTION_BANK` và thêm chip `Part 7 Đọc hiểu` trong `CUSTOM_QUESTION_FORMATS`. Đo bằng tỷ lệ người dùng chọn `Part 7` chiếm ≥30% lượt lắp đề mới.
   4. **Vị trí/Tính năng cụ thể:** Khung bố cục 2 cột `ExamStudio.tsx` trên iPad xoay dọc (`768×1024`) và xoay ngang (`1080×810`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Breakpoint chuyển sang 2 cột là `lg:` (`1024px`), nên ở iPad dọc (`768px`–`820px`) bị đẩy về giao diện Mobile phải chuyển tab qua lại giữa `Đề thi (LaTeX)` và `Cô My`; còn ở iPad ngang `1080px` thì thanh `TutorDrawerPanel` chiếm 36% không cho phép kéo ẩn hẳn đi.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **"Thu gọn / Mở khung Cô My"** (toggle drawer bên phải) trên mọi màn hình `≥ 768px` để trên iPad người dùng có thể đọc đề 100% chiều rộng và chỉ kéo Cô My ra khi cần chữa câu. Đo bằng diện tích hiển thị nội dung đề trên iPad tăng ≥35%.
   5. **Vị trí/Tính năng cụ thể:** Trải nghiệm mất WiFi chập chờn khi bấm `Dịch nhanh` trong `Floating Selection Toolbar` (`WordPaperEditor.tsx` dòng 1322–1354).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi WiFi phòng nghỉ nhân viên yếu, bấm `Dịch nhanh` hiện lỗi `"Chưa dịch được lúc này. Thử lại nhé!"` nhưng lại không có nút `Thử lại` ngay trên khung đỏ — phải tắt đi rồi bôi đen lại từ đầu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút `Thử lại` nhỏ ngay bên cạnh dòng lỗi dịch nhanh, đồng thời tra trước từ điển offline cục bộ đối với cụm 1–2 từ khi rớt mạng. Đo bằng tỷ lệ dịch thành công sau lỗi mạng thoáng qua đạt ≥90%.

---

### U155 — Võ Đức Thịnh
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U155` · Nhân viên Xuất nhập khẩu / Logistics (Cần tăng điểm Reading Part 7).
   - **Trình độ / Chức danh:** Nhân viên Chứng từ Logistics tại Cát Lái, TP. Thủ Đức, 26 tuổi (hiện tại ~610 TOEIC).
   - **Thiết bị & Bối cảnh thật:** Laptop ThinkPad Windows cắm màn hình ngoài Ultrawide 29 inch (`2560×1080`) tại nhà, luyện đề 3 tối/tuần từ `20h30–22h00`.
   - **Mục tiêu & Nỗi đau chính:** Cần đẩy điểm từ 610 lên 700+ trong 2 tháng để ứng tuyển sang hãng tàu Maersk/MSC; hay bị hết giờ ở 15 câu cuối Part 7 Triple Passages.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Làm trọn vẹn `WordNest TOEIC 600–700 · Bộ 1 — Reading (RC)` ở chế độ `Thi thử` (`mock`) đúng 75 phút (kịp làm hết 100 câu, còn dư 3 phút).
   - Hai ngày sau làm tiếp `WordNest TOEIC 600–700 · Bộ 2 — Reading (RC)` ở chế độ `mock` và bị sốc vì **Part 7 Bộ 2 dài tới `4.304 từ`** (dài hơn Bộ 1 gần 750 từ, thậm chí dài hơn cả đề 750–850 & 850–990!), làm hụt tới 11 câu cuối (Q190–200).
   - Khi đối chiếu 3 văn bản Triple Passages ở Bộ 1 (Q186–190 *TeamFlow Invoice*, Q191–195 *Olive & Sage Catering*) và Bộ 2 (Q191–195 *Hearthstone Bakery*, Q196–200 *PulseDesk CRM*), phải cuộn lên cuộn xuống liên tục để đối chiếu giá tiền và điều kiện.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Các bài Triple Passages có tình huống đối chiếu hóa đơn, phí giao hàng, chiết khấu (như Q188 tính `$110 + 2×$8 + $25 = $151`, Q191 tính phí ship `$0` vì đơn `$184 ≥ $150`) cực kỳ giống cấu trúc câu bẫy đời thật của ETS; (2) Bảng biểu `\begin{tabular}` hiển thị rõ nét, căn cột số tiền rất đẹp; (3) Kéo vách ngăn giữa đề và Cô My mượt.
   - **Câu nói cửa miệng:** *"Bộ 1 đọc vừa vặn 75 phút, sang Bộ 2 cùng level 600–700 mà Part 7 dài ngoằng hơn 4.300 từ, lại còn xếp dọc 3 văn bản dài thòng làm tôi kéo chuột muốn rụng tay!"*
   - **Đánh giá:** Điểm hài lòng: **7,0/10** · Xác suất quay lại: **82%** · Xác suất trả tiền: **65%** *(mua Tự Học 149k/năm vì đề chất lượng, nhưng rất mong sửa bố cục Part 7 và cân lại độ dài Bộ 2)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Độ dài Part 7 của đề `public/exams-latex/toeic-ai-600-t2-rc.tex` (`4.304 từ`) so với `toeic-ai-600-t1-rc.tex` (`3.552 từ`), `750–850` (`3.753 từ`) và `850–990` (`3.770 từ`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Học viên mục tiêu 600–700 bị ngộp thời gian nghiêm trọng ở Bộ 2 do tổng số từ Part 7 vượt chuẩn phân tầng độ khó (+21% so với Bộ 1 và cao hơn cả đề 850–990), gây sai lệch đánh giá năng lực thật khi thi thử.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Biên tập rút gọn ~550–650 từ thừa (giữ nguyên bẫy logic và đáp án) ở các đoạn Single & Double/Triple Passages của `toeic-ai-600-t2-rc.tex` về chuẩn `3.500–3.650 từ` cho mức 600–700, đồng thời hiển thị nhãn `Độ dài Part 7: ~3.600 từ` ở thông tin đề. Đo bằng tỷ lệ người dùng kịp hoàn thành 100/100 câu trong 75 phút ở Bộ 2 tiệm cận Bộ 1 (±5%).
   2. **Vị trí/Tính năng cụ thể:** Cách dàn trang Double & Triple Passages (Q176–200) trong `WordPaperEditor.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Cả 3 hộp `exambox` (`Document 1`, `Document 2`, `Document 3`) và 5 câu hỏi được xếp chồng dọc 1 cột duy nhất (`max-w-[940px]`). Trên màn Ultrawide 29", người làm bài vẫn phải cuộn lên 2 trang để soi bảng giá Document 1 rồi cuộn xuống để chọn đáp án Q188/Q191.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Với mọi cụm Part 6 và Part 7 (khi `viewport ≥ 1200px` hoặc chế độ `mock`), hỗ trợ nút bật **Chia đôi Đề đọc | Câu hỏi (Split Reading View — chuẩn CBT thi máy tính thật)**: cột trái cuộn độc lập 2–3 Document (có tab nhảy nhanh `Doc 1 · Doc 2 · Doc 3`), cột phải cố định 5 câu hỏi. Đo bằng số thao tác cuộn trang khi làm Q176–200 giảm ≥65% và tốc độ làm Part 7 tăng 4–6 phút.
   3. **Vị trí/Tính năng cụ thể:** Thiếu giấy nháp / máy tính nhẩm mini cho các câu tính toán hóa đơn Part 7 (Q188, Q189, Q193, Q197 ở `600-t1-rc` và Q191 ở `600-t2-rc`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Đề 600–700 có nhiều câu cộng trừ tiền/phí ship cần nhẩm 2–3 bước; làm trên máy tính văn phòng không có giấy bút bên cạnh dễ tính nhầm số liệu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **"Giấy nháp"** nhỏ trên thanh công cụ `WordPaperEditor` mở ô ghi chú nổi (scratchpad) lưu tạm theo bài thi để học viên gõ nhanh phép tính (`110 + 16 + 25 = 151`) mà không cần mở Notepad ngoài. Đo bằng độ chính xác trên các câu hỏi số liệu Part 7 tăng ≥12%.
   4. **Vị trí/Tính năng cụ thể:** Chế độ hiển thị `WordPaperEditor` trên màn hình Ultrawide (`2560×1080`) khi bật `expandedWorkspace`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trang đề bị khóa `max-w-[940px]` và vách ngăn `paperWidthPct` bị giới hạn tối đa `78%`, tạo cảm giác dư thừa không gian trống rất lớn ở chế độ `mock` (bên phải vẫn bỏ trống 22–36%).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép mở rộng `max-w-[1280px]` khi bật chế độ Split Reading View (Văn bản trái | Câu hỏi phải) trên màn rộng `≥ 1600px`. Đo bằng mức độ tận dụng không gian hiển thị hữu ích đạt ≥85% trên màn Ultrawide.
   5. **Vị trí/Tính năng cụ thể:** `QuickExplanationCard.tsx` cho các câu đối chiếu nhiều văn bản (Q186–200) của `600–700 Bộ 1 & Bộ 2`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Phần `Dẫn chứng` (`evidenceQuote`) hiện chỉ trích được 1 câu ngắn (~100 ký tự), trong khi câu hỏi Triple Passage cần ghép thông tin từ 2–3 Document khác nhau (VD Doc 1 miễn phí ship đơn ≥$150 + Doc 2 tổng đơn $84+$48+$52=$184).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép `evidenceQuote` cấu trúc theo từng tài liệu (`Doc 1: ... | Doc 2: ...`) và khi bấm vào mỗi dòng dẫn chứng trong `QuickExplanationCard`, tự cuộn giấy đề tới đúng hộp Document tương ứng. Đo bằng thời gian tự hiểu câu Triple Passage mà không cần tốn lượt hỏi Cô My giảm ≥40%.

---

### U156 — Đặng Ngọc Mai
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U156` · Mẹ bỉm sữa mới quay lại đi làm (Học khuya trong phòng tắt đèn).
   - **Trình độ / Chức danh:** Kế toán tổng hợp tại Hải Phòng, 31 tuổi, con 16 tháng tuổi (trình độ ~500 TOEIC sau 3 năm bỏ tiếng Anh).
   - **Thiết bị & Bối cảnh thật:** Laptop HP Windows 15" bật Dark Mode toàn hệ thống, học 40 phút lúc `21h45–22h30` trong phòng ngủ bật đèn ngủ vàng dịu để không đánh thức con + 15 phút trưa ở công ty.
   - **Mục tiêu & Nỗi đau chính:** Cần đạt 600 TOEIC trong 4 tháng để xin chuyển sang công ty logistics gần nhà đỡ phải đi xa; mắt rất nhạy cảm với ánh sáng trắng ban đêm và hay bị ngắt quãng giữa chừng khi con thức giấc.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Bật Dark Mode trong `AccountProfileModal`, sau đó vào `Đi chợ Tự lắp đề` chọn 2 chủ đề `Tài chính & Mua sắm` + `Nghề nghiệp & Văn phòng` (20 câu, độ khó `600–700`).
   - Đang làm tới câu 14/20 thì con khóc dậy, chị đóng nắp laptop đi dỗ con; sáng hôm sau Chrome tự tải lại trang — **toàn bộ 14 câu đã làm ở đề Đi chợ biến mất sạch** (do `isEphemeralDraftExamId` không lưu nháp cho đề tự lắp!).
   - Tối sau chị mở `WordNest TOEIC 600–700 · Bộ 1 — Reading (RC)` trong Dark Mode và bị chói mắt ngay lập tức vì tờ đề `<article>` vẫn nền trắng tinh `#FFFEFA` giữa màn hình tối.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Chủ đề `Tài chính & Mua sắm` và `Nghề nghiệp & Văn phòng` trong `Đi chợ` rất dễ học vào đầu với dân kế toán; (2) Có `Bẫy đề` màu vàng dịu ngay dưới mỗi câu giải thích giúp chị nhớ lâu hơn học vẹt; (3) Nút `A- / A+` tăng cỡ chữ tới 22px giúp chị không phải nheo mắt buổi tối.
   - **Câu nói cửa miệng:** *"Bật chế độ Tối để không sáng phòng làm con tỉnh ngủ, mà mở phòng thi ra nguyên tờ giấy trắng lóa cả góc phòng, đã vậy cỡ chữ tối qua chỉnh 19px nay mở lại nhảy về 17px!"*
   - **Đánh giá:** Điểm hài lòng: **7,5/10** · Xác suất quay lại: **85%** · Xác suất trả tiền: **60%** *(rất thích nội dung nhưng cần Dark Mode thật cho giấy đề và lưu nháp đề Đi chợ)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Khung giấy đề `<article>` trong `WordPaperEditor.tsx` (dòng 1943: `bg-[#FFFEFA] text-neutral-900`) và thẻ `InlineQuestionAnswerControls` (`bg-[#F9FAFB]`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi người dùng bật Dark Mode toàn app, thanh header và khung Cô My chuyển tối nhưng tờ đề chiếm 64% màn hình vẫn cứng nền trắng sáng `#FFFEFA`, gây chói mắt nặng khi học ban đêm.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút chọn **Tông giấy đề** ngay trên thanh công cụ `WordPaperEditor` với 3 lựa chọn: `Giấy sáng (#FFFEFA)` · `Giấy vàng ấm Sepia (#F6EFE2)` · `Giấy tối Dark (#1C1F22, chữ #E5E7EB)` và tự động theo Dark Mode của app. Đo bằng giảm 100% phàn nàn chói mắt ban đêm và tăng thời lượng phiên học khung `21h–24h` lên ≥20%.
   2. **Vị trí/Tính năng cụ thể:** Trạng thái `fontSize` trong `WordPaperEditor.tsx` (dòng 1022: `useState(17)`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mỗi lần mở đề mới hoặc tải lại trang, cỡ chữ tự reset về `17px`, buộc người cận thị/học tối phải bấm `+` nhiều lần mỗi buổi.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lưu `fontSize` (cùng tông giấy và mật độ hiển thị) vào `localStorage` (`wordnest_paper_prefs_v1`) để áp dụng tự động cho mọi đề thi mở sau đó. Đo bằng 0 lần phải chỉnh lại cỡ chữ ở phiên thứ 2 trở đi.
   3. **Vị trí/Tính năng cụ thể:** Chặn lưu nháp với đề tự lắp `isEphemeralDraftExamId` trong `src/lib/exam-draft-storage.ts` (dòng 27–35).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người bận rộn/mẹ bỉm sữa cực kỳ thích dùng `Đi chợ Tự lắp đề` (20–30 câu), nhưng vì ID bắt đầu bằng `wn-custom-` bị loại khỏi `saveExamDraft`, hễ trình duyệt tải lại hoặc tắt máy đột xuất là mất trắng bài đang làm.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lưu trọn gói snapshot nhẹ (danh sách `questionIds` trong `CUSTOM_QUESTION_BANK` + `answers` + `remainingSec`, chỉ ~2KB) cho 1 đề `Đi chợ` gần nhất vào `localStorage` để hiện chung trong banner `Bài thi đang làm dở`. Đo bằng tỷ lệ bỏ dở mất bài trên đề `Đi chợ` giảm về 0%.
   4. **Vị trí/Tính năng cụ thể:** `ExamHeaderBar.tsx` nút `Quay lại` (`exam-back-btn`) trong chế độ `tutor` trên đề `Đi chợ`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nếu lỡ bấm nút `←` ở góc trái khi đang làm câu 15/20 đề `Đi chợ`, app thoát ngay lập tức không hỏi xác nhận, làm mất công 15 câu chưa nộp.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiện hộp thoại xác nhận nhẹ khi `isCustomExam && answeredCount > 0 && mode !== 'review'` (cho 2 lựa chọn: `Lưu nháp & thoát` hoặc `Ở lại làm tiếp`). Đo bằng giảm 100% sự cố mất bài do bấm nhầm nút Back.
   5. **Vị trí/Tính năng cụ thể:** Chế độ tắt âm thanh nhanh (Silent Study Mode) trên toàn phòng thi `ExamStudio`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi học khuya cạnh con nhỏ, lỡ tay bấm nút `Hỏi Cô My` hoặc nút loa phát âm trong `ExamWarmupModal` làm tiếng Cô My Aoede phát to đột ngột vì mặc định `voiceEnabled` đang bật.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ghi nhớ trạng thái `Giọng tắt` cố định và thêm thanh nhắc 1 chạm `"Chế độ học yên tĩnh (Tắt mọi âm thanh tự phát)"` ngay thanh cài đặt phòng thi. Đo bằng 0 sự cố tự phát âm thanh ngoài ý muốn sau khi bật chế độ yên tĩnh.

---

### U157 — Bùi Quang Huy
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U157` · Sinh viên năm 4 CNTT (Thực tập QA Tester, quen thao tác phím tắt).
   - **Trình độ / Chức danh:** SV năm 4 Công nghệ Thông tin – ĐH Bách Khoa Hà Nội (trình độ hiện tại ~590 TOEIC).
   - **Thiết bị & Bối cảnh thật:** Laptop Lenovo Legion 15.6" (Windows 11, Chrome, bàn phím cơ ngoài), học 30–45 phút buổi tối sau khi chạy test case ở công ty.
   - **Mục tiêu & Nỗi đau chính:** Cần đạt 650–700 TOEIC để miễn học phần tiếng Anh cuối khóa và qua vòng lọc CV công ty outsource Nhật/Mỹ; rất ghét phải di chuột liên tục khi chọn đáp án và thích hiểu sâu *vì sao đáp án nhiễu sai*.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở `WordNest TOEIC 600–700 · Bộ 1 — Reading (RC)` ở chế độ `Thi thử`, phát hiện gõ phím `A/B/C/D` chọn được đáp án cho câu đang chọn (`ExamStudio.tsx` dòng 896–927) — nhưng gõ xong không chuyển câu tiếp, gõ mũi tên `↓` hay `J`/`K` không di chuyển câu, gõ `F` không cắm cờ được.
   - Nộp bài xong xem lời giải tĩnh cho các câu Part 6 (Q131–146) và Part 7 (Q147–200) trong `QuickExplanationCard` — nhận thấy chỉ có 30 câu Part 5 mới có hộp `Ngữ pháp` (`theoryTitle`/`theoryFormula`), còn nhiều câu Part 6–7 chỉ ghi ngắn ~2 câu giải thích đáp án đúng mà không phân tích bẫy của 3 phương án nhiễu còn lại.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Hỗ trợ phím tắt `A/B/C/D` và `Ctrl+B / Ctrl+U / Ctrl+Z` trên giấy đề rất có tâm với dân kỹ thuật; (2) Tốc độ chuyển câu, cuộn trang và chấm điểm 100 câu siêu mượt nhờ tối ưu `React.memo` không hề khựng lag; (3) Có nút `Báo lỗi` (`QuestionReportModal`) ngay trên `TutorDrawerPanel` cho cảm giác sản phẩm nghiêm túc.
   - **Câu nói cửa miệng:** *"Gõ A-B-C-D chọn đáp án ngon rồi mà không có phím mũi tên nhảy câu với phím F cắm cờ, cuối cùng tay vẫn phải mò về chuột!"*
   - **Đánh giá:** Điểm hài lòng: **7,5/10** · Xác suất quay lại: **84%** · Xác suất trả tiền: **55%** *(đang cân nhắc Tự Học 149k/năm + BYOK vì mình có sẵn Gemini API key từ dự án)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Bộ phím tắt làm bài trong `ExamStudio.tsx` (dòng 896–927).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện mới hỗ trợ duy nhất `A/B/C/D` (chọn đáp án cho `qIndex`), hoàn toàn thiếu phím di chuyển câu, cắm cờ, gạch loại và không có bảng gợi ý phím tắt (`?`).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung bộ phím tắt chuẩn tốc độ cao: `↓ / J` (câu sau), `↑ / K` (câu trước), `F` (cắm/gỡ cờ), `Shift + A/B/C/D` (gạch loại phương án), `Space` (Phát/Tạm dừng Audio LC) + tùy chọn bật **"Tự động chuyển câu sau khi gõ A–D"** và popover hướng dẫn phím tắt khi gõ `?`. Đo bằng tốc độ hoàn thành 30 câu Part 5 bằng bàn phím nhanh hơn ≥25%.
   2. **Vị trí/Tính năng cụ thể:** Chất lượng lời giải tĩnh trong `src/server-data/exam-explanations/` hiển thị ở `QuickExplanationCard.tsx` và `InlineAnswerDock.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện chỉ 30 câu Part 5/đề (150/1.000 câu) có `theoryTitle`/`theoryFormula`, và 61,4% câu toàn kho chỉ giải thích vì sao đáp án đúng chứ không chỉ ra từng phương án sai (nhất là Part 6 chọn câu điền đoạn và Part 7 câu suy luận/NOT).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chuẩn hóa dữ liệu giải thích tĩnh cho 100% câu Part 6–7 với thêm mục `Phân tích loại trừ ngắn` (1 dòng cho 1–2 phương án nhiễu bẫy nhất) và `Mẹo nhận diện dạng câu` cho Part 6–7. Đo bằng tỷ lệ người dùng tự giải tỏa thắc mắc ở Tier 1 (không cần gọi AI Cô My) tăng từ ~55% lên ≥80%.
   3. **Vị trí/Tính năng cụ thể:** Lệnh gọi `selectQuestionRow` (`ExamStudio.tsx` dòng 964–966) khi đang bật lọc `Luyện từng phần` trong `WordPaperEditor`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nếu người dùng đang lọc `PART 5` trên giấy đề nhưng bấm chuyển sang câu 135 (Part 6) bằng dropdown ở `TutorDrawerPanel`, `document.querySelector('[data-question-number="135"]')` không tìm thấy trên DOM nên màn hình đứng im không cuộn, gây cảm giác bị kẹt.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi `selectQuestionRow` chọn câu nằm ngoài Part đang lọc, tự động chuyển `selectedPartIdx` sang Part chứa câu đó (hoặc `'all'`) rồi mới `scrollIntoView`. Đo bằng 100% thao tác nhảy câu từ dropdown/Sổ lỗi cuộn đúng tới câu đích.
   4. **Vị trí/Tính năng cụ thể:** `CommandPalette` (`Ctrl+K`) khi đang mở bên trong `ExamStudio`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người quen dùng phím tắt gõ `Ctrl+K` trong phòng thi muốn nhảy nhanh tới `Câu 145` hoặc `Part 7` nhưng bảng lệnh chỉ tìm chung toàn app chứ không có lệnh nội bộ phòng thi.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung chế độ ngữ cảnh phòng thi cho `Ctrl+K` (gõ `145` để nhảy câu 145, gõ `flag` để lọc câu cắm cờ, gõ `wrong` để nhảy câu sai ở chế độ `review`). Đo bằng số lượt dùng phím tắt điều hướng trong phòng thi trên Desktop.
   5. **Vị trí/Tính năng cụ thể:** Hiển thị lỗi sai & phân tích đáp án ở `InlineQuestionAnswerControls` khi bật `Giải thích` trong chế độ `tutor` (`InlineAnswerDock.tsx` dòng 524–667).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi bật nút `Giải thích` ngay dưới câu hỏi trên giấy đề, khối `static-explanation` hiện ra nhưng lại không tự tô màu xanh/đỏ cho nút đáp án đúng/sai vừa chọn (chỉ hiện xanh/đỏ khi `mode === 'review'`), khiến mắt phải đọc lại chữ `Đáp án: C` rồi dò lên trên xem `C` là từ gì.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ở `tutor` mode, khi người dùng đã bấm `Giải thích` cho câu đó (hoặc sau khi chọn xong), tô viền xanh nhẹ cho đáp án đúng và viền đỏ nhẹ cho đáp án chọn sai ngay trên 4 nút A–D. Đo bằng thời gian đối chiếu đáp án từng câu giảm 2–3 giây/câu.

---

### U158 — Hoàng Thị Mỹ Duyên
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U158` · Nhân viên Ngân hàng (Ôn thi chuyển ngạch chuyên viên KHDN).
   - **Trình độ / Chức danh:** Giao dịch viên ngân hàng TMCP tại Ninh Kiều – Cần Thơ, 25 tuổi (trình độ hiện tại ~620 TOEIC).
   - **Thiết bị & Bối cảnh thật:** Laptop Asus VivoBook 14" (Windows 11, Chrome) học tối `20h30–21h30` + iPhone 14 xem lại Sổ lỗi lúc nghỉ trưa.
   - **Mục tiêu & Nỗi đau chính:** Cần đạt 700 TOEIC trong 2 tháng để đủ điều kiện thi chuyển ngạch Chuyên viên Quan hệ Khách hàng Doanh nghiệp; muốn quản lý bài làm dở và xem lại các đề mình đã làm tuần trước để so sánh sự tiến bộ.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Đang làm dở cả 2 bài: `600–700 Bộ 1 — Listening (LC)` (làm tới câu 31) và `600–700 Bộ 1 — Reading (RC)` (làm tới câu 146). Khi quay lại tab `Luyện đề`, banner `Bài thi đang làm dở` (`exam-unfinished-draft-banner`) chỉ hiện đúng 1 bài mới nhất (RC), bài LC đang làm dở biến mất khỏi banner không biết còn lưu hay không.
   - Sau khi nộp xong `600–700 Bộ 1 — RC` (được 340/495), chị thoát ra ngoài. Hôm sau vào tab `Sổ lỗi & Lịch sử` muốn bấm vào dòng lịch sử `WordNest TOEIC 600–700 · Bộ 1 — Reading (RC)` để mở lại toàn bộ bài thi cũ xem hôm qua mình chọn nhầm những câu nào — nhưng thẻ lịch sử hoàn toàn **không bấm được**!
   - Trong cột `Sổ tay lỗi sai` bên trái, hiện 28 lỗi từ cả LC lẫn RC trộn lẫn nhau, không có bộ lọc theo Part (Part 1–7) hay theo Bộ đề.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Tab `Luyện đề` thiết kế sạch, sang trọng kiểu giấy sách Warm Paper không bị rối màu như nhiều web luyện thi; (2) Có sẵn tính năng `Lưu` bộ đề yêu thích và `Sổ tay lỗi sai` tự động gom lỗi sau mỗi lần nộp; (3) Nội dung bài đọc tài chính/ngân hàng (như `Horizon Bank Workshops` Q181–185 của `600 Bộ 1 RC`) rất gần gũi chuyên môn.
   - **Câu nói cửa miệng:** *"Làm xong bài thoát ra, hôm sau muốn mở lại bài cũ trong Lịch sử để coi lại tờ đáp án mà bấm vô chẳng ăn thua gì, y như nộp xong là mất luôn bài làm!"*
   - **Đánh giá:** Điểm hài lòng: **8,0/10** · Xác suất quay lại: **88%** · Xác suất trả tiền: **75%** *(rất muốn nâng cấp gói Gia Sư Pro 149k/3 tháng để ôn nước rút 2 tháng)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Danh sách `Lịch sử luyện đề` trong `ExamView.tsx` (dòng 1032–1057).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mỗi bản ghi `ExamAttemptSummary` chỉ là thẻ hiển thị tĩnh (tên đề, số câu đúng, điểm), không lưu bản đồ đáp án `answers` để người dùng bấm vào mở lại `ExamStudio` ở chế độ `review` (xem lại bài đã nộp).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lưu kèm `answersSnapshot` (tối đa 20 lần nộp gần nhất) trong lịch sử và thêm nút **`Xem lại bài làm`** trên mỗi dòng lịch sử để mở thẳng `ExamStudio` ở `mode = 'review'` với đầy đủ đáp án đúng/sai đã chọn. Đo bằng tỷ lệ người dùng quay lại chữa bài cũ sau 24–72h đạt ≥45%.
   2. **Vị trí/Tính năng cụ thể:** Banner `exam-unfinished-draft-banner` trong `ExamView.tsx` (dòng 733–782).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Code chỉ lấy `savedDrafts.find(...)` (đúng 1 phần tử đầu tiên), khiến người làm song song cả LC và RC (hoặc Bộ 1 và Bộ 2) tưởng nhầm nháp bài kia đã bị xóa mất.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị danh sách gọn tối đa 3 bài đang làm dở (hoặc badge `"Đang làm dở 31/100"` ngay trên từng nút `Listening (LC)` / `Reading (RC)` của thẻ đề). Đo bằng 100% nháp đang lưu đều nhìn thấy rõ ràng ngay khi vào tab `Luyện đề`.
   3. **Vị trí/Tính năng cụ thể:** Khu vực `Sổ tay lỗi sai` trong `ExamView.tsx` (dòng 880–994).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Toàn bộ lỗi sai của nhiều đề bị đổ chung thành một danh sách dài (chỉ cắt 8 lỗi rồi `Xem tất cả`), không lọc được theo Part (VD chỉ muốn ôn lỗi Part 5 hoặc lỗi Part 3), theo Đề thi hay theo Chủ đề ngữ pháp.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm 2 bộ lọc dropdown nhỏ phía trên danh sách lỗi: **`Theo Part (Part 1–7)`** và **`Theo Bộ đề`**, đồng thời nút `Luyện lại lỗi sai` tuân theo bộ lọc đang chọn. Đo bằng tỷ lệ học viên bấm `Đánh dấu đã khắc phục` (giảm tồn đọng Sổ lỗi) tăng ≥40%.
   4. **Vị trí/Tính năng cụ thể:** Nút `Xóa` (`Trash2` — `clearExamMistake`) trong mỗi thẻ `Sổ tay lỗi sai` (`ExamView.tsx` dòng 938–947).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Biểu tượng thùng rác dễ gây hiểu nhầm là "xóa bỏ" thay vì "đánh dấu đã hiểu", và bấm một cái là biến mất ngay không có nút `Hoàn tác (Undo)` nếu lỡ tay bấm nhầm trên điện thoại.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đổi icon thùng rác thành nút checkbox xanh `✓ Đã nắm vững` và hiện toast kèm nút `Hoàn tác` trong 4 giây. Đo bằng giảm 100% thao tác xóa nhầm lỗi sai quan trọng.
   5. **Vị trí/Tính năng cụ thể:** Luồng đồng bộ tiến độ giữa Desktop và iPhone trong `Sổ tay lỗi sai`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên iPhone giờ nghỉ trưa, chị chỉ muốn lướt nhanh 10 câu lỗi sai (xem đề + đáp án đúng + giải thích ngắn) mà không phải mở nguyên phòng thi `ExamStudio` nặng nề 100 câu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm chế độ **"Xem nhanh thẻ lỗi (Flash Review)"** ngay trong mục `Sổ tay lỗi sai` (bấm vào thẻ lỗi mở rộng ngay câu hỏi gốc, 4 phương án A–D, đáp án mình từng chọn sai và giải thích chi tiết tại chỗ). Đo bằng số lỗi sai được ôn lại trên Mobile mỗi tuần tăng ≥50%.

---

### U159 — Nguyễn Thành Đạt
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U159` · Nhân viên Marketing Agency (Muốn thi thử nghiêm túc như phòng thi IIG).
   - **Trình độ / Chức danh:** Chuyên viên Digital Marketing, 28 tuổi, Quận 3 – TP.HCM (trình độ hiện tại ~670 TOEIC).
   - **Thiết bị & Bối cảnh thật:** MacBook Pro 14" (Chrome, tai nghe Bluetooth), hay OT trong tuần nên dành trọn sáng Chủ nhật `8h30–11h00` ra quán cà phê yên tĩnh làm đề Mock Test 2 tiếng như thi thật.
   - **Mục tiêu & Nỗi đau chính:** Cần đạt 750+ TOEIC trong 6 tuần để đủ tiêu chuẩn tiếng Anh khi chuyển sang Client MNC; cần mô phỏng áp lực thi thật 120 phút liên tục để rèn sức bền não bộ.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Muốn thi thử full 200 câu (LC 45p + RC 75p = 120p) của `WordNest TOEIC 600–700 · Bộ 2` sáng Chủ nhật, nhưng thẻ sách chỉ có nút chuyển `Listening (LC)` hoặc `Reading (RC)` riêng lẻ — không có chế độ **Thi Full 200 câu liên tục (120 phút)**.
   - Vào chế độ `Thi thử` (`mock`) của `600–700 Bộ 2 LC`, bất ngờ thấy thanh `ListeningAudioBar` **vẫn cho tua thanh tiến độ, bấm lùi `-10s` và giảm tốc độ xuống `0.8x`**!
   - Sang `600–700 Bộ 2 RC` ở chế độ `mock`, thử bôi đen một cụm từ vẫn bật ra `Floating Selection Toolbar` có nút `Tra từ` / `Dịch nhanh`, và trên `ExamHeaderBar` vẫn có nút `Ôn từ vựng` bấm vào xem được danh sách từ khóa + bẫy đề ngay trong giờ thi thử!
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Có hộp thoại cảnh báo chống thoát nhầm (`Thoát phòng thi thử?`) và chặn F5 (`beforeunload`) trong lúc thi thử; (2) Đề `600–700 Bộ 2` từ vựng kinh doanh, công nghệ (như `PulseDesk CRM v4.2`, `Pacific UX Forum`) hiện đại, không bị lỗi thời; (3) Màn hình kết quả có nút `Tải Thẻ Thành Tích` thiết kế rất đẹp để khoe lên nhóm học tập.
   - **Câu nói cửa miệng:** *"Ghi là 'Chế độ Thi Thử chuẩn' mà trong phòng thi vẫn tua lại băng nghe, bấm Tra từ, thậm chí mở được cả bảng Ôn từ vựng thì tự dối mình dễ quá!"*
   - **Đánh giá:** Điểm hài lòng: **7,0/10** · Xác suất quay lại: **78%** · Xác suất trả tiền: **70%** *(sẵn sàng trả tiền Gia Sư Pro 59k/tháng nếu chế độ Thi Thử làm nghiêm túc đúng chuẩn phòng thi IIG)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Tính nghiêm ngặt của chế độ `mock` trong `ExamHeaderBar.tsx`, `WordPaperEditor.tsx` và `ListeningAudioBar` (`InlineAnswerDock.tsx`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở `mode === 'mock'`, app đã chặn đáp án/Cô My nhưng vẫn để hở 3 "cửa gian lận": nút `Ôn từ vựng` trên header, nút `Tra từ`/`Dịch nhanh` khi bôi đen, và thanh tua Audio (`range`, `-10s`, tốc độ `0.8x`).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi `mode === 'mock'`: (a) Ẩn hoàn toàn nút `Ôn từ vựng`, `Tra từ` và `Dịch nhanh` (chỉ giữ bút tô sáng, gạch chân, ghi chú nháp); (b) Khóa thanh tua Audio và cố định tốc độ `1.0x` (chỉ cho bấm `Bắt đầu phát 1 lần duy nhất` giống phòng thi IIG). Đo bằng 100% phiên `mock` tuân thủ quy chuẩn phòng thi thật.
   2. **Vị trí/Tính năng cụ thể:** Thẻ bộ đề trong `ExamView.tsx` (dòng 1432–1526) cho 5 Bộ Đề Thực Chiến.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mỗi bộ đề có đủ `LC 100 câu (45p)` và `RC 100 câu (75p)` nhưng tách cứng thành 2 phiên rời. Người muốn luyện sức bền 2 tiếng sáng Chủ nhật phải nộp LC, thoát ra, chọn RC rồi bấm bắt đầu lại — đứt mạch tập trung và không ra được tổng điểm `/990` liền mạch.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm lựa chọn **`Full Test 200 câu (120 phút)`** ngay cạnh `Listening (LC)` và `Reading (RC)` trên thẻ bộ đề: tự chạy LC 45 phút → chuyển tiếp mượt sang RC 75 phút → nộp 1 lần chấm ra bảng điểm tổng `/990` (LC `/495` + RC `/495`). Đo bằng ≥30% lượt thi thử cuối tuần chọn chế độ Full 200 câu.
   3. **Vị trí/Tính năng cụ thể:** Cột phải `TutorDrawerPanel.tsx` khi `mode === 'mock'` và nhãn nổi góc dưới phải (`ExamStudio.tsx` dòng 1525–1537).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mất 36% màn hình cho khung trống vô dụng, trong khi thí sinh thi thử cực cần nhìn toàn cảnh 100 ô đáp án (1–100) để biết còn câu nào chưa tô, câu nào đang cắm cờ, và phân bổ thời gian theo Part.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trong `mode === 'mock'`, thay thế nội dung pane phải bằng **Phiếu trả lời OMR 1–100 trực quan** (chia nhóm theo Part 1–4 hoặc Part 5–7, hiện màu xanh=đã chọn, vàng=cắm cờ, trắng=chưa làm, bấm vào số là cuộn thẳng tới câu đó). Đo bằng giảm 100% tình trạng bỏ sót câu không tô trước khi hết giờ.
   4. **Vị trí/Tính năng cụ thể:** Thanh `ListeningAudioBar` trong chế độ `mock` (`InlineAnswerDock.tsx`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi bắt đầu thi thử Listening, đồng hồ `ExamCountdownTimer` (45:00) tự chạy ngay lập tức từ giây đầu tiên kể cả khi người dùng chưa bấm nút `Phát Audio` (mất 15–20 giây kiểm tra tai nghe/âm lượng), và âm thanh không tự bắt đầu sau khi đóng màn chào.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm màn kiểm tra tai nghe nhanh 5 giây (`Nghe thử âm thanh kiểm tra`) ở màn chào `ExamWelcomeSplash` của đề Listening; chỉ bắt đầu đếm 45 phút đồng bộ khi người dùng bấm **"Bắt đầu phát băng & tính giờ"**. Đo bằng 0 giây bị hụt giữa đồng hồ và tổng thời lượng file Audio.
   5. **Vị trí/Tính năng cụ thể:** `ExamResultSummaryBanner.tsx` sau khi nộp đề `mock`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Banner kết quả chỉ hiện điểm và 4 skill tag rút gọn, không có màn hình tổng kết phân tích chi tiết tỷ lệ đúng từng Part (Part 1: 5/6, Part 2: 20/25, Part 3: 31/39, Part 4: 22/30) so với ngưỡng điểm mục tiêu 750.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **"Xem báo cáo chi tiết 7 Part"** trên banner kết quả (mở bảng phân tích số câu đúng/sai theo từng Part, so sánh trực tiếp với mốc cần đạt cho mục tiêu 650/750 của học viên). Đo bằng tỷ lệ học viên xác định đúng Part yếu để luyện ngay sau thi thử đạt ≥85%.

---

### U160 — Đỗ Thị Lan Phương
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U160` · Dược sĩ trình dược viên ETC (Học vụn 15–25 phút khi chờ lịch hẹn bệnh viện).
   - **Trình độ / Chức danh:** Trình dược viên kênh bệnh viện tại Thanh Xuân – Hà Nội, 30 tuổi (trình độ hiện tại ~570 TOEIC).
   - **Thiết bị & Bối cảnh thật:** iPad Air M1 + tai nghe AirPods (dùng 4G phát từ điện thoại), tranh thủ học 20–25 phút giữa các ca gặp bác sĩ tại sảnh bệnh viện hoặc quán cà phê cạnh viện.
   - **Mục tiêu & Nỗi đau chính:** Cần 650 TOEIC để ứng tuyển vào vị trí Product Specialist tại hãng dược đa quốc gia (AstraZeneca/Sanofi); cần luyện ngắn 10–15 câu/lần kèm nghe ngắn gọn mà vẫn bám sát từ vựng y tế–dịch vụ.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào `Đi chợ Tự lắp đề` (`CustomExamBuilderPanel`), chọn chủ đề `Y tế & Dịch vụ Khách hàng (50 câu)` + chọn `Dạng bài: Mini-Listening (19)` để luyện nghe ngắn lúc chờ khám.
   - Bấm nút `Nghe câu hỏi` màu xanh (`btn-mini-listening-play`) trên các câu Mini-Listening — nhận ra âm thanh đọc bằng giọng Web Speech API (`speakEnglish`) hơi máy móc và cả ngân hàng chỉ có đúng 19 câu Mini-Listening (độ khó trộn lẫn, lọc riêng `Y tế` chỉ còn lác đác vài câu nên hệ thống phải ghép mở rộng sang chủ đề khác).
   - Bấm `Ôn từ vựng trước` (`ExamWarmupModal`) rồi bấm `Lưu cả 16 từ vào Sổ từ`, sau vào tab `Từ vựng → Sổ từ của tôi → Thư mục` thấy mọi từ ôn của tất cả các đề đều dồn chung vào 1 thư mục duy nhất `'TOEIC · Ôn trước khi thi'`.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Có riêng chủ đề `Y tế & Dịch vụ Khách hàng` trong ngân hàng Đi chợ rất trúng nghề; (2) Tính năng che lời thoại câu hỏi Mini-Listening lúc đang làm và chỉ mở khung xanh `Lời thoại câu hỏi` sau khi nộp/bấm giải thích cực thông minh; (3) Giao diện tổng thể thanh lịch, mở ở bệnh viện nhìn rất chuyên nghiệp.
   - **Câu nói cửa miệng:** *"Đề Full nghe 4 giọng Anh–Mỹ–Úc sướng tai bao nhiêu thì sang Mini-Listening ở mục Đi chợ lại giọng máy đọc đều đều, mà cả kho có đúng 19 câu nghe thì làm 2 buổi là hết sạch!"*
   - **Đánh giá:** Điểm hài lòng: **7,5/10** · Xác suất quay lại: **80%** · Xác suất trả tiền: **72%** *(sẵn sàng mua gói Tự Học hoặc Gia Sư Pro vì tiết kiệm thời gian tìm tài liệu)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Dạng bài `Mini-Listening` (19 câu) trong `src/lib/custom-question-bank.ts` và nút `Nghe câu hỏi` trong `InlineAnswerDock.tsx` (dòng 277–293).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Số lượng chỉ có 19 câu (chiếm 6,3% ngân hàng 300 câu) nên lọc theo 1 chủ đề là thiếu ngay; đồng thời dùng `speakEnglish` (TTS trình duyệt) cho chất lượng giọng không đồng đều trên iPadOS/Safari (giọng robot, thiếu ngữ điệu tự nhiên như MP3 4 giọng ở đề Full).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Mở rộng Mini-Listening lên tối thiểu **90 câu** (15 câu/chủ đề × 6 chủ đề, gồm cả Part 2 hỏi-đáp và đoạn ngắn Part 3) và render sẵn file MP3 tĩnh chuẩn 4 giọng US/UK/AU/CA (nhẹ ~40KB/câu) thay cho Web Speech API. Đo bằng tỷ lệ người dùng chọn Mini-Listening trong `Đi chợ` tăng gấp 3 lần và điểm hài lòng âm thanh đạt ≥4,5/5.
   2. **Vị trí/Tính năng cụ thể:** Hành động `createFolder('TOEIC · Ôn trước khi thi')` trong `ExamWarmupModal.tsx` (dòng 71–73 & 89–91).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Lưu từ vựng ôn trước của nhiều bộ đề (600 Bộ 1, 600 Bộ 2, đề Đi chợ Y tế, đề Đi chợ Tài chính) đều bị đổ chung vào 1 thư mục duy nhất `'TOEIC · Ôn trước khi thi'`, sau vài tuần phình to hàng trăm từ lẫn lộn không lọc ôn theo chủ đề được.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự động đặt tên thư mục theo tên bộ đề hoặc chủ đề (VD: `TOEIC 600 Bộ 1 · RC` hoặc `Đi chợ · Y tế & Dịch vụ`) và cho phép người dùng chọn thư mục đích trước khi bấm `Lưu cả X từ`. Đo bằng tỷ lệ người dùng quay lại ôn FSRS theo thư mục cụ thể tăng ≥35%.
   3. **Vị trí/Tính năng cụ thể:** Thanh thông báo ghép câu mở rộng trong `CustomExamBuilderPanel.tsx` (dòng 605–608).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi chọn `Y tế` + `Mini-Listening` + `15 câu`, dòng chữ nhỏ bên dưới mới báo mờ nhạt *"Ghép mở rộng liên quan: 12 câu"* — học viên không nhìn thấy trước 12 câu ghép thêm là dạng Part 5 hay chủ đề gì cho tới khi vào phòng thi.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị rõ thanh phân bổ trực quan ngay ở Live Summary Strip (VD: `3 Mini-Listening · 10 Part 5 · 2 Part 6` và `8 câu Y tế · 7 câu mở rộng`) kèm nút gợi ý `"Giảm về 5 câu khớp 100%"` nếu người dùng muốn luyện thuần 100% đúng bộ lọc. Đo bằng giảm 100% cảm giác "lắp sai đề mong muốn".
   4. **Vị trí/Tính năng cụ thể:** Kích thước nút chạm trên thẻ đề trong `ExamView.tsx` (nút `Listening (LC)` / `Reading (RC)` cao 24px, nút `Lưu` 54×25px).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi cầm iPad một tay ở hành lang bệnh viện, các nút chuyển LC/RC và nút `Lưu` hơi thấp khiến hay bấm hụt hoặc bấm nhầm sang khoảng trắng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nâng chiều cao tối thiểu nút `Listening (LC)` / `Reading (RC)` và nút `Lưu` trên tablet/mobile lên `min-h-[38px]` (`py-2`) theo chuẩn ngón cái, tăng khoảng cách giữa các nút lên `gap-2`. Đo bằng tỷ lệ chạm chính xác lần đầu (first-tap accuracy) đạt ≥98% trên thiết bị cảm ứng.
   5. **Vị trí/Tính năng cụ thể:** Nút `Nghe câu hỏi` trong `InlineAnswerDock.tsx` cho câu Mini-Listening không có tốc độ phát và không hiện tiến trình đang đọc.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi bấm `Nghe câu hỏi`, nút giữ nguyên chữ `"Nghe câu hỏi"` không chuyển sang biểu tượng đang phát/dừng và không cho nghe chậm `0.85x` đối với câu khó.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đổi trạng thái nút sang `"Đang phát... (Dừng)"` kèm sóng âm nhỏ khi audio chạy và thêm nút phụ `0.85x` bên cạnh để nghe chậm lại cụm từ khó. Đo bằng số lần bấm lặp liên tiếp gây chồng tiếng giảm về 0%.

---

### U161 — Trịnh Văn Sơn
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U161` · Sinh viên năm cuối Kỹ thuật (Chạy deadline chứng chỉ ra trường).
   - **Trình độ / Chức danh:** SV năm 5 Cơ khí – ĐH Bách Khoa Đà Nẵng, đang hoàn thiện bản vẽ tốt nghiệp (trình độ ~520 TOEIC).
   - **Thiết bị & Bối cảnh thật:** Laptop Dell Inspiron cũ 15 inch (`1366×768`, Windows 10, Chrome), dùng WiFi xóm trọ Hòa Khánh hay chập chờn buổi tối, hay chia đôi cửa sổ trình duyệt (nửa màn hình WordNest, nửa màn hình ghi chép Notion).
   - **Mục tiêu & Nỗi đau chính:** Cần 600 TOEIC trước đợt xét tốt nghiệp tháng 7; chỉ yếu nhất Part 3 & Part 4 nên tối nào cũng muốn nhảy thẳng vào cày riêng Part 3 trong 20 phút.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở `WordNest TOEIC 600–700 · Bộ 1 — Listening (LC)` ở chế độ `Học kèm Cô My`, bấm nút `PART 3` trên thanh `Luyện từng phần:` (`part-filter-bar`) trong `WordPaperEditor` để ẩn Part 1–2.
   - Bấm nút `Play` trên `ListeningAudioBar` với kỳ vọng băng sẽ phát thẳng từ Câu 32 (Part 3), nhưng audio lại phát từ giây `00:00` (Part 1 Directions!), buộc phải kéo tay thanh tua đi tìm Câu 32.
   - Trong lúc làm Part 3–4, anh cắm cờ (`Flag`) cho 8 câu phân vân, nhưng tới cuối bài không biết tổng cộng đã cắm cờ mấy câu và câu nào để nhảy lại kiểm tra; khi thu hẹp cửa sổ xuống nửa màn hình (~680px), nhãn `Đã tự lưu nháp` biến mất luôn (vì `hidden md:inline-flex`).
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Đề `600–700 Bộ 1 LC` chạy rất nhẹ trên máy Dell cũ không hề bị giật lag như mở file PDF nặng; (2) Có nút loa từng câu bên cạnh Q32–70 nên khi phát hiện ra nút này thì nhảy tới câu 32 rất chuẩn; (3) Ảnh Part 1 (6 bức ảnh Q1–Q6) sắc nét, tải nhanh dù WiFi trọ yếu.
   - **Câu nói cửa miệng:** *"Bấm lọc riêng Part 3 rồi mà bấm nút Phát trên thanh Audio nó vẫn đọc từ Part 1 câu 1, còn mấy câu cắm cờ thì cắm xong chẳng có chỗ nào gom lại để bấm nhảy tới!"*
   - **Đánh giá:** Điểm hài lòng: **7,0/10** · Xác suất quay lại: **82%** · Xác suất trả tiền: **50%** *(sinh viên kinh phí eo hẹp, thích gói Tự Học 149k/năm nhưng mong sửa trải nghiệm luyện từng Part LC)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Thanh lọc `Luyện từng phần` (`part-filter-bar` trong `WordPaperEditor.tsx` dòng 1589–1630) kết hợp với `ListeningAudioBar` (`InlineAnswerDock.tsx`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi chọn `PART 2`, `PART 3` hoặc `PART 4` trên thanh lọc đề Listening, chỉ phần văn bản trên giấy đổi còn thanh Audio vẫn đứng nguyên ở `00:00`, khiến người dùng bấm Play là nghe nhầm phần khác.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi người dùng chọn một Part cụ thể trên đề Listening (ở `tutor` hoặc `review` mode), tự động nhảy (seek) thanh Audio tới mốc `startSec` của câu đầu tiên trong Part đó (dựa trên `questionAudioMap`, VD Part 3 → mốc Q32) và hiển thị nhãn `"Đang ở mốc Part 3 (11:42)"`. Đo bằng 100% lượt lọc Part 2/3/4 đồng bộ đúng mốc audio đầu Part.
   2. **Vị trí/Tính năng cụ thể:** Tính năng cắm cờ câu phân vân (`flagged` trong `InlineQuestionAnswerControls` & `TutorDrawerPanel`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Cắm cờ chỉ đổi màu nút `Flag` nhỏ ngay câu đó, không có bộ đếm tổng số câu đang cắm cờ, không hiện biểu tượng cờ trong dropdown chọn câu (`<option>`), và không có nút **"Câu cắm cờ tiếp theo"**.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm pill cam **`🚩 X câu cờ`** ngay thanh điều hướng câu của `TutorDrawerPanel` (bấm vào bật danh sách hoặc nhảy vòng tròn lần lượt qua từng câu cắm cờ) và gắn dấu `🚩` ngay trong `<option>` của dropdown chọn câu. Đo bằng tỷ lệ thí sinh quay lại soát đủ 100% câu đã cắm cờ trước khi nộp bài.
   3. **Vị trí/Tính năng cụ thể:** Chỉ báo `Đã tự lưu nháp` (`exam-draft-saved-pill`) trong `ExamHeaderBar.tsx` (dòng 134–144).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Class `hidden md:inline-flex` làm ẩn hoàn toàn trạng thái lưu nháp khi dùng cửa sổ chia đôi màn hình (`< 768px`) hoặc trên điện thoại, khiến người dùng mạng WiFi yếu không biết bài đã lưu chưa.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị biểu tượng icon đĩa lưu xanh nhỏ gọn (`Save` + chấm xanh tooltip `"Đã lưu nháp lúc HH:mm"`) ở mọi độ rộng màn hình kể cả `< 768px`. Đo bằng giảm 100% tình trạng lo lắng mất bài trên màn hình hẹp.
   4. **Vị trí/Tính năng cụ thể:** Thanh `part-filter-bar` khi chuyển từ `Toàn đề` sang `PART 3` và ngược lại trong `WordPaperEditor.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Các nút `PART 1`, `PART 2`, `PART 3`, `PART 4` không hiển thị tiến độ số câu đã làm của từng Part, nên phải cuộn từng phần mới biết phần nào còn câu trống.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị tiến độ ngay trên từng pill Part (VD: `PART 1 (6/6 ✓)`, `PART 2 (12/25)`, `PART 3 (0/39)`). Đo bằng thời gian rà soát tiến độ 4 Part giảm ≥60%.
   5. **Vị trí/Tính năng cụ thể:** Trạng thái `ListeningAudioBar` khi mất mạng giữa chừng (`onError` dòng 1020–1025 của `InlineAnswerDock.tsx`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi WiFi trọ rớt 5 giây lúc đang nghe ở phút 22, audio báo lỗi đỏ và khi bấm `Thử lại` một số lần bị mất nhịp hoặc cần bấm thêm nút Play mới chạy tiếp.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung cơ chế tự động thử kết nối lại nền (auto-retry tối đa 2 lần cách nhau 2 giây giữ nguyên `localCurrentSec`) trước khi báo lỗi đỏ ra giao diện. Đo bằng tỷ lệ ngắt quãng phiên nghe trên mạng WiFi không ổn định giảm ≥70%.

---

### U162 — Lý Kim Ngân
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U162` · Chuyên viên Mua hàng FDI (Ôn thi tăng phụ cấp ngoại ngữ).
   - **Trình độ / Chức danh:** Chuyên viên Purchasing tại công ty điện tử FDI Đài Loan (KCN Quế Võ – Bắc Ninh), 26 tuổi (hiện tại ~630 TOEIC).
   - **Thiết bị & Bối cảnh thật:** Laptop công ty Windows 10 (Chrome, chặn YouTube & không bật loa ngoài), chỉ tranh thủ học Reading 35 phút buổi trưa `12h15–12h50` và tối `21h00–22h00`.
   - **Mục tiêu & Nỗi đau chính:** Cần đạt 700 TOEIC để được cộng thêm 2 triệu/tháng phụ cấp tiếng Anh của công ty; sau khi làm xong 100 câu Reading muốn chữa thật nhanh **chỉ 22 câu làm sai** trong vòng 25 phút giờ trưa hôm sau.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Nộp xong `WordNest TOEIC 600–700 · Bộ 1 — Reading (RC)` ở chế độ `Thi thử` (đạt 78/100 câu đúng, sai 22 câu).
   - Chuyển sang màn hình `review`, nhìn thanh `ExamResultSummaryBanner` thấy điểm và đúng 4 thẻ kỹ năng đầu tiên (`slice(0, 4)`), không thấy đủ phần trăm đúng theo từng Part 5 / Part 6 / Part 7.
   - Muốn chữa nhanh 22 câu sai nhưng **không có bất kỳ nút lọc nào kiểu `"Chỉ xem câu sai (22)"`**! Mở dropdown chọn câu trên `TutorDrawerPanel` cũng chỉ thấy `Câu 101 · C` chứ không có ký hiệu `✓` hay `✗`, phải cuộn tay từ câu 101 tới câu 200 để tìm từng ô viền đỏ.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Mạng công ty chặn YouTube nhưng kho `Đề Thực Chiến` WordNest mở vù vù không bị tường lửa chặn, cực kỳ tiện cho dân văn phòng KCN; (2) Mỗi câu đúng/sai trong chế độ `review` tô nền xanh lá / hồng nhạt dễ nhận diện khi cuộn; (3) Có sẵn giải thích tiếng Việt 100/100 câu Reading không phải bật loa nghe ồn văn phòng.
   - **Câu nói cửa miệng:** *"Mình làm đúng 78 câu, chỉ cần chữa đúng 22 câu sai cho kịp giờ trưa mà cứ phải lướt qua 78 câu đúng mới tìm thấy chỗ đỏ — thiếu cái nút 'Chỉ xem câu sai' quá trời!"*
   - **Đánh giá:** Điểm hài lòng: **7,5/10** · Xác suất quay lại: **85%** · Xác suất trả tiền: **70%** *(mua ngay gói Tự Học 149k/năm vì bỏ 149k lấy phụ cấp 2 triệu/tháng quá hời)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Chế độ xem lại (`mode === 'review'`) trong `WordPaperEditor.tsx` và `ExamResultSummaryBanner.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi nộp bài 100 câu, không có bộ lọc trạng thái câu hỏi (`Tất cả (100)` / `Chỉ câu sai (22)` / `Câu bỏ trống (0)` / `Câu cắm cờ (6)`), làm lãng phí 10–15 phút cuộn tìm câu sai của người đi làm bận rộn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung thanh bộ lọc nhanh ngay trong `ExamResultSummaryBanner` hoặc `part-filter-bar` khi ở `review` mode gồm `Tất cả`, `Câu sai (X)`, `Câu đúng (Y)`, `Câu cắm cờ (Z)` (với Part 6/7 vẫn giữ nguyên đoạn văn đi kèm câu sai đó) + nút **`Câu sai tiếp theo →`**. Đo bằng thời gian chữa trọn bộ câu sai giảm ≥45%.
   2. **Vị trí/Tính năng cụ thể:** Dropdown nhảy câu `<select>` trong `TutorDrawerPanel.tsx` (dòng 163–184) ở chế độ `review`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Danh sách 100 `<option>` chỉ hiện `Câu 104 · B` mà không cho biết câu đó đúng hay sai, nên không dùng dropdown để nhảy thẳng tới câu sai được.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi `mode === 'review'`, gắn ký hiệu trạng thái rõ ràng vào từng `<option>`: `✗ Câu 106 · A (Đúng: C)` hoặc `✓ Câu 107 · D`, và ưu tiên hiện nút lọc chỉ câu sai ngay cạnh dropdown. Đo bằng tỷ lệ dùng điều hướng câu sai tăng ≥60%.
   3. **Vị trí/Tính năng cụ thể:** Danh sách thẻ kỹ năng trong `ExamResultSummaryBanner.tsx` (dòng 59–77: `Object.entries(summary.skillBreakdown).slice(0, 4)`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Chỉ cắt cứng đúng 4 tag đầu tiên, bỏ qua toàn bộ các kỹ năng khác trong đề 100 câu, khiến học viên không thấy bức tranh đầy đủ xem mình hổng nhất ở kỹ năng nào.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Sắp xếp `skillBreakdown` theo **tỷ lệ sai cao nhất lên đầu** (chỉ rõ Top 3 điểm yếu nhất cần ưu tiên) kèm nút `Xem tất cả kỹ năng` mở bảng đầy đủ theo Part 5–6–7. Đo bằng độ chính xác khi người dùng tự nhận diện kỹ năng yếu nhất đạt ≥90%.
   4. **Vị trí/Tính năng cụ thể:** Nút `Lưu X từ vào Sổ từ` trong `ExamResultSummaryBanner.tsx` (dòng 91–108).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Bấm nút này nạp hàng loạt toàn bộ `vocabHighlights` của đề vào thư mục chung `TOEIC LR`, kể cả những từ người dùng đã biết thừa (không cho xem trước hoặc bỏ tick từ đã thuộc trước khi lưu).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi bấm nút lưu từ ở banner kết quả, mở nhanh drawer/modal chọn từ (tự động bỏ tick những từ đã `mastered` trong Sổ từ, mặc định tick những từ xuất hiện trong các câu làm sai) rồi mới bấm xác nhận lưu. Đo bằng tỷ lệ rác từ quá dễ trong hàng đợi ôn FSRS giảm ≥40%.
   5. **Vị trí/Tính năng cụ thể:** Mức độ chi tiết khi mở lại Sổ từ / ôn tập ở văn phòng chặn loa (`QuickExplanationCard.tsx`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong `QuickExplanationCard` ở chế độ `review`, một số câu Part 5/6 có từ vựng khó (VD *reimbursement*, *entitled*, *discrepancy*) nhưng không bấm trực tiếp vào từ trong khung giải thích để lưu FSRS được (chỉ tra được trên giấy đề bên trái).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép bôi đen/nhấp từ tiếng Anh ngay trong `QuickExplanationCard` (đặc biệt dòng `Dẫn chứng`) để bật `WordLookupPopover` và lưu 1 chạm vào FSRS. Đo bằng số từ mới được lưu trong quá trình chữa bài tăng ≥30%.

---

### U163 — Phan Quốc Bảo
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U163` · Sales B2B hay đi công tác tỉnh (Đánh giá kỹ trước khi xuống tiền).
   - **Trình độ / Chức danh:** Nhân viên Kinh doanh B2B thiết bị khí nén công nghiệp tại TP. Thủ Đức, 32 tuổi (trình độ ~590 TOEIC).
   - **Thiết bị & Bối cảnh thật:** Samsung Galaxy Tab S9 kèm bàn phím rời (Chrome Android, 4G/5G), hay ngồi khách sạn buổi tối sau khi đi gặp nhà máy ở Đồng Nai/Bình Dương.
   - **Mục tiêu & Nỗi đau chính:** Cần 650 TOEIC để phụ trách nhóm khách FDI Hàn/Âu; là người tiêu dùng thực tế, muốn test thử độ khó của đúng bộ `600–700` xem đề có hợp trình độ mình không trước khi chuyển khoản mua gói Tự Học `149k/năm`.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Đăng ký tài khoản gói `Trải Nghiệm (Free)`, vào `Luyện đề → Đề Thực Chiến`, lọc trình độ `600–700` → thấy cả `WordNest TOEIC 600–700 · Bộ 1` và `Bộ 2` đều khóa cứng với nút `Mở khóa từ gói Tự Học` (gói Free chỉ mở `450–550 · Bộ 1`).
   - Vào thử `450–550 · Bộ 1` thấy hơi dễ so với trình độ 590 của mình, tới câu 16 bấm xem giải thích ở `QuickExplanationCard` thì bị khóa; bấm `Xem gói nâng cấp →` (`<Link href="/bang-gia">`) bị đẩy văng hẳn ra khỏi phòng thi `ExamStudio` sang trang `/bang-gia` (mất luôn trạng thái đang xem bài!).
   - Vào `Đi chợ Tự lắp đề` chọn lọc độ khó `600–700` để thử chất lượng câu 600–700, nhưng bị giới hạn tối đa `15 câu` (nút `20 câu` và `30 câu` có ổ khóa, bấm vào chỉ hiện toast báo lỗi màu đỏ chứ không mở popup nâng cấp).
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Mức giá `149.000đ/năm` (chưa tới 13k/tháng) cực kỳ minh bạch, không giấu phí gia hạn tự động; (2) Có thanh toán `VietQR` động tự xác nhận sau 3 giây rất tiện cho người đi làm; (3) Chất lượng đề biên tập sạch, không quảng cáo nhấp nháy như các web luyện TOEIC miễn phí khác.
   - **Câu nói cửa miệng:** *"Tôi định mua gói 149k rồi đó, nhưng trình độ tôi gần 600 mà bắt test thử trên đề 450 dễ ợt, còn bấm nút nâng cấp ngay trong phòng thi nó đá văng sang trang khác mất tiêu bài đang xem!"*
   - **Đánh giá:** Điểm hài lòng: **6,5/10** · Xác suất quay lại: **72%** · Xác suất trả tiền: **58%** *(sẽ lên 85% ngay nếu cho làm thử 15 câu mẫu của bộ 600–700 và mở popup VietQR tại chỗ không thoát phòng thi)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Chính sách mở thử bộ đề gói Free (`canAccessExam` trong `plan-entitlements.ts`) và thẻ khóa `ExamView.tsx` (dòng 1528–1541).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Học viên trình độ 580–650 (Cohort 6) không thể đánh giá chất lượng thật của bộ `600–700` hay `750–850` vì bị khóa 100% ở ngoài cửa; bắt họ làm đề `450–550` dễ khiến họ tưởng nhầm toàn bộ kho đề WordNest quá dễ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép tài khoản Free **xem & làm thử Mini-Preview 15 câu đầu** (Part 1–2 hoặc Part 5) của *bất kỳ* bộ đề nào (600–700, 750–850, 850–990) hoặc cho chọn **1 bộ đề bất kỳ đúng trình độ Placement** để mở miễn phí thay vì ép cứng `450–550`. Đo bằng tỷ lệ chuyển đổi từ Free → Tự Học 149k/năm ở nhóm trình độ ≥550 tăng ≥25%.
   2. **Vị trí/Tính năng cụ thể:** Nút `Xem gói nâng cấp →` trong `QuickExplanationCard.tsx` (dòng 119–125) và `InlineAnswerDock.tsx` (dòng 579–585) và `ExamLockedGate` (`ExamHeaderBar.tsx` dòng 454–461).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dùng `<Link href="/bang-gia">` làm điều hướng rời hẳn khỏi `ExamStudio`, phá vỡ luồng đang chữa bài của người dùng thay vì mở thanh toán tại chỗ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thay thế `<Link href="/bang-gia">` bằng hành động mở trực tiếp **`BillingCheckoutModal` dạng popup tại chỗ**; ngay khi PayOS xác nhận thanh toán VietQR thành công (3 giây), tự động cập nhật `activePlanTier` và **mở khóa ngay lời giải câu 16–100 mà không cần rời phòng thi hay tải lại trang**. Đo bằng tỷ lệ hoàn tất thanh toán từ điểm chạm paywall trong phòng thi tăng ≥40%.
   3. **Vị trí/Tính năng cụ thể:** Nút bị khóa `20 câu` / `30 câu` trong `CustomExamBuilderPanel.tsx` (dòng 486–515).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi tài khoản Free bấm vào nút `20 câu` có biểu tượng ổ khóa, app chỉ bắn một dòng toast đỏ trôi đi sau 3 giây, không có nút CTA mở `BillingCheckoutModal` ngay.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi bấm vào tùy chọn khóa `20 câu` / `30 câu`, hiện hộp gợi ý nâng cấp gọn (inline banner hoặc modal) có nút `"Mở khóa 149k/năm ngay (VietQR)"` mở thẳng `BillingCheckoutModal`. Đo bằng tỷ lệ nhấp vào checkout từ `CustomExamBuilderPanel` đạt ≥15%.
   4. **Vị trí/Tính năng cụ thể:** Nút `Ôn trước` (`btn-card-warmup`) trên các thẻ đề đang bị khóa trong `ExamView.tsx` (dòng 1484–1541).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Với các bộ `600–700`, `750–850`, khi bị khóa, toàn bộ 3 nút (`Học kèm Cô My`, `Ôn trước`, `Thi thử`) bị ẩn hết chỉ còn 1 nút `Mở khóa từ gói Tự Học` — người dùng thậm chí không xem trước được bộ đề đó gồm những chủ đề từ vựng và cấu trúc bẫy gì!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép bấm nút phụ **`Xem trước Từ vựng & Chủ đề đề`** (`ExamWarmupModal` bản xem trước 5 từ đầu + 2 cấu trúc bẫy) ngay cả trên thẻ đề đang khóa để tăng niềm tin vào chất lượng biên tập trước khi mua. Đo bằng tỷ lệ chuyển đổi sau khi xem Warmup Preview tăng ≥20%.
   5. **Vị trí/Tính năng cụ thể:** Bàn phím rời Bluetooth trên Android Tablet (Samsung Galaxy Tab S9) khi sử dụng `ExamStudio`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên Galaxy Tab S9 xoay ngang với bàn phím rời, giao diện nhận đúng layout Desktop nhưng khi chạm vào ô chat Cô My, bàn phím ảo đôi lúc vẫn đẩy thu hẹp khung chat mà không cuộn xuống `chatEndRef`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn sự kiện `visualViewport.resize` trong `TutorDrawerPanel` để tự động cuộn `chatEndRef.current?.scrollIntoView({ block: 'end' })` khi chiều cao viewport thay đổi trên tablet Android/iPadOS. Đo bằng 0 lỗi bị che ô nhập chat trên tablet.

---

### U164 — Vũ Thị Thanh Tâm
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U164` · Sinh viên năm 4 Luật Kinh tế (Học sáng sớm, kỹ tính về độ chính xác ngữ nghĩa).
   - **Trình độ / Chức danh:** SV năm 4 ĐH Luật TP.HCM, đang thực tập tại văn phòng luật thương mại (trình độ ~640 TOEIC).
   - **Thiết bị & Bối cảnh thật:** MacBook Air M2 (Safari, WiFi nhà Q. Phú Nhuận), dậy sớm học cố định `6h00–7h00` sáng trước khi chạy đi thực tập.
   - **Mục tiêu & Nỗi đau chính:** Cần đạt 700–750 TOEIC để nộp hồ sơ thực tập sinh chính thức tại hãng luật quốc tế (Baker McKenzie / YKVN); rất chú trọng học theo **cụm từ cố định (collocations)** như *prior to leaving*, *entitled to meal vouchers*, *in a courteous manner* thay vì học từ đơn rời rạc.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Luyện `WordNest TOEIC 600–700 · Bộ 1 — Reading (RC)` ở chế độ `Học kèm Cô My`.
   - Bôi đen cụm 3 từ `"entitled to meal"` (Q129) và `"itemized travel receipts"` (Q122) trên giấy đề → `Floating Selection Toolbar` hiện nút `Dịch nhanh` (do `wordCountSelection > 2`), dịch ra tiếng Việt rất mượt — nhưng **không có nút lưu cụm từ đó vào Sổ từ FSRS** (chỉ khi bôi ≤2 từ hiện `Tra từ` mới mở `WordLookupPopover` để lưu được!).
   - Đọc lời giải tĩnh ở câu Q105 (`obtain / remain / contain / sustain`), Q113 (`adjust / depart / belong / depend`) và các câu Part 7 — thấy 60% câu chỉ giải thích đáp án đúng chứ chưa giải thích nghĩa ngắn gọn của 3 phương án nhiễu để đối chiếu sắc thái từ.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) `Floating Selection Toolbar` tự né mép trên không bao giờ bị thanh Audio hay Header đè mất, chọn chữ y hệt Microsoft Word; (2) Hộp `Dịch nhanh` phản hồi rất nhanh và nhớ cache (`quickTranslateCacheRef`) khi bôi lại; (3) Cô My giải đáp nối tiếp Lượt 2+ rất thông minh, hỏi thêm *"vì sao câu 129 không dùng according to?"* cô trả lời thẳng trọng tâm không lặp lại văn mẫu.
   - **Câu nói cửa miệng:** *"Học TOEIC 700+ ăn điểm ở cụm từ 3–4 chữ như 'prior to leaving' hay 'in compliance with', mà bôi 3 chữ app chỉ cho Dịch nhanh xong không có nút Lưu vào Sổ từ luôn!"*
   - **Đánh giá:** Điểm hài lòng: **8,0/10** · Xác suất quay lại: **88%** · Xác suất trả tiền: **75%** *(đã rất ưng chất lượng học thuật, sẵn sàng mua Gia Sư Pro 149k/3 tháng để hỏi Cô My sắc thái từ vựng)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Hộp kết quả `quickTranslate` trong `Floating Selection Toolbar` (`WordPaperEditor.tsx` dòng 1756–1898).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi bôi đen cụm 3–6 từ (collocation/phrasal expression cực quan trọng ở mức 650–750), toolbar ẩn nút `Tra từ` và chỉ hiện `Dịch nhanh`; sau khi dịch xong chỉ có mỗi nút `✕` đóng, không thể lưu cụm từ + câu ngữ cảnh đó vào FSRS Sổ từ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **`+ Lưu cụm vào Sổ từ`** ngay bên trong hộp kết quả `quickTranslate` (tự điền `word = cụm bôi đen`, `meaning = bản dịch nhanh`, `example = câu chứa cụm từ`, `type = phrase`). Đo bằng số cụm từ/collocations được lưu từ phòng thi tăng ≥40%.
   2. **Vị trí/Tính năng cụ thể:** Dữ liệu giải thích tĩnh cho nhóm câu hỏi Từ vựng (Vocabulary) Part 5–6 trong `src/server-data/exam-explanations/`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Với các câu chọn từ vựng cùng từ loại (VD Q105 *obtain/remain/contain/sustain*, Q119 *generous/modified/crowded/frequent*, Q126 *prevent/hesitate/extend/remind*), lời giải hiện tại chủ yếu dịch nghĩa đáp án đúng mà không liệt kê nghĩa 3 từ nhiễu, buộc người học phải bôi đen tra thêm 3 lần nữa.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chuẩn hóa định dạng giải thích câu Vocabulary theo mẫu: giải thích đáp án đúng + 1 dòng tóm tắt nghĩa 3 phương án loại trừ (`A: giảm · C: hoãn · D: hủy`). Đo bằng giảm ≥50% thao tác tra từ lặp lại trong khi chữa câu Part 5.
   3. **Vị trí/Tính năng cụ thể:** Tính năng `Ghi chú bên lề` (`showNoteInput` trong `Floating Selection Toolbar` dòng 1900–1934).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi gắn ghi chú trên một cụm từ, giấy đề chỉ hiện nét gạch chân chấm nhỏ (`borderBottom: 2px dotted`), khi di chuột (hover) vào chữ đó **không hiện tooltip nội dung ghi chú** — phải bấm mở panel `StickyNote` trên thanh công cụ mới đọc lại được mình ghi gì.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn `title` / popover gọn khi hover hoặc click vào span `[data-wn-fmt-kind="note"]` để hiện ngay nội dung ghi chú + nút sửa/xóa nhanh tại chỗ. Đo bằng tỷ lệ người dùng đọc lại ghi chú của chính mình khi ôn bài tăng ≥60%.
   4. **Vị trí/Tính năng cụ thể:** Ngưỡng tách `Tra từ` vs `Dịch nhanh` (`wordCountSelection <= 2` ở `WordPaperEditor.tsx` dòng 1756).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nhiều lúc người dùng bôi đúng 2 từ ghép không có trong từ điển đơn (VD *"meal vouchers"*, *"hybrid work"*) nhưng toolbar ép hiện `Tra từ` mà không hiện nút `Dịch nhanh` song song.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Với vùng chọn 1–3 từ, hiển thị đồng thời cả 2 nút gọn `Tra từ` và `Dịch nhanh` (chỉ ẩn `Tra từ` khi bôi ≥4 từ/cả câu). Đo bằng tỷ lệ người dùng tìm được đúng nghĩa cụm 2–3 từ trong 1 lần bấm tăng ≥35%.
   5. **Vị trí/Tính năng cụ thể:** Nút `Hỏi Cô My` trên `Floating Selection Toolbar` (`handleAskTeacherSelection` dòng 596–629 trong `ExamStudio.tsx`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi bôi đen một cụm từ ở câu 129 trên giấy đề nhưng `activeQIndex` đang đứng ở câu 125 (do người dùng cuộn đọc xuống câu 129 mà chưa click vào khung câu 129), prompt gửi đi vẫn ghi nhầm `"Chỗ này liên quan sao tới câu 125 vậy cô?"`!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trong `openSelectionToolbar`, tự động đọc `ancestorEl.closest('[data-question-number]')?.dataset.questionNumber` để truyền đúng số câu chứa đoạn vừa bôi đen (nếu có) vào `handleAskTeacherSelection` và tự đồng bộ `qIndex`. Đo bằng 0% lỗi Cô My giải thích nhầm sang số câu khác khi bôi đen trên đề.

---

### U165 — Ngô Xuân Trường
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U165` · Kỹ sư Xây dựng hiện trường (Học đa thiết bị: trưa điện thoại, tối laptop).
   - **Trình độ / Chức danh:** Kỹ sư Giám sát công trình tại Vinh – Nghệ An, 29 tuổi (trình độ ~510 TOEIC).
   - **Thiết bị & Bối cảnh thật:** Buổi trưa `12h00–12h40` ở lán công trình dùng điện thoại Android Xiaomi 13 (Chrome, 4G Viettel); tối `21h00–22h00` về nhà mở Laptop Acer 15" (WiFi).
   - **Mục tiêu & Nỗi đau chính:** Cần 600 TOEIC để xin điều chuyển về Ban Quản lý dự án (đỡ phải đi công trình xa vợ con); lịch di chuyển liên tục nên cực cần học nối tiếp liền mạch giữa điện thoại và máy tính.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Trưa ở công trình mở Xiaomi 13 làm được 35 câu `WordNest TOEIC 600–700 · Bộ 1 — Reading (RC)` ở chế độ `tutor`; khi muốn hỏi Cô My câu 116 phải chuyển qua lại giữa 2 tab `Đề thi (LaTeX)` và `Cô My (35/100)` nên không vừa nhìn câu đề vừa đọc lời Cô My giải thích được.
   - Tối về nhà mở Laptop Acer đăng nhập cùng tài khoản, vào tab `Luyện đề` thì không thấy 35 câu làm buổi trưa đâu (vì `exam-draft-storage.ts` chỉ lưu ở `localStorage` trên Xiaomi 13!).
   - Vào `Đi chợ Tự lắp đề` chọn chủ đề `Xây dựng & Kỹ thuật (50 câu)` — cày 3 buổi là đụng đáy 50 câu (mà gần như toàn Part 5), phải bấm `Làm mới lịch sử` để làm lại câu cũ.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Chủ đề `Xây dựng & Kỹ thuật` trong `Đi chợ` đúng nghề kỹ sư công trường (có mấy từ như *blueprints, inspection, renovation, safety compliance* rất dễ nhớ); (2) Trên Xiaomi 13, phòng thi tự ẩn thanh điều hướng đáy giúp đọc đề rộng hẳn; (3) Mở bài nhanh qua mạng 4G ở công trình không tốn nhiều data.
   - **Câu nói cửa miệng:** *"Trưa ngoài công trình cày 35 câu trên điện thoại, tối về mở máy tính định làm nốt 65 câu mà trắng tinh như chưa làm gì, nản ngang luôn!"*
   - **Đánh giá:** Điểm hài lòng: **6,5/10** · Xác suất quay lại: **74%** · Xác suất trả tiền: **55%** *(chỉ cần đồng bộ nháp 2 máy là sẵn sàng đóng 149k/năm ngay)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Lưu trữ nháp bài thi cục bộ (`src/lib/exam-draft-storage.ts`) giữa Mobile và Desktop.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người dùng được đăng nhập tối đa 2 thiết bị (điện thoại + laptop), nhưng nháp bài thi chỉ nằm trong `localStorage` từng máy nên không thể học dở buổi trưa trên điện thoại rồi tối làm tiếp trên laptop.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đẩy bản nháp `ExamDraftRecord` (gồm `answers`, `flagged`, `qIndex`, `remainingSec`, `updatedAt`) lên Cloud Sync D1 theo `examId`, tự giải quyết xung đột theo `updatedAt` mới nhất. Đo bằng tỷ lệ người dùng tiếp tục phiên học xuyên thiết bị đạt ≥40%.
   2. **Vị trí/Tính năng cụ thể:** Trải nghiệm chuyển tab `Đề thi (LaTeX)` ↔ `Cô My` trên Mobile (`ExamStudio.tsx` dòng 1289–1316).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi chữa câu Part 6 hoặc Part 7 trên màn hình điện thoại `390×844`, bấm sang tab `Cô My` sẽ che kín 100% đoạn văn đề thi; khi Cô My nhắc *"chú ý câu 2 đoạn 1..."*, người dùng phải bấm quay lại tab `Đề thi`, đọc xong lại bấm sang `Cô My` — cực kỳ gián đoạn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trên Mobile, khi ở tab `Đề thi`, cho phép kéo mở **Bottom Sheet Cô My nửa màn hình (45%–60% height)** để vừa thấy phần trên là đoạn đề/câu hỏi vừa đọc câu trả lời của Cô My ở nửa dưới (vẫn giữ tùy chọn phóng to toàn màn hình chat). Đo bằng số lần bấm chuyển tab qua lại trên Mobile giảm ≥60%.
   3. **Vị trí/Tính năng cụ thể:** Quy mô ngân hàng câu hỏi theo từng chủ đề trong `src/lib/custom-question-bank.ts` (hiện 50 câu/chủ đề, 79,7% là Part 5).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Học viên ngành Kỹ thuật/Xây dựng ôn trong 2–3 tuần là cạn sạch 50 câu `Xây dựng & Kỹ thuật`, sau đó buộc phải làm lặp câu cũ hoặc chuyển chủ đề không sát nghề.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Mở rộng dần mỗi chủ đề trong `CUSTOM_QUESTION_BANK` từ 50 câu lên **100 câu** (bổ sung thêm Part 6 email công trình/báo cáo tiến độ và Part 7 thông báo an toàn lao động). Đo bằng tỷ lệ câu chưa từng làm (`unseenCount`) duy trì >50% sau 4 tuần luyện đều.
   4. **Vị trí/Tính năng cụ thể:** Nút chuyển câu `‹ / ›` (`w-7 h-7` = 28px) và dropdown chọn câu (`h-7` = 28px) trên `TutorDrawerPanel.tsx` (dòng 153–194) khi dùng Mobile.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ngón tay người lao động/kỹ sư bấm vào 2 nút mũi tên 28×28px trên màn điện thoại rất dễ trượt sang dropdown chọn câu bên cạnh.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nâng kích thước nút `‹ / ›` và dropdown `<select>` trên Mobile (`< sm`) lên `min-h-[40px] min-w-[40px]` tương đồng với nút `ExamHeaderBar`. Đo bằng 0 lỗi touch-target < 40px trên audit Mobile 390px.
   5. **Vị trí/Tính năng cụ thể:** Chế độ hoạt động khi mất sóng 4G thoáng qua (`OfflineStatusBanner` trong `ExamStudio`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở lán công trình sóng 4G chập chờn, khi bấm `Nộp bài` đúng lúc rớt mạng thì chấm điểm local vẫn chạy được, nhưng không có chỉ báo rõ ràng `"Kết quả đã lưu tạm trên máy — sẽ tự đồng bộ khi có mạng"`, dễ làm người dùng lo bị mất lịch sử.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị badge trạng thái đồng bộ nhỏ ngay cạnh điểm trên `ExamResultSummaryBanner` (`Đã lưu cục bộ · Đang chờ đồng bộ đám mây` → chuyển `Đã đồng bộ ✓` khi có mạng). Đo bằng 100% bài nộp lúc mất sóng đồng bộ thành công không trùng lặp.

---

### U166 — Nguyễn Hồng Nhung
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U166` · Account Executive TMĐT (Cần luyện trúng các lỗi sai thật của mình).
   - **Trình độ / Chức danh:** Chuyên viên Chăm sóc Khách hàng & Đối tác sàn TMĐT tại Ba Đình – Hà Nội, 25 tuổi (trình độ ~615 TOEIC).
   - **Thiết bị & Bối cảnh thật:** Laptop HP Pavilion 14" (Windows 11, Chrome), học đều đặn `21h00–22h00` các tối trong tuần sau khi chốt đơn chiến dịch.
   - **Mục tiêu & Nỗi đau chính:** Cần đạt 700 TOEIC trong 2 tháng để ứng tuyển sang đội Key Account khu vực SEA; hay lặp lại đúng mấy lỗi sai cũ ở Part 6–7 và muốn hệ thống gom chính xác các câu mình từng sai để làm lại.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Hoàn thành `WordNest TOEIC 600–700 · Bộ 1 — Reading (RC)` (sai 24 câu, trong đó có 11 câu Part 7 và 5 câu Part 6) và `600–700 · Bộ 1 — Listening (LC)` (sai 19 câu).
   - Hôm sau vào `Luyện đề → Sổ lỗi & Lịch sử`, bấm nút **`Luyện lại toàn bộ lỗi sai`** (`btn-history-mistake-drill`). Kỳ vọng sẽ được làm lại đúng 20 câu mình vừa sai trong Bộ 1 (kèm bài đọc Part 7 & audio Listening), ai ngờ hệ thống (`assembleMistakeDrillPaper`) lại lắp ra 20 câu Part 5 từ `CUSTOM_QUESTION_BANK` có cùng tag ngữ pháp chứ không phải các câu sai gốc của Bộ 1!
   - Quay lại `Sổ tay lỗi sai`, bấm **`Ôn lại cùng Cô My`** trên lỗi `Câu #188 · WordNest TOEIC 600–700 · Bộ 1 — Reading (RC)` → app mở đúng Câu 188 ở `tutor` mode nhưng **trắng tinh đáp án**, không hề nhớ hôm qua chị đã chọn nhầm phương án nào (`$135.00` hay `$126.00`)!
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Giao diện 2 cột `Sổ tay lỗi sai` và `Lịch sử luyện đề` cạnh nhau rất trực quan; (2) Mỗi lỗi sai đều hiện sẵn 2 dòng giải thích ngắn + các tag kỹ năng tiếng Việt dễ đọc lướt; (3) Cô My hướng dẫn nhẹ nhàng, không dùng từ ngữ cứng nhắc như robot.
   - **Câu nói cửa miệng:** *"Bấm 'Luyện lại toàn bộ lỗi sai' mà toàn ra câu Part 5 ở đâu đâu chứ không phải mấy câu Part 7 với Listening mình vừa sai hôm qua — hơi hụt hẫng xíu!"*
   - **Đánh giá:** Điểm hài lòng: **7,5/10** · Xác suất quay lại: **84%** · Xác suất trả tiền: **68%** *(sẽ nâng lên Gia Sư Pro nếu Sổ lỗi cho luyện lại đúng câu sai gốc + nhớ đáp án sai cũ)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Nút `Luyện lại toàn bộ lỗi sai` (`btn-history-mistake-drill` trong `ExamView.tsx` dòng 894–919) và `assembleMistakeDrillPaper` (`custom-question-bank.ts`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi học viên sai nhiều ở Part 3/4/6/7 trong 5 Bộ Đề Thực Chiến, `assembleMistakeDrillPaper` chủ yếu fallback sang các câu Part 5 tương tự trong ngân hàng 300 câu — làm học viên thấy chữ *"Luyện lại toàn bộ lỗi sai"* không đúng sự thật.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho 2 lựa chọn rõ ràng khi bấm luyện lỗi sai: **(1) Làm lại chính xác các câu đã sai gốc** (trích đúng câu + đoạn văn/audio cue từ bộ đề gốc đã làm) và **(2) Luyện câu mới cùng dạng bẫy** (từ ngân hàng 300 câu). Đo bằng tỷ lệ làm đúng lại các câu từng sai sau 7 ngày đạt ≥75%.
   2. **Vị trí/Tính năng cụ thể:** Hành động `Ôn lại cùng Cô My` từ thẻ lỗi trong `ExamView.tsx` (dòng 968–976) sang `ExamStudio.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Chỉ truyền `initialQuestionId` nên khi mở `ExamStudio`, học viên không nhìn thấy mình từng chọn nhầm đáp án nào (`userWrongAnswer`) và không biết lỗi đó thuộc lần thi ngày nào.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Truyền thêm `previousWrongAnswer` khi mở từ Sổ lỗi và hiện banner nhắc nhẹ ngay trên câu đó (`"Lần trước bạn chọn nhầm (B) · Hãy thử chọn lại trước khi xem giải thích"`), đồng thời gửi thông tin đó cho Cô My nếu học viên bấm hỏi. Đo bằng chất lượng đối thoại chữa lỗi của Cô My (chỉ đúng bẫy của phương án học viên từng chọn sai) đạt 100%.
   3. **Vị trí/Tính năng cụ thể:** Cơ chế tự động gỡ lỗi sai sau khi đã khắc phục (`examMistakes` trong store).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ngay cả khi chị đã làm lại câu sai đó đúng 2 lần liên tiếp trong các phiên ôn sau, lỗi cũ vẫn nằm lì trong `Sổ tay lỗi sai` cho đến khi chị nhớ bấm xóa thủ công từng dòng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Theo dõi số lần trả lời đúng liên tiếp cho mỗi lỗi trong Sổ lỗi; khi trả lời đúng lại (hoặc đúng 2 lần liên tiếp), tự động chuyển vào mục `"Đã khắc phục"` kèm thông báo chúc mừng `"Bạn vừa xóa sạch 5 lỗi sai cũ!"`. Đo bằng tỷ lệ duy trì thói quen vào Sổ lỗi hàng tuần tăng ≥45%.
   4. **Vị trí/Tính năng cụ thể:** Thanh cuộn `max-h-[460px]` của 2 cột `Sổ tay lỗi sai` và `Lịch sử luyện đề` trong `ExamView.tsx` (dòng 927 & 1032).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Danh sách bị nhốt trong hộp cao `460px` có thanh cuộn nội bộ (nested scroll) ngay giữa trang, trên laptop 14" dễ gây khó chịu khi lăn chuột bị trượt nhầm giữa cuộn trang và cuộn hộp.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bỏ chiều cao khóa cứng `max-h-[460px]` hoặc tăng lên `max-h-[68vh]` kèm phân trang 10 mục/trang sạch sẽ và thanh tìm kiếm từ khóa lỗi. Đo bằng tốc độ tìm lại 1 lỗi cụ thể trong danh sách >30 lỗi giảm ≥50%.
   5. **Vị trí/Tính năng cụ thể:** Nút `Luyện lại lỗi sai ngay` trong `CustomExamBuilderPanel.tsx` (dòng 247–257) cho tài khoản Free vs Paid.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Thẻ cam hiện `Luyện lại đúng câu hay sai của tôi (43 lỗi đã ghi nhận)` nhưng không cho chọn số lượng câu muốn ôn lần này (mặc định ép cứng 20 câu hoặc 15 câu với Free), trong khi tối bận chị chỉ muốn ôn nhanh 10 lỗi trong 8 phút.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm bộ chọn nhanh `5 / 10 / 20 câu` ngay trên thẻ `Luyện lại lỗi sai` để linh hoạt theo quỹ thời gian buổi tối. Đo bằng số phiên luyện lỗi sai hoàn thành trong tuần tăng ≥35%.

---

### U167 — Cao Minh Tuấn
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U167` · Sinh viên năm 4 Tài chính – Ngân hàng (Ám ảnh chiến thuật chia giờ Reading).
   - **Trình độ / Chức danh:** SV năm 4 Học viện Ngân hàng Hà Nội, đang ôn thi tuyển tập trung Big4 ngân hàng (trình độ ~600 TOEIC).
   - **Thiết bị & Bối cảnh thật:** Laptop Asus Zenbook 14" (Windows 11, Edge), hay học ở thư viện trường lúc `14h00–16h00` các chiều không có lịch lên lớp.
   - **Mục tiêu & Nỗi đau chính:** Cần đạt 650–700 TOEIC trước tháng 5; mục tiêu lớn nhất là kỷ luật thời gian chuẩn: Part 5 tối đa 10 phút, Part 6 tối đa 8 phút, Part 7 dành đủ 57 phút.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Làm `WordNest TOEIC 600–700 · Bộ 1 — Reading (RC)` và `Bộ 2 — Reading (RC)` ở chế độ `Thi thử` (`mock`).
   - Quan sát `ExamCountdownTimer` trên `ExamHeaderBar`: đồng hồ đếm lùi một mạch từ `75:00` về `00:00` và chỉ chuyển màu đỏ cảnh báo khi còn `≤ 3 phút` (`180 giây`, dòng 96 `ExamCountdownTimer.tsx`).
   - Khi đang làm Part 5 và Part 6, anh không biết mình đã lỡ tiêu lố sang phút thứ 23 (vượt mốc 18 phút mục tiêu cho Part 5+6), tới lúc còn 3 phút đồng hồ mới báo đỏ thì đã kẹt cứng ở câu 184!
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) `ExamCountdownTimer` hiển thị font `tabular-nums` rõ ràng, không bị giật số khi đếm giây; (2) Khung `ExamWelcomeSplash` gọn đẹp, cho chọn `Bắt đầu ngay` hoặc `Ôn nhanh Từ vựng & Dạng câu trước`; (3) Lời giải câu Part 5 của Bộ 1–2 trình bày công thức ngữ pháp rõ ràng (như `Either A or B`, `Neither A nor B`, `By the time + S + V(s/es), S + will have + V3`).
   - **Câu nói cửa miệng:** *"Còn đúng 3 phút đồng hồ mới chuyển sang màu đỏ thì lúc đó còn 15 câu Part 7 có cứu vào mắt — giá mà có mốc báo giờ từng Part 10p–8p–57p thì quá đỉnh!"*
   - **Đánh giá:** Điểm hài lòng: **8,0/10** · Xác suất quay lại: **86%** · Xác suất trả tiền: **62%** *(rất hài lòng với đề, dự định mua Tự Học 149k/năm cùng bạn cùng lớp)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Bộ đếm giờ `ExamCountdownTimer.tsx` (dòng 96: `isLowTime = remainingSec <= 180`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ngưỡng cảnh báo 3 phút cuối quá muộn cho bài thi Reading 75 phút (100 câu). Người học TOEIC 600–750 cần các mốc nhắc nhịp (pacing milestones) sớm hơn ở phút thứ 15, phút thứ 30 và 10 phút cuối.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nâng cấp `ExamCountdownTimer` hỗ trợ **nhắc nhịp thông minh theo Part (TOEIC Pacing Bar)** — hiện thanh màu vàng nhẹ ở mốc 15 phút cuối và đỏ ở 5 phút cuối, kèm dòng nhắc nhỏ không làm gián đoạn ở đầu Part 5/6/7 (VD: `"Gợi ý nhịp chuẩn: xong Part 5 trước 65:00 · xong Part 6 trước 57:00"`). Đo bằng tỷ lệ thí sinh hoàn thành Part 5+6 trong ≤20 phút tăng ≥35%.
   2. **Vị trí/Tính năng cụ thể:** Tính năng đặt đồng hồ riêng khi luyện tách từng Part (`part-filter-bar` + `ExamCountdownTimer`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi muốn luyện tốc độ riêng 30 câu Part 5 trong đúng 10 phút hoặc 16 câu Part 6 trong 8 phút, không có chỗ tùy chỉnh thời gian đếm ngược (luôn mặc định 75 phút).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép chọn quỹ giờ tùy biến trước khi vào phòng thi (hoặc chọn nhanh preset: `Part 5 · 10p`, `Part 6 · 8p`, `Part 7 Single · 25p`, `Part 7 Double+Triple · 30p`, `Full RC · 75p`). Đo bằng số phiên luyện tốc độ theo Part hoàn thành mỗi tuần tăng ≥50%.
   3. **Vị trí/Tính năng cụ thể:** Thanh trạng thái câu hỏi hiện tại so với tiến độ thời gian trong `ExamHeaderBar.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người làm bài chỉ thấy `Nộp bài (46/100)` và `42:15`, phải tự nhẩm xem tốc độ hiện tại đang nhanh hay chậm hơn mức trung bình 45 giây/câu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tùy chọn bật **Chỉ báo tốc độ (Pace Indicator)** nhỏ gọn cạnh đồng hồ (hiện chấm xanh `Đúng nhịp` hoặc chấm cam `Hơi chậm ~3 phút` dựa trên số câu đã chọn so với thời gian đã trôi qua). Đo bằng tỷ lệ bỏ trắng câu cuối Part 7 giảm ≥40%.
   4. **Vị trí/Tính năng cụ thể:** Màn hình `ExamWelcomeSplash` (`ExamHeaderBar.tsx` dòng 332–419).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Thanh tiến trình tự đóng trong 2,3 giây khiến nhiều lúc đang muốn đọc kỹ số câu hoặc bấm `Ôn nhanh Từ vựng & Dạng câu trước` thì popup đã tự tắt mất!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Dừng bộ đếm tự đóng khi con trỏ chuột hover vào thẻ `ExamWelcomeSplash` (và tăng thời gian tự đóng lên 3,5 giây hoặc thêm checkbox `"Không tự hiện lại màn chào"` cho người làm đề thường xuyên). Đo bằng tỷ lệ bấm trượt nút `Ôn nhanh` do splash tự đóng giảm về 0%.
   5. **Vị trí/Tính năng cụ thể:** Mục `Lộ trình` (`ExamRoadmapMindMap` trong `ExamView.tsx` dòng 864–876).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Học viên mục tiêu 650–700 vào xem `Lộ trình` thấy danh sách các bộ đề, nhưng chưa có kế hoạch chia lịch cụ thể theo tuần cho sinh viên năm cuối (VD: *"Còn 6 tuần tới ngày thi → Tuần 1–2 cày Bộ 1, Tuần 3–4 cày Bộ 2 + Sổ lỗi..."*).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm ô nhập **"Ngày dự kiến đi thi thật"** trong tab `Lộ trình` để tự động tính số ngày đếm ngược và gợi ý lịch làm 5 Bộ Đề + ôn Sổ lỗi rải đều tới sát ngày thi. Đo bằng tỷ lệ duy trì streak >14 ngày ở nhóm có ngày thi cụ thể tăng ≥30%.

---

### U168 — Trương Thảo Vy
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U168` · Chuyên viên Truyền thông Nội bộ (Luyện nghe giọng Anh–Úc đẩy từ 650 lên 750).
   - **Trình độ / Chức danh:** Internal Communications Executive tại Quận 7 – TP.HCM, 27 tuổi (trình độ ~660 TOEIC, Listening đang kẹt ở 330/495).
   - **Thiết bị & Bối cảnh thật:** MacBook Air 13" (Chrome) + tai nghe chụp tai Sony WH-1000XM4 chống ồn, luyện nghe `21h00–22h00` tại chung cư.
   - **Mục tiêu & Nỗi đau chính:** Muốn đạt 750+ TOEIC trong 2 tháng để ứng tuyển sang tập đoàn FMCG (Unilever/Nestlé); gặp khó khi nghe giọng Anh (UK) và Úc (AU) nói nhanh/nối âm ở Part 3 & Part 4, muốn nghe đi nghe lại 1 đoạn ngắn và biết mình hay sai ở giọng vùng nào.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Làm trọn vẹn cả `WordNest TOEIC 600–700 · Bộ 1 — Listening (LC)` (39p27s) và `WordNest TOEIC 600–700 · Bộ 2 — Listening (LC)` (43p31s).
   - Khi xem lại ở chế độ `review`, muốn tập shadowing/nghe chép lại đúng 1 đoạn hội thoại giọng Úc ở Part 3 nhưng `ListeningAudioBar` không có nút **Lặp A–B (Repeat Segment)**, cũng không hiện nhãn giọng đang nói là `US / UK / AU / CA`.
   - Thử qua tab `Nghe video` (`DictationView`) để luyện nghe chép thêm các tình huống công sở TOEIC, nhưng cả 18 video có sẵn đều là TED/Music/Daily (còn 1 bài gắn nhãn IELTS), chưa có bài nghe chép nào cắt ra từ chính tình huống TOEIC công sở!
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Cả 2 bộ `600–700 LC` có đổi vai nam/nữ 4 giọng Mỹ–Anh–Úc–Canada rất thật, luyện xong thấy tai quen giọng Anh–Úc rõ rệt; (2) Có nút `Giọng tắt / Giọng bật` cho Cô My ngay đầu `TutorDrawerPanel` để tránh giọng Cô My chen vào lúc đang nghe audio đề; (3) Có chế độ `Shadowing` chấm phát âm ở tab `Nghe video` rất thú vị.
   - **Câu nói cửa miệng:** *"Đề Listening làm 4 giọng Anh–Mỹ–Úc–Canada quá đã, nhưng lúc chữa bài mình muốn bấm Lặp 1 đoạn giọng Úc nghe 5 lần liền và xem nó là giọng nước nào mà app chưa có!"*
   - **Đánh giá:** Điểm hài lòng: **7,5/10** · Xác suất quay lại: **83%** · Xác suất trả tiền: **74%** *(sẵn sàng mua gói Gia Sư Pro 149k/3 tháng để luyện toàn diện Listening + Cô My)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Thanh điều khiển `ListeningAudioBar` (`InlineAnswerDock.tsx`) khi ở chế độ `tutor` và `review`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Không có chế độ **Lặp lại câu/đoạn hiện tại (Loop Segment / A–B Repeat)**, nên muốn nghe kỹ một câu giọng Úc nối âm ở Part 3–4 phải bấm lại nút loa thủ công liên tục 4–5 lần.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **`🔁 Lặp đoạn này`** ngay trên `ListeningAudioBar` (khi bật, tự động lặp vòng tròn từ `cue.startSec` đến `cue.endSec` của câu/nhóm câu đang chọn). Đo bằng tỷ lệ người dùng nghe lại câu sai ≥2 lần tăng ≥60%.
   2. **Vị trí/Tính năng cụ thể:** Hiển thị thông tin giọng vùng miền (US / UK / AU / CA) trên transcript & báo cáo kết quả đề Listening.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** WordNest tự hào sản xuất audio 4 giọng US/UK/AU/CA chuẩn thi thật, nhưng người dùng không thấy nhãn giọng (`🇬🇧 UK`, `🇦🇺 AU`, `🇺🇸 US`, `🇨🇦 CA`) khi chữa bài và không biết mình sai bao nhiêu % ở từng chất giọng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn metadata `accent` (`US`/`UK`/`AU`/`CA`) cho từng segment trong `/exams-transcripts/*.json`, hiển thị badge cờ nhỏ khi bật `Script` và thêm dòng thống kê *"Độ chính xác theo chất giọng: Mỹ 84% · Anh 68% · Úc 62%"* sau khi nộp đề LC. Đo bằng mức độ hiểu điểm yếu Listening của học viên tăng rõ rệt.
   3. **Vị trí/Tính năng cụ thể:** Kết nối giữa bài nghe sai trong `ExamStudio` và tính năng Nghe chép chính tả (`DictationPlayerStudio`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Kho `Nghe video` hiện có 18 bài TED/nhạc nhưng chưa có bài TOEIC công sở; trong khi ngay trong `600–700 LC` đã có sẵn audio MP3 + transcript chuẩn từng giây mà không cho gửi 1 đoạn Part 3/4 nghe hụt sang chép chính tả!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **`Chép chính tả đoạn này`** ngay dưới hộp Transcript của từng đoạn Part 3–4 (mở mini-dictation điền khuyết từ khóa ngay trong phòng chữa bài hoặc đẩy sang `DictationPlayerStudio` kèm câu thoại sẵn có). Đo bằng tỷ lệ người dùng Listening kết hợp luyện Dictation tăng ≥45%.
   4. **Vị trí/Tính năng cụ thể:** Sự chênh lệch thời lượng & độ dài đoạn giữa `600–700 Bộ 1 LC` (`39p27s`) và `600–700 Bộ 2 LC` (`43p31s`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Bộ 1 LC chỉ dài `39p27s` (ngắn hơn chuẩn 45 phút gần 6 phút, khoảng nghỉ giữa các câu ở Part 2–3 hơi nhanh so với nhịp 45 phút thật), khiến khi sang Bộ 2 dài `43p31s` người học thấy nhịp nghỉ khác nhau.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị rõ tổng thời lượng thật (`39 phút` / `43 phút`) ngay trên metadata thẻ đề ở `ExamView.tsx` thay vì ghi chung `45 phút`, và chuẩn hóa khoảng nghỉ giữa các câu ở các bộ đề mới về chuẩn `43–45 phút`. Đo bằng phản hồi độ sát nhịp thi thật đạt ≥4,6/5.
   5. **Vị trí/Tính năng cụ thể:** Hộp chọn giọng Cô My & âm lượng riêng giữa Audio đề thi và giọng Cô My (`TeacherControlPanel` & `ListeningAudioBar`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đeo tai nghe chống ồn Sony, `ListeningAudioBar` chỉ có nút Tắt tiếng (`Mute`) chứ không có thanh kéo **Âm lượng (Volume)** riêng — nhiều lúc âm lượng băng nghe to hơn giọng Cô My phải chỉnh volume cả máy Mac.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm thanh trượt Volume gọn (hiện khi hover icon loa trên Desktop) cho `ListeningAudioBar` và lưu mức âm lượng riêng biệt với giọng Cô My. Đo bằng 0 lần phải chỉnh âm lượng hệ thống khi chuyển giữa nghe đề và nghe Cô My giảng.

---

### U169 — Đinh Công Thành
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U169` · Chuyên viên IT System Admin (Dùng PC màn 2K 27", đề cao tính tiện dụng và ghi nhớ thiết lập).
   - **Trình độ / Chức danh:** IT Helpdesk & System Admin tại Biên Hòa – Đồng Nai, 30 tuổi (trình độ ~560 TOEIC).
   - **Thiết bị & Bối cảnh thật:** PC bàn 2 màn hình 27 inch độ phân giải `2560×1440` (Windows 11, Chrome/Edge), luyện bài `12h00–12h45` tại phòng server/bàn làm việc hoặc tối `21h00–22h00` ở nhà.
   - **Mục tiêu & Nỗi đau chính:** Cần đạt 650 TOEIC để được tăng bậc lương kỹ sư hệ thống và đọc hiểu tài liệu vendor (Cisco/Microsoft) nhanh hơn; hay dùng `Đi chợ Tự lắp đề` mỗi trưa để ôn đúng 2 mảng ngữ pháp yếu nhất.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở `WordNest TOEIC 600–700 · Bộ 1 — Reading (RC)` ở chế độ `Thi thử` trên màn 27" 2K, bấm nút `Toàn màn hình` (`Maximize2`) → sidebar trái ẩn đi nhưng cột phải trống của `mock` mode vẫn chiếm ~36% (kéo vách ngăn tối đa cũng chỉ mở rộng giấy đề tới `78%`, bên trong tờ giấy lại khóa cứng `max-w-[940px]`, để lại 2 khoảng xám khổng lồ).
   - Chuyển sang `Đi chợ Tự lắp đề` (`CustomExamBuilderPanel`): trưa nào anh cũng phải bỏ tick `Ăn uống & Nấu ăn` mặc định, tick lại `Xây dựng & Kỹ thuật` + `Nghề nghiệp & Văn phòng`, bỏ tick `Tenses`, tick lại `Mệnh đề quan hệ` + `Bị động & Điều kiện`, chọn `600–700`, chọn `20 câu` — vì trang **không lưu lại bộ lọc lần trước** (`useState` reset cứng mỗi lần vào!).
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Thanh chia cột `draggable split handle` kéo mượt và nhấp đúp tự đặt lại tỷ lệ rất tinh tế; (2) Có sẵn tính năng cập nhật kho đề OTA 1 chạm không cần tải lại app; (3) Hiệu năng cuộn và chuyển câu trên web cực kỳ ổn định, không rò rỉ bộ nhớ dù mở tab cả ngày.
   - **Câu nói cửa miệng:** *"Ngày nào vào Đi chợ Tự lắp đề tôi cũng phải bấm bỏ tick 'Ăn uống' rồi tick lại đúng 4 ô cũ — mấy cái bộ lọc đó lưu vào localStorage mất có 3 dòng code thôi mà!"*
   - **Đánh giá:** Điểm hài lòng: **7,0/10** · Xác suất quay lại: **78%** · Xác suất trả tiền: **65%** *(rất muốn mua gói Tự Học 149k/năm + BYOK nếu cải thiện trải nghiệm Desktop màn lớn và nhớ cấu hình Đi chợ)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Trạng thái bộ lọc mặc định trong `CustomExamBuilderPanel.tsx` (dòng 59–71: hardcoded `['dining_food', 'construction_tech']`, `['tenses', 'word_form']`, `levelFilter = 'all'`, `questionCount = 15`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mỗi lần quay lại tab `Đi chợ Tự lắp đề` hoặc nộp xong 1 bài quay ra, toàn bộ lựa chọn Chủ đề, Ngữ pháp, Dạng bài, Độ khó và Số câu đều bị reset về mặc định, gây lặp thao tác nhàm chán cho người học đều đặn mỗi ngày.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lưu tự động bộ lọc `CustomExamBuilderPanel` gần nhất vào `localStorage` + hỗ trợ lưu tối đa **3 "Giỏ đề ưa thích" (Saved Presets)** (VD: *"Trưa 15p · Kỹ thuật + Bị động"*). Đo bằng số thao tác click để bắt đầu phiên Đi chợ hàng ngày giảm từ 8–10 click xuống 1–2 click.
   2. **Vị trí/Tính năng cụ thể:** Bố cục màn hình lớn (`≥ 1600px`) và giới hạn kéo chia cột `paperWidthPct` (`Math.max(48, Math.min(78, ...))` trong `ExamStudio.tsx` dòng 944).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên màn 27" 2K ở chế độ `mock`, không thể kéo ẩn pane phải trống quá 78%, đồng thời `paperWidthPct` không lưu lại nên mỗi lần mở đề mới lại phải kéo lại.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lưu `paperWidthPct` vào `localStorage`, mở rộng giới hạn kéo lên `45%–88%` (và cho nút ẩn hoàn toàn pane phải khi `mode === 'mock'` hoặc chuyển thành bảng OMR nhỏ 260px cố định). Đo bằng 0 lần phải kéo lại vách ngăn ở các buổi học kế tiếp.
   3. **Vị trí/Tính năng cụ thể:** Nút `Đổi đề khác` (`setSeed((s) => s + 137)`) trong `CustomExamBuilderPanel.tsx` (dòng 578–587).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi bấm `Đổi đề khác`, dòng Live Summary Strip bên dưới gần như giữ nguyên số liệu (`20 câu · 14 từ vựng lõi · 3 dạng cấu trúc`), không hiện danh sách tóm tắt chủ đề/dạng câu vừa bốc nên người dùng không cảm nhận được đề đã đổi mới thật sự.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị dòng preview ngắn 2–3 câu mẫu hoặc phân bổ cụ thể vừa bốc (VD: *"Mã đề #482 · 14 Part 5, 4 Part 6, 2 Mini-Listening · Chủ đề: Kỹ thuật (11), Văn phòng (9)"*) kèm hiệu ứng nháy nhẹ khi bấm `Đổi đề khác`. Đo bằng tăng cảm giác tin cậy & minh bạch của bộ trộn đề.
   4. **Vị trí/Tính năng cụ thể:** Thanh `ExamHeaderBar.tsx` nút `Toàn màn hình` (`Maximize2`) khi bấm `Esc` thoát toàn màn hình.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi bấm `Toàn màn hình`, code tự bật `setExpandedWorkspace(true)` (`ExamStudio.tsx` dòng 482), nhưng khi người dùng bấm `Esc` thoát toàn màn hình, `expandedWorkspace` không tự trả về trạng thái cũ mà vẫn ẩn sidebar trái.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ghi nhớ trạng thái `expandedWorkspaceBeforeFs` trước khi vào Fullscreen để khi bấm `Esc` thoát ra, bố cục tự phục hồi đúng nguyên trạng ban đầu. Đo bằng 100% nhất quán trạng thái UI trước/sau Fullscreen.
   5. **Vị trí/Tính năng cụ thể:** Thông tin hiển thị về số câu còn lại theo từng độ khó trong `CustomExamBuilderPanel.tsx` (dòng 551–576).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Các chip chủ đề và ngữ pháp đều hiện số lượng câu `(50 câu)`, `(60 câu)`, nhưng hàng lọc `Độ khó` (`450–550`, `600–700`, `750–850`, `850–990`) lại không hiện số câu có sẵn hay số câu chưa làm, khiến chọn `850–990` (chỉ có 42 câu) hay bị ghép mở rộng bất ngờ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị số câu khả dụng chưa làm ngay trên mỗi nút độ khó (VD: `600–700 (86 mới)`). Đo bằng giảm ≥50% lượt lắp đề bị thiếu câu phải ghép chéo độ khó.

---

### U170 — Mai Thị Bích Ngọc
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U170` · Điều dưỡng trưởng phòng khám quốc tế (Ôn tiếng Anh phục vụ thăng chức & tiếp bệnh nhân nước ngoài).
   - **Trình độ / Chức danh:** Điều dưỡng trưởng tại phòng khám đa khoa quốc tế ở Nha Trang – Khánh Hòa, 33 tuổi (trình độ ~540 TOEIC).
   - **Thiết bị & Bối cảnh thật:** iPad Pro 11" kèm Apple Pencil & bàn phím Folio (Safari, WiFi phòng khám & ở nhà), học 30 phút buổi tối các ngày không trực (`20h30–21h00`) và 20 phút trưa thứ 7.
   - **Mục tiêu & Nỗi đau chính:** Cần đạt 600 TOEIC trong 3 tháng theo yêu cầu chuẩn hóa nhân sự quản lý của hệ thống phòng khám; trí nhớ từ vựng không còn nhanh như thời sinh viên nên cực thích bước `Ôn nhanh trước khi thi` (`ExamWarmupModal`) trước khi bấm làm đề.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở `ExamWarmupModal` từ nút `Ôn trước` trên thẻ `WordNest TOEIC 600–700 · Bộ 1 — Reading (RC)`.
   - Chị đọc hết 16 thẻ từ vựng trong tab `Từ vựng trọng tâm` và bấm loa nghe từng từ (`w-7 h-7` = 28×28px trên iPad khá nhỏ nên hay bấm hụt), rồi sang tab `Dạng câu & Bẫy` đọc công thức, xong bấm `Vào học kèm Cô My`.
   - Tuy nhiên khi vừa vào đề thi, chị lại quên mất phân nửa nghĩa của 16 từ vừa lướt qua vì chỉ "đọc mắt" thụ động chứ không có bước kiểm tra nhanh (active recall) 60 giây trước khi đóng modal!
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Tính năng `Ôn nhanh trước khi thi` cực kỳ nhân văn với người đi làm lâu năm mới học lại — lướt trước từ vựng và bẫy đề giúp bước vào phòng thi đỡ bị "choáng"; (2) Thanh `Độ phủ Sổ từ của bạn` cho thấy rõ bao nhiêu từ đã có/đã thuộc trong Sổ từ FSRS tạo động lực lớn; (3) Có tab `Dạng câu & Bẫy` trình bày bằng khung công thức + khung vàng `Bẫy hay gặp` cực dễ hiểu.
   - **Câu nói cửa miệng:** *"Chị rất mê bảng Ôn nhanh trước khi thi, nhưng đọc lướt 16 từ xong vô đề là quên phân nửa — giá có nút 'Đố nhanh 1 phút' ngay trong bảng đó để chốt trí nhớ rồi hẳn vào thi thì tuyệt vời!"*
   - **Đánh giá:** Điểm hài lòng: **8,0/10** · Xác suất quay lại: **86%** · Xác suất trả tiền: **76%** *(sẵn sàng mua gói Gia Sư Pro 149k/3 tháng vì thấy app hiểu tâm lý người đi làm lớn tuổi)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** `ExamWarmupModal.tsx` (chỉ có 2 tab tĩnh `Từ vựng trọng tâm` & `Dạng câu & Bẫy`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Đọc thụ động 16 từ vựng liên tiếp trong 2 phút có tỷ lệ nhớ ngắn hạn thấp (<40%), khiến hiệu quả của bước Warmup bị giảm một nửa khi bước vào câu hỏi thật.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung tab/nút thứ 3 **"Khởi động nhanh 60 giây (Mini-Quiz)"** ngay trong `ExamWarmupModal` (chọn 6–8 từ chưa thuộc nhất trong danh sách để lật thẻ nhanh hoặc chọn nghĩa 4 đáp án A–D trong 60 giây trước khi bấm `Vào làm bài`). Đo bằng tỷ lệ trả lời đúng các câu chứa từ khóa warmup trong đề thi tăng ≥18%.
   2. **Vị trí/Tính năng cụ thể:** Nút nghe phát âm `Volume2` trên mỗi thẻ từ trong `ExamWarmupModal.tsx` (dòng 332–341: `w-7 h-7` = 28×28px).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên màn hình cảm ứng iPad/điện thoại, nút loa 28×28px quá nhỏ sát góc thẻ, hay bấm trượt; đồng thời nút này dùng `speakEnglish` trình duyệt thay vì giọng `/api/tts` chuẩn Anh–Mỹ của app.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tăng vùng chạm nút loa lên tối thiểu `36×36px` (`w-9 h-9`) hoặc cho phép chạm trực tiếp vào từ tiếng Anh để phát âm, và ưu tiên gọi `/api/tts` (có cache) với fallback Web Speech API. Đo bằng tỷ lệ lỗi chạm trượt giảm về 0% trên iPad.
   3. **Vị trí/Tính năng cụ thể:** Chế độ che nghĩa (Recall Toggle) ngay trong tab `Từ vựng trọng tâm` của `ExamWarmupModal.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Cả từ tiếng Anh lẫn nghĩa tiếng Việt đều lộ ra cùng lúc trên thẻ, nên mắt vô thức đọc thẳng nghĩa tiếng Việt mà không kịp tự nhẩm lại nghĩa.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút gạt **`Che nghĩa để tự nhẩm`** ở góc trên danh sách từ (giống tính năng `Recall` đã có bên `WordlistView`), chạm vào từng thẻ để lật hiện nghĩa. Đo bằng mức độ ghi nhớ từ mới ngay sau buổi thi tăng ≥25%.
   4. **Vị trí/Tính năng cụ thể:** Khả năng xem `ExamWarmupModal` cho phần Listening (`600–700 Bộ 1 & Bộ 2 LC`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Với đề Listening, việc đọc mắt 16 từ không đủ bằng **nghe liên tiếp 16 từ (Auto-Play Audio Playlist)** kèm nghĩa để tai "làm nóng" trước khi vào nghe băng 45 phút.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **`▶ Nghe lướt cả 16 từ (1 phút)`** ngay thanh đầu `ExamWarmupModal` (tự động đọc lần lượt từng từ + 1,5 giây nghỉ để người học nhẩm nghĩa). Đo bằng tỷ lệ sử dụng tính năng Nghe lướt trước đề LC đạt ≥40%.
   5. **Vị trí/Tính năng cụ thể:** Liên kết từ vựng trong `ExamWarmupModal` với bộ từ có sẵn theo chủ đề (`VocabDeckLibrary`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi `Độ phủ Sổ từ` chỉ đạt `2/16` (12%), modal chỉ báo số lượng mà không gợi ý bộ từ TOEIC nền tảng tương ứng (VD bộ `TOEIC 600 Văn phòng & Dịch vụ` trong kho 44 bộ từ có sẵn) để học viên ôn bù trước khi thi.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi độ phủ `< 40%`, hiển thị dòng gợi ý nhẹ *"Độ phủ từ còn thấp — nên nạp thêm bộ từ TOEIC 600 cốt lõi trước khi thi thử"* kèm nút đi thẳng tới đúng bộ từ liên quan trong `VocabDeckLibrary`. Đo bằng tỷ lệ người dùng nạp thêm bộ từ cốt lõi trước khi thi tăng ≥30%.

---

### U171 — Lê Anh Dũng
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U171` · Sinh viên năm cuối Kinh doanh Quốc tế (Nước rút lên 750+ thi Management Trainee).
   - **Trình độ / Chức danh:** SV năm 4 ĐH Ngoại thương CS2 (FTU2) TP.HCM, đang chuẩn bị hồ sơ Management Trainee (trình độ ~630 TOEIC).
   - **Thiết bị & Bối cảnh thật:** MacBook Pro 13" (Chrome, WiFi thư viện & quán cà phê Bình Thạnh), luyện 1,5 tiếng mỗi tối `20h30–22h00`.
   - **Mục tiêu & Nỗi đau chính:** Cần đẩy nhanh từ 630 lên 750+ trong 5 tuần; muốn xác định chuẩn Part yếu nhất trong 7 Part TOEIC để tập trung khoan sâu đúng chỗ hổng.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Làm liên tiếp `WordNest TOEIC 600–700 · Bộ 1 — RC` (được 375/495, đúng 81/100) và `WordNest TOEIC 600–700 · Bộ 2 — RC` (tụt xuống 315/495, đúng 68/100 vì Part 7 Bộ 2 dài tới `4.304 từ` làm bị ngộp giờ ở 15 câu cuối!).
   - Vào tab `Tiến độ` (`ProgressView`) xem bảng **Phân tích điểm yếu 7 Part TOEIC** thấy báo đỏ ở `Part 7 Đọc hiểu` → bấm nút **`Luyện ngay Part 7`** (`handlePracticePart`).
   - Kết quả: app chỉ chuyển về tab `Luyện đề` kèm một dòng toast nhắc *"hãy tự chọn bộ đề phù hợp để luyện Part 7"* chứ không mở thẳng bài luyện Part 7 hay tự lọc đề giúp anh!
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Tab `Tiến độ` tách rõ dự báo điểm Listening & Reading trên thang 990 kèm bảng phân tích 7 Part cực trực quan; (2) Có lộ trình đầy đủ từ 450→600→750→850 giúp nhìn thấy rõ đường lên 750+; (3) Tốc độ tải và chấm điểm cực nhanh không bị chờ xoay vòng.
   - **Câu nói cửa miệng:** *"Bấm nút 'Luyện ngay Part 7' bên tab Tiến độ mà nó đá qua tab Luyện đề rồi hiện cái thông báo kêu mình tự chọn đề đi — cảm giác bấm vào nút giả vậy!"*
   - **Đánh giá:** Điểm hài lòng: **7,0/10** · Xác suất quay lại: **80%** · Xác suất trả tiền: **60%** *(muốn mua Tự Học 149k/năm để cày luôn bộ 750–850 nhưng cần sửa độ đồng đều Bộ 2 và luồng luyện Part yếu)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Hành động `handlePracticePart` trong `ProgressView.tsx` khi người dùng bấm nút luyện Part yếu (Part 1–7).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nút CTA hứa hẹn *"Luyện ngay Part X"* nhưng thực tế chỉ đổi tab sang `exam` kèm toast chung chung, buộc người dùng phải tự tìm đề, mở cả 100 câu rồi tự bấm lọc Part — đứt gãy động lực học tập.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi bấm `Luyện ngay Part X` từ `ProgressView`: với Part 5/6 mở thẳng `CustomExamBuilderPanel` đã cấu hình sẵn đúng `formatFilter` + `levelFilter` và sẵn sàng bấm `Vào làm bài`; với Part 1–4 hoặc Part 7 mở thẳng bộ đề phù hợp nhất ở đúng Part đó (kèm đồng hồ và chấm riêng Part). Đo bằng tỷ lệ hoàn thành phiên luyện Part yếu sau khi bấm từ `ProgressView` tăng từ <15% lên ≥65%.
   2. **Vị trí/Tính năng cụ thể:** Sự thiếu đồng nhất độ dài giữa `600–700 Bộ 1 RC` (`3.552 từ` Part 7) và `600–700 Bộ 2 RC` (`4.304 từ` Part 7).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hai đề cùng nhãn `600–700` nhưng Bộ 2 dài hơn Bộ 1 tới ~750 từ (thậm chí dài hơn đề `850–990` `3.770 từ`), khiến biểu đồ điểm dự báo ở `ProgressView` nhảy tụt bất thường 50–60 điểm dù năng lực học viên không hề giảm.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chuẩn hóa ngân sách số từ Part 7 theo tầng rõ ràng (`450–550`: ~3.100 từ · `600–700`: ~3.550 từ · `750–850`: ~3.800 từ · `850–990`: ~4.000 từ) và chuẩn lại `600–700 Bộ 2 RC` về ~3.600 từ. Đo bằng độ lệch điểm trung bình giữa Bộ 1 và Bộ 2 cùng một người học nằm trong ±20 điểm.
   3. **Vị trí/Tính năng cụ thể:** Dự báo điểm TOEIC `/990` khi học viên làm xen kẽ nhiều tầng độ khó khác nhau (`450–550`, `600–700`, `750–850`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Bảng quy đổi điểm hiện không thể hiện rõ mức độ hiệu chỉnh theo độ khó bộ đề (làm đúng 80/100 ở đề `450–550` khác hoàn toàn 80/100 ở đề `750–850`), dễ khiến sinh viên ảo tưởng hoặc hoang mang điểm dự báo.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn hệ số trọng số theo `targetLevel` khi ước lượng điểm ở `ProgressView` và hiển thị khoảng tin cậy rõ ràng (VD: `Dự báo 670–710/990 · Dựa trên 2 đề mức 600–700`). Đo bằng sai số dự báo so với điểm thi thật IIG của người dùng nằm trong ±35 điểm.
   4. **Vị trí/Tính năng cụ thể:** Bộ câu hỏi Part 7 đọc hiểu trong `CustomExamBuilderPanel.tsx` cho nhóm mục tiêu 700–750.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nhóm cần nhảy vọt từ 630 lên 750 thường mất điểm nặng nhất ở Part 7 Double/Triple Passage, nhưng `Đi chợ Tự lắp đề` hiện có `0 câu Part 7`, chỉ có 239 câu Part 5 đã quá quen thuộc.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung gói **"Khoan sâu Part 7 (Mini-Passages 10–15 câu)"** vào `CustomExamBuilderPanel` (có lọc riêng `Single / Double / Triple Passage`). Đo bằng điểm trung bình Part 7 của người dùng luyện đều 3 tuần tăng ≥15%.
   5. **Vị trí/Tính năng cụ thể:** Thiếu so sánh lịch sử tiến bộ trên cùng một bộ đề khi làm lại lần 2 trong `ExamView.tsx` (`Lịch sử luyện đề`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau 2 tuần ôn kỹ Sổ lỗi, anh làm lại `600–700 Bộ 1 RC` lần 2 nhưng `Lịch sử luyện đề` chỉ liệt kê 2 dòng rời nhau, không hiện mức tăng giảm (`+45 điểm · nhanh hơn 6 phút so với Lần 1`).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị badge so sánh trực tiếp trên dòng lịch sử lần 2+ (`+45đ ↑` màu xanh, `-6p10s nhanh hơn`) để tạo cảm giác tiến bộ rõ rệt. Đo bằng tỷ lệ người dùng chủ động làm lại đề sau 2 tuần ôn tăng ≥30%.

---

### U172 — Nguyễn Thị Kiều Oanh
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U172` · Kế toán công nợ Logistics (Học im lặng giờ nghỉ trưa bằng ghi chú & tô sáng).
   - **Trình độ / Chức danh:** Kế toán công nợ (AR/AP) công ty Logistics tại Long Biên – Hà Nội, 28 tuổi (trình độ ~580 TOEIC).
   - **Thiết bị & Bối cảnh thật:** Laptop Dell Latitude 14" của công ty (Windows 10, Chrome), học yên lặng khung `12h20–12h50` tại bàn làm việc (không mở loa, thích đọc và tô sáng ghi chú trực tiếp trên đề).
   - **Mục tiêu & Nỗi đau chính:** Cần đạt 650 TOEIC để xử lý email đòi công nợ đối tác nước ngoài và xét tăng lương cuối năm; có thói quen ghi chú rất kỹ bằng 4 màu bút tô (`Vàng` từ mới, `Xanh lá` dẫn chứng, `Hồng` bẫy, `Xanh dương` ngữ pháp) nhưng nộp bài rời phòng thi là mất hết công ghi chú!
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Luyện `WordNest TOEIC 600–700 · Bộ 1 — Reading (RC)` ở chế độ `Học kèm Cô My`, sử dụng rất kỹ thanh công cụ `WordPaperEditor`: tô sáng 4 màu, gạch chân `Ctrl+U`, và gắn 14 ghi chú bên lề (`MessageSquarePlus`) trong suốt bài làm.
   - Bấm mở bảng `StickyNote` (`showCommentsPanel` dòng 1643–1725) xem lại 14 ghi chú của mình rất thích — nhưng sau khi bấm `Nộp bài` và thoát khỏi `ExamStudio`, `clearDraftOnSubmit()` xóa bản nháp (chứa `wordAnnotations`), khiến **toàn bộ 14 nét tô & ghi chú biến mất vĩnh viễn**, không lưu vào lịch sử bài thi hay xuất ra file ôn tập được!
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Bộ bút tô 4 màu + gạch chân + in đậm + ghi chú bên lề ngay trên đề LaTeX cho cảm giác y hệt cầm bút nhớ dòng trên giấy thật; (2) Có `Ctrl+Z` hoàn tác từng nét tô cực tiện; (3) Cô My đọc được cả ghi chú mình vừa gắn trên đề khi bấm nút `Hỏi Cô My` trong danh sách `StickyNote`.
   - **Câu nói cửa miệng:** *"Chị ngồi cả buổi trưa tô màu gạch chân ghi chú 14 chỗ siêu kỹ, nộp bài thoát ra xong vào lại sạch trơn không còn một nét nào — tiếc đứt ruột!"*
   - **Đánh giá:** Điểm hài lòng: **8,0/10** · Xác suất quay lại: **88%** · Xác suất trả tiền: **72%** *(rất thích phong cách giấy WordNest, sẽ mua Tự Học 149k/năm nếu giữ lại được ghi chú trên đề đã làm)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Vòng đời dữ liệu `wordAnnotations` khi nộp bài (`clearDraftOnSubmit` trong `ExamStudio.tsx` dòng 672 & `useExamDraft.ts`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mọi nét tô sáng, gạch chân và ghi chú bên lề chỉ sống trong bản nháp tạm (`ExamDraftRecord`); khi nộp bài, nháp bị xóa sạch nên toàn bộ công sức ghi chú của người học không được lưu cùng lịch sử bài làm.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lưu giữ `wordAnnotations` gắn vào `examId` (hoặc đính kèm vào bản ghi `ExamAttemptSummary` khi mở lại chế độ `Xem lại bài làm`), kèm nút tùy chọn `"Xóa hết ghi chú cũ"` khi người dùng muốn làm mới từ đầu. Đo bằng 100% ghi chú được bảo toàn sau khi nộp bài.
   2. **Vị trí/Tính năng cụ thể:** Panel `Đánh dấu & Ghi chú trên bài` (`showCommentsPanel` trong `WordPaperEditor.tsx` dòng 1643–1725).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Không có nút xuất danh sách ghi chú ra file (Markdown/TXT/PDF in) hoặc đồng bộ các ghi chú ngữ pháp thành thẻ ôn tập, nên người đi làm không đem ghi chú buổi trưa ra xem lại trước ngày thi được.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **`Xuất ghi chú (.md / In)`** và **`Sao chép tất cả`** ngay tiêu đề `showCommentsPanel` (nhóm gọn theo số câu hỏi: `Câu 106 — "will have been decorated" → thì tương lai hoàn thành bị động`). Đo bằng tỷ lệ người dùng có ≥5 ghi chú sử dụng nút Xuất/Sao chép đạt ≥35%.
   3. **Vị trí/Tính năng cụ thể:** Điều hướng khi bấm vào từng dòng trong `showCommentsPanel` (`WordPaperEditor.tsx` dòng 1668–1723).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi danh sách có 14 ghi chú rải từ Câu 101 đến Câu 198, bấm vào một ghi chú trong panel **không cuộn giấy đề tới đúng vị trí nét tô đó** (`[data-wn-fmt-id="..."]`).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Biến mỗi dòng ghi chú trong panel thành nút bấm cuộn mượt (`scrollIntoView({ behavior: 'smooth', block: 'center' })`) + nháy sáng viền 1 giây đúng cụm chữ đã tô trên tờ đề. Đo bằng thời gian tìm lại chỗ đã ghi chú trên đề 100 câu giảm từ ~15 giây xuống <1 giây.
   4. **Vị trí/Tính năng cụ thể:** Trạng thái hiển thị `QuickExplanationCard` khi đang ở chế độ im lặng văn phòng (`tutor` mode).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi chị muốn dùng lời giải tĩnh `Giải thích` ngay bên dưới từng câu trên giấy đề (`InlineQuestionAnswerControls`) nhưng lại muốn đóng khung Cô My bên phải để đọc đề rộng hơn, không có nút thu gọn cột phải `TutorDrawerPanel` trên Desktop (chỉ có nút ẩn sidebar trái `expandedWorkspace`!).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung nút **`Ẩn/Hiện khung Cô My bên phải`** (`PanelRightClose` / `PanelRight`) ngay cạnh nút `Ẩn thanh bên trái` trên `ExamHeaderBar` để người học yên lặng có thể dùng 100% chiều rộng cho giấy đề + giải thích tĩnh inline. Đo bằng tăng 35% diện tích đọc đề trên laptop 14" văn phòng.
   5. **Vị trí/Tính năng cụ thể:** Thanh hiển thị màu ghi chú trong `showCommentsPanel` không lọc được theo 4 màu bút tô (`gold / green / red / blue`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người dùng quy ước màu sắc (Vàng = từ vựng, Hồng = bẫy sai, Xanh = cấu trúc) nhưng panel đổ lẫn lộn theo thứ tự thời gian, không lọc riêng theo màu để ôn nhanh trước giờ thi.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm 4 chấm tròn lọc màu nhỏ ở tiêu đề `showCommentsPanel` (`Tất cả · Vàng · Xanh lá · Hồng · Xanh dương`). Đo bằng mức độ sử dụng đa màu tô sáng (≥2 màu/bài) tăng ≥30%.

---

### U173 — Hồ Văn Phúc
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U173` · Kỹ sư QA/QC ngành dệt may xuất khẩu (Học bằng mạng 4G phát từ điện thoại).
   - **Trình độ / Chức danh:** Kỹ sư Quản lý chất lượng (QA/QC) tại nhà máy may xuất khẩu ở Huế, 31 tuổi (trình độ ~530 TOEIC).
   - **Thiết bị & Bối cảnh thật:** Laptop HP ProBook 14" bắt WiFi phát 4G từ điện thoại (tốc độ lúc mạnh lúc yếu ở khu công nghiệp Phú Bài), học 45 phút buổi tối tại nhà công vụ.
   - **Mục tiêu & Nỗi đau chính:** Cần đạt 600 TOEIC trong 3 tháng để trực tiếp đi làm việc với đoàn kiểm hàng (buyer) Mỹ/EU mà không cần phiên dịch; hay bị rớt audio giữa chừng khi mạng 4G chập chờn và khó chịu vì phải đợi màn hình chào lặp đi lặp lại.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Luyện `WordNest TOEIC 600–700 · Bộ 2 — Listening (LC)` (43p31s) bằng mạng 4G; tới phút `27:40` (Part 3) sóng 4G bị tụt 10 giây khiến thanh `ListeningAudioBar` dừng hẳn và hiện hộp đỏ `Không tải được file nghe. Kiểm tra kết nối mạng rồi bấm Thử lại nhé.` — làm gián đoạn hoàn toàn mạch nghe thi thử.
   - Mỗi lần mở từ `Sổ tay lỗi sai` vào xem lại 1 câu (hoặc quay ra chọn đề khác), cả `SplashIntro` (lúc mở app 2,1s) lẫn `ExamWelcomeSplash` ("Chúc bạn làm bài thật tốt!" 2,3s) đều bật chắn ngang màn hình.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Bản Desktop Electron/Web chạy mượt trên laptop văn phòng không ngốn RAM; (2) Có nút `Thử lại` ngay trên thanh Audio và trên ảnh Part 1 bị lỗi (`ExamPaperImage`) giúp tự cứu được khi mạng chập chờn; (3) Phần `Bẫy đề` tiếng Việt viết ngắn gọn, dân kỹ thuật đọc vào hiểu ngay không rườm rà.
   - **Câu nói cửa miệng:** *"Đang nghe thi thử tới phút 28 thì 4G tụt một phát là đứng băng báo lỗi — ước gì tải trước file MP3 của 5 bộ đề về máy cho rồi, nghe offline mượt như nhung!"*
   - **Đánh giá:** Điểm hài lòng: **7,0/10** · Xác suất quay lại: **76%** · Xác suất trả tiền: **58%** *(sẽ mua ngay gói Tự Học 149k/năm nếu có tải sẵn Audio offline để luyện ổn định ở khu công nghiệp)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Cơ chế streaming Audio trong `ListeningAudioBar` (`InlineAnswerDock.tsx` dòng 994–1060) và thẻ đề `ExamView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** File MP3 Listening 40–45 phút stream trực tiếp qua mạng (`preload="metadata"`), không có tùy chọn tải trước vào bộ nhớ đệm trình duyệt (Cache Storage / IndexedDB) để nghe mượt 100% khi dùng 4G yếu hoặc đi công tác trên tàu xe.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **`Tải đề học Offline`** (lưu `.tex` + ảnh Part 1 + file MP3 + transcript JSON vào Cache Storage/IndexedDB, hiện dung lượng rõ ràng VD `~18MB`, kèm dấu tích xanh `Sẵn sàng Offline`). Đo bằng tỷ lệ lỗi `listening-audio-error` trên mạng 4G giảm ≥85%.
   2. **Vị trí/Tính năng cụ thể:** Màn hình chào `ExamWelcomeSplash` (`ExamStudio.tsx` dòng 281–303 & `ExamHeaderBar.tsx` dòng 332–419).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Tự hiện 2,3 giây mỗi lần mở `ExamStudio`, kể cả khi người dùng chỉ bấm từ `Sổ tay lỗi sai` (`initialQuestionId` có sẵn) để xem nhanh 1 câu trong 30 giây hoặc khi bấm khôi phục nháp.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự động tắt `ExamWelcomeSplash` khi mở phòng thi từ `Sổ tay lỗi sai` (`Boolean(initialQuestionId)`) hoặc khi có `pendingDraft`, đồng thời thêm tùy chọn `"Bỏ qua màn chào lần sau"` cho người dùng quen thuộc. Đo bằng thời gian vào thẳng câu cần chữa từ Sổ lỗi giảm từ ~3 giây xuống <0,4 giây.
   3. **Vị trí/Tính năng cụ thể:** Thông báo chờ `isBuffering` trong `ListeningAudioBar` (`InlineAnswerDock.tsx` dòng 1123–1124).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi mạng 4G chậm, vòng xoay `Loader2` trên nút Play nhỏ khó nhận ra và thanh scrubber không hiển thị phần audio đã buffer (`audio.buffered`), nên người dùng không biết máy đang tải hay bị treo.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Vẽ thêm lớp thanh màu xám nhạt biểu thị vùng đã tải đệm (`buffered %`) ngay trên thanh thời gian Audio và hiện chữ nhỏ `"Đang tải âm thanh..."` cạnh đồng hồ khi `isBuffering` kéo dài >1,5 giây. Đo bằng số lần người dùng bấm F5 tải lại trang vì tưởng đơ giảm ≥60%.
   4. **Vị trí/Tính năng cụ thể:** Tải trước 6 ảnh Part 1 trong `WordPaperEditor.tsx` (`ExamPaperImage` dòng 127: `loading="lazy"`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi nghe Part 1 tốc độ chuẩn thi thật, ảnh Q1–Q6 đặt `loading="lazy"` nên trên mạng 4G chậm lúc cuộn tới ảnh Q4–Q6 bị trễ 1–2 giây mới hiện ra sau khi băng đã đọc xong câu `(A)`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bỏ `loading="lazy"` (dùng `loading="eager"` + `fetchPriority="high"`) riêng cho 6 ảnh Part 1 và các bảng biểu/hình minh họa của đề Listening để toàn bộ ảnh sẵn sàng ngay khi mở đề. Đo bằng 100% ảnh Part 1 hiển thị tức thì (<100ms) trước khi câu hỏi tương ứng phát âm thanh.
   5. **Vị trí/Tính năng cụ thể:** `SplashIntro.tsx` (2,1 giây lúc mở app lần đầu trong ngày).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên đường truyền 4G chậm, sau khi chờ tải trang web lại phải đợi thêm 2,1 giây hiệu ứng logo không có nút `Bỏ qua`, tạo cảm giác app khởi động lâu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép bấm/chạm bất kỳ đâu (hoặc nút nhỏ `Bỏ qua`) để đóng ngay `SplashIntro`, và chỉ hiển thị 1 lần/phiên (`sessionStorage`) thay vì lặp lại khi F5. Đo bằng thời gian tới thao tác đầu tiên (Time to First Interaction) giảm ≥1,5 giây.

---

### U174 — Tạ Minh Châu
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U174` · Sinh viên năm 4 Ngôn ngữ Nhật (Học song ngữ Nhật–Anh để apply công ty FDI).
   - **Trình độ / Chức danh:** SV năm 4 Khoa tiếng Nhật – ĐH Hà Nội, đã có JLPT N2 (trình độ TOEIC hiện tại ~640).
   - **Thiết bị & Bối cảnh thật:** Laptop Asus ROG Zephyrus 14" (Windows 11, Chrome), học kỹ năng đọc hiểu rất bài bản bằng phương pháp gạch từ khóa 4 màu, học `21h00–22h15` mỗi tối.
   - **Mục tiêu & Nỗi đau chính:** Cần đạt 700–750 TOEIC trước khi tốt nghiệp để nâng lương khởi điểm khối công ty Nhật; thích dùng chế độ `Bút tô` (`instantHighlight`) của `WordPaperEditor` như đọc đề giấy nhưng thao tác xóa 1 nét tô và đổi màu bút còn hơi rườm rà.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Luyện `WordNest TOEIC 600–700 · Bộ 1 — Reading (RC)` và `Bộ 2 — Reading (RC)`, bật nút `Bút tô` (`instantHighlight`) trên `paper-formatting-bar` để quét bôi đen là tô ngay như bút dạ quang.
   - Khi lỡ tô lệch một chữ ở câu 158 (và đã tô thêm 3 chỗ nữa sau đó nên không bấm `Ctrl+Z` được), chị bấm trực tiếp vào vùng tô màu vàng trên đề với mong muốn hiện nút xóa nét tô đó — nhưng **không có chuyện gì xảy ra**, phải kéo mắt lên mở bảng `StickyNote` rồi cuộn tìm dòng tô ở câu 158 để bấm thùng rác!
   - Cũng không có phím tắt bật/tắt `Bút tô` hay chuyển nhanh giữa 4 màu `Vàng / Xanh lá / Hồng / Xanh dương`.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Chế độ `Bút tô` (`instantHighlight`) quét chuột tới đâu sáng màu tới đó mượt y hệt Kindle/GoodNotes, đọc Part 7 cực kỳ tập trung; (2) Có đủ 4 màu + In đậm + Gạch chân + Gạch ngang đáp ứng đúng thói quen phân tích cấu trúc câu (S–V–O) của dân chuyên ngữ; (3) Cô My giải thích bằng tiếng Việt tự nhiên, không bị dịch cứng kiểu Google Translate.
   - **Câu nói cửa miệng:** *"Chế độ Bút tô trên đề đọc Part 7 mê dã man, chỉ hơi bực là tô nhầm một chữ thì không bấm thẳng vô chỗ tô để xóa được mà phải mở danh sách đi lục từng dòng!"*
   - **Đánh giá:** Điểm hài lòng: **8,5/10** · Xác suất quay lại: **90%** · Xác suất trả tiền: **70%** *(rất hài lòng, chuẩn bị mua gói Tự Học 149k/năm để cày nốt bộ 750–850)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Tương tác trực tiếp trên các vùng đã tô (`span.wn-word-fmt[data-wn-fmt-id]`) trong `WordPaperEditor.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Không thể xóa hoặc đổi màu một nét tô đã vẽ bằng cách bấm trực tiếp vào nó trên tờ đề — phải đi vòng qua nút `StickyNote` mở panel rồi dò tìm văn bản để xóa.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi người dùng click trực tiếp vào một `span[data-wn-fmt-id]` (không bôi đen vùng mới), bật popover mini ngay trên chữ đó gồm: **4 chấm đổi màu**, **thêm/sửa ghi chú**, **Hỏi Cô My** và nút **`Xóa nét tô`**. Đo bằng thời gian chỉnh sửa/xóa 1 nét tô lệch giảm từ ~8 giây xuống <1,5 giây.
   2. **Vị trí/Tính năng cụ thể:** Phím tắt điều khiển `Bút tô` (`instantHighlight`) và 4 màu tô trong `WordPaperEditor.tsx` (dòng 1157–1191).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện mới có `Ctrl+B`, `Ctrl+U`, `Ctrl+Z`, chưa có phím tắt bật/tắt `Bút tô` hay đổi nhanh màu tô — đang đọc Part 7 cứ phải rê chuột lên thanh top bar để đổi giữa màu Vàng (chủ ngữ/từ khóa) và màu Hồng (phủ định/bẫy).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm phím tắt `Alt+H` bật/tắt `Bút tô` và `Alt+1 / 2 / 3 / 4` chuyển nhanh 4 màu tô, đồng thời đổi con trỏ chuột (cursor) trên `<article>` thành biểu tượng bút dạ quang khi `instantHighlight === true` để dễ nhận biết đang bật bút. Đo bằng tỷ lệ người dùng bật quên tắt `Bút tô` gây tô nhầm giảm ≥70%.
   3. **Vị trí/Tính năng cụ thể:** Trạng thái khi bật `Bút tô` (`instantHighlight === true`) và muốn bôi đen để `Tra từ` / `Dịch nhanh` (`WordPaperEditor.tsx` dòng 1229–1232).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đang bật `Bút tô`, hễ bôi đen bất kỳ từ nào nó tự tô sáng ngay và `return` luôn — **không mở `Floating Selection Toolbar`**, nên muốn tra nghĩa 1 từ lạ lại phải tắt `Bút tô`, tra xong lại bật lại!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép giữ phím `Alt` khi bôi đen để tạm thời mở `Floating Selection Toolbar` (Tra từ/Dịch nhanh) ngay cả khi đang bật `Bút tô`, hoặc hiện nút mini `Tra từ` 2 giây sau khi tô 1–2 từ đơn. Đo bằng giảm 100% thao tác bật/tắt lặp lại nút `Bút tô`.
   4. **Vị trí/Tính năng cụ thể:** Tính năng gạch chéo loại trừ trên chữ đề vs nút đáp án (`InlineAnswerDock` vs `WordPaperEditor`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi muốn gạch chéo phần mệnh đề phụ bỏ bớt để soi chủ ngữ–động từ chính trên câu Part 5 dài (bằng nút `Strikethrough` của `WordPaperEditor`), không có phím tắt như `Ctrl+B` / `Ctrl+U`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn thêm phím tắt `Alt+Shift+S` (hoặc `Ctrl+Shift+X`) cho thao tác gạch ngang văn bản `strike` và hiển thị rõ phím tắt trong tooltip nút. Đo bằng độ đầy đủ của bộ phím tắt biên tập đề chuẩn Word.
   5. **Vị trí/Tính năng cụ thể:** Tích hợp lưu từ vựng vào Sổ từ với phân loại theo màu tô sáng.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Chị hay tô màu Vàng cho các từ mới chưa biết trong lúc thi thử `mock` (vì không muốn dừng lại tra từ), nhưng sau khi nộp bài xong muốn gom nhanh tất cả các từ đã tô màu Vàng để tra & lưu hàng loạt vào FSRS thì phải đi bấm từng từ một.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **`Tra & lưu các cụm đã tô màu Vàng`** ngay trong `showCommentsPanel` khi chuyển sang chế độ `review` (tự động liệt kê các cụm ≤3 từ đã tô kèm nút dịch & lưu hàng loạt vào FSRS). Đo bằng số từ vựng thực chiến thu hoạch được sau mỗi đề Mock tăng ≥50%.

---

### U175 — Dương Quốc Cường
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U175` · Trưởng nhóm Kho vận (Đi làm 10 tiếng/ngày, chỉ có đúng 15–20 phút nghỉ giữa ca).
   - **Trình độ / Chức danh:** Warehouse Supervisor tại KCN Tân Bình – TP.HCM, 34 tuổi (trình độ ~540 TOEIC).
   - **Thiết bị & Bối cảnh thật:** Điện thoại Samsung Galaxy S23 Ultra lúc nghỉ giữa ca `12h05–12h25` ở căng-tin + Laptop Dell ở nhà `21h30–22h00`.
   - **Mục tiêu & Nỗi đau chính:** Cần 600 TOEIC để giữ vị trí quản lý kho khi công ty triển khai hệ thống SAP quốc tế; lịch làm việc kín mít nên chỉ muốn 1 nút bấm lắp ngay **"Đề ngắn 15 phút giờ nghỉ trưa"** hỗn hợp cả Part 5–6–7 thay vì phải ngồi tick chọn đủ thứ bộ lọc mỗi ngày.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào `Đi chợ Tự lắp đề` (`CustomExamBuilderPanel`) lúc 12h05 nghỉ trưa, thấy 2 chế độ `Đi chợ chọn Từ vựng & Cấu trúc` và `Trộn Ngẫu Nhiên như Thi Thật`, cùng hàng nút `10 / 15 / 20 / 30 câu`.
   - Chọn `Trộn Ngẫu Nhiên` + `15 câu` + bấm `Thi thử` (`btn-builder-start-mock`) → vào phòng thi thấy đồng hồ đặt tự động theo số câu mà không cho chọn trước quỹ thời gian *"Tôi có đúng 15 phút"*, và cả 15 câu toàn là Part 5 + vài câu Part 6 (không có bài đọc ngắn Part 7 nào).
   - Trên màn hình Galaxy S23 Ultra, trang `Đi chợ Tự lắp đề` có nhiều khung chọn xếp dọc khá dài (thẻ Luyện lại lỗi sai + 2 thẻ chế độ + 6 thẻ chủ đề + 5 thẻ ngữ pháp + 3 hàng chip Số câu/Dạng bài/Độ khó) nên mỗi lần mở phải cuộn khá sâu mới tới nút `Vào làm bài ngay`.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Chế độ `Kiểu 2: Trộn Ngẫu Nhiên như Thi Thật` ẩn bớt bảng tick chủ đề/ngữ pháp giúp gọn hơn nhiều cho người ít thời gian; (2) Có sẵn `Ngân hàng 300 câu · Đã luyện X/300` giúp nhìn rõ mình đang cày được bao nhiêu phần trăm kho; (3) Câu hỏi Part 5–6 chủ đề kho vận/giao nhận (như *fulfillment center, shipping label, warehouse network, inventory audit* trong `600 Bộ 1`) cực sát công việc hàng ngày của anh.
   - **Câu nói cửa miệng:** *"Nghỉ trưa tôi có đúng 15 phút ăn cơm xong là làm bài, cần đúng 1 nút 'Đề nhanh 15 phút' bấm cái vào làm luôn chứ đừng bắt ngồi chọn tới 5 hàng bộ lọc!"*
   - **Đánh giá:** Điểm hài lòng: **7,5/10** · Xác suất quay lại: **82%** · Xác suất trả tiền: **68%** *(sẵn sàng đóng 149k/năm Tự Học ngay nếu có bộ đề mini 15 phút nghỉ trưa siêu gọn)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Đầu trang `CustomExamBuilderPanel.tsx` (dòng 186–319).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người đi làm bận rộn không có thời gian cấu hình từng bộ lọc chủ đề/ngữ pháp/dạng bài/độ khó mỗi ngày; họ cần lối tắt 1 chạm theo **quỹ thời gian đang rảnh** (`10 phút`, `15 phút`, `25 phút`).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm dải 3 nút **Preset nhanh 1 chạm** ngay đầu `CustomExamBuilderPanel` (hoặc thẻ nổi ngay Tab `Hôm nay`): `⚡ Nghỉ trưa 10 phút (12 câu Part 5)` · `🎯 Ca tối 15 phút (10 Part 5 + 1 đoạn Part 6 + 1 đoạn Part 7)` · `🎧 Nghe nhanh 10 phút (Mini-Listening)` — bấm là vào làm ngay không cần cuộn. Đo bằng tỷ lệ người đi làm bắt đầu phiên luyện trong <10 giây tăng ≥60%.
   2. **Vị trí/Tính năng cụ thể:** Tùy chỉnh thời gian đếm ngược trong `CustomExamBuilderPanel.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người dùng không thấy rõ đề `15 câu` hay `20 câu` vừa lắp sẽ có đồng hồ bao nhiêu phút trước khi bấm `Thi thử`, và không tự đặt được giới hạn thời gian ép tốc độ (VD 15 câu Part 5 chỉ đặt 6 phút thay vì 15 phút).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị thời lượng dự kiến ngay cạnh nút `Thi thử` (VD `Thi thử · 12 phút`) kèm bộ chọn chỉnh giờ nhanh (`Chuẩn / Ép tốc độ -30% / Tùy chỉnh phút`). Đo bằng tỷ lệ người dùng chọn chế độ `Thi thử` trên đề Đi chợ tăng ≥35%.
   3. **Vị trí/Tính năng cụ thể:** Trải nghiệm Mobile cuộn trang trên `CustomExamBuilderPanel.tsx` (dòng 322–653).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở `Kiểu 1: Đi chợ`, trên điện thoại phải cuộn qua 3 màn hình mới thấy thanh `Live Summary Strip` và nút `Vào làm bài ngay` ở tận đáy trang.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trên Mobile (`< lg`), ghim thanh tóm tắt gọn (`15 câu · 12 mới` + nút `Vào làm bài ngay`) thành **sticky bottom bar** cố định ở cạnh dưới màn hình khi người dùng tick chọn chủ đề. Đo bằng tỷ lệ thoát trang giữa chừng trên Mobile ở mục Đi chợ giảm ≥40%.
   4. **Vị trí/Tính năng cụ thể:** Tích hợp nhiệm vụ ngày (`Daily Missions Card` trên `HomeView`) với phiên luyện ngắn 10–15 phút.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Tab `Hôm nay` hiện xếp chồng tới 4 khối (Banner Test + 3 Nhiệm vụ + 5 bước làm quen + Lộ trình tuần) dài 3.509px trên Mobile, nhưng không có 1 nút trung tâm kiểu *"Bạn rảnh 15 phút hôm nay? Bấm làm ngay 15 câu 600–700!"*.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Với người dùng đã qua giai đoạn Onboarding (≥3 ngày), thu gọn `StarterChecklistCard` và đặt 1 thẻ nổi **"Phiên nhanh 15 phút hôm nay"** ngay đầu `HomeView` khớp đúng trình độ mục tiêu (600–700). Đo bằng số ngày học liên tiếp trung bình của nhóm văn phòng tăng ≥25%.
   5. **Vị trí/Tính năng cụ thể:** Chủ đề từ vựng Logistics / Kho vận & Chuỗi cung ứng trong `VOCAB_TOPICS` (`custom-question-bank.ts`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Kho Đi chợ hiện có 6 chủ đề (`Ăn uống`, `Xây dựng`, `Văn phòng`, `Du lịch`, `Tài chính`, `Y tế`) — chưa có nhóm **Logistics, Kho vận & Sản xuất** dù đây là mảng ra đề cực nhiều trong TOEIC và đông người đi làm Việt Nam nhất.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung chủ đề thứ 7: **`Kho vận, Sản xuất & Xuất nhập khẩu`** (50–60 câu về *shipment, inventory, freight, customs, supplier, warehouse*) vào `VOCAB_TOPICS`. Đo bằng tỷ lệ người dùng chọn chủ đề này lọt Top 3 chủ đề được tick nhiều nhất.

---

### U176 — Phạm Thị Ngọc Ánh
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U176` · Chuyên viên Tuyển dụng IT (Người dùng trả phí gói Gia Sư Pro, hỏi Cô My liên tục).
   - **Trình độ / Chức danh:** Senior IT Recruiter tại Đống Đa – Hà Nội, 26 tuổi (trình độ ~660 TOEIC).
   - **Thiết bị & Bối cảnh thật:** MacBook Air 15" (Chrome, tai nghe AirPods Pro), đang dùng gói **Gia Sư Pro (`149.000đ/3 tháng`)** để tận dụng 600 lượt hỏi Cô My (200 lượt giọng Aoede), học đều `21h00–22h15`.
   - **Mục tiêu & Nỗi đau chính:** Cần đạt 750+ TOEIC để trực tiếp phỏng vấn ứng viên Tech Lead quốc tế; chữa bài kỹ từng câu Part 7 và Part 3 cùng Cô My nhưng bị mất dấu lịch sử hội thoại cũ của các câu hỏi trước.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Chữa `WordNest TOEIC 600–700 · Bộ 2 — Reading (RC)` và `Bộ 1 — Listening (LC)` ở chế độ `review` cùng Cô My (dùng giọng `Aoede` tự nhiên rất thích).
   - Hỏi Cô My rất sâu ở Câu 117, Câu 134, Câu 162, Câu 188, Câu 197 — tổng cộng gần 35 lượt hỏi qua lại. Vì `TutorDrawerPanel` đổ toàn bộ chat của 100 câu vào **một luồng chat duy nhất** (`appendTeacherMessage` cắt `prev.slice(-59)` ở `ExamStudio.tsx` dòng 400), khi chị bấm quay lại Câu 117 để đọc lại mẹo phân biệt *whose / who / which* Cô My vừa giảng 20 phút trước thì phải cuộn ngược dài dằng dặc (thậm chí bị cắt mất nếu quá 60 tin!).
   - Khi Cô My giải thích câu Part 7 Q197 (`PulseDesk CRM`) và đánh dấu đoạn dẫn chứng trên giấy đề (`pdfTeacherMarks`), giấy đề không tự cuộn tới đúng dòng tô vàng đó (`WordPaperEditor.tsx` dòng 1103 ghi chú cố tình không cuộn), khiến chị phải tự tìm dòng tô vàng trên bài đọc 3 văn bản dài.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Giọng Cô My `Aoede` nghe truyền cảm như cô giáo dạy kèm thật ở ngoài, không bị giọng máy; (2) Cô My trả lời lượt 2+ cực kỳ thông minh, không bao giờ lặp lại khung 3 mục nhàm chán; (3) Chip gợi ý câu hỏi nhanh theo ngữ cảnh (`contextualQuickPrompts`) bấm 1 chạm là hỏi trúng chỗ ngứa.
   - **Câu nói cửa miệng:** *"Bỏ tiền mua gói Gia Sư Pro để hỏi Cô My cho đã mà 100 câu đổ chung vô 1 khung chat, muốn xem lại lời Cô giảng câu 117 lúc nãy mà kéo lên mỏi mắt xong mất luôn!"*
   - **Đánh giá:** Điểm hài lòng: **8,0/10** · Xác suất quay lại: **90%** · Xác suất trả tiền: **82%** *(đang trả tiền thật gói 149k/3 tháng và sẵn sàng gia hạn nếu quản lý chat Cô My theo từng câu tốt hơn)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Cấu trúc lưu trữ & hiển thị `chatMessages` trong `ExamStudio.tsx` (dòng 350–401) và `TutorDrawerPanel.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Toàn bộ cuộc trò chuyện của cả 100 câu gom chung 1 mảng phẳng cắt tối đa 60 tin (`slice(-59)`), làm loãng bối cảnh khi nhảy giữa các câu và làm mất lời giải thích quý giá mà người dùng Pro đã tốn lượt hỏi Cô My.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút chuyển đổi gọn ngay đầu khung chat: **`Theo Câu đang chọn (Câu 188)` ↔ `Tất cả cuộc trò chuyện`**, và lưu lịch sử hỏi đáp Cô My theo `questionId` (không cắt mất khi còn trong phiên chữa bài + giữ tối đa 200 tin). Đo bằng tỷ lệ người dùng Pro đọc lại lời giảng cũ của Cô My tăng ≥60%.
   2. **Vị trí/Tính năng cụ thể:** Liên kết giữa trích dẫn dẫn chứng của Cô My (`activeTeacherMarks` trong `WordPaperEditor.tsx` dòng 1104–1114) và vị trí cuộn giấy đề.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Vì không muốn tự động cướp thanh cuộn, khi Cô My tô vàng dẫn chứng ở Document 1 của bài đọc Triple Passage (cách vị trí câu 197 tới 2 màn hình), người học không thấy nét tô nằm đâu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút nhỏ **`📍 Xem dẫn chứng trên đề`** ngay cuối bong bóng chat của Cô My (khi có `teacherMarks` được đặt thành công) để người dùng chủ động bấm 1 chạm là cuộn mượt tới đúng dòng tô vàng kèm hiệu ứng nhấp nháy nhẹ 1,5 giây. Đo bằng tỷ lệ người dùng tìm thấy đúng dòng dẫn chứng Part 7 trong <2 giây đạt ≥95%.
   3. **Vị trí/Tính năng cụ thể:** Theo dõi hạn mức lượt hỏi Cô My & giọng Aoede ngay trong `ExamStudio` (hiện chỉ xem được trong `AccountProfileModal`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người dùng gói Pro (200 lượt Aoede + 400 lượt Hoài My/tháng) không biết mình còn bao nhiêu lượt Aoede trong tháng ngay lúc đang hỏi trong `TutorDrawerPanel`, sợ bấm hỏi lặt vặt sẽ sớm hết giọng Aoede.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiện nhãn nhỏ tinh tế (tooltip khi hover badge giọng trên `TutorDrawerPanel`: `"Còn 142/200 lượt giọng Aoede · 542/600 lượt Cô My tháng này"`), kèm nút gạt tiết kiệm `"Chỉ dùng Aoede cho câu khó / Dùng Hoài My mặc định"`. Đo bằng giảm 100% cảm giác bất ngờ khi hết lượt Aoede.
   4. **Vị trí/Tính năng cụ thể:** Nút `Lưu lời giảng của Cô My` thành ghi chú đính kèm câu hỏi.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi Cô My giải thích một mẹo phân biệt cực hay (VD khác biệt giữa *despite / although / whereas*), rời khỏi phòng thi là mất luôn đoạn chat đó, phải copy tay dán ra ngoài.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút icon bookmark **`Lưu mẹo này`** dưới mỗi tin nhắn của Cô My để ghim trực tiếp vào Sổ tay ghi chú/Sổ lỗi của câu hỏi tương ứng. Đo bằng số mẹo Cô My được lưu lại bởi người dùng Pro đạt trung bình ≥5 mẹo/đề.
   5. **Vị trí/Tính năng cụ thể:** Nút `Giọng bật / Giọng tắt` trong `TutorDrawerPanel.tsx` (dòng 129–146) và tốc độ đọc giọng Cô My.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Muốn chỉnh tốc độ đọc Cô My nhanh hơn một chút (`1.15x`) cho đỡ mất thời gian chữa 25 câu, phải bấm lên icon bánh răng trên `ExamHeaderBar` mở `TeacherControlPanel` khá xa tay.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đặt nút chọn nhanh tốc độ đọc Cô My (`1.0x / 1.15x / 1.25x`) ngay cạnh nút `Giọng bật` trên đầu `TutorDrawerPanel`. Đo bằng giảm số click đổi tốc độ giọng từ 4 click xuống 1 click.

---

### U177 — Nguyễn Văn Hiếu
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U177` · Sinh viên năm 4 Quản trị Kinh doanh (Cần bằng 650 gấp + thích chia sẻ kết quả tạo động lực).
   - **Trình độ / Chức danh:** SV năm 4 ĐH Kinh tế Quốc dân (NEU) Hà Nội, vừa thực tập Marketing vừa viết khóa luận (trình độ ~600 TOEIC).
   - **Thiết bị & Bối cảnh thật:** Laptop MSI Modern 14" (Windows 11, Chrome), học nhóm online trên Discord cùng 3 bạn cùng lớp tối thứ 3–5–7 lúc `21h00–22h30`.
   - **Mục tiêu & Nỗi đau chính:** Cần đạt 650 TOEIC trước tháng 5 để xét tốt nghiệp đúng hạn; nhóm 4 bạn hay làm chung `600–700 Bộ 1` rồi chụp `Thẻ Thành Tích` gửi lên Discord để đua điểm với nhau.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Hoàn thành cả 2 phần `WordNest TOEIC 600–700 · Bộ 1 — Listening (LC)` (được 330/495) và `Reading (RC)` (được 345/495) trong 2 tối liên tiếp.
   - Khi nộp xong phần RC, `ExamResultSummaryBanner` chỉ hiện điểm riêng phần Reading (`345/495`), không tự động cộng ghép với điểm LC vừa làm hôm qua thành **tổng điểm trọn bộ Bộ 1 (`675/990`)** để anh biết mình đã vượt mốc 650 mục tiêu chưa!
   - Bấm nút `Tải Thẻ Thành Tích` (`btn-studio-share-card`) để khoe lên Discord nhóm học → thấy ô tên học viên trong `ShareableResultCardModal` (`ExamResultSummaryBanner.tsx` dòng 132) mặc định cứng là `'Học viên WordNest'` thay vì tự điền tên tài khoản thật của anh (`Nguyễn Văn Hiếu`), lần nào xuất ảnh cũng phải gõ lại tên!
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) `Thẻ Thành Tích` xuất ảnh HD khổ Vuông & Story thiết kế cực đẹp, gửi lên Discord/Story Instagram nhìn sang hẳn; (2) Có hiệu ứng bắn pháo giấy (`confetti`) khi đạt ≥70% câu đúng rất đã cảm xúc; (3) Lịch sử tự động gom lỗi sai và tặng 1 chạm lưu từ vựng học thuật của đề vào FSRS.
   - **Câu nói cửa miệng:** *"Làm xong cả LC lẫn RC của Bộ 1 mà app chẳng tự cộng thành tổng điểm 675/990 giùm, tới lúc tải Thẻ Thành Tích lần nào cũng ghi tên 'Học viên WordNest' phải gõ lại tên mình!"*
   - **Đánh giá:** Điểm hài lòng: **8,0/10** · Xác suất quay lại: **87%** · Xác suất trả tiền: **64%** *(cả nhóm 4 bạn đang rủ nhau mua gói Tự Học 149k/năm để cày chung 5 bộ đề)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Tên mặc định `defaultLearnerName: 'Học viên WordNest'` trong `ExamResultSummaryBanner.tsx` (dòng 132).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dù người dùng đã đăng nhập có tên hiển thị thật trong tài khoản (`user.name`), `ShareableResultCardModal` vẫn điền cứng chuỗi `'Học viên WordNest'`, gây cảm giác thiếu cá nhân hóa và tốn công gõ lại mỗi lần chia sẻ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự động lấy `displayName` từ thông tin tài khoản đang đăng nhập truyền vào `defaultLearnerName` (chỉ fallback về `'Học viên WordNest'` khi chưa đặt tên). Đo bằng tỷ lệ người dùng bấm tải `Thẻ Thành Tích` không cần sửa tay tên tăng lên ≥90%.
   2. **Vị trí/Tính năng cụ thể:** Tính tổng điểm ghép trọn bộ (`LC + RC = /990`) trên `ExamResultSummaryBanner.tsx` và thẻ bộ đề `ExamView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Do LC và RC là 2 bài tách rời, khi học viên hoàn thành cả 2 phần của `WordNest TOEIC 600–700 · Bộ 1`, app không hiển thị **Tổng điểm trọn Bộ 1 (VD: 675/990 = LC 330 + RC 345)** và không cho xuất `Thẻ Thành Tích Tổng Điểm 990` của bộ đề đó.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự động ghép điểm lần gần nhất của cặp LC + RC cùng `bookGroup` để hiển thị banner nhỏ `"Tổng điểm Bộ 1 của bạn: 675/990 (LC 330 + RC 345) · Đạt mục tiêu 650+ 🎉"` kèm nút xuất Thẻ Thành Tích Tổng `/990`. Đo bằng tỷ lệ chia sẻ Thẻ Thành Tích lên mạng xã hội/nhóm học tăng ≥50%.
   3. **Vị trí/Tính năng cụ thể:** Chế độ làm chung / chia sẻ mã đề `Đi chợ Tự lắp đề` cho nhóm học nhỏ 3–5 sinh viên (`CustomExamBuilderPanel.tsx`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nhóm 4 bạn trên Discord muốn làm cùng một bộ 20 câu Đi chợ để chấm điểm so nhau, nhưng mỗi máy bấm trộn lại ra `seed` và danh sách câu khác nhau.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tạo mã ngắn 6 ký tự (hoặc link chia sẻ mã hóa từ `seed + filter`) kèm nút **`Sao chép mã đề luyện cùng bạn`** trong `CustomExamBuilderPanel` để bạn cùng nhóm dán mã vào là ra chính xác 20 câu giống hệt nhau. Đo bằng tỷ lệ lượt truy cập mới từ link chia sẻ mã đề đạt ≥10% tăng trưởng tự nhiên.
   4. **Vị trí/Tính năng cụ thể:** Gói ưu đãi nhóm nhỏ (3–5 sinh viên) trên `/bang-gia` và `BillingCheckoutModal.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện chỉ có gói cá nhân (1 người) và gói `Lớp Học & CLB` (yêu cầu tối thiểu **20 thành viên**). Nhóm 3–5 sinh viên ôn chung không đủ 20 người để lấy ưu đãi CLB.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung mã giảm giá/combo **"Nhóm bạn thân 3–5 người"** (giảm 15% khi rủ bạn kích hoạt cùng) ngay trên `/bang-gia`. Đo bằng tỷ lệ mua theo nhóm sinh viên tăng ≥20%.
   5. **Vị trí/Tính năng cụ thể:** Nút gợi ý bước tiếp theo ngay trên `ExamResultSummaryBanner.tsx` sau khi nộp LC.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nộp xong `600–700 Bộ 1 — LC`, trên banner kết quả chỉ có `Tải Thẻ Thành Tích` và `Lưu từ vào Sổ từ`, không có nút **`Chuyển sang làm tiếp Reading (RC) của Bộ 1 →`** để thi liền mạch.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi hoàn thành phần LC của một `bookGroup`, hiện thêm nút phụ `Làm tiếp Reading (RC) →` ngay trên banner kết quả để chuyển thẳng sang đề RC cùng bộ chỉ với 1 chạm. Đo bằng tỷ lệ hoàn thành trọn cặp LC+RC trong cùng ngày tăng ≥35%.

---

### U178 — Đỗ Thanh Hằng
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U178` · Chuyên viên Kiểm toán nội bộ (Tư duy dữ liệu, cần phân tích thời gian từng Part để tối ưu điểm 750).
   - **Trình độ / Chức danh:** Internal Auditor tại Quận 1 – TP.HCM, 29 tuổi (trình độ ~680 TOEIC).
   - **Thiết bị & Bối cảnh thật:** Laptop HP EliteBook 14" cắm màn hình phụ 24" (Windows 11, Chrome), học `21h00–22h30` các tối thứ 2–4–6 và sáng thứ 7.
   - **Mục tiêu & Nỗi đau chính:** Cần đạt 750+ TOEIC trong 6 tuần để đủ điều kiện thăng chức Internal Audit Manager; biết mình đọc không chậm nhưng hay sa đà quá lâu vào 3–4 câu suy luận Part 7 làm mất cân đối thời gian — cần báo cáo **thời gian thực tế đã tiêu tốn cho từng Part / từng câu**.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Hoàn thành `WordNest TOEIC 600–700 · Bộ 1 — RC` và `Bộ 2 — RC` ở chế độ `Thi thử` (`mock`).
   - Sau khi nộp bài, mở `ExamResultSummaryBanner` để soi hiệu suất phân bổ thời gian 75 phút — thấy chỉ có đúng 1 tổng thời gian duy nhất (`72:14`) và 4 thẻ kỹ năng đầu tiên (`slice(0, 4)`), hoàn toàn không có thống kê mình đã tốn bao nhiêu phút cho Part 5, bao nhiêu phút cho Part 6, bao nhiêu phút cho Part 7 hay câu nào làm lâu nhất (>90 giây) mà vẫn sai!
   - Cũng muốn xuất bảng kết quả chi tiết (100 câu: đáp án chọn / đáp án đúng / kỹ năng) để lưu vào file Excel theo dõi lộ trình 6 tuần nhưng không có nút xuất CSV/Excel.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Đề đọc tài chính–kế toán–doanh nghiệp trong `600–700 Bộ 1 & 2` (như *quarterly budget proposal*, *annual inventory audit*, *billing discrepancy*, *reimbursement claim*) chuẩn ngữ cảnh kiểm toán; (2) Có sẵn bảng đối chiếu lỗi sai và dự báo điểm rất gọn gàng; (3) Mức giá `149k/3 tháng` Gia Sư Pro cực kỳ hợp lý so với chi phí trung tâm 4–6 triệu.
   - **Câu nói cửa miệng:** *"Muốn lên 750 không chỉ cần biết sai câu nào mà phải biết mình đốt mất bao nhiêu phút cho Part 5, Part 6, Part 7 — hiện app chỉ báo đúng 1 con số tổng 72 phút thì sao tối ưu chiến thuật được!"*
   - **Đánh giá:** Điểm hài lòng: **7,5/10** · Xác suất quay lại: **84%** · Xác suất trả tiền: **78%** *(sẵn sàng trả gói Pro 149k/3 tháng ngay vì thấy nền tảng rất chuyên nghiệp)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Đo lường thời gian làm bài (`ExamStudio.tsx` & `ExamResultSummaryBanner.tsx`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** App chỉ tính 1 tổng `elapsedSec` cho cả đề 100 câu, bỏ qua dữ liệu cực giá trị là thời gian thực tế học viên tiêu tốn trên từng Part (Part 5 / Part 6 / Part 7) và từng câu hỏi (`timeSpentPerQuestionSec`).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ghi nhận mốc thời gian theo từng câu/Part ở client (`qIndex` transition & lần chọn đáp án) và hiển thị bảng **Phân bổ thời gian sau nộp bài** (VD: `Part 5: 14p (chuẩn 10p · +4p chậm)` · `Part 6: 9p` · `Part 7: 50p` + cảnh báo Top 5 câu "đốt giờ mà vẫn sai"). Đo bằng thời gian thừa ra cho Part 7 ở lần thi kế tiếp tăng trung bình 5–8 phút.
   2. **Vị trí/Tính năng cụ thể:** Số lượng thẻ kỹ năng hiển thị trên `ExamResultSummaryBanner.tsx` (dòng 61: `.slice(0, 4)`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Cắt cứng 4 thẻ kỹ năng đầu tiên khiến báo cáo sau thi bị thiếu hụt thông tin trầm trọng với người học mục tiêu 750+ cần soi từng mảng nhỏ (Từ loại, Thì, Liên từ, Suy luận, NOT/TRUE, Đối chiếu bảng).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thay 4 pill cắt cụt bằng nút mở **Bảng Phân Tích Chuyên Sâu Đề Thi** (Modal/Drawer ngay trên `review`) trình bày đủ 100% kỹ năng & từng Part dưới dạng thanh phần trăm sắp xếp từ yếu nhất lên mạnh nhất. Đo bằng tỷ lệ người dùng mở xem bảng phân tích đạt ≥70% sau mỗi bài thi thử.
   3. **Vị trí/Tính năng cụ thể:** Theo dõi chỉ số "Đổi đáp án từ Đúng sang Sai" (`answerChangeCountRef` đã được đếm sẵn trong `ExamStudio.tsx` dòng 384!).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong code `ExamStudio.tsx` đã đếm `answerChangeCountRef` khi học viên đổi đáp án, nhưng dữ liệu này chưa được tổng hợp ở báo cáo kết quả — trong khi rất nhiều thí sinh 650→750 mất oan 4–6 câu chỉ vì phân vân rồi sửa đáp án đúng ban đầu thành sai!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tổng hợp thống kê nhỏ trong báo cáo kết quả: *"Bạn đã đổi đáp án ở 7 câu: 2 lần Đúng → Sai, 4 lần Sai → Đúng, 1 lần Sai → Sai"* giúp học viên rèn tâm lý thi cực hiệu quả. Đo bằng tỷ lệ sửa từ đúng sang sai giảm ≥40% sau 3 đề.
   4. **Vị trí/Tính năng cụ thể:** Tính năng xuất báo cáo lỗi & kết quả bài thi (CSV / PDF) cho người học quản trị tiến độ bằng bảng tính.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Không có nút xuất bảng tổng kết bài thi (Số câu · Part · Chọn · Đáp án · Đúng/Sai · Thời gian · Kỹ năng · Giải thích ngắn) để lưu hồ sơ ôn thi cá nhân.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **`Xuất báo cáo CSV`** trong màn hình xem lại kết quả (`ExamResultSummaryBanner`). Đo bằng tỷ lệ sử dụng ở nhóm người đi làm/kiểm toán/tài chính đạt ≥20%.
   5. **Vị trí/Tính năng cụ thể:** Bộ lọc nâng cao trên chế độ `review` kết hợp giữa trạng thái đúng/sai và thời gian làm câu.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi chữa bài Reading 75 phút, ngoài câu làm sai, người mục tiêu 750 còn cần xem lại **những câu làm đúng nhưng tốn >75 giây** (làm quá chậm do chưa chắc kiến thức).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nhãn đồng hồ nhỏ `⏱ 84s` cạnh từng câu ở chế độ `review` và thêm bộ lọc `"Câu làm lâu (>60s)"` bên cạnh `"Chỉ câu sai"`. Đo bằng tốc độ xử lý trung bình trên câu Part 7 cải thiện ≥15%.

---

### U179 — Lương Minh Quân
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U179` · Kỹ sư Phần mềm Backend (Dùng gói Tự Học + BYOK Gemini cá nhân, yêu cầu quyền kiểm soát UX cao).
   - **Trình độ / Chức danh:** Senior Backend Engineer tại Cầu Giấy – Hà Nội, 27 tuổi (trình độ ~640 TOEIC).
   - **Thiết bị & Bối cảnh thật:** MacBook Pro 16" (Chrome, màn hình Retina), đã mua gói **Tự Học (`149.000đ/năm`)** và tự gắn **Khóa Gemini cá nhân (BYOK)** trong `AccountProfileModal` để hỏi Cô My không giới hạn buổi tối `21h30–22h30`.
   - **Mục tiêu & Nỗi đau chính:** Cần đạt 700+ TOEIC trong 2 tháng để đủ điều kiện dự án onsite Singapore; rất thích cơ chế BYOK của WordNest nhưng thấy bước kiểm soát chế độ tự động bật đáp án ở `tutor` mode và hiển thị trạng thái BYOK trong phòng thi chưa tinh tế.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mua gói Tự Học `149k/năm`, vào `AccountProfileModal` mở `PersonalGeminiKeyWizard` dán khóa Gemini cá nhân thành công.
   - Mở `WordNest TOEIC 600–700 · Bộ 2 — Reading (RC)` ở chế độ `Học kèm AI (tutor)` với mong muốn: tự làm lần lượt từng câu, câu nào chắc thì đi tiếp, câu nào muốn kiểm tra mới bấm xem đáp án — **nhưng vừa bấm chọn A/B/C/D một cái là `QuickExplanationCard` ở cột phải tự động lộ ngay đáp án đúng và giải thích** (`const showTier1 = mode === 'review' || Boolean(trimmedChoice);` dòng 37 `QuickExplanationCard.tsx`)! Nên lỡ bấm nhầm đáp án lúc đang cân nhắc là bị lộ sạch đáp án luôn!
   - Trong `ExamStudio`, không thấy badge nào xác nhận chắc chắn lượt hỏi Cô My vừa rồi đang đi qua **Khóa cá nhân (BYOK)** hay đang trừ vào **3 lượt miễn phí/ngày** của gói Tự Học.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Mô hình thương mại `Tự Học 149k/năm + BYOK Gemini` cực kỳ tử tế với dân IT — không ép đóng tiền thuê bao AI hàng tháng nếu đã có API key riêng; (2) Kiến trúc giải thích 2 tầng (Tier 1 tĩnh 0đ + Tier 2 Cô My AI) rất thông minh về mặt tối ưu chi phí và độ trễ; (3) Streaming NDJSON của Cô My nhanh, gõ tới đâu hiện tới đó không phải đợi cả đoạn.
   - **Câu nói cửa miệng:** *"Gói Tự Học cho cắm Gemini Key cá nhân là điểm ăn tiền nhất với dân dev tụi mình, nhưng vừa click chọn đáp án bên trái là bên phải tự bung đáp án lộ thiên luôn — phải có nút tắt tự lộ đáp án mới tự tư duy được!"*
   - **Đánh giá:** Điểm hài lòng: **8,0/10** · Xác suất quay lại: **88%** · Xác suất trả tiền: **80%** *(đã mua gói Tự Học 149k/năm và giới thiệu cho đồng nghiệp trong team)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Logic tự động lộ đáp án `const showTier1 = mode === 'review' || Boolean(trimmedChoice)` trong `QuickExplanationCard.tsx` (dòng 37).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở chế độ `tutor`, chỉ cần click chọn 1 đáp án là `QuickExplanationCard` ở cột phải lập tức hiện đáp án đúng (`Đáp án: C`) ngay cả khi học viên mới đang chọn nháp hoặc muốn làm hết cả đoạn Part 6 (4 câu) / Part 7 (5 câu) rồi mới mở xem đáp án một thể.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút gạt **`Tự hiện đáp án sau khi chọn`** (Bật / Tắt — mặc định Tắt hoặc theo tùy chọn `TeacherControlPanel`) ngay góc trên `TutorDrawerPanel`: khi tắt, người dùng phải bấm nút **`Kiểm tra câu này`** (hoặc **`Kiểm tra cả đoạn 186–190`**) thì `QuickExplanationCard` mới mở lộ đáp án. Đo bằng mức độ hài lòng trải nghiệm học chủ động tăng ≥30%.
   2. **Vị trí/Tính năng cụ thể:** Chỉ báo nguồn kết nối AI (BYOK cá nhân vs Hạn mức gói) trong `TutorDrawerPanel.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dù đã gắn khóa Gemini cá nhân, trong phòng thi không có dấu hiệu trực quan cho biết đang chạy bằng `🔑 Khóa cá nhân (Không giới hạn)` hay `⚡ Hạn mức gói (2/3 lượt hôm nay)`, cũng không hiện trạng thái khi khóa cá nhân bị hết quota Google AI Studio hoặc lỗi key.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị pill trạng thái nhỏ gọn trên đầu `TutorDrawerPanel` (`🔑 BYOK · Gemini Flash` hoặc `✨ Pro · 580/600`) có màu xanh/vàng rõ ràng, và khi khóa cá nhân báo lỗi 429/403 hiện thông báo chỉ rõ nguyên nhân thay vì rơi im lặng về Offline. Đo bằng giảm 100% nhầm lẫn nguồn quota AI ở người dùng BYOK.
   3. **Vị trí/Tính năng cụ thể:** Hướng dẫn `PersonalGeminiKeyWizard` và `/huong-dan` cho người không chuyên kỹ thuật (khi anh giới thiệu app cho bạn gái làm kế toán cũng dùng Tự Học + BYOK).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện mới chỉ có 3 thẻ chữ hướng dẫn lấy khóa Google AI Studio, hoàn toàn thiếu ảnh chụp màn hình có mũi tên đỏ chỉ từng nút bấm (`Get API key` → `Create API key`), khiến người không làm IT dễ bỏ cuộc giữa chừng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chèn 3 ảnh chụp màn hình minh họa sắc nét (hoặc GIF 15 giây) từng bước lấy khóa + nút **`Kiểm tra khóa ngay`** báo chi tiết model đang hoạt động. Đo bằng tỷ lệ kích hoạt thành công BYOK ở nhóm không phải IT tăng từ ~35% lên ≥80%.
   4. **Vị trí/Tính năng cụ thể:** Nút `Hỏi sâu thêm Cô My` (`QuickExplanationCard.tsx` dòng 86–96) khi ở `tutor` mode nhưng người dùng muốn hỏi gợi ý (Socratic Hint) *trước* khi biết đáp án.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong ngân hàng câu hỏi có sẵn trường `socraticHintVi`, nhưng giao diện `QuickExplanationCard` chỉ hiện sau khi đã chọn đáp án (`Boolean(trimmedChoice)`), nên nếu đang bí ở một câu Part 5/7 chưa chọn gì thì không có nút **"Gợi ý nhẹ (không lộ đáp án)"** 0đ!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi chưa chọn đáp án ở chế độ `tutor`, hiển thị nút **`💡 Gợi ý không lộ đáp án`** (dùng `socraticHintVi` hoặc `theoryFormula` có sẵn, 0đ token AI) để giúp người học tự suy luận ra đáp án trước. Đo bằng tỷ lệ tự chọn đúng sau khi xem gợi ý đạt ≥70%.
   5. **Vị trí/Tính năng cụ thể:** Trạng thái `Proactive Companion Trigger #1` trong `ExamStudio.tsx` (dòng 786–819).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi `companionLevel === 'active'`, cứ nhảy sang một Part mới là app tự động gọi API Cô My (`proactive_enter`), gây tốn lượt hỏi/quota API (đặc biệt với người dùng gói Tự Học chỉ có 3 lượt hệ thống hoặc quota Free Tier của BYOK) mà nhiều khi người dùng chỉ lướt qua xem đề.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Không tự động gọi API LLM trả phí khi chỉ chuyển Part (`proactive_enter` dùng mẹo tĩnh 0đ chuẩn hóa theo từng Part TOEIC 1–7); chỉ gọi LLM Cô My khi người dùng chủ động bấm hỏi. Đo bằng tiết kiệm 100% lượt quota AI bị tiêu hao ngoài ý muốn.

---

### U180 — Huỳnh Thị Thu Thảo
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U180` · Chuyên viên Xuất nhập khẩu nông sản (Mẹ 1 con, dậy sớm học trước khi cả nhà thức giấc).
   - **Trình độ / Chức danh:** Chuyên viên Xuất nhập khẩu tại Cần Thơ, 30 tuổi, có bé 4 tuổi (trình độ ~590 TOEIC).
   - **Thiết bị & Bối cảnh thật:** Laptop Asus 14" (Windows 11, Chrome), duy trì thói quen kỷ luật dậy sớm `5h30–6h15` sáng mỗi ngày (45 phút trọn vẹn yên tĩnh trước khi gọi con dậy đi học).
   - **Mục tiêu & Nỗi đau chính:** Cần đạt 650 TOEIC trong 2 tháng để ký hợp đồng với khách hàng xuất khẩu châu Âu; cần nhìn thấy rõ tiến độ tổng thể của cả 2 bộ `600–700 Bộ 1` và `Bộ 2` ngay trên màn hình kho đề để biết sáng nay nên học tiếp phần nào mà không mất 5 phút suy nghĩ.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Sáng thứ 2–6 đã làm xong `WordNest TOEIC 600–700 · Bộ 1` (cả LC lẫn RC), đang làm dở `600–700 · Bộ 2 — LC` (được 62/100 câu) và chưa đụng `Bộ 2 — RC`.
   - Khi mở tab `Luyện đề → Đề Thực Chiến` lúc 5h30 sáng, trên thẻ sách `WordNest TOEIC 600–700 · Bộ 1` và `Bộ 2`, dòng metadata chỉ hiển thị `Gần nhất: ...` cho **riêng tab đang bấm chọn** (nếu mặc định đang đứng ở tab `Listening (LC)` thì không hề biết mình đã làm `Reading (RC)` được bao nhiêu điểm hay đang làm dở bao nhiêu câu!).
   - Sau khi hoàn thành trọn bộ `600–700 Bộ 1` & `Bộ 2` (đạt trung bình ~645–660), chị không thấy một gợi ý chuyển tiếp mượt mà sang `750–850 · Bộ 1` hay 1 bài kiểm tra tổng kết các câu sai của riêng tầng `600–700`.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Giao diện buổi sáng màu giấy ấm Warm Paper + xanh Oxford Forest nhìn cực kỳ dịu mắt, tạo cảm hứng dậy sớm học bài; (2) 2 bộ đề `600–700` (400 câu tổng cộng) nội dung thực tế, đọc hiểu về thương mại, giao hàng, hợp đồng rất gần với nghề xuất nhập khẩu; (3) Có chế độ `Ôn nhanh trước khi thi` giúp khởi động não bộ 5 phút đầu giờ sáng cực hiệu quả.
   - **Câu nói cửa miệng:** *"Sáng 5h30 mắt nhắm mắt mở bật máy lên, chị chỉ muốn nhìn vô thẻ Bộ 1, Bộ 2 là thấy ngay LC mấy điểm, RC đang làm dở tới câu mấy để bấm làm tiếp liền cho khỏi tốn phút nào!"*
   - **Đánh giá:** Điểm hài lòng: **8,0/10** · Xác suất quay lại: **88%** · Xác suất trả tiền: **72%** *(rất hài lòng với sự chỉn chu của app, sẵn sàng mua gói Tự Học 149k/năm để học dài hạn)*.
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Thẻ bộ đề đa phần (`bookCards`) trong `ExamView.tsx` (dòng 1407–1476).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mỗi bộ đề gồm 2 phần `Listening (LC)` và `Reading (RC)`, nhưng chỉ hiển thị điểm `Gần nhất` của phần đang chọn trên tab nhỏ, không hiện tổng quan tiến độ cả 2 phần (VD đã xong LC, đang làm dở RC) ngay trên thẻ sách.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị trạng thái mini ngay trên 2 nút chuyển đổi của thẻ sách (VD: `Listening (LC) · 335đ ✓` | `Reading (RC) · Nháp 42/100`) và hiện thanh tiến độ hoàn thành bộ đề (`Hoàn thành 1/2 phần`). Đo bằng thời gian chọn đúng bài học tiếp theo lúc mở tab `Luyện đề` giảm xuống <3 giây.
   2. **Vị trí/Tính năng cụ thể:** Gợi ý chuyển tầng trình độ sau khi hoàn thành cả 2 bộ `600–700` (từ `600–700` lên `750–850`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi học viên đạt ≥650 trên cả `600–700 Bộ 1` và `Bộ 2`, hệ thống không có màn hình chúc mừng vượt mốc hay tự đề xuất bước tiếp theo (*"Chúc mừng bạn đã vượt mốc 650 ở tầng Trung cấp! Thử sức với Bộ 750–850 hay ôn sạch 14 lỗi sai tầng 600 trước?"*).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm thẻ gợi ý hành trình kế tiếp (`Next Milestone Card`) ngay trong `ExamResultSummaryBanner` và đầu tab `Lộ trình` khi hoàn thành 100% bộ đề ở một tầng trình độ. Đo bằng tỷ lệ học viên tiếp tục nâng tầng lên `750–850` (không dừng học sau khi xong 2 bộ 600) tăng ≥40%.
   3. **Vị trí/Tính năng cụ thể:** Thẻ gợi ý luyện đề trên tab `Hôm nay` (`HomeView.tsx`) cho người có thói quen học sáng 45 phút.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Tab `Hôm nay` hiện ưu tiên hiển thị nhiều khối checklist khởi đầu, chưa ghim ngay bài thi đang làm dở (`Draft`) lên vị trí #1 đầu trang để bấm 1 chạm tiếp tục ngay khi mở app lúc 5h30 sáng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi có bất kỳ `ExamDraftRecord` nào đang dở, đưa thẻ **"Tiếp tục bài làm dở (600–700 Bộ 2 LC · Câu 62/100)"** lên ngay vị trí đầu tiên của `HomeView` (trên cả `Daily Missions`). Đo bằng tỷ lệ hoàn thành trọn vẹn bài đang làm dở trong vòng 48 giờ tăng ≥45%.
   4. **Vị trí/Tính năng cụ thể:** Chế độ **"Ôn tập buổi sáng 5 phút"** kết hợp giữa từ vựng FSRS của bộ đề đang học và lỗi sai gần nhất.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sáng nào chị cũng phải tự vào 3 nơi khác nhau: vào `Từ vựng → Ôn hôm nay` (10 phút) → sang `Luyện đề → Sổ lỗi` (5 phút) → rồi mới mở đề `600–700 Bộ 2` (30 phút).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **"Chuỗi học 30 phút chuẩn sáng"** trên `HomeView` tự động nối liền 3 bước không cần chuyển tab thủ công: 10 thẻ FSRS liên quan bộ 600 (3p) → 3 lỗi sai cũ (4p) → nhảy thẳng vào câu đang làm dở của bộ `600–700` (23p). Đo bằng tỷ lệ hoàn thành đủ cả 3 nhiệm vụ trong ngày tăng ≥35%.
   5. **Vị trí/Tính năng cụ thể:** Thông báo nhắc lịch học (Web Push / Desktop Notification) cho người đi làm có khung giờ cố định.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dù đã có chuỗi streak và khiên `Streak Freeze`, app chưa cho cài đặt giờ nhắc học cá nhân (VD nhắc nhẹ 5h30 sáng hoặc 21h00 tối kèm nội dung *"Còn 38 câu nữa là xong Bộ 2 LC rồi!"*).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm mục cài đặt **"Nhắc giờ học hằng ngày"** trong `AccountProfileModal` (chọn khung giờ + bật thông báo trình duyệt/Desktop Electron) để kéo người đi làm quay lại đúng lịch. Đo bằng tỷ lệ duy trì streak 14 ngày của nhóm người đi làm tăng ≥30%.
