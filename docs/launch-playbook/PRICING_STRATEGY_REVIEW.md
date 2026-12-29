# WordNest — Đánh Giá Mô Hình Giá, Chi Phí AI & Khả Năng Bền Vững Lâu Dài

> **Ngày lập báo cáo:** 29/12/2026  
> **Trạng thái áp dụng:** **ĐÃ CHỐT & ÁP DỤNG PHƯƠNG ÁN 1 + TÊN MIỀN CHÍNH THỨC `wordnest.io.vn` (v3.4.0 · 29/12/2026).**  
> Toàn bộ giá (`self_study_year: 149.000đ/năm`, `pro_month: 69.000đ/tháng`, `pro_quarter: 179.000đ/3 tháng`, `semester_campus: 149.000đ/4 tháng`, `club: từ 39.000đ/HV/tháng`) và hạn mức AI (`free: 3 text + 1 Aoede/ngày`, `self_study: 3 text/ngày + 0 Aoede [Hoài My 0đ/BYOK]`, `pro: 300 text + 80 Aoede + 10 chấm S&W/tháng`, `club: 150 text + 30 Aoede + 5 chấm S&W/tháng`) đã được đồng bộ từ 1 nguồn gốc (`shared-payos-core.ts` & `shared-entitlements-core.ts`) sang Frontend, Backend, Cloudflare D1 Worker và bộ kiểm thử.

### Bảng Tóm Tắt SSOT Hiện Hành — Phương Án 1 Đã Áp Dụng Trong Mã Nguồn (v3.4.0)

> **DÀNH CHO MỌI PHIÊN AI SAU:** Đây là thông số **đang chạy thật trong mã nguồn v3.4.0** (`src/lib/shared-payos-core.ts`, `src/lib/shared-entitlements-core.ts`, `src/lib/billing-catalog.ts`, `src/lib/app-config.ts`). Phần Mục 1A bên dưới chỉ giữ lại làm **mốc lịch sử đối chiếu trước 29/12/2026**.

| Gói (SKU) | Giá niêm yết SSOT | Hỏi Cô My (Text) | Giọng Aoede | Chấm Nói/Viết | AI tiện ích (`util`) / YouTube AI | Thiết bị |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Trải Nghiệm** (`free`) | **0đ** (1 bộ mẫu · 15 câu giải thích · 100 từ FSRS) | 3 lượt/ngày | 1 lượt/ngày | 0 | 15/ngày · 1 video/ngày | 2 |
| **Tự Học** (`self_study_year`) | **149.000đ / năm** (365 ngày · ~12.400đ/th) | 3 lượt/ngày *(Hoài My 0đ / BYOK)* | **0** *(hệ thống)* | 0 | 40/ngày · 2 video/ngày | 3 |
| **Gia Sư Pro** (`pro_month` / `pro_quarter`) | **69.000đ / tháng** · **179.000đ / 3 tháng** *(tiết kiệm 14%)* | **300 lượt/tháng** | **80 lượt/tháng** | **10 lượt/tháng** | 150/ngày · 5 video/ngày | 3 |
| **Lớp Học / CLB** (`club`) | Từ **39.000đ/HV/th** *(>=20 HV)* · Học kỳ **149.000đ/4th** *(>=15 SV)* | **150 lượt/tháng** | **30 lượt/tháng** | **5 lượt/tháng** | 100/ngày · 3 video/ngày | 3 |

- **Tên miền & Email SSOT:** `https://wordnest.io.vn`, `https://media.wordnest.io.vn`, `https://api.wordnest.io.vn`, `support@wordnest.io.vn`, `no-reply@wordnest.io.vn`.
- **Mã Early-Bird Founders:** Mức giảm cụ thể cho đợt Soft Launch trên nền giá `69k` Pro cần **Chủ dự án xác nhận lại** trước khi tạo mã giảm giá trong bảng `coupons`.

---

## 1. Bức Tranh Tham Chiếu & Phân Tích Ban Đầu (Trước Khi Áp Dụng Phương Án 1)

