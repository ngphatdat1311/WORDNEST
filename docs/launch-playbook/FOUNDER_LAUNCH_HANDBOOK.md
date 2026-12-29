# WordNest v3.4.0 — Sổ Tay Ra Mắt, Giám Sát & Ứng Cứu Sự Cố Cho Chủ Dự Án

> **Chúc mừng bạn!** Toàn bộ phần mềm **WordNest v3.4.0**, 2.000+ từ vựng FSRS v5, **Hành trình học game 6 Chặng** gắn chặt với **12 Bộ Đề Thực Chiến TOEIC Độc Quyền (24 đề · 2.400 câu có 100% lời giải tĩnh 4 lớp, 72 ảnh Part 1 & 12 Audio 4 giọng Mỹ·Anh·Úc·Canada)**, **373 câu Tự lắp đề (kèm 50 Mini-Listening MP3)**, **Chat trong app (Hỗ trợ Admin · Lớp học · Lời mời kết bạn theo `@username`)**, phòng TOEIC Speaking & Writing, Cổng Giáo Viên/CLB, Gia sư 1-1 Cô My (hạn mức bền vững Phương án 1), Đăng ký Email/Google, Thanh toán VietQR PayOS qua Cloudflare Worker, điểm đo sức khỏe `/api/health`, Cổng Quản Trị Doanh Thu, 3 trang Pháp lý và bản dựng sạch 100% bản quyền (`COMMERCIAL_BUILD=true`) đã hoàn thiện sẵn sàng mở bán trên **`wordnest.io.vn`**.
>
> Dưới đây là **6 bước bấm nút duy nhất** để đưa WordNest lên tên miền thật, **quy trình 5 phút mỗi sáng**, và **bộ cẩm nang Giám sát – Cảnh báo – Ứng cứu P0** viết bằng tiếng Việt dễ hiểu.

---

## Phần 1 — 6 Bước Bấm Nút Để Lên Sóng `wordnest.io.vn` (Làm Đúng 1 Lần)

### Bước 1: Mua tên miền & trỏ DNS trên Cloudflare
1. Sử dụng tên miền chính thức đã chốt **`wordnest.io.vn`** rồi thêm vào **Cloudflare Free** (đổi 2 dòng Nameserver theo hướng dẫn Cloudflare).
2. Trên Cloudflare DNS sẽ có 3 địa chỉ gọn gàng:
   - `wordnest.io.vn` → Trang giới thiệu + Ứng dụng học tập Web/PWA thống nhất (trỏ về hosting Vercel / VPS của bạn).
   - `media.wordnest.io.vn` → gắn thẳng vào **Cloudflare R2 công khai (`wordnest-media`)** ở Bước 2.
   - *(Khuyên dùng)* `api.wordnest.io.vn` → gắn Custom Domain cho **Cloudflare Worker (`wordnest-d1-api`)** để Webhook PayOS & Đồng bộ chạy dưới tên miền riêng của bạn.
   - *(Lưu ý tên miền dự phòng: Tên miền vận hành chính thức là `wordnest.io.vn` và `media.wordnest.io.vn`. Nếu sau này bạn mua thêm tên miền dự phòng `wordnest.vn` / `media.wordnest.vn`, chỉ cần cài chuyển hướng 301 về `wordnest.io.vn`.)*

### Bước 2: Bật Cơ sở dữ liệu Cloudflare D1, 2 Kho Cloudflare R2 & Deploy Worker (0đ/tháng)
1. **Tạo Database D1:** Trong Cloudflare Dashboard → **Workers & Pages → D1**: tạo database `wordnest-db`, sao chép mã **`database_id`** thật rồi thay vào dòng `database_id = "<YOUR_CLOUDFLARE_D1_DATABASE_ID>"` trong file `cloudflare/d1-worker/wrangler.toml`.
2. **Tạo 2 Kho R2 (Công khai + Riêng tư chống tải lậu đề trả phí):**
   - Trong Cloudflare Dashboard → **R2 Object Storage**, tạo **2 bucket**:
     1. **`wordnest-media`** *(Công khai)* → vào **Settings → Custom Domains** gắn `media.wordnest.io.vn` (chứa **19 tệp công khai · 13.44 MB**: 12 ảnh bìa sách + 1 MP3 & 6 ảnh Part 1 của đề dùng thử miễn phí 450 Bộ 1).
     2. **`wordnest-exam-assets-private`** *(Riêng tư — KHÔNG bật Public Access / KHÔNG gắn Custom Domain)* (chứa **160 tệp đề trả phí riêng tư · 153.86 MB**: 11 MP3, 66 ảnh Part 1, 22 đề LaTeX, 11 Transcript & 50 Mini-Listening MP3, chỉ mở qua Worker khi học viên có gói trả phí hợp lệ).
   - Mở `cloudflare/d1-worker/wrangler.toml` và **bỏ dấu `#`** ở 3 dòng `[[r2_buckets]]` để gắn kho riêng tư vào Worker:
     ```toml
     [[r2_buckets]]
     binding = "EXAM_ASSETS"
     bucket_name = "wordnest-exam-assets-private"
     ```
