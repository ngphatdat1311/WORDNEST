# WordNest — Hướng dẫn triển khai Cloudflare D1 + Worker (5GB Miễn phí, Không bao giờ ngủ đông)

WordNest tự động hỗ trợ **2 chế độ Database**:
1. **Chế độ Local DB (mặc định khi chạy thử trên máy):** Lưu tại `data/wordnest-auth-db.json` — chạy ngay không cần cấu hình.
2. **Chế độ Cloudflare D1 (khuyên dùng cho 3+ học viên đồng bộ đa máy):** 5GB miễn phí vĩnh viễn, không tự pause như Supabase.

## Triển khai trong 3 phút (4 câu lệnh)

```bash
cd cloudflare/d1-worker

# 1. Đăng nhập Cloudflare (chỉ làm 1 lần)
npx wrangler login

# 2. Tạo Database D1 (copy database_id in ra rồi dán vào wrangler.toml)
npx wrangler d1 create wordnest-db

# 3. Khởi tạo bảng dữ liệu (users, user_progress, audit_logs)
npx wrangler d1 execute wordnest-db --remote --file=./schema.sql

# 4. Tạo khóa bí mật bảo vệ Worker & Deploy
npx wrangler secret put WORKER_SECRET
npx wrangler deploy
```

## Kết nối vào WordNest

Dán 2 dòng sau vào file `.env.local` (hoặc biến môi trường trên Vercel / VPS):

```env
WORDNEST_D1_WORKER_URL=https://wordnest-d1-api.<subdomain>.workers.dev
WORDNEST_D1_API_SECRET=<chuỗi WORKER_SECRET bạn vừa đặt ở bước 4>
WORDNEST_SESSION_SECRET=<chuỗi ngẫu nhiên dài tối thiểu 32 ký tự>
```

Khởi động lại WordNest — hệ thống sẽ tự động nhận diện **`Cloudflare D1`** trong trang **Quản trị DB** và tự tạo sẵn 1 tài khoản `admin` + 3 tài khoản học viên (`hocvien1`, `hocvien2`, `hocvien3`) ngay lần đăng nhập đầu tiên!