### A. Mốc lịch sử đối chiếu trước 29/12/2026 (trước khi áp dụng Phương án 1)
> *Lưu ý: Bảng dưới đây ghi lại cấu hình cũ trước đợt điều chỉnh ngày 29/12/2026 để phục vụ so sánh rủi ro chi phí ở Mục 2. Để lấy số liệu đang chạy hiện tại, luôn xem **Bảng Tóm Tắt SSOT Hiện Hành** ở đầu tài liệu này.*

Nguồn đối chiếu lịch sử: `src/lib/shared-payos-core.ts`, `src/lib/shared-entitlements-core.ts`, `src/lib/billing-catalog.ts`, `src/lib/plan-entitlements.ts`, `src/lib/ai-models.ts`, `src/lib/app-config.ts`.

- **Giá bán đang khóa đồng bộ giữa UI `/bang-gia`, Checkout, PayOS Backend & Cloudflare Worker (0 lệch giá):**
  | Gói | SKU Backend | Giá niêm yết | Thời hạn | Quy đổi/tháng |
  |---|---|---|---|---|
  | **Trải Nghiệm** (`free`) | — | **0đ** | Không giới hạn | 0đ |
  | **Tự Học** (`self_study`) | `self_study_year` | **149.000đ** | 365 ngày | **~12.400đ/tháng** |
  | **Gia Sư Pro (1 tháng)** (`pro`) | `pro_month` | **59.000đ** | 30 ngày | **59.000đ/tháng** |
  | **Gia Sư Pro (3 tháng)** (`pro`) | `pro_quarter` | **149.000đ** | 90 ngày | **~49.600đ/tháng** (tiết kiệm 16%) |
  | **Lớp Học / CLB** (`club`) | Kích hoạt mã / Admin | Từ **39.000đ** (từ 20 HV) | Theo hợp đồng | **39.000đ/HV/tháng** |
- **4 gói nhóm B2B đang hiển thị trên `/bang-gia` (`B2B_GROUP_PRICING_TIERS`, chỉ thu form tư vấn `/api/waitlist`, chưa có SKU PayOS tự động):**
  - Nhóm Bạn (3–5 người): `49.000đ/người/tháng`
  - Lớp Kèm Nhỏ (10–19 HV): `45.000đ/HV/tháng`
  - Gói Học Kỳ Đại Học (từ 15 SV · 4 tháng): `129.000đ/SV/4 tháng` (**~32.250đ/tháng — thấp nhất toàn bảng giá**)
  - CLB & Trung tâm (từ 20 HV): `39.000đ/HV/tháng`
- **Hạn mức AI & Thiết bị thực tế đang chạy trong `SHARED_TIER_LIMITS`:**
  | Hạn mức (Server-side SSOT) | `free` (0đ) | `self_study` (149k/năm) | `pro` (59k/th · 149k/3th) | `club` (39k/HV/th) |
  |---|---|---|---|---|
  | Bộ đề chuẩn mở khóa | 1 bộ (450–550 Bộ 1) | 12/12 bộ (2.400 câu) | 12/12 bộ | 12/12 bộ |
  | Lời giải tĩnh 0đ | 15 câu đầu/đề | 200/200 câu | 200/200 câu | 200/200 câu |
  | Sổ từ / Bài nghe riêng | 100 từ / 5 bài | Không giới hạn | Không giới hạn | Không giới hạn |
  | **Hỏi Cô My (Text)** | **3 lượt/ngày** (~90/th) | **3 lượt/ngày** (~90/th) | **600 lượt/tháng** | **600 lượt/tháng** |
  | **Giọng Aoede (`gemini-3.8-flash-lite-tts`)** | **3 lượt/ngày** (~90/th) | **3 lượt/ngày** (~90/th) | **200 lượt/tháng** (tối đa 8 câu/lượt) | **200 lượt/tháng** |
  | **Chấm Nói & Viết** | 0 | 0 | **15 lượt/tháng** | **15 lượt/tháng** |
  | **AI tiện ích (`util`: tra từ/dịch/coach)** | 15 lượt/ngày | **80 lượt/ngày** | **400 lượt/ngày** | **400 lượt/ngày** |
  | **Nghe chép AI YouTube đa phương thức** | 2 video/ngày | **10 video/ngày** | **30 video/ngày** | **30 video/ngày** |
  | Gắn khóa Gemini cá nhân (BYOK) | Không | Có | Có | Có |
  | Thiết bị đồng thời | 2 thiết bị | 3 thiết bị | 3 thiết bị | 3 thiết bị |
