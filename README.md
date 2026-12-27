# WordNest — Ứng Dụng Luyện Thi TOEIC / IELTS, Gia Sư AI Cô My, Nghe Chép YouTube & FSRS v5

[![Release](https://img.shields.io/github/v/release/ngphatdat1311/WORDNEST-releases?color=94774E&label=Phiên%20bản)](https://github.com/ngphatdat1311/WORDNEST-releases/releases/latest)
[![Platform](https://img.shields.io/badge/Nền%20tảng-Windows%20|%20macOS%20|%20Linux%20|%20Web%2FPWA-134E4A)](https://github.com/ngphatdat1311/WORDNEST-releases/releases/latest)
[![License](https://img.shields.io/badge/Bản%20quyền-MIT-C88A3B)](LICENSE)

**WordNest (v2.14.3)** là ứng dụng tự học tiếng Anh đa nền tảng kết hợp **Desktop App (Windows, macOS, Linux)** và **Web/PWA** trong **cùng một kho mã nguồn duy nhất**. Sản phẩm gom trọn chu trình ôn thi vào một nơi: Phòng luyện đề TOEIC / IELTS chuẩn giấy thi (LaTeX tĩnh + PDF gốc), **Gia sư AI 1-1 Cô My** hiểu đúng ngữ cảnh từng câu & từng mốc giây audio, Studio nghe chép chính tả YouTube, hệ thống ôn từ vựng lặp lại ngắt quãng **FSRS v5** và Không Chiến Từ Vựng 2.0.

---

## Tải về & Cài đặt (Desktop App v2.14.3)

| Hệ điều hành | Định dạng | Tải về trực tiếp | Ghi chú |
| :--- | :---: | :--- | :--- |
| **Windows 10 / 11** | `.exe` | [Tải WordNest cho Windows (.exe)](https://github.com/ngphatdat1311/WORDNEST-releases/releases/latest/download/WordNest-Setup-2.14.3.exe) | Tự động cập nhật ngầm + delta `.blockmap`, tạo shortcut Desktop |
| **macOS** | `.dmg` | [Tải WordNest cho macOS (.dmg)](https://github.com/ngphatdat1311/WORDNEST-releases/releases/latest/download/WordNest-2.14.3-universal.dmg) | Bản Universal (Apple Silicon & Intel), tự cập nhật 1 chạm trong app |
| **Linux (Ubuntu / Debian)** | `.deb` | [Tải WordNest cho Linux (.deb)](https://github.com/ngphatdat1311/WORDNEST-releases/releases/latest/download/wordnest_2.14.3_amd64.deb) | Cài qua `sudo apt install`, tự cập nhật 1 chạm qua `pkexec` + kiểm định SHA-256 |
| **Linux (Mọi bản phân phối)** | `.AppImage` | [Tải WordNest .AppImage](https://github.com/ngphatdat1311/WORDNEST-releases/releases/latest/download/WordNest-2.14.3.AppImage) | `chmod +x` chạy ngay, hỗ trợ cập nhật vi sai `.blockmap` |

Xem toàn bộ danh sách phiên bản tại [GitHub Releases (`WORDNEST-releases`)](https://github.com/ngphatdat1311/WORDNEST-releases/releases).

> [!TIP]
> **Cập nhật App 1 chạm & Cập nhật Kho Đề OTA độc lập:**
> - **Cập nhật Ứng dụng:** Tự động kiểm tra bản mới, hiển thị danh sách thay đổi, kiểm định toàn vẹn **SHA-256** và tự cài lại — giữ nguyên 100% từ vựng, lịch FSRS v5 và lịch sử luyện đề.
> - **Cập nhật Kho Đề OTA:** Đề thi mới (`.tex`, ảnh, transcript, audio) được phát hành độc lập qua gói OTA; máy người dùng bấm tải ngay trong vài giây mà không cần cài lại ứng dụng.

---

## Các phân hệ chính

### 1. Phòng luyện đề TOEIC / IELTS & Gia sư AI 1-1 (Cô My)
- **Kho học liệu hiện có (61 bài thi · 1.148 tệp media):** Gồm 53 bài TOEIC Listening/Reading và 8 bài IELTS Academic, phân tách rõ **Đề sách gốc** (phục vụ kiểm thử/so chuẩn) và **Đề AI biên soạn nguyên bản 100%** theo 4 mức mục tiêu (`450–550`, `600–700`, `750–850`, `850–990`) — đã phát hành bộ đầu tiên *WordNest AI TOEIC 450–550 · Bộ 1* (200 câu, 6 ảnh Part 1 đen trắng, audio 4 giọng US/UK/AU/CA, transcript khớp từng giây).
- **Trải nghiệm làm bài chuẩn giấy thi:** Dựng sạch bằng WordNest LaTeX, hỗ trợ tô sáng 4 màu, ghi chú lề, chấm điểm quy đổi TOEIC (5–495/kỹ năng) & IELTS Band (0.0–9.0), nút loa nhảy đúng mốc giây cho từng câu Listening, và thanh công cụ nổi thông minh khi bôi đen từ/câu.
- **Gia sư AI Cô My bám sát ngữ cảnh:** Phản hồi streaming tức thì kèm giọng nữ tự nhiên (Aoede / dự phòng Hoài My), biết chính xác học viên đang dừng ở câu nào và giây audio nào, hỗ trợ Bảng Trắng & gạch chân dẫn chứng trực tiếp lên mặt đề.
- **Phòng luyện IELTS Speaking & Writing 1-1:** Thu âm gửi file audio thật để Cô My nghe và nhận xét phát âm + 4 tiêu chí Speaking; chấm IELTS Writing chi tiết từng câu kèm bài mẫu tham khảo.

### 2. Studio Nghe Chép Chính Tả YouTube
- **Vietsub 4 tầng có ngữ cảnh:** Ưu tiên phụ đề tiếng Việt chuẩn, dịch theo lô ngữ cảnh, prefetch ngầm và lưu đệm IndexedDB giúp chuyển câu gần như tức thì.
- **Thư viện 18 video tuyển chọn:** Đã làm sạch câu thoại và chia nhỏ từng phân đoạn 25 câu (TED Talks, Steve Jobs, các bài nói tiếng Anh thực tế...).
- **3 chế độ luyện tập:** Chạm từ (*Word Tap*), Điền khuyết (*Fill-in-the-blank*), và Gõ toàn bộ (*Full Dictation*), kèm che phụ đề video và chấm phát âm **Shadowing AI**.

### 3. Hệ thống Lặp lại Ngắt quãng FSRS v5 & Không Chiến Từ Vựng 2.0
- **Thuật toán FSRS v5:** Tối ưu hóa lịch ôn tập dựa trên độ bền trí nhớ, tương thích ngược dữ liệu SM-2 cũ; hỗ trợ Flashcard có phát âm bản ngữ, Quiz 4 đáp án và luyện viết chính tả.
- **Không Chiến Từ Vựng 2.0:** Mini-game ôn từ độ phân giải cao (`1100 × 620px`), lấy trực tiếp nguồn từ đến hạn SRS hoặc thư mục cá nhân để duy trì thói quen học hàng ngày.

### 4. Tài khoản, Đồng bộ Đám mây & Quản trị hệ thống
- Đồng bộ tiến độ học tập giữa Desktop và Web qua Cloud Sync (Supabase / Cloudflare D1).
- Hỗ trợ sao lưu/khôi phục tệp `.wnbak`, đăng nhập an toàn và bảng quản trị Admin tích hợp xác thực 2 lớp (2FA), quản lý pool API key và theo dõi sức khỏe hệ thống.

---

## Hướng dẫn phát triển & Chạy cục bộ

Yêu cầu **Node.js >= 22.12.0**:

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

### Kiểm thử & Đóng gói Production
```bash
npx tsc --noEmit && npm run lint && npm test
npm run dist
```
Bộ cài đặt sẽ được tạo tại thư mục `dist/`. Để đẩy gói đề thi mới qua OTA (không cần build lại App):
```bash
npm run publish:exams
```
