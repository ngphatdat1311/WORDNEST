# WordNest v3.0.0 — Sổ Tay Ra Mắt & Vận Hành 1 Trang A4 Cho Chủ Dự Án

> **Chúc mừng bạn!** Toàn bộ phần mềm, 2.000+ từ vựng, 5 Bộ Đề Thực Chiến TOEIC (1.000 câu đã kiểm định 3 lớp 100%), 300+ câu Tự lắp đề, Gia sư 1-1 Cô My, Đăng ký Email/Google, Thanh toán VietQR PayOS, Cổng Quản Trị Doanh Thu, 3 trang Pháp lý và bản dựng sạch bản quyền (`COMMERCIAL_BUILD=true`) đã hoàn thiện 100%.
>
> Dưới đây là **6 bước bấm nút duy nhất** để bạn đưa WordNest lên tên miền thật và **quy trình 5 phút mỗi sáng** sau khi mở bán.

---

## Phần 1 — 6 Bước Bấm Nút Để Lên Sóng `wordnest.vn` (Làm Đúng 1 Lần)

### Bước 1: Mua tên miền & trỏ DNS trên Cloudflare (~200k–300k/năm)
1. Mua tên miền **`wordnest.vn`** (tại Tenten / PA Việt Nam / MatBao) rồi thêm vào **Cloudflare Free** (đổi 2 dòng Nameserver theo hướng dẫn Cloudflare).
2. Trên Cloudflare DNS sẽ có 3 địa chỉ gọn gàng:
   - `wordnest.vn` → trang web chính (trỏ về hosting Vercel / VPS của bạn).
   - `app.wordnest.vn` → ứng dụng học tập (trỏ cùng ứng dụng Next.js hoặc dùng chung `wordnest.vn`).
   - `media.wordnest.vn` → gắn thẳng vào **Cloudflare R2** ở Bước 2.

### Bước 2: Bật Cơ sở dữ liệu Cloudflare D1 & Kho Audio/Ảnh Cloudflare R2 (0đ/tháng)
1. Trong Cloudflare Dashboard → **Workers & Pages → D1**: tạo database `wordnest-db`, sao chép mã **`database_id`** thật rồi thay vào dòng `database_id = "<YOUR_CLOUDFLARE_D1_DATABASE_ID>"` trong file `cloudflare/d1-worker/wrangler.toml`.
2. Khởi tạo bảng D1, nạp các bí mật cho Worker (kể cả Cron tự động đối soát PayOS mỗi 5 phút đã khai báo sẵn `[triggers] crons = ["*/5 * * * *"]`) và deploy Worker (địa chỉ nhận được sẽ có dạng `https://wordnest-d1-api.<ten-tai-khoan>.workers.dev`):
   ```bash
   npx wrangler login
   npx wrangler d1 execute wordnest-db --remote --file=cloudflare/d1-worker/schema.sql
   npx wrangler d1 execute wordnest-db --remote --file=cloudflare/d1-worker/migrations/0002_commercial_v3.sql
   cd cloudflare/d1-worker
   npx wrangler secret put WORKER_SECRET
   npx wrangler secret put SESSION_SECRET
   npx wrangler secret put SECRETS_ENC_KEY
   npx wrangler secret put CRON_SECRET
   npx wrangler secret put APP_RECONCILE_URL
   npx wrangler deploy
   ```
   - `WORKER_SECRET`: chuỗi ngẫu nhiên 64 ký tự (dán trùng vào `WORDNEST_D1_API_SECRET` trên Web).
   - `SESSION_SECRET`: chuỗi 64 ký tự khác hoàn toàn `WORKER_SECRET` (dán trùng vào `WORDNEST_SESSION_SECRET`).
   - `SECRETS_ENC_KEY`: chuỗi 64 ký tự mã hóa AES-256-GCM (dán trùng vào `WORDNEST_SECRETS_ENC_KEY`).
   - `CRON_SECRET`: chuỗi bí mật đối soát PayOS 5 phút (dán trùng vào `WORDNEST_CRON_SECRET`).
   - `APP_RECONCILE_URL`: nhập `https://app.wordnest.vn/api/billing/reconcile`.
