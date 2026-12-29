# WordNest v3.2.0 — Hướng Dẫn Triển Khai Cloudflare D1 + Private R2 + Worker

WordNest hỗ trợ **2 chế độ Database**:
1. **Chế độ Local DB (mặc định khi chạy thử trên máy):** Lưu tại `data/wordnest-auth-db.json` — chạy ngay không cần cấu hình.
2. **Chế độ Cloudflare D1 + Worker (bắt buộc cho Thương mại Web & Desktop):** 5GB D1 miễn phí vĩnh viễn, không tự ngủ đông, đồng bộ đa thiết bị, chạy cổng thanh toán **PayOS VietQR** tập trung (Webhook + Cron đối soát mỗi 5 phút) và phát **160 tệp đề trả phí riêng tư (186 MB)** từ Private R2 có kiểm tra gói học viên.

---

## 1. Tạo Database D1 & 2 Kho R2 (5 phút, làm đúng 1 lần)

```bash
# Đăng nhập Cloudflare (chỉ làm 1 lần)
npx wrangler login

# 1. Tạo Database D1 (copy `database_id` in ra rồi dán vào cloudflare/d1-worker/wrangler.toml)
npx wrangler d1 create wordnest-db

# 2. Tạo 2 R2 bucket:
#    - wordnest-media (công khai: gắn Custom Domain media.wordnest.vn cho 19 tệp · 13.58 MB)
#    - wordnest-exam-assets-private (riêng tư: KHÔNG bật Public Access, chỉ Worker đọc qua binding EXAM_ASSETS cho 160 tệp · 186 MB)
npx wrangler r2 bucket create wordnest-media
npx wrangler r2 bucket create wordnest-exam-assets-private
```

Mở `cloudflare/d1-worker/wrangler.toml`:
1. Thay `database_id = "<YOUR_CLOUDFLARE_D1_DATABASE_ID>"` bằng ID thật vừa tạo.
2. Bỏ dấu `#` ở khối Private R2 cuối file:
   ```toml
   [[r2_buckets]]
   binding = "EXAM_ASSETS"
   bucket_name = "wordnest-exam-assets-private"
   ```

---

## 2. Khởi Tạo hoặc Nâng Cấp Bảng Dữ Liệu D1

### Trường hợp A — Cài mới hoàn toàn (Database D1 trống vừa tạo)
Chỉ chạy **1 lệnh duy nhất** (`schema.sql` đã bao gồm toàn bộ bảng thương mại v3.2.0: `users`, `user_progress`, `audit_logs`, `ai_keys`, `email_otps`, `user_devices`, `subscriptions`, `orders`, `coupons`, `coupon_redemptions`, `quota_counters`, `question_feedback`, `waitlist`):

```bash
npx wrangler d1 execute wordnest-db --remote --file=cloudflare/d1-worker/schema.sql
```

### Trường hợp B — Nâng cấp Database D1 đã chạy từ phiên bản cũ
Chạy lần lượt các file migration trong `cloudflare/d1-worker/migrations/`:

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

> **Lưu ý an toàn khi áp `0009_admin_scopes.sql`, `0010_admin_idempotency.sql` và `0011_operational_indexes.sql`:**
> 1. Luôn chụp mốc khôi phục trước khi chạy migration: `npx wrangler d1 time-travel info wordnest-db`.
> 2. Luôn chạy `0005` → `0009` → `0010` → `0011` **TRƯỚC** khi `wrangler deploy` bản Worker mới (nếu deploy Worker trước, cold-start có thể tự thêm cột `admin_scopes` khiến lệnh chạy tay `0009` báo `duplicate column name`, và nếu chạy lại `0005` sau đó sẽ làm **mất cột `admin_scopes`**).
> 3. Tuyệt đối **không chạy lại `0005_expand_user_roles.sql`** sau khi đã có `0009_admin_scopes.sql` hoặc đã deploy Worker. Riêng `0011_operational_indexes.sql` chỉ thêm 4 index (`CREATE INDEX IF NOT EXISTS`) nên chạy lặp lại an toàn, nhưng **không** tự khắc phục lỗi chạy sai thứ tự `0005/0009`.
> 4. Nạp thêm `RESEND_API_KEY` và `WORDNEST_EMAIL_FROM` cho Worker nếu muốn tự động gửi **Email biên lai PayOS** ngay khi khách chuyển khoản thành công.
> 5. Kiểm tra trước & xác nhận sau khi áp bằng lệnh chỉ-đọc:
>    ```bash
>    npx wrangler d1 execute wordnest-db --remote --command "PRAGMA table_info(users);"
>    ```
>    Nếu thấy cột `admin_scopes` trong danh sách là đã áp thành công.