- **Hoàn tiền (`/chinh-sach-hoan-tien`):** Hoàn 100% trong 7 ngày đầu nếu lỗi nghiêm trọng chưa khắc phục trong 48h hoặc sai mô tả, điều kiện dùng chưa quá 25% hạn mức Pro (`<= 150/600` lượt Cô My). Không tự động gia hạn trừ tiền ngầm.

### B. Sai lệch đã phát hiện giữa Tài liệu (`MASTER_AI_BRIEF.md`) và Mã nguồn
1. **Sai lệch tên miền & email mặc định:** Tài liệu ghi `wordnest.vn` / `support@wordnest.vn`, nhưng mã nguồn `src/lib/app-config.ts` đang mặc định `wordnest.io.vn` / `support@wordnest.io.vn` (đang hiện trên trang pháp lý & footer).
2. **Sai lệch mô tả gói `Tự Học (149k/năm)`:** Tài liệu ghi `Tự Học` chỉ dùng khóa cá nhân + giọng cơ bản Hoài My/Ava, **nhưng mã nguồn hiện tại vẫn đang cấp sẵn 3 lượt Aoede/ngày + 3 lượt Cô My/ngày + 80 util/ngày + 10 YouTube AI/ngày suốt 365 ngày từ ví của WordNest.**
3. **Ưu đãi Founders (`119k/năm`, `49k/tháng`):** Có ghi trong `MASTER_AI_BRIEF.md`, nhưng chưa có SKU riêng (sẽ phải phát qua mã `coupons` nếu chạy); trên web công khai chỉ nói chung là "mã giảm giá Founders" (chưa lộ số cũ, khớp kiểm thử SSOT).

### C. Dữ liệu thị trường & chi phí tham khảo (Tra cứu ngày 29/12/2026)
> *Tách biệt hoàn toàn với chi phí thực tế của WordNest (chưa có dữ liệu chạy thật).*
- **Giá công bố của Google cho model giọng đọc mà WordNest đang dùng (`gemini-3.8-flash-lite-tts` — nguồn Google Gemini API / Google Cloud, tra cứu 29/12/2026):**
  - **Text input:** `$0.50 / 1M tokens` (ưu đãi hết **31/12/2026**) → tăng lên **`$1.00 / 1M tokens` từ 01/01/2027**.
  - **Audio output:** `$6.00 / 1M tokens` (ưu đãi hết **31/12/2026**) → **TĂNG GẤP ĐÔI lên `$12.00 / 1M tokens` từ 01/01/2027** (ngay trước đợt ra mắt 30/01/2027!).
- **Mặt bằng thị trường luyện thi TOEIC online tại Việt Nam (tham khảo Study4, tra cứu 29/12/2026):** Combo TOEIC 4 kỹ năng có AI chấm chữa thường bán ưu đãi quanh **~1.650.000đ** (giá gốc ~3.956.000đ). *(Chỉ dùng làm bối cảnh tham khảo phân khúc — không lấy giá đối thủ làm lý do duy nhất để định giá WordNest.)*

### D. Dữ liệu chưa có (Cần đo thật sau Closed Beta / 30 ngày đầu)
- Số lượt hỏi Cô My / giọng Aoede / YouTube AI **trung bình và phân vị 95 (P95)** của 1 học viên thật mỗi tháng.
- Tỷ lệ chuyển đổi `Trải Nghiệm → Tự Học` và `Tự Học → Gia Sư Pro`.
- Tỷ lệ hoàn tiền 7 ngày, tỷ lệ gia hạn sau tháng 1 / quý 1.
- Chi phí thực tế ngoài hạ tầng miễn phí: thuế hộ kinh doanh/doanh nghiệp, phí chuyển khoản/PayOS (nếu nâng gói PayOS), thời gian CSKH thủ công (xử lý chuyển khoản nhầm nội dung, cấp lớp CLB).

