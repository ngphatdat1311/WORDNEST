# WordNest v3.0.0 — Mẫu Biến Môi Trường Chạy Thương Mại (Production)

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
# Chạy `R2_BUCKET=wordnest-media npm run upload:r2` để đẩy 40 tệp (72.4MB) lên R2 rồi điền dòng này:
NEXT_PUBLIC_MEDIA_BASE_URL=https://media.wordnest.vn

# 3. CƠ SỞ DỮ LIỆU CLOUDFLARE D1 WORKER (ĐA TÀI KHOẢN TOÀN CẦU)
WORDNEST_AUTH_MODE=cloudflare_d1
# Khớp `name = "wordnest-d1-api"` trong cloudflare/d1-worker/wrangler.toml
WORDNEST_D1_WORKER_URL=https://wordnest-d1-api.<ten-tai-khoan>.workers.dev
WORDNEST_D1_API_SECRET=<chuoi-bi-mat-ngau-nhien-64-ky-tu-khop-WORKER_SECRET>
# Tối thiểu 32 ký tự và BẮT BUỘC tách biệt hoàn toàn với WORDNEST_D1_API_SECRET
WORDNEST_SESSION_SECRET=<chuoi-bi-mat-ky-cookie-64-ky-tu>
# Khóa mã hóa AES-256-GCM at-rest cho ai_keys.api_key & totp_secret (tối thiểu 32 ký tự)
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

# 7. THANH TOÁN VIETQR TỰ ĐỘNG PAYOS (MỞ GÓI SAU 5 GIÂY)
# Webhook URL khai báo trên PayOS: https://app.wordnest.vn/api/billing/payos/webhook
PAYOS_CLIENT_ID=<payos-client-id>
PAYOS_API_KEY=<payos-api-key>
PAYOS_CHECKSUM_KEY=<payos-checksum-key>
# Mặc định =0 khi mở bán. Chỉ bật tạm =1 lúc test chuyển khoản sống 2.000đ rồi tắt về 0 ngay!
WORDNEST_ENABLE_2K_TEST_SKU=0

# 8. GIÁM SÁT LỖI & LƯỢT DÙNG (TÙY CHỌN — ĐỂ TRỐNG VẪN CHẠY BÌNH THƯỜNG)
NEXT_PUBLIC_SENTRY_DSN=
NEXT_PUBLIC_POSTHOG_KEY=
NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com
```

## Secret cần nạp trên Cloudflare D1 Worker (`cloudflare/d1-worker`)

Sau khi thay `database_id` thật trong `cloudflare/d1-worker/wrangler.toml`, chạy trong thư mục `cloudflare/d1-worker`:

```bash
npx wrangler secret put WORKER_SECRET       # trùng giá trị WORDNEST_D1_API_SECRET
npx wrangler secret put SESSION_SECRET      # trùng giá trị WORDNEST_SESSION_SECRET
npx wrangler secret put SECRETS_ENC_KEY     # trùng giá trị WORDNEST_SECRETS_ENC_KEY
npx wrangler secret put CRON_SECRET         # trùng giá trị WORDNEST_CRON_SECRET
npx wrangler secret put APP_RECONCILE_URL   # https://app.wordnest.vn/api/billing/reconcile
```