3. **Khởi tạo bảng D1 (chọn 1 trong 2 tình huống):**
   - **Tình huống A — Cài mới hoàn toàn (database `wordnest-db` vừa tạo trống):** Chỉ cần chạy **1 lệnh duy nhất** (`schema.sql` đã gộp sẵn toàn bộ bảng, cột và chỉ mục mới nhất v3.4.0):
     ```bash
     npx wrangler login
     npx wrangler d1 execute wordnest-db --remote -c cloudflare/d1-worker/wrangler.toml --file=cloudflare/d1-worker/schema.sql
     ```
   - **Tình huống B — Nâng cấp database `wordnest-db` đã chạy từ bản cũ:** Chạy lần lượt các bản vá còn thiếu đúng thứ tự:
     ```bash
     npx wrangler d1 execute wordnest-db --remote -c cloudflare/d1-worker/wrangler.toml --file=cloudflare/d1-worker/migrations/0002_commercial_v3.sql
     npx wrangler d1 execute wordnest-db --remote -c cloudflare/d1-worker/wrangler.toml --file=cloudflare/d1-worker/migrations/0003_subscriptions_source_order_unique.sql
     npx wrangler d1 execute wordnest-db --remote -c cloudflare/d1-worker/wrangler.toml --file=cloudflare/d1-worker/migrations/0004_coupon_redemptions.sql
     npx wrangler d1 execute wordnest-db --remote -c cloudflare/d1-worker/wrangler.toml --file=cloudflare/d1-worker/migrations/0005_expand_user_roles.sql
     npx wrangler d1 execute wordnest-db --remote -c cloudflare/d1-worker/wrangler.toml --file=cloudflare/d1-worker/migrations/0006_teacher_portal.sql
     npx wrangler d1 execute wordnest-db --remote -c cloudflare/d1-worker/wrangler.toml --file=cloudflare/d1-worker/migrations/0007_in_app_chat.sql
     npx wrangler d1 execute wordnest-db --remote -c cloudflare/d1-worker/wrangler.toml --file=cloudflare/d1-worker/migrations/0008_chat_friends.sql
     npx wrangler d1 execute wordnest-db --remote -c cloudflare/d1-worker/wrangler.toml --file=cloudflare/d1-worker/migrations/0009_admin_scopes.sql
     npx wrangler d1 execute wordnest-db --remote -c cloudflare/d1-worker/wrangler.toml --file=cloudflare/d1-worker/migrations/0010_admin_idempotency.sql
     npx wrangler d1 execute wordnest-db --remote -c cloudflare/d1-worker/wrangler.toml --file=cloudflare/d1-worker/migrations/0011_operational_indexes.sql
     npx wrangler d1 execute wordnest-db --remote -c cloudflare/d1-worker/wrangler.toml --file=cloudflare/d1-worker/migrations/0012_hardening_parity.sql
     npx wrangler d1 execute wordnest-db --remote -c cloudflare/d1-worker/wrangler.toml --file=cloudflare/d1-worker/migrations/0013_waitlist_note.sql
     npx wrangler d1 execute wordnest-db --remote -c cloudflare/d1-worker/wrangler.toml --file=cloudflare/d1-worker/migrations/0014_parity_indexes.sql
     ```
     *(Lưu ý: Chạy `0005` → `0009` → `0010` → `0011` → `0012` → `0013` → `0014` **trước** bước `wrangler deploy`, không chạy lặp `0009` hay `0013` lần 2 và tuyệt đối không chạy lại `0005` sau khi đã có `0009` hoặc đã deploy Worker. Xác nhận đã áp bằng lệnh chỉ-đọc: `npx wrangler d1 execute wordnest-db --remote -c cloudflare/d1-worker/wrangler.toml --command "PRAGMA table_info(users);"` — thấy cột `admin_scopes` là đạt.)*
