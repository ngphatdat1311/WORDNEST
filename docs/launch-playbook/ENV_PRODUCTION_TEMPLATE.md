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
WORDNEST_D1_WORKER_URL=https://wordnest-d1-worker.<ten-tai-khoan>.workers.dev
WORDNEST_D1_API_SECRET=<chuoi-bi-mat-ngau-nhien-64-ky-tu>
WORDNEST_SESSION_SECRET=<chuoi-bi-mat-ky-cookie-64-ky-tu>
WORDNEST_ADMIN_PASSWORD=<mat-khau-manh-cho-tai-khoan-admin>
WORDNEST_CRON_SECRET=<chuoi-bi-mat-cho-cron-doi-soat-payos-5-phut>

# 4. GIA SƯ 1-1 CÔ MY (GEMINI API KEY — DÙNG CHUNG CHO GÓI PRO / FREE)
GEMINI_API_KEY=<khoa-gemini-chinh-cua-ban>

# 5. GỬI EMAIL OTP 6 SỐ & BIÊN LAI THANH TOÁN (RESEND — MIỄN PHÍ 3.000 THƯ/THÁNG)
RESEND_API_KEY=re_xxxxxxxxxxxxxxxxxxxxxxxxx
RESEND_FROM_EMAIL=WordNest <noreply@wordnest.vn>

# 6. ĐĂNG NHẬP GOOGLE 1 CHẠM (GOOGLE CLOUD CONSOLE OAUTH 2.0)
# Redirect URI khai báo trên Google: https://app.wordnest.vn/api/auth/google/callback
GOOGLE_OAUTH_CLIENT_ID=<client-id>.apps.googleusercontent.com
GOOGLE_OAUTH_CLIENT_SECRET=GOCSPX-xxxxxxxxxxxxxxxxxxxxx

# 7. THANH TOÁN VIETQR TỰ ĐỘNG PAYOS (MỞ GÓI SAU 5 GIÂY)
# Webhook URL khai báo trên PayOS: https://app.wordnest.vn/api/billing/payos/webhook
PAYOS_CLIENT_ID=<payos-client-id>
PAYOS_API_KEY=<payos-api-key>
PAYOS_CHECKSUM_KEY=<payos-checksum-key>

# 8. GIÁM SÁT LỖI & LƯỢT DÙNG (TÙY CHỌN — ĐỂ TRỐNG VẪN CHẠY BÌNH THƯỜNG)
NEXT_PUBLIC_SENTRY_DSN=
NEXT_PUBLIC_POSTHOG_KEY=
NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com
```
