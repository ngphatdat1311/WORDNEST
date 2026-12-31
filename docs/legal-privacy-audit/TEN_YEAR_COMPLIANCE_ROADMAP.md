# Bản Đồ An Toàn Pháp Lý & Bản Quyền Tầm Nhìn 10 Năm (2026–2036) — WordNest

- **Ngày lập:** 31/12/2026
- **Mục tiêu:** Đảm bảo WordNest vận hành thương mại ổn định suốt **10 năm (2026–2036)** mà không vướng tranh chấp bản quyền, giấy phép mã nguồn mở, vi phạm ToS bên thứ 3, Luật Bảo vệ Dữ liệu Cá nhân 91/2025/QH15, Luật Trí tuệ Nhân tạo 134/2025/QH15, Luật Quảng cáo 75/2025/QH15, hay Luật TMĐT/Thuế.

---

## 1. Các Rủi Ro Dài Hạn Đã Đóng Ngay Trong Phiên Này (Đợt 1–5)

| Nhóm | Hạng mục đã xử lý trong code |
| :--- | :--- |
| **Bản quyền & OSS** | Đổi `LICENSE` gốc sang **Proprietary — All Rights Reserved** (`IP10-01`) + `package.json` sang `UNLICENSED` (`COPY-08`); gỡ sạch bài hát Queen/Dua Lipa/Ed Sheeran, MrBeast & 11 TED Talks CC BY-NC-ND khỏi bản thương mại (`COPY-01`); xóa chuỗi `"ETS 2026"`/`"(chuẩn ETS)"` & siết `verify:commercial`/`build:electron` (`COPY-02`, `COPY-06`); tạo trang `/giay-phep` ghi công đầy đủ OSS (`Next.js`, `React`, `pdfjs-dist` Apache-2.0, `caniuse-lite` CC-BY-4.0, `Noto Sans` SIL OFL 1.1, `Wiktionary` CC BY-SA 4.0) gắn dưới Footer (`IP10-09`). |
| **Quyền riêng tư (Luật 91/2025)** | Nâng cấp `/chinh-sach-bao-mat` đủ 7 bên thứ ba, bảng thời hạn lưu trữ, trẻ em <16 tuổi, DPO (`PRIV-03`, `PRIV-04`); thêm checkbox đồng ý (mặc định không tick) + tóm tắt đơn hàng ở Đăng ký, PayOS, Waitlist, B2B (`PRIV-01`, `LEGAL-02`, `LEGAL-10`); triển khai **Tự xuất dữ liệu JSON** (`GET /api/auth/export`) & **Tự xóa/ẩn danh tài khoản** (`POST /api/auth/account/delete` + Worker `account-anonymize.ts` xóa/ẩn danh sạch cả bảng chat, bạn bè, báo cáo, 6 bảng PII mà vẫn giữ nguyên chứng từ kế toán `orders` 10 năm — `PRIV-02`, `REG10-02`); bổ sung **tôn trọng DNT/GPC + nút tắt theo dõi Analytics (PostHog)** trong Hồ sơ tài khoản (`REG10-07`). |
| **Cron Dọn Dữ Liệu 10 Năm** | Vá `cloudflare/d1-worker/src/cron.ts` xóa tự động `user_devices` không hoạt động >90 ngày, `quota_counters` >13 tháng, `chat_friend_requests` đã hủy/từ chối >90 ngày, và không nuốt lỗi khi ghi heartbeat `cron_last_run` (`REG10-05`). |
| **Luật Quảng cáo & Luật AI** | Xóa các cụm so sánh nhất chưa có chứng từ (*"ĐƯỢC SINH VIÊN CHỌN NHIỀU NHẤT"*, *"Phổ biến nhất"*, *"Giá tốt nhất"*) trên bảng giá (`REG10-04`); gắn nhãn minh bạch AI + ghi chú tham khảo ở Cô My & bảng chấm Speaking/Writing (`REG10-06`); cập nhật đầy đủ `/dieu-khoan` (Miễn trừ nhãn hiệu `TOEIC®`/`IELTS®`, DMCA Notice & Takedown, YouTube UGC, Fair-Use AI, hết hạn gói, giải quyết tranh chấp) & `/chinh-sach-hoan-tien` (quy tắc đổi hạng gói, tiêu chí từng gói, đơn treo 15p/72h). |
| **Bảo mật Kỹ thuật** | Bổ sung `HSTS`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store` trên Cloudflare Worker (`SEC-A02`); lọc log lỗi gửi email OTP (`SEC-A03`). |

---

## 2. Lộ Trình 3 Mốc Chiến Lược Cho Chủ Dự Án (Không Làm Bằng Sửa Chữ Đơn Thuần — Cần Quyết Định Hạ Tầng / Pháp Nhân)

### Mốc A — Trước Khi Mở Thu Tiền Diện Rộng (0–3 Tháng)
1. **Pháp nhân, Thuế & Bộ Công Thương (`LEGAL-01`, `REG10-03`):**
   - Đăng ký Hộ kinh doanh hoặc Công ty TNHH; điền đủ biến môi trường thật trên Vercel Production (`NEXT_PUBLIC_OPERATOR_LEGAL_NAME`, `TAX_ID`, `LICENSE_INFO`, `REPRESENTATIVE`, `ADDRESS`, `HOTLINE`, `MOIT_URL`).
   - Nộp thông báo website TMĐT bán hàng tại `online.gov.vn` (miễn phí).
   - Tích hợp xuất Hóa đơn điện tử thuế theo NĐ 123/2020 & NĐ 70/2025 khi phát sinh doanh thu thương mại.
   - Nộp hồ sơ **Đánh giá tác động xử lý dữ liệu cá nhân (DPIA)** & **Chuyển dữ liệu ra nước ngoài (TIA)** tới Cục A05 (Bộ Công an) trong vòng 60 ngày kể từ ngày vận hành thương mại.
2. **Sửa 3 điểm nhỏ tại các file đang chạy phiên song song (khi bạn mở phiên gộp nhánh):**
   - `src/lib/ai-generated-exams-meta.ts`: đổi cụm *"đã qua Hội đồng Thầy Cô kiểm định độc lập"* thành *"đã qua quy trình kiểm định đa lớp độc lập"* (khớp thực tế theo `MASTER_AI_BRIEF.md`).
   - `src/components/TeacherClubPortal.tsx` & `src/lib/teacher-portal-db.server.ts`: thêm checkbox cam kết giáo viên có quyền hợp lệ cung cấp Email/MSSV sinh viên (`PRIV-05`, `REG10-10`), cảnh báo xóa file CSV chứa mật khẩu tạm sau khi phát (`PRIV-07`), và bỏ lưu họ tên + MSSV học viên cũ vào `reallocatedFrom`.
   - `src/components/DictationView.tsx:1063`: cộng thêm `TOEIC_AUDIO_DICTATION_LESSONS.length` để không hiện `0 bài nghe mẫu` trong bản thương mại.
3. **Cấm tuyệt đối mở Public repo nguồn `WORDNEST`:** Do `LICENSE` đã chuyển sang Proprietary, nếu hết 2.000 phút GitHub Actions hãy mua gói phút thêm hoặc dùng self-hosted runner — **không mở Public repo chứa mã nguồn thương mại**.

### Mốc B — Trong Năm Đầu Tiên (3–12 Tháng — Loại Bỏ 100% Rủi Ro ToS Bên Thứ 3)
1. **Cắt đứt mọi API "lách" không chính thức (`IP10-02`, `IP10-04`, `IP10-05`):**
   - **Thay `node-edge-tts` / `edge-tts-pool.ts`:** Chuyển sang **Azure AI Speech trả phí** (đúng giọng Hoài My/Ava/Guy/Ryan/Natasha/Liam + **có quyền thương mại hóa 100%**) hoặc Google Cloud TTS / Gemini TTS. Tái tạo lại bộ MP3 TOEIC bằng Azure trả phí (chi phí 1 lần rất nhỏ cho ~10 giờ audio) và lưu hóa đơn làm bằng chứng bản quyền 10 năm.
   - **Thay `translate_tts` (`client=tw-ob`/`gtx`) và `dict.youdao.com`:** Tạo 1 lượt audio phát âm từ vựng bằng Azure/Google Cloud TTS rồi cache vĩnh viễn trên Cloudflare R2 (trả phí 1 lần, dùng 10 năm chi phí ~0đ); thay dịch `client=gtx` bằng Gemini API / Google Cloud Translation API chính chủ.
   - **Thay YouTube Innertube scraping (`transcript-fetcher.server.ts`):** Chuyển dần sang **YouTube IFrame Player chính thức** + cho học viên tự dán phụ đề SRT/VTT hoặc tải lên tệp MP3 cá nhân, kết hợp mở rộng thư viện nghe chép tự biên soạn 100% của WordNest.
2. **Tách sạch 100% dấu vết sách bản quyền ngoài khỏi repo thương mại (`IP10-03`):**
   - Xóa `src/lib/drive-exam-catalog.ts`, `src/lib/drive-media-allowlist.server.ts` và `src/app/api/drive-media/route.ts` khỏi nhánh thương mại chính (lưu trữ riêng offline nếu cần tham khảo nội bộ).
3. **Nâng cấp D1 Consent Audit Trail & Key Rotation (`REG10-01`, `REG10-08`, `REG10-09`):**
   - Thêm migration D1 tạo bảng append-only `consent_records` lưu bền vững bằng chứng đồng ý (user_id, purpose, policy_version, consented_at, ip_hash) trong 10 năm.
   - Thêm `enc:v2:<kid>` + `SECRETS_ENC_KEY_PREVIOUS` / `SESSION_SECRET_PREVIOUS` để xoay vòng khóa bảo mật định kỳ mà không làm rớt 2FA Admin hay phiên đăng nhập.

### Mốc C — Vận Hành Bền Vững 2028–2036 (Tầm Nhìn 10 Năm)
1. **Bảo hộ Sở hữu Trí tuệ chủ động (`IP10-07`, `IP10-12`):**
   - Nộp đơn đăng ký nhãn hiệu **WordNest** (Nhóm 9 & Nhóm 41) tại Cục SHTT Việt Nam.
   - Lưu giữ **Sổ Chứng Minh Tác Giả (`ip-provenance/`)** cho mỗi bộ đề (hóa đơn công cụ AI/TTS + diff biên tập thủ công của con người + biên bản duyệt) để khẳng định quyền tác giả hợp pháp nếu đối thủ sao chép.
   - Tách riêng dữ liệu Wiktionary (`CC BY-SA`) khỏi kho từ vựng độc quyền WordNest để tránh lây nhiễm điều khoản Share-Alike (`IP10-08`).
2. **Chống rò rỉ kho đề trả phí (`IP10-10`):**
   - Mã hóa cache OTA Electron bằng `safeStorage` và gắn watermark truy vết vô hình theo `userId` trên đề/lời giải trả phí.
3. **Rà soát tuân thủ định kỳ hằng năm:**
   - Quét SBOM/giấy phép OSS bằng CI (tự động chặn gói GPL/AGPL/SSPL/CC-BY-NC mới).
   - Diễn tập xoay vòng khóa bí mật & kiểm tra dung lượng/hiệu quả dọn dẹp của `cron.ts`.
