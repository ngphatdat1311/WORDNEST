# 🪺 WordNest 2.0 — Giáo Viên AI 1-1, Luyện Đề IELTS/TOEIC, Nghe Chép YouTube & SRS

[![Release](https://img.shields.io/github/v/release/ngphatdat1311/WORDNEST?color=D4A373&label=Phiên%20bản)](https://github.com/ngphatdat1311/WORDNEST/releases/latest)
[![Platform](https://img.shields.io/badge/Nền%20tảng-Windows%20|%20macOS%20|%20Linux%20|%20Web%2FPWA-2A9D8F)](https://github.com/ngphatdat1311/WORDNEST/releases/latest)
[![License](https://img.shields.io/badge/Bản%20quyền-MIT-E76F51)](LICENSE)

**WordNest 2.0** là ứng dụng học tiếng Anh toàn diện kết hợp **Desktop App (Windows, macOS, Linux)** và **Web/PWA** trong **cùng 1 kho mã nguồn duy nhất**. Ứng dụng tích hợp **Giáo viên AI 1-1 (Thầy Huy)** đối thoại song ngữ thời gian thực, Phòng luyện đề IELTS/TOEIC (Word · LaTeX + PDF gốc + Speaking & Writing 1-1), Nghe chép chính tả YouTube chuẩn DOL, thuật toán ôn tập ngắt quãng FSRS v5 và Không Chiến Từ Vựng.

---

## 📥 Tải về & Cài đặt (Desktop App)

| Hệ điều hành | Định dạng | Tải về trực tiếp | Ghi chú |
| :--- | :---: | :--- | :--- |
| **Windows 10 / 11** | `.exe` | [⬇️ **Tải WordNest cho Windows (.exe)**](https://github.com/ngphatdat1311/WORDNEST/releases/latest/download/WordNest-Setup-2.8.0.exe) | Tự động cập nhật ngầm `/S` + delta `.blockmap`, tạo shortcut Desktop |
| **macOS** | `.dmg` | [⬇️ **Tải WordNest cho macOS (.dmg)**](https://github.com/ngphatdat1311/WORDNEST/releases/latest/download/WordNest-2.8.0-universal.dmg) | Bản Universal (Apple Silicon M1–M4 & Intel), tự cập nhật 1 chạm trong app |
| **Linux (Ubuntu / Debian)** | `.deb` | [⬇️ **Tải WordNest cho Linux (.deb)**](https://github.com/ngphatdat1311/WORDNEST/releases/latest/download/wordnest_2.8.0_amd64.deb) | Cài qua `sudo apt install`, tự cập nhật 1 chạm qua `pkexec` + SHA-256 |
| **Linux (Mọi bản phân phối)** | `.AppImage` | [⬇️ **Tải WordNest .AppImage**](https://github.com/ngphatdat1311/WORDNEST/releases/latest/download/WordNest-2.8.0.AppImage) | `chmod +x` chạy ngay, hỗ trợ tự cập nhật vi sai `.blockmap` |

👉 **Xem toàn bộ danh sách phiên bản và file đính kèm:** [**Trang GitHub Releases**](https://github.com/ngphatdat1311/WORDNEST/releases)

> [!TIP]
> **Hộp thoại Cập nhật & Tự cài 1 chạm không mất dữ liệu trên cả 3 hệ điều hành (chi phí 0đ):**
> - Khi có bản mới, WordNest tự động bật hộp thoại **liệt kê đầy đủ mọi thay đổi sắp tới**, kèm thanh tiến độ tải `%` và nút **"Cài đặt ngay"** 1 chạm.
> - **Windows (`.exe`) & Linux (`.AppImage`):** Tự tải phần thay đổi (`.blockmap`), cài ngầm và tự mở lại app.
> - **Linux (`.deb`) & macOS (Universal):** Tự tải trực tiếp ngay trong app, kiểm định toàn vẹn **SHA-256** (fail-closed), tự cài & tự khởi động lại — giữ nguyên 100% từ vựng, tiến độ nghe, lịch sử luyện đề, lịch FSRS v5 và két `.wnbak`.

---

## ✨ Tính năng nổi bật

### 1. Giáo Viên AI 1-1 (Thầy Huy) & Phòng Luyện Đề IELTS / TOEIC Toàn Diện
- **Đối thoại giọng nói song ngữ Việt–Anh thời gian thực (Speech-First Streaming)**: Phản hồi stream từng mệnh đề và phát âm ngay lập tức (< 1 giây) bằng **VieNeu-TTS v3 Turbo 48kHz** hoặc **Edge Neural Multilingual**, hỗ trợ nói hỏi trực tiếp qua Micro trên cả Web và Electron Desktop.
- **Luyện đề IELTS Academic & TOEIC LR chuẩn Word · LaTeX + PDF gốc**: Tô sáng 4 màu, in đậm, gạch chân, gắn ghi chú lề, chấm điểm quy đổi Band IELTS (0.0–9.0) / TOEIC Reading (5–495), Thầy Huy tự tay khoanh/gạch chân dẫn chứng ngay trên đề thi và kèm Sổ tay lỗi sai.
- **Phòng luyện IELTS Speaking & Writing 1-1**: Thu âm gửi **audio thật** cho Thầy Huy nghe chấm phát âm & 4 tiêu chí IELTS Speaking kèm câu mẫu Band 8.0+ và câu hỏi nối tiếp; chấm IELTS Writing 4 tiêu chí kèm sửa chi tiết từng câu.
- **Đồng hành xuyên suốt mọi kỹ năng**: Hỏi Thầy Huy 1 chạm ngay trong Nghe chép YouTube, chấm phát âm Shadowing bằng âm thanh thật và gỡ từ khó (Leech) trong Flashcard FSRS v5.

### 2. Studio Nghe Chép Chính Tả YouTube (Chuẩn DOL) & Vietsub 4 Tầng
- **Động cơ dịch Vietsub YouTube 4 tầng có ngữ cảnh**: Tự động ưu tiên phụ đề tiếng Việt gốc từ YouTube (có kiểm định chống lệch intro TED Talks), dịch theo lô bằng **Gemini AI** hoặc **Google Translate NMT đa dòng**, prefetch ngầm 12 câu (`0ms` khi chuyển câu), lưu đệm bền vững bằng IndexedDB và cho phép chỉnh tay bản dịch từng câu.
- **Thư viện 18 video tiếng Anh chất lượng cao**: Tuyển chọn các bài nói & bài hát kinh điển (TED Talks, Steve Jobs, MrBeast, Queen, Ed Sheeran, Dua Lipa, NHS Daily English...) đã làm sạch 100% câu thoại, chia từng phân đoạn nhỏ 25 câu giúp học tập không bị quá tải.
- **3 chế độ luyện chép**:
  - *Chạm từ (Word Tap)*: Ghép từ nhanh bằng 1 tay trên điện thoại / laptop.
  - *Điền khuyết (Fill-in-the-blank)*: Tập trung vào từ vựng then chốt, tự động che từ.
  - *Gõ toàn bộ (Full Dictation)*: Ô nhập nhiều dòng tự động giãn cách khi câu dài, không bao giờ bị tràn hay che mất chữ, đếm số từ thông minh ở thanh tiêu đề.
- **Tiện ích học tập chuyên sâu**:
  - Điều hướng lịch sử mượt mà: Hỗ trợ nút mũi tên Back/Forward của trình duyệt và thao tác vuốt 2 ngón trên trackpad (Mac / Windows).
  - Tự động dịch song ngữ chuẩn xác Việt – Anh khi chuyển câu.
  - Nút **Che sub video** chống nhìn trộm phụ đề có sẵn trên YouTube.
  - Chấm điểm phát âm **Shadowing AI** với phân tích phần trăm phát âm chuẩn.

### 3. Không Chiến Từ Vựng 2.0 (Air Combat Arena)
- Đấu trường không chiến nâng cấp độ phân giải cao (`1100 × 620px`).
- Phi thuyền và đạn laser mượt mà, từ vựng hiển thị to rõ kèm nghĩa tiếng Việt.
- Nút **Tạm dừng** tiện lợi (hoặc bấm phím `Esc`).
- Tùy chỉnh tốc độ bay (Chậm, Chuẩn, Nhanh) và phóng to đấu trường full màn hình.
- Cho phép chọn nguồn từ linh hoạt: Từ vựng đến hạn ôn SRS, từ chưa thuộc, hoặc chọn theo từng thư mục cá nhân.

### 4. Hệ thống Lặp lại Ngắt quãng (FSRS v5 Spaced Repetition System)
- Thuật toán khoa học FSRS v5 (tương thích ngược dữ liệu SM-2 cũ) tính toán độ bền trí nhớ và ngày đến hạn ôn tập tối ưu.
- Flashcard lật mặt với phát âm Audio bản ngữ, Quiz trắc nghiệm 4 đáp án, và luyện viết từ vựng.
- Phân loại trạng thái: Đang học, Thành thạo, Khó nhớ.

### 5. Đồng bộ Đám mây & Đa nền tảng (Supabase Cloud Sync)
- Dữ liệu từ vựng, ghi chú và lịch sử học tập được đồng bộ 2 chiều tức thì giữa Desktop App và Điện thoại thông qua Supabase.
- Hỗ trợ xuất / nhập file dữ liệu sao lưu dự phòng an toàn.

---

## 🛠 Hướng dẫn phát triển & Chạy cục bộ

### Cài đặt môi trường
Yêu cầu Node.js >= 22.12.0:
```bash
git clone git@github.com:ngphatdat1311/WORDNEST.git
cd WORDNEST
npm install
```

### Chạy giao diện Web (Development)
```bash
npm run dev
```
Mở trình duyệt tại `http://localhost:3000`.

### Chạy Desktop App (Electron)
```bash
npm run build:electron
npm start
```

### Đóng gói bộ cài đặt Desktop (Production)
```bash
npm run dist
```
File cài đặt sẽ được tạo ra tại thư mục `dist/`.

---

## 🚀 Triển khai Web lên Vercel (Dùng chung 1 repo)

Nếu bạn muốn có thêm đường link Web online để học trên điện thoại hoặc chia sẻ bạn bè:
1. Đăng nhập [Vercel](https://vercel.com).
2. Chọn **Add New...** -> **Project**.
3. Chọn repo `WORDNEST` từ danh sách GitHub của bạn (Vercel hỗ trợ kết nối trực tiếp repo Private).
4. Giữ nguyên cấu hình mặc định (Next.js Framework Preset) và bấm **Deploy**.
5. Mỗi khi bạn `git push` lên nhánh `main` của repo `WORDNEST`, Vercel sẽ tự động cập nhật bản Web mới nhất!