3. Trong Cloudflare Dashboard → **R2 Object Storage**: tạo bucket tên `wordnest-media` → vào mục **Settings → Custom Domains** gắn `media.wordnest.vn` → quay lại thư mục dự án chạy 1 lệnh duy nhất để đẩy 40 tệp MP3 + ảnh Part 1 + ảnh bìa (`72,41 MB`):
   ```bash
   R2_BUCKET=wordnest-media npm run upload:r2
   ```

### Bước 3: Lấy 3 bộ khóa miễn phí đứng tên bạn (Resend · Google · PayOS)
1. **Resend (gửi Email OTP & biên lai — miễn phí 3.000 thư/tháng):**
   - Vào [resend.com](https://resend.com) → **Domains → Add Domain** nhập `wordnest.vn` → dán 3 dòng DNS xác thực sang Cloudflare → vào **API Keys → Create API Key** lấy `RESEND_API_KEY`, và điền `WORDNEST_EMAIL_FROM=WordNest <no-reply@wordnest.vn>`.
2. **Google OAuth (Đăng nhập Google 1 chạm — miễn phí):**
   - Vào [console.cloud.google.com](https://console.cloud.google.com) → **APIs & Services → Credentials → Create OAuth client ID (Web application)**.
   - Authorized redirect URI: `https://app.wordnest.vn/api/auth/google/callback` (và `https://wordnest.vn/api/auth/google/callback` nếu dùng chung).
   - Lấy `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET`.
3. **PayOS (Thanh toán VietQR tự động mở gói sau 5 giây — 0đ phí cố định):**
   - Vào [my.payos.vn](https://my.payos.vn) → liên kết tài khoản ngân hàng nhận tiền của bạn → tạo Kênh thanh toán `WordNest`.
   - Lấy `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`.
   - Ở ô **Webhook URL**, dán: `https://app.wordnest.vn/api/billing/payos/webhook` và bấm **Xác nhận**.

### Bước 4: Đưa Web lên mạng (Vercel / VPS) với khóa thương mại sạch
- Mở file mẫu [`ENV_PRODUCTION_TEMPLATE.md`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/docs/launch-playbook/ENV_PRODUCTION_TEMPLATE.md), sao chép toàn bộ các biến môi trường (bao gồm `WORDNEST_D1_WORKER_URL=https://wordnest-d1-api.<ten-tai-khoan>.workers.dev`, `WORDNEST_SECRETS_ENC_KEY`, `TRUSTED_PROXY_HEADER`, `GEMINI_API_KEYS`, `WORDNEST_ENABLE_2K_TEST_SKU=0`) dán vào mục **Environment Variables** của nhà cung cấp hosting.
- Đảm bảo **2 dòng quan trọng nhất luôn bằng `true`**:
  - `COMMERCIAL_BUILD=true`
  - `NEXT_PUBLIC_COMMERCIAL_BUILD=true`
- Lệnh build chuẩn: `npm run build:commercial`.
- Cron đối soát PayOS mỗi **5 phút** (`*/5 * * * *`) đã được tích hợp sẵn trong `cloudflare/d1-worker/wrangler.toml` và sẽ tự gọi `POST https://app.wordnest.vn/api/billing/reconcile` kèm header `X-WordNest-Cron-Secret` ngay sau khi bạn hoàn tất Bước 2.

### Bước 5: Bài Test Sống 2.000đ PayOS Thật (BẮT BUỘC làm trước khi quảng cáo)
1. Nếu muốn test bằng gói test 2.000đ sẵn có (`pro_test_2k`), tạm bật `WORDNEST_ENABLE_2K_TEST_SKU=1` trên hosting (hoặc vào tài khoản **`admin` → `Doanh thu & Bán hàng` → `Mã giảm giá & CLB`** tạo mã giảm **`TEST2K`** sao cho đơn còn **2.000đ**).
2. Mở bằng tài khoản học viên thường → vào **`/bang-gia`** → nhập mã (hoặc chọn gói test) → quét mã VietQR bằng app ngân hàng của chính bạn và chuyển thật **2.000đ**.
3. Đếm **5–15 giây**:
   - Màn hình tự hiện dấu tích xanh chúc mừng lên gói mới.
   - Hộp thư nhận ngay **Email biên lai WordNest**.
   - Vào lại Cổng Admin thấy doanh thu cộng ngay **2.000đ**!
4. Sau khi test sống thành công, **nhớ đặt lại `WORDNEST_ENABLE_2K_TEST_SKU=0`** ngay trước khi mở bán công khai.

### Bước 6: Kiểm tra thẻ chia sẻ mạng xã hội
- Dán link `https://wordnest.vn/gioi-thieu` vào tin nhắn Zalo (Cloud của tôi) hoặc Facebook: thấy hiện tấm thẻ OpenGraph tiếng Việt có dấu sắc nét là **CHÍNH THỨC SẴN SÀNG MỞ BÁN!**

---

## Phần 2 — Quy Trình Vận Hành 5 Phút Mỗi Sáng (Sau Khi Mở Bán)

1. **Mở Cổng Admin → mục `Doanh thu & Bán hàng` (2 phút):**
   - Xem **Doanh thu hôm nay**, **Lãi ròng dự kiến 30 ngày** và kiểm tra xem có **Đơn chờ** nào bị treo quá 10 phút không → nếu có bấm 1 nút **`Đối soát đơn treo`**.
   - Xem tab **`Báo lỗi câu hỏi`**: nếu có học viên góp ý câu nào, gửi ngay mã câu đó cho Antigravity để kiểm tra và cập nhật OTA trong 5 giây.
   - Xem tab **`Danh sách chờ (Waitlist)`**: cuối tuần bấm **`Tải file CSV`** để gửi email ưu đãi cho nhóm đăng ký mới.
2. **Khi có CLB Tiếng Anh Đại Học đặt mua gói nhóm (1 phút):**
   - Vào **`Doanh thu & Bán hàng` → `Mã giảm giá & CLB`** → khung **Xuất hàng loạt mã kích hoạt Lớp Học / CLB** → gõ tên CLB (VD: `CLB Tiếng Anh Bách Khoa`), số lượng (VD: `50`), số ngày (`90`) → bấm **Xuất mã** → bấm **`Tải file CSV`** gửi thẳng cho Ban Chủ Nhiệm CLB.
3. **Khi có khách chuyển khoản nhầm nội dung (30 giây):**
   - Xin ảnh chụp biên lai giao dịch từ khách → kiểm tra tiền đã vào tài khoản ngân hàng của bạn → vào **`Đơn hàng & Bật gói tay`** → chọn tên học viên + gói + số ngày → bấm **`Cập nhật gói ngay`** là xong!

---

## Phần 3 — 4 Mẫu Tin Nhắn Trả Lời Nhanh Cho Học Viên

- **Học viên mất gốc hỏi có học được không:**
  > *"Rất hợp luôn bạn nhé! Bạn tạo tài khoản miễn phí trên wordnest.vn, làm bài test đầu vào 3 phút là hệ thống tự xếp lộ trình TOEIC 450–550 từng ngày. Trước mỗi đề đều có bảng ôn từ vựng, chấm xong có sẵn lời giải tiếng Việt dễ hiểu và Cô My kèm 1-1 nên mất gốc đọc là hiểu ngay ạ!"*
- **Học viên quên nhận mã OTP:**
  > *"Bạn kiểm tra giúp mình thêm mục Quảng cáo / Thư rác (Spam) trong Gmail nhé, đôi khi thư đầu tiên bị lọc vào đó. Hoặc nhanh nhất bạn bấm nút 'Đăng nhập nhanh bằng Google' là vào học luôn trong 1 giây không cần chờ mã ạ!"*
- **Học viên chuyển khoản xong nhưng quên giữ nguyên nội dung:**
  > *"Bạn yên tâm nhé, không mất tiền đâu ạ! Bạn chụp giúp mình ảnh biên lai chuyển khoản kèm email đăng nhập WordNest gửi qua đây, mình kiểm tra rồi bật gói thủ công ngay cho bạn trong vài phút nhé!"*
- **Học viên hỏi chính sách hoàn tiền:**
  > *"WordNest cam kết hoàn tiền 100% trong 7 ngày đầu nếu trải nghiệm không đúng như giới thiệu bạn nhé (xem chi tiết tại wordnest.vn/chinh-sach-hoan-tien). Bạn cứ đăng ký dùng thử gói Trải Nghiệm miễn phí trước cho yên tâm hoàn toàn ạ!"*
