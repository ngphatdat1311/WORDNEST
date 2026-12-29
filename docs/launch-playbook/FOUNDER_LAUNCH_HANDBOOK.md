# WordNest v3.2.0 — Sổ Tay Ra Mắt & Vận Hành 1 Trang A4 Cho Chủ Dự Án

> **Chúc mừng bạn!** Toàn bộ phần mềm **WordNest v3.2.0**, 2.000+ từ vựng FSRS v5, **Hành trình học game 6 Chặng** gắn chặt với **12 Bộ Đề Thực Chiến TOEIC Độc Quyền (24 đề · 2.400 câu có 100% lời giải tĩnh 4 lớp, 72 ảnh Part 1 & 12 Audio 4 giọng Mỹ·Anh·Úc·Canada)**, **373 câu Tự lắp đề (kèm 50 Mini-Listening MP3)**, **Chat trong app (Hỗ trợ Admin · Lớp học · Lời mời kết bạn theo `@username`)**, phòng TOEIC Speaking & Writing, Cổng Giáo Viên/CLB, Gia sư 1-1 Cô My, Đăng ký Email/Google, Thanh toán VietQR PayOS qua Cloudflare Worker, Cổng Quản Trị Doanh Thu, 3 trang Pháp lý và bản dựng sạch 100% bản quyền (`COMMERCIAL_BUILD=true`) đã hoàn thiện sẵn sàng mở bán.
>
> Dưới đây là **6 bước bấm nút duy nhất** để bạn đưa WordNest lên tên miền thật và **quy trình 5 phút mỗi sáng** sau khi mở bán.

---

## Phần 1 — 6 Bước Bấm Nút Để Lên Sóng `wordnest.vn` (Làm Đúng 1 Lần)

### Bước 1: Mua tên miền & trỏ DNS trên Cloudflare (~200k–300k/năm)
1. Mua tên miền **`wordnest.vn`** (tại Tenten / PA Việt Nam / MatBao) rồi thêm vào **Cloudflare Free** (đổi 2 dòng Nameserver theo hướng dẫn Cloudflare).
2. Trên Cloudflare DNS sẽ có 3–4 địa chỉ gọn gàng:
   - `wordnest.vn` → trang web giới thiệu chính (trỏ về hosting Vercel / VPS của bạn).
   - `app.wordnest.vn` → ứng dụng học tập (trỏ cùng ứng dụng Next.js hoặc dùng chung `wordnest.vn`).
   - `media.wordnest.vn` → gắn thẳng vào **Cloudflare R2 công khai (`wordnest-media`)** ở Bước 2.
   - *(Khuyên dùng)* `api.wordnest.vn` → gắn Custom Domain cho **Cloudflare Worker (`wordnest-d1-api`)** để Webhook PayOS & Đồng bộ chạy dưới tên miền đẹp của bạn.

### Bước 2: Bật Cơ sở dữ liệu Cloudflare D1, 2 Kho Cloudflare R2 & Deploy Worker (0đ/tháng)
1. **Tạo Database D1:** Trong Cloudflare Dashboard → **Workers & Pages → D1**: tạo database `wordnest-db`, sao chép mã **`database_id`** thật rồi thay vào dòng `database_id = "<YOUR_CLOUDFLARE_D1_DATABASE_ID>"` trong file `cloudflare/d1-worker/wrangler.toml`.
2. **Tạo 2 Kho R2 (Công khai + Riêng tư chống tải lậu đề trả phí):**
   - Trong Cloudflare Dashboard → **R2 Object Storage**, tạo **2 bucket**:
     1. **`wordnest-media`** *(Công khai)* → vào **Settings → Custom Domains** gắn `media.wordnest.vn` (chứa **19 tệp công khai · 13.58 MB**: 12 ảnh bìa sách + 1 MP3 & 6 ảnh Part 1 của đề dùng thử miễn phí 450 Bộ 1).
     2. **`wordnest-exam-assets-private`** *(Riêng tư — KHÔNG bật Public Access / KHÔNG gắn Custom Domain)* (chứa **160 tệp đề trả phí riêng tư · 186 MB**: 11 MP3, 66 ảnh Part 1, 22 đề LaTeX, 11 Transcript & 50 Mini-Listening MP3, chỉ mở qua Worker khi học viên có gói trả phí hợp lệ).
   - Mở `cloudflare/d1-worker/wrangler.toml` và **bỏ dấu `#`** ở 3 dòng `[[r2_buckets]]` cuối file để gắn kho riêng tư vào Worker:
     ```toml
     [[r2_buckets]]
     binding = "EXAM_ASSETS"
     bucket_name = "wordnest-exam-assets-private"
     ```