4. **Đẩy toàn bộ 19 tệp công khai (13.44 MB) + 160 tệp trả phí riêng tư (153.86 MB) lên R2 chỉ bằng 1 lệnh:**
   ```bash
   R2_BUCKET=wordnest-media R2_PRIVATE_BUCKET=wordnest-exam-assets-private npm run upload:r2:all
   ```
   *(Mẹo: Chạy thử `npm run upload:r2:all -- --dry-run` trước nếu muốn xem danh sách tệp sẽ tải lên.)*
5. **Nạp đầy đủ khóa bí mật cho Cloudflare Worker & Deploy** *(khớp 100% với `cloudflare/d1-worker/src/types.ts` — xem bảng chi tiết Bắt buộc vs Tùy chọn trong `ENV_PRODUCTION_TEMPLATE.md`)*:
   ```bash
   cd cloudflare/d1-worker
   # Nhóm BẮT BUỘC cho Production thương mại:
   npx wrangler secret put WORKER_SECRET
   npx wrangler secret put SESSION_SECRET
   npx wrangler secret put SECRETS_ENC_KEY
   npx wrangler secret put CRON_SECRET
   npx wrangler secret put APP_ORIGIN
   npx wrangler secret put APP_RECONCILE_URL
   npx wrangler secret put PAYOS_CLIENT_ID
   npx wrangler secret put PAYOS_API_KEY
   npx wrangler secret put PAYOS_CHECKSUM_KEY
   npx wrangler secret put PAYOS_RETURN_BASE_URL
   npx wrangler secret put RESEND_API_KEY
   npx wrangler secret put WORDNEST_EMAIL_FROM
   npx wrangler secret put GEMINI_API_KEY
   # Nhóm TÙY CHỌN vận hành (chỉ đặt nếu muốn bật/đổi mặc định):
   # npx wrangler secret put STRICT_PROGRESS_CAS       # đặt "1" để chống ghi đè tiến độ đa thiết bị
   # npx wrangler secret put MAX_PROGRESS_BYTES        # mặc định 921600 (900 KB), tối đa 5242880 (5 MB)
   npx wrangler deploy
   ```
   - `WORKER_SECRET`: chuỗi ngẫu nhiên 64 ký tự (dán trùng vào `WORDNEST_D1_API_SECRET` trên Web).
   - `SESSION_SECRET`: chuỗi 64 ký tự **khác hoàn toàn `WORKER_SECRET`** (dán trùng vào `WORDNEST_SESSION_SECRET`).
   - `SECRETS_ENC_KEY`: chuỗi 64 ký tự mã hóa AES-256-GCM (dán trùng vào `WORDNEST_SECRETS_ENC_KEY`).
   - `CRON_SECRET`: chuỗi bí mật đối soát PayOS 5 phút (dán trùng vào `WORDNEST_CRON_SECRET`).
   - `APP_ORIGIN`: nhập `https://wordnest.io.vn` (để Worker gắn đúng đường dẫn trong email biên lai thanh toán).
   - `APP_RECONCILE_URL`: nhập `https://wordnest.io.vn/api/billing/reconcile`.
   - `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`: lấy từ Bước 3 bên dưới.
   - `PAYOS_RETURN_BASE_URL`: nhập `https://wordnest.io.vn` (địa chỉ trang quay về sau khi thanh toán PayOS — bắt buộc khai báo riêng, không tự lấy từ `APP_ORIGIN`).
   - `RESEND_API_KEY` & `WORDNEST_EMAIL_FROM`: khóa Resend & `WordNest <no-reply@wordnest.io.vn>` để Worker gửi ngay biên lai khi PayOS báo tiền về.
   - `GEMINI_API_KEY`: khóa Gemini dùng cho Gia sư 1-1 Cô My khi chạy qua Cloud Gateway.