## 5. Sao Lưu & Quay Lui 1 Phút (Backup & Rollback)

- **Sao lưu D1 toàn bộ bảng (chạy mỗi tuần hoặc trước mỗi đợt nâng cấp):**
  ```bash
  npx wrangler d1 export wordnest-db --remote --output=backup-wordnest-$(date +%F).sql
  ```
- **Quay lui Cloudflare Worker về bản ổn định ngay trước đó (30 giây):**
  ```bash
  cd cloudflare/d1-worker && npx wrangler rollback
  ```
- **Khôi phục D1 về mốc thời gian trước sự cố (Time Travel):**
  ```bash
  npx wrangler d1 time-travel info wordnest-db
  npx wrangler d1 time-travel restore wordnest-db --bookmark=<BOOKMARK_ID>
  ```
- **Kiểm tra Staging trước khi lên Production:** Điền `database_id` vào khối `[env.staging]` trong `wrangler.toml`, chạy `npm run preflight:prod`, sau đó deploy thử bằng `npx wrangler deploy --env staging`.

---

## 3. Đẩy Đề Thi & Media Lên 2 Kho R2 (1 Lệnh Duy Nhất)

Chạy từ thư mục gốc dự án WordNest:

```bash
# Kiểm tra thử trước (không tải lên thật):
npm run upload:r2:all -- --dry-run

# Tải lên thật: 19 tệp công khai (13.58 MB) -> wordnest-media
#               160 tệp đề trả phí riêng tư (186 MB) -> wordnest-exam-assets-private
R2_BUCKET=wordnest-media R2_PRIVATE_BUCKET=wordnest-exam-assets-private npm run upload:r2:all
```

*(Hoặc chạy riêng từng kho bằng `npm run upload:r2` cho kho công khai và `npm run upload:r2:private` cho kho riêng tư.)*

---

## 4. Nạp Khóa Bí Mật & Deploy Worker

```bash
cd cloudflare/d1-worker

# Bảo mật xác thực & mã hóa (trùng với các biến tương ứng trên hosting Web)
npx wrangler secret put WORKER_SECRET
npx wrangler secret put SESSION_SECRET
npx wrangler secret put SECRETS_ENC_KEY
npx wrangler secret put CRON_SECRET
npx wrangler secret put APP_RECONCILE_URL       # https://app.wordnest.vn/api/billing/reconcile

# Thanh toán PayOS VietQR (chỉ lưu trên Worker, không cần đặt trong Desktop/Next.js)
npx wrangler secret put PAYOS_CLIENT_ID
npx wrangler secret put PAYOS_API_KEY
npx wrangler secret put PAYOS_CHECKSUM_KEY
npx wrangler secret put PAYOS_RETURN_BASE_URL   # https://app.wordnest.vn

# Gia sư AI Cô My (cho Cloud Gateway / Gemini Proxy)
npx wrangler secret put GEMINI_API_KEY

# Deploy Worker (kèm Cron tự đối soát PayOS mỗi 5 phút)
npx wrangler deploy
```

---

## 5. Kết Nối PayOS Webhook & Web Production

1. **Trên PayOS Dashboard ([my.payos.vn](https://my.payos.vn))**, dán Webhook URL:
   - `https://wordnest-d1-api.<ten-tai-khoan>.workers.dev/webhooks/payos`
   - *(Hoặc `https://api.wordnest.vn/webhooks/payos` nếu bạn gắn Custom Domain cho Worker.)*
2. **Trên Vercel / VPS Web**, dán đầy đủ các biến môi trường theo mẫu tại `docs/launch-playbook/ENV_PRODUCTION_TEMPLATE.md` (`WORDNEST_AUTH_MODE=cloudflare_d1`, `WORDNEST_D1_WORKER_URL`, `WORDNEST_D1_API_SECRET`, `WORDNEST_SESSION_SECRET`, `WORDNEST_SECRETS_ENC_KEY`, `NEXT_PUBLIC_MEDIA_BASE_URL=https://media.wordnest.vn`, ...).
3. Khởi động lại WordNest — Web sẽ tự động định tuyến toàn bộ giao dịch PayOS (`/api/billing/checkout`, `/api/billing/orders/:orderCode`, `/api/billing/redeem`) qua Cloudflare Worker và phát 12 Bộ Đề Thực Chiến (24 đề · 2.400 câu) + 367 câu Tự lắp đề an toàn tuyệt đối!