---

## 2. Phân Tích Rủi Ro Lỗ (Unit Economics) Với Cấu Hình Hiện Tại

### Rủi ro nghiêm trọng #1 — Giọng Aoede tăng giá gấp đôi từ 01/01/2027
- Ước tính 1 lượt Cô My nói 25 giây (~750 audio output tokens) ở mức chuẩn `$12 / 1M audio tokens` tốn khoảng **`$0.009` ≈ 230đ/lượt**.
- Do `MAX_AOEDE_CLAUSES_PER_TURN = 8` cho phép gom nhiều đoạn trong 1 `turnId`, nếu 1 câu giảng dài 50–60 giây (~1.600–2.000 audio tokens), chi phí có thể lên tới **~450–600đ/lượt**.
- **Hệ quả nếu 1 học viên dùng hết hạn mức hiện tại:**
  - **Gói Gia Sư Pro (59k/tháng · 49,6k/tháng theo quý):** 200 lượt Aoede × 230–500đ = **46.000đ – 100.000đ CHỈ RIÊNG tiền giọng nói** (chưa tính 600 lượt text `gemini-3.5-flash`, 15 lượt chấm Nói/Viết, 30 video YouTube AI/ngày). Nếu chỉ cần 15–20% người dùng Pro học chăm mỗi ngày, gói Pro có nguy cơ **âm biên lợi nhuận ngay trên người dùng tích cực nhất**.
  - **Gói Học Kỳ (129k/4 tháng = 32.250đ/tháng) & CLB (39.000đ/tháng):** Cấp full 600 text + 200 Aoede/tháng với doanh thu chỉ 32k–39k/tháng — **rủi ro lỗ cao nhất nếu cả lớp ôn nước rút trước kỳ thi cùng lúc**.
  - **Gói Tự Học (149k/năm = 12.400đ/tháng):** Đang vô tình cấp `3 lượt Aoede/ngày` (= tối đa 90 lượt/tháng ≈ **20.000đ–45.000đ/tháng**) trong suốt 12 tháng. Chỉ cần người dùng học đều 10 ngày/tháng là **lỗ ngay từ tháng đầu tiên**.

### Rủi ro #2 — Hạn mức `YouTube AI` & `util` quá rộng so với nhu cầu thực
- `pro`/`club` đang mở `30 video YouTube AI/ngày` (`900 video/tháng`) và `400 util/ngày` (`12.000 lượt/tháng`); `self_study` mở `10 video YouTube AI/ngày` (`300 video/tháng`). Xử lý âm thanh đa phương thức tốn token input rất lớn, dễ bị 1 số ít người dùng hoặc bot cào gây sốc hóa đơn Gemini API.

### Rủi ro #3 — Bẫy giá giữa `Tự Học 1 năm (149k)` và `Gia Sư Pro 3 tháng (149k)`
- Hai gói có **cùng con số 149.000đ** nhưng chu kỳ lệch nhau 4 lần (`12 tháng` vs `3 tháng`), khiến người mua phải dừng lại tính toán. Đồng thời chưa có **gói Pro 1 năm** cho người muốn đóng 1 lần và giúp WordNest thu dòng tiền sớm.

---

## 3. Ba Phương Án Giá Để Chủ Dự Án Lựa Chọn

> **Nguyên tắc chung cho mọi phương án:** Giữ trọn triết lý *chi phí thân thiện với sinh viên*, thanh toán 1 lần không tự trừ tiền ngầm, bảo đảm chi phí AI luôn có trần an toàn trước khi mở rộng.

### Phương án KHUYẾN NGHỊ CHÍNH (Phương án 1): **Giữ giá bán sinh viên — Khóa trần chi phí AI & Aoede thông minh**
*Ý tưởng: Không tăng giá sốc gây cản trở chuyển đổi ban đầu, mà **chỉnh lại cấu trúc quota AI cho khớp với giá tiền** để giữ biên lợi nhuận gộp ước tính `>= 60–75%` kể cả với người học chăm.*

