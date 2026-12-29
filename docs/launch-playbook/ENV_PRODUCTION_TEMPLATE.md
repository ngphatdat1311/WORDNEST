# WordNest v3.4.0 — Mẫu Biến Môi Trường Chạy Thương Mại (Production)

> Sao chép khối dưới đây sang mục **Environment Variables** trên Vercel / VPS của bạn và thay các giá trị trong ngoặc `<...>`.
> Tuyệt đối không đưa khóa thật lên GitHub. Mọi URL, email và đối chiếu biến dưới đây đã đồng bộ 100% với mã nguồn SSOT v3.4.0 (`src/lib/app-config.ts`, `cloudflare/d1-worker/src/types.ts`).

```env
# 1. KHÓA BẢN DỰNG THƯƠNG MẠI SẠCH 100% BẢN QUYỀN (BẮT BUỘC = true)
COMMERCIAL_BUILD=true
NEXT_PUBLIC_COMMERCIAL_BUILD=true
NEXT_PUBLIC_SHOW_IELTS=false
NEXT_PUBLIC_SHOW_EXTERNAL_EXAMS=false

# 2. TÊN MIỀN CHÍNH (`wordnest.io.vn`) & KHO MEDIA CLOUDFLARE R2 (0đ BĂNG THÔNG)
NEXT_PUBLIC_SITE_URL=https://wordnest.io.vn
NEXT_PUBLIC_APP_URL=https://wordnest.io.vn
# Chạy `npm run upload:r2:all` để đẩy 19 tệp công khai (13.44 MB) lên `wordnest-media`
# và 160 tệp trả phí riêng tư (153.86 MB) lên `wordnest-exam-assets-private`, rồi điền dòng này:
NEXT_PUBLIC_MEDIA_BASE_URL=https://media.wordnest.io.vn
# (Nếu sau này nâng cấp thêm tên miền dự phòng .vn: NEXT_PUBLIC_MEDIA_BASE_URL=https://media.wordnest.vn)

# 3. CƠ SỞ DỮ LIỆU CLOUDFLARE D1 WORKER (ĐA TÀI KHOẢN TOÀN CẦU + CỔNG THANH TOÁN PAYOS)
WORDNEST_AUTH_MODE=cloudflare_d1
# Khớp `name = "wordnest-d1-api"` trong cloudflare/d1-worker/wrangler.toml
# (khuyến nghị gắn Custom Domain Worker: https://api.wordnest.io.vn)
WORDNEST_D1_WORKER_URL=https://wordnest-d1-api.<ten-tai-khoan>.workers.dev
# Nếu gắn Custom Domain cho Worker (VD: api.wordnest.io.vn), khai báo tại đây (cách nhau bằng dấu phẩy):
WORDNEST_ALLOWED_WORKER_HOSTS=api.wordnest.io.vn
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
WORDNEST_EMAIL_FROM=WordNest <no-reply@wordnest.io.vn>

# 6. ĐĂNG NHẬP GOOGLE 1 CHẠM (GOOGLE CLOUD CONSOLE OAUTH 2.0)
# Redirect URI khai báo trên Google: https://wordnest.io.vn/api/auth/google/callback
GOOGLE_CLIENT_ID=<client-id>.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-xxxxxxxxxxxxxxxxxxxxx

# 7. THANH TOÁN VIETQR PAYOS (CHẠY TẬP TRUNG QUA CLOUDFLARE WORKER)
# Webhook URL khai báo trên PayOS Dashboard:
#   https://wordnest-d1-api.<ten-tai-khoan>.workers.dev/webhooks/payos
#   (hoặc https://api.wordnest.io.vn/webhooks/payos nếu dùng Custom Domain)
# Lưu ý: Trong Production, Web tự động gọi Worker `/public/billing/*` (nạp 3 khóa bên dưới vào Worker secrets ở bảng dưới).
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
NEXT_PUBLIC_SUPPORT_EMAIL=support@wordnest.io.vn
NEXT_PUBLIC_SUPPORT_ZALO_OA=Zalo OA: WordNest Học Tiếng Anh (08:00–21:00)

# 9. GIÁM SÁT LỖI & LƯỢT DÙNG (TÙY CHỌN — ĐỂ TRỐNG VẪN CHẠY BÌNH THƯỜNG)
SENTRY_DSN=
NEXT_PUBLIC_SENTRY_DSN=
NEXT_PUBLIC_POSTHOG_KEY=
NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com
```

---

## Bảng Đối Chiếu Toàn Bộ Bindings, Secrets & Vars Trên Cloudflare D1 Worker (`cloudflare/d1-worker/src/types.ts`)

Mọi biến dưới đây khớp **1-1** với interface `Env` trong `cloudflare/d1-worker/src/types.ts`:

| Tên Binding / Secret / Var | Phân loại | Mức độ | Giá trị mẫu / Vai trò trong Production |
| :--- | :---: | :---: | :--- |
| `DB` | D1 Binding (`wrangler.toml`) | **Bắt buộc** | Database `wordnest-db` (thay `<YOUR_CLOUDFLARE_D1_DATABASE_ID>` bằng ID thật). |
| `EXAM_ASSETS` | R2 Binding (`wrangler.toml`) | **Bắt buộc khi mở bán** | Bucket riêng tư `wordnest-exam-assets-private` (bỏ dấu `#` trong `wrangler.toml` để bảo vệ 11 bộ đề trả phí & 50 Mini-Listening). |
| `WORKER_SECRET` | Secret | **Bắt buộc** | Chuỗi 64 ký tự ngẫu nhiên, **khớp tuyệt đối** với `WORDNEST_D1_API_SECRET` trên Web. |
| `SESSION_SECRET` | Secret | **Bắt buộc** | Chuỗi 64 ký tự **khác hoàn toàn `WORKER_SECRET`**, khớp `WORDNEST_SESSION_SECRET` (ký phiên đăng nhập). |
| `SECRETS_ENC_KEY` | Secret | **Bắt buộc** | Chuỗi 64 ký tự mã hóa AES-256-GCM at-rest cho `ai_keys.api_key` & `totp_secret`, khớp `WORDNEST_SECRETS_ENC_KEY`. |
| `CRON_SECRET` | Secret | **Bắt buộc** | Khớp `WORDNEST_CRON_SECRET`, dùng xác thực Cron đối soát PayOS khi fallback về Web. |
| `APP_ORIGIN` | Secret / Var | **Bắt buộc** | `https://wordnest.io.vn` — gắn liên kết trong email biên lai thanh toán & dự phòng URL đối soát. |
| `APP_RECONCILE_URL` | Secret / Var | **Bắt buộc (dự phòng)** | `https://wordnest.io.vn/api/billing/reconcile` — đích gọi dự phòng của Cron đối soát 5 phút. |
| `PAYOS_CLIENT_ID` | Secret | **Bắt buộc** | Mã Client ID lấy từ [my.payos.vn](https://my.payos.vn) (chạy thanh toán & đối soát trực tiếp trên Worker). |
| `PAYOS_API_KEY` | Secret | **Bắt buộc** | API Key lấy từ [my.payos.vn](https://my.payos.vn). |
| `PAYOS_CHECKSUM_KEY` | Secret | **Bắt buộc** | Checksum Key lấy từ [my.payos.vn](https://my.payos.vn) để xác thực chữ ký HMAC-SHA256 webhook PayOS. |
| `PAYOS_RETURN_BASE_URL` | Secret / Var | **Bắt buộc** | `https://wordnest.io.vn` — URL quay về sau thanh toán PayOS (tách riêng theo MR-34, **không** fallback sang `APP_ORIGIN`). |
| `RESEND_API_KEY` | Secret | **Bắt buộc** | Khóa Resend (`re_...`) để Worker gửi **ngay lập tức** email biên lai sau khi Webhook/Cron chốt đơn. |
| `WORDNEST_EMAIL_FROM` | Secret / Var | **Bắt buộc** | `WordNest <no-reply@wordnest.io.vn>` (địa chỉ gửi thư đã xác thực SPF/DKIM trên Resend). |
| `GEMINI_API_KEY` | Secret | **Bắt buộc** | Khóa Gemini dự phòng cho Desktop Cloud Gateway (`/public/ai/gemini`) khi bảng `ai_keys` chưa nạp key xoay vòng. |
| `WORDNEST_ENABLE_2K_TEST_SKU` | Secret / Var | Tùy chọn | Mặc định `0` (tắt). Chỉ bật tạm `1` khi test sống 2.000đ PayOS rồi đặt về `0` ngay trước khi mở bán. |
| `STRICT_PROGRESS_CAS` | Secret / Var | Tùy chọn | Đặt `1` hoặc `true` để bắt buộc `PUT /public/progress` luôn gửi `expectedUpdatedAt` (chống ghi đè tiến độ giữa nhiều thiết bị). |
| `MAX_PROGRESS_BYTES` | Secret / Var | Tùy chọn | Ghi đè trần dung lượng JSON tiến độ học (mặc định `921600` bytes ≈ 900 KB; trần tối đa `5242880` bytes = 5 MB). |

### Lệnh nạp toàn bộ Secret trên Cloudflare D1 Worker (`cloudflare/d1-worker`)

Sau khi thay `database_id` thật và bỏ dấu `#` ở khối `[[r2_buckets]]` (`EXAM_ASSETS` → `wordnest-exam-assets-private`) trong `cloudflare/d1-worker/wrangler.toml`, chạy trong thư mục `cloudflare/d1-worker`:

```bash
# 1. Xác thực, mã hóa & đường dẫn hệ thống (BẮT BUỘC)
npx wrangler secret put WORKER_SECRET           # trùng giá trị WORDNEST_D1_API_SECRET
npx wrangler secret put SESSION_SECRET          # trùng giá trị WORDNEST_SESSION_SECRET (khác WORKER_SECRET)
npx wrangler secret put SECRETS_ENC_KEY         # trùng giá trị WORDNEST_SECRETS_ENC_KEY
npx wrangler secret put CRON_SECRET             # trùng giá trị WORDNEST_CRON_SECRET
npx wrangler secret put APP_ORIGIN              # https://wordnest.io.vn
npx wrangler secret put APP_RECONCILE_URL       # https://wordnest.io.vn/api/billing/reconcile

# 2. Cổng thanh toán PayOS (BẮT BUỘC — cả Web & Desktop đều gọi qua Worker)
npx wrangler secret put PAYOS_CLIENT_ID         # lấy từ my.payos.vn
npx wrangler secret put PAYOS_API_KEY           # lấy từ my.payos.vn
npx wrangler secret put PAYOS_CHECKSUM_KEY      # lấy từ my.payos.vn
npx wrangler secret put PAYOS_RETURN_BASE_URL   # https://wordnest.io.vn

# 3. Email biên lai tức thì qua Resend (BẮT BUỘC để Worker tự gửi biên lai khi webhook chốt đơn)
npx wrangler secret put RESEND_API_KEY          # khóa re_... từ resend.com
npx wrangler secret put WORDNEST_EMAIL_FROM     # WordNest <no-reply@wordnest.io.vn>

# 4. Gia sư AI Cô My (dùng cho Desktop Cloud Gateway / Gemini Proxy)
npx wrangler secret put GEMINI_API_KEY          # khóa Gemini AI Studio của bạn

# 5. Tùy chọn vận hành (chỉ cần đặt nếu muốn đổi giá trị mặc định)
# npx wrangler secret put WORDNEST_ENABLE_2K_TEST_SKU   # 0 (mặc định tắt; chỉ bật tạm 1 khi test 2.000đ)
# npx wrangler secret put STRICT_PROGRESS_CAS           # 1 (bắt buộc kiểm tra phiên bản tiến độ chống ghi đè)
# npx wrangler secret put MAX_PROGRESS_BYTES            # 921600 (mặc định 900 KB, tối đa 5242880)

# 6. Deploy Worker
npx wrangler deploy
```

> **Lưu ý Webhook PayOS & Kiểm tra sức khỏe (Health Check):**
> - Trên trang quản trị [my.payos.vn](https://my.payos.vn), trỏ **Webhook URL** về:
>   `https://wordnest-d1-api.<ten-tai-khoan>.workers.dev/webhooks/payos`
>   *(hoặc `https://api.wordnest.io.vn/webhooks/payos` nếu đã gắn Custom Domain cho Worker)*.
> - Sau khi deploy, kiểm tra ngay 2 điểm đo sống nhẹ (không lộ khóa bí mật):
>   - Web App: `GET https://wordnest.io.vn/api/health` → trả về HTTP `200` (`{ "ok": true, "version": "3.4.0", "commercialBuild": true }`).
>   - Cloudflare Worker: `GET https://api.wordnest.io.vn/health` (hoặc `https://wordnest-d1-api.<ten-tai-khoan>.workers.dev/health`) → trả về HTTP `200` (`{ "ok": true, "engine": "cloudflare-d1" }`).
