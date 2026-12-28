# WordNest v3.2.0 — Mẫu Biến Môi Trường Chạy Thương Mại (Production)

> Sao chép khối dưới đây sang mục **Environment Variables** trên Vercel / VPS của bạn và thay các giá trị trong ngoặc `<...>`.
> Tuyệt đối không đưa khóa thật lên GitHub.

```env
# 1. KHÓA BẢN DỰNG THƯƠNG MẠI SẠCH 100% BẢN QUYỀN (BẮT BUỘC = true)
COMMERCIAL_BUILD=true
NEXT_PUBLIC_COMMERCIAL_BUILD=true
NEXT_PUBLIC_SHOW_IELTS=false
NEXT_PUBLIC_SHOW_EXTERNAL_EXAMS=false

# 2. TÊN MIỀN CHÍNH & KHO MEDIA CLOUDFLARE R2 (0đ BĂNG THÔNG)
NEXT_PUBLIC_SITE_URL=https://wordnest.vn
NEXT_PUBLIC_APP_URL=https://app.wordnest.vn
# Chạy `npm run upload:r2:all` để đẩy 19 tệp công khai (13.58 MB) lên `wordnest-media`
# và 160 tệp trả phí riêng tư (186 MB) lên `wordnest-exam-assets-private`, rồi điền dòng này:
NEXT_PUBLIC_MEDIA_BASE_URL=https://media.wordnest.vn

# 3. CƠ SỞ DỮ LIỆU CLOUDFLARE D1 WORKER (ĐA TÀI KHOẢN TOÀN CẦU + CỔNG THANH TOÁN PAYOS)
WORDNEST_AUTH_MODE=cloudflare_d1
# Khớp `name = "wordnest-d1-api"` trong cloudflare/d1-worker/wrangler.toml
# (hoặc dùng Custom Domain Worker: https://api.wordnest.vn)
WORDNEST_D1_WORKER_URL=https://wordnest-d1-api.<ten-tai-khoan>.workers.dev
# Nếu gắn Custom Domain cho Worker (VD: api.wordnest.vn), khai báo tại đây (cách nhau bằng dấu phẩy):
WORDNEST_ALLOWED_WORKER_HOSTS=api.wordnest.vn
WORDNEST_D1_API_SECRET=<chuoi-bi-mat-ngau-nhien-64-ky-tu-khop-WORKER_SECRET>
# Tối thiểu 32 ký tự và BẮT BUỘC tách biệt hoàn toàn với WORDNEST_D1_API_SECRET (khớp SESSION_SECRET trên Worker)
WORDNEST_SESSION_SECRET=<chuoi-bi-mat-ky-cookie-64-ky-tu>
# Khóa mã hóa AES-256-GCM at-rest cho ai_keys.api_key & totp_secret (tối thiểu 32 ký tự, khớp SECRETS_ENC_KEY trên Worker)
WORDNEST_SECRETS_ENC_KEY=<chuoi-bi-mat-ma-hoa-secrets-64-ky-tu>
# Tối thiểu 12 ký tự cho tài khoản quản trị viên khởi tạo lần đầu
WORDNEST_ADMIN_PASSWORD=<mat-khau-manh-toi-thieu-12-ky-tu-cho-admin>
# Khớp `CRON_SECRET` đặt trên Cloudflare Worker để chạy Cron đối soát PayOS mỗi 5 phút
WORDNEST_CRON_SECRET=<chuoi-bi-mat-cho-cron-doi-soat-payos-5-phut>
# Header IP tin cậy của reverse proxy (Vercel: x-vercel-forwarded-for | Cloudflare: cf-connecting-ip)
TRUSTED_PROXY_HEADER=x-vercel-forwarded-for

# 4. GIA SƯ 1-1 CÔ MY (GEMINI API KEY & POOL ĐA KEY — DÙNG CHUNG CHO GÓI PRO / FREE)
GEMINI_API_KEY=<khoa-gemini-chinh-cua-ban>
# Tùy chọn xoay vòng nhiều khóa dự phòng, cách nhau bằng dấu phẩy:
GEMINI_API_KEYS=<khoa-gemini-1>,<khoa-gemini-2>

# 5. GỬI EMAIL OTP 6 SỐ & BIÊN LAI THANH TOÁN (RESEND — MIỄN PHÍ 3.000 THƯ/THÁNG)
RESEND_API_KEY=re_xxxxxxxxxxxxxxxxxxxxxxxxx
WORDNEST_EMAIL_FROM=WordNest <no-reply@wordnest.vn>

# 6. ĐĂNG NHẬP GOOGLE 1 CHẠM (GOOGLE CLOUD CONSOLE OAUTH 2.0)
# Redirect URI khai báo trên Google: https://app.wordnest.vn/api/auth/google/callback
GOOGLE_CLIENT_ID=<client-id>.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-xxxxxxxxxxxxxxxxxxxxx

# 7. THANH TOÁN VIETQR PAYOS (CHẠY TẬP TRUNG QUA CLOUDFLARE WORKER)
# Webhook URL khai báo trên PayOS Dashboard:
#   https://wordnest-d1-api.<ten-tai-khoan>.workers.dev/webhooks/payos
#   (hoặc https://api.wordnest.vn/webhooks/payos nếu dùng Custom Domain)
# Lưu ý: Trong Production, Web tự động gọi Worker `/public/billing/*` (nạp 3 khóa bên dưới vào Worker secrets ở mục dưới).
# Có thể để trống trên Vercel nếu chỉ dùng Worker Gateway, hoặc điền cùng giá trị nếu bật dự phòng đối soát trực tiếp:
PAYOS_CLIENT_ID=<payos-client-id>
PAYOS_API_KEY=<payos-api-key>
PAYOS_CHECKSUM_KEY=<payos-checksum-key>
# Mặc định =0 khi mở bán. Chỉ bật tạm =1 lúc test chuyển khoản sống 2.000đ rồi tắt về 0 ngay!
WORDNEST_ENABLE_2K_TEST_SKU=0

# 8. THÔNG TIN ĐƠN VỊ VẬN HÀNH PHÁP LÝ (HIỆN TRÊN TRANG ĐIỀU KHOẢN, BẢO MẬT & HOÀN TIỀN)
NEXT_PUBLIC_OPERATOR_LEGAL_NAME=<Ten Ho Kinh Doanh / Cong Ty cua ban>
NEXT_PUBLIC_OPERATOR_ADDRESS=<Dia chi lien he cua ban, VD: Quan 1, TP. Ho Chi Minh, Viet Nam>
NEXT_PUBLIC_OPERATOR_HOTLINE=<So dien thoai / email ho tro khach hang>
NEXT_PUBLIC_SUPPORT_EMAIL=support@wordnest.vn
NEXT_PUBLIC_SUPPORT_ZALO_OA=Zalo OA: WordNest Học Tiếng Anh (08:00–21:00)

# 9. GIÁM SÁT LỖI & LƯỢT DÙNG (TÙY CHỌN — ĐỂ TRỐNG VẪN CHẠY BÌNH THƯỜNG)
SENTRY_DSN=
NEXT_PUBLIC_SENTRY_DSN=
NEXT_PUBLIC_POSTHOG_KEY=
NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com
```

## Secret cần nạp trên Cloudflare D1 Worker (`cloudflare/d1-worker`)

Sau khi thay `database_id` thật và bỏ dấu `#` ở khối `[[r2_buckets]]` (`EXAM_ASSETS` → `wordnest-exam-assets-private`) trong `cloudflare/d1-worker/wrangler.toml`, chạy trong thư mục `cloudflare/d1-worker`:

```bash
# 1. Xác thực & mã hóa đồng bộ với Web
npx wrangler secret put WORKER_SECRET           # trùng giá trị WORDNEST_D1_API_SECRET
npx wrangler secret put SESSION_SECRET          # trùng giá trị WORDNEST_SESSION_SECRET
npx wrangler secret put SECRETS_ENC_KEY         # trùng giá trị WORDNEST_SECRETS_ENC_KEY
npx wrangler secret put CRON_SECRET             # trùng giá trị WORDNEST_CRON_SECRET
npx wrangler secret put APP_RECONCILE_URL       # https://app.wordnest.vn/api/billing/reconcile

# 2. Cổng thanh toán PayOS (BẮT BUỘC — cả Web & Desktop đều gọi qua Worker)
npx wrangler secret put PAYOS_CLIENT_ID         # lấy từ my.payos.vn
npx wrangler secret put PAYOS_API_KEY           # lấy từ my.payos.vn
npx wrangler secret put PAYOS_CHECKSUM_KEY      # lấy từ my.payos.vn
npx wrangler secret put PAYOS_RETURN_BASE_URL   # https://app.wordnest.vn

# 3. Gia sư AI Cô My (dùng cho Desktop Cloud Gateway / Gemini Proxy)
npx wrangler secret put GEMINI_API_KEY          # khóa Gemini AI Studio của bạn

# 4. Deploy Worker
npx wrangler deploy
```

> **Lưu ý Webhook PayOS:** Trên trang quản trị [my.payos.vn](https://my.payos.vn), trỏ **Webhook URL** về:
> `https://wordnest-d1-api.<ten-tai-khoan>.workers.dev/webhooks/payos`
> *(hoặc `https://api.wordnest.vn/webhooks/payos` nếu đã gắn Custom Domain cho Worker).*