| Gói | Mức giá đề xuất | Điểm thay đổi chính so với hiện tại |
|---|---|---|
| **Trải Nghiệm (`free`)** | **0đ** (giữ nguyên) | Giữ 1 bộ đề mẫu + 15 câu giải thích + 100 từ; Cô My **3 lượt/ngày (giọng Hoài My 0đ)** + **3 lượt giọng Aoede dùng thử/tháng** (đủ trải nghiệm chất lượng giọng mà không bị cày Free tốn tiền); YouTube AI `1 video/ngày`. |
| **Tự Học (`self_study`)** | **149.000đ / năm** *(hoặc **199.000đ / năm** sau đợt 1)* | Mở 100% 12 bộ đề + 200/200 lời giải + không giới hạn Sổ từ/Nghe chép sẵn + gắn khóa cá nhân (BYOK). Cô My từ hệ thống: **3 lượt/ngày bằng giọng Hoài My 0đ** (không cấp 90 lượt Aoede/tháng gây lỗ); `util` 40/ngày; YouTube AI `2 video/ngày`. |
| **Gia Sư Pro (`pro`)** | **69.000đ / tháng** · **179.000đ / 3 tháng** (~59,6k/th) · *(tùy chọn thêm **499.000đ / năm**)* | Cô My **300 lượt/tháng** (thực tế 10 câu/ngày đã rất dư với người học thật, vì 100% câu đã có lời giải tĩnh 0đ), trong đó **60–80 lượt giọng Aoede/tháng** (còn lại tự chuyển mượt Hoài My 0đ) + **10 lượt chấm Nói/Viết/tháng** + YouTube AI `5 video/ngày` + `util` 150/ngày. |
| **Lớp Học & CLB (`club`)** | **39.000đ/HV/tháng** (từ 20 HV) · Học kỳ **149.000đ/4 tháng** (~37k/th) | Đổi sang hạng **CLB Tiêu chuẩn** (Full 12 bộ đề + Cổng Giáo viên + 150 lượt Cô My text + 30 lượt Aoede/tháng + 5 lượt Nói/Viết/tháng) để chắc chắn có lãi ngay ở mức 39k/HV. |

- **Ước tính chi phí AI tối đa (trường hợp dùng hết 100% hạn mức Pro 69k):** ~60–80 Aoede (~15k–22kđ) + 300 text Flash (~4k–7kđ) + 10 Nói/Viết (~3kđ) ≈ **22k–32kđ ở kịch bản cực đoan**, còn với người dùng trung bình (dùng 30–40% quota) chi phí chỉ khoảng **8k–12kđ/tháng → biên gộp ~80%+**.
- **Ưu điểm:** Giữ sức hút giá sinh viên, dập tắt hoàn toàn 3 lỗ hổng cháy tiền (`self_study` Aoede, `Pro` 200 Aoede × 8 clauses, `YouTube AI` 30 video/ngày), dễ giải thích cho học viên.
- **Rủi ro & điều kiện:** Cần ghi rõ trên bảng giá trước ngày bán chính thức để không gây hụt hẫng. Cần đo P95 thực tế sau 30 ngày.

---

### Phương án So Sánh 2: **Giữ nguyên 100% giá & quota hiện tại trong 60 ngày đầu (Đo thật trước khi chỉnh)**
- **Cách làm:** Giữ nguyên `149k/năm`, `59k/tháng`, `149k/3 tháng`, `39k/HV/tháng` và toàn bộ quota hiện có trong 60 ngày đầu với **trần cứng ngân sách AI** (ví dụ giới hạn tổng số suất bán Pro đợt 1 ở mức 100–200 suất và đặt cảnh báo chi tiêu Gemini API ở mức 1.000.000đ/tháng).
- **Ưu điểm:** Không cần sửa bảng giá hay kiểm thử ngay lúc này; ra mắt nhanh đúng hẹn.
- **Rủi ro lớn:** Nếu gặp đợt sinh viên ôn thi dày đặc hoặc nhóm dùng YouTube AI + Aoede nặng, quỹ 5.000.000đ có thể bị bào mòn nhanh, và việc **cắt giảm quota sau khi khách đã mua** gây phản ứng xấu hơn nhiều so với đặt đúng ngay từ đầu.

