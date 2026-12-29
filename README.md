# WordNest — Nền Tảng Tự Học TOEIC Thực Chiến, Từ Vựng FSRS v5 & Gia Sư 1-1 Cô My

[![Release](https://img.shields.io/badge/Phiên%20bản-v3.4.0-94774E)](https://github.com/ngphatdat1311/WORDNEST-releases/releases/latest)
[![Platform](https://img.shields.io/badge/Nền%20tảng-Web%2FPWA%20|%20Windows%20|%20macOS%20|%20Linux-134E4A)](https://github.com/ngphatdat1311/WORDNEST-releases/releases/latest)
[![License](https://img.shields.io/badge/Bản%20quyền-MIT-C88A3B)](LICENSE)

**WordNest (v3.4.0)** — vận hành chính thức tại [`wordnest.io.vn`](https://wordnest.io.vn) — là nền tảng tự học tiếng Anh theo mô hình **Web-First (Web/PWA)** kết hợp **Desktop App (Windows, macOS, Linux)** trong cùng một kho mã nguồn duy nhất. Sản phẩm kết nối trọn vòng tự học TOEIC vào một không gian duy nhất: **12 Bộ Đề Thực Chiến độc quyền (24 bài thi · 2.400 câu)**, **373 câu Đi chợ Tự lắp đề**, **2.000+ từ vựng ôn lặp lại FSRS v5**, **Hành trình 6 Chặng**, Studio nghe chép YouTube, **Cổng Giáo viên & CLB (`/giao-vien`)** và **Gia sư AI 1-1 Cô My**.

---

## Các phân hệ chính

### 1. Kho Đề Thực Chiến Độc Quyền & Gia Sư 1-1 Cô My
- **12 Bộ Đề Thực Chiến TOEIC (24 bài thi · 2.400 câu hỏi):** Phân bổ đủ 4 mức điểm (`450–550`, `600–700`, `750–850`, `850–990`), kiểm định 3 lớp, 100% lời giải tiếng Việt 4 lớp có trích dẫn nguyên văn, 72 ảnh Part 1 và 12 bộ Audio 4 giọng (US/UK/AU/CA) kèm Transcript khớp từng giây.
- **Đi chợ Tự lắp đề (373 câu hỏi):** Lắp đề linh hoạt theo 6 chủ đề, 5 nhóm ngữ pháp, 4 trình độ và Mini-Listening, cộng tính năng gom đúng lỗi sai đã làm để luyện lại tức thì.
- **Gia sư AI Cô My 1-1:** Phản hồi streaming tức thì kèm giọng nữ tự nhiên (Aoede / dự phòng Hoài My), hiểu ngữ cảnh câu hỏi và mốc giây audio, đi kèm phòng luyện **TOEIC Speaking & Writing** chấm theo thang 0–200.

### 2. Từ Vựng FSRS v5, Nghe Chép YouTube & Arcade
- **Thuật toán FSRS v5:** 2.000+ từ vựng biên soạn sẵn theo trình độ, hỗ trợ Flashcard, Quiz, Spelling và 6 mini-game từ vựng (bao gồm Không Chiến Từ Vựng 2.0).
- **Studio Nghe Chép Chính Tả YouTube:** 18 video tuyển chọn có phụ đề ngữ cảnh, 3 chế độ luyện tập (Chạm từ, Điền khuyết, Gõ toàn bộ) và chấm phát âm Shadowing.

### 3. Cổng Giáo Viên, Lớp Học & Đồng Bộ Đám Mây
- **Cổng Giáo viên & CLB (`/giao-vien`):** Quản lý danh sách lớp, nhập CSV, cấp/thu hồi ghế học viên, giao đề trực tuyến và hiển thị bài tập lớp học ngay trên Trang chủ học viên; đồng bộ bền vững trên **Cloudflare D1** (có chế độ file cục bộ khi chạy dev).
- **Thương mại & Hạ tầng Production:** Thanh toán chuyển khoản tự động VietQR qua **PayOS**, lưu trữ dữ liệu trên **Cloudflare D1 + R2**, cập nhật kho đề OTA độc lập cho Desktop và sao lưu/khôi phục `.wnbak`.

---

## Hướng dẫn phát triển & Chạy cục bộ

Yêu cầu **Node.js >= 22.12.0**:

```bash
git clone git@github.com:ngphatdat1311/WORDNEST.git
cd WORDNEST
npm install
```

### Chạy Web cục bộ (Development)
```bash
npm run dev
```
Chạy nhanh không cần đăng nhập để kiểm thử cục bộ:
```bash
WORDNEST_AUTH_MODE=local_file WORDNEST_D1_WORKER_URL="" WORDNEST_D1_API_SECRET="" WORDNEST_CLOUD_URL="" WORDNEST_DEV_AUTO_LOGIN=1 npm run dev
```

### Kiểm thử & Đóng gói Thương mại
```bash
npx tsc --noEmit && npm run lint && npm test
npm run preflight:prod
npm run verify:commercial
npm run build:commercial
npm run test:e2e
```
Kiểm tra nhanh endpoint sức khỏe sau khi chạy server: `GET /api/health` (trả về HTTP `200`, `{ "ok": true, "version": "3.4.0" }`).

### Đóng gói Desktop App & Đẩy gói đề OTA
```bash
npm run build:electron
npm run dist
npm run publish:exams
```