3. **Khởi tạo bảng D1 (chọn 1 trong 2 tình huống):**
   - **Tình huống A — Cài mới hoàn toàn (database `wordnest-db` vừa tạo trống):** Chỉ cần chạy **1 lệnh duy nhất** (`schema.sql` đã gộp sẵn toàn bộ bảng & ràng buộc mới nhất v3.2.0):
     ```bash
     npx wrangler login
     npx wrangler d1 execute wordnest-db --remote --file=cloudflare/d1-worker/schema.sql
     ```
   - **Tình huống B — Nâng cấp database `wordnest-db` đã chạy từ bản cũ:** Chạy lần lượt các bản vá còn thiếu:
     ```bash
     npx wrangler d1 execute wordnest-db --remote --file=cloudflare/d1-worker/migrations/0002_commercial_v3.sql
     npx wrangler d1 execute wordnest-db --remote --file=cloudflare/d1-worker/migrations/0003_subscriptions_source_order_unique.sql
     npx wrangler d1 execute wordnest-db --remote --file=cloudflare/d1-worker/migrations/0004_coupon_redemptions.sql
     npx wrangler d1 execute wordnest-db --remote --file=cloudflare/d1-worker/migrations/0005_expand_user_roles.sql
     npx wrangler d1 execute wordnest-db --remote --file=cloudflare/d1-worker/migrations/0006_teacher_portal.sql
     npx wrangler d1 execute wordnest-db --remote --file=cloudflare/d1-worker/migrations/0007_in_app_chat.sql
     npx wrangler d1 execute wordnest-db --remote --file=cloudflare/d1-worker/migrations/0008_chat_friends.sql
     npx wrangler d1 execute wordnest-db --remote --file=cloudflare/d1-worker/migrations/0009_admin_scopes.sql
     npx wrangler d1 execute wordnest-db --remote --file=cloudflare/d1-worker/migrations/0010_admin_idempotency.sql
     npx wrangler d1 execute wordnest-db --remote --file=cloudflare/d1-worker/migrations/0011_operational_indexes.sql
     ```
     *(Lưu ý: Chạy `0005` → `0009` → `0010` → `0011` **trước** bước `wrangler deploy`, không chạy lặp `0009` lần 2 và tuyệt đối không chạy lại `0005` sau khi đã có `0009` hoặc đã deploy Worker. Riêng `0011` chỉ thêm 4 index vận hành. Xác nhận đã áp bằng lệnh chỉ-đọc: `npx wrangler d1 execute wordnest-db --remote --command "PRAGMA table_info(users);"` — thấy cột `admin_scopes` là đạt.)*
4. **Đẩy toàn bộ 19 tệp công khai (13.58 MB) + 160 tệp trả phí riêng tư (186 MB) lên R2 chỉ bằng 1 lệnh:**
   ```bash
   R2_BUCKET=wordnest-media R2_PRIVATE_BUCKET=wordnest-exam-assets-private npm run upload:r2:all
   ```
   *(Mẹo: Chạy thử `npm run upload:r2:all -- --dry-run` trước nếu muốn xem danh sách tệp sẽ tải lên.)*
5. **Nạp các khóa bí mật cho Cloudflare Worker & Deploy** (PayOS chạy tập trung 100% trên Worker, cả Web lẫn App Desktop đều gọi qua Worker cực kỳ an toàn):
   ```bash
   cd cloudflare/d1-worker
   npx wrangler secret put WORKER_SECRET
   npx wrangler secret put SESSION_SECRET
   npx wrangler secret put SECRETS_ENC_KEY
   npx wrangler secret put CRON_SECRET
   npx wrangler secret put APP_RECONCILE_URL
   npx wrangler secret put PAYOS_CLIENT_ID
   npx wrangler secret put PAYOS_API_KEY
   npx wrangler secret put PAYOS_CHECKSUM_KEY
   npx wrangler secret put PAYOS_RETURN_BASE_URL
   npx wrangler secret put RESEND_API_KEY
   npx wrangler secret put WORDNEST_EMAIL_FROM
   npx wrangler secret put GEMINI_API_KEY
   npx wrangler deploy
   ```
   - `WORKER_SECRET`: chuỗi ngẫu nhiên 64 ký tự (dán trùng vào `WORDNEST_D1_API_SECRET` trên Web).
   - `SESSION_SECRET`: chuỗi 64 ký tự **khác hoàn toàn `WORKER_SECRET`** (dán trùng vào `WORDNEST_SESSION_SECRET`).
   - `SECRETS_ENC_KEY`: chuỗi 64 ký tự mã hóa AES-256-GCM (dán trùng vào `WORDNEST_SECRETS_ENC_KEY`).
   - `CRON_SECRET`: chuỗi bí mật đối soát PayOS 5 phút (dán trùng vào `WORDNEST_CRON_SECRET`).
   - `APP_RECONCILE_URL`: nhập `https://app.wordnest.vn/api/billing/reconcile`.
   - `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`: lấy từ Bước 3 bên dưới.
   - `PAYOS_RETURN_BASE_URL`: nhập `https://app.wordnest.vn` (địa chỉ trang quay về sau khi thanh toán PayOS).
   - `GEMINI_API_KEY`: khóa Gemini dùng cho Gia sư 1-1 Cô My khi chạy qua Cloud Gateway.