---

### Phương án So Sánh 3: **Định vị giá trị cao hơn (Tách rõ Gói Nội Dung & Gói Gia Sư AI Cao Cấp)**
- **Cách làm:**
  - `Tự Học`: **249.000đ / năm** (~21k/tháng — toàn bộ kho đề, hành trình, từ vựng, lời giải tĩnh, 0 AI trả phí từ server, có BYOK).
  - `Gia Sư Pro`: **99.000đ / tháng** · **249.000đ / 3 tháng** (giữ nguyên 600 lượt Cô My + 150–200 lượt Aoede + 15 lượt chấm Nói/Viết).
  - `Lớp Học / CLB`: **49.000đ/HV/tháng** (nội dung + Cổng Giáo viên) hoặc **69.000đ/HV/tháng** (kèm Gia Sư Pro).
- **Ưu điểm:** Biên lợi nhuận cao ngay cả khi học viên dùng nhiều Aoede; đủ ngân sách thuê giáo viên kiểm định thêm đề và chạy quảng cáo.
- **Rủi ro:** Tỷ lệ chuyển đổi ban đầu ở nhóm sinh viên (chưa biết thương hiệu WordNest) có thể thấp hơn đáng kể so với mức 59k–69k/tháng.

---

## 4. Chính Sách Bảo Lưu Khách Hàng Cũ (Grandfathering) & Quy Trình Rà Soát Định Kỳ

### Khi điều chỉnh giá trong tương lai
- **Không bao giờ hạ quyền lợi trong thời hạn khách đã trả tiền:** Ai đã mua gói năm/quý/tháng vẫn giữ đủ quyền lợi tới hết hạn hợp đồng.
- **Thông báo trước tối thiểu 14 ngày** qua email và thông báo trong app trước khi áp giá mới.
- **Ưu đãi gia hạn cho người dùng sớm (Founders Lock):** Cho phép khách cũ gia hạn thêm 1 chu kỳ ở mức giá cũ trước ngày tăng giá để giữ thiện cảm và kéo dòng tiền.
- **Triển khai kỹ thuật an toàn 1 nguồn:** Mọi lần đổi giá sau này chỉ sửa đúng `SHARED_BILLING_SKUS` (`src/lib/shared-payos-core.ts`) và `SHARED_TIER_LIMITS` (`src/lib/shared-entitlements-core.ts`), sau đó cập nhật các test SSOT (`tests/fix25-pricing-legal-brand-ssot.test.ts`, `tests/entitlement-parity.test.ts`) và chạy `npm run verify:commercial`.

### Quy trình rà soát giá định kỳ (Mỗi 90 ngày) & Bộ KPI bắt buộc theo dõi
Không cố định 1 mức giá cho nhiều năm — cứ **cuối mỗi quý (90 ngày)** rà 6 chỉ số thực từ bảng `orders`, `quota_counters`, `telemetry` và hóa đơn Google Cloud / Resend / Cloudflare:
1. **Chi phí AI thực bình quân / 1 người dùng trả phí (`AI Cost / Paid User`)** tách riêng theo gói (`free`, `self_study`, `pro`, `club`). *Ngưỡng báo động:* vượt quá **25% doanh thu tháng của gói đó**.
2. **Mức dùng quota thực (Trung bình & P95)** của Text, Aoede TTS, Nói/Viết và YouTube AI.
3. **Biên lợi nhuận gộp theo từng gói** = `(Doanh thu thực thu - Chi phí AI - Phí thanh toán/hạ tầng biến đổi) / Doanh thu`. *Mục tiêu tối thiểu:* `>= 65%` với gói Pro và `>= 85%` với gói Tự Học.
4. **Tỷ lệ chuyển đổi `Free → Paid`** và tỷ trọng chọn `Tự Học` vs `Pro`.
5. **Tỷ lệ gia hạn (Renewal / Churn)** sau tháng 1 và quý 1.
6. **Tỷ lệ hoàn tiền 7 ngày (`Refund Rate`)** và lý do hoàn tiền phổ biến nhất.
