# Báo Cáo Kiểm Thử Thực Địa — Cohort 5 (`U121–U150`)
## Nhóm Đối Tượng: 30 Sinh Viên Cân Nhắc Mua Gói — Nhạy Cảm Về Giá & Niềm Tin Thương Hiệu

> **Phiên bản kiểm thử:** WordNest v3.1.0 (Bản thương mại Web-First, TOEIC-First, `COMMERCIAL_BUILD=true`, `NEXT_PUBLIC_SHOW_IELTS=false`).  
> **Trọng tâm phễu trải nghiệm:** Điểm đụng paywall gói `Trải Nghiệm (0đ)` (`3 lượt Cô My/ngày`, khóa Bộ đề 2–5, khóa lời giải tĩnh từ câu 16, giới hạn `100 từ FSRS`, `5 bài Nghe chép custom`, `15 câu Đi chợ`) → `/bang-gia` (`PricingInteractive`) → `/chinh-sach-hoan-tien` & `/dieu-khoan` → `AccountProfileModal` & `PersonalGeminiKeyWizard` → `BillingCheckoutModal` (VietQR PayOS, Mã giảm giá, Mã CLB) → Quyết định xuống tiền hoặc rời đi.

---

## Bảng Tổng Hợp Cohort 5 (`U121–U150`, n = 30)

| Chỉ số tổng hợp | Giá trị đo được | Ghi chú phân tích thực địa |
|---|---:|---|
| **Điểm hài lòng trung bình** | **7.31 / 10** | Cao ở giá sinh viên & không tự động trừ tiền; giảm mạnh ở lỗi trải nghiệm màn QR 1 điện thoại, lỗi 401 trên `/bang-gia` và thiếu chứng thực pháp lý/social proof. |
| **Xác suất quay lại học trung bình** | **78.3%** | Phần lớn vẫn muốn tiếp tục dùng bản Free hoặc đợi mã giảm giá/sửa lỗi thanh toán. |
| **Xác suất sẵn sàng trả tiền trung bình** | **61.4%** | Động lực trả tiền thật rất rõ (nhất là sinh viên thi gấp và nhóm sợ auto-renew), nhưng bị rò rỉ mạnh ngay bước cuối thanh toán. |

### Phân Tách Quyết Định Gói Cuối Cùng (`n = 30`)

| Lựa chọn gói | Số người | Tỷ lệ | Mã người dùng | Đặc điểm nhóm chọn |
|---|---:|---:|---|---|
| **Tự Học · 149.000đ/năm** (`self_study_year`) | 5 | **16.7%** | `U121, U123, U132, U139, U147` | Sinh viên rành công nghệ muốn tự gắn khóa Gemini (BYOK) hoặc ngân sách siêu thấp (~12.400đ/tháng), ưu tiên mở đủ 5 bộ đề & 200/200 lời giải. |
| **Gia Sư Pro · 59.000đ/tháng** (`pro_month`) | 6 | **20.0%** | `U124, U126, U129, U138, U143, U149` | Nhóm thi gấp trong 20–35 ngày hoặc muốn "thử nước" 1 tháng cho đỡ rủi ro mất 149k trước khi cam kết lâu dài. |
| **Gia Sư Pro · 149.000đ/3 tháng** (`pro_quarter`) | 6 | **20.0%** | `U133, U136, U140, U142, U145, U150` | Nhóm ôn nghiêm túc 2–3 tháng, ngại cài API key, thích giọng Cô My Aoede tự nhiên và thấy tiết kiệm 16% (~49.600đ/tháng). |
| **Lớp Học & CLB · 39.000đ/HV/tháng** (`club`) | 3 | **10.0%** | `U128, U135, U148` | Thành viên/BCN CLB Tiếng Anh đại học muốn gom nhóm giảm giá, nhưng vướng ngưỡng tối thiểu 20 thành viên và thiếu luồng đăng ký nhóm tự động. |
| **Chưa mua / Chờ mã / Rời đi** | 10 | **33.3%** | `U122, U125, U127, U130, U131, U134, U137, U141, U144, U146` | Rớt do: không quét được QR trên 1 điện thoại, thiếu thông tin pháp lý/hotline Zalo, chờ mã Founders ở cuối `/bang-gia`, lỗi 401 khi tạo QR chưa đăng nhập, hoặc vướng giới hạn 2 thiết bị. |

### Top 3 Điểm Tạo Niềm Tin Nhất Với Sinh Viên Cohort 5
1. **Cam kết thanh toán VietQR một lần — KHÔNG lưu thẻ, KHÔNG tự động gia hạn trừ tiền ngầm (`0đ phí ẩn`):** Xóa bỏ nỗi ám ảnh bị các app học ngoại ngữ nước ngoài tự động trừ 1–2 triệu khi quên hủy gói dùng thử.
2. **Mức giá đúng túi tiền sinh viên & tách bạch gói Tự Học (149k/năm) với Gia Sư Pro (59k/tháng · 149k/3 tháng):** Cho phép học viên tự học không cần AI nhiều vẫn mở trọn 5 bộ đề + 200/200 lời giải + FSRS không giới hạn chỉ với ~12.400đ/tháng.
3. **Minh bạch bảng so sánh 4 cột & trải nghiệm thật Bộ đề 450–550 miễn phí trước khi trả tiền:** Không ép nhập thẻ ngân hàng khi tạo tài khoản, cho dùng thử đủ 3 lượt Cô My Aoede mỗi ngày để cảm nhận chất lượng trước khi quyết định.

### Top 3 Rào Cản Khiến Sinh Viên Chùn Tay Không Xuống Tiền Nhất
1. **Màn hình thanh toán VietQR (`BillingCheckoutModal`) chưa tối ưu cho người dùng 1 điện thoại & thiếu thông tin tài khoản nhận tiền:** Server PayOS đã trả `bankInfo` (`bankName`, `accountNumber`, `accountName`) và `checkoutUrl`, nhưng giao diện bước 2 chỉ hiện ảnh QR + số tiền + nội dung CK, **không hiện tên ngân hàng / số tài khoản / chủ tài khoản nhận tiền** để đối chiếu hoặc copy chuyển tay, **không có nút "Tải ảnh QR về máy"** để quét từ thư viện ảnh trong app ngân hàng.
2. **Đứt gãy phễu niềm tin & tự cản chuyển đổi trên `/bang-gia` + trang pháp lý:** Thông tin chủ thể vận hành trên `/dieu-khoan` và `/chinh-sach-hoan-tien` chỉ ghi *"Nhóm Phát Triển & Vận Hành Nền Tảng Giáo Dục WordNest Việt Nam"* tại *"Quận 1, TP.HCM"*, không có số điện thoại/Zalo OA hỗ trợ hay mã số thuế; đồng thời cuối `/bang-gia` đặt form `EarlyBirdWaitlistCard` mời điền email chờ mã giảm giá `FOUNDER300`, khiến người sắp chuyển khoản lập tức khựng lại chờ mã.
3. **Bẫy 401 khi chưa đăng nhập & nỗi lo chồng chéo giữa 2 gói đồng giá 149.000đ (`Tự Học 1 năm` vs `Pro 3 tháng`):** Bấm nút mua trên `/bang-gia` cho chọn gói và gõ mã giảm giá xong mới báo lỗi đỏ 401 bắt về `/` đăng nhập; ngoài ra chưa có quy định bù tiền chênh lệch (prorate) khi nâng từ `Tự Học 1 năm` lên `Gia Sư Pro` (cơ chế `computeNextExpirationIso` hiện chỉ cộng dồn ngày khi cùng hạng gói).

---

## Chi Tiết 30 Hồ Sơ Thực Địa (`U121–U150`)