### Bước 3: Lấy 3 bộ khóa miễn phí đứng tên bạn (Resend · Google · PayOS)
1. **Resend (gửi Email OTP & biên lai — miễn phí 3.000 thư/tháng):**
   - Vào [resend.com](https://resend.com) → **Domains → Add Domain** nhập `wordnest.vn` → dán 3 dòng DNS xác thực sang Cloudflare → vào **API Keys → Create API Key** lấy `RESEND_API_KEY`, và điền `WORDNEST_EMAIL_FROM=WordNest <no-reply@wordnest.vn>`.
2. **Google OAuth (Đăng nhập Google 1 chạm — miễn phí):**
   - Vào [console.cloud.google.com](https://console.cloud.google.com) → **APIs & Services → Credentials → Create OAuth client ID (Web application)**.
   - Authorized redirect URI: `https://app.wordnest.vn/api/auth/google/callback` (và `https://wordnest.vn/api/auth/google/callback` nếu dùng chung).
   - Lấy `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET`.
3. **PayOS (Thanh toán VietQR tự động mở gói sau 5 giây — 0đ phí cố định):**
   - Vào [my.payos.vn](https://my.payos.vn) → liên kết tài khoản ngân hàng nhận tiền của bạn → tạo Kênh thanh toán `WordNest`.
   - Lấy `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` (nạp vào Worker ở Bước 2).
   - Ở ô **Webhook URL** trên PayOS Dashboard, dán thẳng địa chỉ Worker của bạn rồi bấm **Xác nhận**:
     - `https://wordnest-d1-api.<ten-tai-khoan>.workers.dev/webhooks/payos`
     - *(Hoặc nếu đã gắn Custom Domain Worker ở Bước 1: `https://api.wordnest.vn/webhooks/payos`)*

### Bước 4: Đưa Web lên mạng (Vercel / VPS) với khóa thương mại sạch
- Mở file mẫu [`ENV_PRODUCTION_TEMPLATE.md`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/docs/launch-playbook/ENV_PRODUCTION_TEMPLATE.md), sao chép toàn bộ các biến môi trường (bao gồm `WORDNEST_D1_WORKER_URL`, `WORDNEST_SECRETS_ENC_KEY`, `TRUSTED_PROXY_HEADER`, `GEMINI_API_KEYS`, `NEXT_PUBLIC_OPERATOR_*`, `WORDNEST_ENABLE_2K_TEST_SKU=0`) dán vào mục **Environment Variables** của nhà cung cấp hosting.
- Đảm bảo **2 dòng quan trọng nhất luôn bằng `true`**:
  - `COMMERCIAL_BUILD=true`
  - `NEXT_PUBLIC_COMMERCIAL_BUILD=true`
- Lệnh build chuẩn (tự động kiểm tra sạch 100% bản quyền & sạch 100% đáp án trong client JS bundle):
  ```bash
  npm run build:commercial
  ```
- Cron đối soát PayOS mỗi **5 phút** (`*/5 * * * *`) đã được tích hợp sẵn trong `cloudflare/d1-worker/wrangler.toml` để tự cứu mọi đơn hàng bị trễ webhook.

### Bước 5: Bài Test Sống 2.000đ PayOS Thật (BẮT BUỘC làm trước khi quảng cáo)
1. Tạm bật gói test 2.000đ (`pro_test_2k`) trên Worker:
   ```bash
   cd cloudflare/d1-worker && echo "1" | npx wrangler secret put WORDNEST_ENABLE_2K_TEST_SKU
   ```
   *(Hoặc vào tài khoản **`admin` → `Doanh thu & Bán hàng` → `Mã giảm giá & CLB`** tạo mã giảm **`TEST2K`** sao cho đơn còn **2.000đ**.)*
2. Mở bằng tài khoản học viên thường → vào **`/bang-gia`** → chọn gói test (hoặc nhập mã) → quét mã VietQR bằng app ngân hàng của chính bạn và chuyển thật **2.000đ**.
3. Đếm **5–15 giây**:
   - Màn hình tự hiện dấu tích xanh chúc mừng lên gói mới.
   - Hộp thư nhận ngay **Email biên lai WordNest**.
   - Vào lại Cổng Admin thấy doanh thu cộng ngay **2.000đ** và mở được ngay các bộ đề trả phí (600–700, 750–850, 850–990) phát từ Private R2!
4. Sau khi test sống thành công, **nhớ tắt ngay gói 2.000đ** trước khi mở bán công khai:
   ```bash
   cd cloudflare/d1-worker && echo "0" | npx wrangler secret put WORDNEST_ENABLE_2K_TEST_SKU
   ```
   *(Và đặt `WORDNEST_ENABLE_2K_TEST_SKU=0` trên hosting Web.)*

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
  > *"Rất hợp luôn bạn nhé! Bạn tạo tài khoản miễn phí trên wordnest.vn, làm bài test đầu vào 3 phút là hệ thống tự xếp lộ trình TOEIC 450–550 từng ngày. Trước mỗi đề đều có bảng ôn từ vựng, chấm xong có sẵn lời giải tiếng Việt dễ hiểu 4 lớp và Cô My kèm 1-1 nên mất gốc đọc là hiểu ngay ạ!"*
- **Học viên quên nhận mã OTP:**
  > *"Bạn kiểm tra giúp mình thêm mục Quảng cáo / Thư rác (Spam) trong Gmail nhé, đôi khi thư đầu tiên bị lọc vào đó. Hoặc nhanh nhất bạn bấm nút 'Đăng nhập nhanh bằng Google' là vào học luôn trong 1 giây không cần chờ mã ạ!"*
- **Học viên chuyển khoản xong nhưng quên giữ nguyên nội dung:**
  > *"Bạn yên tâm nhé, không mất tiền đâu ạ! Bạn chụp giúp mình ảnh biên lai chuyển khoản kèm email đăng nhập WordNest gửi qua đây, mình kiểm tra rồi bật gói thủ công ngay cho bạn trong vài phút nhé!"*
- **Học viên hỏi chính sách hoàn tiền:**
  > *"WordNest cam kết hoàn tiền 100% trong 7 ngày đầu nếu trải nghiệm không đúng như giới thiệu bạn nhé (xem chi tiết tại wordnest.vn/chinh-sach-hoan-tien). Bạn cứ đăng ký dùng thử gói Trải Nghiệm miễn phí trước cho yên tâm hoàn toàn ạ!"*

---

## Phần 4 — Sao Lưu & Ứng Cứu Quay Lui Trong 1 Phút (Khi Có Sự Cố)

1. **Sao lưu toàn bộ cơ sở dữ liệu D1 (làm định kỳ mỗi tuần & trước khi nâng cấp lớn):**
   ```bash
   npx wrangler d1 export wordnest-db --remote --output=wordnest-backup-$(date +%F).sql
   ```
   *(Lưu ý: Nút "Xuất dữ liệu" trong trang Admin chỉ xuất danh sách học viên + tiến độ để xem báo cáo, **không** thay thế lệnh `wrangler d1 export` ở trên để khôi phục sự cố.)*
2. **Quay lui Cloudflare Worker về bản chạy ổn định ngay trước đó (30 giây):**
   ```bash
   cd cloudflare/d1-worker && npx wrangler rollback
   ```
3. **Quay lui Web trên Vercel (30 giây):** Mở **Vercel Dashboard → Project WordNest → Deployments** → chọn bản xanh ngay trước đó → bấm **`…` → Promote to Production**.
4. **Khôi phục dữ liệu D1 về đúng thời điểm trước lỗi:** Chạy `npx wrangler d1 time-travel info wordnest-db` lấy mã `bookmark`, rồi chạy `npx wrangler d1 time-travel restore wordnest-db --bookmark=<MÃ>`.
5. **Kiểm tra nhanh trước khi lên sóng:** Chạy `npm run preflight:prod` (chỉ đọc cục bộ, tự kiểm tra chuỗi migration `0002`→`0011`, `.vercelignore`, và đủ tệp âm thanh).
