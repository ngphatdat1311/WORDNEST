# Cohort 10 (`U271–U300`): Thẩm Định Chiến Lược Sản Phẩm, Hệ Sinh Thái Giáo Viên / B2B / CLB & Định Hướng Wave 2 — WordNest v3.1.0

> **Phạm vi thẩm định chiến lược:** Toàn bộ 30 lãnh đạo đào tạo — gồm **10 Giảng viên Tiếng Anh Đại học (`U271–U280`)**, **10 Chủ nhiệm CLB Tiếng Anh sinh viên & Thủ lĩnh cộng đồng tự học (`U281–U290`)**, và **10 Chủ trung tâm luyện thi vừa & nhỏ, Trưởng bộ môn Cao đẳng nghề & Quản lý L&D doanh nghiệp (`U291–U300`)** — đã trực tiếp trải nghiệm và kiểm định **WordNest v3.1.0** (bản thương mại Web-First `COMMERCIAL_BUILD=true`, `NEXT_PUBLIC_SHOW_IELTS=false`), đối chiếu sát thực trạng mã nguồn (`AdminPortalShell.tsx`, `AdminCommercialCockpit.tsx`, `CommercialCouponsTab.tsx`, `BillingCheckoutModal.tsx`, `billing-catalog.ts`, `ShareableResultCardModal.tsx`, `SpeakingWritingStudio.tsx`) và bài toán thực tế của đội ngũ khởi nghiệp **ngân sách 5.000.000 VNĐ · Web-First · Cloudflare Free Tier · PayOS VietQR**.

---

## Bảng Tổng Hợp Chiến Lược Cohort 10 (`U271–U300`)

| Chỉ số tổng hợp chiến lược (n = 30 lãnh đạo đào tạo) | Kết quả thực nghiệm | Phân tích theo nhóm đối tượng |
|---|---|---|
| **Điểm hài lòng định hướng hiện tại TB** | **7,81 / 10** | Chủ CLB & Cộng đồng cao nhất (`8,19/10`), Giảng viên ĐH (`7,66/10`), Chủ trung tâm & L&D (`7,58/10`) |
| **Xác suất đưa vào lớp / CLB khi có Teacher Portal** | **85,3%** | Nhóm CLB đạt `91,0%`, Giảng viên ĐH đạt `83,0%`, Trung tâm & L&D đạt `82,0%` |
| **Xác suất ký gói B2B/CLB (`39k/HV`) hoặc Affiliate (20–30%)** | **74,7%** | Nhóm CLB/Cộng đồng sẵn sàng cao nhất (`81,5%`), Trung tâm & L&D (`75,5%`), Giảng viên ĐH (`67,0%`) |

### Tỷ Lệ Phiếu Bầu Ưu Tiên Hướng Đi Wave 2 (n = 30 phiếu)

| Hướng đi Wave 2 được đề xuất | Số phiếu | Tỷ lệ | Luận điểm chiến lược cốt lõi từ Cohort 10 |
|---|---:|---:|---|
| **1. TOEIC 4 kỹ năng (Speaking & Writing)** | **12 / 30** | **40,0%** | Tận dụng ngay khung `SpeakingWritingStudio.tsx` đã có sẵn (chỉ đổi prompt & thang điểm 0–200), đánh đúng làn sóng các trường ĐH (UEH, BK, Luật, Ngân hàng) và doanh nghiệp yêu cầu chuẩn TOEIC 4 kỹ năng, **tránh đụng đầu trực diện với Prep / IELTS Fighter ở mảng IELTS vốn đốt marketing cực lớn**. |
| **2. Mở rộng sâu TOEIC L&R + Hệ sinh thái Teacher/CLB** | **9 / 30** | **30,0%** | Với vốn 5 triệu, dàn trải sớm sẽ loãng; cần lên **10–12 bộ đề thực chiến**, mở **Teacher/CLB Portal + Bảng xếp hạng + Giao bài + Affiliate** và tách luyện từng Part lẻ để chiếm trọn phân khúc TOEIC sinh viên và thu dòng tiền B2B/CLB bền vững trước. |
| **3. Tiếng Anh Giao tiếp Công sở (Business English)** | **5 / 30** | **16,7%** | Nối dài vòng đời khách hàng (LTV) ngay sau khi lấy chứng chỉ TOEIC; tận dụng giọng `Aoede` của Cô My cho kịch bản nhập vai họp/viết email/phỏng vấn và mở rộng hợp đồng L&D doanh nghiệp IT/FDI. |
| **4. IELTS Academic** | **4 / 30** | **13,3%** | Khai thác sẵn 8 bộ từ vựng IELTS đang có trong `vocab-deck-catalog.ts` và lõi chấm 4 tiêu chí sẵn trong `SpeakingWritingStudio.tsx` để đánh phân khúc IELTS bình dân `59k–149k` cho sinh viên Ngoại thương, FPT và tỉnh lẻ. |

### Top 3 Lợi Thế Cạnh Tranh Mạnh Nhất (Unfair Advantage) Trước Study4 / Prep / Duolingo / Quizlet
1. **Vòng lặp học khép kín "1 chỗ làm hết" ở mức giá sinh viên (`149k/năm · 59k/tháng`):** Study4 mạnh cộng đồng & đề trắc nghiệm nhưng thiếu FSRS v5 tích hợp và gia sư giọng nói; Prep mạnh giáo trình video nhưng giá `4–10 triệu`; Duolingo không luyện sát đề TOEIC; Quizlet chỉ có thẻ từ rời rạc. WordNest gom **Đề sạch bản quyền + Audio 4 giọng + Loa từng câu + Bôi đen lưu FSRS v5 + Nghe chép YouTube + Cô My giọng Aoede 2 tầng (giải tĩnh 0đ + hỏi sâu 1-1)** với giá bằng 1–3 ly trà sữa.
2. **Kiến trúc "sạch 100% bản quyền & chi phí cận biên gần 0đ" (Web-First + Cloudflare Free Tier + giải tĩnh 2 tầng):** Không lo rủi ro bị đánh sập bản quyền sách ETS/Hackers khi bán B2B vào trường đại học, CLB sinh viên hay doanh nghiệp FDI; tốc độ ra đề mới OTA nhanh và biên lợi nhuận cao giúp chịu được cạnh tranh giá dài hạn.
3. **Gia sư 1-1 Cô My tách 2 nhịp tự nhiên (`Aoede` + nhớ 6 lượt + chấm điểm yếu 7 Part):** Tạo cảm giác "có người thật ngồi kèm bên cạnh" cho nhóm sinh viên tự học buổi tối ở ký túc xá và người đi làm bận rộn — điều mà kho đề tĩnh truyền thống không mang lại được.

### Top 3 Khoảng Trống Lớn Nhất Đang Chặn Đường B2B / Giáo Viên / CLB
1. **Hệ thống chỉ có 2 vai trò `learner` và `admin` (`AdminPortalShell.tsx`), hoàn toàn trắng `Teacher / Club Leader Portal`:** Thầy cô và Chủ nhiệm CLB chưa có nơi giao bài tập tuần, không xem được ai đã làm bài hay sắp rớt streak/quên ôn FSRS, không có bảng xếp hạng CLB, không đổi/thu hồi được mã ghế khi thành viên nghỉ, và không tải được đề nội bộ riêng cho lớp.
2. **Đứt gãy phễu mua gói nhóm (`39k/HV`, `CLUB_MIN_MEMBERS = 20`) & thiếu cơ chế Affiliate / Chứng từ đoàn thể:** Trên `/bang-gia`, thẻ `Lớp Học & CLB` lại để nút `"Nhập mã kích hoạt CLB"` (chỉ dành cho SV *đã có mã*), thiếu nút đăng ký báo giá/tư vấn B2B, thiếu gói theo học kỳ (4 tháng) hoặc lớp nhỏ 10–15 HV, thiếu biên lai/hóa đơn điện tử cho Đoàn-Hội/Doanh nghiệp, và `CommercialCouponsTab.tsx` chưa hỗ trợ theo dõi hoa hồng Affiliate `20–30%` cho GV/BCN CLB.
3. **Lời hứa "Thẻ chứng nhận tên CLB" & vòng lặp lan truyền 0đ chưa khép kín (`ShareableResultCardModal.tsx`):** Trong bảng giá cam kết *"Thẻ chứng nhận tên CLB"*, nhưng thực tế Canvas `ShareableResultCardModal.tsx` đang khóa cứng dòng `WORDNEST · TOEIC ACADEMY` và `wordnest.vn · Luyện TOEIC cùng Cô My`, chưa in tên/logo CLB, chưa gắn mã QR giới thiệu cá nhân (`?ref=...`) và chưa có chế độ "Thi thử đồng loạt cả lớp/CLB".

---

## Hồ Sơ & Đánh Giá Chi Tiết 30 Lãnh Đạo Đào Tạo (`U271–U300`)

---