### Bước 3: Lấy 3 bộ khóa miễn phí đứng tên bạn (Resend · Google · PayOS)
1. **Resend (gửi Email OTP & biên lai — miễn phí 3.000 thư/tháng):**
   - Vào [resend.com](https://resend.com) → **Domains → Add Domain** nhập `wordnest.io.vn` → dán toàn bộ bản ghi DNS **SPF, DKIM, DMARC** sang Cloudflare (xem danh sách kiểm tra chi tiết ở Phần 4 bên dưới) → chờ trạng thái **Verified** màu xanh → vào **API Keys → Create API Key** lấy `RESEND_API_KEY`, và điền `WORDNEST_EMAIL_FROM=WordNest <no-reply@wordnest.io.vn>`.
2. **Google OAuth (Đăng nhập Google 1 chạm — miễn phí):**
   - Vào [console.cloud.google.com](https://console.cloud.google.com) → **APIs & Services → Credentials → Create OAuth client ID (Web application)**.
   - Authorized redirect URI: `https://wordnest.io.vn/api/auth/google/callback`.
   - Lấy `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET`.
3. **PayOS (Thanh toán VietQR tự động mở gói sau 5 giây — 0đ phí cố định):**
   - Vào [my.payos.vn](https://my.payos.vn) → liên kết tài khoản ngân hàng nhận tiền của bạn → tạo Kênh thanh toán `WordNest`.
   - Lấy `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` (nạp vào Worker ở Bước 2).
   - Ở ô **Webhook URL** trên PayOS Dashboard, dán thẳng địa chỉ Worker của bạn rồi bấm **Xác nhận**:
     - `https://wordnest-d1-api.<ten-tai-khoan>.workers.dev/webhooks/payos`
     - *(Hoặc nếu đã gắn Custom Domain Worker ở Bước 1: `https://api.wordnest.io.vn/webhooks/payos`)*

### Bước 4: Đưa Web lên mạng (Vercel / VPS) với khóa thương mại sạch
- Mở file mẫu `docs/launch-playbook/ENV_PRODUCTION_TEMPLATE.md`, sao chép toàn bộ các biến môi trường (bao gồm `NEXT_PUBLIC_SITE_URL=https://wordnest.io.vn`, `NEXT_PUBLIC_APP_URL=https://wordnest.io.vn`, `NEXT_PUBLIC_MEDIA_BASE_URL=https://media.wordnest.io.vn`, `WORDNEST_D1_WORKER_URL`, `WORDNEST_SECRETS_ENC_KEY`, `TRUSTED_PROXY_HEADER`, `GEMINI_API_KEYS`, `NEXT_PUBLIC_OPERATOR_*`, `WORDNEST_ENABLE_2K_TEST_SKU=0`) dán vào mục **Environment Variables** của nhà cung cấp hosting.
- Đảm bảo **2 dòng quan trọng nhất luôn bằng `true`**:
  - `COMMERCIAL_BUILD=true`
  - `NEXT_PUBLIC_COMMERCIAL_BUILD=true`
- Lệnh build chuẩn (tự động kiểm tra sạch 100% bản quyền & sạch 100% đáp án trong client JS bundle):
  ```bash
  npm run build:commercial
  ```
- Sau khi triển khai xong, mở trình duyệt kiểm tra nhanh 2 đường dẫn sức khỏe đều trả về `{ "ok": true }`:
  - `https://wordnest.io.vn/api/health`
  - `https://api.wordnest.io.vn/health` *(hoặc `https://wordnest-d1-api.<ten-tai-khoan>.workers.dev/health`)*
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
   - Hộp thư nhận ngay **Email biên lai WordNest** gửi từ `no-reply@wordnest.io.vn`.
   - Vào lại Cổng Admin thấy doanh thu cộng ngay **2.000đ** và mở được ngay các bộ đề trả phí (600–700, 750–850, 850–990) phát từ Private R2!
4. Sau khi test sống thành công, **nhớ tắt ngay gói 2.000đ** trước khi mở bán công khai:
   ```bash
   cd cloudflare/d1-worker && echo "0" | npx wrangler secret put WORDNEST_ENABLE_2K_TEST_SKU
   ```
   *(Và đặt `WORDNEST_ENABLE_2K_TEST_SKU=0` trên hosting Web.)*

### Bước 6: Kiểm tra thẻ chia sẻ mạng xã hội
- Dán link `https://wordnest.io.vn/gioi-thieu` vào tin nhắn Zalo (Cloud của tôi) hoặc Facebook: thấy hiện tấm thẻ OpenGraph tiếng Việt có dấu sắc nét là **CHÍNH THỨC SẴN SÀNG MỞ BÁN!**

---

## Phần 2 — Quy Trình Vận Hành 5 Phút Mỗi Sáng (Sau Khi Mở Bán)

1. **Mở Cổng Admin → mục `Doanh thu & Bán hàng` (2 phút):**
   - Xem **Doanh thu hôm nay**, **Lãi ròng dự kiến 30 ngày** và kiểm tra xem có **Đơn chờ** nào bị treo quá 10 phút không → nếu có bấm 1 nút **`Đối soát đơn treo`**.
   - Xem tab **`Báo lỗi câu hỏi`**: nếu có học viên góp ý câu nào, gửi ngay mã câu đó cho Antigravity để kiểm tra và cập nhật OTA trong 5 giây.
   - Xem tab **`Danh sách chờ (Waitlist)`**: cuối tuần bấm **`Tải file CSV`** để gửi email ưu đãi cho nhóm đăng ký mới.
2. **Khi có CLB Tiếng Anh Đại Học đặt mua gói nhóm (1 phút):**
   - Vào **`Doanh thu & Bán hàng` → `Mã giảm giá & CLB`** → khung **Xuất hàng loạt mã kích hoạt Lớp Học / CLB** → gõ tên CLB (VD: `CLB Tiếng Anh Bách Khoa`), số lượng (VD: `50`), số ngày (`90` hoặc `120` cho Gói Học Kỳ 4 tháng) → bấm **Xuất mã** → bấm **`Tải file CSV`** gửi thẳng cho Ban Chủ Nhiệm CLB.
3. **Khi có khách chuyển khoản nhầm nội dung (30 giây):**
   - Xin ảnh chụp biên lai giao dịch từ khách → kiểm tra tiền đã vào tài khoản ngân hàng của bạn → vào **`Đơn hàng & Bật gói tay`** → chọn tên học viên + gói + số ngày → bấm **`Cập nhật gói ngay`** là xong!

---

## Phần 3 — 4 Mẫu Tin Nhắn Trả Lời Nhanh Cho Học Viên

- **Học viên mất gốc hỏi có học được không:**
  > *"Rất hợp luôn bạn nhé! Bạn tạo tài khoản miễn phí trên wordnest.io.vn, làm bài test đầu vào 3 phút là hệ thống tự xếp lộ trình TOEIC 450–550 từng ngày. Trước mỗi đề đều có bảng ôn từ vựng, chấm xong có sẵn lời giải tiếng Việt dễ hiểu 4 lớp và Cô My kèm 1-1 nên mất gốc đọc là hiểu ngay ạ!"*
- **Học viên quên nhận mã OTP:**
  > *"Bạn kiểm tra giúp mình thêm mục Quảng cáo / Thư rác (Spam) trong Gmail nhé, đôi khi thư đầu tiên bị lọc vào đó. Hoặc nhanh nhất bạn bấm nút 'Đăng nhập nhanh bằng Google' là vào học luôn trong 1 giây không cần chờ mã ạ!"*
- **Học viên chuyển khoản xong nhưng quên giữ nguyên nội dung:**
  > *"Bạn yên tâm nhé, không mất tiền đâu ạ! Bạn chụp giúp mình ảnh biên lai chuyển khoản kèm email đăng nhập WordNest gửi qua đây, mình kiểm tra rồi bật gói thủ công ngay cho bạn trong vài phút nhé!"*
- **Học viên hỏi chính sách hoàn tiền:**
  > *"WordNest cam kết hoàn tiền 100% trong 7 ngày đầu nếu trải nghiệm không đúng như giới thiệu bạn nhé (xem chi tiết tại wordnest.io.vn/chinh-sach-hoan-tien). Bạn cứ đăng ký dùng thử gói Trải Nghiệm miễn phí trước cho yên tâm hoàn toàn ạ!"*

---

## Phần 4 — Giám Sát Tự Động, Cảnh Báo Chi Phí & Khôi Phục Sự Cố (Monitoring · Alerts · DR Runbook)

> Mục tiêu của phần này là giúp bạn **ngủ ngon mà không cần tự ngồi canh máy chủ**: web sập có tin nhắn báo ngay trong 5 phút, hóa đơn Gemini có phanh cứng trước ngày tăng giá 01/01/2027, và có sự cố lớn vẫn cứu dữ liệu về nguyên vẹn trong vài phút.

### 1. Cài đặt Theo dõi Sống/Chết Tự Động (Uptime Monitoring — 0đ)
Dùng **UptimeRobot Free** ([uptimerobot.com](https://uptimerobot.com)) hoặc **Better Stack Free** ([betterstack.com](https://betterstack.com)), tạo đúng **2 bộ đo (HTTP(s) Monitor)** kiểm tra mỗi 5 phút:
1. **Monitor 1 — Web App chính:**
   - URL: `https://wordnest.io.vn/api/health`
   - Điều kiện ĐẠT: HTTP `200` và nội dung có chữ `"status":"ok"` *(đường dẫn này nhẹ, không chạm DB, không lộ mật khẩu hay khóa bí mật)*.
2. **Monitor 2 — Cổng dữ liệu & PayOS Worker:**
   - URL: `https://api.wordnest.io.vn/health` *(hoặc `https://wordnest-d1-api.<ten-tai-khoan>.workers.dev/health`)*
   - Điều kiện ĐẠT: HTTP `200` và nội dung có chữ `"ok":true`.
- **Kênh báo động:** Gắn email cá nhân + Telegram/Slack của bạn để nếu bất kỳ đầu nào báo đỏ quá 2 nhịp liên tiếp (10 phút) là điện thoại rung báo ngay.

### 2. Bật Bắt Lỗi Tự Động (Sentry Free) & Đo Hành Vi Người Học (PostHog Free)
- **Sentry Free (báo lỗi crash Web & API — miễn phí 5.000 lỗi/tháng):**
  1. Tạo tài khoản tại [sentry.io](https://sentry.io) → **Create Project → Next.js** → đặt tên `wordnest-web`.
  2. Sao chép chuỗi **DSN** (`https://...@o...ingest.sentry.io/...`).
  3. Dán vào **2 biến** trên Vercel/VPS: `SENTRY_DSN` và `NEXT_PUBLIC_SENTRY_DSN`, rồi Redeploy.
  4. Bật cảnh báo Email trong **Sentry → Alerts** cho bất kỳ lỗi mới (New Issue) ở môi trường `production`.
- **PostHog Free (đo phễu đăng ký, xem bảng giá, bấm thanh toán — miễn phí 1 triệu sự kiện/tháng):**
  1. Tạo tài khoản tại [posthog.com](https://posthog.com) (chọn US Cloud) → **Project Settings → Project API Key** (`phc_...`).
  2. Dán vào biến `NEXT_PUBLIC_POSTHOG_KEY` và giữ `NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com`.

### 3. Đặt Trần Chi Tiêu Cứng Google Cloud Gemini API (BẮT BUỘC Trước 01/01/2027)
> **Lý do cực kỳ quan trọng:** Từ **01/01/2027**, Google tăng giá giọng đọc **Aoede (`gemini-3.8-flash-lite-tts`) lên GẤP ĐÔI (`$6 → $12 / 1M audio tokens`)**. WordNest đã khóa hạn mức theo **Phương án 1** (`Pro 69k`: 80 Aoede/tháng, `Self-Study`: 0 Aoede hệ thống), nhưng bạn vẫn BẮT BUỘC đặt thêm phanh bảo vệ ngay trên Google Cloud:
1. Vào [console.cloud.google.com/billing](https://console.cloud.google.com/billing) → chọn tài khoản thanh toán gắn với Project Gemini của bạn → bấm **Budgets & alerts → Create budget**.
2. **Mức trần đề xuất tháng đầu (quỹ 5 triệu):** Đặt ngân sách tháng **`1.000.000đ` (~$40 USD)** (hoặc `500.000đ` trong tuần Closed Beta).
3. **Mốc gửi email cảnh báo:** Đặt 3 mốc **`50%`**, **`80%`**, **`100%`** gửi về email chủ dự án.
4. **Đặt trần tốc độ cứng (Hard Quota Cap) chống cháy ví:** Vào **Google Cloud Console → IAM & Admin → Quotas & System Limits** → lọc `Generative Language API` → hạ giới hạn `Requests per minute` và `Requests per day` vừa đủ với lượng học viên hiện tại (VD: `60 RPM` ở giai đoạn đầu) để dù có sự cố lặp request cũng không bao giờ phát sinh hóa đơn vượt ngoài tầm kiểm soát.
5. **Kiểm tra đối chiếu hàng tuần:** So sánh số lượt dùng trong Cổng Admin (`Thống kê AI`) với chi phí thực tế trong **Google Cloud Billing → Reports**.

### 4. Danh Sách Kiểm Tra Xác Thực Email Resend (SPF · DKIM · DMARC)
Để thư mã OTP 6 số và biên lai thanh toán từ `no-reply@wordnest.io.vn` **luôn vào Hộp thư đến (Inbox)** chứ không rơi vào Spam:
- [ ] **SPF (`TXT`):** Đã dán đúng bản ghi SPF mà Resend cung cấp trên Cloudflare DNS (Proxy tắt / **DNS only**).
- [ ] **DKIM (`TXT` hoặc `CNAME`):** Tất cả khóa DKIM hiển thị dấu tích xanh **Verified** trong **Resend → Domains → `wordnest.io.vn`**.
- [ ] **DMARC (`TXT` tại `_dmarc.wordnest.io.vn`):** Thêm bản ghi tối thiểu `v=DMARC1; p=quarantine; rua=mailto:support@wordnest.io.vn` (hoặc `p=none` trong 7 ngày đầu để theo dõi rồi nâng lên `p=quarantine`).
- [ ] **Thử gửi thật trước giờ mở bán:** Đăng ký 1 tài khoản thử bằng Gmail cá nhân và 1 tài khoản Outlook → xác nhận cả **OTP 6 số** và **Email biên lai 2.000đ** đều vào thẳng Inbox trong dưới 30 giây.

### 5. Quy Trình Sao Lưu & Khôi Phục Thảm Họa Thật (True DR Backup & Restore)
> **CẢNH BÁO QUAN TRỌNG:** Đường dẫn xuất file trong Cổng Admin (`/api/admin/export-all` — nút "Xuất dữ liệu") **CHỈ là bản chụp danh sách học viên & tiến độ để xem báo cáo**, **KHÔNG chứa đầy đủ toàn bộ bảng đơn hàng, gói cước, lớp học, chat và khóa hệ thống — TUYỆT ĐỐI KHÔNG dùng để khôi phục thảm họa (DR)!**

1. **Sao lưu toàn bộ Cơ sở dữ liệu D1 (Chạy định kỳ mỗi Chủ Nhật & bắt buộc trước mọi đợt nâng cấp lớn):**
   ```bash
   npx wrangler d1 export wordnest-db --remote -c cloudflare/d1-worker/wrangler.toml --output=wordnest-backup-$(date +%F).sql
   ```
   - Lưu file `.sql` này vào **Google Drive riêng tư của bạn** (TUYỆT ĐỐI không đẩy lên GitHub vì chứa dữ liệu người học).
2. **Khôi phục D1 tức thì về đúng thời điểm trước khi có lỗi (D1 Time Travel — gói Cloudflare Free giữ lịch sử 7 ngày; gói Workers Paid giữ 30 ngày):**
   - Bước 1: Xem mã mốc thời gian (`bookmark`) ngay trước phút xảy ra sự cố:
     ```bash
     npx wrangler d1 time-travel info wordnest-db -c cloudflare/d1-worker/wrangler.toml --timestamp="2027-01-30T08:00:00Z"
     ```
   - Bước 2: Chạy lệnh quay ngược toàn bộ DB về đúng mốc an toàn đó:
     ```bash
     npx wrangler d1 time-travel restore wordnest-db -c cloudflare/d1-worker/wrangler.toml --bookmark=<MA_BOOKMARK_VUA_LAY>
     ```
   - **LƯU Ý GIỚI HẠN 100 KB (`SQLITE_TOOBIG` — MR-15):** Cloudflare D1 giới hạn độ dài mỗi câu lệnh SQL inline ở mức **100 KB**. Do đó, nếu có học viên lưu tiến độ (`user_progress.payload_json`) lớn hơn 100 KB, việc nạp lại trực tiếp bằng `wrangler d1 execute --file=wordnest-backup-*.sql` sẽ gặp lỗi `SQLITE_TOOBIG`. **Luôn ưu tiên `wrangler d1 time-travel restore`** để khôi phục sự cố trong cửa sổ 7 ngày (Free) / 30 ngày (Paid); chỉ dùng file `.sql` để dựng lại DB khi tất cả các dòng đều nhỏ hơn 100 KB hoặc đã tách câu lệnh lớn.
3. **Khôi phục tài sản R2 (nếu xóa nhầm tệp trên `wordnest-media` hoặc `wordnest-exam-assets-private`):**
   - Toàn bộ 19 tệp công khai (**13.44 MB**) và 160 tệp trả phí riêng tư (**153.86 MB**) được lưu nguồn gốc trong Git repo (`public/` & `src/server-data/exam-assets/`). Chỉ cần chạy lại đúng 1 lệnh từ máy quản trị:
     ```bash
     R2_BUCKET=wordnest-media R2_PRIVATE_BUCKET=wordnest-exam-assets-private npm run upload:r2:all
     ```
4. **Quay lui mã nguồn trong 30 giây nếu lỗi xuất hiện sau khi Deploy:**
   - **Cloudflare Worker:** `cd cloudflare/d1-worker && npx wrangler rollback`
   - **Web App trên Vercel:** Mở **Vercel Dashboard → Project WordNest → Deployments** → chọn bản xanh ngay trước đó → bấm **`…` → Promote to Production**.
   - **Desktop App (Electron) & Gói Đề OTA:** Trên GitHub Releases (`WORDNEST-releases`), đánh dấu bản lỗi là `Pre-release` hoặc tải lại `latest.yml` / `exam-catalog-latest` từ bản ổn định ngay trước đó để các máy Desktop tự động dừng cập nhật bản lỗi.
5. **Mục tiêu Khôi phục Sự cố (RPO / RTO thực tế ở giai đoạn vận hành ban đầu):**
   - **RPO (Mất dữ liệu tối đa):** **≤ 1 phút** trong cửa sổ D1 Time Travel (7 ngày ở gói Free / 30 ngày ở gói Workers Paid); **≤ 7 ngày** nếu chỉ dùng bản sao lưu `.sql` Chủ Nhật.
   - **RTO (Thời gian khôi phục dịch vụ):** **≤ 15 phút** cho Worker/Web rollback hoặc D1 Time Travel restore; **≤ 30 phút** cho đồng bộ lại toàn bộ 179 tệp R2.
6. **Kiểm tra nhanh trước khi lên sóng:** Chạy `npm run preflight:prod` (chỉ đọc cục bộ, tự kiểm tra chuỗi migration `0002`→`0014`, `.vercelignore`, và đủ tệp âm thanh).

### 6. Thẻ Xử Lý Nhanh 3 Sự Cố Mức Khẩn Cấp (P0 Incident Triage Quick-Cards)

| Sự cố P0 | Dấu hiệu nhận biết | Bước xử lý ngay trong 2–5 phút |
| :--- | :--- | :--- |
| **P0-1: Webhook PayOS mất/trễ** *(khách đã chuyển khoản nhưng gói chưa bật)* | Đơn vẫn ở trạng thái `Đang chờ` quá 2 phút sau khi tiền đã vào tài khoản ngân hàng; hoặc PayOS báo lỗi gửi Webhook. | 1. Đợi tối đa 5 phút để **Cron đối soát tự động** trên Worker tự quét và mở gói.<br>2. Muốn xử lý ngay lập tức: vào **Admin → Doanh thu & Bán hàng → bấm `Đối soát đơn treo`**.<br>3. Nếu khách chuyển **nhầm nội dung**: đối chiếu ảnh biên lai + biến động số dư ngân hàng → vào **`Đơn hàng & Bật gói tay`** bật đúng gói & số ngày cho khách.<br>4. Kiểm tra lại Webhook URL trên [my.payos.vn](https://my.payos.vn) và `PAYOS_CHECKSUM_KEY` trên Worker. |
| **P0-2: Gemini API lỗi 429 (quá tải) hoặc sập dịch vụ** | Học viên báo Cô My phản hồi chậm/không nói giọng Aoede; log Sentry tăng lỗi `429` / `503`. | 1. **Trấn an:** Hệ thống WordNest **tự động dự phòng** — toàn bộ 2.400 câu lời giải tĩnh 4 lớp vẫn mở 100%, giọng đọc tự chuyển mượt về **Hoài My (Edge TTS 0đ)** và chế độ trợ giảng offline.<br>2. Vào **Admin → Quản lý Khóa AI**: kiểm tra trạng thái các key, tắt key đang báo đỏ và thêm key dự phòng mới từ Google AI Studio.<br>3. Kiểm tra trang trạng thái Google Cloud & trần quota trong Billing; tuyệt đối không hạ hạn mức đã bán cho khách. |
| **P0-3: Cơ sở dữ liệu Cloudflare D1 lỗi / ghi đè nhầm dữ liệu** | Uptime monitor báo đỏ `/health`, đăng nhập không được hoặc dữ liệu bảng bị xóa/hỏng sau thao tác quản trị. | 1. Kiểm tra ngay [cloudflarestatus.com](https://www.cloudflarestatus.com) xem Cloudflare D1 có đang bảo trì toàn cầu không (nếu có, thông báo ngắn trên Zalo OA & đợi Cloudflare phục hồi).<br>2. Nếu lỗi do thao tác nhầm hoặc migration lỗi: **ngừng ngay các thay đổi mới**, chạy `npx wrangler rollback` cho Worker, rồi thực hiện **D1 Time Travel Restore** ở mục 5 trên về mốc `bookmark` ngay trước sự cố.<br>3. Xác nhận lại `https://wordnest.io.vn/api/health` và `https://api.wordnest.io.vn/health` đều trả về `200 OK` trước khi thông báo hoạt động lại. |