### U121 — Nguyễn Minh Khang (Sinh viên Kỹ thuật săn gói tiết kiệm, tự gắn BYOK)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U121` — Sinh viên cân nhắc mua gói (nhạy cảm giá, rành công nghệ).
   - **Trình độ & Ngân sách học/tháng:** Năm 3 Cơ khí, ĐH Bách Khoa TP.HCM; TOEIC đầu vào ~520, mục tiêu 700+; trợ cấp gia đình 2,8 triệu/tháng, ngân sách học tối đa 150k cho cả học kỳ.
   - **Thiết bị & Bối cảnh thật:** Laptop Dell Latitude cũ (Windows 11) dùng ở ký túc xá ĐHQG + Redmi Note 11 (4G Viettel); thanh toán bằng MB Bank.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Muốn mở toàn bộ 5 bộ đề để cày sát nút nhưng không đủ tiền đóng 59k mỗi tháng; lo gói `Tự Học 149k/năm` có thực sự cho gắn khóa Gemini miễn phí ngon lành không hay bị giới hạn ẩn.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Học Free làm hết `WordNest TOEIC 450–550 · Bộ 1`, đụng khóa lời giải ở câu 16 trên `QuickExplanationCard` và thấy bộ `600–700 · Bộ 1` bị khóa trên `ExamView` → bấm link `Xem gói nâng cấp →` sang `/bang-gia` → đọc kỹ cột `Tự Học (149.000đ/năm)` và dòng `Gắn khóa Gemini cá nhân (BYOK)` trong bảng so sánh 4 cột → vào `AccountProfileModal` xem khối `PersonalGeminiKeyWizard` (thấy bị khóa mờ vì đang ở gói Free) → bấm `Nâng cấp / Mã CLB` mở `BillingCheckoutModal` → đổi lựa chọn mặc định từ `Gia Sư Pro · 3 tháng` sang `Tự Học · 1 năm` → tạo mã VietQR trên laptop và lấy Redmi Note 11 quét bằng MB Bank → **Quyết định: Mua gói `Tự Học 149k/năm`**.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Gói Tự Học 149k/năm tính ra chỉ ~12.400đ/tháng, vừa đúng ví sinh viên kỹ thuật; (2) Cho phép gắn khóa Google Gemini cá nhân (BYOK) để tự chủ chi phí AI thay vì ép mua gói Pro; (3) Thanh toán VietQR kích hoạt nhanh, không bắt gắn thẻ Visa.
   - **Câu nói cửa miệng/cảm xúc thật:** *"149k cả năm mà mở sạch 5 bộ đề, 1.000 lời giải với cho cắm key Gemini riêng thì quá thơm, chỉ cay cái lúc còn Free không cho test thử key xem máy mình có chạy được không."*
   - **Đánh giá:** Điểm hài lòng **7.5/10** · Xác suất quay lại **85%** · Xác suất trả tiền **80%** (Chọn **Tự Học 149k/năm**).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Khối `PersonalGeminiKeyWizard` trong `AccountProfileModal` ở trạng thái gói `Trải Nghiệm (free)`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Toàn bộ ô nhập khóa và nút `Kiểm tra khóa ngay` bị khóa cứng (`disabled`), sinh viên muốn mua gói `Tự Học 149k/năm` vì tính năng BYOK nhưng không kiểm chứng được liệu tài khoản Gmail của mình tạo key từ `aistudio.google.com/apikey` có bị Google giới hạn vùng hay báo lỗi quota trước khi bỏ tiền hay không.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép tài khoản Free bấm nút **"Kiểm tra kết nối khóa thử (không lưu)"** trong `PersonalGeminiKeyWizard` để thấy đèn xanh xác nhận key hoạt động (vẫn giữ khóa không cho lưu/dùng AI thật cho đến khi nâng Tự Học). Đo lường: tăng tỷ lệ chuyển đổi sang SKU `self_study_year` từ người mở `PersonalGeminiKeyWizard` thêm ≥ 20%.
   2. **Vị trí/Tính năng cụ thể:** Thẻ `QuickExplanationCard` tại câu 16+ trên đề Free (`ExamStudio`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nút `Xem gói nâng cấp →` dùng `<Link href="/bang-gia">` điều hướng rời khỏi phòng thi `ExamStudio`, làm gián đoạn mạch xem bài và buộc người dùng phải mở lại đề rồi kéo lại câu 16 sau khi tham khảo giá.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thay `<Link href="/bang-gia">` bằng nút mở trực tiếp `BillingCheckoutModal` dạng popup ngay trên `ExamStudio` (kèm link nhỏ mở `/bang-gia` ở tab mới). Đo lường: giảm ≥ 40% tỷ lệ thoát phiên phòng thi khi chạm paywall câu 16.
   3. **Vị trí/Tính năng cụ thể:** Màn hình bước 2 VietQR trong `BillingCheckoutModal`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Chỉ hiện ảnh QR, số tiền và nội dung chuyển khoản; không hiển thị tên ngân hàng, số tài khoản và tên chủ tài khoản nhận tiền (`bankInfo` server trả về không được render) nên lúc quét MB Bank thấy tên người nhận hiện ra trên app ngân hàng không có gì trên web để đối chiếu chéo.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Render đầy đủ 3 dòng `Ngân hàng`, `Số tài khoản` (kèm nút Copy), `Chủ tài khoản thụ hưởng` ngay dưới mã QR từ `activeOrder.bankInfo`. Đo lường: tăng tỷ lệ hoàn tất chuyển khoản sau khi tạo mã QR (`checkout_paid / qr_created`) lên ≥ 75%.
   4. **Vị trí/Tính năng cụ thể:** Trang `/bang-gia`, bảng so sánh 4 cột (`getPricingComparisonRows`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dòng `Giọng Cô My Aoede tự nhiên` của gói Tự Học ghi `3 lượt / ngày` nhưng không giải thích rõ rằng khi gắn khóa Gemini cá nhân (BYOK) thì lượt thứ 4 trở đi dùng giọng Hoài My/Ava hay vẫn dùng được Aoede — gây hiểu nhầm quyền lợi sau mua.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung chú thích ngắn (tooltip hoặc dòng phụ) ngay cạnh ô `Gắn khóa Gemini cá nhân (BYOK)` giải rõ: *"Hỏi AI không giới hạn theo hạn mức miễn phí Google AI Studio, đọc bằng giọng Hoài My/Ava; 3 lượt Aoede/ngày từ hệ thống vẫn giữ nguyên"*. Đo lường: giảm ≥ 50% email hỏi nhầm về giọng đọc của khách gói Tự Học.
   5. **Vị trí/Tính năng cụ thể:** Bước 1 chọn gói trong `BillingCheckoutModal`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi mở từ `AccountProfileModal`, modal luôn chọn sẵn `Gia Sư Pro · 3 tháng (149.000đ)` ở cuối danh sách; vì `Tự Học · 1 năm` cũng có giá `149.000đ`, người nhìn lướt rất dễ nhầm 2 dòng cùng mức 149k.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn nhãn tương phản trực quan bên cạnh giá: `149.000đ / 12 tháng (~12k/th)` cho Tự Học và `149.000đ / 3 tháng (~49k/th · Kèm 600 lượt Cô My)` cho Pro 3 tháng. Đo lường: 0 đơn khiếu nại "mua nhầm gói 149k".

---

### U122 — Trần Thị Ngọc Huyền (Sinh viên Kinh tế chỉ dùng 1 điện thoại, kẹt quét VietQR)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U122` — Sinh viên cân nhắc mua gói (chỉ học & thanh toán trên 1 điện thoại).
   - **Trình độ & Ngân sách học/tháng:** Năm 4 Kế toán, ĐH Kinh tế TP.HCM (UEH); TOEIC ~560, cần 650 ra trường; trợ cấp 3,5 triệu + chạy bàn quán ăn cuối tuần, sẵn sàng chi 59k–149k nếu thanh toán tiện.
   - **Thiết bị & Bối cảnh thật:** Chỉ có duy nhất 1 máy iPhone 11 (Safari, màn 390px), không mang laptop khi đi làm thêm/ở trọ; dùng Vietcombank Digibank.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Đang muốn mua gói `Gia Sư Pro 59k/tháng` lúc nghỉ ca buổi tối nhưng trên cùng 1 điện thoại không thể tự giơ camera quét màn hình của chính mình.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Hết 3 lượt hỏi Cô My trong ngày khi chữa đề `450–550 · Bộ 1` trên iPhone → bấm vào `AccountProfileModal` → bấm `Nâng cấp / Mã CLB` → chọn `Gia Sư Pro · 1 tháng (59.000đ)` → bấm `Tạo mã VietQR thanh toán ngay` → thấy mã QR hiện ra nhưng tìm mãi không thấy nút tải ảnh QR về album ảnh, cũng không thấy số tài khoản ngân hàng để copy sang app Vietcombank chuyển tay → ngại phải chụp màn hình cắt ảnh rồi mò lại nên đóng modal bỏ dở → **Quyết định: Chưa mua (rớt ngay màn QR)**.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Giọng Cô My Aoede giải thích nghe rất dễ chịu lúc học khuya bằng tai nghe; (2) Gói 59k/tháng vừa tầm thu nhập đi làm thêm; (3) Nút copy số tiền và nội dung chuyển khoản bấm khá nhạy.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Ủa mình học trên điện thoại mà bắt quét QR trên chính cái màn hình đó, không có nút lưu ảnh QR, cũng chẳng hiện số tài khoản ngân hàng thì biết chuyển vào đâu mà mua?!"*
   - **Đánh giá:** Điểm hài lòng **6.5/10** · Xác suất quay lại **70%** · Xác suất trả tiền **35%** (Chưa mua vì kẹt thao tác thanh toán 1 điện thoại).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Màn hình mã VietQR (`billing-qr-panel`) trong `BillingCheckoutModal` trên Mobile.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Không có nút **"Tải ảnh QR về máy"** (`<a download>`) và không có nút **"Mở trực tiếp app Ngân hàng"** (PayOS `checkoutUrl` hoặc VietQR deeplink), buộc người dùng 1 điện thoại phải tự chụp màn hình (screenshot) rất bất tiện.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm ngay 2 nút lớn (chiều cao ≥ 44px) dưới mã QR trên Mobile: **"Lưu ảnh QR vào thư viện"** (tải file PNG từ `qrDataUrl`) và **"Mở trang thanh toán PayOS"** (dẫn tới `checkoutUrl`). Đo lường: tăng tỷ lệ hoàn tất đơn thanh toán trên Mobile (`viewport < 640px`) thêm ≥ 35%.
   2. **Vị trí/Tính năng cụ thể:** Khối thông tin chuyển khoản thủ công trong `BillingCheckoutModal` bước 2.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dù có copy `Số tiền` và `Nội dung chuyển khoản`, nhưng thiếu hoàn toàn 3 trường bắt buộc khi chuyển khoản tay: `Tên ngân hàng`, `Số tài khoản` (có nút copy) và `Chủ tài khoản`. Người dùng app VCB muốn copy-paste chuyển tay hoàn toàn bó tay.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị thẻ `Chuyển khoản thủ công (nếu dùng chung 1 điện thoại)` gồm tên ngân hàng (ánh xạ mã BIN sang tên đầy đủ như MB Bank / Vietcombank thay vì in mã `bin` thô), số tài khoản có nút copy, và tên chủ tài khoản. Đo lường: 100% đơn Mobile có thể hoàn tất bằng cách copy tay mà không cần thiết bị thứ hai.
   3. **Vị trí/Tính năng cụ thể:** Trạng thái chờ xác nhận trong `BillingCheckoutModal` (`Đang chờ ngân hàng xác nhận · Tự mở gói sau ~5 giây`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi chuyển sang app Vietcombank trên iOS rồi quay lại Safari, trình duyệt Mobile đôi khi tạm dừng `setInterval` hoặc reload tab làm mất `activeOrder`, khiến người dùng hoảng sợ tưởng mất 59k mà không biết đơn hàng đi đâu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lưu `pendingOrderCode` vào `sessionStorage` để khi quay lại tab tự động khôi phục màn chờ + thêm nút **"Tôi đã chuyển khoản — Kiểm tra ngay"** gọi trực tiếp `/api/billing/orders/:orderCode`. Đo lường: giảm ≥ 60% ticket hỏi "chuyển tiền rồi mà Safari tải lại trang".
   4. **Vị trí/Tính năng cụ thể:** Trang `/bang-gia` trên Mobile (`390×844`, chiều cao 5.516px).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên điện thoại, 4 thẻ gói xếp dọc cực dài kèm bảng so sánh phải vuốt ngang, người dùng phải cuộn qua tận 5 màn hình mới thấy được chính sách hoàn tiền 7 ngày ở gần cuối trang.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ghim thanh tóm tắt niềm tin 1 dòng (`VietQR 5 giây · Không tự gia hạn · Hoàn tiền 7 ngày`) ngay dưới tiêu đề `/bang-gia` trước 4 thẻ gói. Đo lường: tăng tỷ lệ bấm nút CTA trên Mobile thêm ≥ 15%.
   5. **Vị trí/Tính năng cụ thể:** `AccountProfileModal` — phần `Lượt hỏi Gia sư 1-1 Cô My còn lại`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi hết 3/3 lượt ngày, thanh tiến độ về `0 / 3 lượt/ngày` nhưng không báo rõ mấy giờ hệ thống sẽ reset lại 3 lượt miễn phí (00:00 giờ Việt Nam hay 24 giờ sau lượt cuối), làm sinh viên phân vân không biết nên đợi hay mua luôn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị rõ đồng hồ đếm ngược *"Làm mới 3 lượt miễn phí sau X giờ Y phút (00:00 hằng ngày) — hoặc mở ngay 600 lượt/tháng với Gia Sư Pro"*. Đo lường: tăng tỷ lệ bấm `Nâng cấp / Mã CLB` tại thời điểm hết quota thêm ≥ 12%.

---

### U123 — Lê Hoàng Nam (Sinh viên CNTT Bách Khoa HN, tối ưu chi phí bằng Tự Học + BYOK)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U123` — Sinh viên cân nhắc mua gói (rành kỹ thuật, tính toán ROI kỹ lưỡng).
   - **Trình độ & Ngân sách học/tháng:** Năm 4 CNTT, ĐH Bách Khoa Hà Nội; TOEIC ~680, mục tiêu 850+ để nộp hồ sơ thực tập Big Tech; làm part-time dev 4 triệu/tháng.
   - **Thiết bị & Bối cảnh thật:** MacBook Air M1 (Chrome) + iPhone 12 (WiFi trọ Cầu Giấy); thanh toán Techcombank.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Đã có sẵn API key Gemini miễn phí từ Google AI Studio nên thấy bỏ 149k/3 tháng cho gói Pro là thừa; muốn chắc chắn mua `Tự Học 149k/năm` là dùng mượt 100% 5 bộ đề (nhất là bộ `750–850` và `850–990`) và FSRS v5 không giới hạn.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Dùng Free học 100 từ FSRS thì chạm trần `canAddFsrsWord` (`100 từ`), đồng thời bộ `750–850 · Bộ 1` và `850–990 · Bộ 1` đều bị khóa → đọc kỹ `/bang-gia` và `/dieu-khoan` (đọc rất kỹ mục 3 về BYOK và mục 1 về giới hạn 2 thiết bị) → vào `AccountProfileModal` → bấm `Nâng cấp / Mã CLB` → chọn `Tự Học · 1 năm (149.000đ)` → thử gõ mã `FOUNDER300` (theo placeholder trong ô nhập mã giảm giá) nhưng không thấy nút "Áp dụng" để xem có giảm không → bấm `Tạo mã VietQR thanh toán ngay` thì báo lỗi đỏ `"Mã giảm giá FOUNDER300 không tồn tại"` → xóa mã đi, tạo QR mới 149.000đ và quét Techcombank → **Quyết định: Mua gói `Tự Học 149k/năm`**.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Hỗ trợ BYOK ngay từ gói Tự Học 149k/năm — rất hiểu tâm lý dân tech tự chủ API; (2) Có lịch sử thiết bị rõ ràng và nút `Đăng xuất thiết bị kia` trong `AccountProfileModal`; (3) Đồng bộ tiến độ giữa MacBook và iPhone sạch sẽ, có `OfflineStatusBanner` và `CommandPalette` (`Ctrl+K`).
   - **Câu nói cửa miệng/cảm xúc thật:** *"Placeholder ghi 'Ví dụ: FOUNDER300' làm mình hí hửng gõ thử, chẳng có nút Check mã, bấm tạo QR nó báo không tồn tại mới quê! Nhưng thôi 149k/năm vẫn quá đáng tiền."*
   - **Đánh giá:** Điểm hài lòng **8.0/10** · Xác suất quay lại **88%** · Xác suất trả tiền **85%** (Chọn **Tự Học 149k/năm**).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Ô nhập mã giảm giá (`billing-coupon-input`) trong `BillingCheckoutModal`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Không có nút **"Áp dụng / Kiểm tra mã"** để xem trước số tiền sau giảm ngay tại bước 1; người dùng phải bấm hẳn `Tạo mã VietQR thanh toán ngay` mới biết mã có hợp lệ hay không, và placeholder `"Ví dụ: FOUNDER300"` dễ làm người dùng tưởng đó là mã khuyến mãi đang mở công khai.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **"Áp dụng"** bên cạnh ô mã (gọi endpoint preview nhẹ `POST /api/billing/preview-coupon`) để hiện ngay dòng *"Giảm -XX.000đ · Còn lại YY.000đ"* trước khi tạo QR, đồng thời đổi placeholder sang `"Nhập mã ưu đãi (nếu có)"`. Đo lường: giảm ≥ 70% số lượt tạo đơn thất bại do gõ nhầm mã giảm giá.
   2. **Vị trí/Tính năng cụ thể:** Phần nâng cấp gói trong `AccountProfileModal` & `payos.server.ts` (`computeNextExpirationIso`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi mua `Tự Học 1 năm`, người dùng băn khoăn nếu tháng cuối trước khi thi muốn mua thêm 1 tháng `Gia Sư Pro (59k)` để lấy giọng Aoede thì có bị mất 10 tháng `Tự Học` còn lại không — trong `/dieu-khoan` và `/chinh-sach-hoan-tien` hoàn toàn không nói rõ chuyện chuyển hạng gói (upgrade/downgrade), và thực tế code chỉ cộng nối ngày khi cùng hạng gói!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cập nhật quy định & logic bảo lưu gói: khi người dùng `self_study` mua thêm `pro_month`, tạm dừng (pause) đếm ngày `self_study` trong 30 ngày Pro rồi tự động quay lại `self_study` thay vì rớt về `free`, và công bố rõ nguyên tắc này trên `/bang-gia`. Đo lường: tăng tỷ lệ upsell từ `self_study` lên `pro_month` thêm ≥ 25%.
   3. **Vị trí/Tính năng cụ thể:** Màn hình `BillingCheckoutModal` sau khi thanh toán thành công (`billing-success-state`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Chỉ hiện thông báo chung và nút `Vào bàn học ngay →`, không có lịch sử hóa đơn/đơn hàng đã mua trong `AccountProfileModal` để học viên tự tra cứu mã đơn khi cần bảo hành/hoàn tiền 7 ngày.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm mục **"Lịch sử thanh toán & Biên lai"** (hiển thị mã đơn, gói đã mua, số tiền, ngày kích hoạt, ngày hết hạn) ngay dưới mục Gói học trong `AccountProfileModal`. Đo lường: giảm ≥ 50% yêu cầu hỏi lại mã đơn qua email hỗ trợ.
   4. **Vị trí/Tính năng cụ thể:** Thông báo chạm trần 100 từ FSRS (`canAddFsrsWord` trong `VocabHubView`/`AddWordView`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi bấm lưu từ thứ 101, người dùng chỉ thấy thông báo lỗi nhắc nâng cấp gói Tự Học chứ không mở thẳng popup thanh toán hay cho xem mình đang có bao nhiêu từ (`98/100 từ`) trước khi chạm trần bất ngờ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị thanh đếm dung lượng sổ từ gọn ở góc `WordlistView` cho tài khoản Free (`Đã lưu 86/100 từ · Mở không giới hạn từ 149k/năm`) kèm nút mở thẳng `BillingCheckoutModal` với `initialSku="self_study_year"`. Đo lường: tăng chuyển đổi từ phễu Từ vựng lên `self_study_year` thêm ≥ 18%.
   5. **Vị trí/Tính năng cụ thể:** Bộ lọc Đề thi trong `ExamView` cho tài khoản Free muốn đánh giá độ khó bộ `750–850` và `850–990`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Tài khoản Free chỉ mở được bộ `450–550`, còn toàn bộ 4 bộ `600–700`, `750–850`, `850–990` đều bị khóa cứng — sinh viên trình độ khá (650+) không xem thử được dù chỉ 5 câu mẫu ở mức 850+ để kiểm chứng xem đề WordNest có thực sự khó và chất lượng như quảng cáo trước khi mua hay không.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép tài khoản Free xem trước (Preview) **10 câu mẫu** (5 câu LC + 5 câu RC) của mỗi bộ đề cao hơn (`600–700`, `750–850`, `850–990`) kèm lời giải mẫu 2 câu. Đo lường: tăng tỷ lệ trả tiền của nhóm sinh viên mục tiêu 750+ thêm ≥ 22%.

---

### U124 — Phạm Thảo Vy (Sinh viên Ngôn ngữ Anh, thận trọng thử gói 59k/tháng)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U124` — Sinh viên cân nhắc mua gói (thận trọng, muốn thử gói rẻ nhất trước).
   - **Trình độ & Ngân sách học/tháng:** Năm 3 Ngôn ngữ Anh, ĐH Mở TP.HCM; TOEIC ~600, mục tiêu 780+; đi dạy kèm tiếng Anh tiểu học kiếm thêm 2,2 triệu/tháng, ngân sách mua app tối đa 80k–100k/tháng.
   - **Thiết bị & Bối cảnh thật:** Laptop Acer Aspire 5 + Oppo Reno6 (WiFi phòng trọ Gò Vấp); ví MoMo (quét VietQR).
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Thích tính năng Nghe chép video YouTube và Cô My giảng bài, nhưng vì WordNest là thương hiệu mới chưa thấy bạn bè review nhiều nên không dám xuống luôn 149k; chỉ muốn thử 59k trong 1 tháng.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Tạo đủ 5 bài Nghe chép YouTube thì đụng trần `canAddCustomLesson` (`5 bài`), mở `CustomExamBuilderPanel` bấm `20 câu` cũng bị khóa với toast đỏ → lên `/bang-gia` → chuyển toggle sang `Gia Sư Pro · 1 tháng` (59.000đ) → đọc mục FAQ hoàn tiền 7 ngày → bấm `Mua Gia Sư Pro (VietQR)` trên laptop → mở MoMo trên Oppo Reno6 quét mã QR → **Quyết định: Mua `Gia Sư Pro 59k/tháng`** để dùng thử 1 tháng.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Nút gạt chuyển đổi `1 tháng` ↔ `3 tháng` trên `/bang-gia` mượt, giá nhảy rõ ràng; (2) Có gói 59k/tháng không ép mua cả năm nên sinh viên dễ mạnh dạn trải nghiệm; (3) Thanh toán VietQR hỗ trợ luôn ví MoMo rất tiện.
   - **Câu nói cửa miệng/cảm xúc thật:** *"59k bằng hai ly trà sữa thôi, thử 1 tháng coi Cô My giảng với kho đề 600–700 ổn không rồi tháng sau mới dám tính mua 3 tháng."*
   - **Đánh giá:** Điểm hài lòng **7.8/10** · Xác suất quay lại **82%** · Xác suất trả tiền **75%** (Chọn **Gia Sư Pro 59k/tháng**).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Thanh thông báo chạm trần trong `DictationView` (`5 bài Nghe chép riêng`) và `CustomExamBuilderPanel` (`20–30 câu`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi bấm nút bị khóa (`20 câu` hoặc tạo bài nghe thứ 6), app chỉ hiện một toast đỏ biến mất sau vài giây mà không có nút bấm `Mở gói ngay`, người dùng phải tự đi tìm nút mở tài khoản rồi mới tìm được chỗ mua gói.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thay toast đỏ đơn thuần bằng một thanh/modal gợi ý ngắn ngay tại điểm khóa (Contextual Paywall) có nút **"Mở khóa ngay từ 59k"** mở thẳng `BillingCheckoutModal`. Đo lường: tăng CTR từ điểm khóa Dictation & Đi chợ vào checkout thêm ≥ 30%.
   2. **Vị trí/Tính năng cụ thể:** Trang `/bang-gia` — khu vực tạo niềm tin thương hiệu.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hoàn toàn không có đánh giá/phản hồi từ sinh viên thật, không có ảnh chụp thực tế giao diện Cô My giải thích hay mẫu âm thanh nghe thử giọng `Aoede` vs `Hoài My` nên người mua lần đầu phải "mua tù mù" phần quyền lợi `200 giọng Aoede + 400 Hoài My`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm khối **"Nghe thử 10 giây giọng Cô My (Aoede vs Hoài My)"** và 3–4 nhận xét có xác thực (trường ĐH, điểm đầu vào → đầu ra) ngay trên `/bang-gia`. Đo lường: tăng tỷ lệ chuyển đổi từ `/bang-gia` sang mở checkout thêm ≥ 15%.
   3. **Vị trí/Tính năng cụ thể:** Modal `BillingCheckoutModal` — hỗ trợ ví điện tử (MoMo, ZaloPay).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dòng mô tả chỉ ghi chung chung `Thanh toán an toàn qua cổng PayOS`, không có biểu tượng/chú thích rõ ràng `"Hỗ trợ mọi app Ngân hàng & Ví MoMo / ZaloPay (quét VietQR)"` nên nhiều bạn dùng MoMo tưởng chỉ ngân hàng mới chuyển được.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm hàng logo nhỏ + dòng chú thích rõ *"Quét được bằng 40+ app Ngân hàng, MoMo, ZaloPay, Viettel Money"* ngay dưới mã VietQR. Đo lường: giảm tỷ lệ thoát tại bước QR của người dùng ví điện tử xuống < 15%.
   4. **Vị trí/Tính năng cụ thể:** Chính sách cộng dồn và nhắc gia hạn sau 30 ngày dùng `pro_month`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong `AccountProfileModal` chỉ ghi `Hạn sử dụng: DD/MM/YYYY`, không giải thích rõ rằng khi hết hạn gói Pro thì 300 từ vựng FSRS và 10 bài nghe chép đã tạo có bị xóa mất hay chỉ khóa thêm mới. Sinh viên cực sợ hết hạn 1 tháng là mất sạch dữ liệu học.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm dòng cam kết rõ ngay trong `BillingCheckoutModal` & `AccountProfileModal`: *"Hết hạn gói không bao giờ xóa từ vựng, lịch sử đề hay bài nghe đã lưu — bạn luôn xem và ôn lại bình thường"*. Đo lường: tăng tỷ lệ mua gói 1 tháng thử nghiệm thêm ≥ 12%.
   5. **Vị trí/Tính năng cụ thể:** Nút `Gia Sư Pro · 3 tháng (Tiết kiệm 16%)` trên `/bang-gia`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Chỉ ghi `Tiết kiệm 16%` mà không ghi rõ số tiền tiết kiệm cụ thể là bao nhiêu (`Tiết kiệm 28.000đ`), con số phần trăm khá trừu tượng với sinh viên quen tính tiền chẵn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ghi rõ `"Tiết kiệm 28.000đ (chỉ ~49.600đ/tháng)"` ngay trên thẻ gói 3 tháng để giá trị kinh tế hiện ra trực diện. Đo lường: tăng tỷ lệ chọn `pro_quarter` thay vì `pro_month` thêm ≥ 10%.

---

### U125 — Võ Quốc Bảo (Sinh viên Cần Thơ, cảnh giác cực cao với lừa đảo online)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U125` — Sinh viên cân nhắc mua gói (rất sợ lừa đảo qua mạng, cần bằng chứng pháp lý rõ ràng).
   - **Trình độ & Ngân sách học/tháng:** Năm 4 Thủy sản, ĐH Cần Thơ (quê An Giang); TOEIC ~420, cần 450–500 để ra trường; trợ cấp gia đình 2,4 triệu/tháng, chi 149k là khoản tiền lớn bằng gần 1 tuần tiền ăn.
   - **Thiết bị & Bối cảnh thật:** Samsung Galaxy A24 (Chrome, mạng 4G VinaPhone ở ký túc xá); dùng Agribank Plus.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Từng chứng kiến bạn cùng phòng bị lừa chuyển khoản mua khóa học TOEIC trên Facebook rồi bị block, nên trước khi chuyển bất kỳ đồng nào đều soi cực kỹ địa chỉ công ty, số hotline và tài khoản ngân hàng nhận tiền.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Học thử bộ `450–550 · Bộ 1`, thấy dễ hiểu nên mở `/bang-gia` → bấm vào `/chinh-sach-hoan-tien` và `/dieu-khoan` để kiểm tra đơn vị vận hành → đọc thấy mục *"Thông tin chủ thể vận hành (Nghị định 52/2013/NĐ-CP)"* chỉ ghi `Nhóm Phát Triển & Vận Hành Nền Tảng Giáo Dục WordNest Việt Nam`, địa chỉ chỉ ghi `Quận 1, Thành phố Hồ Chí Minh, Việt Nam` (không số nhà, không tên đường, không mã số thuế), mục `Kênh hỗ trợ` không có số điện thoại hay Zalo mà lặp lại email `support@wordnest.vn` → mở thử `BillingCheckoutModal` tạo mã QR lại không thấy tên chủ tài khoản/ngân hàng nhận tiền → nghi ngại web ảo nên tắt luôn → **Quyết định: Chưa mua (rớt hoàn toàn vì mất niềm tin thương hiệu)**.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Giao diện chữ to rõ, không quảng cáo rác nhấp nháy kiểu web lậu; (2) Cho làm trọn vẹn bộ đề 450–550 mẫu miễn phí không bắt nạp tiền ngay; (3) Có viết riêng trang chính sách hoàn tiền và bảo mật khá chỉn chu.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Ghi địa chỉ có mỗi 'Quận 1, TP.HCM', không số nhà, không số điện thoại, không Zalo, chuyển tiền mà không biết tên ai nhận, lỡ lỗi thì biết tìm ai mà đòi lại 149 ngàn?"*
   - **Đánh giá:** Điểm hài lòng **6.0/10** · Xác suất quay lại **60%** · Xác suất trả tiền **20%** (Chưa mua vì thiếu minh bạch pháp lý và kênh hỗ trợ trực tiếp).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Khối `Thông tin chủ thể vận hành` ở `/chinh-sach-hoan-tien`, `/dieu-khoan` và `MarketingFooter` (`src/lib/app-config.ts`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Thông tin mặc định ghi quá chung chung (`Nhóm Phát Triển...`, `Quận 1, TP.HCM`), không có tên hộ kinh doanh/công ty, mã số thuế, địa chỉ cụ thể hay số điện thoại/Zalo OA hỗ trợ — tạo cảm giác "dự án ẩn danh", kích hoạt ngay cảnh giác lừa đảo ở sinh viên tỉnh lẻ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Công khai tên chủ thể pháp lý/Hộ kinh doanh (hoặc tên thật Founder có xác thực), mã số thuế/đăng ký kinh doanh, địa chỉ văn phòng rõ ràng và nút **Chat Zalo OA / Hotline hỗ trợ (08:00–21:00)** ở footer và mọi trang thanh toán. Đo lường: giảm ≥ 40% tỷ lệ thoát sau khi đọc `/chinh-sach-hoan-tien` và `/dieu-khoan`.
   2. **Vị trí/Tính năng cụ thể:** Khối hỗ trợ khi gặp sự cố chuyển khoản trong `BillingCheckoutModal` bước 2.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đang mở mã QR mà sinh viên lo lắng *"chuyển xong lỡ không lên gói thì liên hệ ai ngay lúc này?"*, trong toàn bộ `BillingCheckoutModal` không hề hiển thị email hỗ trợ, Zalo hay đường dẫn `/chinh-sach-hoan-tien`!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đặt 1 dòng hỗ trợ trực tiếp ngay dưới khung QR: *"Cần hỗ trợ kích hoạt tức thì? Nhắn Zalo OA WordNest hoặc gửi biên lai về support@wordnest.vn (phản hồi < 15 phút)"* kèm nút mở nhanh chính sách hoàn tiền. Đo lường: tăng tỷ lệ bấm hoàn tất thanh toán ở người dùng lần đầu thêm ≥ 20%.
   3. **Vị trí/Tính năng cụ thể:** Trải nghiệm thanh toán bằng Agribank trên 1 điện thoại tại `BillingCheckoutModal`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** App Agribank Plus yêu cầu quét ảnh QR từ thư viện hoặc nhập số tài khoản + tên ngân hàng; màn hình QR hiện tại không có nút tải ảnh QR và không hiển thị `bankInfo` nên người dùng Agribank trên 1 điện thoại hoàn toàn bế tắc.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung nút **"Lưu ảnh VietQR"** và bảng thông tin tài khoản thụ hưởng đầy đủ (`Ngân hàng`, `Số tài khoản`, `Chủ tài khoản`, `Số tiền`, `Nội dung CK`) kèm nút copy 1 chạm từng dòng. Đo lường: tỷ lệ hoàn tất thanh toán thành công từ nhóm ngân hàng quốc doanh (Agribank, BIDV, VCB, VietinBank) trên Mobile đạt ≥ 70%.
   4. **Vị trí/Tính năng cụ thể:** Gói cước đầu vào trên `/bang-gia` cho sinh viên sợ rủi ro.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên ngân sách eo hẹp (2,4tr/tháng) chỉ dám bỏ 15k–25k để thử niềm tin lần đầu trước khi bỏ 149k, nhưng gói nhỏ nhất hiện là `59k/tháng`. (Thực tế hệ thống có SKU `pro_test_2k` chỉ dành nội bộ admin).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thiết kế **Gói Dùng Thử Tuần Đầu (19.000đ / 7 ngày Gia Sư Pro — chỉ áp dụng 1 lần/tài khoản)** hoặc ưu đãi tháng đầu 29k cho tân sinh viên để phá vỡ rào cản niềm tin ban đầu. Đo lường: ≥ 30% người dùng mua gói 7 ngày chuyển đổi tiếp lên gói tháng/quý/năm.
   5. **Vị trí/Tính năng cụ thể:** Quy trình đối soát chuyển nhầm nội dung trên `/chinh-sach-hoan-tien`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Cam kết *"bật gói thủ công trong tối đa 12 giờ làm việc"* qua email khiến người dùng thấy quá lâu và mù mờ; họ sợ chuyển nhầm 1 ký tự là ngồi chờ cả ngày không biết tiền còn hay mất.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm form **"Báo đã chuyển khoản / Tải ảnh biên lai"** ngay trong `BillingCheckoutModal` (hiện ra sau 60 giây chờ QR) để tự động gửi mã đơn + ảnh biên lai về hệ thống quản trị và báo mã tiếp nhận tức thì. Đo lường: giảm 50% thời gian xử lý sự cố chuyển khoản và tăng điểm tin cậy thanh toán lên ≥ 8.5/10.

---

### U126 — Đặng Thùy Linh (Sinh viên năm 4 thi gấp trong 25 ngày, cần chạy nước rút)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U126` — Sinh viên cân nhắc mua gói (thi gấp trong 25 ngày, sẵn sàng trả tiền để tiết kiệm thời gian).
   - **Trình độ & Ngân sách học/tháng:** Năm 4 Marketing, ĐH Thương mại Hà Nội; TOEIC hiện tại ~530, còn đúng 25 ngày tới lịch thi IIG cần đạt 600+ để kịp xét tốt nghiệp đợt 1; có tiền làm thực tập 4,5 triệu/tháng.
   - **Thiết bị & Bối cảnh thật:** Laptop Asus ZenBook + iPhone 13 (WiFi chung cư mini Mỹ Đình); dùng BIDV SmartBanking.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Không cần gói 1 năm hay 3 tháng vì 25 ngày nữa thi xong là nghỉ, chỉ cần đúng 1 tháng mở full đề `600–700` và có Cô My giải đáp tức thì mọi câu sai.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Đụng khóa khi bấm vào `WordNest TOEIC 600–700 · Bộ 1` trên `ExamView` → bấm link sang `/bang-gia` → thấy mặc định đang bật `Gia Sư Pro · 3 tháng (149k)` → gạt sang `Gia Sư Pro · 1 tháng (59k)` → bấm `Mua Gia Sư Pro (VietQR)` → mở `BillingCheckoutModal` thấy đúng SKU `pro_month` 59.000đ → quét bằng BIDV trên iPhone, sau 8 giây thấy modal chuyển xanh kích hoạt thành công → **Quyết định: Mua `Gia Sư Pro 59k/tháng`**.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Thanh toán 59k quét QR mất chưa tới 10 giây là mở khóa ngay 5 bộ đề + 600 lượt Cô My, kịp ôn ngay trong đêm; (2) Có lộ trình 6 tuần và bảng dự báo điểm 990 + điểm yếu 7 Part giúp tập trung đúng chỗ yếu; (3) Không phải ngồi mò lấy API key phức tạp.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Còn 25 ngày nữa thi mà 59k được hẳn 600 lượt hỏi Cô My với 2 bộ đề 600–700 có giải chi tiết, rẻ hơn đi học gia sư 1 buổi tận mấy lần!"*
   - **Đánh giá:** Điểm hài lòng **8.2/10** · Xác suất quay lại **90%** · Xác suất trả tiền **88%** (Chọn **Gia Sư Pro 59k/tháng**).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Trạng thái sau khi kích hoạt gói thành công (`billing-success-state`) trong `BillingCheckoutModal`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi mua từ `/bang-gia`, màn chúc mừng chỉ có nút `Vào bàn học ngay →` dẫn về `/` (tab `Hôm nay`), không tự đưa quay lại đúng bộ đề `600–700 · Bộ 1` mà người dùng vừa bấm mở bị khóa lúc trước.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lưu `returnExamId` / `returnTab` khi nhảy sang thanh toán để nút trên màn hình thành công hiện trực tiếp **"Mở ngay WordNest TOEIC 600–700 · Bộ 1 →"**. Đo lường: tăng tỷ lệ bắt đầu làm bài thi đầu tiên trong vòng 2 phút sau khi trả tiền lên ≥ 80%.
   2. **Vị trí/Tính năng cụ thể:** Bộ đếm hạn mức `200 lượt giọng Aoede` trong `AccountProfileModal` và `TutorDrawerPanel`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong phòng thi (`TutorDrawerPanel`), khi hỏi Cô My liên tục để chữa nhanh 100 câu trong giai đoạn chạy nước rút, người dùng không thấy còn lại bao nhiêu lượt tổng (`X/600`) và bao nhiêu lượt giọng Aoede (`Y/200`) ngay trong khung chat mà phải tắt ra mở `AccountProfileModal`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị badge siêu gọn ở header `TutorDrawerPanel` (VD: `Còn 582 lượt · 182 Aoede`) để học viên chủ động phân bổ lượt hỏi trong 25 ngày chạy nước rút. Đo lường: tăng mức độ hài lòng về tính minh bạch quota lên ≥ 9/10.
   3. **Vị trí/Tính năng cụ thể:** Bảng so sánh 4 cột trên `/bang-gia` & thẻ `Gia Sư Pro` về tính năng phân tích 7 Part TOEIC.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Thẻ `Gia Sư Pro` quảng bá *"Báo cáo điểm yếu 7 Part TOEIC & Dự báo điểm 990"* là điểm nổi bật để xuống tiền, nhưng khi mua xong bấm vào Part yếu (VD Part 3) trên `ProgressView`, app chỉ đá sang tab Luyện đề kèm toast bảo tự chọn đề chứ không mở thẳng bài luyện riêng Part 3.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nối nút luyện Part yếu ở `ProgressView` thẳng vào chế độ làm riêng từng Part của đề hoặc lắp nhanh 15 câu Part đó trong `CustomExamBuilderPanel`. Đo lường: tăng tỷ lệ hoàn thành bài luyện khắc phục điểm yếu sau khi mua Pro thêm ≥ 40%.
   4. **Vị trí/Tính năng cụ thể:** Độ dài đề `WordNest TOEIC 600–700 · Bộ 2` so với `Bộ 1`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi bỏ tiền mua gói để cày hai bộ `600–700`, sang `Bộ 2` thì Part 7 dài vọt lên 4.304 từ (dài hơn cả bộ 750–850 và 850–990), khiến người thi gấp bị sốc thời gian và lo lắng chất lượng phân chuẩn độ khó chưa đồng đều.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn nhãn rõ số từ/độ nặng đọc hiểu trên thẻ đề hoặc cân chỉnh lại độ dài Part 7 của `600–700 · Bộ 2` về mức ~3.500–3.650 từ chuẩn khung 600–700. Đo lường: giảm chênh lệch thời gian hoàn thành RC giữa Bộ 1 và Bộ 2 mức 600–700 xuống < 5 phút.
   5. **Vị trí/Tính năng cụ thể:** Gợi ý gói trên `/bang-gia` theo thời gian còn lại tới ngày thi.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người thi gấp trong 3–4 tuần vào `/bang-gia` thấy app mặc định chọn sẵn gói 3 tháng (149k) dễ gây cảm giác đang bị "ép bán gói dài hơn nhu cầu".
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm dòng gợi ý chọn nhanh 1 chạm trên `/bang-gia`: *"Thi trong < 30 ngày? Chọn Pro 1 tháng (59k) · Ôn 2–3 tháng? Chọn Pro 3 tháng (149k) · Tự cày dài hạn? Chọn Tự Học (149k/năm)"*. Đo lường: rút ngắn thời gian ra quyết định trên `/bang-gia` xuống < 90 giây.

---

### U127 — Bùi Đức Anh (Sinh viên muốn góp tiền 3 bạn cùng phòng mua chung, đụng luật 2 thiết bị)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U127` — Sinh viên cân nhắc mua gói (thích mua chung chia tiền với bạn cùng phòng).
   - **Trình độ & Ngân sách học/tháng:** Năm 3 Điện tử, ĐH Hàng hải Việt Nam (Hải Phòng); TOEIC ~480; 3 bạn cùng phòng trọ mỗi đứa chỉ muốn góp 50k để mua chung 1 tài khoản `Gia Sư Pro 3 tháng (149k)`.
   - **Thiết bị & Bối cảnh thật:** Laptop Lenovo IdeaPad + Xiaomi Poco X5; dùng VietinBank iPay.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Quen thói quen sinh viên mua chung tài khoản Netflix/Spotify/Quizlet 3–4 người chia đều cho rẻ; cần biết app có cho 3 đứa dùng chung không.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Rủ 2 bạn cùng phòng đăng nhập thử cùng 1 tài khoản Free để test trước khi góp tiền mua `Pro 149k/3 tháng` → bạn thứ 3 vừa đăng nhập vào thì máy của Đức Anh ở phòng bị tự động đăng xuất ngay lập tức → vào `/dieu-khoan` đọc mục 1 thấy ghi rõ *"đăng nhập đồng thời tối đa trên 2 thiết bị... Khi đăng nhập thiết bị thứ 3, thiết bị cũ nhất sẽ tự động đăng xuất"* → thấy kể cả 2 đứa dùng chung (2 laptop + 2 điện thoại = 4 thiết bị) cũng sẽ đá văng nhau liên tục và làm loạn hết sổ từ FSRS + điểm tiến độ → **Quyết định: Chưa mua (cả 3 bạn hủy kèo góp tiền)**.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Điều khoản giới hạn 2 thiết bị viết thẳng thắn, công khai ngay trên bảng giá và `/dieu-khoan` chứ không giấu rồi khóa nick bất ngờ; (2) Có bảng quản lý thiết bị rõ ràng trong `AccountProfileModal`; (3) Gói CLB 39k/HV/tháng giá rất mềm nếu gom đủ người.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Phòng có 3 thằng định hùn mỗi đứa 50k mua gói 3 tháng mà nó khóa cứng 2 thiết bị, mới đăng nhập đứa thứ 3 đã đá văng ra, còn gói CLB thì đòi tận 20 người kiếm đâu ra!"*
   - **Đánh giá:** Điểm hài lòng **6.2/10** · Xác suất quay lại **65%** · Xác suất trả tiền **25%** (Chưa mua vì không có gói nhóm nhỏ 2–5 người).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Danh mục gói cước trong `src/lib/billing-catalog.ts` và `/bang-gia`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khoảng trống quá lớn giữa gói cá nhân (1 người: 59k/tháng hoặc 149k/3 tháng) và gói CLB (tối thiểu 20 người: 39k/HV/tháng). Nhóm bạn cùng phòng 2–5 sinh viên muốn mua hợp pháp để mỗi đứa có tiến độ FSRS & sổ lỗi riêng hoàn toàn không có lựa chọn phù hợp nên mới tìm cách share lậu rồi bỏ đi.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung **Gói Nhóm Bạn (Combo 3 tài khoản riêng biệt · 129k/tháng hoặc 349k/3 tháng — chỉ ~38k/người/tháng)** cấp 3 mã kích hoạt riêng ngay sau 1 lần quét VietQR. Đo lường: chuyển hóa ≥ 30% nhóm có ý định share tài khoản thành doanh thu hợp pháp và tăng hệ số viral (K-factor) thêm ≥ 0.25.
   2. **Vị trí/Tính năng cụ thể:** Thông báo khi bị đá phiên do vượt quá 2 thiết bị (`maxActiveDevices: 2`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi thiết bị thứ 3 đăng nhập làm thiết bị thứ nhất bị đăng xuất, màn hình bị văng về `LoginGate` không giải thích rõ là do thiết bị nào (tên máy/trình duyệt/giờ nào) vừa đẩy phiên ra, khiến người dùng tưởng app bị lỗi mất phiên hoặc bị hack nick.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị banner rõ ràng tại `LoginGate`: *"Phiên trên máy này đã tự đăng xuất vì tài khoản vừa đăng nhập trên thiết bị thứ 3 (VD: Chrome · Windows lúc 21:15). Mỗi tài khoản hỗ trợ tối đa 2 thiết bị đồng thời"*. Đo lường: giảm ≥ 70% báo lỗi nhầm "app tự văng tài khoản".
   3. **Vị trí/Tính năng cụ thể:** Quyền lợi giới thiệu bạn bè (Referral) trên `AccountProfileModal` và `/bang-gia`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên nhạy cảm giá rất sẵn lòng rủ bạn cùng phòng tạo tài khoản riêng nếu cả hai cùng được lợi, nhưng hiện app không có bất kỳ cơ chế mã giới thiệu (VD: rủ 1 bạn mua gói, cả hai được tặng thêm 15 ngày hoặc giảm 20%) nào.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm mục **"Mời bạn cùng học — Giảm ngay 20% cho cả hai"** trong `AccountProfileModal` tự sinh mã giảm giá cá nhân gắn thẳng vào hệ thống coupon sẵn có. Đo lường: ≥ 15% đơn hàng mới đến từ mã giới thiệu sinh viên.
   4. **Vị trí/Tính năng cụ thể:** Bảng giá gói `Lớp Học & CLB` trên `/bang-gia`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ghi cứng `Từ 20 thành viên` mà không có bậc nhỏ hơn (như nhóm 5–10 bạn cùng lớp tín chỉ), khiến sinh viên muốn gom nhóm nhỏ lập tức bỏ qua thẻ thứ 4.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chia 2 bậc linh hoạt trên thẻ nhóm: *Nhóm học 5–19 bạn (45k/HV/tháng)* và *CLB/Lớp ≥ 20 bạn (39k/HV/tháng)*. Đo lường: tăng số lượng đơn nhóm nhỏ lên gấp 3 lần so với ngưỡng cứng 20 người.
   5. **Vị trí/Tính năng cụ thể:** Thông báo trên `AccountProfileModal` mục `Thiết bị đang đăng nhập`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Chỉ giải thích ngắn *"đăng nhập đồng thời tối đa 2 thiết bị để bảo vệ tiến độ học"*, chưa nói rõ hậu quả sư phạm nếu 2 người dùng chung 1 nick (lịch ôn FSRS bị sai nhịp trí nhớ cá nhân, điểm dự báo 7 Part bị nhiễu).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm dòng chú thích ngắn thân thiện về lý do sư phạm + gợi ý link mua gói nhóm giá rẻ để mỗi người có lịch FSRS và chứng nhận điểm riêng. Đo lường: giảm tỷ lệ dùng chung nick của các tài khoản trả phí xuống < 8%.

---

### U128 — Ngô Hải Yến (Thành viên CLB Tiếng Anh Ngoại thương, muốn gom mã nhóm 39k)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U128` — Sinh viên cân nhắc mua gói (thành viên tích cực CLB Tiếng Anh đại học).
   - **Trình độ & Ngân sách học/tháng:** Năm 2 Kinh tế Đối ngoại, ĐH Ngoại thương CS2 TP.HCM; TOEIC ~690, mục tiêu 850+; ngân sách 100k–150k/tháng nhưng ưu tiên mua theo quỹ CLB cho rẻ và có thẻ chứng nhận tên CLB.
   - **Thiết bị & Bối cảnh thật:** MacBook Air + iPhone 14; dùng VPBank NEO.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Thấy gói `Lớp Học & CLB · 39.000đ/HV/tháng` có tặng tài khoản cho BCN và Thẻ chứng nhận tên CLB nên muốn gửi báo giá cho Chủ nhiệm CLB duyệt gom 25 thành viên.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Lên `/bang-gia` đọc thẻ thứ 4 `Lớp Học & CLB` → bấm nút `Nhập mã kích hoạt CLB` → mở `BillingCheckoutModal` tab `Mã kích hoạt CLB` → chỉ thấy mỗi ô nhập mã có sẵn (`Ví dụ: CLB-BK-2026-01`), hoàn toàn KHÔNG có nút đăng ký mua gói CLB, không có bảng tính giá tự động theo số lượng thành viên, cũng không có file PDF hồ sơ đề xuất để gửi BCN → phải đóng modal quay lại đọc phần FAQ cuối trang mới thấy mỗi địa chỉ email `support@wordnest.vn` → **Quyết định: Chờ hỏi BCN & liên hệ mã CLB `39k/HV/tháng`**.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Mức giá 39k/HV/tháng cho full quyền lợi Gia Sư Pro + 600 lượt Cô My cực kỳ cạnh tranh với CLB sinh viên; (2) Tặng tài khoản cho BCN & Thẻ chứng nhận HD có tên CLB là điểm cộng lớn để chạy chiến dịch "30 ngày cày TOEIC" trong CLB; (3) Có chế độ thi thử Mock và báo cáo 7 Part dễ làm hoạt động thi thử đầu kỳ.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Bấm vào nút ở cột CLB cứ tưởng ra form đăng ký nhóm hay bảng báo giá, ai dè nó hiện mỗi ô nhập mã — mình đã mua đâu mà có mã!"*
   - **Đánh giá:** Điểm hài lòng **8.0/10** · Xác suất quay lại **85%** · Xác suất trả tiền **70%** (Chọn **Gói CLB 39k/HV/tháng** nếu chốt được với BCN).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Thẻ `Lớp Học & CLB` trên `/bang-gia` (`PricingInteractive.tsx`) và tab `Mã kích hoạt CLB` trong `BillingCheckoutModal`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nút CTA duy nhất của thẻ CLB là `Nhập mã kích hoạt CLB`, phục vụ người *đã có mã* chứ không phục vụ người *muốn đăng ký mua cho CLB*. Trong tab `Mã kích hoạt CLB` cũng không có bất kỳ nút liên hệ/yêu cầu báo giá nào.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm ngay bên dưới form nhập mã trong tab CLB một khung **"CLB bạn chưa có mã? Nhận báo giá & cấp mã thử miễn phí cho BCN"** mở form điền tên CLB, trường ĐH, số thành viên, SĐT/Zalo. Đo lường: tăng số lượng lead CLB/lớp học hợp lệ lên ≥ 10 yêu cầu/tháng.
   2. **Vị trí/Tính năng cụ thể:** Quy trình xem trước quyền lợi `Thẻ chứng nhận tên CLB` trên `/bang-gia`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ghi tính năng *"Thẻ chứng nhận tên CLB"* nhưng không có ảnh mẫu trực quan nào nên Hải Yến không có gì chụp gửi vào nhóm Messenger của Ban Chủ Nhiệm để thuyết phục duyệt chi.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị ảnh mẫu `ShareableResultCard` có gắn huy hiệu tên CLB + nút **"Tải 1 trang PDF Giới thiệu & Báo giá gói CLB"** ngay dưới thẻ `Lớp Học & CLB`. Đo lường: tăng tỷ lệ chốt đơn CLB sau khi xem `/bang-gia` thêm ≥ 25%.
   3. **Vị trí/Tính năng cụ thể:** Công cụ tính chi phí gói nhóm trên `/bang-gia`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Chỉ ghi `39.000đ / học viên / tháng (Từ 20 thành viên)`, không rõ nếu CLB đăng ký gói 3 tháng cho 25 bạn thì tổng tiền bao nhiêu, có được giảm thêm so với 1 tháng hay không, và được miễn phí tối đa mấy suất cho BCN.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm thanh trượt tính giá nhanh (chọn số HV `20–200` × `1 hoặc 3 tháng`) hiển thị ngay tổng chi phí, số suất BCN tặng miễn phí (VD: tặng 1 suất BCN/10 HV) và mức tiết kiệm. Đo lường: giảm ≥ 60% email hỏi lại bảng giá chi tiết từ CLB.
   4. **Vị trí/Tính năng cụ thể:** Quy định xuất biên lai / chứng từ cho quỹ CLB tại `BillingCheckoutModal` và `/chinh-sach-hoan-tien`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** CLB sinh viên hoặc Đoàn trường khi chi quỹ tập thể (từ 780k trở lên cho 20 bạn) bắt buộc phải có biên lai/xác nhận thanh toán tập thể mang tên CLB để thủ quỹ đối chiếu; hiện hệ thống chỉ gửi biên lai cá nhân qua email.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung tùy chọn xuất **Biên lai xác nhận thanh toán tập thể (PDF)** có ghi rõ Tên CLB, Số lượng mã kích hoạt, Thời hạn và Đơn vị phát hành. Đo lường: 100% CLB đại học thanh toán được bằng quỹ CLB mà không vướng thủ tục giải trình.
   5. **Vị trí/Tính năng cụ thể:** Tách bạch giữa người mua lẻ muốn thử trước và việc nâng lên gói CLB trong `payos.server.ts`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hải Yến muốn tự mua trước 1 tháng Pro (59k) để test kỹ rồi 2 tuần sau nhập mã CLB cho cả nhóm, nhưng không rõ nhập mã CLB có cộng nối tiếp vào số ngày Pro hiện có hay bị ghi đè mất 2 tuần đã tự mua.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép cộng nối tiếp ngày giữa `pro` và `club` (vì cùng quyền lợi 600 lượt Cô My) và ghi rõ dòng cam kết *"Không mất ngày cũ khi nâng từ Pro cá nhân sang mã CLB"* ngay trong tab `Mã kích hoạt CLB`. Đo lường: tăng tỷ lệ thành viên CLB tự mua trải nghiệm trước thêm ≥ 20%.

---

### U129 — Huỳnh Tấn Phát (Sinh viên từng bị app nước ngoài trừ tiền ngầm, cực thích VietQR)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U129` — Sinh viên cân nhắc mua gói (từng bị ám ảnh auto-renew ở app nước ngoài).
   - **Trình độ & Ngân sách học/tháng:** Năm 4 Tự động hóa, ĐH Công nghiệp TP.HCM (IUH); TOEIC ~490, cần 550 ra trường; làm phụ quán net cuối tuần 2 triệu/tháng + trợ cấp 2 triệu.
   - **Thiết bị & Bối cảnh thật:** Laptop HP cũ + Samsung Galaxy S20 FE; thẻ Sacombank Pay (đã khóa thanh toán quốc tế sau lần mất tiền oan).
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Năm ngoái tải 1 app học tiếng Anh nước ngoài bấm "Dùng thử 7 ngày miễn phí", quên hủy bị trừ thẳng 1.199.000đ trong thẻ Visa ảo nên từ đó thề không bao giờ nhập số thẻ vào bất kỳ app nào.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Thấy WordNest đăng ký bằng email không đòi thẻ → làm hết `450–550 · Bộ 1` và hỏi 3 lượt Cô My rất ưng → mở `/bang-gia` → đọc ngay dòng `0đ phí ẩn · Không tự động trừ tiền gia hạn lén` trên `/chinh-sach-hoan-tien` và `không tự động gia hạn trừ tiền ngầm` trong FAQ `/bang-gia` → mở `BillingCheckoutModal` chọn `Gia Sư Pro · 1 tháng (59.000đ)` → mở Sacombank quét mã VietQR trên màn hình laptop → kích hoạt sau 7 giây → **Quyết định: Mua `Gia Sư Pro 59k/tháng`**.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Thanh toán bằng chuyển khoản VietQR một lần — tuyệt đối không đòi số thẻ Visa/Mastercard và không bao giờ tự động gia hạn; (2) Kích hoạt cực nhanh sau vài giây, có email biên lai ngay; (3) Cô My giải thích bằng tiếng Việt đời thường, nghe phát hiểu ngay bẫy câu Part 5.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Cứ VietQR chuyển đứt từng tháng, hết thì thôi không trừ tiền lén như mấy app Tây là mình ưng cái bụng liền, xuống 59k không cần suy nghĩ nhiều!"*
   - **Đánh giá:** Điểm hài lòng **8.3/10** · Xác suất quay lại **86%** · Xác suất trả tiền **82%** (Chọn **Gia Sư Pro 59k/tháng**).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Khối thẻ gói & đầu trang `/bang-gia` (`PricingInteractive.tsx`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Thông điệp cực mạnh *"Không lưu thẻ — Không tự động gia hạn trừ tiền ngầm"* hiện bị giấu khá sâu ở tận câu FAQ thứ 3 và trên trang `/chinh-sach-hoan-tien`, không được đưa lên làm cam kết nổi bật ngay bên cạnh nút `Mua Gia Sư Pro (VietQR)` trong `BillingCheckoutModal`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đưa badge **"Chuyển khoản 1 lần · Tuyệt đối không tự gia hạn trừ tiền"** ngay dưới nút `Tạo mã VietQR thanh toán ngay` trong `BillingCheckoutModal` và ngay dưới tiêu đề `/bang-gia`. Đo lường: tăng tỷ lệ bấm tạo mã QR từ trang `/bang-gia` thêm ≥ 15%.
   2. **Vị trí/Tính năng cụ thể:** Trạng thái `Hạn sử dụng` trong `AccountProfileModal` và nhắc nhở trước khi hết gói.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Vì app không tự động gia hạn, người dùng muốn biết trước 3 ngày sắp hết hạn để chủ động gia hạn cộng nối ngày, nhưng hiện chưa thấy cấu hình nhắc hết hạn hay hiển thị số ngày còn lại (`Còn 27 ngày`) mà chỉ ghi ngày hết hạn dạng `25/01/2027`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị đếm ngược `Còn XX ngày` cạnh ngày hết hạn trong `AccountProfileModal` và bật banner nhỏ dịu mắt khi còn ≤ 3 ngày (kèm nút gia hạn cộng nối ngày, khẳng định lại *không tự trừ tiền*). Đo lường: tăng tỷ lệ tự gia hạn tháng thứ 2 của gói `pro_month` lên ≥ 45%.
   3. **Vị trí/Tính năng cụ thể:** Màn hình bước 2 VietQR trong `BillingCheckoutModal`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Không có đồng hồ đếm ngược thời gian hiệu lực của mã QR (VD: hết hạn sau 15 phút), khiến người dùng nếu bị lag mạng ngân hàng hoặc đi lấy điện thoại mất 10 phút không biết mã QR trên màn hình còn dùng được hay đã hết hạn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm bộ đếm ngược rõ ràng (`Mã QR còn hiệu lực trong 14:32`) và nút `Tạo lại mã mới` khi hết giờ. Đo lường: giảm về 0% số đơn chuyển tiền vào mã QR đã hết hiệu lực.
   4. **Vị trí/Tính năng cụ thể:** Email biên lai & xác nhận đơn hàng sau khi thanh toán (`sendWordNestReceiptEmail`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ngay trên màn hình thành công `billing-success-state`, chỉ ghi chung chung đã kích hoạt gói chứ không hiển thị rõ ngày hết hạn mới (`Hiệu lực đến 25/01/2027`) và email nào vừa nhận biên lai để người dùng chụp lại làm bằng chứng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** In rõ bảng tóm tắt biên lai ngay trên `billing-success-state`: Mã đơn, Tên gói, Số tiền đã trả, Hiệu lực đến ngày, Email nhận biên lai. Đo lường: tăng điểm an tâm sau thanh toán lên ≥ 9/10.
   5. **Vị trí/Tính năng cụ thể:** Hộp chọn gói trong `BillingCheckoutModal` khi mở từ `AccountProfileModal`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đã mua xong `Gia Sư Pro 1 tháng`, nút trong `AccountProfileModal` vẫn ghi `Nâng cấp / Mã CLB` và khi bấm lại không hiện ghi chú *"Bạn đang dùng Gia Sư Pro (còn 29 ngày) — mua thêm sẽ tự động cộng nối tiếp ngày"*, dễ làm người dùng lo mua thêm bị mất ngày cũ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi tài khoản đang ở gói trả phí, đổi nhãn nút thành `Gia hạn / Đổi gói` và hiển thị 1 banner xanh trong `BillingCheckoutModal` xác nhận số ngày mới sẽ được cộng nối tiếp vào ngày hết hạn hiện tại. Đo lường: tăng tỷ lệ gia hạn sớm trước hạn thêm ≥ 20%.

---

### U130 — Nguyễn Phương Anh (Sinh viên NEU, khựng lại vì thấy form chờ mã Founders ở cuối `/bang-gia`)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U130` — Sinh viên cân nhắc mua gói (nhạy cảm khuyến mãi, chuyên săn voucher trước khi mua bất cứ thứ gì).
   - **Trình độ & Ngân sách học/tháng:** Năm 3 Tài chính - Ngân hàng, ĐH Kinh tế Quốc dân (NEU); TOEIC ~610, mục tiêu 750+; trợ cấp 3,2 triệu/tháng, ngân sách học 150k/tháng nhưng luôn có thói quen tìm mã giảm giá.
   - **Thiết bị & Bối cảnh thật:** Laptop ThinkPad cũ + iPhone XR; dùng TPBank.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Đã định xuống tiền mua `Gia Sư Pro 3 tháng (149k)`, nhưng cực ghét cảm giác mua xong nguyên giá rồi hôm sau mới biết có mã giảm 20–30%.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Trải nghiệm bản Free rất ổn → vào `/bang-gia` xem bảng 4 cột → thấy ô `2. Mã giảm giá (nếu có)` có gợi ý `Ví dụ: FOUNDER300` trong `BillingCheckoutModal` → đóng modal lại cuộn xuống cuối trang `/bang-gia` để tìm xem có mã giảm giá nào không → thấy ngay thẻ to đùng `EarlyBirdWaitlistCard`: *"Ưu đãi mở bán sớm · 300 suất Founders — Nhận mã giảm giá Founders & Lộ trình TOEIC 30 ngày miễn phí"* → lập tức điền email giữ suất rồi dừng không thanh toán nữa để chờ gửi mã về mail → **Quyết định: Chưa mua — đang chờ mã giảm giá Founders**.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Giao diện `/bang-gia` sạch sẽ, màu giấy ấm nhìn có thiện cảm giáo dục; (2) Có lộ trình 30 ngày tặng kèm và chương trình Founders cho sinh viên đăng ký sớm; (3) So sánh quyền lợi giữa 4 gói rõ ràng, không mập mờ.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Đang định quét 149k luôn rồi mà thấy ô nhập mã ghi 'FOUNDER300', kéo xuống dưới lại thấy form bảo điền email nhận mã giảm giá Founders, ngu gì mua giá gốc lúc này, cứ chờ mã gửi về mail đã!"*
   - **Đánh giá:** Điểm hài lòng **7.2/10** · Xác suất quay lại **78%** · Xác suất trả tiền **55%** (Hoãn mua để chờ mã giảm giá Founders).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Khối `EarlyBirdWaitlistCard` đặt ở cuối trang `/bang-gia` (`src/app/bang-gia/page.tsx` dòng 152).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Đặt form *"Điền email nhận mã giảm giá Founders"* ngay trên trang thanh toán đang mở bán trực tiếp tạo ra hiện tượng **tự ăn mòn chuyển đổi (self-cannibalization)** — khách hàng đã sẵn sàng trả tiền liền dừng lại điền email chờ mã, rồi nguội dần ý định mua sau vài ngày.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gỡ `EarlyBirdWaitlistCard` khỏi `/bang-gia` (chỉ giữ ở trang `/gioi-thieu` hoặc chỉ hiện dạng banner *"Áp dụng mã ưu đãi khai trương trực tiếp ngay lúc này"* với nút tự điền mã nếu thực sự đang có chương trình khuyến mãi). Đo lường: giảm ≥ 35% tỷ lệ bỏ giỏ hàng để điền waitlist trên `/bang-gia`.
   2. **Vị trí/Tính năng cụ thể:** Ô nhập mã giảm giá (`billing-coupon-input`) trong `BillingCheckoutModal`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện ô nhập mã mở to ngay giữa form bước 1 với placeholder cụ thể `Ví dụ: FOUNDER300` kích hoạt tâm lý "mình đang bị mua hớ nếu không có mã" ở sinh viên nhạy cảm giá.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thu gọn ô mã giảm giá thành link tinh tế `"Bạn có mã ưu đãi?"` (bấm vào mới xổ ô nhập) và bỏ tên mã cụ thể `FOUNDER300` khỏi placeholder; nếu đang chạy chương trình ưu đãi thật thì tự gắn chip chọn nhanh 1 chạm ngay trong modal. Đo lường: tăng tỷ lệ hoàn tất checkout tại bước 1 thêm ≥ 12%.
   3. **Vị trí/Tính năng cụ thể:** Thông báo sau khi gửi form `EarlyBirdWaitlistCard` (`waitlist-success`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi điền email xong chỉ hiện *"WordNest sẽ gửi mã ưu đãi Founders sớm nhất tới hộp thư của bạn"* mà không nói rõ bao lâu (5 phút hay 1 tuần), làm sinh viên phải mở Gmail F5 liên tục rồi mất kiên nhẫn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nếu còn giữ chương trình tặng lộ trình 30 ngày/ưu đãi, gửi email tự động tức thì trong < 60 giây kèm link tải PDF lộ trình và mã ưu đãi có hạn dùng 48 giờ để kéo ngược về thanh toán. Đo lường: tỷ lệ chuyển đổi từ email waitlist trong 48 giờ đạt ≥ 20%.
   4. **Vị trí/Tính năng cụ thể:** Chính sách ưu đãi sinh viên (Student Verification) trên `/bang-gia`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Tiêu đề trang `/bang-gia` ghi `Chi phí sinh viên`, nhưng thực tế không có bất kỳ ưu đãi riêng nào cho email đuôi `.edu.vn` hay xác thực sinh viên nên những bạn thích săn deal không cảm thấy mình có "đặc quyền sinh viên".
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung tự động giảm 10% (hoặc tặng thêm 15 ngày) khi đăng ký tài khoản bằng email sinh viên `.edu.vn` và hiển thị badge xanh *"Đã áp dụng ưu đãi sinh viên .edu.vn"* trong `BillingCheckoutModal`. Đo lường: tăng tỷ lệ mua gói từ sinh viên dùng email trường lên ≥ 25%.
   5. **Vị trí/Tính năng cụ thể:** Chế độ nhắc nhớ mã ưu đãi/giỏ hàng bị bỏ dở trên `/bang-gia`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi sinh viên đóng `BillingCheckoutModal` vì còn do dự giá, app không có bất kỳ gợi ý mềm nào (như *"Chưa chắc chắn? Bạn có thể thử gói Pro 1 tháng chỉ 59k trước"*), để khách rời đi luôn.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi người dùng mở xem `pro_quarter` (149k) rồi bấm đóng mà chưa tạo QR, hiển thị 1 dòng gợi ý nhẹ trong `AccountProfileModal` hoặc lần mở sau về lựa chọn `59k/tháng` hoặc `Tự Học ~12k/tháng`. Đo lường: kéo lại ≥ 10% người dùng đã từng mở modal nhưng chưa thanh toán.

---

### U131 — Đỗ Quang Huy (Sinh viên Logistics chạy ShopeeFood, so kè trực tiếp với web miễn phí & PDF lậu)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U131` — Sinh viên cân nhắc mua gói (thực dụng tối đa, so sánh thẳng với tài liệu miễn phí trên mạng).
   - **Trình độ & Ngân sách học/tháng:** Năm 4 Logistics, ĐH Giao thông Vận tải TP.HCM; TOEIC ~500, cần 550 ra trường; chạy ShopeeFood buổi tối kiếm 3,5 triệu/tháng lo trọ và ăn uống nên cực kỳ cân đo từng đồng.
   - **Thiết bị & Bối cảnh thật:** Vivo Y35 (4G Mobifone) + Laptop Dell cũ ở trọ Bình Thạnh; dùng MB Bank.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Đang có sẵn link Google Drive bộ đề ETS PDF + MP3 tải miễn phí từ hội nhóm Facebook và hay làm trên các web luyện đề miễn phí; tự hỏi *"mắc gì phải bỏ 149k chỉ để mở 5 bộ đề?"*.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Làm xong `WordNest TOEIC 450–550 · Bộ 1`, thấy đọc lời giải tới câu 16 bị khóa → sang `/bang-gia` xem 4 cột → thấy gói `Tự Học 149k/năm` mở `5 Bộ Đề Thực Chiến TOEIC (1.000 câu)` + `300+ câu Đi chợ` → thấy 5 bộ đề (= 5 test LC/RC) hơi ít so với 10–20 đề trên mấy web miễn phí/Drive lậu, lại đọc thử lời giải tĩnh các câu 1–15 thấy nhiều câu chỉ dài 2 dòng ngắn chứ chưa phân tích loại trừ từng đáp án A/B/C/D → bấm thoát không mở `BillingCheckoutModal` → **Quyết định: Chưa mua (quay lại dùng web miễn phí & PDF lậu)**.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Web không chèn quảng cáo pop-up cá độ/bán hàng rác như các trang luyện đề miễn phí; (2) Có nút loa nghe đúng mốc câu Listening và transcript rõ ràng; (3) Sổ từ vựng FSRS nối trực tiếp từ đề thi sang ôn flashcard tiện hơn làm PDF nhiều.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Trên mạng ETS free cả chục đề, bên này có 5 bộ đề mà lời giải mẫu 15 câu đầu mấy câu ngắn cụt lủn 2 dòng không phân tích câu sai thì bỏ 149k mình vẫn hơi tiếc tiền chạy cuốc xe."*
   - **Đánh giá:** Điểm hài lòng **6.3/10** · Xác suất quay lại **58%** · Xác suất trả tiền **22%** (Chưa mua vì cảm nhận giá trị/số lượng đề và độ sâu lời giải tĩnh chưa vượt trội hẳn nguồn miễn phí).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Trang `/bang-gia` — khối chứng minh giá trị khác biệt so với tài liệu PDF/web miễn phí.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trang bảng giá chỉ liệt kê khô khan *"5 Bộ Đề Thực Chiến (1.000 câu)"*, khiến sinh viên lấy số lượng đề (5 bộ) so ngang với kho đề lậu (20–30 bộ) mà không thấy hết giá trị cốt lõi (Audio 4 giọng US/UK/AU/CA căn mốc từng câu, 300+ câu Đi chợ tự lắp, FSRS v5 gắn đề, phân tích 7 Part, không quảng cáo).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm bảng so sánh ngắn 5 dòng **"Vì sao 149k/năm tiết kiệm hơn tự cày PDF/web miễn phí?"** (so sánh thời gian tra từ, cắt audio, chữa bẫy, ghi nhớ FSRS và cam kết bổ sung đề OTA miễn phí không tăng giá). Đo lường: tăng tỷ lệ chuyển đổi của nhóm từng dùng web miễn phí thêm ≥ 15%.
   2. **Vị trí/Tính năng cụ thể:** Chất lượng lời giải tĩnh 15 câu đầu miễn phí (`src/server-data/exam-explanations/` & `QuickExplanationCard`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Vì gói Free chỉ mở 15 câu đầu làm "mẫu chào hàng", nhưng 61,4% lời giải tĩnh toàn kho chỉ dài ~110–150 ký tự và chưa giải thích vì sao các đáp án nhiễu A/B/C/D sai — khiến người dùng đánh giá thấp giá trị của "100% lời giải chi tiết 200/200 câu" ở gói trả phí.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nâng cấp 100% lời giải tĩnh (ưu tiên trước hết 30 câu đầu mỗi đề và toàn bộ Part 5–6–7) để luôn có 3 phần: Lý do chọn đáp án đúng, Loại trừ ngắn từng đáp án sai, và Mẹo/Công thức rút gọn. Đo lường: tăng tỷ lệ bấm nâng cấp từ `QuickExplanationCard` lên ≥ 18%.
   3. **Vị trí/Tính năng cụ thể:** Cam kết lộ trình cập nhật kho đề OTA (`exams-manifest.json`) trên `/bang-gia`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** WordNest có cơ chế phát hành bộ đề mới qua OTA rất nhanh, nhưng trên `/bang-gia` chỉ ghi cứng con số `5 bộ` mà không hề cam kết các bộ đề mới phát hành trong năm sẽ được mở miễn phí cho người đã mua gói `Tự Học 1 năm`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ghi rõ ngay trên thẻ `Tự Học` và `Gia Sư Pro`: **"Bao gồm toàn bộ bộ đề TOEIC mới cập nhật thêm trong suốt thời hạn gói (không phụ thu)"** kèm lộ trình số bộ đề dự kiến ra mắt theo quý. Đo lường: tăng tỷ lệ mua gói `self_study_year` thêm ≥ 20%.
   4. **Vị trí/Tính năng cụ thể:** Phân bổ dạng câu hỏi trong ngân hàng `Đi chợ Tự lắp đề` (`CustomExamBuilderPanel`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên `/bang-gia` quảng bá *"Không giới hạn Đi chợ tự lắp đề (300+ câu)"*, nhưng khi vào xem thực tế thì gần 80% là Part 5, Mini-Listening chỉ có 19 câu và Part 7 là 0 câu — sinh viên muốn mua gói để luyện đọc hiểu Part 7 bị hụt hẫng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Công khai minh bạch cơ cấu câu hỏi Đi chợ ngay trên `/bang-gia` và bổ sung thêm tối thiểu 50 đoạn Part 7 ngắn + 50 câu Mini-Listening để người dùng thấy ngân hàng tự lắp xứng đáng bỏ tiền. Đo lường: tăng số phiên dùng `CustomExamBuilderPanel` sau mua gói lên ≥ 4 phiên/tuần.
   5. **Vị trí/Tính năng cụ thể:** Thẻ `WordNest TOEIC 450–550 · Bộ 1` — phần chốt nâng cấp sau khi nộp bài (`ExamStudio` review).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi làm xong cả 100 câu bài thi mẫu miễn phí, hệ thống khóa giải thích từ câu 16 khiến người dùng vừa tốn 75 phút làm bài xong bị "cụt hứng" hoàn toàn nếu chưa muốn trả tiền ngay.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép tài khoản Free **tự chọn mở khóa 15 câu lời giải bất kỳ trong số các câu mình làm sai** (thay vì khóa cứng câu 1–15 nơi có nhiều câu quá dễ đã làm đúng rồi), giúp người học thấy ngay giá trị lời giải đúng chỗ mình đau nhất. Đo lường: tăng tỷ lệ chuyển đổi sau khi hoàn thành bài thi mẫu đầu tiên thêm ≥ 25%.

---

### U132 — Hoàng Mai Chi (Sinh viên Sư phạm Huế, siêu tiết kiệm nhưng chốt Tự Học 149k/năm)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U132` — Sinh viên cân nhắc mua gói (ngân sách cực thấp, tích góp mua gói năm rẻ nhất).
   - **Trình độ & Ngân sách học/tháng:** Năm 3 Sư phạm Địa lý, ĐH Sư phạm Huế; TOEIC đầu vào ~390, cần 450–500 trong 1 năm nữa để chuẩn đầu ra; trợ cấp gia đình 2,3 triệu/tháng, để dành tiền học mỗi tháng tối đa 30k–40k.
   - **Thiết bị & Bối cảnh thật:** Samsung Galaxy A14 (WiFi KTX Trường Bia) + mượn laptop của chị gái cuối tuần; dùng Agribank.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Không đủ tiền mua gói Pro 59k mỗi tháng (1 năm mất hơn 700k), nhưng tính nhẩm thấy `Tự Học 149k/năm` chia ra mỗi tháng chỉ 12.400đ — rẻ hơn cả 1 cuốn sách photo TOEIC.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Học Free đều đặn 2 tuần, lưu tới từ thứ 100 thì bị khóa `canAddFsrsWord` → đọc kỹ `/bang-gia` thấy gói `Tự Học 149k/năm (~12.400đ/tháng)` vẫn giữ nguyên 3 lượt hỏi Cô My/ngày + mở hết 5 bộ đề + 100% lời giải + lưu từ không giới hạn → sang cuối tuần mượn laptop chị gái đăng nhập WordNest, mở `AccountProfileModal` → bấm `Nâng cấp / Mã CLB` → chọn `Tự Học · 1 năm` → lấy Samsung A14 mở Agribank quét mã QR trên màn hình laptop → **Quyết định: Mua `Tự Học 149k/năm`**.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Chia nhỏ mức giá `~12.400đ/tháng` ngay trên thẻ Tự Học giúp sinh viên nghèo dễ tính toán và thấy hợp lý; (2) Gói Tự Học không bắt buộc phải biết lấy khóa Gemini vẫn được 3 lượt Cô My/ngày + 1.000 lời giải tiếng Việt đầy đủ; (3) Có chế độ Sáng (Giấy ấm) đọc buổi tối trên điện thoại không bị chói mắt.
   - **Câu nói cửa miệng/cảm xúc thật:** *"149 ngàn xài nguyên một năm tính ra có 12 ngàn một tháng, rẻ hơn mua 2 cuốn sách photo ngoài tiệm mà lại có sẵn file nghe với sổ từ vựng nữa."*
   - **Đánh giá:** Điểm hài lòng **7.6/10** · Xác suất quay lại **84%** · Xác suất trả tiền **78%** (Chọn **Tự Học 149k/năm**).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Trải nghiệm tạo & thanh toán VietQR trên 1 điện thoại Samsung A14 (`BillingCheckoutModal`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mai Chi đã phải đợi tới cuối tuần mượn laptop chị gái mới quét được mã QR vì trên điện thoại A14 không có nút lưu ảnh QR và không hiện số tài khoản nhận tiền để chuyển tay qua Agribank.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung nút **"Tải ảnh QR về máy"** và hiển thị rõ `Ngân hàng / Số tài khoản / Chủ tài khoản` có nút copy từng trường để sinh viên chỉ có 1 chiếc Android giá rẻ tự thanh toán được trong 1 phút. Đo lường: giảm thời gian chờ từ lần mở checkout đầu tiên đến lúc trả tiền thành công trên Mobile xuống < 5 phút.
   2. **Vị trí/Tính năng cụ thể:** Mô tả quyền lợi gói `Tự Học` trên `/bang-gia` (`PricingInteractive.tsx`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dòng thứ 4 ghi `3 lượt hỏi Cô My/ngày + tùy chọn gắn khóa Gemini cá nhân` làm sinh viên không rành IT ban đầu hơi sợ: *"Không gắn khóa Gemini thì gói Tự Học có bị mất 3 lượt Cô My miễn phí mỗi ngày không?"*.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Diễn đạt thân thiện hơn: *"Dùng ngay 3 lượt Cô My miễn phí mỗi ngày không cần cài gì (tùy chọn gắn thêm khóa Google miễn phí nếu muốn hỏi không giới hạn)"*. Đo lường: tăng tỷ lệ chọn `self_study_year` ở nhóm sinh viên không chuyên IT thêm ≥ 15%.
   3. **Vị trí/Tính năng cụ thể:** `AccountProfileModal` — cảnh báo khi đăng nhập máy mượn (laptop chị gái) đụng giới hạn `2 thiết bị`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi mượn laptop chị gái mở web để quét mã QR xong, Mai Chi quên bấm đăng xuất trên laptop nên slot thiết bị thứ 2 bị chiếm luôn; muốn gỡ từ xa trên điện thoại phải tìm sâu vào `AccountProfileModal` mới thấy nút `Đăng xuất thiết bị kia`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiện nhãn rõ tên trình duyệt + ngày giờ ngay mục quản lý thiết bị và thêm gợi ý sau khi thanh toán thành công trên máy lạ: *"Đang dùng máy mượn? Bấm đăng xuất máy này sau khi hoàn tất"*. Đo lường: giảm ≥ 40% tình trạng bị chiếm slot thiết bị oan.
   4. **Vị trí/Tính năng cụ thể:** Chế độ tải đề & từ vựng học offline cho sinh viên ở KTX mạng yếu (`OfflineStatusBanner`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trước khi mua gói `Tự Học 1 năm`, sinh viên tỉnh lẻ dùng 4G giới hạn dung lượng rất quan tâm liệu mua gói rồi có tải sẵn audio đề thi về học lúc mất WiFi được hay không — trên `/bang-gia` không hề nhắc tới khả năng học ngoại tuyến.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung dòng quyền lợi trung thực về chế độ đồng bộ ngoại tuyến (FSRS & bản nháp bài thi lưu cục bộ) và hỗ trợ cache audio từng bộ đề trên trình duyệt cho tài khoản trả phí. Đo lường: tăng tỷ lệ duy trì học tập (Day-30 retention) của sinh viên tỉnh lẻ thêm ≥ 15%.
   5. **Vị trí/Tính năng cụ thể:** Trang `/huong-dan` — hướng dẫn lấy khóa Gemini cá nhân cho sinh viên gói Tự Học.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi mua gói Tự Học, Mai Chi muốn thử làm theo hướng dẫn 3 bước lấy khóa Google Gemini trên `/huong-dan` và `PersonalGeminiKeyWizard` nhưng toàn bộ chỉ có chữ, không có 1 tấm ảnh chụp màn hình nào chụp nút `"Create API Key"` trên Google AI Studio (vốn toàn tiếng Anh) nên chị bỏ cuộc giữa chừng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chèn 3 ảnh chụp màn hình có mũi tên đỏ đánh số (hoặc video GIF 25 giây) cho từng bước lấy khóa trên cả giao diện điện thoại và máy tính ngay trong `/huong-dan` và `PersonalGeminiKeyWizard`. Đo lường: tăng tỷ lệ hoàn tất gắn khóa BYOK ở sinh viên gói Tự Học không chuyên IT từ < 20% lên ≥ 55%.

---

### U133 — Trương Văn Toàn (Sinh viên Cơ điện tử đi làm gia sư, chốt mượt Pro 3 tháng 149k)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U133` — Sinh viên cân nhắc mua gói (thu nhập làm thêm ổn định, ưu tiên hiệu quả lấy bằng trong 90 ngày).
   - **Trình độ & Ngân sách học/tháng:** Năm 4 Cơ điện tử, ĐH Sư phạm Kỹ thuật TP.HCM (HCMUTE); TOEIC ~510, mục tiêu 650+ sau 3 tháng; dạy kèm Toán cấp 2 thu nhập 3 triệu/tháng + trợ cấp 2 triệu.
   - **Thiết bị & Bối cảnh thật:** Laptop HP Pavilion + Realme C55 (WiFi trọ Thủ Đức); dùng Vietcombank.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Đã từng đóng 3,5 triệu học trung tâm TOEIC nhưng lịch thực tập đụng giờ học nên bỏ dở; muốn tìm app tự học nghiêm túc trong đúng 3 tháng với chi phí dưới 200k.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Làm bài test đầu vào 10 câu ở `OnboardingWizard` → học thử 4 ngày gói Free, cực kỳ ấn tượng với giọng Cô My Aoede phân tích lỗi sai nối tiếp ở Lượt 2 → vào `/bang-gia` so sánh `Gia Sư Pro 1 tháng (59k)` với `Gia Sư Pro 3 tháng (149k — tiết kiệm 16%)` → đọc nhanh `/chinh-sach-hoan-tien` thấy cam kết 7 ngày + hoàn tiền không phí ẩn → bấm `Mua Gia Sư Pro (VietQR)` trên laptop (mặc định chọn sẵn `pro_quarter` 149k) → mở Vietcombank trên Realme C55 quét QR → mở gói sau 6 giây → **Quyết định: Mua `Gia Sư Pro 149k/3 tháng`**.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) 149k cho 90 ngày có Cô My kèm 1-1 mọi lúc rẻ gấp hơn 20 lần tiền học trung tâm; (2) Hỏi nối tiếp Lượt 2+ Cô My trả lời thẳng trọng tâm không bị dài dòng lặp lại; (3) Thanh toán trên laptop quét bằng điện thoại mượt, mở gói trong nháy mắt.
   - **Câu nói cửa miệng/cảm xúc thật:** *"So với 3 triệu rưỡi hồi xưa đóng trung tâm thì 149 ngàn cho 3 tháng quá bèo, đỡ mất công chạy xe ra lớp mà 11 giờ đêm hỏi Cô My vẫn giảng tận răng."*
   - **Đánh giá:** Điểm hài lòng **8.4/10** · Xác suất quay lại **90%** · Xác suất trả tiền **88%** (Chọn **Gia Sư Pro 149k/3 tháng**).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Trạng thái hiển thị `600 lượt Cô My / tháng` đối với gói `Gia Sư Pro · 3 tháng (90 ngày)`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi mua gói 3 tháng (149k), trong `AccountProfileModal` chỉ ghi `600 / 600 lượt/tháng` và `Hạn sử dụng: 26/03/2027`, không nói rõ ngày reset 600 lượt của tháng thứ 2 và tháng thứ 3 là ngày nào (ngày 1 đầu tháng dương lịch hay theo chu kỳ 30 ngày từ ngày mua), và lượt thừa tháng 1 có cộng dồn sang tháng 2 không.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị dòng rõ ràng trong `AccountProfileModal`: *"Hạn mức tháng hiện tại: 600 lượt (200 Aoede) · Tự động làm mới đủ 600 lượt vào ngày DD/MM/YYYY"*. Đo lường: giảm 100% hiểu nhầm về chu kỳ làm mới quota của khách mua gói 3 tháng.
   2. **Vị trí/Tính năng cụ thể:** Luồng từ trang `/gioi-thieu` sang `/bang-gia`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở `/gioi-thieu`, hero badge vẫn ghi `WordNest v3.0` trong khi app đã là `v3.1.0`, và chưa có clip ngắn 20 giây quay cảnh làm đề + hỏi Cô My thật nên sinh viên phải đăng ký tài khoản rồi vào học thử mới tin chất lượng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đồng bộ badge phiên bản từ `package.json` (`v3.1.0`) và nhúng video demo 20 giây (muted autoplay/click có tiếng Cô My) ngay trên `/gioi-thieu` và `/bang-gia`. Đo lường: tăng tỷ lệ đăng ký mới từ khách ghé trang giới thiệu thêm ≥ 20%.
   3. **Vị trí/Tính năng cụ thể:** Mục `Thẻ Chứng Nhận thành tích HD` được liệt kê là quyền lợi gói `Gia Sư Pro`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trang `/bang-gia` quảng bá `Thẻ Chứng Nhận thành tích HD` trong cột Gia Sư Pro, nhưng không có ảnh xem trước tấm thẻ trên `/bang-gia` nên người mua không biết thẻ đó đẹp tới mức nào hay có hữu ích để khoe mục tiêu/động lực học không.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đặt 1 ảnh preview mẫu `ShareableResultCard` (khổ Story & Vuông) ngay dưới bảng so sánh trên `/bang-gia`. Đo lường: tăng tỷ lệ sử dụng tính năng tạo thẻ khoe điểm sau khi hoàn thành đề lên ≥ 25%.
   4. **Vị trí/Tính năng cụ thể:** Bài test đầu vào 10 câu trong `OnboardingWizard` trước khi ra quyết định mua gói.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Toàn làm xong 10 câu test đầu vào nhưng màn kết quả không cho xem lại lời giải 10 câu vừa làm (dù mã nguồn có sẵn `explanationVi`), làm mất đi cơ hội vàng để khoe sức mạnh giảng giải của WordNest ngay phút thứ 3 trước khi mời nâng cấp.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung nút **"Xem đáp án & giải thích 10 câu test đầu vào"** ngay ở Bước 3 của `OnboardingWizard` kèm nút hỏi thử Cô My 1 câu sai ngay tại đó. Đo lường: tăng tỷ lệ dùng thử Cô My trong ngày đầu tiên lên ≥ 65%.
   5. **Vị trí/Tính năng cụ thể:** Thư viện đề thi (`ExamView`) — mở thêm tính năng làm lẻ từng Part cho khách đã mua Pro.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi mua Pro 3 tháng, nhiều hôm đi dạy gia sư về lúc 10 giờ tối chỉ rảnh 20 phút, Toàn muốn bấm làm riêng Part 3 hoặc Part 6 của bộ `600–700 · Bộ 1` nhưng thẻ đề chỉ cho mở nguyên `Listening (100 câu)` hoặc `Reading (100 câu)`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tùy chọn **"Luyện theo Part (Part 1..7)"** ngay trong hộp chọn chế độ khi mở đề trên `ExamView` (tự lọc đúng dải câu & thời gian đề xuất). Đo lường: tăng tần suất mở đề vào các ngày trong tuần của khách hàng Pro thêm ≥ 30%.

---

### U134 — Lý Mỹ Duyên (Sinh viên Quản trị Khách sạn, soi kỹ kẽ hở chính sách hoàn tiền 7 ngày)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U134` — Sinh viên cân nhắc mua gói (rất thận trọng với điều khoản hoàn tiền, sợ mua xong học không hợp mất tiền).
   - **Trình độ & Ngân sách học/tháng:** Năm 2 Quản trị Khách sạn, ĐH Tôn Đức Thắng TP.HCM; TOEIC ~460, mục tiêu 650+; trợ cấp 3,5 triệu/tháng nhưng quản lý chi tiêu chặt theo sổ tay.
   - **Thiết bị & Bối cảnh thật:** iPhone 12 (Safari) + Laptop Asus; dùng BIDV.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Thấy khẩu hiệu lớn `Hoàn tiền 7 ngày` ngay đầu trang `/bang-gia` nên rất yên tâm, nhưng có thói quen đọc chữ nhỏ điều kiện hoàn tiền trước khi bấm trả tiền.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Vào `/bang-gia` thấy banner xanh `Cam kết minh bạch: Hoàn tiền 100% trong 7 ngày đầu nếu trải nghiệm không đúng như giới thiệu` → bấm `Xem chính sách hoàn tiền →` sang `/chinh-sach-hoan-tien` → đọc mục 3 thấy ghi cụ thể: *"nếu gặp lỗi kỹ thuật nghiêm trọng từ phía WordNest mà chúng tôi không khắc phục được trong 48 giờ, hoặc nếu tính năng thực tế không đúng với mô tả trên trang Bảng giá"* + *"tài khoản chưa sử dụng quá 25% hạn mức lượt hỏi Cô My (150/600 lượt)"* → nhận ra nếu mình mua xong thấy *không hợp phong cách học* thì KHÔNG thuộc diện được hoàn tiền, và hoàn tiền phải gửi email chờ 2–3 ngày làm việc → thấy cảm giác khẩu hiệu đầu trang hơi "quá tay" so với điều kiện thực tế bên trong nên chùn tay chưa mua → **Quyết định: Chưa mua (còn phân vân, tiếp tục dùng Free thêm)**.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Có riêng trang `/chinh-sach-hoan-tien` trình bày sạch sẽ 3 thẻ tóm tắt đầu trang (`5–15 giây`, `7 ngày đầu`, `0đ phí ẩn`); (2) Có ghi rõ ngưỡng 25% quota (`150/600 lượt`) thay vì nói mập mờ; (3) Có chế độ Dark Mode dịu mắt và giao diện bảng giá gọn gàng.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Ngoài bảng giá ghi 'Hoàn tiền 7 ngày' nghe sướng tai lắm, bấm vào đọc kỹ mới thấy chỉ hoàn khi app bị lỗi nghiêm trọng 48 giờ không sửa được thôi chứ học không hợp là không hoàn đâu nhé!"*
   - **Đánh giá:** Điểm hài lòng **6.8/10** · Xác suất quay lại **72%** · Xác suất trả tiền **30%** (Chưa mua vì cảm thấy điều kiện hoàn tiền bị siết chặt hơn kỳ vọng từ tiêu đề).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Thông điệp `Hoàn tiền 7 ngày` trên `/bang-gia` và mục 3 tại `/chinh-sach-hoan-tien`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sự lệch pha giữa khẩu hiệu ngoài trang `/bang-gia` (*"Hoàn tiền 100% trong 7 ngày đầu nếu trải nghiệm không đúng như giới thiệu"*) và điều kiện thực tế bên trong (*"chỉ hoàn khi lỗi kỹ thuật nghiêm trọng 48 giờ chưa khắc phục"*) tạo cảm giác bị gài điều khoản nhỏ, làm sụt giảm lòng tin ngay phút chót.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hoặc nới rộng cam kết thành **"Hoàn tiền 100% trong 7 ngày nếu bạn thấy không phù hợp (áp dụng khi dùng ≤ 10% quota AI và ≤ 1 bộ đề trả phí)"**, hoặc ghi trung thực ngay trên `/bang-gia` là *"Bảo hành hoàn tiền 7 ngày khi có lỗi kỹ thuật hoặc sai mô tả"*. Đo lường: tăng chỉ số tin cậy chính sách (CSAT) từ nhóm đọc `/chinh-sach-hoan-tien` lên ≥ 8.5/10.
   2. **Vị trí/Tính năng cụ thể:** Quy định hoàn tiền cho gói `Tự Học (149k/năm)` trên `/chinh-sach-hoan-tien`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mục 3 chỉ nhắc tới điều kiện *"chưa sử dụng quá 25% hạn mức lượt hỏi Cô My của gói Pro (150/600 lượt)"*, hoàn toàn bỏ quên tiêu chí hoàn tiền đối với gói `Tự Học (149k/năm)` (vốn chỉ có 3 lượt Cô My/ngày)! Khách mua Tự Học không biết mình có được hoàn tiền 7 ngày hay không.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung rõ điều kiện hoàn tiền riêng cho gói `Tự Học (149k/năm)` (VD: hoàn 100% trong 7 ngày nếu chưa mở quá 1 bộ đề trả phí và gặp lỗi/không đúng mô tả). Đo lường: 100% SKU thương mại có quy định hoàn tiền rõ ràng, không còn kẽ hở văn bản.
   3. **Vị trí/Tính năng cụ thể:** Đầu trang `/chinh-sach-hoan-tien` và `/dieu-khoan`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Toàn trang dài ~3.400px trên Mobile dạng danh sách gạch đầu dòng dày đặc; sinh viên phải đọc kỹ từng dòng mới nắm được 3 điểm quan trọng nhất (khi nào được hoàn, điều kiện quota, bao lâu tiền về).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm hộp **"Tóm tắt nhanh trong 15 giây (TL;DR)"** gồm 3 gạch đầu dòng ngắn gọn nhất ngay đầu trang `/chinh-sach-hoan-tien` và `/dieu-khoan`. Đo lường: tăng tỷ lệ hoàn tất đọc trang pháp lý và bấm `Quay lại Bảng giá` lên ≥ 50%.
   4. **Vị trí/Tính năng cụ thể:** Quy trình gửi yêu cầu hoàn tiền (mục 4 `/chinh-sach-hoan-tien`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Bắt người dùng tự soạn email thủ công theo cú pháp `"Yêu cầu hoàn tiền — [Mã đơn hàng]"` kèm số tài khoản ngân hàng, không có nút bấm hay biểu mẫu hỗ trợ trong `AccountProfileModal` — tạo cảm giác chủ app cố tình làm khó để ngại đòi tiền.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **"Hỗ trợ đơn hàng / Yêu cầu hoàn tiền"** ngay cạnh mỗi đơn hàng trong 7 ngày đầu tại mục Lịch sử thanh toán của `AccountProfileModal` (tự điền sẵn mã đơn & email). Đo lường: tăng độ tin cậy thương hiệu thêm +1.5 điểm ở nhóm khách hàng thận trọng.
   5. **Vị trí/Tính năng cụ thể:** Nút `Dùng thử 1 ngày / 3 lượt` vs trải nghiệm thực tế bộ đề cao hơn trên `/bang-gia`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Lý do Mỹ Duyên phải soi kỹ chính sách hoàn tiền là vì sợ mua xong mới thấy bộ `600–700` không hợp trình độ hoặc Cô My trả lời chưa đúng ý; hiện không có cơ chế cho dùng thử ngắn hạn gói Pro (VD: 24h hoặc 3 ngày miễn phí/giá siêu nhỏ) trước khi mua 149k.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tặng **"Vé dùng thử 48 giờ Gia Sư Pro (20 lượt Cô My + mở thử 1 đề 600–700)"** khi học viên hoàn thành 3 ngày streak ở bản Free để loại bỏ hoàn toàn nỗi lo "học không hợp". Đo lường: tăng tỷ lệ chuyển đổi từ người dùng Free hoạt động ≥ 3 ngày sang Pro lên ≥ 22%.

---

### U135 — Phan Gia Hưng (Trưởng nhóm tự học ĐH Bách Khoa Đà Nẵng, muốn mua cho 22 bạn)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U135` — Sinh viên cân nhắc mua gói (đầu mối gom nhóm tự học K23 quy mô ~22 sinh viên).
   - **Trình độ & Ngân sách học/tháng:** Năm 3 Xây dựng, ĐH Bách Khoa Đà Nẵng (DUT); TOEIC ~580, mục tiêu 700+; đứng ra lập nhóm tự học TOEIC cho 22 bạn cùng lớp để kịp chuẩn đầu ra.
   - **Thiết bị & Bối cảnh thật:** Laptop Dell Inspiron + iPhone 11; dùng Techcombank.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Thấy gói `Lớp Học & CLB · 39k/HV/tháng (Từ 20 thành viên)` vừa khít số lượng 22 bạn của nhóm; cần biết cách đóng tiền 1 cục, lấy 22 mã kích hoạt nhanh, và làm sao biết đứa nào đã ôn bài để đốc thúc.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Lên `/bang-gia` đọc cột `Lớp Học & CLB` → thấy ghi *"Cấp mã kích hoạt nhanh theo danh sách lớp · Miễn phí tài khoản cho Ban Chủ Nhiệm"* → bấm `Nhập mã kích hoạt CLB` → thấy hiện mỗi form nhập mã có sẵn trong `BillingCheckoutModal` → quay ra đọc FAQ thấy bảo gửi email tới `support@wordnest.vn` → gửi thử câu hỏi trong đầu về việc có bảng theo dõi tiến độ 22 bạn không (thực tế v3.1.0 chưa có vai trò `club_leader` hay bảng quản lý lớp) → **Quyết định: Hỏi mua mã CLB `39k/HV/tháng` qua email (nhưng do dự vì quy trình thủ công)**.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Mức giá 39k/HV/tháng cho full Gia Sư Pro cực tốt cho sinh viên Đà Nẵng; (2) Miễn phí suất cho người đứng ra tổ chức nhóm/BCN là chính sách rất có tâm; (3) Hệ thống tự có bộ đề từ 450→990 nên phù hợp cả nhóm trình độ không đồng đều.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Nhóm mình có đúng 22 đứa đang muốn chốt luôn hôm nay mà bấm vào nút CLB chỉ thấy ô nhập mã, chẳng có nút đăng ký mua nhóm hay số Zalo để nhắn hỏi gấp!"*
   - **Đánh giá:** Điểm hài lòng **7.7/10** · Xác suất quay lại **83%** · Xác suất trả tiền **72%** (Chọn **Gói CLB 39k/HV/tháng** nhưng bị chậm vì phải chờ email thủ công).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Luồng đăng ký mua gói nhóm `Lớp Học & CLB` từ `/bang-gia`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nhóm đã đủ 22 bạn sẵn sàng chuyển khoản 858.000đ ngay lập tức, nhưng không có luồng tự phục vụ (self-serve) hay ít nhất là form đặt mua nhóm kèm mã QR tập thể — bắt buộc phải gửi email chờ admin tạo mã tay trong `AdminCommercialCockpit`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Xây dựng luồng **"Đăng ký & thanh toán gói Nhóm/CLB tự động"** (chọn số suất `≥ 20`, nhập tên CLB, quét 1 mã VietQR tổng → tự sinh file CSV/danh sách mã kích hoạt gửi ngay về email trưởng nhóm). Đo lường: rút ngắn thời gian chốt đơn CLB từ 24–48 giờ xuống < 5 phút.
   2. **Vị trí/Tính năng cụ thể:** Quyền quản lý tiến độ nhóm học (`AdminCommercialCockpit` hiện chỉ có vai trò `learner` & `admin`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trưởng nhóm thu tiền 22 bạn để chạy chiến dịch ôn thi chung nhưng sau khi phát mã kích hoạt xong thì mạnh ai nấy học, không có bảng xếp hạng tuần hay báo cáo ai đã làm xong Bộ đề 1 để nhắc nhở nhau.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung chế độ **"Bảng tiến độ CLB (Read-only Leaderboard)"** gắn theo mã CLB đã kích hoạt, hiển thị số từ ôn tuần này và điểm thi thử của các thành viên (có tùy chọn ẩn/hiện điểm). Đo lường: tăng tỷ lệ gia hạn tháng thứ 2 của các gói CLB lên ≥ 65%.
   3. **Vị trí/Tính năng cụ thể:** Chính sách đổi suất/hoàn phí gói CLB trên `/chinh-sach-hoan-tien`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Mục 3 chỉ ghi ngắn gọn *"việc đổi suất hoặc hoàn phí thực hiện thông qua Ban Chủ Nhiệm CLB"*, không nói rõ nếu trong 22 bạn có 2 bạn nhập sai tài khoản hoặc chưa kịp kích hoạt mã trong 7 ngày thì mã đó có hết hạn hay đổi cho bạn khác được không.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Công bố rõ hạn dùng mã chưa kích hoạt (VD: 60 ngày kể từ ngày xuất mã) và cho phép trưởng nhóm xem mã nào *"Chưa kích hoạt / Đã kích hoạt"* để dễ quản lý quỹ nhóm. Đo lường: giảm ≥ 80% tranh chấp nhầm mã trong nhóm sinh viên.
   4. **Vị trí/Tính năng cụ thể:** Gói CLB 3 tháng trên `/bang-gia`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Gói cá nhân có giảm 16% khi mua 3 tháng (`59k → 49.6k`), nhưng gói CLB chỉ niêm yết giá `39k/HV/tháng` mà không ghi mức chiết khấu nếu cả nhóm 22 bạn đóng luôn 1 học kỳ 3 tháng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Công bố mức giá gói CLB 3 tháng (VD: `99.000đ/HV/3 tháng` — chỉ 33k/tháng) ngay khi người dùng gạt thanh chu kỳ sang `3 tháng` trên `/bang-gia`. Đo lường: tăng giá trị trung bình mỗi đơn CLB (AOV) thêm ≥ 80%.
   5. **Vị trí/Tính năng cụ thể:** Mục `Hỗ trợ thi thử đầu vào` trên thẻ `Lớp Học & CLB` ở `/bang-gia`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dòng cuối thẻ CLB có ghi `Hỗ trợ thi thử đầu vào`, nhưng không giải thích đó là bài test 10 câu sẵn có ai cũng làm được hay admin sẽ tổ chức kỳ thi/xuất bảng điểm đầu vào cho cả CLB.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Diễn giải cụ thể ngay bằng tooltip hoặc dòng phụ: *"Xuất bảng tổng hợp điểm kiểm tra đầu vào cho cả danh sách lớp sau khi thành viên hoàn tất bài test"*. Đo lường: tăng mức độ tin tưởng cam kết B2B của trưởng nhóm/CLB lên ≥ 8.5/10.

---

### U136 — Vũ Thị Thanh Tâm (Sinh viên Báo chí không rành IT, chọn Pro 3 tháng để khỏi phải lấy API key)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U136` — Sinh viên cân nhắc mua gói (không rành công nghệ, sợ thao tác kỹ thuật rườm rà).
   - **Trình độ & Ngân sách học/tháng:** Năm 4 Báo chí, ĐH KHXH&NV (ĐHQG Hà Nội); TOEIC ~470, cần 550–600 để tốt nghiệp; có nhuận bút viết bài cộng tác 2,5 triệu + trợ cấp 2,5 triệu/tháng.
   - **Thiết bị & Bối cảnh thật:** Laptop Asus VivoBook + iPhone SE 2022; dùng VietinBank.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Ban đầu định mua `Tự Học 149k/năm` cho tiết kiệm, nhưng đọc chữ `gắn khóa Gemini cá nhân (BYOK)` và `Google AI Studio` thấy choáng vì sợ phức tạp hoặc sợ Google thu phí thẻ ngân hàng ngầm.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở `/bang-gia` → đọc thấy gói Tự Học phải tự cài khóa nếu muốn hỏi Cô My nhiều → bấm sang `/huong-dan` xem mục *"3 bước lấy khóa Google Gemini cá nhân"* → thấy toàn chữ hướng dẫn `Create API Key`, `AIza...`, `AQ....` không có lấy 1 tấm ảnh minh họa → thấy quá phức tạp so với khả năng tin học của mình → quay lại `/bang-gia` đọc dòng *"Bấm học ngay — không cần cài đặt thêm bất kỳ khóa nào"* của gói `Gia Sư Pro (149.000đ / 3 tháng)` → quyết định bỏ 149k cho 3 tháng Pro để nhẹ đầu → quét VietQR trên laptop bằng iPhone SE → **Quyết định: Mua `Gia Sư Pro 149k/3 tháng`**.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Dòng mô tả `"Bấm học ngay — không cần cài đặt thêm bất kỳ khóa nào"` ở gói Gia Sư Pro đánh trúng tâm lý dân xã hội mù công nghệ; (2) Giọng Cô My Aoede nói chậm rãi, gần gũi như chị gia sư ngồi cạnh; (3) Thanh toán xong dùng liền 600 lượt không phải cài đặt bất kỳ thứ gì.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Đọc tới chữ 'BYOK' với 'Create API Key AIza' là mình hoa mắt rồi, thôi bỏ 149k mua gói Gia Sư Pro 3 tháng bấm phát học luôn cho lành!"*
   - **Đánh giá:** Điểm hài lòng **7.9/10** · Xác suất quay lại **85%** · Xác suất trả tiền **80%** (Chọn **Gia Sư Pro 149k/3 tháng**).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Thuật ngữ kỹ thuật `BYOK` và `khóa Gemini cá nhân` trên `/bang-gia` (`getPricingComparisonRows`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Từ viết tắt tiếng Anh chuyên ngành `BYOK` (Bring Your Own Key) trong bảng so sánh 4 cột khiến sinh viên khối xã hội/kinh tế hoàn toàn không hiểu là gì, thậm chí tưởng là phần mềm cài đặt phức tạp hoặc dịch vụ trả thêm phí.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đổi nhãn hiển thị thân thiện thành **"Tự nối tài khoản Google AI miễn phí (dành cho người rành công nghệ)"** thay vì viết tắt `BYOK` khó hiểu. Đo lường: giảm ≥ 60% số câu hỏi "BYOK là gì?" và giúp khách phân biệt Tự Học vs Pro trong 5 giây.
   2. **Vị trí/Tính năng cụ thể:** Khối `PersonalGeminiKeyWizard` luôn hiện to đùng ngay vị trí thứ 2 trong `AccountProfileModal` kể cả khi đã mua `Gia Sư Pro`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Thanh Tâm đã cố tình trả tiền mua `Gia Sư Pro` để khỏi phải đụng tới API key, vậy mà mở `AccountProfileModal` ra là đập thẳng vào mắt 3 thẻ lớn `Bước 1 Mở Google AI Studio · Bước 2 Create API Key · Bước 3 Dán mã` — làm chị lo lắng tưởng mình vẫn phải cài thêm khóa mới dùng được Cô My!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Với tài khoản `pro` và `club` (còn quota > 10%), thu gọn mặc định `PersonalGeminiKeyWizard` thành 1 dòng accordion nhỏ `"Nâng cao: Tùy chọn gắn khóa Gemini cá nhân khi dùng hết 600 lượt/tháng ▾"`. Đo lường: giảm 100% nhầm lẫn "mua Pro rồi sao vẫn bắt cài khóa?" ở người dùng không chuyên IT.
   3. **Vị trí/Tính năng cụ thể:** Trang `/huong-dan` — thiếu hoàn toàn hình ảnh minh họa giao diện thực tế.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Toàn trang `/huong-dan` dài 5.133px trên Mobile chỉ toàn văn bản thuần, không có ảnh chụp giao diện phòng thi, nút loa Listening hay ảnh hướng dẫn quét VietQR.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung tối thiểu 4 ảnh chụp màn hình chú thích rõ ràng (Phòng thi + Cô My, Lấy khóa Google AI Studio, Quét VietQR trên 1 điện thoại, Lưu từ FSRS) vào `/huong-dan`. Đo lường: tăng thời gian đọc hữu ích và tỷ lệ hoàn thành thao tác tự phục vụ trên `/huong-dan` thêm ≥ 40%.
   4. **Vị trí/Tính năng cụ thể:** Màn hình `AccountProfileModal` — giải thích sự khác biệt giữa 200 lượt `Aoede` và 400 lượt `Hoài My`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi mua Pro 3 tháng, Thanh Tâm thấy dòng `Giọng Aoede cao cấp: đã dùng X / 200 lượt` nhưng không biết khi hết 200 lượt tự chuyển sang Hoài My thì chất lượng câu trả lời của Cô My có bị giảm đi hay chỉ khác giọng đọc.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Làm rõ ngay trong chú thích: *"Cả 600 lượt/tháng đều dùng cùng trí tuệ Cô My giảng giải chi tiết như nhau; chỉ khác giọng đọc (200 lượt đầu giọng siêu tự nhiên Aoede, 400 lượt sau giọng Hoài My rõ nét)"*. Đo lường: giảm ≥ 50% lo lắng khi chạm mốc 200 lượt Aoede.
   5. **Vị trí/Tính năng cụ thể:** Nút `Hỏi sâu thêm Cô My` trên `QuickExplanationCard` — không hiện cảnh báo trước khi trừ lượt ở câu dễ.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Người mới dùng hay bấm thử nút `Hỏi sâu thêm Cô My` liên tục cho vui rồi giật mình thấy tụt mất 15 lượt Aoede chỉ trong 1 buổi tối.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị dòng gợi ý nhỏ `"Lời giải nhanh bên dưới đã miễn phí — chỉ bấm Hỏi Cô My khi bạn còn băn khoăn"` và hiển thị số lượt vừa dùng cực tinh tế ở góc drawer. Đo lường: giúp học viên gói Pro tối ưu hóa 200 lượt Aoede kéo dài đủ trọn 30 ngày.

---

### U137 — Nguyễn Hữu Nghĩa (Sinh viên Nông Lâm, tụt mood bỏ đi vì dính lỗi 401 ngay trên `/bang-gia`)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U137` — Sinh viên cân nhắc mua gói (khách mới đi từ link bài viết/Google thẳng vào `/bang-gia` trước khi đăng nhập).
   - **Trình độ & Ngân sách học/tháng:** Năm 3 Thú y, ĐH Nông Lâm TP.HCM; TOEIC ~400, cần 450 ra trường; trợ cấp 2,6 triệu/tháng ở trọ Thủ Đức, cực kỳ nhạy cảm với cảm giác "web lỗi kỹ thuật".
   - **Thiết bị & Bối cảnh thật:** Xiaomi Redmi 12C (mạng 4G yếu trong phòng trọ); dùng ví MoMo.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Thấy bạn chia sẻ link `wordnest.vn/bang-gia` vào nhóm lớp, tò mò vào xem giá 59k định mua dùng luôn cho nóng nhưng chưa từng đăng nhập tài khoản.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở thẳng `wordnest.vn/bang-gia` trên Redmi 12C → lướt xem thẻ `Gia Sư Pro 59k/tháng` → bấm nút `Mua Gia Sư Pro (VietQR)` → modal `BillingCheckoutModal` bật lên bình thường cho chọn gói, Nghĩa chọn `pro_month`, gõ thử tên lớp vào ô mã giảm giá, rồi bấm nút lớn `Tạo mã VietQR thanh toán ngay` → chờ xoay vòng xong bị bật khung lỗi màu đỏ (HTTP 401): *"Vui lòng đăng nhập tài khoản WordNest trước khi tạo mã VietQR để gói được gắn đúng tài khoản của bạn"* kèm nút `Đi tới trang Đăng nhập →` dẫn về `/` → bấm sang `/` lại phải chờ màn `SplashIntro` 2,1 giây rồi gặp form đăng ký đòi nhập tên, email, mật khẩu, chờ mã OTP 6 số, xong hoàn toàn quên mất đang định mua gói nào → thoát app luôn → **Quyết định: Chưa mua (rớt hoàn toàn vì đứt gãy luồng 401)**.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Tải trang `/bang-gia` khá nhẹ trên điện thoại cấu hình thấp Redmi 12C, không bị tràn ngang; (2) Giá 59k/tháng rõ ràng ngay đầu màn hình; (3) Câu thông báo lỗi tiếng Việt khá lịch sự, không hiện mã lỗi tiếng Anh khó hiểu.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Sao chưa đăng nhập mà nó vẫn cho mình bấm mua, chọn gói đã đời rồi bấm tạo QR mới báo lỗi đỏ lòm bắt quay ra đăng ký lại từ đầu, rườm rà mất hết cả hứng!"*
   - **Đánh giá:** Điểm hài lòng **5.8/10** · Xác suất quay lại **55%** · Xác suất trả tiền **18%** (Rớt phễu do bẫy 401 trên `/bang-gia`).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Luồng mở `BillingCheckoutModal` trên `/bang-gia` (`PricingInteractive.tsx` & `BillingCheckoutModal.tsx`) khi người dùng chưa đăng nhập.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Modal không kiểm tra trạng thái đăng nhập (`/api/auth/me`) khi vừa mở; để người dùng thao tác chọn SKU, nhập mã giảm giá, bấm `Tạo mã VietQR` rồi mới trả lỗi đỏ 401 — tạo cảm giác "app bị lỗi" và làm mất toàn bộ ngữ cảnh chọn gói khi chuyển về `/`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ngay khi mở `BillingCheckoutModal` mà chưa đăng nhập, hiển thị bước nhẹ nhàng **"Bước 1/2: Đăng nhập nhanh (Google 1 chạm hoặc Email) để gắn gói đúng tài khoản của bạn"** ngay bên trong modal (hoặc chuyển tới `/?auth=1&returnTo=/bang-gia&checkoutSku=pro_month` để đăng nhập xong tự bật lại đúng màn hình tạo QR!). Đo lường: giảm ≥ 65% tỷ lệ rơi rụng của khách chưa đăng nhập bấm mua trên `/bang-gia`.
   2. **Vị trí/Tính năng cụ thể:** Hiệu ứng `SplashIntro.tsx` (2,1 giây) khi chuyển từ `/bang-gia` về `/` để đăng nhập.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khách đang vội đăng nhập để thanh toán lại bị màn hình splash tối màu chặn thêm 2,1 giây không có nút bỏ qua, trên máy Redmi 12C mạng 4G cảm giác chờ gần 4 giây rất nặng nề.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự động bỏ qua `SplashIntro` khi phiên truy cập (`sessionStorage`) đã đi qua các trang nội bộ (`/gioi-thieu`, `/bang-gia`) hoặc có query `?checkoutSku=...`. Đo lường: rút ngắn thời gian tới form đăng nhập xuống < 0.8 giây.
   3. **Vị trí/Tính năng cụ thể:** Nút `Đăng ký nhanh bằng Google (1 chạm)` trong `LoginGate.tsx`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nếu máy chủ chưa gắn Google OAuth mà nút vẫn hiển thị, bấm vào ra lỗi `"Đăng nhập Google đang chờ gắn mã kết nối từ quản trị viên..."` khiến khách hàng lập tức nghi ngờ hệ thống làm chưa xong, không dám chuyển tiền.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ẩn hoàn toàn nút Google OAuth khi `GOOGLE_CLIENT_ID` chưa được cấu hình (hoặc hoàn thiện cấu hình Google OAuth 1 chạm ở bản chính thức). Đo lường: 0 lượt người dùng gặp thông báo "chờ gắn mã kết nối".
   4. **Vị trí/Tính năng cụ thể:** Form đăng ký OTP trong `LoginGate.tsx` cho người đi từ `/bang-gia`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Phải mở app Gmail kiểm tra mã OTP 6 số, trên máy RAM 3GB (Redmi 12C) khi chuyển qua app Gmail rồi quay lại Chrome thì tab Chrome bị load lại, mất hết email/mật khẩu vừa gõ!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Lưu tạm trường email & tên đã gõ trong `sessionStorage` để khi trình duyệt Mobile reload sau khi sang lấy OTP không bị xóa trắng form. Đo lường: tăng tỷ lệ hoàn tất đăng ký OTP trên Android RAM thấp thêm ≥ 30%.
   5. **Vị trí/Tính năng cụ thể:** Chế độ "Học thử không cần đăng ký" (Guest Preview) từ `/bang-gia` & `/gioi-thieu`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên đi từ link chia sẻ chưa tin app ngay, muốn bấm thử 5 câu đề thật + nghe thử 1 câu Cô My trước khi phải nhập email lấy OTP rồi mới quyết định mua gói.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Mở nút **"Làm thử 5 câu TOEIC ngay không cần đăng nhập"** dẫn vào 5 câu mini-demo có sẵn âm thanh Listening và lời giải Cô My mẫu ngay tại `/gioi-thieu` và `/bang-gia`. Đo lường: tăng tỷ lệ đăng ký tài khoản có chất lượng (làm ≥ 1 bài) thêm ≥ 25%.

---

### U138 — Tạ Khánh Linh (Sinh viên Kiểm toán, suýt chuyển nhầm 149k vì modal mặc định chọn sẵn gói 3 tháng)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U138` — Sinh viên cân nhắc mua gói (cẩn thận từng đồng, thi cuối tháng sau nên chỉ muốn mua đúng 1 tháng).
   - **Trình độ & Ngân sách học/tháng:** Năm 4 Kiểm toán, Học viện Tài chính (Hà Nội); TOEIC ~630, cần 750+ trong 4 tuần để nộp đơn Big4 đợt tuyển thực tập; ngân sách rõ ràng 59k.
   - **Thiết bị & Bối cảnh thật:** MacBook Air + iPhone 13; dùng MB Bank.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Chỉ cần 1 tháng gói Pro (59k) để luyện bộ `750–850` và hỏi Cô My Part 7; rất ghét các giao diện cố tình mặc định chọn sẵn gói đắt tiền hơn (dark pattern).
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Mở `AccountProfileModal` trong app → bấm nút `Nâng cấp / Mã CLB` → `BillingCheckoutModal` bật lên với **`initialSku = 'pro_quarter'`** (mặc định chọn sẵn `Gia Sư Pro · 3 tháng — 149.000đ` có gắn nhãn `Phổ biến`) → Khánh Linh quen tay bấm nhanh `Tạo mã VietQR thanh toán ngay` → đến lúc đưa iPhone lên quét MB Bank mới giật mình thấy số tiền là **149.000đ** thay vì 59.000đ → bấm quay lại `← Chọn gói khác hoặc đổi mã giảm giá` → chọn lại `Gia Sư Pro · 1 tháng (59.000đ)` rồi mới quét → **Quyết định: Mua `Gia Sư Pro 59k/tháng`** (nhưng hơi khó chịu vì suýt trả nhầm).
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Có nút `← Chọn gói khác hoặc đổi mã giảm giá` rõ ràng giúp quay lại đổi gói ngay không bị kẹt đơn cũ; (2) Đề `750–850` có lời giải tiếng Việt kèm dẫn chứng câu trích dẫn rất sát bài đọc; (3) Mở khóa gói tức thì sau khi chuyển khoản MB Bank.
   - **Câu nói cửa miệng/cảm xúc thật:** *"May mà lúc giơ MB Bank lên mình còn liếc lại số tiền 149k, mở từ tài khoản ra nó tự tích sẵn gói 3 tháng đắt nhất làm suýt chuyển nhầm!"*
   - **Đánh giá:** Điểm hài lòng **7.4/10** · Xác suất quay lại **82%** · Xác suất trả tiền **78%** (Chọn **Gia Sư Pro 59k/tháng**).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Màn hình bước 2 VietQR (`billing-qr-panel`) trong `BillingCheckoutModal`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đã sinh mã QR ở bước 2, giao diện chỉ hiện `Số tiền cần chuyển` và `Nội dung chuyển khoản`, **KHÔNG HIỂN THỊ TÊN GÓI & THỜI HẠN** đang thanh toán (VD: `Gia Sư Pro · 3 tháng — 90 ngày`). Người dùng bấm nhanh rất dễ chuyển nhầm tiền cho gói mình không định mua.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị dòng tóm tắt đơn hàng nổi bật ngay phía trên mã QR: **`Đơn hàng: Gia Sư Pro · 1 tháng (30 ngày) — 59.000đ`** để khách kiểm tra chéo trước khi quét. Đo lường: giảm về 0% sự cố khiếu nại chuyển nhầm gói.
   2. **Vị trí/Tính năng cụ thể:** Nút `Tạo mã VietQR thanh toán ngay` tại bước 1 `BillingCheckoutModal`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nút submit chỉ ghi chung chung `"Tạo mã VietQR thanh toán ngay"` mà không nhắc lại tên gói & giá tiền đang chọn, làm người dùng dễ bỏ qua việc modal đang chọn sẵn gói 149k.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đổi nhãn nút động theo SKU đang chọn: **`Tạo mã VietQR — 59.000đ (Pro 1 tháng)`** hoặc **`Tạo mã VietQR — 149.000đ (Pro 3 tháng)`**. Đo lường: giảm ≥ 70% tỷ lệ bấm tạo QR xong phải bấm `← Chọn gói khác` để sửa lại.
   3. **Vị trí/Tính năng cụ thể:** Thứ tự hiển thị & trạng thái mặc định của 3 SKU trong `BillingCheckoutModal`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi mở từ `AccountProfileModal` (nơi người dùng chưa hề chọn gói nào trước đó), modal chọn sẵn `pro_quarter` (149k) thay vì để người dùng thấy rõ ranh giới so sánh giữa 3 lựa chọn (149k/năm vs 59k/tháng vs 149k/3 tháng).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung radio circle rõ ràng bên trái mỗi thẻ SKU và tô rõ đơn vị thời hạn (`12 tháng` / `1 tháng` / `3 tháng`) ngay dưới giá tiền để tránh nhầm lẫn thị giác. Đo lường: tăng tốc độ đọc chọn đúng gói ngay lần đầu lên ≥ 92%.
   4. **Vị trí/Tính năng cụ thể:** Hủy đơn cũ khi bấm `← Chọn gói khác hoặc đổi mã giảm giá` (`BillingCheckoutModal` dòng 615).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi khách bấm quay lại chọn gói khác rồi tạo đơn mới 59k, đơn 149k cũ vẫn nằm trạng thái `pending` trên server; nếu khách tạo nhiều lần để thử mã giảm giá còn có thể dính rate-limit `429 Bạn tạo đơn quá nhanh` (`API_RATE_LIMITS.authWrite`).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi bấm quay lại đổi gói, gọi nhẹ endpoint hủy đơn pending cũ (nếu chưa thanh toán) hoặc chỉ sinh đơn PayOS thật sau khi người dùng đã kiểm tra xong mã giảm giá. Đo lường: giảm ≥ 80% số đơn rác `pending` trên hệ thống PayOS và 0 lỗi 429 cho khách thật.
   5. **Vị trí/Tính năng cụ thể:** Lời giải Part 7 ở bộ `WordNest TOEIC 750–850 · Bộ 1` (sản phẩm chính khách trả 59k để học).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nhiều câu đọc hiểu đôi/ba (double/triple passages) ở Part 7 chỉ có lời giải tĩnh dài ~143 ký tự, chưa chỉ rõ câu dẫn chứng nằm ở đoạn văn số mấy (Email 1 hay Bảng giá 2), buộc Khánh Linh phải tốn lượt Cô My để hỏi vị trí dẫn chứng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Chuẩn hóa trường `evidenceQuote` cho Part 7 ghi rõ nguồn đoạn (`[Đoạn 2 - Bảng báo giá]: "..."`) giúp học viên đối chiếu tức thì trong 3 giây. Đo lường: tăng điểm đánh giá chất lượng lời giải bộ 750–850 lên ≥ 8.8/10.

---

### U139 — Cao Minh Nhật (Sinh viên Khoa học Máy tính UIT, mê BYOK nhưng ức chế vì Free không cho test)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U139` — Sinh viên cân nhắc mua gói (sinh viên IT dùng Linux, cực kỹ tính về bảo mật API key & kiến trúc thanh toán).
   - **Trình độ & Ngân sách học/tháng:** Năm 2 Khoa học Máy tính, ĐH Công nghệ Thông tin (UIT - ĐHQG TP.HCM); TOEIC ~700, mục tiêu 900+; tự lập bằng học bổng và freelance nhỏ.
   - **Thiết bị & Bối cảnh thật:** Laptop chạy Ubuntu Linux (Chrome) + Google Pixel 6a; dùng TPBank.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Rất ủng hộ mô hình indie dev Việt Nam làm sản phẩm sạch bản quyền, muốn mua `Tự Học 149k/năm` để dùng BYOK, nhưng cần biết rõ API key của mình có bị gửi lưu lên server WordNest hay chỉ lưu trên trình duyệt/máy cá nhân không.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Đọc kỹ `/dieu-khoan`, `/chinh-sach-bao-mat` và `PersonalGeminiKeyWizard` trong `AccountProfileModal` → thấy `PersonalGeminiKeyWizard` khóa input ở gói Free nhưng vẫn có thông điệp lưu an toàn trên máy bạn → sang `BillingCheckoutModal` chọn `Tự Học · 1 năm (149.000đ)` → thanh toán bằng TPBank quét QR từ màn hình Linux → kích hoạt xong lập tức dán khóa Gemini cá nhân vào `PersonalGeminiKeyWizard` bấm `Kiểm tra khóa ngay` thấy báo đèn xanh → **Quyết định: Mua `Tự Học 149k/năm`**.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Có bản Linux/Web mượt mà, phím tắt bàn phím trên Flashcard và `Ctrl+K` CommandPalette rất sướng tay; (2) Cho phép BYOK chỉ với 149k/năm, không ép mua gói AI đắt tiền hàng tháng; (3) Kho đề 100% sạch bản quyền và có chế độ Dark Mode đẹp.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Ủng hộ dev Việt làm app tử tế 149k/năm ngay! Nhưng nên ghi rõ ngay trong mục dán API key là key chỉ lưu cục bộ hay có đồng bộ cloud không để dân IT đỡ phải mở DevTools soi network."*
   - **Đánh giá:** Điểm hài lòng **7.8/10** · Xác suất quay lại **87%** · Xác suất trả tiền **85%** (Chọn **Tự Học 149k/năm**).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Cam kết bảo mật API key trong `PersonalGeminiKeyWizard.tsx` và `/chinh-sach-bao-mat`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `PersonalGeminiKeyWizard` ghi *"Đã lưu an toàn trên máy bạn"* nhưng lại lưu vào `cloudSync.geminiApiKey` của store; người rành công nghệ rất nhạy cảm về việc liệu key cá nhân có bị đẩy lên database cloud hay bị log trên server khi gọi `/api/exam-tutor` không.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị hộp cam kết bảo mật minh bạch ngay dưới ô nhập khóa: *"Khóa chỉ lưu cục bộ (localStorage/thiết bị này), chỉ truyền qua HTTPS header lúc gọi AI và tuyệt đối không lưu log trên máy chủ WordNest"*. Đo lường: tăng độ tin tưởng gắn khóa BYOK ở nhóm sinh viên công nghệ lên ≥ 90%.
   2. **Vị trí/Tính năng cụ thể:** Chế độ kiểm tra khóa thử trước khi mua gói `Tự Học` trong `PersonalGeminiKeyWizard`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở tài khoản Free, toàn bộ ô nhập bị `disabled`, người dùng có sẵn API key không thể kiểm tra xem key của mình có tương thích model hiện tại của WordNest (`gemini-2.5-flash` / `flash-lite`) trước khi trả 149k hay không.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Mở nút **"Kiểm tra tính tương thích khóa (Test ping)"** cho cả tài khoản Free, hiện độ trễ (ms) & trạng thái hợp lệ, rồi mới hiện nút `Mở khóa dùng vĩnh viễn với gói Tự Học (149k/năm)`. Đo lường: tăng tỷ lệ chốt gói `self_study_year` từ người mở wizard lên ≥ 35%.
   3. **Vị trí/Tính năng cụ thể:** Thông báo khi dùng BYOK trong `TutorDrawerPanel`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi gắn khóa cá nhân thành công, khi chat với Cô My trong phòng thi, giao diện không có huy hiệu nhỏ phân biệt lượt đó đang chạy bằng **"Khóa cá nhân (0 trừ lượt gói)"** hay **"Lượt hệ thống (Aoede)"**, khiến người dùng không yên tâm liệu key của mình đã thực sự được dùng chưa.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị pill trạng thái nhỏ ở góc khung chat Cô My: `🔑 Đang dùng khóa Gemini cá nhân · Không trừ lượt gói` (kèm nút tắt/bật nhanh để khi muốn nghe 3 lượt giọng Aoede miễn phí mỗi ngày của hệ thống vẫn chuyển lại được!). Đo lường: tăng mức độ hài lòng của nhóm BYOK lên ≥ 9/10.
   4. **Vị trí/Tính năng cụ thể:** Trạng thái `bankInfo` trong `BillingCheckoutModal` bước 2.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi tạo QR PayOS, server đã trả `bankInfo` trong JSON response (Nhật mở Network tab thấy có!) nhưng frontend lại bỏ quên không hiển thị ra màn hình — trông như một lỗi sót code chưa hoàn thiện.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị đầy đủ `bankInfo` (ánh xạ mã BIN sang tên ngân hàng đầy đủ) + nút tải ảnh QR + nút mở `checkoutUrl` ở bước 2 `BillingCheckoutModal`. Đo lường: 100% dữ liệu hữu ích từ API PayOS được hiển thị minh bạch trên UI.
   5. **Vị trí/Tính năng cụ thể:** Mục `Lộ trình & Độ khó` của bộ đề `850–990 · Bộ 1` trên `/bang-gia`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên mục tiêu 900+ thấy cả kho 5 bộ đề chỉ có duy nhất **1 bộ** `850–990` (100 LC + 100 RC) nên hơi băn khoăn mua 1 năm thì sau khi làm xong bộ 850–990 trong 1 tuần sẽ luyện gì tiếp.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn nhãn lộ trình phát hành bộ đề nâng cao (VD: `850–990 Bộ 2` dự kiến ra mắt OTA quý tới, tự động tặng miễn phí cho gói 1 năm) ngay trong `ExamView` và `/bang-gia`. Đo lường: tăng tỷ lệ mua gói 1 năm của nhóm mục tiêu 800+ thêm ≥ 20%.

---

### U140 — Đoàn Ngọc Ánh (Sinh viên TMĐT dùng 3 thiết bị cá nhân, khó chịu vì bị đá văng phiên)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U140` — Sinh viên cân nhắc mua gói (dùng 3 thiết bị cá nhân: Laptop + iPad + iPhone, không share cho ai).
   - **Trình độ & Ngân sách học/tháng:** Năm 3 Thương mại Điện tử, ĐH Kinh tế Đà Nẵng; TOEIC ~550, mục tiêu 750+; tự bán mỹ phẩm/phụ kiện online kiếm 4–5 triệu/tháng nên sẵn sàng trả 149k/3 tháng.
   - **Thiết bị & Bối cảnh thật:** Laptop Windows để làm đề full ở bàn, iPad Air để đọc Part 7 & nghe video trên giường, iPhone 12 Pro để ôn FSRS lúc chờ xe/ngồi quán cà phê; dùng Techcombank.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Mua gói hoàn toàn để dùng 1 mình, không hề chia sẻ cho bạn bè, nhưng vì có cả iPad nên thường xuyên chạm ngưỡng tối đa 2 thiết bị.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Rất ưng giao diện & Cô My nên mua luôn `Gia Sư Pro 149k/3 tháng` qua VietQR Techcombank → sau khi mua xong đăng nhập trên Laptop (máy 1), iPhone (máy 2), tối lên giường mở iPad Air (máy 3) đọc bài thì sáng hôm sau mở Laptop làm đề bị tự động đăng xuất mất phiên → phải đăng nhập lại Laptop thì tối iPad lại văng ra → vào `/dieu-khoan` mới thấy luật cứng `maxActiveDevices = 2` áp cho cả gói Pro → **Quyết định: Đã mua `Gia Sư Pro 149k/3 tháng`** (nhưng bị giảm điểm hài lòng rõ rệt sau khi dùng).
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Giao diện trên iPad và Laptop hiển thị bài đọc + Cô My song song rất đã mắt; (2) Có nút `Đồng bộ ngay` trong `AccountProfileModal` giúp chuyển qua lại giữa các thiết bị ít bị lệch tiến độ; (3) Giá 149k/3 tháng rất mềm so với các app tiếng Anh khác.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Mình trả tiền đàng hoàng dùng một mình chứ có share cho ai đâu, sinh viên bây giờ có thêm cái iPad học bài mà cứ mở iPad là nó đá văng Laptop ra, ngày nào cũng phải đăng nhập lại bực dễ sợ!"*
   - **Đánh giá:** Điểm hài lòng **7.3/10** · Xác suất quay lại **80%** · Xác suất trả tiền **76%** (Chọn **Gia Sư Pro 149k/3 tháng**).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Giới hạn `maxActiveDevices: 2` cho gói `Gia Sư Pro` (`src/lib/plan-entitlements.ts` dòng 91) và bảng giá `/bang-gia`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Gói Free và Tự Học giới hạn 2 thiết bị là hợp lý, nhưng khách trả tiền gói cao nhất (`Gia Sư Pro`) có hệ sinh thái cá nhân phổ biến gồm Laptop + Điện thoại + iPad/Tablet bị đánh đồng hạn mức 2 thiết bị, tạo trải nghiệm bị phạt oan vì chính sách chống share.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nâng hạn mức gói `Gia Sư Pro` lên **3 thiết bị (nhưng chỉ 1 phiên học/AI hoạt động đồng thời tại một thời điểm — concurrent active session = 1)** để chống share mà vẫn cho phép 1 cá nhân dùng mượt Laptop + Phone + iPad. Đo lường: tăng điểm hài lòng và tỷ lệ gia hạn của nhóm người dùng đa thiết bị lên ≥ 90%.
   2. **Vị trí/Tính năng cụ thể:** Giao diện thông báo tại bước đăng nhập thiết bị thứ 3 (`LoginGate`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện tại khi đăng nhập máy thứ 3, hệ thống âm thầm đá văng máy cũ nhất mà không hỏi người dùng muốn đá máy nào (VD: đang muốn giữ Laptop + iPad và tạm thoát iPhone, nhưng hệ thống lại tự đá Laptop đang mở sẵn đề thi!).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi phát hiện đăng nhập vượt `maxActiveDevices`, hiện hộp thoại chọn nhanh: *"Tài khoản đã đủ 2 thiết bị. Chọn 1 thiết bị để đăng xuất và tiếp tục trên máy này:"* (liệt kê tên 2 thiết bị đang hoạt động). Đo lường: giảm ≥ 80% sự cố mất phiên trên máy đang làm bài dở.
   3. **Vị trí/Tính năng cụ thể:** Tên hiển thị thiết bị (`dev.deviceLabel`) trong `AccountProfileModal`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên nhiều trình duyệt iPadOS (Safari desktop mode), iPad thường bị nhận diện nhầm thành máy Mac/Desktop khiến người dùng nhìn danh sách 2 thiết bị giống nhau không phân biệt nổi cái nào là iPad, cái nào là Laptop để thu hồi.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cho phép người dùng **đặt biệt danh (rename)** cho từng thiết bị của mình (VD: `"Laptop bàn học"`, `"iPad Air của Ánh"`) ngay trong `AccountProfileModal`. Đo lường: giảm 100% thao tác thu hồi nhầm thiết bị.
   4. **Vị trí/Tính năng cụ thể:** Bảng so sánh 4 cột trên `/bang-gia` dòng `Số thiết bị đăng nhập đồng thời`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Dòng cuối bảng so sánh ghi cả 4 cột đều là `2 thiết bị`, nhưng khi đọc nhanh trên Mobile thẻ `Gia Sư Pro` chỉ ghi nhỏ ở dòng cuối cùng `Đồng bộ 2 thiết bị` khiến Ngọc Ánh mua xong mới tá hỏa phát hiện iPad bị văng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nếu giữ giới hạn thiết bị, nhấn mạnh rõ bằng icon nhỏ cạnh mục thiết bị *(1 Máy tính + 1 Điện thoại/Tablet)* và nêu rõ trong FAQ cách chuyển đổi máy không mất dữ liệu nháp. Đo lường: giảm ≥ 60% phản hồi bất ngờ về giới hạn thiết bị sau khi mua.
   5. **Vị trí/Tính năng cụ thể:** Cảnh báo mất bài nháp chưa đồng bộ khi bị đá phiên thiết bị cũ.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nếu Laptop đang làm dở bài thi (hoặc vừa ôn 20 thẻ FSRS nhưng chưa kịp sync xong) mà mở iPad làm phiên Laptop bị đá, lần sau đăng nhập lại Laptop người dùng rất lo mất tiến độ vừa làm.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tự động giữ nguyên hàng đợi `offline-sync-queue` trên thiết bị cũ cho tới khi đăng nhập lại cùng tài khoản rồi mới đẩy đồng bộ (merge), đồng thời hiện toast *"Đã khôi phục & đồng bộ X thay đổi từ phiên trước"*. Đo lường: 0 trường hợp mất bài nháp do chuyển đổi giữa các thiết bị cá nhân.

---

### U141 — Nguyễn Tiến Dũng (Sinh viên Ô tô, bối rối trước 2 gói cùng giá 149k và sợ nâng hạng mất ngày cũ)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U141` — Sinh viên cân nhắc mua gói (rối khi so sánh 2 gói cùng giá tiền `149.000đ`, sợ chọn sai mất tiền).
   - **Trình độ & Ngân sách học/tháng:** Năm 4 Kỹ thuật Ô tô, ĐH Công nghiệp Hà Nội (HaUI, quê Nghệ An); TOEIC ~440, cần 550 ra trường trong 6 tháng tới; trợ cấp 2,5 triệu/tháng, ngân sách tối đa 150k.
   - **Thiết bị & Bối cảnh thật:** Samsung Galaxy A34 + Laptop Dell cũ; dùng BIDV.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Chỉ có đúng 150k để mua 1 lần duy nhất; đứng giữa hai gói đều đúng `149.000đ` là **`Tự Học (1 năm)`** và **`Gia Sư Pro (3 tháng)`**, cực kỳ phân vân không biết lỡ mua `Tự Học 1 năm` rồi 2 tháng nữa trước lúc thi muốn nâng lên `Pro 1 tháng (59k)` thì 10 tháng `Tự Học` còn lại có bị xóa mất không.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Chạm trần câu 16 giải thích ở bộ `450–550` → mở `/bang-gia` thấy cột 2 ghi `149.000đ / năm`, cột 3 cũng ghi `149.000đ / 3 tháng` → đọc hết 4 câu FAQ dưới `/bang-gia` và đọc tiếp `/chinh-sach-hoan-tien` → thấy chỉ nói *"nếu đang còn ngày sử dụng của cùng hạng gói và mua gia hạn thêm, hệ thống tự động cộng nối tiếp"* chứ hoàn toàn không đề cập chuyện nâng từ `Tự Học` lên `Gia Sư Pro` (thực tế logic `computeNextExpirationIso` chỉ giữ ngày cũ khi `currentPlanTier === nextPlanTier`) → sợ chọn sai 1 trong 2 gói 149k sẽ hối hận nên đóng trang để suy nghĩ thêm → **Quyết định: Chưa mua (tê liệt lựa chọn giữa 2 gói đồng giá 149k)**.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Cả hai gói đều gói gọn dưới 150k rất hợp tầm tiền sinh viên xa nhà; (2) Bảng so sánh 4 cột tô nổi bật cột `Gia Sư Pro` dễ nhìn; (3) Phần `Ôn nhanh trước khi thi` (`ExamWarmupModal`) với từ vựng trọng tâm làm Dũng rất thích.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Cả Tự Học 1 năm với Gia Sư Pro 3 tháng đều đúng 149k, nhìn đau hết cả đầu! Mua 1 năm thì sợ ít lượt Cô My, mua 3 tháng thì sợ chưa thi kịp hết hạn, mà mua 1 năm rồi muốn bù tiền lên Pro lại không thấy ghi chỗ nào cho nâng!"*
   - **Đánh giá:** Điểm hài lòng **6.6/10** · Xác suất quay lại **70%** · Xác suất trả tiền **38%** (Chưa mua vì tê liệt quyết định giữa 2 gói 149k và thiếu lộ trình nâng hạng bảo lưu).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Logic nâng hạng gói trong `src/lib/payos.server.ts` (`computeNextExpirationIso`) và quy định trên `/bang-gia`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi người dùng đã mua `self_study` (365 ngày) mà mua thêm `pro_month` (30 ngày), hệ thống không bảo lưu phần ngày `self_study` còn lại (do khác `planTier`), khiến người dùng bị thiệt hại nặng nếu mua Tự Học trước rồi mới muốn dùng thêm Pro lúc ôn nước rút.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung cơ chế **Bảo lưu ngày gói Tự Học (Plan Stack/Pause)** hoặc **Addon nạp thêm gói 200 lượt Cô My (39k)** dành riêng cho người đang ở gói `Tự Học 1 năm`, và công bố nổi bật ngay dưới thẻ Tự Học: *"Mua Tự Học trước, sau muốn thêm lượt Cô My chỉ cần nâng Pro mà KHÔNG mất ngày Tự Học cũ"*. Đo lường: giảm ≥ 45% tỷ lệ do dự không chọn được giữa 2 gói 149k.
   2. **Vị trí/Tính năng cụ thể:** Giao diện so sánh 2 gói đồng giá `149.000đ` trên `/bang-gia` (`PricingInteractive.tsx`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Đặt 2 thẻ cạnh nhau cùng con số lớn **`149.000đ`** mà không có hộp phân loại đối tượng trực quan (`Chọn Tự Học nếu...` vs `Chọn Gia Sư Pro nếu...`) gây hiệu ứng tê liệt lựa chọn (choice paralysis) ở người nhạy cảm giá.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm một widget mini **"Giúp mình chọn gói trong 10 giây"** (2 câu hỏi: *Bao lâu nữa bạn thi?* & *Bạn cần Cô My giảng bài nhiều không?*) tự đánh dấu gói khuyên dùng và giải thích ngắn gọn 1 câu. Đo lường: tăng tỷ lệ bấm CTA từ `/bang-gia` thêm ≥ 18%.
   3. **Vị trí/Tính năng cụ thể:** Gói nạp bổ sung (Top-up) lượt Cô My cho tài khoản `Tự Học`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Với sinh viên mất gốc (~440) ôn trong 6 tháng, 3 lượt Cô My/ngày ở gói Tự Học đôi khi hơi thiếu vào cuối tuần lúc làm full đề, nhưng nâng lên Pro 6 tháng lại tốn gần 300k — chưa có lựa chọn linh hoạt ở giữa.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Mở bán thêm gói lẻ **"Túi 100 lượt Cô My không hết hạn (29.000đ)"** dành riêng cho học viên đã mua gói Tự Học. Đo lường: tăng ARPU của nhóm khách `self_study` thêm ≥ 20%.
   4. **Vị trí/Tính năng cụ thể:** Câu hỏi FAQ số 2 trên `/bang-gia` (`Gói Tự Học và gói Gia Sư Pro khác nhau ở điểm nào?`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Câu trả lời hiện chỉ liệt kê lặp lại đúng thông số trên thẻ (149k/năm vs 59k/tháng vs 600 lượt) mà không đưa ra tình huống thực tế (VD: mất gốc nên chọn gì, thi sau 6 tháng nên chọn gì).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Viết lại FAQ số 2 theo kịch bản sinh viên thật: *"Mất gốc cần người giải thích kỹ từng câu sai & thi trong 1–3 tháng → Gia Sư Pro; Đã có nền khá hoặc ôn dài 6–12 tháng chỉ cần đề + lời giải + FSRS → Tự Học"*. Đo lường: giảm ≥ 30% thời gian đọc lặp qua lại giữa 2 thẻ 149k.
   5. **Vị trí/Tính năng cụ thể:** Hiển thị quyền lợi chi tiết trên `BillingCheckoutModal` bước 1.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trong modal thanh toán, mỗi SKU chỉ có đúng 1 dòng mô tả siêu ngắn (`subText`); riêng `Gia Sư Pro · 3 tháng` chỉ ghi `Tiết kiệm 16% (~49.600đ/tháng)` mà KHÔNG nhắc lại con số `600 lượt Cô My/tháng`, khiến người dùng mở từ `AccountProfileModal` không nhớ rõ Pro 3 tháng gồm gì.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị đủ 2 dòng ngắn cho `pro_quarter`: `Full 5 bộ đề + 600 lượt Cô My/tháng (200 Aoede)` và `Tiết kiệm 28.000đ (~49.600đ/tháng)`. Đo lường: tăng tỷ lệ hoàn tất chọn gói trong modal không cần thoát ra xem lại `/bang-gia` lên ≥ 90%.

---

### U142 — Mai Quỳnh Như (Sinh viên Y Dược Cần Thơ, lịch trực dày, mua Pro 3 tháng vì Cô My đọc giải thích)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U142` — Sinh viên cân nhắc mua gói (cực kỳ thiếu thời gian, mua để tối ưu 15–20 phút học mỗi đêm sau ca trực).
   - **Trình độ & Ngân sách học/tháng:** Năm 5 Y đa khoa, ĐH Y Dược Cần Thơ; TOEIC ~590, cần 700+ chuẩn bị hồ sơ nội trú/tốt nghiệp; chi tiêu tiết kiệm nhưng sẵn sàng trả 149k/3 tháng nếu thực sự tiết kiệm thời gian đọc giải thích.
   - **Thiết bị & Bối cảnh thật:** iPad Gen 9 + iPhone 14 (WiFi bệnh viện & phòng trọ); dùng Vietcombank.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Trực lâm sàng cả ngày về rất mỏi mắt, chỉ cần mở app làm 10–15 câu rồi bấm nghe giọng Cô My Aoede giảng nhanh thay vì phải ngồi tra từ điển và dò sách giải dày cộm.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Trải nghiệm chế độ `Học kèm AI (tutor)` trên iPad ở bộ `450–550 · Bộ 1`, nghe giọng Aoede của Cô My giải ngắn gọn 20 giây cực kỳ hợp gu lúc mỏi mắt → dùng hết 3 lượt ngày → vào `/bang-gia` xem bảng 4 cột → thấy gói `Gia Sư Pro 3 tháng (149k)` có 200 lượt giọng Aoede/tháng + 400 Hoài My + chế độ tối dịu mắt → mở `BillingCheckoutModal` trên iPad, lấy iPhone 14 mở Vietcombank quét QR → **Quyết định: Mua `Gia Sư Pro 149k/3 tháng`**.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Giọng Cô My Aoede ngắn gọn 3–4 câu, không lải nhải kiểu robot giúp học khuya lúc mỏi mắt cực nhàn; (2) Có sẵn nút chuyển `Tối (Dịu mắt)` và `Sáng (Giấy ấm)` trong `AccountProfileModal`; (3) Hỗ trợ đồng bộ mượt giữa iPad ở nhà và iPhone lúc nghỉ trưa ở viện.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Đi trực về mắt mờ hết rồi, 149 ngàn cho 3 tháng mà có Cô My đọc giải thích gọn lỏn hai chục giây là quá đáng tiền, đỡ phải căng mắt đọc sách giải!"*
   - **Đánh giá:** Điểm hài lòng **8.1/10** · Xác suất quay lại **88%** · Xác suất trả tiền **82%** (Chọn **Gia Sư Pro 149k/3 tháng**).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Trải nghiệm thanh toán trên iPad khi chỉ có 1 máy lúc trực viện (`BillingCheckoutModal`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Lúc ở phòng trực chỉ cầm iPhone, Quỳnh Như từng định mua từ hôm trước nhưng bị kẹt vì không lưu được ảnh QR vào album ảnh; phải đợi hôm sau về nhà có iPad mở web mới lấy iPhone quét được.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **"Lưu ảnh QR"** và hiện đầy đủ `Ngân hàng / Số tài khoản / Chủ tài khoản` có nút copy ngay dưới mã QR để người dùng chỉ mang 1 điện thoại mua ngay tại chỗ. Đo lường: giảm 50% độ trễ từ lúc mở checkout lần đầu đến lúc trả tiền thành công.
   2. **Vị trí/Tính năng cụ thể:** Tính năng **"Nghe lại giọng Cô My đã giảng"** trong `TutorDrawerPanel` (tối ưu quota đã trả tiền).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi học khuya nghe sót 1 câu Cô My giải thích rồi tắt đề, hôm sau mở lại câu đó muốn nghe lại giải thích cũ thì phải bấm hỏi lại tốn thêm 1 lượt trong 200 lượt Aoede đã mua.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cache lịch sử lời giảng & audio Cô My theo `(userId, examId, questionId)` để người dùng gói Pro xem/nghe lại câu đã từng hỏi hoàn toàn **0 tốn lượt**. Đo lường: giảm ≥ 25% số lượt hỏi trùng câu cũ và tăng cảm nhận "đáng tiền" ở gói Pro.
   3. **Vị trí/Tính năng cụ thể:** Thông báo trên `/bang-gia` về quyền lợi `Đi chợ Tự lắp đề` cho người chỉ có 15 phút/ngày.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên `/bang-gia`, bảng so sánh chỉ ghi khô cứng `Đi chợ tự lắp đề & Ôn từ trước khi thi: Cơ bản / Không giới hạn`, không giải thích rõ "Cơ bản" là bị khóa tối đa 15 câu còn trả phí mở 20–30 câu + luyện lại câu hay sai.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Ghi cụ thể trong bảng so sánh: Free là `Tối đa 15 câu/lần` và Tự Học/Pro là `Không giới hạn (tới 30 câu/lần + Luyện câu hay sai)`. Đo lường: tăng độ rõ ràng của bảng so sánh lên 100% không còn chữ mơ hồ kiểu "Cơ bản".
   4. **Vị trí/Tính năng cụ thể:** Nhắc nhở bảo vệ chuỗi học (Streak Freeze) cho khách trả phí khi bận trực đột xuất (`HomeView`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên Y trực 24 tiếng không thể vào app, nhưng gói Pro chưa có đặc quyền tặng thêm khiên `Streak Freeze` so với gói Free — thêm đặc quyền nhỏ này trên `/bang-gia` sẽ tăng giá trị cảm nhận của gói Pro rõ rệt.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung quyền lợi **"3 khiên bảo vệ chuỗi Streak Freeze/tháng"** cho gói Gia Sư Pro và hiển thị trên thẻ Pro ở `/bang-gia`. Đo lường: tăng tỷ lệ giữ chân Day-60 của khách mua gói 3 tháng thêm ≥ 15%.
   5. **Vị trí/Tính năng cụ thể:** Màn hình `HomeView` trên Mobile (dài 3.509px với 4 khối xếp chồng).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi đã nâng cấp lên Pro để học nhanh 15 phút/đêm, mở tab `Hôm nay` trên iPhone vẫn thấy 4 khối hướng dẫn/checklist dài ngoằng choán màn hình trước khi tới bài đề đang làm dở.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đẩy thẻ **"Tiếp tục bài đang học dở"** lên vị trí số 1 ngay dưới thanh mục tiêu ngày và tự thu gọn `StarterChecklistCard` sau khi hoàn thành hoặc khi người dùng bấm ẩn. Đo lường: giảm số thao tác chạm để vào lại bài thi đang làm dở từ 3–4 bước xuống 1 chạm.

---

### U143 — Lâm Quốc Khánh (Sinh viên Cao đẳng FPT thiết kế đồ họa, mua Pro 1 tháng test hiệu quả & soi thẩm mỹ)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U143` — Sinh viên cân nhắc mua gói (nhạy cảm về giao diện thẩm mỹ — giao diện chỉnh chu thì mới tin thương hiệu thật).
   - **Trình độ & Ngân sách học/tháng:** Năm 2 Thiết kế Đồ họa, CĐ FPT Polytechnic TP.HCM; TOEIC ~450, cần 550+ để làm việc ở agency; làm freelance thiết kế poster 3,5 triệu/tháng.
   - **Thiết bị & Bối cảnh thật:** MacBook Pro 2019 + iPhone 11; dùng VPBank NEO.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Rất khắt khe về độ chỉn chu của sản phẩm — thấy web nào thiết kế ẩu, chữ lỗi font hoặc ảnh vỡ là tự động nghĩ "web lừa đảo/làm dở" không bao giờ trả tiền; muốn thử 59k 1 tháng trước xem thực tế lên điểm không.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Ấn tượng rất tốt với phong cách màu Giấy ấm + Xanh rừng Oxford trên `/gioi-thieu` và `/bang-gia` → nhưng lúc lướt tab `Nghe video` (`DictationView`) khi mạng hơi chập chờn thấy loạt ảnh thumbnail YouTube bị vỡ khung không có ảnh fallback, và trên `/gioi-thieu` thấy badge vẫn ghi `WordNest v3.0` trong khi app là `v3.1.0` → hơi phân vân nhưng vì giá 59k thấp và phần phòng thi + Vocab Arcade thiết kế đẹp nên quyết định mở `BillingCheckoutModal` mua 1 tháng thử → quét VPBank thành công → **Quyết định: Mua `Gia Sư Pro 59k/tháng`**.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Ngôn ngữ thiết kế Warm Paper + Serif Display cực có gu, không bị công nghiệp hay sặc sỡ trẻ con như nhiều app học tiếng Anh khác; (2) 6 mini-game trong `VocabArcadeView` có ảnh bìa đẹp, mượt 60fps; (3) Gói 59k/tháng vừa đủ nhỏ để mạnh dạn thử nghiệm 30 ngày.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Nhìn màu giấy ấm với typography trên trang bảng giá là biết team có đầu tư nghiêm túc chứ không phải web rác, nhưng sửa gấp mấy cái ảnh thumbnail YouTube bị vỡ lúc mạng lag kẻo mất uy tín nha!"*
   - **Đánh giá:** Điểm hài lòng **7.5/10** · Xác suất quay lại **80%** · Xác suất trả tiền **74%** (Chọn **Gia Sư Pro 59k/tháng**).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Ảnh thumbnail 18 video trong `DictationView` khi mạng yếu hoặc chặn `i.ytimg.com`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi ảnh YouTube tải lỗi, giao diện hiện biểu tượng ảnh vỡ thô kệch suốt 18 thẻ video — với người dùng nhạy cảm thương hiệu, lỗi ảnh vỡ là tín hiệu mạnh nhất khiến họ nghĩ "app bị lỗi/bỏ hoang" và không dám trả tiền.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung `onError` fallback sang ảnh placeholder SVG theo chủ đề (TED / Music / Daily) đồng bộ palette Warm Paper + Oxford Forest và hỗ trợ lazy-load mượt. Đo lường: 0 thẻ ảnh vỡ trên mọi điều kiện mạng (`brokenImgs = 0`).
   2. **Vị trí/Tính năng cụ thể:** Hero badge trên `/gioi-thieu` (`WordNest v3.0`) và các nhãn IELTS sót lại ở `VocabDeckLibrary` (8 bộ IELTS) & `DictationView` (1 video nhãn `IELTS`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Bảng giá và trang giới thiệu định vị 100% TOEIC-First (`NEXT_PUBLIC_SHOW_IELTS=false`), nhưng trong app vẫn lộ 8 bộ từ IELTS và 1 video gắn nhãn IELTS, còn trang giới thiệu ghi bản cũ `v3.0` — tạo cảm giác thiếu đồng bộ sản phẩm trước khi khách rút ví.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Đồng bộ số phiên bản `v3.1.0` tự động từ `package.json`, và gắn lọc nhất quán cờ `SHOW_IELTS_TRACK` cho cả `VocabDeckLibrary` lẫn `DictationView` (hoặc ghi chú rõ "Từ vựng học thuật mở rộng"). Đo lường: 100% nhất quán thông điệp thương hiệu giữa `/gioi-thieu`, `/bang-gia` và trong app.
   3. **Vị trí/Tính năng cụ thể:** Trạng thái thẻ `Gia Sư Pro` nổi bật trên `/bang-gia` (Mobile `390×844`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trên Mobile, thứ tự 4 thẻ xếp dọc là `Trải Nghiệm → Tự Học → Gia Sư Pro → CLB`, người dùng phải cuộn qua 2 thẻ dài mới thấy thẻ `Gia Sư Pro` nổi bật; bảng so sánh ở dưới buộc vuốt ngang trên nền 560px không dính (sticky) cột tên tính năng bên trái nên vuốt sang cột Pro/CLB là quên mất dòng đó là tính năng gì!
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm `sticky left-0` cho cột đầu tiên (`Tính năng`) trong bảng so sánh trên `/bang-gia` để khi vuốt ngang trên điện thoại luôn đối chiếu được đúng dòng. Đo lường: tăng tỷ lệ tương tác bảng so sánh trên Mobile thêm ≥ 30%.
   4. **Vị trí/Tính năng cụ thể:** Trải nghiệm xem trước giao diện thật ngay trên `/bang-gia`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trang `/bang-gia` toàn chữ và thẻ giá (4.649 ký tự), không có 1 khung hình minh họa thực tế nào về Phòng thi, Sổ từ FSRS hay Thẻ chứng nhận HD để sinh viên thấy "mình đang trả tiền cho thứ đẹp và xịn cỡ nào".
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm dải hình minh họa gọn 3 thẻ (Phòng thi + Cô My, Sổ từ FSRS, Thẻ chứng nhận HD) phía trên bảng so sánh trên `/bang-gia`. Đo lường: tăng tỷ lệ mở `BillingCheckoutModal` từ `/bang-gia` thêm ≥ 12%.
   5. **Vị trí/Tính năng cụ thể:** Touch targets trên thẻ đề `ExamView` và `TutorDrawerPanel` trên Mobile (`390×844`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Nút `Listening (LC)` / `Reading (RC)` trên thẻ đề cao chỉ 24px, nút chuyển câu `‹ / ›` trong `TutorDrawerPanel` là 28×28px — trên iPhone 11 bấm hay trượt, làm giảm cảm giác cao cấp ngay sau khi vừa trả 59k.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nâng toàn bộ nút tương tác chính trên `ExamView` và `TutorDrawerPanel` lên tối thiểu `36–44px` theo chuẩn Apple HIG trên Mobile. Đo lường: giảm ≥ 50% lỗi bấm nhầm nút trên Mobile và tăng điểm cảm nhận độ hoàn thiện lên ≥ 8.5/10.

---

### U144 — Dương Thị Hồng Nhung (Sinh viên Thái Nguyên ngân sách siêu eo hẹp, muốn gói mini 19k–29k)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U144` — Sinh viên cân nhắc mua gói (nhạy cảm giá mức tối đa, thu nhập hạn chế ở tỉnh).
   - **Trình độ & Ngân sách học/tháng:** Năm 3 Kế toán, ĐH Kinh tế & Quản trị Kinh doanh Thái Nguyên; TOEIC ~380, cần 450 ra trường; trợ cấp gia đình 2,2 triệu/tháng, sau tiền trọ & ăn uống chỉ dư tối đa 50k–70k/tháng cho toàn bộ chi tiêu phát sinh.
   - **Thiết bị & Bối cảnh thật:** Oppo A57 (chỉ dùng điện thoại, WiFi nhà trọ); dùng Agribank.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Rất thích app vì giải thích dễ hiểu hơn tự đọc sách, nhưng bỏ một cục 149k là quá nặng trong 1 tháng, còn 59k/tháng cũng bằng gần 2 ngày tiền ăn nên cực kỳ đắn đo.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Học hết bộ `450–550 · Bộ 1` (nhưng từ câu 16 không xem được giải thích) → vào `/bang-gia` xem có gói nào rẻ hơn 59k (như 19k–29k/tháng hoặc mua lẻ 1 bộ đề) không → thấy mức thấp nhất trả ngay là `59.000đ/tháng` hoặc trả 1 cục `149.000đ/năm` → kiểm tra ví Agribank thấy cuối tháng còn chưa tới 100k → đành quay lại dùng tiếp bản Free (chỉ làm Đi chợ 15 câu/lần và hỏi 3 lượt Cô My/ngày) → **Quyết định: Chưa mua (vượt quá khả năng chi trả tức thời trong tháng)**.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Gói Free `0đ trọn đời` vẫn cho hỏi 3 lượt Cô My mỗi ngày và làm Đi chợ 15 câu/lần — rất nhân văn với sinh viên tỉnh không có tiền; (2) Giải thích 15 câu đầu dễ hiểu, không dùng từ hàn lâm; (3) Gói Tự Học 149k/năm tính ra mỗi tháng chỉ 12.400đ, nếu tiết kiệm được vài tháng sẽ mua.
   - **Câu nói cửa miệng/cảm xúc thật:** *"App tốt lắm mà cuối tháng trong thẻ còn có 85 ngàn, ước gì có gói 25 ngàn mở riêng lời giải 1 bộ đề hoặc gói Tự Học 3 tháng 49 ngàn thì mình quất liền không phải đợi!"*
   - **Đánh giá:** Điểm hài lòng **6.4/10** · Xác suất quay lại **68%** · Xác suất trả tiền **15%** (Chưa mua ngay vì thiếu mức giá đầu vào siêu nhỏ 25k–49k).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Cơ cấu gói cước `Tự Học` trong `src/lib/billing-catalog.ts` và `/bang-gia`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Gói `Tự Học` hiện chỉ bán duy nhất chu kỳ **1 năm (149.000đ)** trả 1 lần; sinh viên ngân sách 2,2tr/tháng dù biết tính ra rẻ (~12k/tháng) nhưng vẫn không xoay nổi 149k trong 1 lần chi.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung gói **Tự Học · 3 tháng (49.000đ)** hoặc **Gói Mở Lời Giải & Kho Đề 1 tháng (29.000đ)** cho sinh viên tỉnh có ngưỡng chi trả dưới 50k/lần. Đo lường: mở khóa thêm ≥ 15% phân khúc sinh viên ngân sách < 2,5tr/tháng chuyển đổi sang trả phí.
   2. **Vị trí/Tính năng cụ thể:** Giới hạn `100 từ FSRS` ở gói Free (`canAddFsrsWord`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi người dùng Free đạt 100 từ và không đủ tiền mua ngay, nếu muốn lưu từ mới gặp trong đề thì app chỉ chặn lại mà không gợi ý *"Xóa bớt các từ đã thuộc vững (Mastered) để giải phóng chỗ trống"*, khiến sinh viên cảm giác bị ép tường cứng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Khi chạm 100 từ ở bản Free, hiển thị thông báo tử tế gồm 2 lựa chọn: (1) Nâng cấp Tự Học mở không giới hạn, hoặc (2) Lọc nhanh X từ đã thuộc vững để dọn chỗ trống. Đo lường: giữ tỷ lệ quay lại Day-30 của nhóm Free chờ đủ tiền lên ≥ 75%.
   3. **Vị trí/Tính năng cụ thể:** Cơ chế "Tích điểm/Chuỗi học đổi lượt mở lời giải" cho sinh viên Free chăm chỉ.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên có ít tiền nhưng có rất nhiều thời gian và sự chăm chỉ; nếu duy trì streak 7–14 ngày liên tục mà không có phần thưởng mở thử vài câu lời giải hoặc mã giảm giá 20% thì rất dễ nản và rời app.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tặng **"Mã ưu đãi Chăm Chỉ -20%"** (tự động gửi vào `AccountProfileModal`) khi tài khoản Free đạt chuỗi học 14 ngày liên tiếp — giúp sinh viên nghèo mua gói Tự Học chỉ còn ~119k hoặc Pro còn ~47k. Đo lường: chuyển đổi ≥ 18% người dùng Free đạt streak 14 ngày thành khách trả phí.
   4. **Vị trí/Tính năng cụ thể:** Khối `EarlyBirdWaitlistCard` trên `/bang-gia`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên không đủ tiền điền vào form `Nhận mã giảm giá Founders & Lộ trình TOEIC 30 ngày miễn phí` với hy vọng được nhận lộ trình miễn phí về tự học ngay, nhưng sau khi gửi chỉ thấy dòng chữ chung chung mà không tải được file lộ trình 30 ngày ngay lập tức.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nếu hứa tặng *Lộ trình TOEIC 30 ngày miễn phí*, hiển thị ngay nút **"Tải PDF Lộ trình 30 ngày"** ngay sau khi bấm gửi để giữ chữ tín tuyệt đối với người dùng nhạy cảm niềm tin. Đo lường: tăng điểm tin cậy thương hiệu của nhóm dùng Free lên ≥ 8/10.
   5. **Vị trí/Tính năng cụ thể:** Tối ưu thanh toán 1 điện thoại trên máy Android cấu hình thấp (Oppo A57) tại `BillingCheckoutModal`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi Nhung bấm xem thử bước tạo QR để biết số tài khoản ngân hàng nào, toàn bộ modal trên màn hình nhỏ cuộn khá dài, không có nút lưu QR và không hiện tên ngân hàng thụ hưởng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thu gọn padding bước 2 trên Mobile, đặt mã QR + 2 nút (`Lưu ảnh QR` + `Copy STK`) gọn trong đúng 1 khung màn hình đầu tiên không cần cuộn. Đo lường: rút ngắn thao tác thanh toán 1 điện thoại trên Android phổ thông xuống ≤ 45 giây.

---

### U145 — Trịnh Xuân Trường (Sinh viên Kiến trúc thi trong 40 ngày, mua Pro 3 tháng nhưng băn khoăn thiếu review thật)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U145` — Sinh viên cân nhắc mua gói (cần bằng chứng hiệu quả thực tế trước khi xuống tiền 149k).
   - **Trình độ & Ngân sách học/tháng:** Năm 4 Kiến trúc, ĐH Xây dựng Hà Nội (HUCE); TOEIC ~520, cần 650+ trong 40 ngày tới; làm thêm vẽ phối cảnh 3D thu nhập 4 triệu/tháng.
   - **Thiết bị & Bối cảnh thật:** Laptop Gaming Lenovo Legion + Samsung A54; dùng VietinBank.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Còn 40 ngày nữa thi nên mua 1 tháng (30 ngày) bị thiếu đúng 10 ngày, mua 2 tháng lẻ tốn 118k nên cân nhắc mua thẳng 3 tháng (149k) phòng hờ thi lại; điều duy nhất khiến anh lăn tăn là tìm trên mạng chưa thấy nhiều review điểm thi TOEIC thật của học viên WordNest.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Lên `/gioi-thieu` rồi sang `/bang-gia` tìm mục "Đánh giá học viên" hoặc "Bảng vàng điểm thi" nhưng không thấy → thử làm kỹ 50 câu bộ `450–550 · Bộ 1` và bấm hỏi Cô My 3 câu bẫy Part 5–6 để tự kiểm định chất lượng sư phạm → thấy Cô My giảng sát bẫy đề thật, Audio 4 giọng US/UK/AU/CA nghe rõ chuẩn phòng thi → quyết định tin vào trải nghiệm tự tay test → mở `BillingCheckoutModal` trên laptop chọn `Gia Sư Pro · 3 tháng (149k)` → quét bằng VietinBank trên A54 → **Quyết định: Mua `Gia Sư Pro 149k/3 tháng`**.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Audio Listening 4 giọng Mỹ-Anh-Úc-Canada đổi vai tự nhiên, sát tốc độ thi IIG thật; (2) Có phần phân tích bẫy (`Bẫy hay gặp`) tô màu hổ phách nổi bật dễ nhớ; (3) Mua 3 tháng 149k tính ra mỗi ngày có hơn 1.600đ, khỏi lo lỡ hẹn ngày thi.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Lên trang chủ với bảng giá tìm mãi không thấy bảng điểm hay review sinh viên nào từng thi thật, may mà tự vào nghe thử file Audio với hỏi Cô My thấy chất lượng ổn mới dám quét 149k đấy!"*
   - **Đánh giá:** Điểm hài lòng **7.6/10** · Xác suất quay lại **84%** · Xác suất trả tiền **78%** (Chọn **Gia Sư Pro 149k/3 tháng**).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Bằng chứng xã hội (Social Proof) trên `/bang-gia` và `/gioi-thieu`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Cả hai trang bán hàng hoàn toàn vắng bóng phản hồi thực tế từ sinh viên (tên, trường ĐH, mức điểm tăng sau 30–60 ngày) hay số liệu minh bạch về quy trình biên soạn/kiểm định 1.000 câu hỏi — khiến khách hàng mới mất thêm 30–60 phút tự kiểm chứng trước khi dám mua.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung mục **"Kiểm chứng chất lượng 5 Bộ Đề & Cảm nhận sinh viên thật"** (hiển thị thông số thật: 1.000 câu kiểm định 3 lớp, 30 ảnh Part 1, 295 đoạn transcript, 4 giọng bản xứ + trích dẫn phản hồi sinh viên có xác thực). Đo lường: tăng tỷ lệ chuyển đổi từ khách ghé `/bang-gia` lần đầu thêm ≥ 15%.
   2. **Vị trí/Tính năng cụ thể:** Tính năng **Nghe thử Audio 4 giọng US/UK/AU/CA** ngay trên `/bang-gia`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Một trong những điểm ăn tiền nhất của WordNest là Audio 4 giọng chuẩn thi thật, nhưng trên `/bang-gia` chỉ viết bằng chữ chứ không có trình phát 15 giây nghe thử ngay tại chỗ.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nhúng thanh Audio mẫu 15 giây (1 đoạn Part 3 đổi giọng Anh–Úc + 1 đoạn Cô My Aoede giải thích) ngay cạnh thẻ `Gia Sư Pro` trên `/bang-gia`. Đo lường: ≥ 40% khách ghé `/bang-gia` bấm nghe thử và tỷ lệ mở checkout của nhóm bấm nghe tăng gấp 2 lần.
   3. **Vị trí/Tính năng cụ thể:** Chu kỳ gói cước trên `/bang-gia` cho người thi trong 40–45 ngày.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Giữa 1 tháng (30 ngày · 59k) và 3 tháng (90 ngày · 149k), sinh viên thi trong 40–50 ngày phải chấp nhận mua dư hẳn 40 ngày hoặc mua lẻ 2 lần.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Giữ gọn 3 SKU chính nhưng nhấn mạnh rõ trên thẻ 3 tháng *"Thoải mái cho lộ trình 6–8 tuần + dự phòng 1 tháng thi lại nếu cần"* để hợp lý hóa tâm lý mua 90 ngày. Đo lường: tăng tỷ lệ chọn `pro_quarter` ở nhóm có ngày thi cách 35–60 ngày thêm ≥ 18%.
   4. **Vị trí/Tính năng cụ thể:** Phần `Thống kê câu hay sai` và `Dự báo điểm TOEIC / 990` trên `ProgressView`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi mua gói Pro để chạy nước rút 40 ngày, Trường muốn biết chính xác công thức dự báo điểm TOEIC / 990 đang dựa trên mấy bài thi gần nhất và độ lệch khoảng bao nhiêu điểm so với thi IIG thật để có niềm tin bám sát mục tiêu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút chú thích `ⓘ Cách tính điểm dự báo` ngay trên thẻ Dự báo điểm ở `ProgressView` (hiển thị thang quy đổi đúng câu LC/RC theo chuẩn ETS và biên độ sai số ±25 điểm). Đo lường: tăng mức độ tin tưởng vào báo cáo tiến độ của khách trả phí lên ≥ 8.8/10.
   5. **Vị trí/Tính năng cụ thể:** Kho `Nghe video` (`DictationView`) cho khách trả phí luyện TOEIC.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi trả 149k, Trường sang tab `Nghe video` định luyện nghe chép tình huống công sở TOEIC nhưng toàn bộ 18 video có sẵn là TED Talk, nhạc và hội thoại đời sống (0 bài TOEIC công sở).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung ngay danh mục **"Nghe chép TOEIC Công sở (Part 2–3–4 ngắn)"** với tối thiểu 10 bài biên tập sẵn trích phong cách hội thoại văn phòng, đặt phòng, báo cáo. Đo lường: tăng tỷ lệ sử dụng tab `Nghe video` của nhóm học viên TOEIC trả phí thêm ≥ 35%.

---

### U146 — Kiều Bảo Trâm (Sinh viên Luật Thương mại, soi kỹ từng câu chữ `/dieu-khoan` & `/chinh-sach-hoan-tien`)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U146` — Sinh viên cân nhắc mua gói (học Luật Thương mại, đọc điều khoản pháp lý cực kỳ kỹ trước khi giao dịch).
   - **Trình độ & Ngân sách học/tháng:** Năm 3 Luật Thương mại, ĐH Luật TP.HCM; TOEIC ~640, mục tiêu 800+; trợ cấp 3,5 triệu/tháng + thực tập văn phòng luật 2 triệu.
   - **Thiết bị & Bối cảnh thật:** Laptop HP + iPhone 13; dùng Sacombank.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Nghề nghiệp tạo phản xạ đọc toàn bộ `/dieu-khoan`, `/chinh-sach-hoan-tien`, `/chinh-sach-bao-mat` trước khi chuyển khoản cho một website mới; cực kỳ để ý tính tuân thủ Nghị định 52/2013/NĐ-CP và bảo vệ quyền lợi người tiêu dùng.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Rất thích phần làm đề & bôi đen tra từ trong `ExamStudio` → lên `/bang-gia` định mua `Tự Học 149k/năm` hoặc `Pro 149k/3 tháng` → mở đầy đủ 3 trang `/dieu-khoan`, `/chinh-sach-hoan-tien`, `/chinh-sach-bao-mat` → phát hiện ngay 3 lỗ hổng niềm tin pháp lý: (a) Đề mục ghi `Nghị định 52/2013/NĐ-CP` nhưng `OPERATOR_LEGAL_NAME` chỉ là *"Nhóm Phát Triển & Vận Hành Nền Tảng Giáo Dục WordNest Việt Nam"* (không tư cách pháp nhân, không MST/Số ĐKKD), địa chỉ chỉ là *"Quận 1, TP.HCM"*, không có SĐT liên hệ; (b) Không quy định rõ quyền xử lý ngày còn lại khi nâng hạng từ `Tự Học` lên `Pro`; (c) Trang `/chinh-sach-hoan-tien` không có điều kiện hoàn tiền cho gói `Tự Học` → quyết định chưa xuống tiền cho đến khi website công khai chủ thể pháp lý rõ ràng → **Quyết định: Chưa mua (chờ hoàn thiện minh bạch pháp lý)**.
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Đã tách sạch 100% sách bản quyền ngoài (ETS/Hackers) sang kho đề độc quyền — tư duy tôn trọng sở hữu trí tuệ rất đáng khen; (2) Có ghi rõ ngày hiệu lực chính sách (`26/12/2026`) và cấu trúc 3 trang pháp lý đầy đủ; (3) Cam kết rõ không tự động gia hạn trừ tiền ngầm.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Dẫn hẳn Nghị định 52/2013/NĐ-CP mà bên dưới ghi đơn vị vận hành là 'Nhóm Phát Triển...', địa chỉ mỗi 'Quận 1', không mã số thuế, không số điện thoại — dân Luật nhìn vô là thấy thiếu chủ thể chịu trách nhiệm rồi!"*
   - **Đánh giá:** Điểm hài lòng **6.5/10** · Xác suất quay lại **66%** · Xác suất trả tiền **28%** (Chưa mua vì thiếu định danh chủ thể pháp lý và điều khoản nâng/hạ gói).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Khối `Thông tin chủ thể vận hành (Nghị định 52/2013/NĐ-CP)` tại `src/lib/app-config.ts`, `/dieu-khoan`, `/chinh-sach-hoan-tien`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Trích dẫn NĐ 52/2013/NĐ-CP nhưng để mặc định tên nhóm không pháp nhân, địa chỉ chung cấp quận và không có số điện thoại liên hệ — vừa chưa đủ điều kiện thông báo website thương mại điện tử với Bộ Công Thương, vừa làm khách kỹ tính mất niềm tin.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cấu hình đầy đủ qua biến môi trường khi lên production: Tên Hộ kinh doanh / Công ty TNHH chính thức, Mã số thuế / Số giấy CNĐKDN, Địa chỉ số nhà cụ thể, Số điện thoại hotline, và gắn huy hiệu `Đã thông báo Bộ Công Thương` ngay khi hoàn tất thủ tục. Đo lường: đạt 100% tuân thủ checklist NĐ 52/2013/NĐ-CP và tăng tỷ lệ chuyển đổi nhóm khách kỹ tính thêm ≥ 25%.
   2. **Vị trí/Tính năng cụ thể:** Mục xác nhận đồng ý điều khoản trong `BillingCheckoutModal` trước khi tạo mã VietQR.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi bấm `Tạo mã VietQR thanh toán ngay` ở bước 1 `BillingCheckoutModal`, hoàn toàn không có dòng link dẫn tới `/dieu-khoan` và `/chinh-sach-hoan-tien` ngay trong modal để người mua đọc kiểm chứng trước khi chuyển tiền.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm dòng chú thích nhỏ gọn phía dưới nút tạo QR: *"Bằng việc thanh toán, bạn đồng ý với [Điều khoản sử dụng] & được bảo vệ bởi [Chính sách hoàn tiền 7 ngày]"* (mở tab mới không làm đóng modal). Đo lường: tăng độ minh bạch giao dịch và giảm 100% tranh chấp "chưa đọc điều khoản trước khi mua".
   3. **Vị trí/Tính năng cụ thể:** Điều khoản chuyển đổi hạng gói & bảo lưu thời hạn tại `/dieu-khoan` và `/chinh-sach-hoan-tien`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện chỉ nêu quy tắc cộng nối ngày cho *cùng hạng gói*, bỏ trống quy tắc pháp lý & kỹ thuật khi nâng hạng (`Tự Học → Gia Sư Pro`), khi nhận mã CLB trong lúc đang có gói cá nhân, hoặc khi tài khoản hết hạn gói có bị xóa dữ liệu học không.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung tiểu mục **"Quy tắc bảo lưu ngày khi nâng hạng gói & bảo toàn dữ liệu khi hết hạn"** vào mục 1 của `/chinh-sach-hoan-tien` và khớp 100% với logic backend trong `payos.server.ts`. Đo lường: 0 điểm mập mờ hợp đồng giữa văn bản chính sách và hành vi phần mềm.
   4. **Vị trí/Tính năng cụ thể:** Thời hạn giải quyết sự cố chuyển nhầm nội dung & hoàn tiền tại `/chinh-sach-hoan-tien`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ghi *"bật gói thủ công trong tối đa 12 giờ làm việc"* và *"chuyển hoàn trong vòng 02–03 ngày làm việc"* nhưng không định nghĩa rõ "giờ làm việc" (có tính Thứ 7, Chủ nhật không, trong khi `OPERATOR_HOTLINE` lại ghi 08:00–21:00 hằng ngày) — gây mâu thuẫn nội bộ văn bản.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thống nhất khung giờ hỗ trợ trên toàn bộ trang pháp lý (VD: *08:00–21:00 kể cả Thứ 7 & Chủ nhật, xử lý chuyển nhầm nội dung trong tối đa 4 giờ*). Đo lường: loại bỏ 100% mâu thuẫn câu chữ giữa các trang pháp lý.
   5. **Vị trí/Tính năng cụ thể:** Xuất chứng từ/hóa đơn điện tử cho người mua cá nhân hoặc CLB trong `BillingCheckoutModal`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hệ thống có gửi email biên lai xác nhận đơn hàng, nhưng không đề cập rõ biên lai có giá trị đối chiếu thuế/chứng từ thanh toán hay không và không có nơi tải lại biên lai trong `AccountProfileModal`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị nút **"Xem / Tải biên lai đơn hàng (PDF)"** trong `AccountProfileModal` và ghi rõ chính sách xuất hóa đơn điện tử/biên lai trong FAQ `/bang-gia`. Đo lường: tăng độ chuyên nghiệp tài chính lên chuẩn thương mại điện tử.

---

### U147 — Hồ Văn Quý (Sinh viên ĐH Tây Nguyên, kiên trì mượn laptop bạn quét QR mua Tự Học 149k/năm)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U147` — Sinh viên cân nhắc mua gói (sinh viên vùng Tây Nguyên ngân sách khiêm tốn, kiên trì học dài hạn).
   - **Trình độ & Ngân sách học/tháng:** Năm 4 Công nghệ Sinh học, ĐH Tây Nguyên (Buôn Ma Thuột, Đắk Lắk); TOEIC ~430, mục tiêu 550+ trong 8 tháng; trợ cấp 2,4 triệu + làm thêm pha chế quán cà phê buổi tối.
   - **Thiết bị & Bối cảnh thật:** Realme Narzo 50 (chỉ có 1 điện thoại cá nhân, mạng 4G Viettel); dùng MB Bank.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Thấy gói `Tự Học 149k/năm` quá rẻ (chỉ bằng 5 tiếng làm thêm quán cà phê) để mở 5 bộ đề + 2.000 từ vựng dùng cả năm; quyết tâm mua nhưng gặp trở ngại lớn vì chỉ có 1 điện thoại.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Học Free 1 tuần trên Realme Narzo 50, rất thích bộ từ TOEIC có sẵn và FSRS v5 → bấm nâng cấp `Tự Học 149k/năm` trên điện thoại → mở `BillingCheckoutModal` tạo mã VietQR xong đứng hình vì không có nút tải ảnh QR, cũng không hiện số tài khoản ngân hàng để copy sang MB Bank → loay hoay chụp màn hình điện thoại nhưng ảnh bị dính thanh điều hướng, vào MB Bank quét từ ảnh chụp màn hình bị báo lỗi không nhận diện được góc QR → tối hôm sau phải sang phòng bạn mượn laptop đăng nhập WordNest mở mã QR lên màn hình rồi lấy Realme quét mới mua xong → **Quyết định: Mua `Tự Học 149k/năm`** (nhưng quá vất vả ở bước thanh toán).
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Mức giá 149k/năm quá tốt cho sinh viên tỉnh lẻ không có điều kiện đi trung tâm; (2) Có sẵn 44 bộ từ vựng (~2.200 từ) nạp 1 chạm vào FSRS ôn ngay lúc quán cà phê vắng khách; (3) Mở khóa xong dùng rất mượt, không quảng cáo phiền phức.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Cầm có mỗi cái điện thoại chụp màn hình mã QR cắt tới cắt lui MB Bank vẫn báo lỗi, phải chạy qua phòng thằng bạn mượn laptop mở lên mới quét được, khổ dễ sợ nhưng 149k/năm thì vẫn đáng!"*
   - **Đánh giá:** Điểm hài lòng **7.4/10** · Xác suất quay lại **82%** · Xác suất trả tiền **72%** (Chọn **Tự Học 149k/năm**).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Ảnh mã QR (`qrDataUrl`) và nút tải xuống trong `BillingCheckoutModal` bước 2.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** `payos.server.ts` sinh `QRCode.toDataURL` với `margin: 1` (lề trắng rất hẹp), trên điện thoại lại không có nút tải ảnh QR chuẩn có lề trắng rộng (quiet zone) — khi người dùng chụp màn hình cắt tay rất dễ cắt lẹm góc làm app MB Bank / Vietcombank không đọc được QR.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Tăng `margin: 3` cho ảnh QR tải về, thêm nút **"Tải ảnh mã VietQR (chuẩn quét từ thư viện)"** kèm ảnh có gắn sẵn tên gói + số tiền + nội dung CK ngay bên dưới QR để mở app ngân hàng chọn ảnh là ăn ngay 100%. Đo lường: tỷ lệ quét thành công từ thư viện ảnh trên 1 điện thoại đạt ≥ 98%.
   2. **Vị trí/Tính năng cụ thể:** Nút mở trực tiếp app ngân hàng / `checkoutUrl` từ PayOS trong `BillingCheckoutModal`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Backend `payos.server.ts` dòng 463 đã trả sẵn `checkoutUrl` của PayOS (vốn hỗ trợ chọn app ngân hàng trực tiếp trên Mobile), nhưng frontend `BillingCheckoutModal.tsx` không nhận và không hiển thị nút dẫn sang `checkoutUrl`.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **"Mở trang thanh toán nhanh (chọn app Ngân hàng trên máy này)"** mở `checkoutUrl` ngay dưới mã QR trên Mobile. Đo lường: tăng tỷ lệ thanh toán thành công của sinh viên chỉ có 1 điện thoại thêm ≥ 40%.
   3. **Vị trí/Tính năng cụ thể:** Dòng copy số tài khoản nhận tiền thủ công trong `BillingCheckoutModal` bước 2.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Thiếu hoàn toàn `Tên ngân hàng`, `Số tài khoản` và `Chủ tài khoản` (dù `activeOrder.bankInfo` đã có sẵn trong state!), khiến người dùng không thể tự gõ/dán chuyển khoản thủ công khi QR không quét được.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị rõ 3 dòng `Ngân hàng`, `Số tài khoản` (có nút copy), `Tên chủ tài khoản` ngay phía trên `Số tiền` và `Nội dung chuyển khoản`. Đo lường: giảm về 0% trường hợp sinh viên phải đi mượn máy thứ 2 mới mua được gói.
   4. **Vị trí/Tính năng cụ thể:** Cỡ nút chạm (`touch target`) trên thẻ đề `ExamView` và `StarterChecklistCard` trên điện thoại màn 6.5 inch dùng 1 tay.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sau khi mua gói Tự Học để luyện 5 bộ đề trên điện thoại, nút `Listening (LC)` và `Reading (RC)` trên thẻ đề cao chỉ 24px, nút `Lưu` 54×25px — lúc rảnh ở quán cà phê bấm bằng ngón cái rất dễ trượt nhầm.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Nâng chiều cao tối thiểu các nút mở đề `Listening (LC)` / `Reading (RC)` trên Mobile từ `24px` lên `40px` (`min-h-[40px]`). Đo lường: giảm ≥ 60% lỗi chạm trượt trên Mobile.
   5. **Vị trí/Tính năng cụ thể:** Thông báo khuyến cáo lưu trữ dữ liệu & bảo vệ tài khoản sau khi đăng nhập máy mượn (`AccountProfileModal`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Vì phải mượn laptop bạn để quét QR, Quý lo quên đăng xuất trên máy bạn sẽ làm bạn vô tình xóa nhầm sổ từ hoặc chiếm mất slot 2 thiết bị.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm 1 nút nhỏ **"Đăng xuất tất cả thiết bị khác (chỉ giữ máy này)"** trong `AccountProfileModal` giúp dọn phiên máy mượn chỉ với 1 chạm. Đo lường: giảm 100% phiền toái quản lý phiên sau khi dùng máy mượn.

---

### U148 — Nguyễn Ngọc Bích (Phó ban học thuật CLB Tiếng Anh ĐH Ngoại ngữ Huế, vướng ngưỡng tối thiểu 20 người)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U148` — Sinh viên cân nhắc mua gói (điều phối viên CLB quy mô nhỏ ở trường tỉnh).
   - **Trình độ & Ngân sách học/tháng:** Năm 3 Sư phạm Tiếng Anh, ĐH Ngoại ngữ Huế; TOEIC ~760, đang kèm nhóm ôn TOEIC 600+ gồm 14 bạn trong CLB của khoa; mỗi bạn chỉ muốn góp khoảng 40k/tháng.
   - **Thiết bị & Bối cảnh thật:** Laptop Lenovo ThinkPad + iPhone 12; dùng Vietcombank.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Muốn đăng ký gói `Lớp Học & CLB (39k/HV/tháng)` cho lớp ôn thi 14 bạn của CLB, nhưng trên `/bang-gia` khóa cứng điều kiện `Từ 20 thành viên` — cố gom mãi ở khoa cũng chỉ được 14–16 bạn.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Rất ưng tính năng tạo bài tập bằng `Đi chợ Tự lắp đề` và kho 5 bộ đề sạch bản quyền để dùng cho buổi sinh hoạt CLB → mở `/bang-gia` xem cột `Lớp Học & CLB` thấy yêu cầu `Từ 20 thành viên` → bấm `Nhập mã kích hoạt CLB` thấy chỉ là ô nhập mã có sẵn → xem FAQ mới biết phải tự gửi mail tới `support@wordnest.vn` để hỏi xin ngoại lệ cho 14 bạn → do không có số Zalo hỏi nhanh trong 5 phút và sợ CLB nhỏ không được duyệt nên vẫn đang chần chừ chưa thu tiền các bạn → **Quyết định: Đang chờ hỏi mã CLB `39k/HV/tháng`** (có nguy cơ bỏ lỡ đợt ôn thi của CLB).
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Chính sách tặng miễn phí tài khoản cho BCN & Giáo viên thể hiện sự trân trọng người làm cộng đồng sinh viên; (2) Có sẵn `Thẻ chứng nhận tên CLB` giúp tăng độ nhận diện cho CLB khoa khi đăng Facebook; (3) Nội dung 5 bộ đề sạch bản quyền, yên tâm dùng dạy sinh hoạt CLB không sợ vi phạm bản quyền ETS.
   - **Câu nói cửa miệng/cảm xúc thật:** *"CLB khoa mình gom mãi mới được 14 bạn đăng ký chắc chắn mà gói CLB đòi tận 20 người, lại không có nút nhắn Zalo hỏi xem 14 người có được giá nhóm 42–45k không!"*
   - **Đánh giá:** Điểm hài lòng **7.2/10** · Xác suất quay lại **79%** · Xác suất trả tiền **58%** (Chờ phản hồi gói CLB, có nguy cơ rớt vì ngưỡng 20 người cứng).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Ngưỡng tối thiểu `CLUB_MIN_MEMBERS = 20` trên `/bang-gia` (`src/lib/billing-catalog.ts`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ở các trường tỉnh hoặc lớp ôn thi quy mô nhỏ thuộc CLB khoa, gom đủ 20 bạn đóng tiền cùng lúc rất khó (thường dao động 8–15 bạn); đặt trần cứng 20 người làm rơi rụng phân khúc nhóm học nhỏ có tỷ lệ chốt rất cao.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hạ ngưỡng gói nhóm xuống 2 bậc rõ ràng ngay trên thẻ 4 `/bang-gia`: **Nhóm/Lớp nhỏ 10–19 HV: 45.000đ/HV/tháng** · **CLB ≥ 20 HV: 39.000đ/HV/tháng**. Đo lường: tăng số lượng CLB/nhóm ôn thi đăng ký thành công lên gấp 2.5 lần.
   2. **Vị trí/Tính năng cụ thể:** Kênh tư vấn nhanh cho đại diện CLB/Lớp trên `/bang-gia` và tab `Mã kích hoạt CLB` trong `BillingCheckoutModal`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi BCN CLB đang họp online tối với thành viên để chốt quỹ lớp, họ cần được trả lời câu hỏi về số suất/chiết khấu trong 10 phút qua Zalo/Messenger; chỉ để 1 địa chỉ email `support@wordnest.vn` làm mất nhịp ra quyết định của cả CLB.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **"Nhắn Zalo tư vấn gói CLB (phản hồi < 15p)"** và form đặt lịch cấp mã dùng thử 7 ngày cho BCN ngay trong tab `Mã kích hoạt CLB`. Đo lường: tăng tỷ lệ chốt đơn CLB từ người bấm vào tab CLB lên ≥ 35%.
   3. **Vị trí/Tính năng cụ thể:** Chế độ **"Chia sẻ bộ đề Đi chợ cho cả nhóm"** (`CustomExamBuilderPanel`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Ngọc Bích muốn dùng `Đi chợ Tự lắp đề` lọc 20 câu Ngữ pháp `Word Form + Tenses` làm bài tập tuần cho 14 bạn trong CLB cùng làm, nhưng hiện tại mỗi bạn tự bấm lắp đề sẽ ra 1 bộ đề ngẫu nhiên khác nhau (do `seed` riêng).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm nút **"Sao chép link bộ đề này (kèm seed)"** trên `CustomExamBuilderPanel` để phó ban học thuật gửi link vào nhóm Zalo cho cả 14 bạn làm đúng cùng 20 câu giống hệt nhau. Đo lường: tăng tỷ lệ giữ chân nhóm CLB tháng thứ 2 thêm ≥ 30%.
   4. **Vị trí/Tính năng cụ thể:** Trải nghiệm nhập mã CLB trên `BillingCheckoutModal` dòng 747 (`CLB-BK-2026-01`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi sinh viên chưa đăng nhập bấm `Nhập mã kích hoạt CLB` từ `/bang-gia`, nhập xong mã dài loằng ngoằng bấm `Kích hoạt tài khoản CLB ngay` mới bị dính lỗi đỏ 401 bắt đi đăng nhập, làm các bạn mới trong CLB bị lúng túng phải gõ lại mã từ đầu.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hỗ trợ link kích hoạt 1 chạm dạng `wordnest.vn/?clubCode=CLB-HUFL-2026` tự lưu mã qua bước đăng nhập/đăng ký và tự bật xác nhận kích hoạt ngay khi vào app. Đo lường: giảm ≥ 80% lỗi thành viên CLB không tự kích hoạt được mã.
   5. **Vị trí/Tính năng cụ thể:** Tài liệu mẫu cho BCN thuyết trình trước CLB (`Bộ Kit giới thiệu CLB`).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Đại diện CLB phải tự chụp ảnh màn hình, tự tính giá, tự viết bài đăng kêu gọi 14–20 bạn gom tiền chung — tốn công nên dễ lười bỏ qua.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cung cấp sẵn link tải 1 ảnh infographic bảng giá CLB + mẫu bài đăng kêu gọi gom nhóm ngay trên trang `/bang-gia` (dưới thẻ CLB). Đo lường: tăng tỷ lệ CLB tự kêu gọi đủ số lượng thành viên thêm ≥ 40%.

---

### U149 — Bùi Thành Đạt (Sinh viên Bình Dương làm kho part-time, bực vì paywall câu 16 đá văng khỏi phòng thi)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U149` — Sinh viên cân nhắc mua gói (thực tế, bận làm thêm nên cực ghét bị cắt ngang mạch học).
   - **Trình độ & Ngân sách học/tháng:** Năm 4 Quản trị Kinh doanh, ĐH Thủ Dầu Một (Bình Dương); TOEIC ~480, cần 550 ra trường; làm phụ kho giao hàng bán thời gian kiếm 3,5 triệu/tháng, ngân sách học 60k–100k/tháng.
   - **Thiết bị & Bối cảnh thật:** Samsung Galaxy A52s (dùng 4G lúc nghỉ trưa) + Laptop Asus ở trọ; thanh toán ZaloPay/Vietcombank.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Đang có đà làm bài cực tập trung tới câu 16 thì muốn mua nhanh 59k trong 30 giây để đọc tiếp lời giải ngay câu 16 chứ không muốn bị văng ra ngoài mất bài.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Làm Reading `WordNest TOEIC 450–550 · Bộ 1` chế độ `Học kèm AI (tutor)` tới câu 116 (câu thứ 16 của RC) → `QuickExplanationCard` hiện khóa `Lời giải chi tiết từ câu 16` kèm nút `Xem gói nâng cấp →` → bấm vào thì bị `<Link href="/bang-gia">` điều hướng thoát hẳn khỏi `ExamStudio` sang trang `/bang-gia` → trên `/bang-gia` chọn `Gia Sư Pro · 1 tháng (59k)` → bấm `Mua Gia Sư Pro (VietQR)` → quét bằng Vietcombank trên laptop → mở gói thành công, bấm `Vào bàn học ngay →` lại bị đẩy về tab `Hôm nay` thay vì quay lại đúng câu 116 đang làm dở → phải tự bấm lại `Luyện đề → Bộ 1 RC → cuộn lại câu 116` → **Quyết định: Mua `Gia Sư Pro 59k/tháng`** (nhưng hơi bực vì mất mạch làm bài).
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Chế độ `Đã tự lưu nháp` cứu được 15 câu đã làm trước đó khi bị văng sang `/bang-gia`; (2) Gói 59k/tháng thanh toán cực nhanh, mở khóa ngay lập tức toàn bộ lời giải 200/200 câu; (3) Có chế độ gạch bỏ đáp án nhiễu (strikethrough) và gắn cờ câu phân vân rất sát cảm giác làm bài thật.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Đang tới câu 16 máu mua gói luôn mà bấm nút nâng cấp nó đá văng hẳn ra trang bảng giá, mua xong lại đá về trang chủ phải mở đề lội lại câu 16 từ đầu, sao không mở popup mua tại chỗ luôn?!"*
   - **Đánh giá:** Điểm hài lòng **7.5/10** · Xác suất quay lại **81%** · Xác suất trả tiền **76%** (Chọn **Gia Sư Pro 59k/tháng**).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Tất cả các điểm đụng paywall trong app (`QuickExplanationCard.tsx` dòng 120, `ExamView.tsx` dòng 1530, `ExamRoadmapMindMap.tsx` dòng 345, `InlineAnswerDock.tsx` dòng 580).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Cả 4 vị trí đều dùng `<Link href="/bang-gia">` đẩy người dùng thoát khỏi không gian học đang tập trung thay vì mở popup thanh toán tại chỗ; khi người dùng mua xong lại không được tự động mở khóa ngay trên câu đang đứng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Gắn trigger mở trực tiếp `BillingCheckoutModal` ngay tại chỗ cho cả 4 điểm paywall; sau khi `onActivated` chạy thành công, cập nhật `activePlanTier` trong Zustand store để `QuickExplanationCard` lập tức bung lời giải câu 16 ngay trước mắt người học mà không reload trang! Đo lường: tăng tỷ lệ chuyển đổi tại các điểm paywall trong app thêm ≥ 35%.
   2. **Vị trí/Tính năng cụ thể:** Trạng thái `BillingCheckoutModal` khi mở từ điểm khóa `QuickExplanationCard` câu 16.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi mở thanh toán từ câu 16 bị khóa, modal chỉ ghi tiêu đề chung `Nâng cấp WordNest` mà không gắn ngữ cảnh lợi ích ngay lúc đó (VD: *"Mở ngay lời giải câu 116 này và trọn bộ 1.000 câu giải thích"*).
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Truyền prop `contextHeadline` vào `BillingCheckoutModal` theo đúng điểm chạm (VD: từ câu 16 hiện *"Mở ngay lời giải chi tiết 200/200 câu"*; từ FSRS 100 từ hiện *"Lưu không giới hạn sổ từ vựng FSRS"*). Đo lường: tăng tỷ lệ bấm `Tạo mã VietQR` từ contextual paywall thêm ≥ 20%.
   3. **Vị trí/Tính năng cụ thể:** Trình phát `Đáp án & Lời giải` tại câu 16+ ở chế độ `tutor` (`QuickExplanationCard.tsx` dòng 46).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi Đạt chọn đáp án ở câu 16 trong chế độ `tutor`, vì `!explGate.allowed`, hệ thống ẩn luôn cả badge `Đáp án đúng / Sai` (`canRevealAnswerBadge = hasKey && (explGate.allowed || mode === 'review')`)! Người dùng Free không hề biết mình vừa làm câu 16 đúng hay sai cho đến khi nộp cả 100 câu, tạo cảm giác bị khóa quá gắt.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Vẫn hiển thị kết quả `Đúng / Sai + Đáp án chuẩn` miễn phí ở câu 16+ trong chế độ `tutor`, chỉ khóa phần **Lời giải chi tiết tiếng Việt + Dẫn chứng + Bẫy đề** để khuyến khích nâng cấp tự nhiên không gây ức chế. Đo lường: giảm tỷ lệ bỏ ngang bài thi mẫu tại câu 16 xuống < 15%.
   4. **Vị trí/Tính năng cụ thể:** Thanh toán qua ví ZaloPay tại `BillingCheckoutModal`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Đạt hay để tiền làm thêm trong ZaloPay nhưng bước QR không ghi chú rõ ZaloPay quét được mã VietQR của PayOS, làm Đạt phải chuyển tiền từ ZaloPay ngược về Vietcombank rồi mới dám quét.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung dòng hướng dẫn ngắn & icon nhỏ `"Quét VietQR trực tiếp bằng App Ngân hàng, ZaloPay, MoMo"` ngay dưới mã QR. Đo lường: rút ngắn thời gian thanh toán của người dùng ví điện tử xuống < 30 giây.
   5. **Vị trí/Tính năng cụ thể:** Khung `Thông báo giới hạn` khi hết 3 lượt Cô My trong `TutorDrawerPanel`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi hết 3 lượt Cô My trong ngày, thông báo từ API chỉ hiển thị chữ trong khung chat mà không có nút bấm `Mở 600 lượt/tháng với 59k →` kích hoạt thẳng `BillingCheckoutModal` ngay trong phòng thi.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Render thẻ CTA gọn ngay dưới tin nhắn hết lượt trong `TutorDrawerPanel` với nút mở trực tiếp `BillingCheckoutModal` (`initialSku="pro_month"`). Đo lường: biến thời điểm chạm trần 3 lượt Cô My thành nguồn chuyển đổi `pro_month` cao nhất (≥ 25% CTR).

---

### U150 — Phạm Minh Thư (Sinh viên Sư phạm Tiểu học, định rủ bạn mua chung nhưng quyết mua riêng Pro 3 tháng)
1. **Hồ sơ:**
   - **Mã & Nhóm:** `U150` — Sinh viên cân nhắc mua gói (ban đầu định rủ bạn thân share đôi gói 149k, sau nhận ra giá trị cá nhân hóa nên mua riêng).
   - **Trình độ & Ngân sách học/tháng:** Năm 3 Giáo dục Tiểu học, ĐH Sài Gòn (SGU); TOEIC ~460, mục tiêu 600+ cùng cô bạn thân; trợ cấp 3 triệu + làm gia sư tiểu học 1,8 triệu/tháng.
   - **Thiết bị & Bối cảnh thật:** Laptop Dell + iPhone 11; dùng MB Bank.
   - **Mục tiêu & Nỗi đau tài chính/niềm tin chính:** Ban đầu 2 đứa tính góp mỗi đứa 74.500đ mua chung 1 nick `Gia Sư Pro 3 tháng (149k)` cho tiết kiệm vì thấy app cho đăng nhập 2 thiết bị; nhưng học thử 3 ngày bản Free mới nhận ra nếu dùng chung 1 nick thì lịch ôn FSRS v5, sổ từ yếu (leech), báo cáo 7 Part và tên trên `Thẻ Chứng Nhận HD` bị trộn tùm lum hết.
2. **Hành trình đã trải nghiệm thật trên WordNest v3.1.0:**
   - Hai bạn cùng trải nghiệm bản Free trên 2 máy riêng → sang `/bang-gia` tìm xem có **Gói Đôi (Duo — 2 tài khoản riêng)** như Duolingo/Spotify hay không → thấy chỉ có gói Cá nhân (149k/3 tháng) và gói CLB (từ 20 thành viên) → mở `AccountProfileModal` kiểm tra mục `Tên hiển thị` và `Thiết bị đang đăng nhập` → thấy rõ nếu dùng chung nick sẽ mất sạch cá nhân hóa FSRS và không thể tự dùng thêm điện thoại của mình (vì 2 bạn × 2 máy = 4 thiết bị) → Thư quyết định tự mua riêng 1 tài khoản `Gia Sư Pro 3 tháng (149k)` bằng MB Bank, còn bạn thân đành mua `Tự Học 149k/năm` → **Quyết định: Mua `Gia Sư Pro 149k/3 tháng`** (nhưng rất tiếc vì không có ưu đãi mua cùng bạn thân).
3. **Cảm nhận chân thực:**
   - **3 điểm thích nhất:** (1) Thuật toán FSRS v5 + danh sách từ hay quên (leech) + phân tích 7 Part cá nhân hóa rất sâu, tạo lý do chính đáng để mỗi người dùng tài khoản riêng; (2) Giá 149k/3 tháng (~49.600đ/tháng) vẫn trong tầm xoay xở của sinh viên đi dạy kèm; (3) Có nút tạo `Thẻ Chứng Nhận Khoe Điểm HD` khổ Story 1080×1920 rất hợp để 2 đứa cùng khoe tiến độ trên Instagram/Facebook.
   - **Câu nói cửa miệng/cảm xúc thật:** *"Lúc đầu hai đứa tính góp 75k xài chung 1 nick mà thấy lịch ôn FSRS với bảng điểm yếu 7 Part bị trộn hết nên thôi bấm bụng tự mua riêng 149k, ước gì có gói Đôi Bạn Thân 2 nick riêng giảm 15–20% thì cả hai đứa đều lên Pro hết rồi!"*
   - **Đánh giá:** Điểm hài lòng **7.9/10** · Xác suất quay lại **86%** · Xác suất trả tiền **80%** (Chọn **Gia Sư Pro 149k/3 tháng**).
4. **5 điều app cần cải thiện:**
   1. **Vị trí/Tính năng cụ thể:** Danh mục gói cước trên `/bang-gia` (`src/lib/billing-catalog.ts`) — thiếu gói đôi bạn thân (Duo Plan).
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Sinh viên Việt Nam có thói quen học TOEIC theo cặp bạn thân / người yêu rất phổ biến; không có gói Duo (2 tài khoản riêng biệt) khiến hoặc họ cố share lậu 1 nick làm hỏng trải nghiệm FSRS, hoặc chỉ 1 trong 2 người dám mua gói Pro.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Triển khai **Gói Đôi Bạn Cùng Tiến (2 tài khoản Gia Sư Pro 3 tháng riêng biệt · 249.000đ — chỉ ~41.500đ/người/tháng)** thanh toán 1 lần, tự sinh 1 mã mời gửi cho bạn thân kích hoạt vào tài khoản riêng. Đo lường: tăng giá trị đơn hàng trung bình (AOV) lên +67% trên các đơn có cặp học chung và giảm tỷ lệ share nick trái phép xuống < 5%.
   2. **Vị trí/Tính năng cụ thể:** Tính năng **Mã giới thiệu bạn học (Referral Code)** trong `AccountProfileModal`.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Minh Thư vừa mua Pro xong và lập tức rủ bạn thân mua theo ngay trong tối đó, nhưng app không có mã giới thiệu để tặng thêm ngày học hoặc giảm giá 10–15% cho người bạn đăng ký theo link của mình — bỏ phí hoàn toàn kênh truyền miệng mạnh nhất của sinh viên.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Cấp cho mỗi tài khoản trả phí 1 mã giới thiệu cá nhân (VD: `BAN-MINHTHU`) trong `AccountProfileModal`: bạn nhập mã được giảm 15%, chủ mã được cộng thêm 10 ngày sử dụng khi bạn thanh toán thành công. Đo lường: đạt tỷ lệ ≥ 20% khách trả phí mới đến từ giới thiệu bạn bè (CAC ≈ 0đ).
   3. **Vị trí/Tính năng cụ thể:** Thông điệp giải thích giá trị cá nhân hóa trên `/bang-gia` & `/dieu-khoan` để ngăn ý định share nick.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Hiện `/dieu-khoan` chỉ nhấn mạnh tính kỹ thuật/cấm đoán (*"chống chia sẻ tài khoản đại trà, tối đa 2 thiết bị"*), chưa giải thích góc độ sư phạm khiến sinh viên tự nguyện muốn có tài khoản riêng.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Bổ sung 1 dòng giải thích ấm áp ngay trong FAQ thiết bị trên `/bang-gia`: *"Mỗi tài khoản gắn liền với trí nhớ FSRS v5, sổ từ hay quên và bảng phân tích 7 Part của riêng bạn — học riêng tài khoản giúp lộ trình tăng điểm chính xác gấp đôi"*. Đo lường: giảm ≥ 35% ý định dùng chung tài khoản của cặp sinh viên.
   4. **Vị trí/Tính năng cụ thể:** Thẻ Chứng Nhận thành tích HD (`ShareableResultCardModal`) — tính năng kéo thêm người mua mới tự nhiên.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi Thư xuất thẻ khoe điểm Story 1080×1920 đăng Facebook/Instagram, trên thẻ chưa có mã QR nhỏ hoặc mã giới thiệu cá nhân để bạn bè cùng lớp quét vào học thử ngay.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Thêm tùy chọn bật/tắt gọn ở góc dưới `ShareableResultCard` chứa link `wordnest.vn` + mã ưu đãi cá nhân giảm 10% cho bạn bè. Đo lường: tạo thêm nguồn traffic đăng ký tự nhiên từ Story/Facebook sinh viên với tỷ lệ chuyển đổi ≥ 12%.
   5. **Vị trí/Tính năng cụ thể:** Tách rõ tên gói hiển thị trong `AccountProfileModal` và `BillingCheckoutModal` khi đã mua Pro 3 tháng.
      - **Vấn đề trải nghiệm/sư phạm & cảm giác thực tế:** Khi đã mua gói `Gia Sư Pro · 3 tháng (149k)`, trong `AccountProfileModal` phần nhãn gói chỉ ghi `Gia Sư Pro` chung chung, không hiển thị rõ đang ở chu kỳ 3 tháng hay 1 tháng, cũng không hiện lời nhắc ngày làm mới 200 lượt giọng Aoede tháng tiếp theo.
      - **Đề xuất cải thiện cụ thể & đo được hiệu quả:** Hiển thị chi tiết `Gia Sư Pro · Gói 3 tháng (còn 89 ngày · Reset 600 lượt vào 26/01/2027)` ngay trong thẻ gói ở `AccountProfileModal`. Đo lường: tăng độ rõ ràng quyền lợi sau mua và giảm ≥ 70% thắc mắc về thời hạn/chu kỳ gói.