### U271 — TS. Lê Hoàng Nam (Giảng viên chính Khoa Ngoại ngữ · ĐH Bách Khoa Hà Nội)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U271` · TS. Lê Hoàng Nam · Giảng viên chính Khoa Ngoại ngữ, Đại học Bách Khoa Hà Nội; trực tiếp phụ trách 4 lớp Tiếng Anh chuẩn đầu ra TOEIC (quy mô **95–120 sinh viên/lớp**, mục tiêu 550–650 điểm).
   - **Thiết bị & Bối cảnh thẩm định:** Laptop ThinkPad X1 Carbon (Chrome) tại văn phòng khoa + iPad Pro khi đi giảng trên giảng đường D9.
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Mỗi kỳ quản lý gần 450 sinh viên khối kỹ thuật vốn lười học từ vựng và hay copy đáp án bài tập về nhà trên Google Forms; cần một nền tảng Web không phải cài đặt nặng máy để giao bài luyện đề hàng tuần, kiểm soát gian lận và phát hiện sớm nhóm sinh viên nguy cơ trượt chuẩn đầu ra trước tuần thứ 8.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Đọc toàn bộ `/gioi-thieu`, `/bang-gia`, `/chinh-sach-bao-mat` để đánh giá tính pháp lý bản quyền khi giới thiệu trong trường công lập.
   - Mở `BillingCheckoutModal` kiểm tra tab `Mã kích hoạt CLB`, xem cấu hình `CLUB_PRICE_PER_MEMBER_VND = 39_000` và `CLUB_MIN_MEMBERS = 20`.
   - Kiểm tra cấu trúc phân quyền trong `AdminPortalShell.tsx` (`'learner' | 'admin'`), mở `ExamView` (làm thử 20 câu `WordNest TOEIC 600–700 · Bộ 1` chế độ `Thi thử (mock)`), `ProgressView` (xem bảng 7 Part) và `SpeakingWritingStudio.tsx`.

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Kho đề **100% sạch bản quyền** (`SHOW_EXTERNAL_COPYRIGHTED_EXAMS = false`) là điều kiện tiên quyết để giảng viên trường đại học công lập dám đưa vào đề cương học phần mà không sợ rắc rối thanh tra bản quyền như khi dùng sách ETS scan.
     2. Chế độ **Web-First chạy thẳng trình duyệt** giúp 120 sinh viên phòng máy hoặc dùng laptop cấu hình thấp vào học trong 10 giây, không vướng quyền Admin cài phần mềm.
     3. Vòng khép kín từ câu làm sai trong `ExamStudio` → lưu từ vào FSRS v5 → bảng phân tích điểm yếu 7 Part giải quyết đúng bệnh "làm đề xong vứt đó" của sinh viên Bách Khoa.
   - **Nhận định thẳng thắn từ góc nhìn chủ lớp:** *"Định vị TOEIC-First sạch bản quyền và giá 149k/năm là cực thông minh, nhưng nếu tôi mang vào lớp 110 sinh viên Bách Khoa hôm nay thì tôi... mù thông tin hoàn toàn! Không có trang giảng viên xem ai làm bài tuần này, ai mới 350 điểm thì tôi không thể đưa vào điểm chuyên cần được."*
   - **Điểm hài lòng hiện tại:** `7,4 / 10` · **Xác suất đưa vào lớp khi có Teacher Portal:** `80%` · **Xác suất ký gói B2B/CLB hoặc giới thiệu chính thức:** `60%` · **Phiếu chọn Wave 2:** `TOEIC 4 kỹ năng (Speaking & Writing)` *(do Bách Khoa đã áp dụng rộng rãi chuẩn TOEIC 4 kỹ năng cho chương trình tiên tiến & chất lượng cao)*.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** Phân quyền hệ thống trong `AdminPortalShell.tsx` (hiện chỉ có `'learner' | 'admin'`) và trang quản trị lớp học.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Giảng viên đại học không thể dùng chung tài khoản `admin` tổng của WordNest vì lộ dữ liệu doanh thu và học viên ngoài trường, còn dùng tài khoản `learner` thì không thấy được danh sách sinh viên lớp mình.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung vai trò `teacher` độc lập kèm route `/giao-vien` tối giản (chạy trên cùng Cloudflare D1): tạo mã lớp 6 ký tự (`BK-K69-01`), xem bảng danh sách tối đa 150 SV/lớp với 4 cột cốt lõi (`Họ tên/MSSV`, `Điểm dự báo`, `Số thẻ FSRS đã ôn tuần này`, `Trạng thái bài tập tuần`). Đo hiệu quả bằng thời gian giảng viên chấm điểm chuyên cần 100 SV giảm từ 3 giờ xuống `< 5 phút`.
   2. **Vị trí/Tính năng cụ thể:** Luồng giao bài tập về nhà từ `ExamView` / `CustomExamBuilderPanel.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Giảng viên muốn mỗi tuần giao đúng 1 nhiệm vụ nhỏ (VD: *Part 5–6 đề 600 Bộ 1*, hoặc *30 câu Ngữ pháp Thì & Từ loại*, hạn nộp 23:59 Chủ nhật), nhưng hiện học viên phải tự tìm đề, mạnh ai nấy làm và không có dấu mốc thời gian nộp bài.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút `"Giao bài cho lớp"` cho vai trò `teacher`, cho phép chọn 1 Part lẻ hoặc 1 gói từ `custom-question-bank.ts` + đặt `deadline` + bật chế độ bắt buộc `Thi thử (mock)` khóa xem đáp án đến khi nộp; xuất tự động bảng điểm Excel (`MSSV, Điểm, Thời gian làm, Số lần chuyển tab`). Đạt tỷ lệ hoàn thành bài tập đúng hạn `≥ 85%` trong lớp thử nghiệm.
   3. **Vị trí/Tính năng cụ thể:** Biểu giá gói `Lớp Học & CLB` tại `src/lib/billing-catalog.ts` (`39.000đ/HV/tháng`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Học phần đại học kéo dài theo **học kỳ 15 tuần (~4 tháng)**, không ai thu tiền sinh viên từng tháng một vì cực kỳ tốn công kế toán và sinh viên quên đóng tháng thứ 2 sẽ đứt quãng giữa kỳ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung gói **`Học Kỳ Đại Học (4 tháng · 129.000đ/SV)`** cho lớp ≥ 40 SV (tương đương ~32k/tháng, thu gọn 1 lần đầu kỳ) và cho phép tạo danh sách kích hoạt theo file CSV chứa sẵn `Email + MSSV`. Tăng tỷ lệ duy trì suốt 16 tuần học kỳ lên `≥ 92%`.
   4. **Vị trí/Tính năng cụ thể:** Thư mục `SpeakingWritingStudio.tsx` đang ẩn ở Wave 1 (`SHOW_IELTS_TRACK = false`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện tại 2.172 dòng code của `SpeakingWritingStudio.tsx` đang để trống không sinh doanh thu ở Wave 1 vì gắn chặt rubric IELTS; trong khi sinh viên kỹ thuật Bách Khoa đang khát chỗ luyện **TOEIC Speaking & Writing** (đọc đoạn văn, miêu tả tranh, viết email phản hồi) với chi phí thấp.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho Wave 2 ưu tiên nhân bản khung `SpeakingWritingStudio.tsx` sang **TOEIC S&W (thang 0–200)** gồm 11 câu Speaking & 8 câu Writing với gói cộng thêm `+30k/tháng` hoặc tích hợp vào Gia Sư Pro. Đo hiệu quả qua tỷ lệ nâng cấp từ `Tự Học` lên `Pro` ở nhóm SV cần 4 kỹ năng tăng `≥ 35%`.
   5. **Vị trí/Tính năng cụ thể:** Cơ chế chống quay cóp khi thi giữa kỳ trực tuyến trong `ExamStudio.tsx` (chế độ `Thi thử`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi giao bài kiểm tra tiến độ 45 phút trên lớp, sinh viên dễ mở tab khác tra Google hoặc copy nội dung đề để hỏi ChatGPT mà giảng viên không biết.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tùy chọn `"Chế độ Kiểm tra Lớp học"` (chỉ kích hoạt khi làm bài giảng viên giao): tự động khóa chuột phải/copy, ghi nhận số lần `visibilitychange` (rời tab > 5 giây) và xáo thứ tự câu/đáp án cho từng sinh viên. Giảm tỷ lệ gian lận điểm bài kiểm tra định kỳ xuống `< 5%`.

---

### U272 — ThS. Nguyễn Thị Thu Hà (Giảng viên Tiếng Anh Chuyên ngành · ĐH Kinh Tế TP.HCM - UEH)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U272` · ThS. Nguyễn Thị Thu Hà · Giảng viên Bộ môn Tiếng Anh thương mại, ĐH Kinh Tế TP.HCM (UEH); giảng dạy 3 lớp mỗi kỳ (~75–85 SV/lớp), sinh viên mục tiêu TOEIC 650–750+ và nhiều bạn thi thêm TOEIC S&W để xét thực tập Big4/ngân hàng.
   - **Thiết bị & Bối cảnh thẩm định:** MacBook Pro 14" (Safari) + iPhone 15 Pro, thẩm định trực tiếp vào cuối tuần để tìm công cụ bổ trợ ngoại khóa thay thế bộ đề giấy phô-tô.
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Sinh viên Kinh tế rất thực dụng — chỉ bỏ tiền và thời gian nếu thấy rõ tiến bộ điểm số gắn với bối cảnh kinh doanh (tài chính, email, báo cáo); giảng viên đau đầu vì mỗi kỳ phải tự tổng hợp lỗi sai chung của cả lớp để ôn tập trước khi thi cuối kỳ.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Xem `/bang-gia` (bảng so sánh 4 cột), bấm thử nút `"Nhập mã kích hoạt CLB"` trên thẻ `Lớp Học & CLB`.
   - Khám phá `CustomExamBuilderPanel.tsx` (chủ đề `Tài chính & Mua sắm`, `Nghề nghiệp & Văn phòng`), thử `VocabDeckLibrary` (thấy 14 bộ TOEIC + 8 bộ IELTS vẫn hiện).
   - Kiểm tra `ProgressView.tsx` (bảng phân tích 7 Part TOEIC), mở `ShareableResultCardModal.tsx` tạo thử thẻ Vuông 1:1 và Story 9:16.

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Giao diện Warm Paper + Oxford Forest cực kỳ sang trọng, có gu học thuật chuẩn đại học chứ không bị sặc sỡ trẻ con như nhiều app luyện thi khác.
     2. Tính năng **"Đi chợ Tự lắp đề"** phân theo chủ đề `Tài chính & Mua sắm`, `Nghề nghiệp & Văn phòng` gắn sát với giáo trình Tiếng Anh Kinh doanh tại UEH.
     3. Mức giá **149k/năm (~12,4k/tháng)** đánh trúng tâm lý tính toán ROI rất kỹ của sinh viên kinh tế — rẻ hơn cả tiền in 2 cuốn sách đề giấy.
   - **Nhận định thẳng thắn từ góc nhìn chủ lớp:** *"Nút trên thẻ Lớp Học & CLB ở `/bang-gia` lại ghi 'Nhập mã kích hoạt CLB' là sai phễu hoàn toàn! Tôi là giảng viên muốn tìm hiểu để mua cho 80 sinh viên mà bấm vào nó bắt nhập mã — tôi lấy đâu ra mã khi còn chưa biết liên hệ ai hay quy trình xuất hóa đơn ra sao?"*
   - **Điểm hài lòng hiện tại:** `7,8 / 10` · **Xác suất đưa vào lớp khi có Teacher Portal:** `85%` · **Xác suất ký gói B2B/CLB hoặc Affiliate:** `70%` · **Phiếu chọn Wave 2:** `TOEIC 4 kỹ năng (Speaking & Writing)`.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** Thẻ `Lớp Học & CLB` tại `/bang-gia` (`src/lib/billing-catalog.ts` dòng 244 & `PricingInteractive.tsx`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** CTA chính của gói B2B hiện là `"Nhập mã kích hoạt CLB"` dẫn thẳng vào tab nhập code của học viên, trong khi người ra quyết định mua (giảng viên, chủ nhiệm CLB) cần xem quy trình báo giá, dùng thử miễn phí cho GV và gửi yêu cầu tư vấn; email `support@wordnest.vn` bị chôn sâu tận mục FAQ cuối trang.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tách thẻ `Lớp Học & CLB` thành 2 hành động rõ ràng: CTA chính `"Đăng ký dùng thử Lớp / CLB (Miễn phí GV)"` mở modal điền 4 dòng (Tên trường/CLB, Sĩ số, Số Zalo, Nhu cầu) lưu thẳng vào bảng D1 `b2b_leads` + bắn thông báo Telegram/Email cho Admin; kèm link nhỏ bên dưới `"Sinh viên đã có mã CLB? Nhập tại đây"`. Đo qua số lượng lead B2B hợp lệ tăng từ `0` lên `≥ 15 lead/tháng`.
   2. **Vị trí/Tính năng cụ thể:** Bảng phân tích 7 Part TOEIC trong `ProgressView.tsx` (hiện mới có góc nhìn cá nhân).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi dạy lớp 80 sinh viên, giảng viên cần biết **cả lớp đang yếu Part nào nhất** (VD: 68% lớp sai Part 7 đoạn kép về hợp đồng/hóa đơn, 54% sai câu hỏi suy luận Part 3) để dành 30 phút đầu buổi giảng chữa trúng bệnh thay vì giảng dàn trải.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Xây dựng **Bản đồ nhiệt điểm yếu cấp Lớp học (Class 7-Part Heatmap)** trong Teacher Portal: tổng hợp tỷ lệ đúng trung bình theo 7 Part + Top 5 câu hỏi cả lớp sai nhiều nhất trong bài tập tuần để giảng viên chiếu thẳng lên màn hình giảng đường chữa bài. Tiết kiệm `≥ 40%` thời gian chuẩn bị giáo án ôn tập.
   3. **Vị trí/Tính năng cụ thể:** Thanh toán & chứng từ đoàn thể trong `BillingCheckoutModal.tsx` và chính sách bán B2B.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi mua chung cho lớp học phần hoặc xin tài trợ từ quỹ khoa/hội sinh viên UEH, giảng viên bắt buộc phải có **Phiếu báo giá PDF** và **Biên lai thu tiền / Hóa đơn điện tử** ghi rõ tên đơn vị, mã số thuế (hoặc tên lớp/CLB), số lượng tài khoản. Hiện `BillingCheckoutModal` chỉ sinh VietQR cá nhân không có mục nhập thông tin đơn vị.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm trang tạo **Báo giá PDF tự động** cho gói CLB/Lớp học (nhập sĩ số → tự tính `39k × sĩ số × số tháng` + chiết khấu bậc thang) và form yêu cầu xuất hóa đơn/biên lai xác nhận đơn hàng nhóm. Giảm rào cản phê duyệt ngân sách đoàn thể từ 2 tuần xuống `< 2 ngày`.
   4. **Vị trí/Tính năng cụ thể:** Tính nhất quán thương hiệu TOEIC-First tại `VocabDeckLibrary` (`src/lib/vocab-deck-catalog.ts`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dù Wave 1 định vị 100% TOEIC-First và đã ẩn đề IELTS (`NEXT_PUBLIC_SHOW_IELTS=false`), trong tab `Từ vựng → Bộ từ có sẵn` vẫn còn lộ **8 bộ từ IELTS** và ở `DictationView` còn 1 video gắn nhãn `IELTS`. Sinh viên tinh ý sẽ thấy sản phẩm thiếu nhất quán và đặt câu hỏi "sao có từ IELTS mà không có đề IELTS?".
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn cùng cờ `SHOW_IELTS_TRACK` để ẩn sạch 8 bộ từ IELTS và 1 bài nghe IELTS trong Wave 1, thay thế bằng 4 bộ từ **TOEIC Business Core (Email · Tài chính · Chuỗi cung ứng · Đàm phán)** để định vị thương hiệu TOEIC sắc lẹm 100%.
   5. **Vị trí/Tính năng cụ thể:** Chiến lược mở rộng Wave 2 dựa trên `SpeakingWritingStudio.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Tại UEH và các trường khối kinh tế, sinh viên sau khi đạt 650+ L&R đều phải học tiếp **TOEIC Writing (Viết Email phản hồi & Bài luận quan điểm)** và **TOEIC Speaking (Đọc to, Trả lời tình huống khách hàng)** để nộp hồ sơ thực tập. Study4 hiện yếu mảng chấm Speaking/Writing AI có giọng phản hồi.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Biến **TOEIC Speaking & Writing** thành mũi nhọn Wave 2 ngay sau khi ổn định Wave 1, tái sử dụng `SpeakingWritingStudio.tsx` với bộ 20 đề TOEIC S&W chuẩn rubric ETS (thang 0–200) và cho Cô My đọc mẫu giọng chuẩn. Kỳ vọng tăng ARPU (doanh thu/người dùng) thêm `30–40%`.

---

### U273 — ThS. Phạm Quỳnh Anh (Giảng viên Khoa Tiếng Anh Thương mại · ĐH Ngoại Thương Hà Nội - FTU)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U273` · ThS. Phạm Quỳnh Anh · Giảng viên Khoa Tiếng Anh Thương mại, ĐH Ngoại Thương Hà Nội (FTU); dạy các lớp trình độ cao (55 SV/lớp, đầu vào đã 650–700, mục tiêu TOEIC 850–950 hoặc IELTS 7.0+).
   - **Thiết bị & Bối cảnh thẩm định:** MacBook Air M3 (Chrome) + màn hình rời 27", thẩm định kỹ độ sâu học thuật của bộ đề `750–850`, `850–990` và toàn bộ chiến lược sản phẩm Wave 1 → Wave 2.
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Sinh viên FTU trình độ cao rất nhanh chán nếu kho đề quá ít (chỉ 1 bộ 750 và 1 bộ 850) hoặc công cụ học không có chiều sâu học thuật; cần một hệ sinh thái có khả năng đi tiếp từ TOEIC nâng cao sang IELTS Academic / Business Writing.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Đọc `MASTER_AI_BRIEF.md` định vị giá & lộ trình Wave 1/Wave 2, kiểm tra `WordNest TOEIC 850–990 · Bộ 1` trong `ExamStudio` và thử hỏi nối tiếp 3 lượt với Cô My.
   - Đọc mã nguồn `SpeakingWritingStudio.tsx` để đánh giá năng lực chấm Writing Task 1/2 và Speaking 4 tiêu chí đã có sẵn.
   - So sánh trực diện WordNest với Prep, Study4 và Quizlet Plus về giá trị thực nhận cho sinh viên top đầu.

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Cơ chế hỏi nối tiếp Lượt 2+ của **Cô My** cực kỳ sắc bén — nhớ 6 lượt gần nhất và trả lời thẳng vào câu hỏi vặn lại của sinh viên giỏi mà không bị dài dòng sáo rỗng.
     2. Lõi `SpeakingWritingStudio.tsx` thực sự đã được đầu tư bài bản (có ghi âm 180s, tự lưu nháp `sw-draft-storage`, chấm 4 tiêu chí, nâng cấp câu lên Band 8) — đây là "mỏ vàng" đang bị khóa trong kho.
     3. Chính sách **BYOK (tự gắn khóa Gemini cá nhân)** ở gói Tự Học 149k/năm là nước đi kỹ thuật quá khéo cho một startup vốn 5 triệu, vừa tránh lỗ API vừa thu hút nhóm sinh viên giỏi công nghệ.
   - **Nhận định thẳng thắn từ góc nhìn chủ lớp:** *"Sinh viên Ngoại Thương chỉ mất đúng 2 cuối tuần là làm sạch 1 bộ 750 và 1 bộ 850 của các bạn! Nếu muốn giữ chân tệp sinh viên giỏi và bán được giá cao hơn về sau, Wave 2 các bạn cần mở lại IELTS Academic sớm vì nền kỹ thuật đã làm xong 70% rồi, bỏ không thì phí quá."*
   - **Điểm hài lòng hiện tại:** `7,2 / 10` · **Xác suất đưa vào lớp khi có Teacher Portal:** `70%` · **Xác suất ký gói B2B/CLB hoặc hợp tác:** `55%` · **Phiếu chọn Wave 2:** `IELTS Academic`.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** Chiến lược lộ trình Wave 2 & tận dụng `SpeakingWritingStudio.tsx` (hiện đang ẩn dưới `SHOW_IELTS_TRACK = false`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** WordNest đã xây xong tới 2.172 dòng code `SpeakingWritingStudio.tsx` cho IELTS Speaking/Writing và 8 bộ từ IELTS, nhưng lại đóng băng toàn bộ ở Wave 1. Trong khi đó, nhóm sinh viên đã đạt TOEIC 800+ (tệp có khả năng chi trả cao nhất) không có sản phẩm kế tiếp để nâng cấp, dẫn tới rời bỏ app sau 1–2 tháng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ngay khi chốt ổn định doanh thu TOEIC Wave 1 (tháng thứ 3 sau ra mắt), mở gói **IELTS Companion Wave 2 (99k/tháng)** tận dụng ngay `SpeakingWritingStudio.tsx` + 2 bộ đề IELTS độc quyền WordNest để bán chéo (upsell) cho nhóm đã đạt ≥ 750 TOEIC. Đặt mục tiêu tỷ lệ upsell từ người dùng TOEIC đạt đỉnh sang IELTS `≥ 18%`.
   2. **Vị trí/Tính năng cụ thể:** Mật độ kho đề band cao (`750–850` và `850–990`) tại `ExamView` và `custom-question-bank.ts` (band `850–990` chỉ có `42/300` câu).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện nhóm mục tiêu 800+ chỉ có vỏn vẹn 2 bộ đề full (`750-t1`, `850-t1`) và 42 câu lẻ trong Đi chợ (không có Part 7), chưa đủ cho 1 học phần 12 tuần tại các trường tốp đầu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ưu tiên phát hành OTA thêm tối thiểu **2 bộ `750–850` và 2 bộ `850–990`** kèm **60 câu Part 7 suy luận/paraphrase** vào Ngân hàng Đi chợ trước mùa thi HK2. Đo qua chỉ số D30 Retention của nhóm chọn lộ trình `TOEIC 900+` tăng từ `< 20%` lên `≥ 45%`.
   3. **Vị trí/Tính năng cụ thể:** Chương trình **Đối tác Học thuật / Chuyên gia Thẩm định đề** gắn trên `/gioi-thieu` và thẻ đề.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở `MASTER_AI_BRIEF.md`, WordNest trung thực ghi *"đề kiểm định 3 lớp"* vì chưa thuê giáo viên ký duyệt; tuy nhiên với giảng viên đại học và sinh viên top đầu, việc không thấy tên Hội đồng cố vấn học thuật/Giảng viên hiệu đính sẽ làm giảm độ tin cậy khi so sánh với sách ETS hoặc Prep.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Mời 5–10 giảng viên đại học tham gia **Hội đồng Hiệu đính Cộng tác** (đổi bằng gói CLB miễn phí cho lớp của thầy cô + hoa hồng Affiliate 25% thay vì trả lương cứng để giữ đúng ngân sách 5 triệu), gắn danh sách tên/học vị kiểm định lên trang `/gioi-thieu` và footer đề thi. Tăng tỷ lệ chuyển đổi từ `/gioi-thieu` → Đăng ký thêm `≥ 20%`.
   4. **Vị trí/Tính năng cụ thể:** Tính năng **Cô My chấm chữa nhóm / Trợ lý chấm Writing** cho giảng viên đại học.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nỗi đau lớn nhất của giảng viên Ngoại Thương là chấm 55 bài viết/tuần bằng tay cực kỳ kiệt sức. Nếu WordNest có chế độ *"Cô My chấm nháp vòng 1 → Giảng viên duyệt & sửa điểm vòng 2"* thì mọi giảng viên sẽ sẵn sàng ép cả lớp dùng WordNest.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi mở Wave 2 (S&W / IELTS), thêm màn hình **Teacher Grading Queue**: AI chấm sẵn 4 tiêu chí + gạch lỗi ngữ pháp/từ vựng (`fixes`), giảng viên chỉ cần đọc lướt 45 giây, chỉnh điểm nếu cần và bấm `Duyệt & Gửi SV`. Giảm `70%` thời gian chấm bài của giảng viên.
   5. **Vị trí/Tính năng cụ thể:** Kho video `DictationView.tsx` (18 bài hiện có).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên trình độ cao muốn luyện nghe phân tích kinh tế, phát biểu hội nghị (Bloomberg, The Economist, Harvard Business Review) có lọc theo tốc độ nói và cụm collocations C1, nhưng kho hiện tại mới có 2 bài Khó (C1) và chưa cho giảng viên ghim playlist bắt buộc cho lớp.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép giảng viên dán **5 link YouTube chuyên ngành** tạo thành *"Playlist Nghe chép của lớp"* (đồng bộ cho cả 55 SV chỉ bằng 1 mã lớp, tận dụng ngay engine YouTube Dictation sẵn có — tốn `0đ` lưu trữ). Đo qua tỷ lệ sinh viên hoàn thành ≥ 3 bài nghe chép/tuần đạt `≥ 75%`.

---

### U274 — ThS. Trần Văn Bình (Giảng viên Bộ môn Tiếng Anh không chuyên · ĐH Sư Phạm TP.HCM)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U274` · ThS. Trần Văn Bình · Giảng viên Tiếng Anh không chuyên, ĐH Sư Phạm TP.HCM; dạy 5 lớp sinh viên khối Xã hội & Giáo dục Tiểu học (80 SV/lớp, đa số đầu vào A2 yếu, cần đạt chuẩn đầu ra tương đương TOEIC 500–550).
   - **Thiết bị & Bối cảnh thẩm định:** Laptop Asus VivoBook (Windows 11, Edge) + điện thoại Redmi Note 13, trải nghiệm từ góc độ sinh viên sư phạm ít rành công nghệ.
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Sinh viên sư phạm hay sợ tiếng Anh, nhanh bỏ cuộc sau 2 tuần tự học; nhiều em dùng điện thoại Android tầm trung, rất ngại các bước kỹ thuật phức tạp như cài API Key hay thanh toán rườm rà.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Đi qua `LoginGate` → `OnboardingWizard` (`Lấy lại gốc A1–A2+ · 4 tuần`) → `HomeView` → `VocabHubView` (thử `FlashcardView` & 2 mini-game trong `VocabArcadeView`).
   - Đọc `/huong-dan` và mở `PersonalGeminiKeyWizard` để kiểm tra xem sinh viên sư phạm có tự làm nổi trong 60 giây không.
   - Kiểm tra mục `Lớp Học & CLB` ở `/bang-gia` và quy trình xuất mã thủ công trong `CommercialCouponsTab.tsx`.

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Bộ **6 Mini-game Từ vựng (`VocabArcadeView`)** kết hợp thẻ FSRS v5 có 3 chiều học (`Anh → Việt`, `Việt → Anh`, `Chỉ nghe`) rất hợp sư phạm chống chán cho sinh viên khối xã hội.
     2. Chế độ `Chạm ghép từ` mặc định trên Mobile trong `DictationPlayerStudio` kèm chống nhảy dấu Unikey Telex/VNI chứng tỏ đội ngũ hiểu rất kỹ thói quen người Việt.
     3. Tư duy giữ giá **Tự Học 149k/năm** không tự gia hạn trừ tiền ngầm tạo cảm giác tử tế, rất dễ để giảng viên sư phạm giới thiệu mà không sợ mang tiếng "bán hàng cho sinh viên".
   - **Nhận định thẳng thắn từ góc nhìn chủ lớp:** *"Với vốn 5 triệu, đừng vội chạy sang IELTS hay Giao tiếp làm gì! Hãy tập trung làm cho thật sâu mảng TOEIC L&R mất gốc → 600 và làm gọn công cụ quản lý lớp học cho thầy cô, vì 70% sinh viên các trường đại học hiện giờ chỉ cần mỗi cái bằng chuẩn đầu ra 450–550 để ra trường thôi."*
   - **Điểm hài lòng hiện tại:** `7,6 / 10` · **Xác suất đưa vào lớp khi có Teacher Portal:** `85%` · **Xác suất ký gói B2B/CLB hoặc giới thiệu:** `65%` · **Phiếu chọn Wave 2:** `Mở rộng sâu TOEIC L&R + Hệ sinh thái Teacher/CLB`.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** Chiến lược phân bổ nguồn lực Wave 2 (`MASTER_AI_BRIEF.md` · vốn 5 triệu) & số lượng đề bậc nền tảng (`450–550`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nhóm sinh viên mất gốc chiếm số đông nhất ở các trường đại học nhưng hiện WordNest mới có **duy nhất 1 bộ `450–550`** (Bộ 1 Free); học xong bộ đó nhảy ngay lên `600–700 Bộ 2` (có Part 7 dài `4.304 từ`) sẽ bị sốc độ khó và bỏ app.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Dành ưu tiên Wave 2 cho việc ra thêm **3 bộ `450–550` và 2 bộ `550–650` cầu nối** kèm **Chế độ luyện từng Part lẻ (Mini-test 15 phút)** trước khi mở rộng sang kỳ thi khác. Giảm tỷ lệ rớt bỏ giữa Bộ 450 và Bộ 600 xuống `< 20%`.
   2. **Vị trí/Tính năng cụ thể:** Hệ thống cảnh báo học viên sắp rớt chuỗi (Dropout Early Warning) cho giảng viên.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong lớp 80 sinh viên không chuyên, giảng viên không thể nhắn từng bạn hỏi "em đã ôn từ chưa"; đến lúc thi cuối kỳ mới tá hỏa có 20 bạn bỏ học cả tháng trời.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trong Teacher Portal, tạo tab **"Cần quan tâm tuần này"** tự động lọc 3 nhóm: *(a) > 5 ngày không mở app*, *(b) > 50 thẻ FSRS quá hạn chưa ôn*, *(c) Điểm bài tập tuần < 45%*, kèm nút 1 chạm copy danh sách tên dán vào nhóm Zalo lớp để nhắc nhẹ. Tăng tỷ lệ hoàn thành học phần đúng hạn thêm `≥ 15%`.
   3. **Vị trí/Tính năng cụ thể:** Hướng dẫn lấy khóa Gemini cá nhân tại `/huong-dan` & `PersonalGeminiKeyWizard.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên sư phạm không rành IT đọc 3 bước chữ trong `PersonalGeminiKeyWizard` rất dễ hoang mang ở giao diện tiếng Anh của Google AI Studio, rồi nhắn Zalo hỏi giảng viên liên tục.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chèn **3 ảnh GIF / ảnh chụp khoanh đỏ từng nút bấm** trên cả Desktop và Mobile + video YouTube Shorts 45 giây nhúng thẳng vào `PersonalGeminiKeyWizard` và `/huong-dan`. Giảm tỷ lệ hỏi hỗ trợ kỹ thuật về khóa Gemini xuống `< 5%` người mua gói Tự Học.
   4. **Vị trí/Tính năng cụ thể:** Quy trình cấp và thu hồi mã lớp tại `CommercialCouponsTab.tsx` (hiện chỉ có Admin tạo mã batch 1 lần rồi xuất CSV).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi lớp 80 SV mua gói CLB, luôn có 5–7 bạn gõ sai mã, đăng nhập nhầm 2 email hoặc xin bảo lưu học kỳ cần chuyển suất cho bạn khác; nếu mỗi lần vậy giảng viên đều phải nhắn chờ Admin WordNest xử lý tay thì quá bất tiện.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép `teacher` / `club_leader` nhìn thấy bảng trạng thái từng mã ghế trong gói lớp mình đã mua (`Chưa dùng / Đã kích hoạt bởi email nào / Ngày hết hạn`) và có nút **gửi link mời 1 chạm** (`app.wordnest.vn/join/BK2027`) tự động điền mã kích hoạt thay vì bắt sinh viên gõ tay chuỗi ký tự dễ nhầm. Giảm lỗi kích hoạt mã xuống `< 1%`.
   5. **Vị trí/Tính năng cụ thể:** Tính năng **Chế độ "Cùng học với bạn" (Study Buddy)** tạo viral 0đ trong lớp học phần.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên sư phạm học một mình rất nhanh nản, nhưng nếu ghép cặp 2 bạn cùng bàn (hoặc nhóm 4 bạn) nhắc nhau giữ streak 7 ngày thì duy trì cực tốt — đồng thời giúp sinh viên đang dùng bản Free tự kéo bạn cùng lớp đăng ký tài khoản.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tính năng **"Ghép cặp giữ chuỗi 7 ngày"** trên `HomeView`: mời 1 bạn cùng lớp qua link; cả 2 giữ đủ 7 ngày streak thì mỗi bạn được thưởng **1 khiên Streak Freeze + 10 lượt giọng Aoede Cô My** (tốn cực ít chi phí API nhưng kéo người dùng mới 0đ). Đo qua hệ số lan truyền K-factor tăng `≥ 0,35` trong lớp thử nghiệm.

---

### U275 — ThS. Võ Thị Minh Châu (Giảng viên Trung tâm Ngoại ngữ - Tin học · ĐH Luật TP.HCM)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U275` · ThS. Võ Thị Minh Châu · Giảng viên ôn thi chuẩn đầu ra tại Trung tâm Ngoại ngữ - Tin học, ĐH Luật TP.HCM; phụ trách lớp 65 SV năm 3–4 cần đạt TOEIC 600+ (và chuẩn bị mở rộng lớp TOEIC 4 kỹ năng cho chương trình chất lượng cao).
   - **Thiết bị & Bối cảnh thẩm định:** Dell XPS 13 (Chrome) + iPhone 14, đọc cực kỳ kỹ các trang pháp lý `/dieu-khoan`, `/chinh-sach-hoan-tien`, `/chinh-sach-bao-mat` và quy trình bản quyền đề.
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Môi trường Đại học Luật cực kỳ nhạy cảm với bản quyền học liệu và điều khoản thu chi minh bạch; sinh viên học luật có kỹ năng đọc văn bản dài tốt nhưng yếu Listening phản xạ và hay bị tâm lý phòng thi.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Rà soát từng mục của `/dieu-khoan`, `/chinh-sach-hoan-tien`, `/chinh-sach-bao-mat` và mục bản quyền trong `MASTER_AI_BRIEF.md`.
   - Test quy trình thanh toán tại `/bang-gia` → `BillingCheckoutModal` (cả 2 tab `Thanh toán VietQR` và `Mã kích hoạt CLB`).
   - Mở `ExamStudio` kiểm tra bộ `WordNest TOEIC 600–700 · Bộ 1 & Bộ 2` và tính năng báo lỗi câu hỏi (`QuestionReportModal`).

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Ba trang pháp lý (`/dieu-khoan`, `/chinh-sach-hoan-tien`, `/chinh-sach-bao-mat`) viết rất rõ ràng, minh bạch về hoàn tiền 7 ngày, không tự gia hạn trừ tiền ngầm và cam kết không dùng đề sách lậu.
     2. Cơ chế tự động kích hoạt sau 5 giây qua **PayOS VietQR** kèm đối soát nhầm nội dung trong ngày tạo sự an tâm cao về pháp lý giao dịch.
     3. Có nút **Báo lỗi câu hỏi** đi thẳng về `CommercialFeedbackTab` của Admin — thể hiện quy trình kiểm định chất lượng có trách nhiệm giải trình.
   - **Nhận định thẳng thắn từ góc nhìn chủ lớp:** *"Là dân trường Luật, tôi chấm 9/10 cho việc các bạn dám cắt sạch 59 đề sách lậu để xây kho đề sạch bản quyền — đó chính là tấm khiên giúp WordNest ký được hợp đồng chính ngạch với các trường đại học mà các web dùng đề lậu không bao giờ làm được. Tuy nhiên, muốn ký với Trung tâm của trường thì các bạn bắt buộc phải có Mẫu hợp đồng dịch vụ chuẩn & Hóa đơn điện tử!"*
   - **Điểm hài lòng hiện tại:** `7,5 / 10` · **Xác suất đưa vào lớp khi có Teacher Portal:** `80%` · **Xác suất ký gói B2B/CLB hoặc hợp tác:** `65%` · **Phiếu chọn Wave 2:** `TOEIC 4 kỹ năng (Speaking & Writing)`.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** Bộ hồ sơ pháp lý B2B cho gói `Lớp Học & CLB` tại `/bang-gia` & `/dieu-khoan`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trung tâm Ngoại ngữ trực thuộc trường đại học công lập khi mua 65–200 suất tài khoản cho sinh viên cần đủ 3 giấy tờ: *(1) Bản cam kết bản quyền học liệu số*, *(2) Hợp đồng cung cấp tài khoản đào tạo mẫu*, *(3) Hóa đơn VAT / Biên lai hợp lệ*. Hiện trên website chưa có trang `/doi-tac-truong-hoc` hay tải bộ hồ sơ mẫu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Xuất bản trang công khai `/lop-hoc-clb` kèm nút tải **"Bộ Hồ Sơ B2B Chuẩn (Báo giá + Cam kết Bản quyền + Mẫu Hợp đồng PDF)"** và quy trình xuất hóa đơn điện tử cho đơn ≥ 2 triệu đồng (qua hộ kinh doanh/công ty đối tác khi mở bán). Giúp rút ngắn quy trình duyệt mua của khoa/trung tâm xuống `≤ 7 ngày làm việc`.
   2. **Vị trí/Tính năng cụ thể:** Trang `/chinh-sach-hoan-tien`, `/dieu-khoan`, `/chinh-sach-bao-mat` (hiện dài ~3.700–4.300 ký tự dạng danh sách).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Văn bản đầy đủ nhưng trên Mobile dài `3.400px`, thiếu mục tóm tắt 3 dòng ở đầu trang và **chưa có điều khoản riêng cho gói B2B / CLB** (ví dụ: quyền bảo lưu/chuyển đổi ghế giữa các sinh viên trong lớp, cam kết không bán dữ liệu email sinh viên cho bên thứ ba).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung hộp **"Tóm tắt nhanh 30 giây"** ở đầu mỗi trang pháp lý và thêm mục **"Điều khoản riêng cho Trường học & CLB (B2B Data Protection)"** cam kết xóa dữ liệu lớp học theo yêu cầu sau khi kết thúc học kỳ. Đạt 100% tiêu chuẩn thẩm định pháp lý của các trường đại học.
   3. **Vị trí/Tính năng cụ thể:** Quy trình **Thi thử đầu vào (Placement Test cấp lớp)** được quảng cáo trên thẻ B2B (`src/lib/billing-catalog.ts` dòng 253: *"Hỗ trợ thi thử đầu vào"*).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Bảng giá ghi *"Hỗ trợ thi thử đầu vào"*, nhưng thực tế hiện chỉ có bài `placement-test.ts` 10 câu (3 phút) ở Onboarding — quá ngắn và thiếu chuẩn xác để Trung tâm phân lớp 65 sinh viên thành 2 nhóm (nhóm 450 và nhóm 600+).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tạo mẫu **Đề Kiểm tra Phân lớp Chuẩn 50 câu · 30 phút** (25 LC + 25 RC rút gọn có bấm giờ cứng) dành riêng cho gói Lớp Học/CLB, tự động phân sinh viên thành 3 tầng (`<450`, `450–600`, `>600`) và xuất bảng Excel cho Trung tâm xếp lớp. Đạt độ lệch dưới `±40 điểm` so với bài thi full.
   4. **Vị trí/Tính năng cụ thể:** Trạng thái `BillingCheckoutModal.tsx` khi người chưa đăng nhập bấm thanh toán ngay trên `/bang-gia`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người dùng (kể cả sinh viên được giảng viên gửi thẳng link `/bang-gia`) chọn gói xong bấm `"Tạo mã VietQR thanh toán ngay"` mới bị báo lỗi đỏ `401` (`Vui lòng đăng nhập...`), tạo cảm giác app lỗi hoặc thiếu chuyên nghiệp.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Kiểm tra trạng thái phiên đăng nhập ngay khi mở `BillingCheckoutModal`: nếu chưa đăng nhập, hiển thị thanh nhắc nhẹ nhàng kèm nút **"Đăng nhập Google 1 chạm / Đăng nhập Email ngay để mua"** trước khi cho bấm tạo QR, sau khi đăng nhập tự động quay lại đúng modal & gói đã chọn (`?openCheckout=self_study_year`). Giảm tỷ lệ rớt ở bước Checkout trên `/bang-gia` đi `≥ 30%`.
   5. **Vị trí/Tính năng cụ thể:** Chiến lược Wave 2 — **TOEIC Speaking & Writing** gắn với ngôn ngữ lập luận & phản hồi chuyên nghiệp.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên Luật chất lượng cao cần TOEIC 4 kỹ năng (đặc biệt Writing Question 8 — bài luận lập luận quan điểm và Speaking Question 11 — trình bày ý kiến 60 giây). Việc WordNest mở TOEIC S&W trong Wave 2 sẽ giữ nguyên định vị "Vua TOEIC cho sinh viên Việt Nam" thay vì đánh mất bản sắc.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thiết kế lộ trình **TOEIC 4 Kỹ Năng Trọn Gói** ở Wave 2 bằng cách nâng cấp `SpeakingWritingStudio.tsx` có sẵn (bổ sung đồng hồ đếm ngược chuẩn phòng thi TOEIC: 15s/30s chuẩn bị → 45s/60s nói, chấm theo rubric ETS 0–200). Mục tiêu chuyển đổi `≥ 25%` lớp ĐH từ gói L&R lên gói 4 kỹ năng.

---

### U276 — ThS. Đặng Quốc Huy (Giảng viên Khoa Ngoại ngữ · ĐH Công Nghiệp Hà Nội - HaUI)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U276` · ThS. Đặng Quốc Huy · Giảng viên Khoa Ngoại ngữ, ĐH Công Nghiệp Hà Nội (HaUI); dạy lớp 100 SV khối Cơ khí – Điện tử – CNTT, đầu vào phần lớn 280–350, mục tiêu đạt TOEIC 450–500 để xét tốt nghiệp.
   - **Thiết bị & Bối cảnh thẩm định:** Laptop HP Pavilion + điện thoại Xiaomi Redmi 12 (4G), chấm thử trong phòng máy tính khoa có đường truyền WiFi đông người.
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Sinh viên kỹ thuật công nghiệp học cực kỳ thụ động, chỉ làm bài khi có điểm chuyên cần hoặc có bảng xếp hạng thi đua; một nửa lớp không có laptop riêng mà học hoàn toàn bằng điện thoại Android màn hình nhỏ ở phòng trọ khu Nhổn.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Trải nghiệm toàn bộ luồng Mobile (`390×844`): `HomeView` → `ExamView` (làm `WordNest TOEIC 450–550 · Bộ 1`) → `VocabHubView` (`FlashcardView` + `VocabArcadeView`) → `ProgressView`.
   - Kiểm tra nút bấm trên Mobile ở `ExamView` (nút LC/RC cao 24px), `TutorDrawerPanel` (nút chuyển câu `‹ / ›` 28×28px), và kiểm tra khả năng dùng khi mất mạng (`OfflineStatusBanner`).

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Có chế độ **Ôn nhanh trước khi thi (`ExamWarmupModal`)** và nút lưu từ 1 chạm vào FSRS — cực kỳ hợp để "mớm từ vựng" cho sinh viên đầu vào 300 trước khi cho làm đề.
     2. Có **hàng đợi đồng bộ Offline (`offline-sync-queue.ts`)** và kiến trúc Web gọn nhẹ — sinh viên ở khu trọ Nhổn WiFi chập chờn vẫn ôn từ vựng không bị mất dữ liệu.
     3. Giá **39k/HV/tháng** cho gói lớp hoặc **149k/năm** cho cá nhân nằm gọn trong khả năng chi trả của sinh viên Công Nghiệp (chỉ bằng 3–4 bữa cơm bình dân).
   - **Nhận định thẳng thắn từ góc nhìn chủ lớp:** *"Cứ làm cho thật ngon trải nghiệm Mobile cho sinh viên mất gốc và thêm Bảng xếp hạng lớp học + Báo cáo chuyên cần tuần, tôi đảm bảo 100 bạn lớp tôi sẽ cày như cày game Liên Quân! Chứ bây giờ trên điện thoại mấy nút LC/RC bé xíu 24px, ngón tay mấy ông cơ khí bấm trượt suốt."*
   - **Điểm hài lòng hiện tại:** `7,9 / 10` · **Xác suất đưa vào lớp khi có Teacher Portal:** `90%` · **Xác suất ký gói B2B/CLB hoặc Affiliate:** `75%` · **Phiếu chọn Wave 2:** `Mở rộng sâu TOEIC L&R + Hệ sinh thái Teacher/CLB`.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** Trải nghiệm Mobile của các nút bấm chính tại `ExamView.tsx`, `HomeView.tsx`, `ProgressView.tsx` và `TutorDrawerPanel.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** 60–70% sinh viên các trường công nghiệp học bài tập về nhà bằng điện thoại, nhưng nút `Listening (LC)` / `Reading (RC)` trên thẻ đề chỉ cao `24px`, nút chuyển câu `‹ / ›` trong khung Cô My chỉ `28×28px`, link trong `StarterChecklistCard` chỉ `17px` — rất khó bấm và gây ức chế cho sinh viên nam tay to.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chuẩn hóa toàn bộ nút hành động chính trên Mobile đạt kích thước chạm tối thiểu **`44×44px`** (theo chuẩn WCAG/Apple HIG), thu gọn chiều dài `HomeView` Mobile từ `3.509px` xuống `≤ 1.800px` bằng dạng thẻ trượt ngang. Giảm tỷ lệ thoát phiên trên Mobile trong 3 phút đầu đi `≥ 25%`.
   2. **Vị trí/Tính năng cụ thể:** **Bảng Xếp Hạng Lớp Học (Class Leaderboard)** gắn với điểm chuyên cần hàng tuần.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên khối kỹ thuật rất thích đua top; hiện WordNest có Rank/Sao trong `VocabArcadeView` nhưng hoàn toàn là "chơi một mình", không biết bạn cùng lớp đang đứng thứ mấy.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi vào một lớp học (qua mã lớp của giảng viên), hiển thị **Bảng Xếp Hạng Tuần của Lớp** tính theo 3 chỉ số công bằng cho cả người mất gốc: *(1) Chuỗi ngày học (Streak)*, *(2) Số thẻ FSRS đã ôn đúng*, *(3) Tốc độ cải thiện điểm bài tập* — tự động reset mỗi thứ Hai để sinh viên yếu vẫn có cơ hội lên Top 10 nhận điểm cộng chuyên cần. Tăng số ngày học trung bình/tuần từ `1,8` lên `≥ 4,2 ngày`.
   3. **Vị trí/Tính năng cụ thể:** Tính năng **Upload / Tạo bài kiểm tra riêng của giảng viên** (Private Class Quiz).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Học phần tại ĐH Công Nghiệp có bộ đề cương từ vựng chuyên ngành Cơ khí – Điện – CNTT riêng của khoa; giảng viên muốn nạp 1 file Excel 50 từ vựng + 20 câu trắc nghiệm riêng chỉ mở cho sinh viên lớp mình làm (có khóa mã lớp, không lộ ra công khai).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trong Teacher Portal, cung cấp trình **"Tạo Bộ Từ & Đề Nhanh Từ File CSV/Excel"** (template mẫu tải xuống 1 chạm, tối đa 100 từ/50 câu trắc nghiệm mỗi bài, lưu nhẹ dưới dạng JSON trong D1 — không tốn hạ tầng xử lý PDF nặng). Giúp 100% giảng viên các khoa kỹ thuật đưa giáo trình riêng lên WordNest trong `< 10 phút`.
   4. **Vị trí/Tính năng cụ thể:** Chế độ **Học thử không cần đăng ký (Guest Preview)** trước `LoginGate.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi giảng viên chiếu mã QR WordNest lên màn hình giảng đường cho 100 sinh viên quét cùng lúc, nếu cả 100 bạn phải nhập email → chờ mã OTP 6 số (Resend Free chỉ 3.000 mail/tháng!) thì vừa nghẽn OTP vừa khiến 30–40 bạn lười bỏ ngang ngay tại lớp.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Kích hoạt **Đăng nhập Google 1 chạm** làm nút mặc định to nhất trên `LoginGate` (tiết kiệm 80% quota Resend OTP 3.000 mail/tháng!), đồng thời cho phép bấm **"Thử nhanh 5 câu TOEIC không cần tài khoản"** ngay từ `/gioi-thieu` rồi mới mời đăng nhập để lưu điểm. Tăng tỷ lệ sinh viên tại giảng đường kích hoạt thành công trong 2 phút từ `55%` lên `≥ 90%`.
   5. **Vị trí/Tính năng cụ thể:** Chiến lược cạnh tranh với Study4 ở tệp sinh viên đại trà — **Luyện tách từng Part lẻ (Part 1–7)**.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Lý do lớn nhất khiến sinh viên HaUI vẫn phải quay sang Study4 là vì Study4 cho chọn tick làm riêng *Part 5 (30 câu - 12 phút)* hoặc *Part 1+2 (31 câu - 15 phút)*; còn ở WordNest, mở đề LC là lao thẳng vào cả 100 câu 45 phút rất ngợp với người mới.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ngay trên màn hình chọn đề `ExamView` và trang kết quả 7 Part ở `ProgressView`, thêm nút **"Chọn Part muốn làm"** (tick 1 hoặc nhiều Part bất kỳ, đồng hồ tự quy đổi thời gian chuẩn cho từng Part). Đây là tính năng quyết định để giữ 100% học viên ở lại WordNest thay vì sang Study4.

---

### U277 — ThS. Bùi Ngọc Lan (Giảng viên Bộ môn Ngoại ngữ · ĐH Y Dược TP.HCM)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U277` · ThS. Bùi Ngọc Lan · Giảng viên Bộ môn Ngoại ngữ, ĐH Y Dược TP.HCM; giảng dạy lớp 75 SV Y đa khoa & Dược năm 2–3, lịch học lâm sàng và trực bệnh viện dày đặc.
   - **Thiết bị & Bối cảnh thẩm định:** iPhone 15 (Safari iOS) + iPad Air, kiểm tra đặc thù học theo "mảnh thời gian 10–15 phút" (micro-learning) giữa giờ nghỉ trực.
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Sinh viên Y Dược có khả năng ghi nhớ thuật ngữ cực tốt nhờ quen dùng Anki/FSRS, nhưng không có khối thời gian liền mạch 2 tiếng để ngồi làm Full Test; cần một app chạy mượt trên iOS Safari, cho phép học ngắt quãng, lưu nháp chắc chắn và ôn từ chuẩn thuật toán FSRS v5.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Thử `FlashcardView.tsx` (chế độ `Chỉ nghe Audio` & 4 mức đánh giá FSRS v5 `Quên/Khó/Tốt/Dễ`), kiểm tra chế độ tự lưu nháp trong `ExamStudio` và `VocabDeckLibrary` (tìm bộ từ chủ đề `Y tế & Dịch vụ`).
   - Test `SplashIntro.tsx` (2,1 giây mỗi lần mở app) trên Safari iOS và kiểm tra tính năng `Thêm vào màn hình chính (PWA)`.
   - Kiểm tra mục `Lớp Học & CLB` và tính năng báo cáo tiến độ cá nhân tại `ProgressView`.

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Tích hợp sẵn **thuật toán FSRS v5** (giống Anki bản mới nhất) nhưng giao diện đẹp, sạch và có sẵn 2.200 từ không cần tự tìm deck cài đặt phức tạp — cực kỳ hợp gu sinh viên Y Dược!
     2. Chế độ Flashcard **`Chỉ nghe Audio`** và nút loa từng câu Listening giúp sinh viên tranh thủ đeo tai nghe ôn trên xe buýt hoặc lúc trực đêm rảnh.
     3. Cơ chế **Tự lưu nháp (`Đã tự lưu nháp`)** trong phòng thi giúp sinh viên làm dở 30 câu phải chạy đi trực, tối về mở lại làm tiếp không mất bài.
   - **Nhận định thẳng thắn từ góc nhìn chủ lớp:** *"Sinh viên Y Dược mê FSRS lắm, cái này là vũ khí đè bẹp Study4 lẫn Quizlet nếu các bạn biết cách nhấn mạnh! Nhưng mở app trên điện thoại mỗi lần tranh thủ 5 phút mà cứ phải nhìn cái màn hình SplashIntro 2,1 giây không bỏ qua được, lại chưa có cài đặt nhắc giờ ôn FSRS thì hơi uổng."*
   - **Điểm hài lòng hiện tại:** `7,7 / 10` · **Xác suất đưa vào lớp khi có Teacher Portal:** `85%` · **Xác suất ký gói B2B/CLB hoặc giới thiệu:** `70%` · **Phiếu chọn Wave 2:** `TOEIC 4 kỹ năng (Speaking & Writing)` *(sinh viên Y Dược rất cần kỹ năng Viết/Nói để đọc tài liệu, trình ca lâm sàng và làm việc bệnh viện quốc tế)*.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** Trải nghiệm mở app `SplashIntro.tsx` và hỗ trợ **PWA (Progressive Web App)** trên iOS/Android.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên bận rộn mở app 4–5 lần/ngày để tranh thủ ôn 10 thẻ FSRS nhưng lần nào cũng bị giữ chân `2,1 giây` ở `SplashIntro` không có nút bỏ qua; đồng thời người dùng Web-First chưa được hướng dẫn thêm biểu tượng WordNest ra màn hình chính điện thoại (Add to Home Screen) nên hay quên mở trình duyệt quay lại học.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chỉ hiện `SplashIntro` **1 lần/ngày** (lưu mốc vào `sessionStorage`), thêm nút `Bỏ qua` ở góc phải, và tối ưu `manifest.json` + banner hướng dẫn 1 chạm *"Thêm WordNest ra màn hình chính như app thật"* sau phiên học đầu tiên. Tăng tần suất quay lại mở app hàng ngày (DAU/MAU) thêm `≥ 22%`.
   2. **Vị trí/Tính năng cụ thể:** Tính năng **Import/Export bộ thẻ Anki/CSV** trong `WordlistView.tsx` & `Teacher Portal`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Rất nhiều giảng viên và sinh viên Y Dược đã có sẵn file Excel/Anki `.csv` chứa 300–500 từ vựng Tiếng Anh Y khoa / TOEIC chuyên ngành; nếu phải gõ tay từng từ ở `AddWordView` thì họ sẽ ở lại Anki/Quizlet chứ không chuyển sang WordNest.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tính năng **Nhập hàng loạt từ vựng từ CSV/Quizlet** (dán trực tiếp định dạng `word - meaning` hoặc upload CSV, hệ thống tự điền IPA & audio đọc chuẩn) và cho giảng viên chia sẻ bộ từ đó qua 1 đường link cho cả lớp 75 SV lưu vào FSRS bằng 1 cú bấm. Hút trực tiếp tệp người dùng đang chán quảng cáo/thu phí đắt của Quizlet.
   3. **Vị trí/Tính năng cụ thể:** Chế độ **Micro-Exam (Làm bài theo cụm 10 phút)** trong `ExamStudio.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Với sinh viên lịch học dày đặc, nhìn vào 1 đề RC 75 phút hay LC 45 phút tạo rào cản tâm lý rất lớn; họ cần chế độ bấm vào là làm ngay 1 chặng 10 phút (VD: 15 câu Part 5, hoặc 3 đoạn Part 3, hoặc 2 bài đọc Part 7) có điểm dự báo cộng dồn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tab nhỏ **"Phiên nhanh 10 phút"** ngay trên `HomeView` và `ExamView` (tự động cắt cụm 15–20 câu từ các đề đã mở khóa hoặc Ngân hàng Đi chợ, chấm ngay và cộng streak). Tăng tỷ lệ hoàn thành bài luyện mỗi ngày ở nhóm người bận rộn lên `≥ 70%`.
   4. **Vị trí/Tính năng cụ thể:** Báo cáo tổng kết cuối kỳ dạng **PDF Bảng Điểm Đạt Chuẩn** trong `Teacher Portal` & `ProgressView`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Bộ môn Ngoại ngữ tại ĐH Y Dược cần lưu hồ sơ minh chứng quá trình tự học (self-study hours) của sinh viên vào cuối kỳ để cộng 20% điểm quá trình; ảnh PNG ở `ShareableResultCardModal` chỉ hợp đăng Facebook, không dùng làm minh chứng nộp khoa được.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung nút **"Xuất Báo Cáo Học Tập PDF"** (cá nhân & tổng hợp cả lớp): liệt kê tổng giờ học, số đề đã làm, tiến bộ điểm đầu vào → hiện tại, số từ FSRS đã thuộc vững, kèm mã xác thực chống sửa ảnh. Giúp giảng viên chuẩn hóa 100% hồ sơ điểm quá trình.
   5. **Vị trí/Tính năng cụ thể:** Cơ chế **Nhắc ôn FSRS thông minh qua Email tóm tắt tuần (Weekly Digest)** (tận dụng Resend Free 3.000 mail/tháng hoặc Web Push).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện tại nếu sinh viên bận trực bệnh viện 3 ngày không mở trình duyệt Web, WordNest hoàn toàn không có kênh nào gọi người học quay lại (vì chưa có app native push), khiến chuỗi streak gãy và thẻ FSRS dồn cục.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bật **Web Push Notification (0đ)** trên Chrome/Android & Safari iOS PWA để nhắc đúng 1 khung giờ người dùng chọn (VD: 21:00 *"Hôm nay bạn có 18 thẻ FSRS đến hạn — ôn 4 phút giữ chuỗi 12 ngày nhé!"*). Tăng D7 Retention thêm `≥ 18%` mà chi phí hạ tầng vẫn `0đ`.

---

### U278 — ThS. Huỳnh Tấn Đạt (Giảng viên Khoa Ngoại ngữ · ĐH Cần Thơ)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U278` · ThS. Huỳnh Tấn Đạt · Giảng viên Khoa Ngoại ngữ, ĐH Cần Thơ; giảng dạy 4 lớp Tiếng Anh tăng cường TOEIC (95 SV/lớp) cho sinh viên các tỉnh Đồng bằng Sông Cửu Long.
   - **Thiết bị & Bối cảnh thẩm định:** Laptop Acer Aspire cũ (Windows 10) + điện thoại Oppo A58 dùng mạng 4G chập chờn tại KTX Khu B ĐH Cần Thơ để test thực tế điều kiện mạng của sinh viên miền Tây.
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Điều kiện tài chính của sinh viên ĐBSCL khá eo hẹp (nhiều em không dám bỏ 3–5 triệu đi học trung tâm); mạng WiFi ký túc xá buổi tối rất yếu nên các nền tảng video nặng như Prep hay YouTube hay bị xoay vòng liên tục.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Test tốc độ tải trang `/gioi-thieu`, `/bang-gia`, mở audio MP3 Listening của `450-t1-lc` qua mạng 4G tốc độ giới hạn, test `DictationView` (quan sát hiện tượng 18 thumbnail YouTube vỡ khi mạng chậm/chặn `i.ytimg.com`).
   - So sánh giá `Tự Học 149k/năm` & `CLB 39k/HV/tháng` với túi tiền sinh viên Cần Thơ.
   - Thử `BillingCheckoutModal` để đánh giá độ dễ dùng của chuyển khoản VietQR với sinh viên tỉnh.

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Mức giá **`149.000đ/năm`** là "cứu cánh" thật sự cho sinh viên tỉnh lẻ — rẻ bằng 1/20 học phí trung tâm mà vẫn có đủ kho đề sạch, giải tiếng Việt chi tiết và FSRS không giới hạn.
     2. Chuyển khoản **VietQR PayOS** tự mở sau 5 giây cực kỳ phù hợp với sinh viên Việt Nam (ai cũng có app ngân hàng MB/Vietcombank/BIDV, không cần thẻ tín dụng Visa/Mastercard như Duolingo hay Quizlet!).
     3. Kiến trúc học bằng văn bản LaTeX sắc nét + Audio MP3 nhẹ (Cloudflare R2) chạy nhanh vượt trội so với các app nhồi video bài giảng nặng nề.
   - **Nhận định thẳng thắn từ góc nhìn chủ lớp:** *"Ở miền Tây tụi nhỏ đâu có tiền học mấy app 5–7 triệu, WordNest giá 149k/năm mà xài mượt không cần thẻ Visa là ăn đứt rồi! Nhưng gói CLB 39k/HV/tháng nhân 4 tháng cũng ra 156k — nhiều em sẽ hỏi sao đắt hơn mua gói Tự Học 149k cả năm? Các bạn cần có thêm gói Lớp Tự Học giá siêu mềm cho sinh viên tỉnh!"*
   - **Điểm hài lòng hiện tại:** `8,2 / 10` · **Xác suất đưa vào lớp khi có Teacher Portal:** `90%` · **Xác suất ký gói B2B/CLB hoặc giới thiệu:** `75%` · **Phiếu chọn Wave 2:** `Mở rộng sâu TOEIC L&R + Hệ sinh thái Teacher/CLB`.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** Cấu trúc giá B2B tại `src/lib/billing-catalog.ts` (hiện chỉ có 1 mức duy nhất `Lớp Học & CLB · 39.000đ/HV/tháng`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện gói B2B chỉ đóng gói theo quyền lợi Gia Sư Pro (`39k/tháng`), nên 1 học kỳ 4 tháng tốn `156k/SV` — cao hơn cả gói `Tự Học 149k/NĂM`! Với các lớp đại học tỉnh lẻ không nhất thiết cần 600 lượt Cô My/tháng mà chỉ cần kho đề + lời giải + FSRS + quản lý lớp học, mức `39k/tháng` hơi cao so với thu nhập sinh viên ĐBSCL.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tách gói B2B thành 2 bậc: **(1) `Lớp Tự Học Cơ Bản` · `99.000đ/SV/năm`** (từ 30 SV, full quyền Tự Học + vào lớp của giảng viên + bảng xếp hạng, không tốn chi phí API Aoede của WordNest — biên lãi gần 95%!) và **(2) `Lớp Gia Sư Pro` · `39.000đ/SV/tháng`**. Tăng tỷ lệ chốt đơn tại các trường ĐH tỉnh lẻ lên gấp `2–3 lần`.
   2. **Vị trí/Tính năng cụ thể:** Xử lý ảnh thumbnail & tối ưu mạng yếu ở `DictationView.tsx` (18 video YouTube) và `ExamStudio.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi sinh viên dùng 4G hết tốc độ cao hoặc mạng KTX chặn/chậm `i.ytimg.com`, toàn bộ 18 thẻ bài nghe ở `DictationView` hiện icon ảnh vỡ rất phản cảm; đồng thời file MP3 45 phút nghe chập chờn nếu không tải đệm tốt.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung ảnh fallback SVG/gradient nội bộ theo chủ đề cho thẻ video ở `DictationView` (không bao giờ hiện ảnh vỡ), và thêm nút **"Tải sẵn Audio đề này vào máy (Cache Offline)"** dùng Cache API / IndexedDB cho phép sinh viên tải đề lúc ở thư viện rồi về KTX làm không cần mạng. Giảm lỗi gián đoạn bài nghe trên 4G yếu đi `≥ 80%`.
   3. **Vị trí/Tính năng cụ thể:** Chính sách **Học bổng / Miễn phí cho Sinh viên Vượt khó & Chương trình Cộng tác viên Trường Tỉnh**.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Tại các trường đại học lớn ngoài Hà Nội/TP.HCM (Cần Thơ, Huế, Vinh, Thái Nguyên), WordNest gần như không có đối thủ làm cộng đồng địa phương bài bản; đây là mỏ vàng tăng trưởng 0đ nếu biết tạo thiện cảm với giảng viên và Ban Cán Sự lớp.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tặng **5 suất Tự Học 1 năm miễn phí** cho mỗi lớp ≥ 50 SV do giảng viên giới thiệu (dành cho SV vượt khó hoặc Top 5 lớp) + cấp **Mã lớp giảm 20% (`CTU20`)** kèm cơ chế thưởng cho lớp trưởng/CTV. Chi phí cận biên gần `0đ` (gói Tự Học không tốn API Pro) nhưng tạo độ phủ truyền miệng cực mạnh toàn trường.
   4. **Vị trí/Tính năng cụ thể:** Bổ sung **Tiếng Việt giải thích siêu dễ hiểu + Từ điển giải nghĩa đơn giản** cho nhóm đầu vào yếu (`450–550`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên miền Tây học chương trình phổ thông ít được luyện nghe, nên ở lời giải tĩnh `450-t1` khi thấy thuật ngữ ngữ pháp tiếng Anh hoặc giải thích ngắn gọn ~100 ký tự chưa dịch 4 đáp án, các em vẫn không tự hiểu được nếu không có thầy giải thích lại.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung nút bật/tắt **"Chế độ Mất gốc (Hiện bản dịch trọn câu + chú thích mẹo làm nhanh)"** trong `QuickExplanationCard.tsx` cho 2 bộ `450–550` và `600–700`, đảm bảo 100% câu giải thích rõ vì sao 3 đáp án kia sai. Tăng tỷ lệ tự học hiểu ngay không cần giáo viên giảng lại lên `≥ 85%`.
   5. **Vị trí/Tính năng cụ thể:** Chiến lược **Wave 2** — Tập trung giữ trọn sân chơi TOEIC L&R & Hệ thống lớp học trước khi mở rộng.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Thị trường sinh viên tỉnh lẻ 90% học TOEIC L&R để ra trường; nếu WordNest phân tán sức lực 5 triệu sang làm IELTS quá sớm khi kho đề TOEIC mới có 5 bộ và chưa có Teacher Portal, WordNest sẽ hụt hơi ở chính phân khúc dễ thắng nhất.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khóa mục tiêu Wave 2A (6 tháng đầu): đạt **10 Bộ Đề Thực Chiến TOEIC (2.000 câu)** + **Teacher/CLB Portal hoàn chỉnh** + **Tách luyện 7 Part lẻ**; chỉ sang Wave 2B (TOEIC S&W / IELTS) khi đã đạt mốc ≥ 3.000 tài khoản trả phí ổn định.

---

### U279 — ThS. Ngô Thị Thanh Thảo (Giảng viên ĐH Ngoại ngữ · ĐH Đà Nẵng)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U279` · ThS. Ngô Thị Thanh Thảo · Giảng viên Trường ĐH Ngoại ngữ – ĐH Đà Nẵng; phụ trách giảng dạy học phần Tiếng Anh tăng cường & TOEIC định hướng nghề nghiệp (60 SV/lớp) cho sinh viên ĐH Bách Khoa, ĐH Kinh tế và ĐH Du lịch Đà Nẵng.
   - **Thiết bị & Bối cảnh thẩm định:** MacBook Air M1 (Chrome) + Samsung Galaxy S23, trải nghiệm cả 5 tab chính và đối chiếu nhu cầu thực tế của sinh viên khu vực Miền Trung (rất mạnh ngành Du lịch – Khách sạn – IT).
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Sinh viên miền Trung sau khi thi xong TOEIC vẫn bị doanh nghiệp du lịch, khách sạn 5 sao và công ty phần mềm tại Đà Nẵng chê "có bằng 650 mà không mở miệng nói hay viết email được"; giảng viên muốn một nền tảng nối liền luyện thi TOEIC với kỹ năng giao tiếp công sở thực dụng.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Kiểm tra `CustomExamBuilderPanel.tsx` (thấy có sẵn chủ đề `Du lịch & Khách sạn`, `Ăn uống & Nấu ăn`, `Nghề nghiệp & Văn phòng`).
   - Trải nghiệm `ShadowingPanel.tsx` trong tab `Nghe video`, kiểm tra `VocabHubView` và đọc cấu trúc giọng đọc Cô My (`Aoede` + 4 giọng khác).
   - Xem `/bang-gia`, `ShareableResultCardModal.tsx` và phân tích định vị cạnh tranh giữa WordNest với Elsa Speak / Prep / Study4.

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Có sẵn phòng **Nghe chép + Shadowing ghi âm chấm phát âm (`ShadowingPanel`)** ngay trong cùng một app với phòng thi TOEIC — một sự kết hợp cực kỳ hợp lý cho định hướng tiếng Anh ứng dụng.
     2. 6 chủ đề trong **Đi chợ Tự lắp đề** (`Du lịch & Khách sạn`, `Ăn uống & Nấu ăn`, `Xây dựng & Kỹ thuật`...) rất sát với cơ cấu ngành nghề sinh viên các trường thành viên ĐH Đà Nẵng.
     3. Giọng **Cô My (`Aoede`)** tự nhiên, ít bị giọng máy, có tiềm năng mở rộng thành bạn luyện nói tình huống công sở cực tốt.
   - **Nhận định thẳng thắn từ góc nhìn chủ lớp:** *"Study4 chỉ lo đánh trắc nghiệm lấy bằng, Elsa chỉ lo uốn lưỡi phát âm, còn WordNest đang nắm trong tay cả kho từ vựng công sở, Shadowing lẫn giọng AI tự nhiên! Wave 2 các bạn đừng đi đánh IELTS đẫm máu nữa — mở nhánh Tiếng Anh Giao tiếp Công sở nối thẳng sau TOEIC mới là đại dương xanh!"*
   - **Điểm hài lòng hiện tại:** `7,5 / 10` · **Xác suất đưa vào lớp khi có Teacher Portal:** `80%` · **Xác suất ký gói B2B/CLB hoặc Affiliate:** `65%` · **Phiếu chọn Wave 2:** `Tiếng Anh Giao tiếp Công sở (Business English)`.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** Chiến lược Wave 2 — **Tiếng Anh Giao tiếp Công sở (Business English Roleplay)** kết hợp Cô My `Aoede` và `ShadowingPanel`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Rất nhiều sinh viên thi xong TOEIC là lập tức ngừng gia hạn gói học (vòng đời khách hàng chỉ 2–3 tháng), làm lãng phí công sức thu hút người dùng. Trong khi đó ngay sau kỳ thi, họ lại đi tìm app luyện phỏng vấn xin việc, viết email và nghe-nói công sở.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Xây dựng module Wave 2 **"Công Sở Thực Chiến cùng Cô My"** gồm 30 kịch bản nhập vai (Phỏng vấn xin việc, Check-in khách sạn, Họp báo cáo tiến độ, Phản hồi email khách hàng khó tính) tận dụng ngay giọng `Aoede` + micro sẵn có trong `SpeakingWritingStudio.tsx`. Kéo dài vòng đời khách hàng trả phí (LTV) từ `3 tháng` lên `≥ 9 tháng`.
   2. **Vị trí/Tính năng cụ thể:** Kho 18 video trong `DictationView.tsx` (hiện gồm 11 TED, 3 nhạc, 2 đời sống, 1 IELTS, 1 shorts — **0 bài tình huống công sở/TOEIC**).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên luyện TOEIC và chuẩn bị đi làm vào tab `Nghe video` thấy toàn TED Talks học thuật và nhạc pop, thiếu hẳn các đoạn hội thoại đặt phòng khách sạn, họp văn phòng, gọi điện xác nhận đơn hàng sát với Part 3–4 TOEIC.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung tối thiểu **10 bài Nghe chép & Shadowing tình huống Công sở / TOEIC Part 3–4** (có thể trích chính các đoạn hội thoại 4 giọng US/UK/AU/CA từ kho đề WordNest đã có sẵn MP3 + Transcript mốc giây — **tốn 0đ sản xuất nội dung mới!**). Tăng tỷ lệ người dùng TOEIC sử dụng tab `Nghe video` từ `< 25%` lên `≥ 60%`.
   3. **Vị trí/Tính năng cụ thể:** Tính năng chấm phát âm Shadowing trên bản Desktop Electron (`ShadowingPanel.tsx`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở `00_PRODUCT_GROUND_TRUTH.md` ghi nhận Web Speech API chấm tức thì bị tắt trên Electron Desktop, khiến sinh viên dùng bản cài máy tính không dùng được tính năng Shadowing miễn phí và tưởng tính năng bị hỏng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị thông báo minh bạch hướng dẫn mở `app.wordnest.vn` trên Chrome để dùng Shadowing tức thì (hoặc tích hợp chấm qua Gemini Audio cho người có Pro/Key) ngay tại nút Ghi âm của bản Desktop. Xóa bỏ 100% trải nghiệm "bấm không chạy" gây mất điểm uy tín khi giảng viên demo trên lớp.
   4. **Vị trí/Tính năng cụ thể:** Công cụ **Giao bài Shadowing / Nghe chép theo tuần** trong Teacher Portal.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Giảng viên ngoại ngữ rất muốn kiểm tra khả năng nghe–nhại của 60 sinh viên hàng tuần, nhưng thu 60 file ghi âm trên Zalo hay Google Classroom rồi nghe hết từng file là bất khả thi.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép giảng viên giao 1 bài Nghe chép + 3 câu Shadowing mỗi tuần; hệ thống tự động chấm `% chính xác chính tả` và `điểm phát âm trung bình`, chỉ lọc ra 10 sinh viên điểm thấp nhất để giảng viên nghe lại và góp ý. Giảm `80%` thời gian chấm bài nghe–nói cho giảng viên.
   5. **Vị trí/Tính năng cụ thể:** Cơ chế **Affiliate / Hoa hồng giới thiệu 20–25% cho Giảng viên & Cố vấn học tập** tại `CommercialCouponsTab.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nhiều giảng viên không muốn đứng ra thu tiền hộ sinh viên (vì ngại vấn đề tế nhị trong trường công lập), nhưng họ rất sẵn lòng chia sẻ **Mã ưu đãi riêng của lớp** (VD: `CO_THAO_UDN` giảm 15% cho SV) nếu sinh viên tự quét VietQR trực tiếp với WordNest và giảng viên nhận được quỹ sách/chiết khấu hợp tác minh bạch hoặc tài khoản Pro miễn phí cho cả bộ môn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung loại mã **Partner/Teacher Referral Code** trong `CommercialCouponsTab.tsx`: sinh viên nhập mã được giảm `10–15%`, hệ thống tự ghi nhận số đơn quy đổi theo mã đó để trả hoa hồng `20%` (hoặc quy đổi thành suất học bổng tặng lại sinh viên). Đẩy tỷ lệ giảng viên chủ động giới thiệu WordNest tự nhiên tăng gấp `3 lần`.

---

### U280 — ThS. Dương Minh Tuấn (Giảng viên Khoa Ngoại ngữ - Sư phạm · ĐH Nông Lâm TP.HCM)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U280` · ThS. Dương Minh Tuấn · Giảng viên Khoa Ngoại ngữ - Sư phạm, ĐH Nông Lâm TP.HCM (Thủ Đức); dạy các lớp đại cương đông tới **110 sinh viên/lớp**, tỷ lệ sinh viên nợ chuẩn đầu ra TOEIC 450 cuối khóa khá cao.
   - **Thiết bị & Bối cảnh thẩm định:** Laptop Lenovo ThinkPad E14 (Chrome) + điện thoại Realme C55, đánh giá ngay sau buổi coi thi thử chuẩn đầu ra của khoa.
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Lớp quá đông (110 SV), sinh viên sống rải rác ở Làng Đại học Thủ Đức, trình độ chênh lệch lớn; giảng viên cần một công cụ tự động hóa hoàn toàn khâu kiểm tra tiến độ, nhắc nhở và có lộ trình "cứu vớt" cấp tốc trong 4–6 tuần cho nhóm nợ bằng ra trường.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Trải nghiệm `OnboardingWizard` (`Lấy lại gốc A1–A2+ · 4 tuần` & `TOEIC 550+ · 6 tuần`), kiểm tra `RoadmapStepperCard` và `ExamRoadmapMindMap` trong tab `Luyện đề → Lộ trình`.
   - Kiểm tra `ProgressView.tsx`, bấm thử nút luyện ngay 1 Part yếu trong bảng 7 Part (phát hiện lỗi chỉ chuyển tab `exam` kèm toast chứ không mở đúng Part).
   - Xem `AdminCommercialCockpit.tsx` và `BillingCheckoutModal.tsx` để đánh giá khả năng triển khai hàng loạt cho 300–500 SV khoa.

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Tính năng **`Luyện lại câu hay sai` (`assembleMistakeDrillPaper`)** và danh sách từ hay quên (`leech`) giúp sinh viên nợ bằng tập trung đúng lỗ hổng thay vì học lan man.
     2. Có **Lộ trình tuần (`RoadmapStepperCard` & `ExamRoadmapMindMap`)** trực quan, tạo cảm giác có bản đồ rõ ràng cho sinh viên năm cuối đang hoảng loạn chạy chuẩn đầu ra.
     3. Mô hình Web-First 0đ cài đặt + giá `149k/năm` cực kỳ dễ phổ cập đại trà tại Làng Đại học Thủ Đức nơi có hàng chục nghìn sinh viên Nông Lâm, ĐH Quốc Gia.
   - **Nhận định thẳng thắn từ góc nhìn chủ lớp:** *"Ở Làng Đại học Thủ Đức có hơn 60.000 sinh viên, đứa nào năm 3–4 cũng khóc ròng vì nợ TOEIC 450–500! Chỉ cần WordNest sửa ngay cái nút 'Luyện Part yếu' cho nó mở thẳng bài tập thật, thêm gói chạy nước rút 30 ngày và bảng theo dõi lớp 100 SV thì khỏi cần chạy quảng cáo Facebook, tụi nhỏ tự truyền tai nhau kín cả Làng Đại học!"*
   - **Điểm hài lòng hiện tại:** `7,8 / 10` · **Xác suất đưa vào lớp khi có Teacher Portal:** `85%` · **Xác suất ký gói B2B/CLB hoặc giới thiệu:** `70%` · **Phiếu chọn Wave 2:** `Mở rộng sâu TOEIC L&R + Hệ sinh thái Teacher/CLB`.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** Hành động `handlePracticePart` tại bảng phân tích 7 Part trong `ProgressView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi sinh viên yếu Part 2 hoặc Part 5 bấm nút luyện ngay trong `ProgressView`, hệ thống chỉ đá sang tab `Luyện đề` kèm thông báo nhắc tự tìm đề — sinh viên yếu lập tức bị lạc hướng và tắt app, làm đứt gãy hoàn toàn vòng lặp chẩn đoán → chữa bệnh.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Kết nối thẳng nút `"Luyện ngay Part X"` mở ngay phiên tập 15–20 câu đúng Part đó (ưu tiên lấy từ các câu đã từng sai + câu chưa làm trong kho đề hoặc `custom-question-bank.ts`). Tăng tỷ lệ hoàn thành phiên "chữa điểm yếu" sau khi xem báo cáo từ `< 15%` lên `≥ 65%`.
   2. **Vị trí/Tính năng cụ thể:** Chiến dịch **"Chạy nước rút 30 ngày thoát nợ TOEIC 450/550"** ngay trong `OnboardingWizard.tsx` và `HomeView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nhóm khách hàng sẵn sàng xuống tiền nhanh nhất trong năm là sinh viên còn 30–45 ngày tới hạn nộp chứng chỉ xét tốt nghiệp (tháng 4–5 và tháng 10–11), nhưng hiện `HomeView` chưa có đồng hồ đếm ngược ngày thi thật (Exam Countdown) tạo động lực cấp bách.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép học viên nhập **Ngày dự kiến thi TOEIC** ở Onboarding/Progress → hiển thị widget **"Còn 28 ngày đến kỳ thi · Hôm nay cần hoàn thành 25 câu + 15 từ"** trên đầu `HomeView`, đồng thời giảng viên thấy ngay ai có ngày thi gần nhất trong lớp để đốc thúc. Tăng tỷ lệ mua gói `Gia Sư Pro 1 tháng (59k)` trong mùa thi thêm `≥ 35%`.
   3. **Vị trí/Tính năng cụ thể:** Quy mô tạo mã nhóm tại `CommercialCouponsTab.tsx` (hiện giới hạn `max={100}` ở dòng 222).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Một lớp đại cương ở ĐH Nông Lâm hay ĐH Cần Thơ thường có `110–150` sinh viên, hoặc một khoa mua chung `300–500` suất; giới hạn `max=100` và quy trình phát mã rời từng chuỗi khiến giảng viên phải chia làm nhiều đợt, dễ lẫn lộn danh sách.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nâng giới hạn tạo gói nhóm lên `500` suất/đợt và bổ sung **1 Mã Lớp Đa Lượt (Multi-use Class Code có whitelist đuôi email trường hoặc số lượt tối đa, VD: `NLU-K49-TOEIC` dùng cho 120 SV)** thay vì bắt giảng viên gửi riêng 120 mã khác nhau cho từng bạn. Giảm `90%` công sức phát mã của giảng viên.
   4. **Vị trí/Tính năng cụ thể:** Cơ chế **Báo cáo tiến độ gửi tự động theo nhóm lớn (Cohort CSV Export)** trong Teacher Portal.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Với lớp 110 SV, giảng viên không xem từng hồ sơ một mà cần xuất 1 file Excel tổng hợp cuối tháng gồm: `MSSV`, `Họ tên`, `Số ngày học`, `Tổng câu đã làm`, `Điểm trung bình LC/RC`, `Xếp loại Đạt/Nguy cơ rớt` để nhập thẳng vào bảng điểm của trường.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **"Xuất Bảng Điểm Chuyên Cần (.xlsx/.csv)"** trong Teacher Portal kèm công thức quy đổi điểm quá trình tùy chỉnh (VD: hoàn thành ≥ 80% bài giao = 10 điểm chuyên cần). Trở thành lý do bắt buộc để giảng viên lớp đông chọn WordNest.
   5. **Vị trí/Tính năng cụ thể:** Cân bằng ngân hàng **"Đi chợ Tự lắp đề"** (`src/lib/custom-question-bank.ts` hiện có 0 câu Part 7 và 19 câu Mini-Listening).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên Nông Lâm hay bị liệt phần Nghe và Đọc ngắn Part 7 (email, thông báo 1 đoạn), nhưng vào Đi chợ gần 80% câu hỏi là Part 5 ngữ pháp, chưa đủ để giảng viên giao bài luyện tổng hợp 4 kỹ năng đọc–nghe cơ bản.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trong Wave 2, bổ sung thêm **60 câu Part 7 đoạn đơn ngắn (mức 450–600)** và **60 câu Mini-Listening có file MP3 thật** (ẩn transcript khi đang làm!) vào `custom-question-bank.ts` để giảng viên tự lắp đề kiểm tra 15 phút đa dạng mọi Part.

---

### U281 — Nguyễn Khánh Linh (Chủ nhiệm CLB Tiếng Anh ĐH Bách Khoa TP.HCM - BEC · 180 thành viên)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U281` · Nguyễn Khánh Linh (SV năm 4 Khoa Kỹ thuật Hóa học) · Chủ nhiệm CLB Tiếng Anh ĐH Bách Khoa TP.HCM (BEC), quản lý **180 thành viên chính thức** và tổ chức kỳ thi thử TOEIC quy mô 400–500 SV mỗi học kỳ tại cơ sở Lý Thường Kiệt & Dĩ An.
   - **Thiết bị & Bối cảnh thẩm định:** MacBook Air M2 + iPhone 14 Pro, họp cùng 5 bạn Ban Chủ Nhiệm CLB để tìm đối tác nền tảng tổ chức thi thử & đồng hành luyện TOEIC kỳ Xuân 2027.
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Mỗi lần tổ chức thi thử TOEIC cho 300–500 SV, CLB phải tốn tiền in đề giấy, mượn phòng, chấm phiếu tô bút chì cực mệt và rất sợ dính bản quyền sách ETS khi truyền thông lên Fanpage 15.000 lượt theo dõi của trường; cần một nền tảng cho CLB chạy thi thử online đồng loạt và in **Thẻ chứng nhận có Logo BEC** để sinh viên khoe Story.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Soi kỹ gói `Lớp Học & CLB (39k/HV/tháng từ 20 thành viên)` tại `/bang-gia` (`src/lib/billing-catalog.ts`), đặc biệt dòng cam kết *"Miễn phí tài khoản cho Ban Chủ Nhiệm & Giáo viên"* và *"Thẻ chứng nhận tên CLB"*.
   - Mở `ShareableResultCardModal.tsx` tạo thử thẻ ảnh Vuông 1:1 và Story 9:16 (phát hiện thực tế trên Canvas chỉ in cứng `WORDNEST · TOEIC ACADEMY`, chưa có tên hay logo CLB!).
   - Thử `BillingCheckoutModal` tab `Mã kích hoạt CLB` và kiểm tra `CommercialCouponsTab.tsx` (xem cơ chế xuất mã batch CSV).

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Chính sách **miễn phí tài khoản cho BCN CLB** + giá **39k/thành viên** (rẻ hơn hẳn Pro lẻ 59k) là điểm khởi đầu cực kỳ thiện chí để hợp tác Đoàn-Hội sinh viên.
     2. Giao diện **Thẻ Chứng Nhận HD (`ShareableResultCardModal`)** nền kem-vàng-xanh ngọc sang xịn, sinh viên Bách Khoa cực thích đăng Story khoe điểm thi thử.
     3. Đề 100% sạch bản quyền giúp CLB truyền thông công khai trên Fanpage trường và xin dấu xác nhận của Đoàn Thanh Niên dễ dàng.
   - **Nhận định thẳng thắn từ góc nhìn chủ CLB:** *"Trên `/bang-gia` các anh hứa 'Thẻ chứng nhận tên CLB' mà em mở `ShareableResultCardModal` lên chỉ thấy mỗi dòng `WORDNEST · TOEIC ACADEMY`, không có chỗ gắn tên hay logo BEC gì cả! Nếu cho CLB tụi em tổ chức sự kiện Thi Thử TOEIC 400 người miễn phí trên WordNest có gắn logo CLB trên thẻ điểm, em cam kết kéo 400 tài khoản mới cho app trong đúng 1 ngày Chủ nhật với chi phí marketing 0 đồng!"*
   - **Điểm hài lòng hiện tại:** `8,1 / 10` · **Xác suất đưa vào CLB khi có Club Portal:** `90%` · **Xác suất ký gói CLB hoặc hợp tác sự kiện:** `80%` · **Phiếu chọn Wave 2:** `TOEIC 4 kỹ năng (Speaking & Writing)`.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** Canvas render trong `src/components/ShareableResultCardModal.tsx` (dòng 113 & dòng 241) và dữ liệu `clubName` khi nhập mã CLB.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `billing-catalog.ts` dòng 252 cam kết *"Thẻ chứng nhận tên CLB"*, nhưng `renderCertificateCanvas` đang hardcode `WORDNEST · TOEIC ACADEMY` và `wordnest.vn · Luyện TOEIC cùng Cô My`, hoàn toàn không hiển thị `clubName` hay Logo của CLB mà thành viên vừa kích hoạt mã — gây hụt hẫng lớn vì đây là lý do hàng đầu CLB muốn hợp tác đồng thương hiệu (co-branding).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự động lấy `clubName` & `clubLogoUrl` từ tài khoản thành viên CLB để vẽ dải co-branding **`WORDNEST × [TÊN CLB]`** + logo CLB nhỏ ở góc trên thẻ + mã QR tham gia CLB ở góc dưới. Mỗi đợt thi thử 300 SV tạo ra `≥ 150` lượt share Story tự nhiên mang tên WordNest.
   2. **Vị trí/Tính năng cụ thể:** Tính năng **"Phòng Thi Thử Đồng Loạt (Live Mock Exam Event)"** cho CLB sinh viên.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hoạt động hút thành viên lớn nhất của mọi CLB Tiếng Anh ĐH là tổ chức *"Kỳ Thi Thử TOEIC Toàn Trường"* (mở đề đúng 08:00 Chủ nhật, đóng bài 10:00, 10:05 công bố Top 10 bảng vàng). Hiện WordNest chưa có chế độ hẹn giờ mở/đóng đề đồng loạt và bảng xếp hạng sự kiện.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Xây dựng **Club Mock Event Link** (`app.wordnest.vn/event/bec-toeic-2027`): BCN chọn 1 bộ đề (LC+RC), đặt giờ mở–đóng, SV đăng nhập Google vào thi cùng lúc → 10:05 tự động xuất **Bảng Xếp Hạng Sự Kiện & Thẻ Chứng Nhận Tham Gia** (tài trợ miễn phí sự kiện cho CLB đổi lấy 300–500 user đăng ký thật — chiến thuật tăng trưởng 0đ đỉnh nhất với vốn 5 triệu!).
   3. **Vị trí/Tính năng cụ thể:** Bảng quản trị thành viên CLB (`Club Leader Portal` tách riêng khỏi `AdminPortalShell.tsx`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** CLB BEC có 180 bạn chia thành 4 ban (Học thuật, Truyền thông, Đối ngoại, Thành viên mới); Chủ nhiệm cần phân công 3 bạn Ban Học thuật theo dõi tiến độ từng nhóm nhỏ 45 bạn, xem ai sắp hết hạn gói CLB để nhắc gia hạn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép tài khoản `club_leader` quản lý danh sách thành viên thuộc `clubId`, chia thành các **Nhóm nhỏ (Squads/Teams)**, xem tỷ lệ hoạt động tuần của từng nhóm và nhận thông báo trước 5 ngày khi lô mã CLB sắp hết hạn. Nâng tỷ lệ gia hạn CLB tháng thứ 2 lên `≥ 75%`.
   4. **Vị trí/Tính năng cụ thể:** Cơ chế **Tài trợ chéo & Chia sẻ doanh thu (Club Fund Sharing 25%)** tại `CommercialCouponsTab.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** CLB sinh viên luôn thiếu kinh phí tổ chức workshop, mua giải thưởng và in ấn. Nếu WordNest cấp mã giảm 15% độc quyền `BECBK15` cho toàn trường Bách Khoa và trích **25% doanh thu từ mã đó hoàn về Quỹ CLB BEC**, BCN sẽ chủ động truyền thông liên tục trên mọi kênh của trường cả năm.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nâng cấp `CommercialCouponsTab.tsx` hỗ trợ trường `partnerId` + `commissionRatePct` (20–30%), hiển thị trang đối soát minh bạch cho Chủ nhiệm CLB (`Số đơn thành công · Doanh thu · Quỹ CLB tích lũy`). Đạt CAC (chi phí tìm 1 khách hàng trả phí) gần `0đ` trả trước.
   5. **Vị trí/Tính năng cụ thể:** Mở rộng Wave 2 sang **TOEIC 4 kỹ năng (Speaking & Writing)** theo chuẩn đầu ra mới của khối kỹ thuật.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ngày càng nhiều sinh viên Bách Khoa thi TOEIC 4 kỹ năng để săn học bổng doanh nghiệp Nhật/Mỹ hoặc xét chuẩn chương trình tiên tiến, nhưng rất ít CLB có đủ mentor chấm bài nói–viết 1-1 cho hàng trăm bạn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ưu tiên Wave 2 đưa **TOEIC S&W** vào gói CLB (`+10k–15k/HV/tháng`), biến Cô My thành giám khảo chấm S&W tự động cho các buổi sinh hoạt CLB. Tăng tỷ lệ thành viên CLB nâng cấp lên gói trả phí thêm `≥ 40%`.

---

### U282 — Trần Đức Anh (Phó Chủ nhiệm CLB Tiếng Anh ĐH Kinh Tế Quốc Dân - NEU English Club · 140 thành viên)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U282` · Trần Đức Anh (SV năm 3 Marketing) · Phó Chủ nhiệm phụ trách Truyền thông & Chiến dịch của CLB Tiếng Anh ĐH Kinh Tế Quốc Dân (NEU, 140 thành viên).
   - **Thiết bị & Bối cảnh thẩm định:** Laptop Dell Inspiron + iPhone 15, chuyên chạy các thử thách học tập (30-Day Vocab Challenge) trên Facebook & Instagram Stories của sinh viên NEU.
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Mỗi kỳ CLB tổ chức chiến dịch *"30 Ngày Chạy KPI Từ Vựng & TOEIC"* nhưng thành viên phải chụp ảnh màn hình Quizlet/sổ tay nộp vào Google Form cực kỳ thủ công, ban tổ chức kiểm tra điểm danh muốn xỉu; cần hệ thống tự đếm streak, bảng xếp hạng tuần và vòng lặp chia sẻ Story cực cháy.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Trải nghiệm `HomeView` (Streak + `Streak Freeze` + `Daily Missions Card`), `VocabArcadeView` (chơi thử `Wordle Từ Vựng` & `Đấu Trường Boss`), `ShareableResultCardModal` (copy caption & tải ảnh 9:16).
   - Kiểm tra `/gioi-thieu` (phát hiện Hero badge vẫn ghi `WordNest v3.0`, chưa có mẫu âm thanh Cô My nghe thử ngay tại trang landing).

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Có hẳn **6 Mini-game Từ vựng (`VocabArcadeView`)** + hệ thống Rank/Sao + `Streak Freeze` — nền tảng gamification cực xịn để giữ lửa cho Gen Z.
     2. Chế độ xuất ảnh **Story 9:16 (`ShareableResultCardModal`)** sẵn nút `"Sao chép lời khoe"` giúp tiết kiệm khâu làm nội dung chia sẻ.
     3. Mức giá `49k–59k/tháng` và `149k/3 tháng` (Pro) hay `39k/HV` (CLB) quá dễ làm chiến dịch marketing "Học TOEIC bằng giá 1 ly trà sữa/tháng".
   - **Nhận định thẳng thắn từ góc nhìn dân Marketing CLB:** *"Sản phẩm cốt lõi quá ngon nhưng các anh đang bỏ lỡ 2 cú viral 0 đồng cực dễ làm: (1) Ở `/gioi-thieu` có Cô My giọng Aoede cực đỉnh mà lại KHÔNG có nút bấm nghe thử 15 giây ngay đầu trang; (2) Nút `Sao chép lời khoe` ở `ShareableResultCardModal` chỉ dán mỗi chữ `wordnest.vn` mà không có link giới thiệu cá nhân để rủ bạn nhận quà!"*
   - **Điểm hài lòng hiện tại:** `8,3 / 10` · **Xác suất đưa vào CLB khi có Club Portal:** `95%` · **Xác suất ký gói CLB hoặc Affiliate:** `85%` · **Phiếu chọn Wave 2:** `TOEIC 4 kỹ năng (Speaking & Writing)`.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** Nút `Sao chép lời khoe` & Canvas trong `ShareableResultCardModal.tsx` (dòng 294–296).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện caption mẫu chỉ là `"Hôm nay mình đạt ... tại wordnest.vn"` — không có động lực nào khiến bạn bè của người đăng phải bấm vào ngay, và người chia sẻ cũng không nhận được quyền lợi gì khi bạn bè đăng ký qua Story của mình.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn **Personal Referral Link + QR Code** (`wordnest.vn/?ref=DUCANH99`) tự động lên góc thẻ PNG và trong caption: *"Mời bạn dùng thử link này nhận ngay +7 ngày Gia Sư Pro / +15 lượt Cô My Aoede miễn phí — cả hai cùng có quà!"*. Tạo vòng lặp Viral Loop 0đ với tỷ lệ click-to-signup đạt `≥ 12%` từ Story sinh viên.
   2. **Vị trí/Tính năng cụ thể:** Chiến dịch **"Thử thách 30 ngày CLB (Club Challenge)"** tự động điểm danh thay cho Google Form.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ban tổ chức CLB NEU đang phải chấm tay 140 ảnh chụp màn hình mỗi tối để lọc ai giữ streak đủ 30 ngày nhận giấy chứng nhận hoạt động ngoại khóa (cộng điểm rèn luyện).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trong Club Portal, cho phép tạo **Challenge 14/30 ngày** (điều kiện tùy chọn: VD mỗi ngày ôn ≥ 15 từ FSRS hoặc làm ≥ 15 câu đề), hệ thống tự động điểm danh xanh/đỏ theo ngày và cuối đợt bấm 1 nút xuất danh sách **Hoàn thành thử thách + Chứng nhận CLB hàng loạt**. Giảm `100%` công sức điểm danh thủ công của BCN.
   3. **Vị trí/Tính năng cụ thể:** Trang `/gioi-thieu` (Hero badge ghi nhầm `WordNest v3.0`, chiều dài Mobile `7.309px`, thiếu demo giọng Cô My).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi CLB dán link `wordnest.vn/gioi-thieu` vào bài đăng tuyển thành viên, sinh viên mở trên điện thoại phải cuộn gần 9 màn hình mới hết mà vẫn chưa được *nghe thử* giọng Cô My Aoede — thứ thực sự khác biệt nhất so với Study4!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Sửa ngay badge lên `WordNest v3.1`, rút gọn trang `/gioi-thieu` trên Mobile còn `≤ 4.200px`, và đặt ngay 1 **Audio Player "Nghe thử 18 giây Cô My giảng bẫy Part 5 & Part 2"** (file MP3 tĩnh trên R2 — tốn `0đ` API!) ngay màn hình đầu tiên. Tăng tỷ lệ đăng ký từ `/gioi-thieu` lên `≥ 28%`.
   4. **Vị trí/Tính năng cụ thể:** Chế độ **Đấu đội giữa các CLB / Các trường (Inter-Club Arena)** trên nền `VocabArcadeView` & `ExamView`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên NEU, FTU, Bách Khoa cực kỳ máu lửa khi có giải đấu mang màu cờ sắc áo trường mình (kiểu *NEU vs FTU 7-Day TOEIC Cup*), nhưng hiện WordNest chưa có yếu tố thi đua liên cộng đồng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Mỗi tháng tổ chức 1 bảng tổng sắp điểm trung bình giữa các CLB đang dùng gói WordNest CLB (tính theo điểm trung bình/thành viên để CLB nhỏ vẫn thắng được CLB lớn), CLB vô địch tháng được tặng **miễn phí 1 tháng gia hạn**. Đốt bùng hiệu ứng truyền miệng giữa các trường ĐH toàn quốc với chi phí marketing `0đ`.
   5. **Vị trí/Tính năng cụ thể:** Gói **Creator / BCN Media Kit** đi kèm chương trình Affiliate 25%.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** BCN CLB muốn truyền thông cho WordNest trên Fanpage/Group trường nhưng phải tự chụp màn hình và thiết kế lại banner rất mất thời gian.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cung cấp sẵn thư mục **WordNest Club Media Kit** (5 mẫu poster Canva chỉnh tên CLB trong 30 giây, 3 video demo ngắn 20s giọng Cô My, kịch bản bài đăng thi thử) trong trang Đối tác CLB. Rút thời gian triển khai truyền thông của CLB từ 1 tuần xuống `< 2 giờ`.

---

### U283 — Lê Thị Thảo Vy (Chủ nhiệm CLB Tự học TOEIC ĐH Ngân Hàng TP.HCM · 85 thành viên)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U283` · Lê Thị Thảo Vy (SV năm 3 Tài chính - Ngân hàng) · Chủ nhiệm CLB Tự học TOEIC ĐH Ngân Hàng TP.HCM (Thủ Đức), quy mô **85 thành viên**, hoạt động hoàn toàn bằng quỹ sinh viên tự đóng góp.
   - **Thiết bị & Bối cảnh thẩm định:** Laptop HP 14" + iPhone 13, cẩn thận tính toán từng nghìn đồng thu–chi cho quỹ CLB để không bị lỗ khi gom mua chung cho thành viên.
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Gom tiền từ 85 sinh viên là cơn ác mộng — đợt đầu chỉ gom được 12–15 bạn đăng ký thử trước, sau đó tháng sau mới gom thêm 25 bạn nữa; nhưng quy định cứng `CLUB_MIN_MEMBERS = 20` khiến các nhóm nhỏ không chốt được gói CLB ngay đợt đầu.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Kiểm tra chi tiết `src/lib/billing-catalog.ts` (`CLUB_MIN_MEMBERS = 20`, `CLUB_PRICE_PER_MEMBER_VND = 39_000`) và so sánh bảng giá 4 gói trên `/bang-gia`.
   - Test `BillingCheckoutModal` (chuyển khoản VietQR & nhập mã CLB), xem `CommercialCouponsTab.tsx` để hiểu cách cấp phát và thời hạn mã.
   - Trải nghiệm `ExamView` (làm bộ `450–550` Free để kiểm tra giới hạn paywall câu 16) và `ProgressView`.

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Chính sách không gia hạn tự động trừ tiền ngầm giúp sinh viên yên tâm tuyệt đối khi gom mua chung qua CLB.
     2. Chế độ `Tự Học 149k/năm` kết hợp `Gia Sư Pro 39k/HV` (CLB) tạo 2 lựa chọn linh hoạt cho sinh viên ngân sách thấp lẫn nhóm cần Cô My kèm sát.
     3. Bảng so sánh 4 cột trên `/bang-gia` minh bạch từng con số hạn mức (15 câu đầu, 100 từ FSRS, 600 lượt Cô My, 2 thiết bị), rất dễ thuyết minh trước cuộc họp thành viên CLB.
   - **Nhận định thẳng thắn từ góc nhìn chủ CLB:** *"Em rất thích gói 39k/tháng nhưng ngưỡng tối thiểu 20 người hơi căng cho đợt chạy thử (pilot) của CLB nhỏ! Nhiều bạn muốn mua trước 10–12 suất cho Ban Học thuật và nhóm chạy gấp tháng này, thấy ngon tháng sau mới kéo cả 85 người vào. Chặn cứng 20 người là tự đuổi khách B2B tiềm năng rồi!"*
   - **Điểm hài lòng hiện tại:** `8,0 / 10` · **Xác suất đưa vào CLB khi có Club Portal:** `90%` · **Xác suất ký gói CLB / mua nhóm:** `80%` · **Phiếu chọn Wave 2:** `Mở rộng sâu TOEIC L&R + Hệ sinh thái Teacher/CLB`.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** Ngưỡng tối thiểu `CLUB_MIN_MEMBERS = 20` tại `src/lib/billing-catalog.ts` dòng 58.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nhiều CLB mới thành lập hoặc nhóm tự học theo lớp chỉ gom được `10–15` thành viên ở đợt đầu tiên; ngưỡng cứng `20` buộc họ phải mua lẻ `59k/tháng` hoặc bỏ cuộc sang nền tảng khác.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chia thang giá nhóm linh hoạt **3 nấc (Tiered Group Pricing)**: **`10–19 HV: 45.000đ/HV/tháng`**, **`20–49 HV: 39.000đ/HV/tháng`**, **`≥ 50 HV: 35.000đ/HV/tháng`** (vẫn tặng 2 suất BCN miễn phí). Tăng tỷ lệ chốt đơn thử nghiệm từ các nhóm/CLB nhỏ thêm `≥ 45%`.
   2. **Vị trí/Tính năng cụ thể:** Luồng **Gom đơn nhóm tự động (Group-Buy Link)** thay vì Chủ nhiệm phải đứng ra gom tiền mặt/chuyển khoản hộ.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Chủ nhiệm CLB cực kỳ ngại cầm tiền mặt/chuyển khoản cá nhân của 85 bạn (rất dễ nhầm lẫn sao kê và bị hiểu lầm thu lợi riêng). Nếu có đường link mua chung mà mỗi thành viên tự quét VietQR `39k` trực tiếp vào PayOS của WordNest dưới mã CLB thì nỗi đau này biến mất 100%!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Xây dựng **Link Mua Chung CLB (`wordnest.vn/clb/buh-toeic`)**: khi đạt đủ số người cam kết (hoặc CLB đã xác thực BCN), từng thành viên bấm link tự thanh toán VietQR đúng giá CLB `39k/tháng` và tự động được xếp vào danh sách lớp của CLB. Xóa sạch 100% áp lực thu hộ–chi hộ cho BCN CLB.
   3. **Vị trí/Tính năng cụ thể:** Cơ chế **Biên lai tổng hợp chi tiết cho Quỹ CLB (Club Receipt PDF)** sau khi mua lô mã.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Cuối học kỳ, Thủ quỹ CLB bắt buộc công khai sao kê thu–chi minh bạch lên nhóm thành viên và báo cáo Hội Sinh viên; hiện chỉ có email biên lai đơn lẻ, chưa có tờ xác nhận lô mã CLB (`Số lượng suất · Đơn giá · Tổng tiền · Tên CLB`).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi Admin xuất lô mã CLB trong `CommercialCouponsTab.tsx` (hoặc BCN thanh toán trực tiếp), hệ thống tự sinh 1 file **Biên Lai Xác Nhận Gói CLB (PDF)** có mã tra cứu đơn hàng để Thủ quỹ lưu hồ sơ. Tăng mức độ tin cậy khi duyệt chi quỹ Đoàn-Hội lên `100%`.
   4. **Vị trí/Tính năng cụ thể:** Tích hợp **Nhắc gia hạn theo chu kỳ 1 tháng / 3 tháng (Combo Học Kỳ CLB)** trong `BillingCheckoutModal.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Thu `39k` mỗi 30 ngày một lần khiến BCN mỗi tháng lại phải đi nhắc 85 người nạp lại, rớt dần 30–40% sau tháng đầu vì lười thao tác.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung gói **CLB 3 Tháng (`99.000đ/HV/3 tháng` — chỉ `33k/tháng`)** giúp CLB chốt trọn 1 kỳ luyện thi trong 1 lần duy nhất. Tăng dòng tiền trả trước (upfront cashflow) cho WordNest lên gấp `2,5 lần` và giảm tỷ lệ rớt tháng 2 xuống `< 15%`.
   5. **Vị trí/Tính năng cụ thể:** Chế độ **Phân quyền Cố vấn (Mentor/Buddy) trong CLB** để các anh chị 800+ kèm các em 450.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Đặc trưng của CLB Tự học ĐH Ngân Hàng là anh chị năm 3–4 (đã có 750–850+) kèm từng nhóm 8–10 em năm 1–2; hiện không có cách nào để Mentor xem sổ lỗi sai của 10 em trong nhóm mình mà không phải mượn mật khẩu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trong Club Portal, cho phép gắn vai trò `mentor` quản lý nhóm nhỏ `5–15 thành viên`, xem được **Sổ lỗi sai (`Lịch sử & Sổ lỗi`)** và **biểu đồ 7 Part** của mentee để kèm cặp trong buổi sinh hoạt Chủ nhật. Tạo sự gắn kết cộng đồng cực chặt mà không app luyện thi nào khác có.

---

### U284 — Hoàng Gia Bảo (Admin Group Facebook "Tự Học TOEIC 700+ Cho Dân Kỹ Thuật" · 42.000 thành viên)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U284` · Hoàng Gia Bảo (Kỹ sư Tự động hóa 25 tuổi, TOEIC 935) · Sáng lập & Admin Group Facebook *"Tự Học TOEIC 700+ Cho Dân Kỹ Thuật"* (42.000 thành viên, trong đó có nhóm mentor tự học cốt lõi 250 bạn hoạt động hằng ngày).
   - **Thiết bị & Bối cảnh thẩm định:** PC màn hình kép 27" (Windows 11, Chrome) + điện thoại Pixel 8, soi cực kỹ dưới góc độ dân kỹ thuật và quản trị cộng đồng lớn.
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Thành viên trong group ngày nào cũng xin link drive đề ETS lậu (rất hay bị Facebook đánh gậy bản quyền khóa group!) và than vãn không biết học từ vựng kiểu gì cho nhớ; anh muốn chọn 1 công cụ sạch, rẻ, có chương trình **Affiliate minh bạch** để ghim bài hướng dẫn lộ trình tự học mà vẫn có thu nhập duy trì đội ngũ Mod.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Kiểm tra sâu `ExamStudio` (chế độ split-pane Desktop + phím tắt + `CommandPalette Ctrl+K` + Floating Selection Toolbar).
   - Test `PersonalGeminiKeyWizard` (BYOK) và đánh giá giá trị gói `Tự Học 149k/năm` so với đối thủ Study4.
   - Xem `CommercialCouponsTab.tsx` & `AdminCommercialCockpit.tsx` để đánh giá khả năng hợp tác Affiliate / Mã giới thiệu cộng đồng.

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Chống vi phạm bản quyền tuyệt đối (`COMMERCIAL_BUILD=true`) — chia sẻ link WordNest trên Group Facebook 42k thành viên **không bao giờ lo bị Facebook xóa bài hay sập group vì bản quyền sách**!
     2. UX Desktop cực sướng tay cho dân kỹ thuật: `CommandPalette (Ctrl+K)`, gạch bỏ đáp án (strikethrough), tô sáng 4 màu, phím tắt Flashcard FSRS v5 và tự gắn khóa Gemini cá nhân không giới hạn.
     3. Lợi thế "149k/năm trọn gói sạch sẽ" quá mạnh để đứng cạnh Study4 vốn đang ngày càng nhiều khóa học giá cao và giao diện quảng cáo dày đặc.
   - **Nhận định thẳng thắn từ góc nhìn Admin cộng đồng 42k người:** *"WordNest v3.1.0 là sản phẩm ngon nhất trong tầm giá 150k tôi từng test năm nay, nhưng đội ngũ đang thiếu hẳn 'động cơ tăng trưởng 0 đồng' là **Cổng Đối Tác Affiliate (25–30%)**! Cứ mở cổng Affiliate tự động + Link Mini-test 10 câu nhúng bài Facebook, chỉ riêng 10 admin group tự học như tôi đã đủ kéo vài nghìn đơn/tháng cho các bạn mà các bạn không mất 1 đồng chạy Ads!"*
   - **Điểm hài lòng hiện tại:** `8,4 / 10` · **Xác suất đưa vào cộng đồng khi có Club/Affiliate Portal:** `90%` · **Xác suất hợp tác Affiliate / B2B:** `85%` · **Phiếu chọn Wave 2:** `Mở rộng sâu TOEIC L&R + Hệ sinh thái Teacher/CLB`.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** Hệ thống **Affiliate / CTV Cộng Đồng Tự Động (25–30% hoa hồng)** mở rộng từ `CommercialCouponsTab.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện `CommercialCouponsTab.tsx` chỉ tạo mã giảm giá chung (`FOUNDER300`), hoàn toàn không có trang `/doi-tac` cho Admin Group/KOL xem số click, số đăng ký, số đơn đã thanh toán PayOS và đối soát hoa hồng theo thời gian thực. Không có số liệu minh bạch thì không thủ lĩnh cộng đồng nào mặn mà quảng bá dài hạn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm cột `affiliate_user_id` & `commission_pct` vào bảng `coupons` và `orders` trên Cloudflare D1 + tạo màn hình **Affiliate Dashboard** gọn nhẹ (hiển thị link `?ref=GIABAO`, mã giảm `10%` cho người mua, hoa hồng `25%` trên mọi đơn `149k/năm` hoặc `Pro`, chốt thanh toán VietQR ngày 5 hàng tháng). Đây là kênh kéo 1.000+ khách hàng trả phí đầu tiên mà **không tốn 1 đồng nào trong ngân sách 5 triệu**.
   2. **Vị trí/Tính năng cụ thể:** Tính năng **"Mini-Test 10 câu đố vui TOEIC (Shareable Quiz Link)"** hút traffic từ Group Facebook.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên Group Facebook, bài viết chỉ dán link giới thiệu app rất ít tương tác (reach thấp); ngược lại bài viết kiểu *"Thử thách 10 câu bẫy Part 5 hay sai nhất — ai đạt 9/10 bình luận ảnh điểm nhận tài liệu"* lại kéo hàng trăm bình luận và share tự nhiên.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tạo route công khai `/thu-thach/[slug]` (chọn 10 câu bẫy từ `custom-question-bank.ts`, không cần đăng nhập để làm ngay, nộp bài hiện điểm `/10` + thẻ khoe điểm đẹp + nút *"Đăng nhập xem giải chi tiết 10 câu & nhận lộ trình WordNest"*). Tăng lưu lượng truy cập tự nhiên (organic traffic) từ Facebook/Zalo gấp `5–10 lần`.
   3. **Vị trí/Tính năng cụ thể:** Lỗi **không đảo vị trí đáp án** & lệch phân bổ `D = 2/300` trong `custom-question-bank.ts` (như báo cáo Cohort 9 phát hiện).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dân kỹ thuật rất tinh mắt về xác suất thống kê — chỉ cần làm 2 bộ Đi chợ 30 câu mà thấy đáp án D gần như bằng 0 thì sẽ bóc phốt trên Group Facebook ngay lập tức, làm hỏng uy tín cả bộ sản phẩm.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Vá ngay hàm `assembleCustomExamPaper` bật **xáo đáp án A/B/C/D tự động** (đảm bảo tỷ lệ A/B/C/D đều 22–28%) trước ngày Soft Launch 30/01/2027 để bảo vệ danh tiếng kỹ thuật tuyệt đối của WordNest.
   4. **Vị trí/Tính năng cụ thể:** So sánh công khai & minh bạch với các nền tảng khác (Comparison Block) tại `/gioi-thieu` và `/bang-gia`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi giới thiệu WordNest trên group, câu hỏi đầu tiên 100% thành viên bình luận là *"Cái này khác gì Study4 / Prep / Duolingo?"*. Hiện `/gioi-thieu` chưa có bảng định vị trực quan trả lời ngay câu hỏi đó.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm 1 khối **"WordNest phù hợp nhất với ai? (So sánh phương pháp học)"** khách quan, lịch sự (không nói xấu đối thủ): làm nổi bật 3 vũ khí độc tôn của WordNest — *(1) Kho đề sạch bản quyền có giải 2 tầng + Cô My giọng Aoede 1-1*, *(2) Vòng lặp FSRS v5 gắn trực tiếp trên đề*, *(3) Giá sinh viên 149k/năm không quảng cáo*. Tăng tỷ lệ chuyển đổi từ nhóm khách đang phân vân lên `≥ 30%`.
   5. **Vị trí/Tính năng cụ thể:** Mở rộng kho đề theo **Lịch phát hành OTA hàng tháng ("Mỗi tháng 1 Bộ Đề Mới")** công khai.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện 5 bộ đề (1.000 câu) là đủ cho tháng đầu, nhưng gói `Tự Học` bán theo **1 năm (149k/năm)** — nếu người dùng không thấy cam kết sẽ có thêm đề mới trong năm, họ sẽ do dự mua gói năm.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Công bố rõ **Lộ trình cập nhật kho đề 2027** ngay trên `/bang-gia` và thẻ thư viện `ExamView` (VD: *"Bao gồm miễn phí mọi Bộ Đề Thực Chiến mới phát hành qua OTA trong suốt 12 tháng — mục tiêu 12 bộ / 2.400 câu"*). Đẩy tỷ lệ chọn gói Năm `149k` tăng thêm `≥ 25%`.

---

### U285 — Phạm Mỹ Duyên (Chủ kênh TikTok "Duyên Học TOEIC Từ Con Số 0" · 85k Followers & Nhóm Zalo 320 SV)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U285` · Phạm Mỹ Duyên (23 tuổi, cựu SV ĐH Mở TP.HCM, đạt TOEIC 880 sau 5 tháng tự học) · Nhà sáng tạo nội dung TikTok (*85.000 followers*, trung bình 30k–150k view/video chia sẻ mẹo học TOEIC) và quản lý nhóm Zalo tự học 320 sinh viên.
   - **Thiết bị & Bối cảnh thẩm định:** iPhone 15 Pro Max (quay màn hình dựng clip review dọc 9:16) + iPad Gen 10.
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Khán giả TikTok 95% bấm link trên bio bằng **trình duyệt trong app TikTok (In-App Browser)** trên điện thoại màn hình dọc; nếu web load chậm, yêu cầu đăng nhập lằng nhằng hoặc không có demo nghe thử ngay trong 5 giây đầu thì 80% rớt sạch dù video triệu view!

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Mở thử `/gioi-thieu`, `/bang-gia`, `/` trên trình duyệt Mobile dọc `390×844` mô phỏng luồng người xem bấm link bio TikTok.
   - Quay thử màn hình giao diện Cô My đọc giọng `Aoede`, tính năng bôi đen dịch nhanh trong `ExamStudio`, và thẻ Story 9:16 trong `ShareableResultCardModal`.
   - Kiểm tra chính sách chia sẻ doanh thu cho KOC/Creator (chưa thấy mục đăng ký Affiliate trên web).

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. **Cô My nói giọng `Aoede`** kết hợp đọc cụm tiếng Anh cực kỳ "ăn hình, ăn tiếng" khi quay clip TikTok Review — chỉ cần quay 15 giây Cô My giảng bẫy Part 5 bằng giọng thật là khán giả hỏi xin link app ngập bình luận!
     2. Tính năng **bôi đen chọn chữ hiện Floating Toolbar** (Tra từ + Hỏi Cô My + Tô sáng 4 màu) nhìn trên màn hình cực kỳ "mướt" và khác biệt rõ rệt với web luyện đề truyền thống.
     3. Định giá **149k/năm (~12k/tháng)** và **59k/tháng** nằm đúng vùng "mua không cần suy nghĩ (impulse buy)" của Gen Z xem TikTok.
   - **Nhận định thẳng thắn từ góc nhìn KOC TikTok:** *"Giọng Cô My Aoede và cái giá 149k/năm sinh ra là để viral trên TikTok! Nhưng các anh phải sửa ngay 2 thứ trước khi book KOC: (1) Khách bấm từ link bio TikTok vào đang bị kẹt ở `LoginGate` không xem thử được gì ngay, lại còn lỗi nút Google trên trình duyệt trong app TikTok; (2) Chưa có chương trình KOC Affiliate 30% gắn thẳng mã riêng như `DUYEN15`!"*
   - **Điểm hài lòng hiện tại:** `8,2 / 10` · **Xác suất đưa vào cộng đồng Zalo/TikTok:** `90%` · **Xác suất hợp tác Affiliate KOC:** `90%` · **Phiếu chọn Wave 2:** `Tiếng Anh Giao tiếp Công sở (Business English)` *(do 60% follower TikTok của Duyên sau khi thi xong TOEIC hỏi mua tiếp app luyện nói đi làm/phỏng vấn)*.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** Khả năng tương thích **TikTok / Facebook In-App Browser** trên `LoginGate.tsx` & `/gioi-thieu`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Google OAuth chặn đăng nhập trong WebView của TikTok/Facebook/Zalo (báo lỗi `disallowed_useragent`); nếu nút `"Đăng ký nhanh bằng Google"` thất bại trong In-App Browser mà không có cảnh báo, 70% traffic từ TikTok KOC sẽ chết ngay cửa đăng nhập!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự động phát hiện In-App Browser (`TikTok`, `FBAN`, `Zalo`) để hiện banner hướng dẫn 1 chạm **"Mở bằng Safari / Chrome để đăng nhập Google 1 giây"** + ưu tiên hiển thị nút **"Nghe thử Cô My & Làm thử 3 câu ngay"** trên `/gioi-thieu` không cần login. Cứu lại `≥ 50%` traffic từ TikTok/Facebook Mobile.
   2. **Vị trí/Tính năng cụ thể:** **Chương trình KOC/Micro-Influencer Affiliate 0đ trả trước** (`25–30%` hoa hồng, payout VietQR).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Với ngân sách khởi nghiệp 5 triệu, WordNest không thể thuê KOL lớn (10–20 triệu/video), nhưng có hàng trăm micro-KOC học tiếng Anh (10k–100k followers) sẵn sàng quay clip miễn phí nếu được tặng tài khoản Pro + mã giảm 15% riêng (`DUYEN15`) + chia `25–30%` doanh thu thực thu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Mở trang `/cong-tac-vien` tự đăng ký mã KOC (Admin duyệt 1 chạm trong `AdminCommercialCockpit`), tự động track UTM + Coupon và cho KOC xem số đơn real-time. Mục tiêu tuyển `30` micro-KOC TikTok/Threads trong tháng đầu với chi phí cố định `0đ`.
   3. **Vị trí/Tính năng cụ thể:** Tối ưu **Landing Page Mobile (`/gioi-thieu`)** cho người bấm từ video dọc (hiện dài `7.309px`, không có clip/audio demo).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người xem TikTok có ngưỡng kiên nhẫn chỉ 8 giây; mở `/gioi-thieu` thấy nhiều chữ dài hơn 8 màn hình điện thoại mà không nghe được giọng Cô My ngay sẽ bấm Back thoát ra luôn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thiết kế khối Hero Mobile gọn trong 1 màn hình `390×844`: 1 câu slogan sắc + **nút bấm nghe ngay mẫu giọng Cô My (15s)** + 1 câu trắc nghiệm TOEIC tương tác bấm chọn A/B/C/D ra luôn lời giải + CTA to `48px` `"Dùng thử miễn phí 200 câu ngay"`. Tăng tỷ lệ chuyển đổi Mobile Landing → Đăng ký thêm `≥ 35%`.
   4. **Vị trí/Tính năng cụ thể:** Tính năng **"Kho clip ngắn / Luyện nghe Ngắn 60s (Short-form Dictation)"** trong `DictationView.tsx` (hiện mới có 1 bài `shorts`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Thế hệ Gen Z cực thích luyện nghe qua các đoạn hội thoại/phim/phỏng vấn ngắn 30–60 giây (vừa đủ giữ tập trung, dễ quay clip khoe quá trình học lên TikTok), trong khi 11/18 bài hiện tại là TED Talks dài 5–15 phút.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung danh mục **"Luyện Nghe Siêu Tốc 60s (Shorts & Công sở)"** với 15 đoạn ngắn 30–60 giây, hoàn thành 1 bài hiện thẻ điểm 9:16 đẹp mắt khoe ngay lên TikTok/Story. Tăng số bài nghe hoàn thành/tuần trên Mobile gấp `2 lần`.
   5. **Vị trí/Tính năng cụ thể:** Định hướng Wave 2 — **Tiếng Anh Phỏng vấn & Giao tiếp Công sở** nối liền cho khán giả sinh viên năm 3–4 sắp ra trường.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nội dung TikTok *"Từ mất gốc TOEIC → Tự tin phỏng vấn tiếng Anh vào công ty đa quốc gia"* có sức lan tỏa và khả năng bán gói `79k–99k/tháng` cực lớn; nếu Cô My có chế độ nhập vai Nhà tuyển dụng (HR Mock Interview) thì Duyên có thể quay chuỗi 10 video review kéo khách cực khủng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Phát triển 15 buổi **"Phỏng vấn thử cùng Cô My HR"** ở Wave 2 dựa trên khung ghi âm + chấm nói có sẵn của `SpeakingWritingStudio.tsx`. Tăng doanh thu duy trì sau kỳ thi TOEIC thêm `≥ 40%`.

---

### U286 — Vũ Quang Khải (Founder Server Discord "TOEIC Grind Vietnam" · 500+ thành viên)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U286` · Vũ Quang Khải (SV năm 4 CNTT ĐH Công nghệ - ĐHQG HN) · Founder Server Discord *"TOEIC Grind Vietnam"* (500+ thành viên, mỗi tối 21:00–23:30 có 60–90 bạn bật cam/chia sẻ màn hình ngồi cày Pomodoro học TOEIC chung).
   - **Thiết bị & Bối cảnh thẩm định:** PC Gaming 2 màn hình (Linux/Windows, Chrome + Electron Desktop App), bật Dark Mode 24/7, mê phím tắt, tốc độ load nhanh và công cụ tích hợp cộng đồng.
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Cộng đồng Discord rất thích cảm giác học cùng nhau (body doubling), thi đua bảng xếp hạng ngày, chia sẻ thống kê heatmap 20 tuần; tuy nhiên các web TOEIC khác toàn sáng chói không có Dark Mode chuẩn, hay giật lag và không có webhook/bot báo thành tích lên kênh Discord.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Test toàn diện bản Web + bản Desktop Electron ở chế độ **Dark Mode**, dùng `CommandPalette (Ctrl+K)`, phím tắt Flashcard FSRS v5, heatmap 20 tuần tại `ProgressView`, và `OfflineStatusBanner`.
   - Kiểm tra kiến trúc `BillingCheckoutModal` (mã CLB) và đánh giá chi phí mở phòng học chung trên hạ tầng Cloudflare Free Tier.

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. **Dark Mode toàn app + bản Desktop Electron + `Ctrl+K` Command Palette + FSRS v5** — trải nghiệm đúng chuẩn công cụ năng suất cao (như Notion/Linear) dành cho dân cày đêm, vượt xa mặt bằng các web EdTech Việt Nam!
     2. Kiến trúc **Offline-first sync queue** và giải tĩnh 0 token chạy nhanh tức thì, không phải chờ xoay loading khi chuyển câu.
     3. Hỗ trợ **BYOK (tự gắn khóa Gemini cá nhân)** ở gói `149k/năm` là cực phẩm với cộng đồng Discord rành công nghệ.
   - **Nhận định thẳng thắn từ góc nhìn Founder cộng đồng 500 người:** *"Anh em Discord tụi mình test qua là mê mẩn cái Dark Mode, Heatmap 20 tuần và FSRS v5 rồi! Nhưng muốn biến WordNest thành 'môi trường mặc định' của hàng chục server học tập (Study With Me) ở Việt Nam thì thiếu đúng 2 tính năng siêu nhẹ: (1) **Hồ sơ học tập công khai (Public Streak/Heatmap Card)** + **Webhook báo Top tuần lên Discord/Zalo**, và (2) **Đồng hồ Pomodoro tích hợp** ngay trên app!"*
   - **Điểm hài lòng hiện tại:** `8,5 / 10` · **Xác suất đưa vào cộng đồng Discord:** `95%` · **Xác suất tổ chức mua nhóm CLB / Affiliate:** `80%` · **Phiếu chọn Wave 2:** `Mở rộng sâu TOEIC L&R + Hệ sinh thái Teacher/CLB`.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** Tính năng **Club / Community Webhook (Discord & Telegram Bot 0đ)** gắn với bảng xếp hạng cộng đồng.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mỗi tối 23:00 trên Discord *"TOEIC Grind Vietnam"*, Mod phải tự thống kê ai học chăm nhất; nếu WordNest cho phép Chủ CLB dán 1 URL Discord Webhook để mỗi tối 22:00 tự bắn 1 tin nhắn Embed cực đẹp báo *"Top 5 chiến thần WordNest hôm nay của Server"* thì độ phủ thương hiệu trong cộng đồng tăng bùng nổ mà tốn `0đ` server!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trong Club Portal, thêm 1 ô dán `Discord / Telegram Webhook URL` + lịch Cron Cloudflare Workers (Free Tier) gửi bảng xếp hạng Top 5 ngày/tuần tự động. Tăng tỷ lệ thành viên Discord mở WordNest mỗi tối từ `35%` lên `≥ 75%`.
   2. **Vị trí/Tính năng cụ thể:** **Hồ sơ công khai chống gian lận (`wordnest.vn/u/khai-grind`)** chia sẻ Heatmap 20 tuần & Điểm dự báo TOEIC từ `ProgressView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dân học online rất tự hào về chiếc "lịch xanh GitHub" (Heatmap 20 tuần) và chuỗi streak 60 ngày của mình, nhưng hiện chỉ xem được nội bộ trong tài khoản chứ không có link công khai hay ảnh thẻ Heatmap để khoe trên Discord/Threads/LinkedIn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung tùy chọn bật **Public Study Profile** (ẩn thông tin nhạy cảm, chỉ hiện Tên hiển thị, Streak, Heatmap 20 tuần, Số từ FSRS đã thuộc, Điểm TOEIC dự báo & Huy hiệu CLB) kèm nút copy link 1 chạm. Tạo nguồn backlink và người dùng mới tự nhiên ổn định mỗi tháng.
   3. **Vị trí/Tính năng cụ thể:** **Chế độ Đấu Phòng Nhanh (1v1 / Group Quiz Room từ Ngân hàng 300 câu)** cho buổi sinh hoạt tối của cộng đồng.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Cuối tuần server Discord hay tổ chức mini-game Kahoot/Quizizz 15 câu Part 5 cho 50 người cùng bấm thi tốc độ, nhưng phải tự soạn câu hỏi cực khổ. WordNest đang có sẵn 300 câu `custom-question-bank.ts` có sẵn giải thích và mẹo!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tạo chế độ **"Phòng Đấu Đề Nhóm (Async/Timed Room)"** siêu nhẹ (không cần WebSocket đắt tiền — dùng chung 1 mã phòng cố định đề 20 câu, nộp trong khung 15 phút là xếp hạng ngay trên D1). Biến các buổi sinh hoạt cuối tuần của hàng trăm CLB/Discord thành kênh trải nghiệm WordNest sống động.
   4. **Vị trí/Tính năng cụ thể:** **Thanh Pomodoro 25/5 nhỏ gọn + Nhạc Lo-fi nhẹ** gắn trên header `HomeView` / `VocabHubView`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện thành viên phải mở thêm 1 tab YouTube/Pomofocus song song với WordNest để canh giờ học 25 phút, rất dễ bị xao nhãng sang xem video giải trí khác.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **Timer Pomodoro (25p học / 5p nghỉ)** siêu nhẹ ở góc trên thanh điều hướng (tự động ghi nhận phút tập trung vào mục tiêu ngày trên `HomeView`). Tăng thời lượng phiên học trung bình (Avg Session Duration) thêm `≥ 25%`.
   5. **Vị trí/Tính năng cụ thể:** Đóng gói **Bản Desktop không cần chứng chỉ đắt tiền (PWA Desktop App) + Hướng dẫn SmartScreen rõ ràng**.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Như `MASTER_AI_BRIEF.md` nêu, bản Electron chưa mua chứng chỉ ký số (~7,1 triệu) nên Windows sẽ hiện màn hình xanh SmartScreen khiến người mới sợ dính virus; trong khi Chrome/Edge hỗ trợ cài `app.wordnest.vn` làm Desktop PWA chỉ bằng 1 nút bấm mà KHÔNG BAO GIỜ bị cảnh báo SmartScreen!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ưu tiên nút **"Cài App Máy Tính 1 Giây (Web App PWA)"** trên `/gioi-thieu` & thanh header để giữ nguyên ngân sách 5 triệu an toàn, chỉ để link tải Electron ở mục nâng cao cho power user. Giảm `90%` tỷ lệ người dùng hoảng sợ vì cảnh báo Windows SmartScreen.

---

### U287 — Nguyễn Phương Nhi (Chủ nhiệm CLB Tiếng Anh ĐH FPT Đà Nẵng · 65 thành viên)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U287` · Nguyễn Phương Nhi (SV năm 3 Quản trị Kinh doanh, ĐH FPT Đà Nẵng) · Chủ nhiệm CLB Tiếng Anh (65 thành viên), tập hợp sinh viên học tiếng Anh nền tảng Summit/Transition để thi chuyển giai đoạn và săn chứng chỉ TOEIC/IELTS.
   - **Thiết bị & Bối cảnh thẩm định:** MacBook Air M2 + iPhone 15 Plus, quen trải nghiệm các sản phẩm công nghệ hiện đại (Duolingo Max, Notion, Quizlet) và đánh giá rất khắt khe về cảm xúc UX & độ vui khi học.
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Sinh viên FPT rất rành công nghệ, tiêu chuẩn thẩm mỹ cao và chuộng học qua game/tương tác AI; CLB cần một nền tảng vừa đủ chiều sâu luyện thi học thuật (TOEIC & IELTS) vừa vui như Duolingo để giữ thành viên sinh hoạt đều qua các kỳ học nhanh (block 4 tháng).

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Chơi thử cả 6 mini-game trong `VocabArcadeView` (`Wordle`, `MatchRush`, `WordScramble`, `BossBattle`, `WordBomb`, `AirCombat`), xem bảng từ `VocabDeckLibrary` (thấy sẵn 8 bộ từ IELTS!).
   - Thử phòng thi `ExamStudio`, hỏi Cô My 4 lượt liên tiếp với giọng `Aoede` và kiểm tra tính năng `ShareableResultCardModal`.
   - Đánh giá so sánh trực diện WordNest với Duolingo & Quizlet Plus về giá trị thực chiến.

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Kết hợp được sự **nghiêm túc học thuật** (đề LaTeX sắc nét, FSRS v5, báo cáo 7 Part) với sự **vui nhộn của 6 mini-game từ vựng** — Duolingo vui nhưng thi không đậu, còn web luyện đề truyền thống thì chán ngắt!
     2. Giao diện ấm, tối giản, không quảng cáo nhảy lung tung, ảnh bìa 6 game và bìa đề sách đẹp đồng bộ.
     3. Cô My phản hồi giọng nói tự nhiên tạo cảm giác hiện đại như gia sư AI cao cấp mà giá chỉ bằng 1/5 Duolingo Max.
   - **Nhận định thẳng thắn từ góc nhìn chủ CLB trường công nghệ:** *"Tụi em ở FPT vừa có nhóm cần TOEIC ra trường, vừa có nhóm rất đông cần IELTS 6.0–6.5 để miễn học phí tiếng Anh đầu vào (tiết kiệm cả chục triệu tiền học tiếng Anh dự bị!). Em thấy trong kho từ vựng của WordNest có sẵn 8 bộ IELTS và code `SpeakingWritingStudio` cũng viết sẵn IELTS rồi — Wave 2 các anh mở IELTS Academic giá 99k–149k đi, riêng sinh viên FPT toàn quốc (HN, HCM, ĐN, Cần Thơ, Quy Nhơn) là một mỏ vàng cực lớn!"*
   - **Điểm hài lòng hiện tại:** `8,1 / 10` · **Xác suất đưa vào CLB khi có Club Portal:** `90%` · **Xác suất ký gói CLB hoặc Affiliate:** `85%` · **Phiếu chọn Wave 2:** `IELTS Academic`.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** Lộ trình mở khóa **IELTS Academic Wave 2** tận dụng `SpeakingWritingStudio.tsx` & 8 bộ từ IELTS có sẵn.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện tại phân khúc IELTS đang bị thống trị bởi các gói `4–12 triệu` (Prep, IELTS Fighter, trung tâm), tạo ra khoảng trống khổng lồ cho nhóm sinh viên cần IELTS `6.0–6.5` (FPT, RMIT dự bị, xét tốt nghiệp) chỉ muốn chi `99k–149k/tháng` để luyện đề + chấm Nói/Viết AI kèm giải thích 1-1.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Sau khi ổn định dòng tiền Wave 1 TOEIC (tháng 4–5/2027), bật lại cờ `NEXT_PUBLIC_SHOW_IELTS=true` với **3 bộ đề IELTS Academic độc quyền + `SpeakingWritingStudio` chấm 4 tiêu chí** bán kèm gói Pro/IELTS (`79k–99k/tháng`). Mở rộng TAM (tổng thị trường khả dụng) gấp `1,8 lần` với chi phí phát triển mới cực thấp vì code S&W đã xong.
   2. **Vị trí/Tính năng cụ thể:** Tính năng **Bảng Xếp Hạng Mini-Game của CLB (`Club Arcade Tournament`)** trong `VocabArcadeView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** 6 mini-game trong `VocabArcadeView` đang rất hay (đặc biệt `Đấu Trường Boss` và `Nối Bóng Siêu Tốc`), nhưng hiện điểm chỉ lưu cục bộ từng người — nếu CLB mở giải đấu cuối tuần *"Ai diệt Boss nhanh nhất nhận trà sữa"* thì hiện không có bảng tổng sắp chung.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lưu top điểm hàng tuần của 6 game theo `clubId` để hiển thị tab **"Top CLB Tuần Này"** ngay trong `VocabArcadeView`. Tăng lượng thời gian ôn từ vựng qua game của thành viên CLB lên gấp `2,5 lần`.
   3. **Vị trí/Tính năng cụ thể:** **Huy hiệu & Danh hiệu gắn trên hồ sơ (Club Badges)** cho thành viên đạt mốc (500 từ vững, Chuỗi 30 ngày, TOEIC 750+).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Gen Z rất thích sưu tầm danh hiệu/huy hiệu hiển thị cạnh tên mình trong bảng xếp hạng CLB (giống cơ chế giải đấu Kim Cương của Duolingo). Hiện ngoài chuỗi Streak và hạng Arcade, hồ sơ người học chưa có bộ huy hiệu thành tích để tạo động lực gắn bó dài hạn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thiết kế 8 huy hiệu SVG nhẹ nhàng (tốn `< 15KB`, `0đ` hạ tầng): *Người giữ lửa 7/30 ngày*, *Chiến thần 500 từ FSRS*, *Chinh phục 600/750/850*, *Thủ khoa tuần CLB* — hiển thị ngay trên `ProgressView` và `ShareableResultCardModal`. Tăng D30 Retention thêm `≥ 15%`.
   4. **Vị trí/Tính năng cụ thể:** **Mã giới thiệu Sinh viên — Sinh viên ("Rủ bạn vào tổ")** tích hợp thẳng vào `HomeView` và `AccountProfileModal`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở ký túc xá FPT, sinh viên sống theo phòng 4–6 người; nếu 1 bạn dùng thấy hay mà có cơ chế "mời 3 bạn cùng phòng đăng ký → mở khóa miễn phí thêm 1 Bộ Đề 600–700 trong 14 ngày (hoặc +30 lượt Cô My Aoede)" thì tốc độ phủ kín KTX chỉ tính bằng tuần.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **"Mời bạn cùng học — Nhận quà Pro"** trên thanh điều hướng phụ với cơ chế thưởng chỉ mở khi người được mời xác thực tài khoản và hoàn thành bài test đầu tiên (chống spam nick ảo). Tạo nguồn tăng trưởng tự nhiên với chi phí `~3.000đ/user mới`.
   5. **Vị trí/Tính năng cụ thể:** Chu kỳ gói CLB khớp với **Kỳ học 4 tháng (Block FPT / Học kỳ ĐH)**.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** FPT học 3 kỳ/năm (mỗi kỳ 4 tháng), hiện gói CLB chỉ tính theo đơn vị `/tháng` (`39k/tháng`), khiến CLB phải gia hạn lắt nhắt 4 lần mỗi học kỳ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung tùy chọn kỳ hạn linh hoạt `1 tháng (39k) · 3 tháng (105k) · 4 tháng/1 Học kỳ (129k)` khi đặt gói CLB, giúp BCN chốt ngân sách trọn kỳ ngay đầu block học.

---

### U288 — Đỗ Minh Hiếu (Trưởng ban Học thuật CLB Tiếng Anh ĐH Tôn Đức Thắng · 120 thành viên)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U288` · Đỗ Minh Hiếu (SV năm 4 Ngôn ngữ Anh) · Trưởng ban Học thuật CLB Tiếng Anh ĐH Tôn Đức Thắng (Quận 7, TP.HCM), phụ trách **120 thành viên** và các buổi phụ đạo chuẩn đầu ra TOEIC/IELTS rất gắt của trường (sinh viên TDTU phải đạt chuẩn tiếng Anh mới được vào chuyên ngành/ra trường).
   - **Thiết bị & Bối cảnh thẩm định:** Laptop Lenovo Yoga + Samsung Galaxy Tab S9, thẩm định sâu quy trình học thuật, chất lượng ngân hàng câu hỏi và cách phân nhóm trình độ trong CLB.
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Mỗi buổi sinh hoạt CLB có 120 bạn từ trình độ 300 đến 750 ngồi chung, Ban Học thuật rất vất vả soạn 3 bộ tài liệu khác nhau mỗi tuần và kiểm tra xem các bạn yếu có thực sự làm bài sửa lỗi sai sau buổi sinh hoạt không.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Rà soát `ExamView` (so sánh 4 mức `450–550`, `600–700`, `750–850`, `850–990`), mở `CustomExamBuilderPanel` tạo thử đề theo chủ đề & ngữ pháp, test `Luyện lại câu hay sai`.
   - Kiểm tra `ProgressView` (dự báo điểm /990 + bảng 7 Part) và đánh giá những thiếu hụt khi áp dụng cho chương trình phụ đạo 12 tuần của Ban Học thuật.

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Chia sẵn **4 bậc đề rõ ràng `450–550` → `600–700` → `750–850` → `850–990`** đúng y nhu cầu phân luồng 120 thành viên CLB TDTU.
     2. Tính năng **`Luyện lại câu hay sai`** và **`Ôn nhanh trước khi thi`** giảm ít nhất một nửa công sức soạn tài liệu bổ trợ cho Ban Học thuật.
     3. Lời giải 2 tầng (tĩnh đọc ngay + Cô My giải thích sâu khi vẫn thắc mắc) giúp giảm tải 80% câu hỏi lặp đi lặp lại trong nhóm Zalo học thuật của CLB.
   - **Nhận định thẳng thắn từ góc nhìn Trưởng ban Học thuật:** *"Nền tảng của các bạn làm cực kỳ đúng quy trình sư phạm tự học, nhưng để Ban Học thuật dùng quản lý 120 bạn theo lộ trình 12 tuần thì cần nhất 2 thứ: (1) Cho tụi em tạo **Lộ trình bài tập theo nhóm trình độ (Track 450 vs Track 650)** ngay trong Club Portal, và (2) Sửa ngay các lỗ hổng chất lượng lời giải tĩnh mà nhóm giáo viên vừa chỉ ra (phải loại trừ đủ 4 phương án A–D)!"*
   - **Điểm hài lòng hiện tại:** `7,9 / 10` · **Xác suất đưa vào CLB khi có Club Portal:** `90%` · **Xác suất ký gói CLB hoặc hợp tác:** `75%` · **Phiếu chọn Wave 2:** `TOEIC 4 kỹ năng (Speaking & Writing)`.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** Tính năng **Giao bài phân tầng theo Nhóm Trình Độ (Tiered Assignments)** trong Club Portal.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong CLB 120 người, giao chung 1 đề 600 thì nhóm 350 bị ngợp còn nhóm 750 lại kêu quá dễ; Ban Học thuật cần phân CLB thành 2–3 nhóm con (Nhóm Nền tảng 450, Nhóm Mục tiêu 600, Nhóm Bứt phá 750+) và gán lịch bài tập riêng cho từng nhóm.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trong Club Portal, cho phép tạo tối đa `5` **Nhóm con (Tracks)** bên trong 1 CLB, tự động phân nhóm dựa trên điểm Bài thi đầu vào (50 câu) và giao lịch bài tập hàng tuần riêng cho từng nhóm. Tăng tỷ lệ thành viên bám sát lộ trình 12 tuần lên `≥ 80%`.
   2. **Vị trí/Tính năng cụ thể:** Tính năng **Chia sẻ Bộ Đề Tự Lắp ("Đi chợ") qua đường link cho cả CLB** trong `CustomExamBuilderPanel.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trưởng ban Học thuật muốn lắp sẵn 1 đề ôn 25 câu (VD: *15 câu Word Form + 10 câu Giới từ chủ đề Văn phòng*) để cả 60 bạn nhóm Nền tảng làm cùng 1 bộ câu hỏi giống hệt nhau rồi cuối tuần cùng chữa, nhưng hiện Đi chợ chỉ sinh đề ngẫu nhiên cục bộ cho từng cá nhân.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **"Lưu & Chia sẻ link Đề này cho Lớp/CLB"** (mã hóa danh sách `questionIds` thành 1 mã ngắn `DRILL-8A2F` trong D1) để 60 thành viên làm đúng 1 bộ đề chuẩn hóa, sau đó hệ thống xếp hạng tỷ lệ sai từng câu để Ban Học thuật chữa ngay câu sai nhiều nhất.
   3. **Vị trí/Tính năng cụ thể:** Chế độ **Thảo luận cộng đồng câu hỏi (Q&A / Ghi chú CLB dưới mỗi câu hỏi)** trong `ExamStudio.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Study4 giữ chân người dùng cực mạnh nhờ mục bình luận dưới từng câu hỏi nơi các bạn giỏi chia sẻ mẹo nhớ hay; WordNest có Cô My cực mạnh nhưng lại thiếu không gian để Trưởng ban Học thuật CLB ghim thêm "Mẹo ghi nhớ riêng của CLB TDTU" cho câu hỏi khó.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép `teacher` / `club_leader` ghim **Ghi chú Sư phạm riêng của Lớp/CLB (Pinned Class Note)** ngay dưới `QuickExplanationCard.tsx` (chỉ hiển thị cho thành viên cùng lớp/CLB — vừa giữ giao diện sạch không rác spam như bình luận công khai, vừa tăng chất riêng của lớp).
   4. **Vị trí/Tính năng cụ thể:** Nâng cấp chiều sâu 1.000 lời giải tĩnh (`src/server-data/exam-explanations/`) & bộ lọc luyện từng Part.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi 120 thành viên dùng gói CLB làm đề và xem giải thích, nếu lời giải tĩnh chỉ dài ~100 ký tự chưa loại trừ 3 đáp án nhiễu, sinh viên sẽ dồn câu hỏi cơ bản sang Cô My làm nhanh cạn quota `200 lượt Aoede/tháng` và quay lại hỏi Ban Học thuật.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chuẩn hóa toàn bộ lời giải tĩnh đủ 4 lớp (Dịch câu + Đáp án đúng + Loại trừ phương án sai + Từ vựng lưu 1 chạm FSRS), giúp tiết kiệm `≥ 40%` lượt hỏi AI cho các thắc mắc cơ bản và giữ quota Aoede cho câu hỏi sâu.
   5. **Vị trí/Tính năng cụ thể:** Định hướng Wave 2 — **TOEIC Speaking & Writing** kết hợp chấm bài mẫu trong buổi sinh hoạt CLB.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Rất nhiều sinh viên TDTU cần chứng chỉ TOEIC 4 kỹ năng cho chương trình chất lượng cao và đầu ra ngành Ngôn ngữ Anh/Kinh doanh quốc tế, nhưng ngại thi vì thiếu môi trường bấm giờ thực chiến như phòng máy IIG.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đưa bộ mô phỏng phòng máy **TOEIC S&W (11 câu Nói + 8 câu Viết)** lên Wave 2 dựa trên `SpeakingWritingStudio.tsx`, kèm chế độ cho Trưởng ban Học thuật chọn 2 bài nộp tiêu biểu ẩn danh chiếu lên phân tích chung.

---

### U289 — Phan Thị Kiều Oanh (Chủ nhiệm CLB English Corner ĐH Huế · 55 thành viên)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U289` · Phan Thị Kiều Oanh (SV năm 3 ĐH Ngoại ngữ – ĐH Huế) · Chủ nhiệm CLB English Corner (55 thành viên gồm SV nhiều trường thành viên ĐH Huế như Kinh tế, Y Dược, Sư phạm, Khoa học).
   - **Thiết bị & Bối cảnh thẩm định:** Laptop Asus Zenbook cũ + điện thoại Vivo Y22s, kiểm tra với tinh thần tiết kiệm chi phí tối đa cho sinh viên miền Trung.
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Sinh viên Huế rất hiếu học nhưng thu nhập làm thêm thấp (chỉ 18–22k/giờ); nhiều bạn muốn học tiếng Anh nghiêm túc cho cả TOEIC và IELTS học bổng nhưng không đủ tiền mua gói Prep hay Elsa, nên CLB cần mô hình chia sẻ chi phí siêu tiết kiệm và học được ngay trên điện thoại.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Kiểm tra chi tiết gói `Trải Nghiệm 0đ` và gói `Tự Học 149k/năm` (12,4k/tháng) trên `/bang-gia`, đọc hướng dẫn lấy khóa Gemini miễn phí trên `/huong-dan`.
   - Test `FlashcardView`, `VocabDeckLibrary` (rất thích vì thấy có sẵn cả 12 bộ Đời sống, 14 bộ TOEIC, 6 bộ Phrasal Verbs và 8 bộ IELTS), và kiểm tra `BillingCheckoutModal`.

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Gói **Trải Nghiệm 0đ** mở trọn vẹn 1 bộ đề full 200 câu + 100 từ FSRS + 3 lượt Cô My/ngày là cực kỳ hào phóng để sinh viên Huế trải nghiệm thật trước khi bỏ tiền.
     2. Gói **Tự Học 149k/năm + gắn khóa Gemini miễn phí (BYOK)** là "chân ái" cho sinh viên tỉnh — bỏ 149k một lần học suốt 365 ngày có cả gia sư giọng nói không giới hạn!
     3. Không cần thẻ Visa/Mastercard quốc tế (thanh toán bằng VietQR ngân hàng nội địa) xóa bỏ rào cản lớn nhất mà sinh viên Huế hay gặp khi mua Quizlet/Duolingo.
   - **Nhận định thẳng thắn từ góc nhìn chủ CLB sinh viên miền Trung:** *"Với sinh viên Huế, gói Tự Học 149k/năm là quá xuất sắc, còn gói CLB 39k/tháng thì hơi quá sức với một số em năm nhất! Nếu các anh có gói **CLB Tự Học 99k/năm/bạn** (kèm trang quản lý CLB và hướng dẫn video gắn khóa Gemini 60 giây siêu dễ) thì CLB em gom đủ 55 bạn đăng ký ngay trong tuần đầu khai giảng!"*
   - **Điểm hài lòng hiện tại:** `8,0 / 10` · **Xác suất đưa vào CLB khi có Club Portal:** `85%` · **Xác suất ký gói CLB hoặc Affiliate:** `70%` · **Phiếu chọn Wave 2:** `IELTS Academic` *(rất nhiều bạn SV ĐH Huế săn học bổng du học và miễn học phần bằng IELTS 6.0–6.5 nhưng không có điều kiện học trung tâm lớn)*.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** Đa dạng hóa gói CLB tại `src/lib/billing-catalog.ts` — Bổ sung gói **`CLB Tự Học (99.000đ/HV/năm)`**.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Gói CLB hiện tại (`39k/HV/tháng` = `468k/năm`) quá cao so với mặt bằng chi tiêu sinh viên Huế/miền Trung, trong khi họ hoàn toàn có thể tự dán khóa Gemini miễn phí để dùng Cô My giọng Hoài My mà không tiêu tốn quỹ API của WordNest.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tạo SKU B2B thứ hai **`CLB Tự Học Tiết Kiệm (99k/HV/năm từ 20 HV)`** gồm full quyền Tự Học + vào phòng CLB + Bảng xếp hạng + Thẻ chứng nhận tên CLB. Vì chi phí API cận biên = `0đ`, WordNest vẫn lãi ròng `> 90%` mà phủ sóng cực nhanh toàn bộ các CLB đại học tỉnh lẻ.
   2. **Vị trí/Tính năng cụ thể:** Trải nghiệm cài khóa Gemini cá nhân trong `PersonalGeminiKeyWizard.tsx` và `/huong-dan`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên không chuyên IT ở Huế rất sợ bấm vào trang Google AI Studio toàn chữ tiếng Anh vì lo bị trừ tiền thẻ ngân hàng hay bấm nhầm; hiện `/huong-dan` chỉ có chữ, thiếu dòng cam kết to rõ *"Hoàn toàn 0đ — Google không yêu cầu nhập thẻ ngân hàng"* và thiếu ảnh minh họa từng bước.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm hộp cam kết xanh **"100% Miễn phí · Không cần thẻ Visa"** + 4 ảnh chụp khoanh tròn đỏ từng bước + nút **"Kiểm tra khóa ngay"** báo xanh mượt mà trong `PersonalGeminiKeyWizard.tsx`. Đưa tỷ lệ tự gắn khóa thành công của sinh viên tỉnh lên `≥ 90%`.
   3. **Vị trí/Tính năng cụ thể:** **Lịch sinh hoạt & Bộ chủ đề Thảo luận Cuối tuần (Club Speaking Prompts)** cho CLB English Corner.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Các CLB English Corner sinh hoạt mỗi tối thứ Bảy theo chủ đề (Du lịch, Công việc, Sức khỏe, Môi trường), thường mất 2 tiếng chuẩn bị bộ 15 từ vựng và 10 câu hỏi thảo luận; WordNest đã có sẵn kho từ 44 bộ và `SpeakingWritingStudio` với hàng chục prompt chủ đề.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm mục **"Gói Sinh Hoạt CLB Cuối Tuần"** trong Club Portal: mỗi tuần gợi ý sẵn 1 bộ 20 từ vựng (từ `vocab-deck-catalog.ts`) + 1 bài Nghe chép + 5 câu hỏi thảo luận nhóm để BCN phát cho cả CLB chuẩn bị trước buổi offline. Biến WordNest thành công cụ vận hành hằng tuần không thể thiếu của CLB.
   4. **Vị trí/Tính năng cụ thể:** Cơ chế **Trợ giá Học bổng CLB (Mua 20 tặng 3 suất miễn phí)** thay cho chiết khấu phức tạp.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở các CLB sinh viên miền Trung, luôn có 3–5 bạn hoàn cảnh khó khăn hoặc thành viên tích cực nhất cần được CLB hỗ trợ học phí; chính sách tặng thêm suất miễn phí mang tính nhân văn cao và cực kỳ dễ thuyết phục BCN.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Công khai chính sách **"Cứ mỗi 20 suất CLB, tặng thêm 2 suất Học bổng sinh viên vượt khó + 2 suất Ban Chủ Nhiệm"** ngay trên `/bang-gia`. Tăng thiện cảm thương hiệu và tỷ lệ giới thiệu giữa các CLB ĐH Huế lên `≥ 80%`.
   5. **Vị trí/Tính năng cụ thể:** Định hướng Wave 2 — **IELTS Academic giá bình dân** cho sinh viên tỉnh săn học bổng & chuẩn đầu ra B2.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên ĐH Ngoại ngữ Huế và Y Dược Huế có nhu cầu rất lớn với IELTS 6.0–6.5 nhưng không có trung tâm chất lượng cao giá rẻ ở địa phương; `SpeakingWritingStudio.tsx` đã có sẵn bộ chấm 4 tiêu chí + nâng cấp câu lên Band 8 sẽ tạo cơn sốt ở các tỉnh.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ra mắt gói **IELTS Tự Học & Gia Sư (99k/tháng hoặc 199k/năm BYOK)** ở Wave 2, tập trung vào điểm đau nhất của sinh viên tỉnh là **chấm chữa Writing & Speaking 1-1 không cần thuê gia sư 300k/buổi**.

---

### U290 — Trương Quốc Việt (Leader Cộng đồng "Chạy Deadline TOEIC KTX Khu B ĐHQG TP.HCM" · 150 thành viên)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U290` · Trương Quốc Việt (SV năm 4 ĐH Công nghệ Thông tin - UIT) · Thủ lĩnh cộng đồng tự học *"Chạy Deadline TOEIC KTX Khu B ĐHQG TP.HCM"* (**150 thành viên** sống cùng tòa BA1–BA5, tối nào cũng rủ nhau ra sảnh/quán cà phê KTX ôn thi).
   - **Thiết bị & Bối cảnh thẩm định:** Laptop Asus ROG + điện thoại POCO X6 Pro (4G/WiFi KTX), rất hiểu tâm lý lan truyền siêu nhanh theo phòng (8 người/phòng) và theo tòa ở ký túc xá 35.000 sinh viên.
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Ở KTX Khu B, hễ 1 phòng có 2 đứa dùng app gì hay, rẻ mà điểm tăng thật là 1 tuần sau cả tầng 50 đứa cài theo; nhưng hiện WordNest chưa có **cơ chế rủ nhóm 4–8 bạn cùng phòng mua chung (Roommate Squad)** và chưa có bảng thi đua theo phòng/nhóm nhỏ.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Test toàn bộ luồng từ `OnboardingWizard` → `ExamStudio` (chế độ `Thi thử`) → `VocabArcadeView` → `ShareableResultCardModal` → `BillingCheckoutModal`.
   - Kiểm tra giới hạn **2 thiết bị đăng nhập đồng thời** (rất hợp lý vì chống share 1 nick cho cả phòng 8 người, nhưng cần gói nhóm nhỏ để cả phòng sẵn sàng mua riêng mỗi đứa 1 nick!).

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Chặn share tối đa **2 thiết bị (`maxActiveDevices = 2`)** rất chuẩn — vừa đủ cho 1 sinh viên dùng cả Laptop + Điện thoại, vừa ngăn chuyện 8 đứa cùng phòng góp tiền mua chung 1 tài khoản làm lỗ app.
     2. Chế độ **Đi chợ Tự lắp đề + Luyện lại câu hay sai** cực hợp kiểu "tối nay rảnh 20 phút, cả phòng ngồi làm 30 câu xem đứa nào thấp điểm nhất bao trà đá!".
     3. Giá **149k/năm** và **59k/tháng** nằm đúng ngưỡng sinh viên KTX quét mã QR luôn không cần xin tiền bố mẹ.
   - **Nhận định thẳng thắn từ góc nhìn Thủ lĩnh KTX 35.000 sinh viên:** *"Muốn WordNest nổ tung ở KTX ĐHQG mà tốn 0 đồng quảng cáo, các ông phải đánh đúng mô hình **'Combo Phòng KTX (Nhóm 4 bạn)'**! Gom 20 người cho gói CLB thì chỉ mấy ông Chủ nhiệm mới gom nổi, chứ rủ 3 thằng cùng phòng bấm mua chung combo 4 người giảm 25% thì tối nay một mình tôi rủ được 10 phòng ngay lập tức!"*
   - **Điểm hài lòng hiện tại:** `8,4 / 10` · **Xác suất đưa vào cộng đồng KTX:** `95%` · **Xác suất gom nhóm mua chung / Affiliate:** `85%` · **Phiếu chọn Wave 2:** `Mở rộng sâu TOEIC L&R + Hệ sinh thái Teacher/CLB`.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** Gói **"Combo Nhóm Bạn / Phòng KTX (3–5 người)"** bổ sung vào `BillingCheckoutModal.tsx` & `src/lib/billing-catalog.ts`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện bảng giá nhảy cóc từ mua lẻ 1 người (`149k/năm` hoặc `59k/tháng`) thẳng lên `CLB tối thiểu 20 người` (`CLUB_MIN_MEMBERS = 20`), bỏ trống hoàn toàn khoảng **nhóm bạn thân 3–5 người** (mô hình phổ biến nhất ở ký túc xá và nhóm làm đồ án đại học).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tùy chọn **"Mua chung nhóm 4 bạn (Giảm 20%)"** ngay trong `BillingCheckoutModal`: 1 bạn tạo link nhóm → 3 bạn kia bấm tham gia & tự quét VietQR (`119k/năm` hoặc `47k/tháng Pro`) → đủ 4 người tự động mở gói ngay tức thì (tự động hóa 100% qua PayOS, không cần Admin bật tay!). Tăng lượng đơn mới từ truyền miệng KTX thêm `≥ 50%`.
   2. **Vị trí/Tính năng cụ thể:** Tính năng **"Thách đấu 10 câu cùng bạn (1v1 Challenge Link)"** tạo vòng lặp Viral Loop 0đ.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở KTX, không gì kích thích sinh viên bấm vào app nhanh hơn lời khiêu chiến *"Tao vừa làm 10 câu Part 5 được 8/10 trong 3 phút 12 giây, mày dám đấu không?"*. Hiện `ExamStudio` và `CustomExamBuilderPanel` chỉ làm bài một mình.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Sau khi làm xong 1 bài Đi chợ 10–15 câu, hiện nút **"Gửi đề này thách đấu bạn bè"** (tạo link chia sẻ kèm điểm & thời gian của người gửi); bạn bấm vào làm cùng đúng 10 câu đó rồi hiện màn hình so sánh thắng–thua (`Bạn 9/10 vs Việt 8/10`). Tạo hệ số lan truyền tự nhiên K-factor `≥ 0,5` trong các nhóm Zalo lớp/KTX.
   3. **Vị trí/Tính năng cụ thể:** **Nhóm Học Nhỏ (Study Squad 4–10 người)** hiển thị chuỗi ngày của cả nhóm trên `HomeView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Cơ chế giữ chân đỉnh nhất của Duolingo là *Friend Quest / Friend Streak* — nếu 1 đứa trong nhóm 4 đứa hôm nay chưa học, 3 đứa kia sẽ réo tên trên Zalo bắt mở app để khỏi mất chuỗi chung của cả phòng!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm thẻ nhỏ **"Chuỗi nhóm 4 người"** trên `HomeView` (hiển thị 4 chấm xanh/xám hôm nay ai đã học, kèm nút `Nhắc nhẹ` copy câu cà khịa vui dán sang Zalo). Nâng tỷ lệ giữ chân sau 30 ngày (D30 Retention) từ nhóm dùng một mình lên gấp `2 lần`.
   4. **Vị trí/Tính năng cụ thể:** Cơ chế **Đổi điểm học tập thành suất gia hạn (Streak-to-Reward)** cho cộng đồng tự học chăm chỉ.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên KTX thích cảm giác "cày chay vẫn có thưởng"; nếu giữ streak 30 ngày liên tục mà không có phần thưởng thực chất thì dễ mất hứng ở tuần thứ 4.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thưởng tự động **+30 lượt Cô My giọng Hoài My** hoặc **mã giảm 20% khi nâng cấp gói** cho người dùng đạt chuỗi 14 ngày / 30 ngày liên tiếp (chi phí API gần như `0đ` nhưng đẩy tỷ lệ chuyển đổi Free → Trả phí ở nhóm chăm học lên `≥ 25%`).
   5. **Vị trí/Tính năng cụ thể:** Chiến lược Wave 2 — **Đào sâu hệ sinh thái TOEIC L&R & Cộng đồng tự học** trước khi dàn trải.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** KTX Khu B có 35.000 sinh viên ĐHQG TP.HCM — 80% cần TOEIC L&R để ra trường; nếu WordNest tung ra đủ 10 bộ đề + Luyện Part lẻ + Thách đấu 1v1 + Combo 4 người + Club Portal thì sẽ độc chiếm hoàn toàn thị phần sinh viên đại học trước khi Study4 hay Prep kịp xoay sở.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khóa trọng tâm Wave 2A vào **10 Bộ Đề TOEIC + Tính năng Xã hội (Squad/1v1/Club Event) + Teacher/Club Portal** để đạt mốc 10.000 user sinh viên KTX trước khi mở rộng danh mục kỳ thi mới.

---

### U291 — Nguyễn Thành Công (Founder Trung tâm TOEIC "StepUp English" · Cầu Giấy, Hà Nội · 220 HV/khóa)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U291` · Nguyễn Thành Công · Founder & Giám đốc học thuật Trung tâm TOEIC 450–750 *"StepUp English"* (Cầu Giấy, Hà Nội), vận hành 6 giáo viên, **220 học viên/khóa** (khóa 2,5 tháng, học phí 3,2–4,5 triệu/khóa), cam kết đầu ra bằng hợp đồng.
   - **Thiết bị & Bối cảnh thẩm định:** MacBook Pro 16" + màn hình 4K tại văn phòng trung tâm, đánh giá khả năng biến WordNest thành **hệ thống LMS bổ trợ bài tập về nhà & cam kết đầu ra** thay vì tự bỏ 150 triệu đi thuê dev viết app riêng.
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** 60% lý do học viên trượt cam kết đầu ra không phải do giáo viên dạy kém mà do học viên về nhà không ôn từ vựng và không làm đề đúng giờ; trung tâm phải thuê 3 bạn trợ giảng ngồi giục bài từng người trên Zalo cực tốn lương mà vẫn không kiểm soát được học viên có thật sự ôn từ FSRS hay làm bài nghiêm túc không.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Kiểm tra toàn bộ `AdminPortalShell.tsx`, `AdminCommercialCockpit.tsx`, `CommercialCouponsTab.tsx` để đánh giá khả năng quản lý 220 tài khoản chia theo 8 lớp.
   - Soi giá `Lớp Học & CLB (39k/HV/tháng)` trong `src/lib/billing-catalog.ts` và tính toán bài toán P&L: chỉ mất `97.500đ/HV` cho cả khóa 2,5 tháng (chưa tới 2,5% học phí!) để trang bị Gia Sư AI Cô My + FSRS + Kho đề cho toàn bộ học viên.
   - Xem `ShareableResultCardModal.tsx` và `SpeakingWritingStudio.tsx`.

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Chi phí **39k/HV/tháng** quá rẻ để một trung tâm vừa và nhỏ (200–300 HV) mua tặng kèm vào học phí khóa 4 triệu nhằm tăng giá trị cảm nhận ("Tặng kèm Gia Sư AI 1-1 kèm 24/7 trị giá 500k") và tiết kiệm 50% chi phí thuê trợ giảng!
     2. Kho đề sạch bản quyền + giải thích 2 tầng + Cô My trả lời ngay lúc 11 giờ đêm giúp học viên không phải đợi trợ giảng trả lời tin nhắn Zalo hôm sau.
     3. Bài toán kỹ thuật cực gọn (Web-First, không cần cài app) nên học viên mới đóng học phí là nhận tài khoản học ngay buổi đầu tiên.
   - **Nhận định thẳng thắn từ góc nhìn Chủ trung tâm 220 HV:** *"Nói thật, thay vì bỏ 200 triệu tự làm app luyện đề lởm khởm, tôi sẵn sàng trả WordNest 8–10 triệu/tháng ngay lập tức để lấy 220 ghế cho trung tâm — VỚI ĐIỀU KIỆN các bạn cho tôi **Sub-Account Trung tâm (White-label nhẹ: Logo StepUp trên đầu trang & Thẻ chứng nhận)**, **Phân quyền 6 giáo viên phụ trách 8 lớp**, và **Kho đề nội bộ riêng** của trung tâm tôi không bị trộn ra ngoài!"*
   - **Điểm hài lòng hiện tại:** `7,6 / 10` · **Xác suất đưa vào trung tâm khi có Teacher/Center Portal:** `85%` · **Xác suất ký hợp đồng B2B hàng tháng:** `80%` · **Phiếu chọn Wave 2:** `TOEIC 4 kỹ năng (Speaking & Writing)`.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** Kiến trúc phân quyền **3 tầng `Center Admin → Teacher → Learner`** mở rộng từ `AdminPortalShell.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Một trung tâm có 1 Giám đốc học thuật (cần xem tỷ lệ chuyên cần của cả 8 lớp) và 6 giáo viên (mỗi người chỉ được xem & chấm 1–2 lớp mình dạy); mô hình hiện tại chỉ có `admin` tổng và `learner` hoàn toàn không thể triển khai cho trung tâm có nhiều lớp.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung entity `organization` (Trung tâm/CLB) với 2 vai trò `org_admin` (quản lý quỹ ghế, tạo lớp, gán giáo viên) và `teacher` (chỉ quản lý lớp được gán). Mở ngay cánh cửa doanh thu B2B định kỳ `5–15 triệu/tháng/trung tâm`.
   2. **Vị trí/Tính năng cụ thể:** Tính năng **Chuyển đổi ghế linh hoạt (Seat Reallocation / Pool of Seats)** thay cho mã kích hoạt cứng tại `CommercialCouponsTab.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trung tâm luôn có học viên bảo lưu, nghỉ ngang giữa khóa hoặc vừa tốt nghiệp khóa cũ để đón khóa mới; nếu mỗi suất khóa cứng vào 1 mã 30 ngày không thu hồi được, trung tâm sẽ bị lãng phí 15–20% tiền ghế.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép trung tâm mua **Gói Quỹ Ghế (`200 ghế đang hoạt động · 35k/ghế/tháng`)**: khi HV cũ xong khóa, `org_admin` bấm `Thu hồi ghế` (giữ nguyên lịch sử học của HV cũ ở mức Free) và cấp ngay ghế đó cho HV khóa mới. Tăng tỷ lệ giữ chân hợp đồng trung tâm 12 tháng lên `≥ 90%`.
   3. **Vị trí/Tính năng cụ thể:** **Co-Branding Trung tâm (Logo trên Header & `ShareableResultCardModal.tsx`)** để tăng uy tín chốt sale cho trung tâm.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Chủ trung tâm sợ đưa học viên lên app bên thứ ba vì lo mất dấu ấn thương hiệu của mình hoặc lo app quảng cáo kéo học viên sang nơi khác.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi học viên đăng nhập bằng tài khoản thuộc trung tâm B2B, hiển thị dải thương hiệu kép **`StepUp English · Powered by WordNest`** ở góc trên & trên Thẻ Chứng Nhận HD, đồng thời **ẩn hoàn toàn nút nâng cấp/bán gói lẻ** cho tài khoản thuộc tổ chức đó. Xóa sạch 100% nỗi lo mất khách của chủ trung tâm.
   4. **Vị trí/Tính năng cụ thể:** **Báo cáo Cam Kết Đầu Ra (Guarantee Compliance Report)** xuất PDF cho từng học viên.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi học viên thi thật không đạt điểm cam kết đòi học lại miễn phí, trung tâm rất khó chứng minh bạn đó có thực sự làm đủ 80% bài tập về nhà và ôn từ vựng đúng lịch hay không (dễ xảy ra tranh cãi).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **"Xuất Hồ Sơ Cam Kết Đầu Ra"** cho từng học viên trong Center Portal: thể hiện biểu đồ chuyên cần 10 tuần, `% hoàn thành bài giao`, `số lần làm Mock Test`, `điểm trung bình 3 lần thi thử cuối`. Giúp trung tâm giảm `70%` tranh chấp bảo hành đầu ra và nâng tỷ lệ đậu cam kết thực tế thêm `≥ 20%`.
   5. **Vị trí/Tính năng cụ thể:** Chiến lược Wave 2 — **Mở rộng TOEIC Speaking & Writing** giúp trung tâm tăng giá khóa học thêm 1,5–2 triệu.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khóa TOEIC 2 kỹ năng L&R ở Cầu Giấy đang bị cạnh tranh giá cực gắt, biên lợi nhuận giảm mạnh; các trung tâm đang ồ ạt chuyển sang bán khóa **TOEIC 4 kỹ năng** nhưng cực kỳ thiếu giáo viên giỏi chấm bài nói/viết 1-1 mỗi ngày.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bật gói **B2B TOEIC 4 Kỹ Năng (55k/HV/tháng)** tận dụng `SpeakingWritingStudio.tsx` ở Wave 2 để trung tâm biến Cô My thành trợ giảng chấm S&W hằng ngày. Tăng giá trị hợp đồng B2B/trung tâm lên thêm `40%`.

---

### U292 — Trần Thị Hồng Nhung (Chủ Trung tâm Luyện thi TOEIC Cấp tốc · Thủ Đức, TP.HCM · 280 HV/khóa)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U292` · Trần Thị Hồng Nhung · Chủ Trung tâm luyện thi TOEIC cấp tốc cho sinh viên tại khu vực Thủ Đức (gần ĐH Sư Phạm Kỹ Thuật & ĐH Quốc Gia), quy mô **280 học viên/khóa** (khóa cấp tốc 6 tuần & 8 tuần), chạy marketing Facebook/TikTok rất năng động.
   - **Thiết bị & Bối cảnh thẩm định:** MacBook Air M2 + iPhone 15 Pro Max, đánh giá cực nhanh ở góc độ **chốt sale học viên, tăng tỷ lệ hoàn thành khóa cấp tốc và tối ưu chi phí vận hành**.
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Cạnh tranh ở Thủ Đức khốc liệt từng mét vuông; trung tâm cần một "vũ khí khác biệt" để tư vấn viên cầm iPad demo ngay tại quầy lễ tân làm phụ huynh/sinh viên mê mẩn xuống tiền đăng ký khóa học (so với trung tâm hàng xóm chỉ phát tập đề photo).

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Demo thử `ExamStudio` (nghe audio 4 giọng + bấm loa từng câu + hỏi Cô My giọng Aoede) trên iPad ngay tại quầy tư vấn.
   - Xem `ProgressView` (bảng 7 Part & dự báo điểm 990) và `ShareableResultCardModal` (tạo ảnh khoe điểm đăng Fanpage trung tâm).
   - Kiểm tra `/bang-gia` gói `Lớp Học & CLB` và `BillingCheckoutModal`.

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. **Cô My giọng Aoede + highlight dẫn chứng trực tiếp trên đề** là công cụ chốt sale tại quầy cực đỉnh — sinh viên nghe thử 15 giây tại bàn tư vấn là sáng mắt ngay!
     2. Chế độ **Thi thử đầu vào → Chấm điểm → Phân tích 7 Part** giúp tư vấn viên có ngay tờ "bắt bệnh điểm yếu" thuyết phục học viên đăng ký khóa 6–8 tuần.
     3. Chi phí `39k/HV/tháng` cho 280 HV (~10,9 triệu/tháng, nếu chiết khấu sỉ ~30k thì chỉ ~8,4 triệu) rẻ hơn rất nhiều so với thuê thêm 2 trợ giảng offline.
   - **Nhận định thẳng thắn từ góc nhìn Chủ trung tâm năng động Thủ Đức:** *"Cái làm tôi thích nhất ở WordNest là trải nghiệm hiện đại nhìn như sản phẩm quốc tế — mang ra quầy tư vấn ăn đứt mấy trung tâm đối thủ phát giấy photo đen thui! Nhưng để tôi dùng WordNest làm **hệ thống test đầu vào tại quầy** cho 500 khách vãng lai/tháng thì các bạn phải có chế độ **Kiosk Test Đầu Vào 25 phút (nhập Tên + SĐT → thi ngay → xuất phiếu phân tích 7 Part có Logo trung tâm gửi Zalo)**!"*
   - **Điểm hài lòng hiện tại:** `7,8 / 10` · **Xác suất đưa vào trung tâm khi có Center Portal:** `90%` · **Xác suất ký hợp đồng B2B hàng tháng:** `85%` · **Phiếu chọn Wave 2:** `TOEIC 4 kỹ năng (Speaking & Writing)`.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** Tính năng **"Kiosk Thi Thử Đầu Vào Chốt Sale (Lead-Gen Placement Test)"** cho trung tâm.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mỗi tháng trung tâm đón 300–500 sinh viên tới test đầu vào miễn phí; hiện nếu muốn cho khách test thử trên WordNest, khách phải tự tạo tài khoản Email + nhập OTP 6 số mất 3 phút (quá rườm rà tại quầy) và bài `placement-test.ts` chỉ có 10 câu không đủ phân tích 7 Part.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trong Center Portal, tạo **Link Test Đầu Vào Trung Tâm** (`app.wordnest.vn/test/nhung-toeic`): khách chỉ cần nhập `Họ tên + SĐT` → làm bài 40 câu (25 phút, đủ 7 Part rút gọn) → hệ thống tự xuất **Phiếu Chẩn Đoán 7 Part PDF/PNG có Logo Trung tâm** gửi thẳng cho tư vấn viên & lưu lead vào danh sách trung tâm. Tăng tỷ lệ chốt đơn tại quầy của trung tâm lên `≥ 25%` → giữ trung tâm trả phí B2B suốt nhiều năm!
   2. **Vị trí/Tính năng cụ thể:** Chế độ **Upload & Số hóa Đề Tủ / Đề Nội Bộ Trung tâm (Private Exam Builder)** trong Center Portal.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trung tâm luyện thi cấp tốc có bộ 10 đề "tủ" tự biên soạn theo sát lịch thi IIG từng quý; nếu học viên phải làm đề WordNest trên web rồi lại làm đề trung tâm trên giấy thì bị đứt mạch, trung tâm cần đưa cả đề nội bộ lên giao diện `ExamStudio` (có đồng hồ, tự chấm, tách 7 Part, chống tải về).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cung cấp công cụ nhập đề riêng cho `org_admin` qua file **Word/Excel chuẩn mẫu + MP3** (chỉ mở riêng cho học viên gắn mã trung tâm, có watermark mờ email học viên chống chụp ảnh tuồn đề ra ngoài). Trở thành "cây đinh khóa chặt" (high switching cost) khiến trung tâm gắn bó lâu dài.
   3. **Vị trí/Tính năng cụ thể:** **Tự động gửi Báo cáo Tuần ra Tin nhắn Zalo Mẫu (Copy-to-Zalo / ZNS Ready)** cho trợ giảng.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở trung tâm luyện thi cấp tốc 6 tuần, mỗi tối Chủ nhật trợ giảng phải gửi tin nhắn vinh danh Top 5 chăm chỉ và nhắc nhở nhóm chưa nộp bài vào nhóm Zalo lớp 35 người; hiện không có bản tóm tắt tự động.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trong bảng điều khiển lớp, thêm nút **"Tạo Bản Tin Tổng Kết Tuần (Copy dán Zalo)"** tự động sinh sẵn văn bản có icon đẹp: *Top 5 tuần này + Tỷ lệ hoàn thành lớp + Danh sách bạn cần tăng tốc tuần tới*. Tiết kiệm `10 giờ/tuần` cho đội trợ giảng.
   4. **Vị trí/Tính năng cụ thể:** Chính sách **Chiết khấu Khối lượng Lớn (`≥ 100 HV` & `≥ 250 HV`)** tại `src/lib/billing-catalog.ts`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Giá `39k/HV/tháng` hiện cào bằng từ 20 HV cho đến 300 HV — trung tâm lớn mua 250–300 ghế/tháng sẽ kỳ vọng có mức giá sỉ tốt hơn để sẵn sàng ký hợp đồng cam kết 6–12 tháng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thiết lập bậc giá B2B minh bạch: `20–49 ghế: 39k` · `50–149 ghế: 34k` · `150+ ghế: 29k/ghế/tháng` (hoặc ký theo năm giảm thêm 10%). Chốt nhanh các trung tâm quy mô lớn tạo dòng tiền định kỳ (MRR) vững chắc.
   5. **Vị trí/Tính năng cụ thể:** **Tạo hàng loạt Thẻ Vinh Danh Học Viên Tăng Điểm** từ `ShareableResultCardModal.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nguyên liệu marketing số 1 của trung tâm luyện thi là đăng ảnh *"Chúc mừng bạn Minh Anh tăng từ 380 → 690 sau 6 tuần!"*; hiện `ShareableResultCardModal` chỉ hiển thị 1 con số điểm hiện tại chứ không có khung so sánh **Đầu vào → Hiện tại (`+310 điểm`)**.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung mẫu thẻ **"Hành Trình Bứt Phá (Before → After)"** trong `ShareableResultCardModal.tsx` (in rõ `380 → 690 (+310 điểm)` + tên/logo trung tâm) để học viên & trung tâm đăng Fanpage/TikTok tạo hiệu ứng tin tưởng mạnh gấp đôi.

---

### U293 — Lê Văn Dũng (Giám đốc Trung tâm Ngoại ngữ Thực Chiến · Hải Phòng · 110 HV/khóa)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U293` · Lê Văn Dũng · Giám đốc Trung tâm Ngoại ngữ thực chiến tại quận Ngô Quyền, Hải Phòng; quy mô **110 học viên/khóa**, 50% là sinh viên ĐH Hàng Hải Việt Nam và 50% là nhân sự kỹ thuật/logistics khu công nghiệp VSIP & Đình Vũ.
   - **Thiết bị & Bối cảnh thẩm định:** PC văn phòng Windows 11 (Chrome) + điện thoại Samsung Galaxy S24, thẩm định cả góc độ quản lý trung tâm lẫn trải nghiệm người đi làm học buổi tối.
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Nhóm học viên KCN VSIP làm việc theo ca kíp (ca sáng/ca đêm xoay vòng), rất hay nghỉ học đột xuất trên lớp offline và bị hụt kiến thức bài hôm đó; trung tâm cần một nền tảng học online bổ trợ giúp học viên vắng mặt tự học bù đúng phần bài đã bỏ lỡ mà giáo viên vẫn kiểm soát được.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Trải nghiệm `ExamView` (thử bộ `600–700 Bộ 1` & `Bộ 2`), `DictationView` (nghe chép video), `VocabHubView` (tìm bộ từ chủ đề kinh doanh/logistics), và xem `/bang-gia` + `BillingCheckoutModal`.
   - Kiểm tra bản Desktop Electron và Web App để xem sự ổn định của đồng bộ 2 thiết bị (`maxActiveDevices = 2`).

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Hỗ trợ **đồng bộ mượt giữa 2 thiết bị** (máy tính ở nhà + điện thoại mang đi làm ở KCN) giúp nhân sự đi ca kíp học được mọi lúc rảnh.
     2. Audio 4 giọng US/UK/AU/CA chất lượng cao trong phòng thi — cực kỳ quan trọng với dân Hàng Hải & Logistics Hải Phòng vốn phải làm việc với đối tác quốc tế nhiều giọng khác nhau.
     3. Giao diện sạch, không rối mắt quảng cáo, người đi làm 26–35 tuổi nhìn vào có thiện cảm chuyên nghiệp ngay lập tức.
   - **Nhận định thẳng thắn từ góc nhìn Giám đốc trung tâm tỉnh lớn:** *"Hải Phòng là thủ phủ logistics và KCN — khách hàng đi làm của tôi không thiếu tiền, nhưng họ cực thiếu thời gian và rất cần chứng từ hóa đơn công ty (nhiều công ty trong VSIP tài trợ 50–100% học phí TOEIC cho nhân viên)! WordNest làm tốt phần học thuật rồi, nhưng nếu thêm được **Hóa đơn đỏ B2B**, **Gói học bù cho học viên đi ca**, và mở **TOEIC 4 kỹ năng** ở Wave 2 thì thị trường các tỉnh công nghiệp rộng thênh thang!"*
   - **Điểm hài lòng hiện tại:** `7,5 / 10` · **Xác suất đưa vào trung tâm khi có Center Portal:** `80%` · **Xác suất ký hợp đồng B2B:** `75%` · **Phiếu chọn Wave 2:** `TOEIC 4 kỹ năng (Speaking & Writing)`.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** **Hệ thống Gói Bài Học Bù theo Buổi (Session Makeup Packs)** trong Teacher Portal.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi 15 học viên KCN nghỉ buổi thứ 6 (chủ đề Part 3 & Mệnh đề quan hệ) vì tăng ca, giáo viên phải mất công gửi lẻ tẻ file audio, file PDF và link bài tập qua Zalo từng người.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trong Teacher Portal, cho phép tạo sẵn **"Gói Bài Tập Theo Buổi 1 → 24"** (mỗi buổi gồm: 1 bộ từ 20 chữ + 1 đề Đi chợ 20 câu + 1 bài Nghe chép + 1 ghi chú tóm tắt lý thuyết của giáo viên); học viên vắng buổi nào chỉ cần bấm mở đúng Buổi đó học bù có Cô My kèm 1-1. Giảm tỷ lệ học viên đi làm bỏ khóa giữa chừng từ `22%` xuống `< 8%`.
   2. **Vị trí/Tính năng cụ thể:** **Chủ đề Từ vựng & Câu hỏi ngành Logistics / Hàng Hải / Sản xuất** trong `custom-question-bank.ts` và `vocab-deck-catalog.ts`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện 6 chủ đề Đi chợ có `Xây dựng & Kỹ thuật`, `Tài chính`, `Văn phòng`, `Du lịch`, `Ăn uống`, `Y tế` — chưa có nhóm chủ đề **Vận tải, Xuất nhập khẩu & Chuỗi cung ứng (Logistics & Shipping)** vốn chiếm tỷ trọng cực lớn trong đề TOEIC thật và đúng ngành nghề học viên Hải Phòng, Bình Dương, Bắc Ninh.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung chủ đề thứ 7 **`Sản xuất & Xuất nhập khẩu (Logistics & Manufacturing)`** (50 câu Đi chợ + 1 bộ 60 từ FSRS) giúp cả người đi làm lẫn trung tâm vùng cảng/KCN thấy app cực kỳ sát thực tế.
   3. **Vị trí/Tính năng cụ thể:** **Quy trình Xuất Hóa Đơn VAT / Biên Lai Kế Toán Doanh Nghiệp** tích hợp với luồng PayOS.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trung tâm Ngoại ngữ là doanh nghiệp có kế toán thuế; khi chi 4–5 triệu/tháng mua tài khoản WordNest cho 110 HV, kế toán yêu cầu hóa đơn tài chính hợp lệ để hạch toán chi phí hợp lý. Hiện `BillingCheckoutModal` chưa có mục nhập thông tin xuất hóa đơn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung tab/form **"Đăng ký Gói Trung Tâm & Xuất Hóa Đơn"** lưu sẵn Mã số thuế, Tên công ty, Địa chỉ và Email nhận hóa đơn điện tử (kết nối đối tác xuất hóa đơn điện tử VNPT/MISA theo đợt hàng tháng cho đơn B2B ≥ 1 triệu). Mở khóa 100% nguồn ngân sách chi phí hợp lệ của các trung tâm đăng ký kinh doanh.
   4. **Vị trí/Tính năng cụ thể:** Chế độ **Bảo lưu thời hạn tài khoản (Pause Subscription)** cho học viên đi công tác/đi tàu biển.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên Hàng Hải đi thực tập tàu hoặc kỹ sư đi công tác nước ngoài 2–3 tuần sẽ bị mất chuỗi streak và trôi mất thời hạn gói CLB 30 ngày một cách lãng phí.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép `org_admin` (hoặc người dùng gói Năm/Quý) bấm **"Tạm bảo lưu 14 ngày"** (tối đa 1 lần/quý) — tự động đóng băng chuỗi Streak, dừng lịch cộng dồn thẻ FSRS quá hạn và cộng bù ngày sử dụng. Tăng sự hài lòng của tệp học viên đi làm lên `≥ 90%`.
   5. **Vị trí/Tính năng cụ thể:** Lộ trình Wave 2 — **TOEIC Speaking & Writing thực chiến cho nhân sự Logistics/KCN**.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Các công ty vận tải biển và FDI tại Hải Phòng bắt đầu yêu cầu trưởng nhóm/nhân viên chứng từ có thêm TOEIC Writing (viết email xử lý sự cố giao hàng, chậm tàu) và Speaking (trả lời điện thoại khách hàng); đây là điểm nâng cấp tự nhiên nhất từ Wave 1.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi mở TOEIC S&W ở Wave 2, đưa vào ít nhất 10 tình huống Email & Trả lời khách hàng mảng Logistics/Vận hành vào `SpeakingWritingStudio.tsx`. Tăng doanh thu bán chéo trên tệp khách đi làm thêm `≥ 35%`.

---

### U294 — Nguyễn Hoàng Phúc (Chủ Cơ sở Luyện thi TOEIC cho Kỹ sư & Công nhân Kỹ thuật · Thủ Dầu Một, Bình Dương · 95 HV/khóa)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U294` · Nguyễn Hoàng Phúc · Chủ cơ sở luyện thi TOEIC buổi tối tại Thủ Dầu Một, Bình Dương (phục vụ **95 học viên/khóa**, chủ yếu kỹ sư trẻ, giám sát xưởng KCN VSIP 1–2, Mỹ Phước và sinh viên ĐH Thủ Dầu Một học lấy bằng tăng lương/thăng chức).
   - **Thiết bị & Bối cảnh thẩm định:** Laptop Dell Vostro + điện thoại Samsung Galaxy A35, quan sát thực tế thói quen học viên miền Nam đi làm về 19:00 khá mệt, chỉ thích bấm điện thoại nghe – chọn nhanh gọn.
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Học viên đi làm xưởng cả ngày tối về cực kỳ mệt mỏi, rất lười cầm sách dày học; nếu giáo viên giao bài dài 100 câu là họ bỏ luôn, nhưng nếu cho nghe âm thanh giọng dễ nghe + học từng chặng 15 phút trên điện thoại thì họ theo rất đều.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Trải nghiệm chế độ Audio Flashcard (`Chỉ nghe Audio`) trong `FlashcardView`, chế độ `Học kèm AI` với giọng Cô My `Aoede`, và mở `ExamStudio` trên điện thoại Samsung màn hình 6,6" (soi việc phải chuyển qua lại 2 tab `Đề thi` và `Cô My`).
   - Kiểm tra giá gói `Lớp Học & CLB (39k/HV/tháng)` và cơ chế quản lý bài tập.

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Giọng **Cô My (`Aoede`)** nghe cực kỳ ấm áp, nhẹ nhàng, không bị khô khan — học viên đi làm ca về mệt nghe Cô My giảng 20 giây rất dễ vào đầu, đỡ áp lực hơn đọc chữ dài!
     2. Nút **Flashcard `Chỉ nghe Audio`** cho phép học viên đeo tai nghe ôn từ vựng trên xe đưa rước công nhân/kỹ sư đi KCN mỗi sáng và chiều (tận dụng 60 phút chết mỗi ngày!).
     3. Mức giá **39k/HV/tháng** hoàn toàn dễ gộp vào học phí khóa 2,5 triệu ở Bình Dương mà không phải tăng học phí.
   - **Nhận định thẳng thắn từ góc nhìn Chủ cơ sở dạy người đi làm KCN:** *"Thứ ăn tiền nhất của WordNest với dân đi làm xưởng Bình Dương chính là **học bằng TAI (Audio-first)**: Cô My nói như người thật, loa bấm từng câu Listening, Flashcard chỉ nghe! Nhưng trên điện thoại hiện muốn vừa xem đề vừa nghe Cô My vẫn phải bấm chuyển tab qua lại hơi bất tiện, và chưa có chế độ phát audio liên tục kiểu Podcast để mấy anh em nghe trên xe đưa rước đi làm!"*
   - **Điểm hài lòng hiện tại:** `7,7 / 10` · **Xác suất đưa vào cơ sở khi có Teacher Portal:** `85%` · **Xác suất ký hợp đồng B2B / mua ghế:** `80%` · **Phiếu chọn Wave 2:** `TOEIC 4 kỹ năng (Speaking & Writing)`.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** Chế độ **"Ôn Từ Rảnh Tay Kiểu Podcast (Hands-Free Audio Loop)"** mở rộng từ `FlashcardView.tsx` (hiện phải bấm tay từng thẻ).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Học viên đi xe buýt/xe đưa rước KCN hoặc đang nấu ăn không thể cầm điện thoại bấm từng nút `Quên / Khó / Tốt / Dễ` ở `FlashcardView`; nếu có chế độ tự động phát liên tục (*Đọc từ tiếng Anh 2 lần → dừng 2 giây → đọc nghĩa tiếng Việt → đọc ví dụ → tự sang từ tiếp theo*), học viên sẽ gắn bó với WordNest mỗi sáng đi làm!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **"Nghe Tự Động (Hands-Free)"** ngay trong `FlashcardView` và `VocabDeckLibrary` (dùng đúng audio TTS sẵn có, phát nền khi khóa màn hình nhờ Media Session API). Biến WordNest thành thói quen hằng ngày trên xe đi làm, tăng DAU nhóm người đi làm lên `≥ 60%`.
   2. **Vị trí/Tính năng cụ thể:** Trải nghiệm **Cô My dạng Bottom Sheet nổi trên Mobile** tại `ExamStudio.tsx` & `TutorDrawerPanel.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên điện thoại, học viên phải chuyển qua lại giữa tab `Đề thi` và tab `Cô My` nên khi Cô My đang đọc giọng `Aoede` giảng câu 105, học viên không nhìn thấy đồng thời câu hỏi 105 ở trên màn hình (khác hẳn trải nghiệm split-pane mượt mà trên Desktop).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép mở **Thanh Audio Cô My mini nổi ở đáy màn hình (Mini Player + Bottom Sheet kéo 45% chiều cao)** ngay trên tab `Đề thi` Mobile để học viên vừa nhìn câu hỏi + highlight dẫn chứng vừa nghe Cô My giảng. Giảm thao tác chuyển tab trên Mobile đi `70%`.
   3. **Vị trí/Tính năng cụ thể:** Tính năng **Gửi Nhắc Bài Trực Tiếp Từ Giáo Viên Trong App (In-App Teacher Nudge)** tại Teacher Portal.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người đi làm hay quên học giữa tuần; giáo viên cần nhìn nhanh ai nghỉ quá 3 ngày và bấm 1 nút gửi tin nhắn động viên cá nhân hóa xuất hiện ngay đầu `HomeView` khi học viên mở app (VD: *"Anh Phúc nhắn: Tuần này em còn 15 câu Part 5 chưa làm, tranh thủ 10 phút tối nay nhé!"*).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **"Gửi lời nhắc"** cạnh tên học viên trong Teacher Portal (hiển thị banner nhỏ có tên giáo viên trên `HomeView` + Web Push nếu học viên đã bật). Tăng tỷ lệ học viên đi làm quay lại học trong 24 giờ sau nhắc lên `≥ 55%`.
   4. **Vị trí/Tính năng cụ thể:** **Bảng Theo Dõi Điểm Đạt Mốc Xét Thưởng Công Ty** trong Teacher Portal & `ProgressView`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Học viên KCN Bình Dương học TOEIC với mục tiêu cực rõ ràng: *đạt 500 được phụ cấp 1 triệu/tháng, đạt 650 được lên tổ trưởng*; họ cần thấy thanh tiến độ quy đổi rõ ràng *"Bạn đang ở 485/500 — chỉ cần tăng thêm 4 câu đúng Part 2 và 3 câu đúng Part 5 là cán mốc!"*.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nâng cấp khối dự báo điểm trong `ProgressView.tsx` thêm dòng **"Khoảng cách tới mục tiêu bằng số câu cụ thể"** (Actionable Score Gap) để tạo động lực học cực rõ cho người đi làm. Tăng tỷ lệ học viên bám mục tiêu đến ngày thi thật thêm `≥ 20%`.
   5. **Vị trí/Tính năng cụ thể:** Gói **Liên kết Cơ sở Đào tạo nhỏ (Partner Center 50–100 HV)** kèm bộ tài liệu hướng dẫn học viên 1 trang.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Học viên KCN lớn tuổi (30–40 tuổi) thường lúng túng buổi đầu mở web, đăng nhập và nhập mã CLB; giáo viên mất cả 30 phút đầu giờ khai giảng đi cầm tay từng người thao tác.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cung cấp trong Center Portal **1 tờ Hướng dẫn Khai giảng A4 (PDF) tự gắn sẵn Mã QR lớp & Mã kích hoạt**, in ra phát bàn hoặc gửi ảnh vào nhóm Zalo lớp giúp 100% học viên vào lớp trong `< 3 phút`.

---

### U295 — Tôn Nữ Bảo Trâm (Founder Trung tâm Anh ngữ Kèm Nhóm Nhỏ · TP. Huế · 60 HV/khóa)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U295` · Tôn Nữ Bảo Trâm · Founder Trung tâm Anh ngữ nhỏ tại TP. Huế (chuyên các lớp kèm nhóm nhỏ **10–15 học viên/lớp**, tổng **60 học viên/khóa**, dạy cả TOEIC lẫn IELTS 6.0–6.5 cho học sinh cấp 3 và sinh viên).
   - **Thiết bị & Bối cảnh thẩm định:** MacBook Air M2 + iPad Pro có Apple Pencil, đặc biệt chú trọng tính cá nhân hóa cho từng học viên và báo cáo gửi phụ huynh cuối tháng.
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Các lớp học kèm nhỏ ở tỉnh thường khai giảng lẻ từng lớp 12–15 bạn (không gom đủ 20 bạn một đợt theo mức `CLUB_MIN_MEMBERS = 20`); đồng thời phụ huynh học sinh cấp 3 & năm nhất luôn hỏi "tháng này con học trên app tiến bộ thế nào?" mà cô Trâm phải tự gõ nhận xét tay từng em rất lâu.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Soi `src/lib/billing-catalog.ts` (vướng ngay ngưỡng `CLUB_MIN_MEMBERS = 20`), mở `SpeakingWritingStudio.tsx` đánh giá tiềm năng dạy kèm IELTS cho học sinh cấp 3 Huế.
   - Test `ExamStudio` (bôi đen tô sáng 4 màu, tra từ, lưu FSRS) và `ProgressView` (xem danh sách từ hay quên `leech` & heatmap 20 tuần).

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Công cụ **tô sáng 4 màu + gạch bỏ đáp án + lưu từ 1 chạm** trên mặt đề rất giống cảm giác cô Trâm đang dùng bút dạ quang chấm bài kèm 1-1 trên giấy!
     2. Có mục **Danh sách từ hay quên (`leech`)** trong `ProgressView` — cực kỳ đắt giá để giáo viên lớp kèm nhỏ biết chính xác từng em đang vướng 15 từ nào mà kiểm tra miệng đầu giờ.
     3. Lõi **`SpeakingWritingStudio.tsx`** viết quá kỹ, có cả gợi ý nâng cấp câu `fixes (original → upgraded)` và bài mẫu Band 8 — rất hợp để mở lớp IELTS 6.0–6.5 ở Huế!
   - **Nhận định thẳng thắn từ góc nhìn Chủ trung tâm kèm nhóm nhỏ ở tỉnh:** *"Hàng ngàn lớp học cô giáo/trung tâm nhỏ ở các tỉnh chỉ dạy 10–15 em mỗi lớp — chặn cứng tối thiểu 20 học viên ở gói CLB là các bạn bỏ rơi nguyên một phân khúc cực kỳ trung thành! Nếu hạ ngưỡng xuống 10 HV, thêm **Báo cáo PDF gửi Phụ huynh 1 chạm** và sớm mở **IELTS Wave 2**, tôi đăng ký cả 4 lớp của mình ngay!"*
   - **Điểm hài lòng hiện tại:** `7,4 / 10` · **Xác suất đưa vào trung tâm khi có Teacher Portal:** `80%` · **Xác suất ký gói nhóm / Affiliate:** `70%` · **Phiếu chọn Wave 2:** `IELTS Academic`.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** Ngưỡng tối thiểu `CLUB_MIN_MEMBERS = 20` tại `src/lib/billing-catalog.ts` (dòng 58).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Các giáo viên dạy kèm độc lập và trung tâm nhỏ ở tỉnh (chiếm số lượng cực lớn trên cả nước) thường chỉ mở lớp `8–15` học viên; ngưỡng `20` bắt buộc họ phải bỏ tiền mua thừa ghế trống hoặc dùng gói lẻ không có công cụ quản lý lớp.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Mở gói **"Lớp Giáo Viên Nhỏ (Từ 10 học viên · 45.000đ/HV/tháng · Tặng 1 tài khoản GV miễn phí)"** để đón trọn hàng nghìn lớp dạy thêm/trung tâm boutique toàn quốc. Tăng số lượng tài khoản `teacher` kích hoạt mới gấp `3 lần`.
   2. **Vị trí/Tính năng cụ thể:** Tính năng **"Phiếu Nhận Xét Tháng Gửi Phụ Huynh (Parent Monthly Report PDF/PNG)"** từ Teacher Portal.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Với học sinh cấp 3 và sinh viên năm 1 ở tỉnh, người trả tiền học phí là **phụ huynh**; giáo viên nào gửi được phiếu báo cáo đẹp mắt, có số liệu thật cuối tháng gửi Zalo phụ huynh thì tỷ lệ tái đăng ký khóa sau đạt gần 100%.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **"Xuất Phiếu Báo Cáo Phụ Huynh (PNG/PDF)"** cho từng học viên: tự động gom `Số buổi tự học`, `Số từ thuộc vững`, `Điểm thi thử đầu tháng → cuối tháng`, `2 Part mạnh nhất / 1 Part cần cố gắng` + ô để giáo viên gõ 2 dòng nhận xét riêng rồi gửi thẳng Zalo phụ huynh. Trở thành tính năng "gây nghiện" cho mọi giáo viên dạy kèm!
   3. **Vị trí/Tính năng cụ thể:** **Chế độ Trình chiếu Chữa bài Trên Lớp (Classroom Projector Mode)** trong `ExamStudio.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi cô Trâm cắm MacBook lên TV 55 inch chữa đề cho lớp 12 bạn, chữ trên `ExamStudio` hơi nhỏ, các thanh điều hướng phụ chiếm diện tích và mở `QuickExplanationCard` hay bị lộ luôn đáp án trước khi học sinh kịp phát biểu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung 1 nút **"Chế độ Chiếu Lớp (Phóng to chữ 130% · Ẩn thanh phụ · Click từng bước hiện: Đề → Gợi ý → Đáp án & Highlight)"** ngay trên toolbar `ExamStudio` cho tài khoản `teacher`. Giúp giáo viên dạy trực tiếp trên nền WordNest mỗi buổi học (tăng 100% độ nhận diện thương hiệu trước học viên!).
   4. **Vị trí/Tính năng cụ thể:** Mở **IELTS Academic Wave 2** kết hợp chế độ **Giáo viên sửa đè lên bài AI chấm (`Teacher Co-Grading`)** trong `SpeakingWritingStudio.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Học sinh cấp 3 ở Huế luyện IELTS cực kỳ cần chấm bài Writing Task 1/2 mỗi tuần, nhưng cô Trâm dạy 60 em không thể tự gõ sửa lỗi ngữ pháp từng câu từ con số 0.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ở Wave 2 IELTS, cho phép học viên nộp bài trên `SpeakingWritingStudio.tsx` → AI chấm sơ bộ lỗi ngữ pháp/từ vựng & chấm điểm nháp → cô Trâm vào sửa lại vài dòng nhận xét chuyên sâu và bấm `Trả bài cho học sinh`. Tiết kiệm `65%` thời gian chấm Writing và giữ chất lượng dạy kèm 1-1.
   5. **Vị trí/Tính năng cụ thể:** Tính năng **Giao Bộ Từ Vựng Tùy Biến (Custom Vocab Pack)** và kiểm tra `leech` cả lớp.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Giáo viên lớp kèm nhỏ muốn biết trong 12 học viên lớp mình, những từ nào có > 5 bạn cùng bị đánh dấu `leech` (hay quên nhất) để ôn đầu giờ buổi tới.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị danh sách **"Top 20 từ cả lớp hay quên nhất tuần này"** ngay trên trang tổng quan lớp học, kèm nút `Tạo mini-quiz 10 câu từ 20 từ này` chiếu lên TV chơi đầu giờ 5 phút. Tăng tốc độ nhớ từ vựng thực tế của cả lớp thêm `≥ 30%`.

---

### U296 — Hồ Sỹ Mạnh (Chủ Trung tâm TOEIC & Giao tiếp · TP. Vinh, Nghệ An · 130 HV/khóa)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U296` · Hồ Sỹ Mạnh · Chủ trung tâm luyện TOEIC & Tiếng Anh giao tiếp tại TP. Vinh, Nghệ An (**130 học viên/khóa**, dạy kết hợp 60% offline cho SV ĐH Vinh và 40% online qua Zoom cho học viên người Nghệ An đi làm ở Hà Nội/Nhật/Hàn).
   - **Thiết bị & Bối cảnh thẩm định:** Laptop MSI + iPhone 14, chạy song song dạy Zoom buổi tối và quản lý lớp học viên xa nhà.
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Nhóm học viên học Zoom từ xa rất dễ lơ là sau buổi học, giáo viên không biết ngoài giờ Zoom các bạn có chịu luyện nghe/nói thêm không; đồng thời chi phí quảng cáo Facebook tại thị trường tỉnh ngày càng đắt, cần công cụ có tính lan truyền truyền miệng cao.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Kiểm tra chia sẻ màn hình `ExamStudio` qua Zoom (chữ LaTeX cực nét không vỡ pixel), test `DictationPlayerStudio` + `ShadowingPanel`, test `BillingCheckoutModal` (VietQR tiện tuyệt đối cho học viên học online ở xa/nước ngoài có app ngân hàng VN).
   - Đánh giá cấu trúc giá `149k/năm`, `59k/tháng`, `39k/HV/tháng` và khả năng kết hợp Affiliate cho học viên cũ giới thiệu học viên mới.

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Mặt đề **LaTeX hiển thị cực kỳ sắc nét khi chia sẻ màn hình dạy Zoom**, không bị mờ nhòe hay dính watermark bẩn như file PDF scan từ sách lậu!
     2. Thanh toán **VietQR PayOS** tự mở sau 5 giây giúp học viên online ở Hà Nội hay thực tập sinh ở Nhật/Hàn có app ngân hàng Việt Nam tự kích hoạt gói trong chớp mắt.
     3. Có sẵn **Nghe chép chính tả + Shadowing + FSRS v5 + Phòng thi** trong 1 link web duy nhất — học viên online đỡ phải cài 4 app khác nhau.
   - **Nhận định thẳng thắn từ góc nhìn Chủ trung tâm dạy Hybrid (Offline + Online):** *"WordNest làm cực chuẩn cho mô hình lớp học online qua Zoom vì mọi thứ gọn trên 1 trình duyệt web! Muốn tôi chuyển toàn bộ 130 học viên sang WordNest và giới thiệu cho anh em chủ trung tâm miền Trung, các bạn cần làm ngay **Teacher Portal giao bài + chấm chuyên cần tự động** và mở nhánh **Giao tiếp Công sở (Wave 2)** để tôi bán khóa thứ 2 nối tiếp cho học viên sau khi họ thi xong TOEIC!"*
   - **Điểm hài lòng hiện tại:** `7,9 / 10` · **Xác suất đưa vào trung tâm khi có Teacher Portal:** `85%` · **Xác suất ký gói B2B / Affiliate:** `80%` · **Phiếu chọn Wave 2:** `Tiếng Anh Giao tiếp Công sở (Business English)`.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** **Bảng Kiểm Soát Học Viên Online (Hybrid Attendance & Homework Tracker)** trong Teacher Portal.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Học viên học Zoom rất hay tắt cam hoặc nghỉ buổi rồi hứa "em xem lại record sau", giáo viên không có cách nào kiểm chứng họ có thực sự ôn bài giữa 2 buổi Zoom hay không.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị thẻ tiến độ trực tiếp theo từng tuần trong Teacher Portal (`Đề đã làm · Bài nghe chép đã hoàn thành · Phút học FSRS · Đạt/Chưa đạt KPI tuần`) có màu xanh/vàng/đỏ để giáo viên điểm danh bài tập trong đúng 2 phút đầu giờ Zoom. Tăng tỷ lệ hoàn thành bài tập nhóm học online từ `45%` lên `≥ 80%`.
   2. **Vị trí/Tính năng cụ thể:** Chế độ **Giao bài Nghe chép từ Video bài giảng Zoom/YouTube riêng của Giáo viên** trong `DictationView.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Anh Mạnh hay quay các clip ngắn 2 phút dạy phản xạ giao tiếp đăng YouTube không công khai (Unlisted) cho học viên; nếu dán link YouTube đó vào `DictationView` rồi giao cho cả lớp 30 người cùng chép chính tả + Shadowing thì hiệu quả học tập tăng vọt.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép `teacher` tạo bài Nghe chép từ link YouTube Unlisted/Public kèm phụ đề `.srt` rồi bấm **"Gán cho lớp"** (tận dụng 100% hạ tầng YouTube + IndexedDB có sẵn, tốn `0đ` băng thông lưu trữ cho WordNest!).
   3. **Vị trí/Tính năng cụ thể:** **Kênh Đại lý / Đối tác Giới thiệu Trung tâm (B2B Referral Bonus)** cho cộng đồng chủ trung tâm địa phương.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Các chủ trung tâm ở Vinh, Hà Tĩnh, Thanh Hóa chơi chung hội với nhau rất thân; nhưng hiện WordNest chưa có chính sách ưu đãi nếu trung tâm A giới thiệu trung tâm B ký gói 100 ghế.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Áp dụng chính sách **"Giới thiệu 1 Trung tâm/CLB ký gói → Tặng ngay 1 tháng miễn phí 20% số ghế (hoặc chiết khấu 15% hóa đơn kỳ kế tiếp)"** cho trung tâm giới thiệu. Mở rộng mạng lưới B2B khắp các tỉnh miền Trung với chi phí sale thực địa `0đ`.
   4. **Vị trí/Tính năng cụ thể:** Tích hợp **Vòng lặp Chuyển tiếp TOEIC → Giao tiếp Công sở** ở Wave 2 (`Business English`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi lấy TOEIC 550–650 ở trung tâm anh Mạnh, 50% học viên (đặc biệt nhóm đi làm ở Nhật/Hàn/Hà Nội) có nhu cầu học tiếp khóa Giao tiếp & Viết Email Công sở; hiện chưa có sản phẩm nối tiếp để giữ chân cả học viên lẫn trung tâm.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ra mắt lộ trình Wave 2 **"Giao tiếp Công sở cùng Cô My (30 tình huống hội thoại + Chấm phản xạ nói)"** dùng giọng `Aoede` và khung ghi âm sẵn có, giúp trung tâm dễ dàng bán combo 2 khóa liền nhau trên cùng 1 nền tảng WordNest.
   5. **Vị trí/Tính năng cụ thể:** Tính năng **Ghi chú & Đánh dấu Câu Hỏi Yêu Thích để Soạn Giáo Án** trong `ExamStudio.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi giáo viên duyệt qua 5 bộ đề (1.000 câu) để chọn ra 20 câu bẫy kinh điển mang vào giảng trên Zoom, hiện chỉ có nút gắn cờ cục bộ trong phiên làm bài chứ chưa có **"Kho Câu Hỏi Sưu Tầm Của Giáo Viên"** dùng lại cho nhiều khóa sau.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **"Lưu vào Kho Giáo Án"** cho tài khoản `teacher` trên từng câu hỏi (lưu mảng `questionId` cực nhẹ trên D1), cho phép xuất nhanh thành 1 đề trình chiếu Zoom cho khóa mới trong 10 giây.

---

### U297 — Mai Thanh Tâm (Chủ Trung tâm Luyện thi TOEIC "An Tâm English" · Biên Hòa, Đồng Nai · 85 HV/khóa)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U297` · Mai Thanh Tâm · Chủ trung tâm luyện thi TOEIC *"An Tâm English"* tại Biên Hòa, Đồng Nai (**85 học viên/khóa**, gồm sinh viên ĐH Lạc Hồng, ĐH Đồng Nai và kỹ sư KCN Amata / Biên Hòa 2).
   - **Thiết bị & Bối cảnh thẩm định:** Laptop HP ProBook + iPhone 13 Pro, xem xét rất thực tế bài toán chống lỗ, bảo mật tài khoản và trải nghiệm học viên ít kiên nhẫn.
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Học viên ở Biên Hòa rất thích các buổi thi thử sát áp lực thật cuối mỗi tháng; tuy nhiên nhiều bạn hay mua chung 1 tài khoản app luyện thi rồi share cho nhau cả nhóm, hoặc làm bài thi thử trên web ở nhà xong lại xem trộm đáp án để nộp điểm đẹp báo cáo giáo viên.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Kiểm tra cơ chế giới hạn **2 thiết bị đăng nhập đồng thời** (`AccountProfileModal.tsx`) và chế độ `Thi thử (mock)` trong `ExamStudio.tsx` (ẩn sạch đáp án đến khi nộp, cảnh báo khi bấm Back).
   - Test `BillingCheckoutModal` (tab `Mã kích hoạt CLB`) và xem bảng phân tích 7 Part tại `ProgressView.tsx`.

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Tách rạch ròi 2 chế độ **`Học kèm AI (tutor)`** và **`Thi thử (mock)`** (giấu sạch đáp án/giải thích trong lúc thi) rất đúng bài bản khảo thí.
     2. Cơ chế **giới hạn 2 thiết bị + quản lý thu hồi thiết bị** trong `AccountProfileModal` giúp chặn tình trạng chia sẻ tài khoản tràn lan.
     3. Chất lượng âm thanh **4 giọng US/UK/AU/CA** liền mạch 45 phút tạo đúng áp lực nghe phòng thi thật cho học viên trước khi lên TP.HCM thi tại IIG.
   - **Nhận định thẳng thắn từ góc nhìn Chủ trung tâm Biên Hòa:** *"Tôi ưng nhất là đề sạch, giọng chuẩn 4 nước và có chế độ Thi thử khóa đáp án! Nhưng để tổ chức thi thử định kỳ cho 85 học viên trung tâm mình, tôi cần biết **tổng thời gian làm từng Part** của học viên (xem bạn nào đánh lụi 100 câu RC trong 12 phút!) và cần **chế độ khóa chỉ cho làm 1 lượt duy nhất** ở bài thi kiểm tra giữa kỳ."*
   - **Điểm hài lòng hiện tại:** `7,6 / 10` · **Xác suất đưa vào trung tâm khi có Teacher Portal:** `80%` · **Xác suất ký hợp đồng B2B / mua ghế:** `75%` · **Phiếu chọn Wave 2:** `TOEIC 4 kỹ năng (Speaking & Writing)`.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** **Phân tích Thời gian làm từng Part (Pacing Analytics)** trong `ExamStudio.tsx` & Teacher Portal.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Lỗi chết người của 70% thí sinh đi thi thật IIG là sa đà ở Part 5–6 mất 35 phút rồi phải khoanh bừa 25 câu cuối Part 7; hoặc khi làm bài tập ở nhà học viên bấm bừa cho xong trong 5 phút để lấy điểm chuyên cần. Hiện `ExamStudio` chỉ lưu tổng thời gian làm bài chứ chưa tách thời gian từng Part và cảnh báo khoanh bừa.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ghi nhận mốc thời gian theo từng Part (`Part 5: 18p · Part 6: 12p · Part 7: 45p`) hiển thị trên bảng kết quả sau nộp bài và gắn cờ vàng **`Nghi vấn khoanh nhanh (< 5 giây/câu)`** trong Teacher Portal. Giúp giáo viên chỉnh chiến thuật phân bổ giờ làm bài chuẩn xác, tăng trung bình `+35–50 điểm RC` cho học viên trước kỳ thi thật.
   2. **Vị trí/Tính năng cụ thể:** Tùy chọn **"Chỉ cho nộp 1 lần & Khóa xem đáp án đến giờ đóng đề"** cho bài kiểm tra định kỳ của trung tâm.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi trung tâm giao đề kiểm tra tháng cho 85 HV làm cuối tuần, bạn nào làm sớm thứ Sáu xong thấy ngay đáp án rồi chụp gửi cho nhóm làm Chủ nhật thì hỏng hết kết quả đánh giá lớp.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trong cài đặt bài giao của Teacher Portal, bổ sung 2 công tắc: `[Giới hạn 1 lượt nộp duy nhất]` và `[Chỉ mở đáp án & lời giải sau 22:00 Chủ nhật]`. Đảm bảo công bằng 100% cho các kỳ thi thử định kỳ của trung tâm.
   3. **Vị trí/Tính năng cụ thể:** **Chế độ Đảo Thứ Tự Câu & Đáp Án cho từng Học Viên** khi làm bài giao từ `custom-question-bank.ts` & Đề nội bộ.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Học viên ngồi cạnh nhau ở phòng máy trung tâm hoặc ngồi quán cà phê làm chung bài tập rất dễ nhìn bài nhau nếu thứ tự câu và đáp án A/B/C/D giống hệt nhau.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bật tùy chọn `Shuffle Questions & Shuffle Options` tự động theo `userId` cho bài kiểm tra lớp (đồng thời xử lý triệt để lỗi không đảo đáp án hiện có trong `custom-question-bank.ts`).
   4. **Vị trí/Tính năng cụ thể:** **Cảnh báo sắp hết hạn & Gia hạn 1 chạm theo Lô Ghế** cho chủ trung tâm.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện không có trang quản lý chu kỳ gói CLB/Trung tâm, nên nếu 85 tài khoản hết hạn đúng tối trước ngày thi thử thì cả trung tâm sẽ náo loạn nhắn tin hỗ trợ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị bộ đếm ngày còn lại rõ ràng trên Center Portal + gửi email nhắc gia hạn trước `7 ngày` và `2 ngày` kèm sẵn **mã VietQR PayOS gia hạn cả lô chỉ bằng 1 lần quét**. Giảm tỷ lệ gián đoạn dịch vụ B2B về `0%`.
   5. **Vị trí/Tính năng cụ thể:** Mở rộng Wave 2 sang **TOEIC Speaking & Writing** cho nhóm kỹ sư KCN Amata muốn thăng cấp.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Các công ty Nhật/Âu tại KCN Amata đang dần đổi chuẩn tuyển trưởng phòng từ TOEIC 650 L&R sang TOEIC 4 kỹ năng; mở sớm TOEIC S&W ở Wave 2 sẽ giúp trung tâm giữ chân toàn bộ học viên cũ quay lại học khóa nâng cao.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung lộ trình **TOEIC S&W 8 tuần** trên nền `SpeakingWritingStudio.tsx` với bộ tiêu chí chấm rõ ràng từng câu (Q1–11 Speaking, Q1–8 Writing) để trung tâm triển khai lớp 4 kỹ năng ngay không cần chờ tuyển thêm giáo viên bản ngữ.

---

### U298 — ThS. Nguyễn Văn Hùng (Trưởng bộ môn Tiếng Anh · Trường Cao đẳng Kỹ thuật Cao Thắng, TP.HCM · 1.200 SV/khóa)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U298` · ThS. Nguyễn Văn Hùng · Trưởng bộ môn Tiếng Anh, Trường Cao đẳng Kỹ thuật Cao Thắng (Quận 1, TP.HCM); quản lý đội ngũ 12 giảng viên giảng dạy Tiếng Anh nền tảng & chuẩn đầu ra TOEIC `350–450` cho **1.200 sinh viên/khóa** khối cơ khí, ô tô, điện lạnh, tự động hóa.
   - **Thiết bị & Bối cảnh thẩm định:** PC phòng bộ môn + Laptop ThinkPad, đánh giá ở góc độ quy mô lớn cấp trường Cao đẳng nghề (chi phí thấp nhất có thể, nền tảng siêu dễ dùng cho sinh viên đầu vào rất yếu `150–250`).
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Đa số sinh viên Cao đẳng nghề đầu vào tiếng Anh gần như con số 0 (không nhớ nổi động từ to-be, thì hiện tại đơn, từ vựng văn phòng cơ bản); bộ môn cần công cụ cực kỳ trực quan, có bậc đề **`300–450` siêu cơ bản**, cho phép 12 giảng viên dùng chung ngân hàng bài tập và quản lý 1.200 SV không cần đội ngũ IT riêng của trường.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Kiểm tra bậc đề thấp nhất hiện có (`WordNest TOEIC 450–550 · Bộ 1`) và lộ trình `Lấy lại gốc A1–A2+ · 4 tuần` trong `OnboardingWizard.tsx`.
   - Kiểm tra `VocabDeckLibrary` (12 bộ Đời sống + 14 bộ TOEIC), `VocabArcadeView` (6 mini-game) và cấu trúc hạ tầng Web-First 0đ cài đặt.
   - Kiểm tra `/bang-gia` gói `Lớp Học & CLB` và đánh giá mức giá hợp lý khi triển khai diện rộng cấp bộ môn (500–1.200 SV).

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Có hẳn lộ trình **`Lấy lại gốc A1–A2+`** kết hợp 6 mini-game từ vựng rất hợp để "phá băng" tâm lý sợ tiếng Anh của sinh viên Cao đẳng kỹ thuật.
     2. Chế độ **Web-First chạy nhẹ trên mọi máy tính phòng lab cấu hình cũ** ở trường và điện thoại Android bình dân của sinh viên.
     3. Audio bộ `450–550` giảm nhẹ tốc độ `-4%` rất thân thiện, kết hợp Cô My giảng tiếng Việt 100% không nói tiếng Anh làm sinh viên yếu bị hoảng.
   - **Nhận định thẳng thắn từ góc nhìn Trưởng bộ môn 1.200 SV Cao đẳng nghề:** *"Thị trường các trường Cao đẳng nghề và Trung cấp có hàng trăm nghìn sinh viên cần chuẩn TOEIC 350–450 nhưng gần như bị tất cả các ông lớn (Prep, IELTS, Study4) bỏ quên vì họ chỉ chạy theo nhóm 700–800+! Nếu WordNest thêm **Bậc đề Mất gốc 300–450**, thêm **Gói Trường học giá siêu mềm (`50k–80k/SV/kỳ` không dùng Aoede đắt tiền)** và **Quản lý Đa Giảng Viên cấp Bộ môn**, đây là thị trường B2B quy mô hàng nghìn tài khoản/đơn mà không ai cạnh tranh với các bạn!"*
   - **Điểm hài lòng hiện tại:** `7,8 / 10` · **Xác suất đưa vào bộ môn khi có Department Portal:** `85%` · **Xác suất ký hợp đồng cấp bộ môn / giới thiệu toàn khóa:** `65%` · **Phiếu chọn Wave 2:** `Mở rộng sâu TOEIC L&R + Hệ sinh thái Teacher/CLB`.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** Mở rộng thang độ khó xuống **Bậc Tiền TOEIC (`300–450 · Lấy Gốc Thực Chiến`)** trong `ExamView` & `custom-question-bank.ts`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện bậc thấp nhất của WordNest là `450–550` (cả bài full 200 câu vẫn có Part 7 dài `3.169 từ` và Part 3–4 30 đoạn); với sinh viên Cao đẳng nghề đầu vào 200, mở 1 đề 200 câu vào làm sai 70% sẽ bỏ cuộc ngay buổi đầu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung **2 Bộ Đề Cầu Nối `300–450` (Mini-TOEIC 100 câu · 60 phút: 50 LC + 50 RC, tốc độ nghe `-8%`, từ vựng A1–A2 cốt lõi)** để sinh viên mất gốc làm đạt 60–70% ngay tuần đầu, lấy tự tin rồi mới lên bậc `450–550`. Tăng tỷ lệ hoàn thành đề đầu tiên của nhóm A1–A2 từ `35%` lên `≥ 75%`.
   2. **Vị trí/Tính năng cụ thể:** **Gói Cấp Trường / Bộ Môn Số Lượng Lớn (`300–1.500 SV · Gói Tự Học Cơ Bản`)** bổ sung vào `src/lib/billing-catalog.ts`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ngân sách sinh viên Cao đẳng nghề khó chi `39k/tháng` (= 156k/kỳ 4 tháng), trong khi nhu cầu của bộ môn chủ yếu là kho đề + giải thích tĩnh chi tiết + FSRS v5 + 6 mini-game + chấm bài tập tuần (không cần 200 lượt giọng Aoede đắt tiền mỗi tháng).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thiết kế gói **`Trường Học / Bộ Môn (từ 200 SV · 69.000đ/SV/học kỳ 4 tháng)`** (dùng lời giải tĩnh + 5 lượt Cô My Hoài My/ngày, gần như `0đ` chi phí biến đổi trên Cloudflare Free Tier!). Một hợp đồng 1.000 SV mang về ngay **69 triệu đồng doanh thu thuần** với biên lợi nhuận `> 90%`.
   3. **Vị trí/Tính năng cụ thể:** **Chức năng Quản trị Đa Giảng Viên Cấp Bộ Môn (Department Hub)** mở rộng từ `Teacher Portal`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Bộ môn có 12 giảng viên cùng dạy chung 1 đề cương 15 tuần cho 24 lớp; Trưởng bộ môn cần soạn sẵn **1 bộ 15 bài tập tuần mẫu (Master Curriculum)** rồi bấm 1 nút nhân bản xuống cho cả 12 giảng viên dùng đồng bộ, đồng thời xem báo cáo tỷ lệ đạt của cả 24 lớp trên 1 màn hình.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tính năng **"Bộ Đề Cương Chung Của Bộ Môn (Shared Department Templates)"** và bảng thống kê tổng hợp theo lớp cho vai trò `org_admin`. Tiết kiệm hàng trăm giờ soạn bài trùng lặp của cả khoa/bộ môn.
   4. **Vị trí/Tính năng cụ thể:** **Đăng nhập bằng Mã Sinh Viên (MSSV) & Khởi tạo Danh sách Hàng loạt từ Excel** cho lớp Cao đẳng.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Rất nhiều sinh viên Cao đẳng nghề không quen dùng email trường hoặc quên mật khẩu Gmail, nên bước đăng ký Email + mã OTP 6 số ở `LoginGate.tsx` sẽ làm tắc nghẽn cả phòng máy 50 sinh viên (chưa kể chạm trần 3.000 mail/tháng của Resend Free khi 1.200 SV đăng ký cùng lúc!).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép `org_admin` tải lên 1 file CSV (`MSSV, Họ tên, Lớp`) → hệ thống tự sinh 1.200 tài khoản đăng nhập bằng `username = MSSV` + mật khẩu mặc định (ép đổi lần đầu) mà **tốn 0 email OTP Resend**! (Tận dụng ngay logic `username` sẵn có trong `AdminPortalShell.tsx` dòng 214!).
   5. **Vị trí/Tính năng cụ thể:** **Cột Ngữ Pháp Nền Tảng 12 Chủ Điểm Cốt Lõi (Micro-Grammar Cards)** gắn trước khi làm đề `300–450`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện WordNest có công thức ngữ pháp rải rác trong `theoryFormula` của Part 5, nhưng sinh viên Cao đẳng mất gốc cần 1 sổ tay 12 trang tóm tắt ngắn gọn (Danh–Động–Tính–Trạng, 5 thì cơ bản, Giới từ in/on/at, Bị động) đọc trong 5 phút trước khi bấm làm bài.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tab nhỏ **"Sổ Tay 12 Mẹo Gốc"** (tĩnh HTML/Markdown, tốn `0đ` API) ngay trong mục `Ôn nhanh trước khi thi` (`ExamWarmupModal`) và liên kết ngược từ `QuickExplanationCard`. Giảm tỷ lệ nản chí tuần 1 của sinh viên mất gốc đi `≥ 30%`.

---

### U299 — Chị Lương Thị Ngọc Ánh (Training & L&D Manager · Công ty Phần mềm IT Outsourcing · TP.HCM · 450 nhân sự)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U299` · Lương Thị Ngọc Ánh · Training & L&D Manager tại Công ty Phần mềm IT Outsourcing quy mô **450 nhân sự** (Quận Tân Bình, TP.HCM); phụ trách chương trình nâng chuẩn Tiếng Anh nội bộ (yêu cầu Dev/BA/QA đạt TOEIC 650+ để tăng bậc lương và giao tiếp/viết email/họp daily standup trôi chảy với khách hàng Singapore, Úc, Mỹ).
   - **Thiết bị & Bối cảnh thẩm định:** MacBook Pro M3 (Chrome) + công cụ quản trị đào tạo doanh nghiệp (LMS nội bộ), đánh giá WordNest dưới góc nhìn người duyệt ngân sách L&D doanh nghiệp (150–300 triệu/năm).
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Công ty từng mua gói Elsa Business & các khóa học video 50–80 triệu/năm nhưng **tỷ lệ nhân viên dùng đều sau 30 ngày chỉ đạt dưới 18%** vì bài học nhàm chán, quá chung chung không gắn với KPI TOEIC + Công việc IT; đồng thời phòng L&D phải chứng minh ROI (tỷ lệ active & mức tăng điểm thực tế) với Ban Giám Đốc mỗi quý mới được duyệt ngân sách năm sau.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Kiểm tra toàn bộ `/bang-gia`, `/chinh-sach-bao-mat`, `AdminPortalShell.tsx` và `AdminCommercialCockpit.tsx` (soi tiêu chuẩn bảo mật dữ liệu & quản trị tài khoản doanh nghiệp).
   - Trải nghiệm `ExamStudio` (nghe thử 4 giọng US/UK/AU/CA — đặc biệt đánh giá cao giọng Úc & Anh vì công ty có nhiều khách hàng Úc!), `DictationView` (nghe chép TED/công nghệ), `VocabHubView` (`FSRS v5` + `CommandPalette Ctrl+K`).
   - Xem `SpeakingWritingStudio.tsx` để đánh giá khả năng mở rộng sang luyện viết email & nói công sở ở Wave 2.

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Giao diện **sạch, hiện đại, có Dark Mode + `Ctrl+K` + FSRS v5** — cực kỳ hợp gu anh em lập trình viên (Dev rất ghét app màu mè kiểu học sinh, nhưng lại rất thích WordNest!).
     2. Chi phí **`39k/nhân sự/tháng`** rẻ bằng 1/5 các nền tảng L&D ngoại nhập (như Elsa Business ~180k–250k/user/tháng), giúp phòng L&D dễ dàng cấp tài khoản cho toàn bộ 200 nhân sự cùng lúc mà không bị sếp cắt ngân sách!
     3. Mô hình **chủ động bản quyền 100%** (không dùng đề lậu) đáp ứng tiêu chuẩn tuân thủ (Compliance) bắt buộc của doanh nghiệp IT làm việc với khách hàng quốc tế.
   - **Nhận định thẳng thắn từ góc nhìn L&D Manager Doanh nghiệp IT:** *"Với giá 39k–59k/nhân sự/tháng, ngân sách duyệt mua cho 150 kỹ sư bên chị chỉ bằng tiền 1 buổi liên hoan công ty — quá dễ ký! Nhưng doanh nghiệp KHÔNG mua bằng mã coupon gõ tay từng cái: chị cần **Dashboard L&D xem tỷ lệ nhân viên Active hàng tháng**, **Hóa đơn VAT đầy đủ**, **Đăng nhập bằng email công ty (`@company.com`)**, và ở Wave 2 mở ngay **Giao tiếp Công sở & Email IT** để Dev dùng xong TOEIC vẫn ở lại học cả năm!"*
   - **Điểm hài lòng hiện tại:** `7,2 / 10` · **Xác suất đưa vào chương trình L&D khi có Enterprise/Org Portal:** `75%` · **Xác suất ký hợp đồng B2B hàng năm:** `75%` · **Phiếu chọn Wave 2:** `Tiếng Anh Giao tiếp Công sở (Business English)`.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** **L&D Executive Dashboard & Báo cáo ROI Quý (PDF/CSV)** trong Organization Portal.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ban Giám Đốc không quan tâm học viên làm câu 105 đúng hay sai — họ chỉ hỏi 3 con số mỗi quý: *(1) Tỷ lệ nhân viên kích hoạt & học đều ≥ 2 ngày/tuần (Adoption Rate)*, *(2) Điểm TOEIC dự báo trung bình của công ty tăng bao nhiêu điểm*, *(3) Chi phí thực trên mỗi giờ học*. Hiện WordNest chưa có báo cáo cấp tổ chức này.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Xây dựng 1 trang **Báo Cáo L&D Doanh Nghiệp** tổng hợp tự động 4 KPI (Tỷ lệ Active theo phòng ban, Tổng giờ học toàn công ty, Mức tăng điểm dự báo TB, Top phòng ban chăm học nhất) có nút xuất PDF 1 trang trình Ban Giám Đốc. Đưa tỷ lệ tái ký hợp đồng B2B doanh nghiệp năm 2 lên `≥ 85%`.
   2. **Vị trí/Tính năng cụ thể:** **Tự động nhận diện nhân viên qua Đuôi Email Doanh Nghiệp (Domain Whitelist Join)** thay cho nhập mã tay trong `BillingCheckoutModal.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Phát 200 mã lẻ kiểu `CLB-IT-2027-01` qua Excel rất dễ thất lạc, lộ mã ra ngoài công ty và tốn công HR đối chiếu ai chưa dùng; nhân viên IT quen trải nghiệm bấm `Đăng nhập bằng Google Workspace (@company.com)` là tự động vào ngay gói doanh nghiệp.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung tính năng **Auto-Join theo tên miền email (`@company.com`)** trong giới hạn số ghế đã mua (kèm nút thu hồi ghế ngay khi nhân viên nghỉ việc). Nâng tỷ lệ nhân viên kích hoạt tài khoản trong tuần đầu từ `50%` lên `≥ 92%`.
   3. **Vị trí/Tính năng cụ thể:** **Gói Doanh Nghiệp Thường Niên (`Corporate Seat License · 490.000đ/ghế/năm`)** kèm Hóa đơn VAT & SLA hỗ trợ riêng.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Doanh nghiệp duyệt ngân sách theo **năm tài chính**, kế toán không bao giờ làm thủ tục thanh toán lắt nhắt mỗi tháng `39k × 150 người`; họ muốn ký 1 hợp đồng năm, chuyển khoản 1 lần lấy hóa đơn VAT và được ưu tiên xử lý sự cố trong 4 giờ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm mục **"Gói Doanh Nghiệp (L&D)"** trên `/bang-gia` (từ 30 ghế · ký theo năm · có Hóa đơn VAT + Quản trị phòng ban + Bảng thi đua giữa các team). Một hợp đồng 150 ghế/năm thu ngay **~73,5 triệu đồng tiền mặt trả trước** — gấp 15 lần ngân sách khởi điểm 5 triệu của WordNest!
   4. **Vị trí/Tính năng cụ thể:** Chiến lược Wave 2 — **Module Business English & IT Workplace Roleplay** (Họp Daily Standup, Báo cáo tiến độ, Viết Email giải thích trễ deadline).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi kỹ sư phần mềm đã đạt TOEIC 650+, nhu cầu lớn nhất của công ty là ứng dụng thực tế vào họp khách hàng và viết email chuyên nghiệp không bị thô lỗ; nếu WordNest mở module này dựa trên `SpeakingWritingStudio.tsx` và Cô My giọng `Aoede`, đây là mảnh ghép không đối thủ nội địa nào làm tốt ở mức giá dưới 100k/tháng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Phát triển 20 tình huống **Business Email Writing & Meeting Speaking** có AI chấm độ lịch sự/chuyên nghiệp (Tone & Clarity) và gợi ý câu nâng cấp tự nhiên như người bản xứ.
   5. **Vị trí/Tính năng cụ thể:** **Bảng Thi Đua Giữa Các Phòng Ban (Department Challenge)** tạo văn hóa học tập tự nguyện (Organic Engagement).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ép nhân viên học tiếng Anh thường phản tác dụng, nhưng tổ chức *"Tháng Thi Đua Tiếng Anh: Team Backend vs Team Mobile vs Team QA — team nào giữ streak cao nhất công ty tài trợ tiệc trà sữa/ăn trưa"* lại tạo hiệu ứng cực kỳ vui vẻ và kéo Adoption Rate lên trên 70%.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trong Organization Portal, cho phép gắn thẻ `Phòng ban (Department)` cho từng nhân viên và hiển thị **Bảng Xếp Hạng Phòng Ban** cập nhật theo thời gian thực. Đẩy tỷ lệ duy trì học tập sau 60 ngày ở doanh nghiệp từ `18%` lên `≥ 60%`.

---

### U300 — Anh Trịnh Quang Minh (Quản lý Đào tạo Nội bộ L&D Lead · Nhà máy Điện tử FDI Nhật–Hàn tại Bắc Ninh · 300 kỹ sư & trưởng ca)

1. **Hồ sơ:**
   - **Mã & Chức danh:** `U300` · Trịnh Quang Minh · Quản lý Đào tạo Nội bộ (L&D Lead) tại Nhà máy Điện tử FDI Nhật–Hàn ở KCN Yên Phong, Bắc Ninh; phụ trách đào tạo nâng chuẩn **TOEIC 550+ & Tiếng Anh báo cáo sản xuất** cho **300 kỹ sư quy trình, kỹ thuật viên và trưởng ca** để đủ điều kiện xét nâng bậc và trao đổi với chuyên gia nước ngoài.
   - **Thiết bị & Bối cảnh thẩm định:** Laptop công ty bị chặn mạng xã hội & YouTube bởi tường lửa nội bộ (Firewall nhà máy) + điện thoại cá nhân Android (dùng 4G lúc nghỉ trưa/sau giờ làm).
   - **Mục tiêu quản lý & Nỗi đau vận hành lớn nhất:** Nhà máy có quy định bảo mật nghiêm ngặt (tường lửa chặn YouTube, Facebook, Google Drive!), kỹ sư không được mang điện thoại vào dây chuyền mà chỉ học lúc nghỉ trưa ở căng-tin hoặc buổi tối ở ký túc xá kỹ sư; cần một nền tảng chạy hoàn toàn độc lập trên domain riêng (`app.wordnest.vn` + `media.wordnest.vn` Cloudflare R2 không dính Google Drive!), có báo cáo đạt chuẩn TOEIC định kỳ gửi phòng Nhân sự (HR) để xét thưởng bậc lương.

2. **Hành trình đánh giá thực địa trên WordNest v3.1.0:**
   - Đọc kiến trúc hạ tầng trong `MASTER_AI_BRIEF.md` (đặc biệt ấn tượng việc tách sạch Google Drive, đẩy toàn bộ MP3 & ảnh sang `media.wordnest.vn` Cloudflare R2!) và test truy cập thực tế qua môi trường mạng chặn YouTube (`DictationView` vỡ 18 ảnh thumbnail `i.ytimg.com` ngay lập tức!).
   - Test `ExamStudio` (nghe audio 4 giọng + làm đề `450–550` & `600–700`), `VocabHubView` (`Xây dựng & Kỹ thuật`), và xem gói `Lớp Học & CLB` tại `/bang-gia`.

3. **Đánh giá chiến lược & cảm nhận chân thực:**
   - **3 điểm ấn tượng nhất:**
     1. Tách hoàn toàn media khỏi Google Drive sang **Cloudflare R2 (`media.wordnest.vn`)** — điểm cộng kỹ thuật khổng lồ giúp nhân sự trong mạng nội bộ nhà máy FDI (vốn chặn Google Drive & mạng xã hội) vẫn mở đề và nghe audio 100% thông suốt!
     2. Kho đề sạch bản quyền + giá **`39k/HV/tháng`** giúp nhà máy FDI (vốn cực kỳ khắt khe về tuân thủ bản quyền phần mềm/học liệu theo tiêu chuẩn ISO/kiểm toán tập đoàn mẹ Nhật–Hàn) dễ dàng phê duyệt hồ sơ nhà cung cấp.
     3. Có sẵn chủ đề **`Xây dựng & Kỹ thuật`** trong `custom-question-bank.ts` và cơ chế tự lưu nháp giúp kỹ sư học ngắt quãng giữa các ca kíp mà không mất bài.
   - **Nhận định thẳng thắn từ góc nhìn L&D Nhà máy FDI Bắc Ninh:** *"Đội ngũ nào tư vấn cho các bạn tách sạch bản quyền sách và chuyển audio sang Cloudflare R2 là quá có tầm nhìn B2B! Ở các khu công nghiệp lớn Bắc Ninh, Bắc Giang, Thái Nguyên, Đồng Nai có hàng trăm nghìn kỹ sư FDI cần TOEIC 500–650 để xét tăng lương nhưng tường lửa công ty chặn sạch YouTube và Google Drive! Chỉ cần sửa lỗi vỡ ảnh `DictationView` khi chặn YouTube, thêm **Cổng L&D xuất điểm định kỳ cho HR**, và mở nhánh **Tiếng Anh Sản Xuất / Báo Cáo Công Sở** ở Wave 2, các bạn có thể bán thẳng vào chuỗi nhà máy FDI với hợp đồng trăm triệu/năm!"*
   - **Điểm hài lòng hiện tại:** `7,3 / 10` · **Xác suất đưa vào chương trình đào tạo nhà máy khi có L&D Portal:** `75%` · **Xác suất ký hợp đồng B2B hàng năm:** `70%` · **Phiếu chọn Wave 2:** `Tiếng Anh Giao tiếp Công sở (Business English)`.

4. **5 góp ý chiến lược, sản phẩm & công cụ Giáo viên/B2B/CLB:**
   1. **Vị trí/Tính năng cụ thể:** Tương thích **Mạng Doanh Nghiệp Chặn YouTube** tại `DictationView.tsx` (hiện 18 bài đều nhúng YouTube và vỡ toàn bộ 18 thumbnail `i.ytimg.com` khi bị firewall chặn).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi kỹ sư mở `DictationView` trên mạng nội bộ nhà máy chặn YouTube, toàn bộ 18 ô ảnh bị vỡ trắng xóa và không bấm phát video nào được — gây cảm giác sản phẩm bị lỗi nặng trước mắt Ban lãnh đạo FDI khi đi nghiệm thu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung **10 bài Nghe chép Audio thuần lưu thẳng trên Cloudflare R2 (`media.wordnest.vn`)** (trích từ audio công sở/sản xuất hoặc hội thoại TOEIC Part 3–4 độc quyền WordNest) làm nhóm bài mặc định đầu danh sách + thay thumbnail lỗi bằng ảnh bìa nội bộ sạch sẽ. Đảm bảo `100%` tính năng chạy mượt kể cả trong mạng intranet nhà máy chặn YouTube!
   2. **Vị trí/Tính năng cụ thể:** **Hồ Sơ Đánh Giá Năng Lực Định Kỳ Theo Quý (Quarterly Assessment Exam)** kết xuất thẳng cho phòng HR xét bậc lương.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Tại nhà máy FDI Nhật–Hàn, cứ mỗi 6 tháng phòng L&D tổ chức 1 kỳ kiểm tra đánh giá nội bộ cho 300 kỹ sư để phân loại thưởng năng lực tiếng Anh; nếu phải thuê đơn vị khảo thí ngoài về tổ chức thi giấy tốn 60–90 triệu/đợt.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Trong Enterprise/L&D Portal, cho phép lên lịch **Kỳ Thi Đánh Giá Nội Bộ 300 Nhân Sự** (chọn 1 bộ đề chuẩn WordNest khóa đáp án đến khi kết thúc, tự động ghi log chống rời tab, xuất bảng tổng hợp điểm `Mã NV · Họ tên · Bộ phận · LC · RC · Tổng điểm · Đạt/Chưa đạt KPI 550`). Tiết kiệm `80%` chi phí khảo thí nội bộ cho nhà máy → trở thành lý do không thể từ chối khi ký hợp đồng năm.
   3. **Vị trí/Tính năng cụ thể:** **Hồ sơ Pháp lý & Kiểm toán Bảo mật Nhà cung cấp (Vendor Compliance Pack)** cho khối FDI.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Phòng Thu mua (Procurement) của tập đoàn Nhật–Hàn yêu cầu nhà cung cấp phần mềm điền bảng câu hỏi an toàn thông tin (dữ liệu lưu ở đâu, có bán dữ liệu nhân viên không, có mã hóa mật khẩu & 2FA không, bản quyền nội dung thế nào) trước khi ký PO (Purchase Order).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Soạn sẵn **1 tài liệu PDF 3 trang `WordNest Security & Copyright Compliance Brief`** (nêu rõ hạ tầng Cloudflare D1/R2 chuẩn quốc tế, 0 đề sách vi phạm bản quyền, 2FA TOTP cho quản trị, chính sách bảo mật & xóa dữ liệu theo yêu cầu) đặt link tải tại trang B2B. Rút ngắn thời gian duyệt Vendor khối FDI từ 2 tháng xuống `< 2 tuần`.
   4. **Vị trí/Tính năng cụ thể:** Chiến lược Wave 2 — **Tiếng Anh Báo Cáo Sản Xuất & Giao Tiếp Kỹ Sư (Factory & Business English)** trên nền Cô My `Aoede`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Kỹ sư FDI đạt TOEIC 550 vẫn rất lúng túng khi phải giải thích nguyên nhân lỗi sản phẩm (Root Cause Analysis), báo cáo KPI dây chuyền hay viết email xác nhận lịch giao hàng với sếp Nhật/Hàn (vốn nói tiếng Anh giọng châu Á/đa vùng miền).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung nhánh **Business & Technical Workplace English** ở Wave 2 gồm 20 kịch bản báo cáo lỗi, họp sản xuất và viết email kỹ thuật — chấm & góp ý trực tiếp qua `SpeakingWritingStudio.tsx` + Cô My `Aoede`. Nâng giá trị gói doanh nghiệp FDI lên `69k–79k/nhân sự/tháng`.
   5. **Vị trí/Tính năng cụ thể:** **Lộ trình Học Tối Giản 15 Phút Giờ Nghỉ Trưa (Shift-Worker Micro-Plan)** tích hợp từ `OnboardingWizard.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Kỹ sư đi ca 12 tiếng chỉ rảnh đúng 15 phút buổi trưa và 15 phút trước khi ngủ; nếu vào `HomeView` thấy quá nhiều thẻ hướng dẫn dài `3.509px` trên Mobile, họ rất dễ đóng app đi ngủ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi người dùng chọn mức `15 phút/ngày` ở `OnboardingWizard`, tự động bật **Giao diện Tập trung 15 Phút** trên `HomeView`: chỉ hiện duy nhất 2 nút lớn `48px` — **(1) Ôn 10 từ FSRS (4 phút)** và **(2) Làm 10 câu Nghe/Đọc trọng tâm (10 phút)** — xong là hiện pháo hoa giữ chuỗi ngày ngay. Đưa tỷ lệ duy trì học đều 5 ngày/tuần ở nhóm kỹ sư KCN lên `≥ 65%`.
