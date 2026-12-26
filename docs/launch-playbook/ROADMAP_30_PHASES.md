# Bản Rà Soát Kỹ Thuật Toàn Diện & Lộ Trình Hoàn Thiện WordNest v3.0 (30 Đợt)

> **Vai trò thực hiện:** Kỹ sư Công nghệ Thông tin · Kiến trúc sư Phần mềm & Hệ thống EdTech  
> **Phạm vi rà soát:** Toàn bộ 44 giao diện chính (~37.000 dòng giao diện), 31 cổng API, kho nội dung, cơ sở dữ liệu Cloudflare D1, cấu hình bảo mật [`next.config.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/next.config.ts), ứng dụng web/PWA & bản Desktop.  
> **Cam kết sau Đợt 30:** Sản phẩm đạt **chuẩn thương mại hoàn chỉnh nhất** (gọn gàng – dễ dùng – giàu nội dung – sạch bản quyền – tự động thu tiền – chống lỗ API – chạy mượt máy tính & điện thoại). **Bạn hoàn toàn tự tin bấm nút phát hành và chỉ tập trung bán hàng, marketing & làm việc với khách hàng.**

---

## Phần 1. Kết Quả Rà Soát Kỹ Thuật Sâu (Cả Những Lỗi Ngầm Dễ Bỏ Sót)

Ngoài 5 vấn đề lớn dễ thấy bằng mắt thường (*menu rối 10 mục, thiếu hướng dẫn tại chỗ, thiếu lộ trình từng ngày, kho từ vựng & bộ đề còn mỏng, chưa mở đa tài khoản & thanh toán*), đợt rà soát sâu trực tiếp vào mã nguồn còn phát hiện thêm **7 "lỗ hổng ngầm"** bắt buộc phải vá trước khi bán hàng:

| # | Lỗ hổng ngầm vừa phát hiện | Nằm chính xác ở đâu trong mã nguồn | Rủi ro nếu mang đi bán mà không sửa |
| :---: | :--- | :--- | :--- |
| **1** | **Người mới vào bị nạp sẵn 15 từ khó có số lần học giả** | [`useWordNestStore.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/store/useWordNestStore.ts#L43-L59) (`DEFAULT_WORDS`: *serendipity, ephemeral, eloquent...* kèm `seen: 12, mastery: 3`) | Học viên mới đăng ký thấy tài khoản tự nhiên có sẵn tiến độ ảo → cảm giác app lỗi hoặc bị lẫn tài khoản người khác. |
| **2** | **Tiêu đề Web & Cài đặt App điện thoại vẫn dính tên đối thủ cũ** | [`layout.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/layout.tsx#L20-L24) & [`manifest.json`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/manifest.json) vẫn ghi *"Nghe Chép YouTube chuẩn DOL"* | Chia sẻ link lên Facebook/Zalo hoặc cài PWA ra điện thoại bị lộ chữ sai định vị thương hiệu WordNest. |
| **3** | **Chính sách bảo mật web (CSP) sẽ chặn ảnh QR PayOS, avatar Google & Audio R2** | [`next.config.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/next.config.ts#L5-L18) mới chỉ cho phép ảnh từ `self` và `ytimg.com` | Đưa lên mạng thật sẽ bị lỗi trắng ảnh mã QR chuyển khoản, không hiện ảnh đại diện Google hoặc chặn mic/audio trên trình duyệt. |
| **4** | **Chưa tự lưu nháp bài thi đang làm dở & chưa báo khi mất mạng** | [`ExamStudio.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/exam/ExamStudio.tsx) (3.510 dòng) | Sinh viên làm đến câu 65 lỡ tải lại trang hoặc rớt 4G là mất sạch công sức → đánh giá 1 sao ngay lập tức. |
| **5** | **Chưa có trang Hồ sơ cá nhân & Quản lý thiết bị cho học viên** | Chưa có màn hình tự đổi mật khẩu, tự xem hạn gói, tự đá thiết bị cũ khi chạm giới hạn 2 máy | Khách quên mật khẩu hoặc đổi điện thoại sẽ nhắn tin làm phiền bạn xử lý tay suốt ngày. |
| **6** | **Rủi ro âm thanh trên điện thoại iPhone (iOS Safari)** | Cơ chế phát Audio bài thi & giọng đọc Cô My trên trình duyệt di động có quy định chặn tự phát âm thanh rất gắt | Khách mở trên iPhone bấm nghe bài thi hoặc hỏi Cô My bị im re không ra tiếng nếu không tối ưu khóa mở âm thanh riêng cho iOS. |
| **7** | **Thiếu bộ trang pháp lý bắt buộc & công cụ theo dõi lỗi thực tế** | Chưa có `/chinh-sach-bao-mat`, `/dieu-khoan`, `/chinh-sach-hoan-tien`, chưa có cảnh báo lỗi (Sentry) | Không đủ điều kiện uy tín để duyệt cổng thanh toán/chạy quảng cáo và không biết khi nào khách gặp lỗi trắng trang. |

---

## Phần 2. Sơ Đồ Kiến Trúc Sản Phẩm Hoàn Chỉnh (WordNest v3.0)

```mermaid
flowchart TB
    subgraph GROWTH["1. Kênh Thu Hút & Bán Hàng (wordnest.vn)"]
        G1["Trang Giới Thiệu & Làm Thử Đề Trực Tiếp"]
        G2["Bảng Giá 4 Gói · Waitlist · Trang Pháp Lý · SEO"]
    end

    subgraph CORE["2. Không Gian Học Tập Tối Giản 5 Mục (app.wordnest.vn)"]
        M1["Hôm Nay & Lộ Trình\n(Test đầu vào 3p · 3 nhiệm vụ/ngày · Bậc thang chặng)"]
        M2["Từ Vựng\n(Kho 2.000+ từ sẵn · Thẻ FSRS · Sổ từ · Luyện nhanh)"]
        M3["Luyện Đề\n(5 Bộ đề chuẩn · Đi chợ 300+ câu · S/W 24 đề · Cô My)"]
        M4["Nghe Video\n(Phân tầng lộ trình · Nghe chép · Shadowing)"]
        M5["Tiến Độ & Hồ Sơ\n(Điểm yếu 7 Part · Dự báo điểm · Thẻ khoe · Gói học)"]
    end

    subgraph ENGINE["3. Hạ Tầng Thương Mại Tự Động (Cloudflare + PayOS + R2)"]
        E1["Đa Tài Khoản\n(Email OTP · Google · Quên MK · Tối đa 2 máy)"]
        E2["Thu Tiền PayOS\n(QR động · Mở gói 5s · Mã giảm giá · Mã CLB)"]
        E3["Bảo Vệ Quỹ AI\n(Lời giải tĩnh 0đ · Aoede → Hoài My · Khóa cá nhân)"]
        E4["Cổng Admin Chủ Dự Án\n(Doanh thu · Đơn hàng · Chi phí AI · Báo lỗi đề)"]
    end

    GROWTH --> E1
    E1 --> CORE
    M1 <--> M2
    M2 <--> M3
    M3 <--> M4
    M4 --> M5
    M5 --> M1
    M3 <--> E3
    CORE <--> E2
    E2 --> E4
    E3 --> E4
```

---

## Phần 3. Bảng Phân Vai Tuyệt Đối (AI Làm 100% vs. Việc Duy Nhất Con Người Mới Làm Được)

| Hạng mục | AI (Tôi) tự phát triển & kiểm chứng 100% | Việc duy nhất chỉ Con Người (Bạn) làm |
| :--- | :--- | :--- |
| **Mã nguồn, Giao diện & Trải nghiệm (Đợt 1–20)** | Thiết kế UX, viết sạch 100% code Web + Mobile + PWA, sửa sạch lỗi ngầm, tự kiểm thử tự động & test trình duyệt thật sau từng đợt. | Mở trình duyệt bấm xem sau mỗi đợt và nhắn **"Đạt"** hoặc **"Sửa chỗ này"**. |
| **Toàn bộ Kho Nội Dung Học Thuật (Đợt 6–17 & 27)** | Biên soạn **2.000+ từ vựng**, **5 bộ đề thực chiến đầy đủ (880 câu)**, **880/880 lời giải chi tiết tiếng Việt**, **300+ câu Tự lắp đề**, **24 đề Speaking/Writing**, sinh ảnh Part 1, ảnh bìa, Audio 4 giọng + Transcript mốc giây, và chạy **kiểm định đề mù 3 lớp**. | Nghe thử vài đoạn Audio, xem qua bản PDF đề để duyệt cảm quan. |
| **Hệ thống Đa tài khoản, PayOS & Máy chủ (Đợt 21–30)** | Viết toàn bộ database D1, hệ thống OTP, Google Login, PayOS Webhook, bảo vệ quỹ AI, chống share 2 máy, Cổng Admin doanh thu, trang pháp lý, di chuyển media lên R2 & deploy. | • Đứng tên pháp lý mua tên miền **`wordnest.vn`**, mở Hộ Kinh Doanh, tạo tài khoản **PayOS** (gắn ngân hàng nhận tiền của bạn), **Resend**, **Cloudflare**, **Google OAuth** theo **hướng dẫn bấm từng nút** của tôi.<br>• Dán mã kết nối vào cấu hình.<br>• Quét chuyển khoản thật **2.000đ** để tự mắt kiểm tra tiền về ngân hàng & app tự mở gói. |
| **Kinh doanh & Marketing (Sau Đợt 30)** | Làm sẵn trang bán hàng, form danh sách chờ, mã giảm giá, mã kích hoạt CLB và tính năng **Thẻ khoe điểm đẹp** để học viên tự lan truyền. | Quay video TikTok/Reels bằng người thật, đăng bài hội nhóm, gặp gỡ chốt hợp tác với CLB đại học & trò chuyện chăm sóc khách hàng. |

---

## Phần 4. Bản Đồ Tổng Quan 30 Đợt (6 Chương × 5 Đợt Cân Đối)

> **Quy chuẩn mỗi đợt:** Tối đa 3–5 đầu việc sắc nét → Tự chạy kiểm thử mã nguồn (`tsc / lint / test`) + Test Live trên trình duyệt thật (Máy tính `1440×900` & Điện thoại `390×844`) → Lưu mốc Git an toàn → Báo cáo ngắn 3 mục để bạn bấm nghiệm thu trước khi sang đợt kế tiếp.

| Chương | Đợt | Tên Đợt Triển Khai | Giá trị thực tế đạt được ngay sau khi xong đợt |
| :--- | :---: | :--- | :--- |
| **Chương 1: Sạch Nền, Gọn Giao Diện & Lộ Trình** | **Đợt 1** | Dọn sạch dữ liệu giả & Chuẩn hóa nhận diện thương hiệu | Xóa sạch 15 từ giả có tiến độ ảo; sửa tiêu đề/manifest bỏ tên đối thủ cũ; màn hình trống đẹp mắt. |
| | **Đợt 2** | Tái cấu trúc điều hướng 10 → 5 mục & Trung tâm Từ vựng | Menu máy tính & điện thoại gọn đúng 5 mục; toàn bộ tính năng từ vựng gom vào 1 mái nhà. |
| | **Đợt 3** | Bài Kiểm tra Đầu vào 3 phút & Onboarding cá nhân hóa | Người mới làm test 10 câu (Nghe–Từ–Ngữ pháp) tự biết trình độ thật & nhận lộ trình phù hợp. |
| | **Đợt 4** | Hướng dẫn chỉ tay tại chỗ (Tour) & Checklist 5 bước | Bong bóng chỉ dẫn trực tiếp trên từng màn hình + nút `? Trợ giúp` + checklist khởi đầu tự tích xanh. |
| | **Đợt 5** | Động cơ Lộ trình 30/60/90 ngày & Nhiệm vụ Hôm nay | 5 lộ trình chuẩn; Trang chủ bày sẵn đúng 3 việc nhỏ hôm nay + Bản đồ bậc thang + cứu chuỗi Streak. |
| **Chương 2: Kho 2.000+ Từ Vựng, Nghe & Nói/Viết** | **Đợt 6** | Giao diện Kho Bộ Từ Sẵn + 600 từ Mất gốc & Giao tiếp | Ra mắt "cửa hàng bộ từ" xem trước/nghe phát âm/nạp 1 chạm; 12 chủ đề giao tiếp cốt lõi. |
| | **Đợt 7** | Nạp 700 từ TOEIC Cốt lõi & 300 Cụm Động Từ/Collocations | Phủ đủ 4 mức điểm TOEIC + 7 chủ đề công sở + 300 cụm từ hay bẫy (tải nhẹ theo nhu cầu). |
| | **Đợt 8** | Nạp 400 từ IELTS Academic & Nối mạch Lộ trình ⇄ Từ vựng | Tổng kho vượt **2.000+ từ chuẩn hóa**; mỗi Tuần lộ trình & mỗi Đề thi tự khớp đúng bộ từ tương ứng. |
| | **Đợt 9** | Tái cấu trúc Kho Nghe Video theo Lộ trình & Shadowing | Bỏ bộ lọc giải trí rối mắt; lọc theo Trình độ + Thời lượng 3–5p/5–10p; làm mịn Luyện Nói Nhại. |
| | **Đợt 10** | Nâng cấp Phòng Speaking & Writing (24 đề & Chấm 4 tiêu chí) | 12 đề Speaking + 12 đề Writing có dàn ý, từ vựng Band 7.5+, chấm sửa từng câu & lịch sử tiến bộ. |
| **Chương 3: Kho Đề Độc Quyền & Phòng Thi 10/10** | **Đợt 11** | Phòng Thi Chống Mất Bài · Tối ưu Audio iOS · Báo lỗi câu | Tự lưu bài thi đang làm dở (mở lại làm tiếp); mở khóa audio mượt trên iPhone; thêm nút Báo lỗi câu hỏi. |
| | **Đợt 12** | Full 200/200 Lời giải tĩnh Tiếng Việt cho `TOEIC 450–550` | Bộ đề phễu miễn phí đạt chất lượng 10/10: xem giải thích chi tiết mọi câu tức thì, 0đ phí AI. |
| | **Đợt 13** | Biên soạn trọn gói `WordNest TOEIC 600–700 · Bộ 1` (200 câu) | Full LC+RC chuẩn B1–B1+, 6 ảnh Part 1, Audio 4 giọng (+0%), Transcript mốc giây, 200 lời giải tĩnh. |
| | **Đợt 14** | Biên soạn trọn gói `WordNest TOEIC 750–850 · Bộ 1` (200 câu) | Full LC+RC chuẩn B2 (hàm ý, biểu đồ), 6 ảnh Part 1, Audio 4 giọng (+3%), Transcript, 200 lời giải tĩnh. |
| | **Đợt 15** | Biên soạn trọn gói `WordNest TOEIC 850–990 · Bộ 1` (200 câu) | Full LC+RC chuẩn C1 (Triple Passages), 6 ảnh Part 1, Audio 4 giọng (+6%), Transcript, 200 lời giải tĩnh. |
| | **Đợt 16** | Biên soạn trọn gói `WordNest IELTS Academic · Bộ 1` (80 câu) | Full Listening 4 Section (Audio + Transcript) + Reading 3 Passage học thuật + 80 lời giải tĩnh + Warmup. |
| | **Đợt 17** | Mở rộng "Đi Chợ Tự Lắp Đề" lên 300+ câu & Ôn lỗi sai | 300+ câu (Part 5, Part 6, Mini-Listening) phủ 6 chủ đề × 5 ngữ pháp × 4 trình độ, chống lặp câu cũ. |
| **Chương 4: Phân Tích Sâu, Cô My & Độ Bền Ứng Dụng** | **Đợt 18** | Báo cáo Điểm yếu 7 Part · Dự báo Điểm · Thẻ Khoe Thành Tích | Nhìn rõ đang yếu Part nào + nút luyện ngay; biểu đồ dự báo điểm; tải ảnh chứng nhận đẹp khoe MXH. |
| | **Đợt 19** | Tối ưu Gia Sư Cô My & Chống gián đoạn Giọng Nói | Giảm độ trễ phản hồi, chuyển mượt Aoede ↔ Hoài My khi mạng yếu/hết quota, gợi ý câu hỏi thông minh. |
| | **Đợt 20** | Chống mất dữ liệu khi rớt mạng & Trang Hồ Sơ Cá Nhân | Báo trạng thái ngoại tuyến + tự đồng bộ lại; màn hình cho học viên tự đổi tên, đổi mật khẩu, quản lý thiết bị. |
| **Chương 5: Đa Tài Khoản, PayOS & Điều Hành Doanh Thu** | **Đợt 21** | Nâng cấp Cơ sở dữ liệu Cloudflare D1 (8 bảng thương mại) | Xây móng vững chắc cho hàng ngàn tài khoản, đơn hàng, gói học, quota AI, báo lỗi & danh sách chờ. |
| | **Đợt 22** | Tự Đăng Ký Email OTP · Đăng Nhập Google · Quên Mật Khẩu | Mở cửa tự đăng ký trong 30 giây qua Resend Email & Google 1 chạm; tự cấp lại mật khẩu 100% tự động. |
| | **Đợt 23** | Phân quyền 4 Gói · Chống share 2 thiết bị · Chống spam API | Khóa/mở chuẩn 4 gói; đăng nhập máy 3 tự thoát máy 1; chặn gọi API phá hoại hệ thống. |
| | **Đợt 24** | Bộ Bảo vệ Quỹ AI & Hướng dẫn gắn khóa cá nhân 60 giây | Đếm chuẩn 3 lượt Free / 600 lượt Pro (200 Aoede + 400 Hoài My) / 15 lượt S&W; nút Test khóa xanh/đỏ. |
| | **Đợt 25** | Cổng Thanh toán VietQR **PayOS** · Mã giảm giá · Mã CLB | Quét QR tự mở gói sau 5 giây, chống cộng dồn, đối soát dự phòng 5 phút, gửi mail biên lai & mã lớp học. |
| | **Đợt 26** | Cổng Quản trị Doanh thu Toàn diện (`AdminPortalShell`) | Theo dõi doanh thu, đơn PayOS, tạo mã giảm giá/CLB, giám sát phí AI, xử lý báo lỗi câu hỏi & bật gói tay. |
| **Chương 6: Kiểm Định 3 Lớp, Pháp Lý & Xuất Bản v3.0** | **Đợt 27** | Kiểm định Đề thi 3 Lớp Toàn Kho (880 câu đề thực chiến) | AI độc lập làm đề mù không nhìn đáp án + soi ảnh + soát Audio; sửa 100% câu lệch/bẫy mơ hồ. |
| | **Đợt 28** | Hoàn thiện Trang Bán Hàng · Bộ Trang Pháp Lý · SEO/Share | Đủ Chính sách bảo mật, Điều khoản, Hoàn tiền; nối `/gioi-thieu` & `/bang-gia` vào PayOS/Waitlist; chuẩn ảnh share. |
| | **Đợt 29** | Sạch Bản Quyền (`COMMERCIAL_BUILD`) · Cloudflare R2 · Bảo mật | Loại 100% sách ngoài; đẩy toàn bộ MP3/Ảnh lên `media.wordnest.vn`; cập nhật CSP, PWA, Sentry & PostHog. |
| | **Đợt 30** | Triển khai `wordnest.vn` · Stress Test · Phát hành `v3.0.0` | Tổng duyệt đầu-cuối trên tên miền thật, test tải nhiều máy, test PayOS 2.000đ, đóng gói Desktop & Sổ tay 1 trang. |

---

## Phần 5. Chi Tiết Kỹ Thuật & Tiêu Chí Nghiệm Thu Cho Từng Đợt (1 → 30)

### CHƯƠNG 1: SẠCH NỀN TẢNG, GỌN GIAO DIỆN & XÂY LỘ TRÌNH (ĐỢT 1 – 5)

#### Đợt 1 — Dọn Sạch Dữ Liệu Giả & Chuẩn Hóa Thương Hiệu Gốc
- **Việc cần làm:**
  1. Gỡ bỏ mảng 15 từ mặc định giả có sẵn tiến độ ảo trong [`useWordNestStore.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/store/useWordNestStore.ts#L43-L59); khi học viên mới chưa có từ nào, hiển thị trạng thái trống ấm áp có nút *"Chọn bộ từ khởi đầu"* dẫn thẳng sang Kho Từ Sẵn.
  2. Cập nhật tiêu đề, mô tả, metadata trong [`layout.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/layout.tsx) và [`manifest.json`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/public/manifest.json) sang đúng bản sắc WordNest (*Luyện Đề Thực Chiến, Từ Vựng FSRS & Gia Sư AI Cô My* — xóa sạch chữ "DOL").
  3. Rà soát đồng bộ hệ biến màu kem–nâu gỗ ở cả Chế độ Sáng & Chế độ Tối để không bị lẫn nút màu lạ.
- **Nghiệm thu:** Mở tài khoản trắng hoàn toàn thấy 0 từ giả, 0 tiến độ ảo, tiêu đề tab trình duyệt chuẩn thương hiệu WordNest.

#### Đợt 2 — Tái Cấu Trúc Điều Hướng (10 → 5 Mục) & Trung Tâm Từ Vựng Hợp Nhất
- **Việc cần làm:**
  1. Thu gọn thanh bên trái ([`AppShell.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/AppShell.tsx)) từ 10 mục xuống đúng **5 mục**: **`Hôm nay`** · **`Từ vựng`** · **`Luyện đề`** · **`Nghe video`** · **`Tiến độ`**.
  2. Xây dựng **Trung tâm Từ vựng (`VocabHubView`)** gồm 4 thẻ con gọn gàng: *Ôn hôm nay (FSRS)* · *Kho bộ từ sẵn* · *Sổ từ của tôi* · *Luyện nhanh (Trắc nghiệm / Chính tả / Trò chơi)*. Đưa nút *Thêm từ mới* vào góc phải của Sổ từ.
  3. Chuẩn hóa thanh điều hướng dưới đáy cho điện thoại (5 biểu tượng vừa ngón cái, không bị che bởi thanh vuốt iPhone).
- **Nghiệm thu:** Cả máy tính và điện thoại chỉ còn đúng 5 mục chính thoáng mắt; mọi tính năng cũ (Flashcard, Quiz, Chính tả, Trò chơi, Sổ từ, Thêm từ) đều truy cập trong 1–2 chạm không bị mất chức năng nào.

#### Đợt 3 — Bài Kiểm Tra Đầu Vào Nhanh 3 Phút & Onboarding Cá Nhân Hóa
- **Việc cần làm:**
  1. Xây dựng **Bài kiểm tra đầu vào 10 câu (~3 phút)** tích hợp ngay trong [`OnboardingWizard.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/OnboardingWizard.tsx): 3 câu nghe ngắn thực tế + 4 câu từ vựng phân tầng + 3 câu ngữ pháp bẫy điển hình.
  2. Tự động tính điểm & ước lượng trình độ đầu vào (`Mất gốc A1–A2`, `TOEIC ~400`, `TOEIC ~550`, `TOEIC ~700+`, `IELTS 5.5–7.0+`) kèm giải thích ngắn dễ hiểu.
  3. Cho phép chọn linh hoạt: **"Làm test nhanh 3 phút"** hoặc **"Chọn thẳng mục tiêu của tôi"**, cùng chọn quỹ thời gian rảnh mỗi ngày (`15 phút` · `30 phút` · `45 phút`).
- **Nghiệm thu:** Tạo tài khoản mới, thử làm đúng 2/10 câu và làm đúng 9/10 câu → hệ thống gợi ý đúng 2 lộ trình & bộ từ khác nhau tương ứng.

#### Đợt 4 — Hướng Dẫn Chỉ Tay Tại Chỗ (Spotlight Tour) & Checklist "5 Bước Khởi Đầu"
- **Việc cần làm:**
  1. Xây thành phần **Hướng dẫn nổi chỉ tay (`GuidedTourOverlay`)** nhẹ, mượt 60fps: làm tối nền, chiếu sáng đúng khu vực cần bấm kèm chú thích 2 dòng dễ hiểu (áp dụng cho lần đầu mở *Hôm nay*, *Từ vựng*, *Phòng Luyện đề*, *Nghe video*; có nút *Bỏ qua* & tự né mép trên điện thoại).
  2. Gắn nút **`? Hướng dẫn nhanh`** tinh gọn ở góc trên ứng dụng để học viên mở lại mẹo dùng hoặc chạy lại tour bất cứ lúc nào.
  3. Thêm thẻ **"5 bước làm quen WordNest"** ngay trên Trang chủ cho người mới (tự động tích xanh từng bước khi người dùng thao tác thật và tự đóng gọn khi hoàn thành 5/5).
- **Nghiệm thu:** Mở chế độ người mới thấy hướng dẫn chỉ tay rõ ràng không bị tràn màn hình điện thoại; làm thử các bước thấy checklist tự cập nhật xanh.

#### Đợt 5 — Động Cơ Lộ Trình 30/60/90 Ngày & Bàn Học "Nhiệm Vụ Hôm Nay"
- **Việc cần làm:**
  1. Thiết kế 5 bộ Lộ trình chuẩn lưu tại `src/lib/study-roadmaps.ts` (chia chi tiết từng Tuần & Chặng):
     - *Lấy lại gốc & Giao tiếp cơ bản* (4 tuần)
     - *TOEIC Nền tảng 350 → 550+* (6 tuần)
     - *TOEIC Tăng tốc 550 → 750+* (8 tuần)
     - *TOEIC Bứt phá 750 → 900+* (8 tuần)
     - *IELTS Academic 5.0 → 6.5+* (8 tuần)
  2. Nâng cấp [`HomeView.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/HomeView.tsx) thành **Bàn Học Hôm Nay**: nổi bật ngay **3 nhiệm vụ nhỏ mỗi ngày** (*1. Ôn/học từ vựng tuần này → 2. Luyện câu/đề đúng trọng tâm → 3. Nghe phản xạ hoặc chữa lỗi sai*), bấm 1 chạm nhảy đúng bài.
  3. Xây **Bản đồ Lộ trình Bậc thang** (thay cho sơ đồ XMind khó xem trên điện thoại): hiển thị trực quan *Đã qua · Đang học · Sắp tới* kèm % hoàn thành và nút *"Đổi lộ trình"*.
  4. Bổ sung tính năng **Cứu chuỗi ngày học (`Streak Freeze`)**: tặng 1 khiên bảo vệ mỗi tuần nếu học viên bận đột xuất 1 ngày.
- **Nghiệm thu:** Chọn lộ trình TOEIC 550+, hoàn thành lần lượt 3 nhiệm vụ trong ngày → thanh tiến độ nhảy 100%, hiển thị chúc mừng và tự mở bài cho ngày tiếp theo.

---

### CHƯƠNG 2: KHO 2.000+ TỪ VỰNG SẴN, NGHE VIDEO & NÓI/VIẾT (ĐỢT 6 – 10)

#### Đợt 6 — Giao Diện Kho Bộ Từ Sẵn (`VocabDeckLibrary`) & 600 Từ Mất Gốc / Giao Tiếp
- **Việc cần làm:**
  1. Xây giao diện **Kho Bộ Từ Vựng Sẵn** ngay trong tab `Từ vựng`: lọc theo Mục tiêu / Trình độ, xem trước danh sách từ + bấm loa nghe phát âm từng từ + nút **"Thêm vào sổ ôn FSRS"** (tự tạo thư mục, tự loại từ trùng, tự chia lịch học 10–15 từ mới/ngày tránh quá tải).
  2. Biên soạn và nạp tĩnh **600 từ Giao tiếp & Mất gốc (A1–B1)** chia thành 12 bộ × 50 từ (*Đời sống hằng ngày, Ăn uống, Du lịch, Công việc cơ bản, Gia đình & Bạn bè, Cảm xúc & Tính cách, Mua sắm, Sức khỏe, Công nghệ, Thời gian & Lịch trình, Giao thông, Cụm giao tiếp tự nhiên*) — đầy đủ IPA, loại từ, nghĩa tiếng Việt sát ngữ cảnh và câu ví dụ.
- **Nghiệm thu:** Duyệt mượt 12 bộ (600 từ), nghe phát âm tốt, bấm nạp 1 bộ thấy tạo thư mục & vào lật thẻ FSRS được ngay.

#### Đợt 7 — Nạp 700 Từ TOEIC Cốt Lõi & 300 Cụm Động Từ / Collocations Hay Bẫy
- **Việc cần làm:**
  1. Biên soạn **700 từ TOEIC cốt lõi** chia theo 4 mức điểm (`450–550`, `600–700`, `750–850`, `850–990`) và 7 chủ đề thi nhiều nhất (*Văn phòng, Nhân sự, Hợp đồng–Pháp lý, Tài chính–Ngân hàng, Vận chuyển–Kho vận, Nhà hàng–Khách sạn, Xây dựng–Sản xuất*).
  2. Biên soạn **300 Cụm Động Từ & Collocations hay bẫy** (6 bộ × 50 cụm xuất hiện dày đặc trong Part 5–6 TOEIC và bài nghe).
  3. Áp dụng kỹ thuật **tải dữ liệu theo từng bộ (lazy-load JSON)** để kho từ vựng lớn không làm tăng dung lượng tải trang ban đầu.
- **Nghiệm thu:** Chọn lọc "TOEIC" hoặc "Cụm động từ" trong Kho Từ Sẵn thấy đủ 1.000 từ/cụm mới, tốc độ mở trang không hề chậm đi.

#### Đợt 8 — Nạp 400 Từ IELTS Academic & Nối Mạch Lộ Trình ⇄ Từ Vựng ⇄ Đề Thi
- **Việc cần làm:**
  1. Biên soạn **400 từ IELTS Academic ăn điểm cao (Band 6.0–8.5)** chia thành 8 bộ × 50 từ (*Giáo dục, Môi trường, Đô thị hóa, Công nghệ & AI, Y tế & Đời sống, Kinh tế–Xã hội, Văn hóa–Truyền thông, Từ nối & Cụm lập luận Writing/Speaking*). Tổng kho từ vựng sẵn đạt **2.000+ từ chuẩn hóa**.
  2. Nối mạch 2 chiều tự động:
     - Từng Tuần trong **Lộ trình (Đợt 5)** gắn trực tiếp đúng Bộ từ vựng cần học của tuần đó.
     - Trong bảng **Ôn nhanh trước khi thi (`ExamWarmupModal`)**, tự hiển thị nhãn *"Đã có trong Sổ từ"* hoặc *"Đã thuộc"* cho những từ học viên đã ôn trước đó.
- **Nghiệm thu:** Vào bất kỳ tuần nào của 5 lộ trình đều có nút 1 chạm nạp đúng bộ từ tuần đó; tổng kho vượt 2.000 từ tìm kiếm mượt.

#### Đợt 9 — Tái Cấu Trúc Kho Nghe Video Theo Lộ Trình & Hoàn Thiện Shadowing
- **Việc cần làm:**
  1. Dọn bỏ các bộ lọc kiểu YouTube giải trí gây phân tâm trong [`DictationView.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/DictationView.tsx) (*tỷ view, viral, MrBeast...*), thay bằng 3 bộ lọc chuẩn học tập: **Trình độ** (`A2 Mất gốc` · `B1–B2 Trung cấp` · `C1 Học thuật`), **Thời lượng** (`Ngắn 3–5p` · `Vừa 5–10p` · `Dài >10p`), và **Chủ đề**.
  2. Đưa mục **"Gợi ý cho lộ trình của bạn"** lên đầu danh sách bài nghe; kiểm tra lại toàn bộ đường dẫn bài mẫu đảm bảo 100% phát ổn định.
  3. Làm mịn luồng **Lưu từ 1 chạm khi đang nghe chép** → tự đồng bộ FSRS & tự đánh dấu hoàn thành **Nhiệm vụ Nghe hôm nay** trên Trang chủ.
  4. Tinh chỉnh **Luyện Nói Nhại (`ShadowingPanel.tsx`)**: nhịp *Nghe mẫu → Nói theo → Gạch màu từ nói thiếu/chưa chuẩn* hiển thị thoáng, dễ bấm trên điện thoại.
- **Nghiệm thu:** Lọc bài `Ngắn 3–5 phút`, nghe chép 5 câu + thử nói nhại 2 câu → không giật lag, nhiệm vụ Trang chủ tự cập nhật xanh.

#### Đợt 10 — Nâng Cấp Phòng Luyện Speaking & Writing (24 Đề Thực Chiến & Chấm 4 Tiêu Chí)
- **Việc cần làm:**
  1. Mở rộng [`SpeakingWritingStudio.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/exam/SpeakingWritingStudio.tsx) từ 7 đề lên **24 đề chuẩn thi**:
     - **12 đề IELTS Speaking** (Part 1, Part 2 Cue Card, Part 3 Discussion đủ chủ đề mới nhất).
     - **12 đề IELTS Writing** (Task 1 biểu đồ/quy trình & Task 2 đủ 4 dạng bài thi).
  2. Mỗi đề bổ sung sẵn: **Dàn ý gợi ý (Outline)**, **8–10 cụm từ Band 7.5+** (bấm lưu 1 chạm vào FSRS) và **Bài mẫu tham khảo (ẩn mặc định)**.
  3. Chuẩn hóa bảng kết quả chấm **4 tiêu chí chính thức** kèm hiển thị sửa từng câu (*lỗi sai gạch đỏ → câu nâng cấp màu xanh*) và nhận xét giọng nói/văn bản của Cô My.
  4. Lưu **Lịch sử các bài Speaking/Writing đã chấm** để học viên đối chiếu điểm Band tăng dần qua các tuần.
- **Nghiệm thu:** Làm thử 1 bài Writing & 1 bài Speaking, nhận đủ bảng 4 tiêu chí + câu nâng cấp, bấm xem lại bài cũ trong mục Lịch sử.

---

### CHƯƠNG 3: KHO ĐỀ THỰC CHIẾN ĐỘC QUYỀN WORDNEST & PHÒNG THI 10/10 (ĐỢT 11 – 17)

#### Đợt 11 — Phòng Thi Chống Mất Bài · Tối Ưu Audio Di Động (iOS/Android) · Nút Báo Lỗi Câu Hỏi
- **Việc cần làm:**
  1. Xây cơ chế **Tự lưu nháp bài thi theo từng cú bấm chọn đáp án**: nếu học viên lỡ tắt trình duyệt, rớt mạng hoặc chuyển trang khi đang làm dở câu 45, mở lại đề sẽ hiện hộp *"Tiếp tục từ câu 45 (còn XX phút)"* hoặc *"Làm lại từ đầu"*.
  2. Tối ưu triệt để trình phát Audio phòng thi & giọng Cô My trên **iPhone (iOS Safari) và Android Chrome**: tự mở khóa âm thanh ngay thao tác chạm đầu tiên, bổ sung nút chỉnh tốc độ phát (`0.8x` · `1.0x` · `1.2x`), chống tình trạng 2 âm thanh phát chồng lên nhau.
  3. Hoàn thiện khung **Chữa bài 2 tầng** dưới mỗi câu (hiện ngay lời giải tĩnh 0đ API → nút *"Hỏi sâu thêm Cô My"* chỉ gọi AI khi học viên thực sự muốn hỏi thêm) và thêm nút nhỏ **"Báo lỗi câu hỏi"** ở góc mỗi câu.
- **Nghiệm thu:** Làm dở 10 câu rồi bấm F5 tải lại trang → bài làm được giữ nguyên 100%; kiểm tra nút chỉnh tốc độ nghe & nút báo lỗi câu hoạt động mượt.

#### Đợt 12 — Full 200/200 Lời Giải Tĩnh Tiếng Việt Cho Bộ `WordNest TOEIC 450–550 · Bộ 1`
- **Việc cần làm:**
  1. Biên soạn và nạp tĩnh **100% lời giải chi tiết Tiếng Việt cho 100 câu Listening (`toeic-ai-450-t1-lc`) và 100 câu Reading (`toeic-ai-450-t1-rc`)**: mỗi câu gồm *Đáp án đúng · Dịch nghĩa ngắn · Câu chứng cứ trong bài · Cảnh báo bẫy* — xem tức thì không tốn 1 đồng API.
  2. Rà soát lại toàn bộ đề `450–550`, 6 ảnh Part 1, Audio MP3, Transcript mốc giây và bảng Ôn nhanh từ vựng đảm bảo chất lượng phễu miễn phí đạt 10/10.
- **Nghiệm thu:** Nộp bài LC & RC của bộ `450–550`, bấm ngẫu nhiên bất kỳ câu nào từ 1–200 đều hiện lời giải tiếng Việt sắc nét ngay lập tức.

#### Đợt 13 — Biên Soạn Trọn Gói Bộ `WordNest TOEIC 600–700 · Bộ 1` (200 Câu Chuẩn Trung Cấp)
- **Việc cần làm:**
  1. Soạn đầy đủ 2 file LaTeX chuẩn sạch (`LC 100 câu · 45p` + `RC 100 câu · 75p`) đúng độ khó B1–B1+: bẫy đồng âm Part 2, ý định người nói Part 3–4, chèn câu Part 6, liên kết 2 đoạn văn Part 7.
  2. Tạo **6 ảnh chụp thực tế Part 1** + **Ảnh bìa sách thương hiệu WordNest** (sạch bản quyền, không gắn chữ AI).
  3. Tạo file **Audio MP3 liền mạch 4 giọng (Mỹ/Anh/Úc/Canada)** tốc độ chuẩn `+0%` + **Transcript JSON chuẩn từng giây**.
  4. Nạp đủ **200/200 lời giải tĩnh tiếng Việt** + dữ liệu **Ôn nhanh từ vựng & bẫy** + xuất bản PDF gửi bạn duyệt.
- **Nghiệm thu:** Nghe thử Audio 4 giọng rõ mượt, soi 6 ảnh Part 1, nộp bài kiểm tra đủ 200 lời giải tĩnh & gắn đúng Chặng 2 Lộ trình.

#### Đợt 14 — Biên Soạn Trọn Gói Bộ `WordNest TOEIC 750–850 · Bộ 1` (200 Câu Chuẩn Khá–Giỏi)
- **Việc cần làm:**
  1. Soạn trọn bộ 200 câu chuẩn B2 (`LC 100` + `RC 100`): tăng cường câu hỏi hàm ý (*implied meaning*), biểu đồ/lịch trình kết hợp Part 3–4, paraphrase đa tầng và bài đọc đa đoạn Part 7.
  2. Tạo **6 ảnh thực tế Part 1** + **Ảnh bìa thương hiệu WordNest**.
  3. Tạo **Audio MP3 liền mạch 4 giọng** tốc độ `+3%` sát thi thật + **Transcript JSON mốc từng giây**.
  4. Nạp đủ **200/200 lời giải tĩnh tiếng Việt** + **Ôn nhanh từ vựng & bẫy** + xuất bản PDF duyệt.
- **Nghiệm thu:** Đề hiện đầy đủ khi lọc `750–850`, khớp đúng Chặng 3 Lộ trình, 0 lỗi hiển thị hay thiếu đáp án.

#### Đợt 15 — Biên Soạn Trọn Gói Bộ `WordNest TOEIC 850–990 · Bộ 1` (200 Câu Chuyên Sâu)
- **Việc cần làm:**
  1. Soạn trọn bộ 200 câu chuẩn C1 (`LC 100` + `RC 100`): từ vựng thương mại–tài chính nâng cao, suy luận chéo 3 đoạn văn (*Triple Passages*), bẫy ngữ pháp nâng cao Part 5–6.
  2. Tạo **6 ảnh thực tế Part 1** + **Ảnh bìa thương hiệu WordNest**.
  3. Tạo **Audio MP3 4 giọng tốc độ nhanh tự nhiên (+6%)** + **Transcript mốc từng giây**.
  4. Nạp đủ **200/200 lời giải tĩnh tiếng Việt** + **Ôn nhanh từ vựng & bẫy** + xuất bản PDF duyệt.
- **Nghiệm thu:** Hoàn tất trọn vẹn 4 nấc thang TOEIC độc quyền (**800 câu hỏi + 800 lời giải tĩnh + 24 ảnh Part 1 + 4 bộ Audio 4 giọng**).

#### Đợt 16 — Chốt Chiến Lược TOEIC-First (Ẩn IELTS Đợt 1) & Biên Soạn Bộ `WordNest TOEIC 600–700 · Bộ 2` (Full 200 Câu)
> **Cập nhật phạm vi từ Chủ dự án (26/12/2026):** Tạm gác phát triển phần IELTS sang đợt phát hành mở rộng sau (Wave 2); tập trung hoàn thiện **100% sản phẩm TOEIC** trọn vẹn và không còn điểm cụt IELTS ở bản ra mắt v3.0.
- **Việc cần làm:**
  1. **Khóa cờ tính năng `SHOW_IELTS_TRACK = false` (bật lại sau 1 dòng):** Ẩn sạch bộ lọc IELTS rỗng, nút Luyện Nói/Viết IELTS & chọn mục tiêu IELTS trong Onboarding/Lộ trình để toàn bộ trải nghiệm v3.0 tập trung 100% vào TOEIC mượt mà, không còn màn hình trống.
  2. **Biên soạn trọn gói Bộ `WordNest TOEIC 600–700 · Bộ 2` (200 câu mới hoàn toàn, phân khúc đông người thi nhất Việt Nam):**
     - **LC 100 câu · 45 phút:** 6 ảnh chụp thực tế Part 1, 25 câu Part 2 bẫy đồng âm & gián tiếp, 13 hội thoại Part 3 (có hội thoại 3 người, câu hàm ý & 3 biểu đồ/sơ đồ), 10 bài nói Part 4 (2 bảng lịch/phiếu ưu đãi), Audio MP3 4 giọng Mỹ·Anh·Úc·Canada (`+0%`) + Transcript mốc từng giây.
     - **RC 100 câu · 75 phút:** 30 câu Part 5 kèm đủ 30 công thức ngữ pháp, 4 đoạn Part 6, 10 Single + 2 Double + 3 Triple Passages Part 7 đối chiếu chéo.
  3. Nạp đủ **200/200 lời giải tĩnh tiếng Việt (0đ API)** + **Ôn nhanh 28 từ vựng & 6 bẫy đề** + Ảnh bìa `Edition II` + nối thẳng vào Lộ trình TOEIC 750+. Tổng kho ra mắt đạt tròn **5 Bộ TOEIC Độc Quyền = 1.000 câu hỏi + 1.000 lời giải tĩnh + 30 ảnh Part 1 + 5 bộ Audio 4 giọng**.
- **Nghiệm thu:** Toàn giao diện Luyện đề & Lộ trình tập trung gọn gàng 100% vào TOEIC (5 thẻ sách đầy đặn, 0 bộ lọc IELTS rỗng); làm LC & RC Bộ 2 chấm tự động chuẩn xác, xem đủ 200 lời giải 0đ API.

#### Đợt 17 — Mở Rộng Ngân Hàng "Đi Chợ Tự Lắp Đề" Lên 300+ Câu & Chế Độ Ôn Lỗi Sai
- **Việc cần làm:**
  1. Mở rộng [`custom-question-bank.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/lib/custom-question-bank.ts) lên **300+ câu chất lượng cao**: phủ đều **6 chủ đề từ vựng** (50 câu/chủ đề) × **5 dạng ngữ pháp** × **4 trình độ**, bổ sung cả dạng **Part 6 đoạn văn ngắn** và **Mini-Listening**.
  2. Nâng cấp thuật toán lắp đề thông minh: ưu tiên câu chưa từng làm & câu từng làm sai (chấm dứt cảnh làm 2 lượt là trùng câu).
  3. Thêm nút **"Luyện lại toàn bộ câu hay sai của tôi"** 1 chạm để gom các lỗi trong Sổ lỗi sai thành 1 bài kiểm tra củng cố tức thì.
- **Nghiệm thu:** Lắp đề 5 lần liên tiếp cùng 1 chủ đề không bị trùng câu cũ; bấm luyện lại câu sai tạo ngay đề cá nhân hóa.

---

### CHƯƠNG 4: PHÂN TÍCH THÔNG MINH, CÔ MY HOÀN HẢO & ĐỘ BỀN ỨNG DỤNG (ĐỢT 18 – 20)

#### Đợt 18 — Báo Cáo Điểm Yếu 7 Part · Dự Báo Điểm Thi · Thẻ Chứng Nhận Khoe Kết Quả
- **Việc cần làm:**
  1. Nâng cấp [`ProgressView.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/ProgressView.tsx) thêm **Biểu đồ phân tích tỷ lệ đúng theo 7 Part TOEIC & kỹ năng IELTS**: tô nổi rõ Part đang yếu nhất kèm nút **"Luyện ngay Part này"** nhảy thẳng tới bài tập mục tiêu.
  2. Thêm **Biểu đồ dự báo điểm thi** theo thời gian (so sánh điểm ước tính hiện tại với điểm mục tiêu của lộ trình).
  3. Xây tính năng **Thẻ Chứng Nhận Kết Quả Đẹp (`ShareableResultCard`)**: sau khi nộp đề hoặc hoàn thành chặng lộ trình, học viên bấm 1 nút là xuất ra ảnh chứng nhận sang trọng mang logo WordNest (khổ vuông & khổ Story điện thoại) để đăng khoe lên Facebook/TikTok.
- **Nghiệm thu:** Nộp 1 đề mẫu → vào mục `Tiến độ` thấy biểu đồ 7 Part chính xác; bấm tải ảnh Thẻ Thành Tích thấy ảnh sắc nét, không cắt chữ.

#### Đợt 19 — Tối Ưu Gia Sư 1-1 Cô My & Hệ Thống Giọng Nói Dự Phòng Không Gián Đoạn
- **Việc cần làm:**
  1. Tối ưu tốc độ phản hồi đầu tiên (TTFT) cho [`exam-tutor/route.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/exam-tutor/route.ts) & [`tutor-tts/route.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/api/tutor-tts/route.ts).
  2. Củng cố cơ chế tự động chuyển mượt giọng **Aoede → Hoài My/Ava** trong vòng dưới 1 giây nếu dịch vụ giọng cao cấp chậm/lỗi mạng hoặc hết hạn mức tháng — học viên không bao giờ thấy thông báo lỗi đỏ khó hiểu.
  3. Bổ sung **Gợi ý câu hỏi nhanh theo đúng ngữ cảnh Part đang làm** (VD: ở Part 2 gợi ý *"Câu này có bẫy đồng âm gì không Cô?"*, ở Part 7 gợi ý *"Dịch nhanh đoạn chứng cứ giúp em"*).
- **Nghiệm thu:** Test live hỏi Cô My 5 lượt liên tiếp trên nhiều dạng câu (Listening, Reading, Đi chợ): trả lời ngắn gọn đúng trọng tâm, không lặp bài giải cũ, âm thanh mượt 100%.

#### Đợt 20 — Chống Mất Dữ Liệu Khi Rớt Mạng & Màn Hình Hồ Sơ Cá Nhân Học Viên
- **Việc cần làm:**
  1. Xây cơ chế **Bền bỉ khi mạng yếu/mất mạng (Offline-First Resilience)**: hiện dải thông báo nhỏ lịch sự khi mất Wi-Fi/4G, vẫn cho ôn thẻ từ & làm tiếp bài đang mở, tự động đẩy đồng bộ lên đám mây ngay khi có mạng trở lại mà không ghi đè mất dữ liệu.
  2. Xây dựng màn hình **Tài khoản & Cài đặt cá nhân** gọn gàng (mở bằng cách bấm vào tên/ảnh đại diện ở góc thanh điều hướng):
     - Xem thông tin gói đang dùng & ngày hết hạn + số lượt Cô My còn lại trong tháng.
     - Tự đổi tên hiển thị & tự đổi mật khẩu.
     - Xem danh sách tối đa 2 thiết bị đang đăng nhập (có nút *"Đăng xuất thiết bị kia"*).
     - Tùy chỉnh nhắc mục tiêu hằng ngày & chuyển chế độ Sáng/Tối.
- **Nghiệm thu:** Ngắt thử mạng trình duyệt khi đang ôn thẻ/làm bài → thấy dải báo ngoại tuyến, bật mạng lại thấy tự đồng bộ thành công; mở Hồ sơ cá nhân thao tác đổi tên/xem thiết bị mượt.

---

### CHƯƠNG 5: ĐA TÀI KHOẢN THƯƠNG MẠI, THANH TOÁN PAYOS & QUẢN TRỊ DOANH THU (ĐỢT 21 – 26)

> *Lưu ý: Bắt đầu từ Đợt 21–25, tôi sẽ hướng dẫn bạn bấm từng nút cụ thể để tạo các tài khoản đứng tên bạn (Cloudflare, Resend, Google OAuth, PayOS) và dán mã kết nối.*

#### Đợt 21 — Nâng Cấp Cơ Sở Dữ Liệu Cloudflare D1 (8 Bảng Thương Mại)
- **Việc cần làm:**
  1. Mở rộng [`cloudflare/d1-worker/schema.sql`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/cloudflare/d1-worker/schema.sql) và Worker API bổ sung đủ 8 bảng vận hành chuẩn thương mại: `email_otps`, `user_devices`, `subscriptions`, `orders`, `coupons`, `quota_counters`, `question_feedback`, `waitlist`.
  2. Bổ sung trường `email`, `google_sub`, `plan_tier`, `plan_expires_at` vào bảng `users` theo chuẩn nâng cấp an toàn không làm mất dữ liệu cũ.
  3. Kiểm tra tự động khả năng cách ly dữ liệu tuyệt đối giữa hàng ngàn tài khoản học viên độc lập.
- **Nghiệm thu:** Chạy nâng cấp schema sạch sẽ 0 lỗi; bộ kiểm thử tự động xác nhận lưu/đọc độc lập giữa nhiều tài khoản 100% chính xác.

#### Đợt 22 — Luồng Tự Đăng Ký Email OTP · Đăng Nhập Google 1 Chạm · Quên Mật Khẩu
- **Việc cần làm:**
  1. Nâng cấp [`LoginGate.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/LoginGate.tsx) gỡ khóa *Invite-only*, mở đầy đủ 3 tab gọn đẹp: **Đăng nhập** · **Tạo tài khoản miễn phí** · **Quên mật khẩu**.
  2. Tích hợp gửi **Email mã OTP 6 số** qua **Resend** (miễn phí 3.000 thư/tháng) với mẫu email tiếng Việt trình bày chuyên nghiệp mang thương hiệu WordNest.
  3. Tích hợp nút **Đăng nhập nhanh bằng Google** (1 chạm trên cả Web máy tính & điện thoại).
  4. Hoàn thiện quy trình tự đặt lại mật khẩu qua mã xác thực email (tự động hủy toàn bộ phiên đăng nhập cũ ngay khi đổi mật khẩu).
- **Nghiệm thu:** Dùng 2 email thật khác nhau tự đăng ký mới, nhận mã 6 số trong hộp thư, đăng nhập Google 1 chạm và thử luồng Quên mật khẩu thành công 100%.

#### Đợt 23 — Động Cơ Phân Quyền 4 Gói · Chống Share 2 Thiết Bị · Chống Spam API
- **Việc cần làm:**
  1. Cài đặt **Động cơ phân quyền 4 gói** đồng bộ ở cả Máy chủ lẫn Giao diện (100% ngôn ngữ đời thường):
     - **`Trải Nghiệm` (0đ):** 2 bộ đề mẫu (TOEIC 450–550 + IELTS Bộ 1), mở lời giải tĩnh 15 câu đầu (từ câu 16 làm mờ + mời nâng cấp tinh tế), 3 lượt Cô My/ngày, tối đa 100 từ FSRS & 5 bài Nghe video.
     - **`Tự Học` (149k/năm · Founders 119k):** Mở 100% kho Đề Thực Chiến + 100% lời giải 200/200 câu + 100% Kho 2.000+ từ vựng + không giới hạn FSRS/YouTube/Game + hỗ trợ gắn khóa Gemini cá nhân.
     - **`Gia Sư Pro` (59k/th · 149k/3th · Founders 49k):** Toàn bộ quyền lợi Tự Học + không cần cài khóa + **600 lượt Cô My/tháng** + **15 lượt chấm Speaking/Writing/tháng** + Báo cáo 7 Part & Đi chợ không giới hạn.
     - **`Lớp Học / CLB` (39k/HV/tháng):** Full quyền lợi Gia Sư Pro + chứng nhận gắn tên CLB.
  2. Bật cơ chế **Giới hạn tối đa 2 thiết bị đăng nhập đồng thời** (máy thứ 3 đăng nhập tự động thoát máy thứ 1 kèm thông báo rõ ràng).
  3. Bật lớp **Chống spam (Rate Limiting)** bảo vệ các cổng đăng ký, gửi OTP và gọi AI khỏi bị tấn công đốt quỹ.
- **Nghiệm thu:** Kiểm tra thực tế bằng tài khoản `Trải Nghiệm`, `Tự Học` và `Gia Sư Pro`: mỗi gói mở đúng quyền lợi; đăng nhập thử máy 3 thấy máy 1 tự thoát.

#### Đợt 24 — Bộ Bảo Vệ Quỹ API AI & Hướng Dẫn Gắn Khóa Cá Nhân Trong 60 Giây
- **Việc cần làm:**
  1. Triển khai **Bộ đếm quota Cô My & Speaking/Writing theo ngày/tháng** lưu trên D1 (`quota_counters`) kèm tự động xoay chuyển giọng:
     - Lượt `1 → 200` (gói Pro): độc quyền giọng **Aoede** siêu tự nhiên.
     - Lượt `201 → 600` (gói Pro): tự chuyển mượt sang giọng **Hoài My 0đ** để bảo đảm biên lợi nhuận luôn dương.
     - Khi hết 600 lượt: gợi ý nhẹ nhàng học viên cắm tạm khóa Gemini miễn phí để không bao giờ bị khóa chết giữa chừng.
  2. Xây dựng **Hướng dẫn gắn khóa Gemini cá nhân 60 giây** trực quan (có từng bước ảnh/minh họa dễ hiểu + nút **"Kiểm tra khóa ngay"** báo đèn xanh/đỏ ngay tức thì cho học viên gói Tự Học).
- **Nghiệm thu:** Giả lập vượt mốc 200 lượt và 600 lượt Pro thấy hệ thống tự chuyển mượt đúng kịch bản; thử dán khóa đúng/sai vào nút kiểm tra thấy báo xanh/đỏ chính xác.

#### Đợt 25 — Cổng Thanh Toán VietQR Tự Động PayOS · Mã Giảm Giá · Mã Kích Hoạt CLB
- **Việc cần làm:**
  1. Xây giao diện **Nâng cấp & Thanh toán VietQR** trực tiếp trong App và nối thẳng từ trang [`/bang-gia`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/bang-gia/page.tsx): chọn gói → nhập **Mã giảm giá** → sinh mã QR ngân hàng động kèm số tiền & nội dung chuyển khoản chuẩn.
  2. Tích hợp đầy đủ **PayOS API & Webhook**:
     - Xác thực chữ ký bảo mật chặt chẽ từ PayOS.
     - **Chống cộng dồn 2 lần** nếu tín hiệu báo về trùng lặp.
     - Tự động mở gói sau **5 giây**, cập nhật hạn dùng và gửi **Email biên lai thanh toán** qua Resend.
     - Tác vụ **đối soát tự động mỗi 5 phút** để cứu đơn nếu mạng ngân hàng nghẽn tạm thời.
  3. Xây hệ thống **Nhập Mã Kích Hoạt (Redeem Code)** cho gói Lớp Học / CLB đại học.
- **Nghiệm thu:** Bạn tự quét chuyển khoản thật **2.000đ** qua app ngân hàng → sau ~5 giây tài khoản tự lên Pro, nhận email biên lai và thử nhập 1 mã CLB kích hoạt thành công.

#### Đợt 26 — Cổng Quản Trị Doanh Thu Toàn Diện (`AdminPortalShell`)
- **Việc cần làm:**
  1. Nâng cấp [`AdminPortalShell.tsx`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/components/AdminPortalShell.tsx) với bộ công cụ vận hành thương mại tiếng Việt đời thường:
     - **Bảng Doanh Thu & Đơn Hàng:** Doanh thu ngày/tuần/tháng, bộ lọc đơn PayOS, và nút **Bật/Gia hạn gói tay 1 chạm** cho trường hợp khách chuyển khoản nhầm nội dung.
     - **Quản Lý Khuyến Mãi & CLB:** Tạo mã giảm giá (`FOUNDER300`, giảm % hoặc VNĐ, giới hạn số suất) và xuất nhanh danh sách 20–100 mã kích hoạt gửi cho Ban Chủ Nhiệm CLB.
     - **Bảng Giám Sát Quỹ AI:** Biểu đồ số lượt hỏi Cô My & ước tính chi phí API hằng ngày để luôn chủ động kiểm soát lãi ròng.
     - **Hòm Thư Báo Lỗi Câu Hỏi & Danh Sách Chờ (Waitlist):** Xem các câu hỏi học viên báo lỗi (xếp theo số lượt báo) và xuất danh sách email Waitlist để gửi thông báo mở bán.
- **Nghiệm thu:** Mở Cổng Admin thấy hiển thị ngay đơn test 2.000đ vừa thanh toán, tạo được mã giảm giá mới, xuất được 10 mã CLB và thấy báo lỗi câu hỏi gửi từ tài khoản học viên.

---

### CHƯƠNG 6: KIỂM ĐỊNH 3 LỚP, PHÁP LÝ, HẠ TẦNG THẬT & PHÁT HÀNH v3.0 (ĐỢT 27 – 30)

#### Đợt 27 — Kiểm Định Chất Lượng Đề Thi 3 Lớp Toàn Kho (880 Câu Thực Chiến)
- **Việc cần làm:**
  1. Chạy phiên AI độc lập thực hiện **Làm Đề Mù (Blind Solving)** theo [`AI_BLIND_REVIEW_PROMPT.md`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/docs/launch-playbook/AI_BLIND_REVIEW_PROMPT.md) trên toàn bộ 5 bộ đề thực chiến (4 bộ TOEIC = 800 câu + 1 bộ IELTS = 80 câu) không nhìn đáp án trước.
  2. Kiểm tra chéo toàn bộ **24 ảnh Part 1** (đảm bảo ảnh khớp 100% mô tả đáp án đúng và không vô tình làm đúng đáp án nhiễu) và kiểm ngược toàn bộ Audio MP3 với Transcript.
  3. Viết lại triệt để 100% các câu lệch đáp án, câu gây tranh cãi hoặc bẫy mờ nhạt; chốt báo cáo kiểm định sạch 0 lỗi.
- **Nghiệm thu:** Báo cáo kiểm định mù đạt tỷ lệ khớp đáp án 100% trên cả 5 bộ đề, 0 lỗi chính tả/định dạng.

#### Đợt 28 — Hoàn Thiện Bộ Trang Bán Hàng Chuẩn Chuyển Đổi · Pháp Lý · SEO
- **Việc cần làm:**
  1. Nâng cấp trang [`/gioi-thieu`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/gioi-thieu/page.tsx), [`/bang-gia`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/bang-gia/page.tsx) và [`/huong-dan`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/src/app/huong-dan/page.tsx) cập nhật đúng con số thực tế sau 27 đợt (*2.000+ từ vựng sẵn, 5 bộ đề độc quyền, 300+ câu Tự lắp đề, Lộ trình từng ngày, 24 đề S/W, Cô My 1-1*), gắn thẳng Form **Danh sách chờ Early-Bird** và nút **Mua gói PayOS**.
  2. Xây dựng đầy đủ 3 trang pháp lý bắt buộc gắn ở chân trang:
     - `/chinh-sach-bao-mat` (Chính sách bảo mật dữ liệu người dùng)
     - `/dieu-khoan` (Điều khoản sử dụng & bản quyền nội dung)
     - `/chinh-sach-hoan-tien` (Quy định thanh toán, kích hoạt & hoàn tiền minh bạch)
  3. Tối ưu SEO kỹ thuật (`sitemap.xml`, `robots.txt`) và thiết kế ảnh xem trước **OpenGraph** đẹp chuẩn để mỗi khi bạn gửi link `wordnest.vn` lên Facebook/Zalo/TikTok đều hiện khung thẻ uy tín.
- **Nghiệm thu:** Kiểm tra toàn bộ 6 trang công khai trên máy tính & điện thoại (0 liên kết chết), test thử Form Waitlist thấy lưu ngay về Cổng Admin.

#### Đợt 29 — Đóng Gói Sạch Bản Quyền · Di Chuyển Media Lên Cloudflare R2 · Bảo Mật & Hiệu Năng
- **Việc cần làm:**
  1. Cắm cờ **`COMMERCIAL_BUILD=true`** và viết bài kiểm tra tự động xác nhận bản Web Production, gói cập nhật đề OTA và bản Desktop công khai **chứa 0% đề sách bản quyền ngoài** (không sót bất kỳ file PDF/LaTeX/ảnh bìa sách ngoài nào).
  2. Đẩy toàn bộ file Audio MP3 & ảnh đề thi độc quyền lên **Cloudflare R2 (`media.wordnest.vn`)** (miễn phí 10GB, không giới hạn băng thông tải, hỗ trợ tua nhanh HTTP Range 206, tách hoàn toàn khỏi Google Drive).
  3. Cập nhật chính sách bảo mật **CSP & Headers** trong [`next.config.ts`](file:///home/nguyendat/.gemini/antigravity/scratch/WORDNEST/next.config.ts) cho phép sạch sẽ `media.wordnest.vn`, ảnh QR PayOS, avatar Google & micro học viên.
  4. Cài đặt giám sát lỗi tự động (**Sentry Free** — báo ngay nếu có lỗi phát sinh) và đo lường lượt dùng cơ bản (**PostHog Free**), đồng thời tối ưu cài đặt **PWA** để sinh viên thêm WordNest ra màn hình chính iPhone/Android như app thật.
- **Nghiệm thu:** Kiểm tra gói đóng gói sạch 0 đề bản quyền; nghe thử Audio kéo tua trực tiếp từ `media.wordnest.vn` mượt tức thì; điểm hiệu năng tải trang cao.

#### Đợt 30 — Triển Khai Thật Lên `wordnest.vn` · Stress Test Nhiều Người Dùng · Phát Hành `WordNest v3.0.0`
- **Việc cần làm:**
  1. Đưa toàn bộ hệ thống lên tên miền thật: **`wordnest.vn`** (Trang giới thiệu/Bán hàng) & **`app.wordnest.vn`** (Ứng dụng học tập thương mại).
  2. Chạy **Diễn tập Tổng lực (Full End-to-End QA & Stress Test)**:
     - Mô phỏng hàng chục tài khoản đăng nhập, ôn từ, làm đề, nộp bài và gọi Cô My đồng thời để chắc chắn máy chủ không nghẽn.
     - Kiểm tra thực tế toàn bộ hành trình trên cả **Máy tính, iPhone Safari và Android Chrome**: vào `wordnest.vn` → đăng ký Email/Google → làm test đầu vào → học lộ trình → ôn từ → làm đề → hỏi Cô My → nâng cấp gói bằng PayOS thật → tải Thẻ Khoe Điểm → kiểm tra doanh thu trong Admin.
  3. Đóng gói song song bản cài đặt **Desktop sạch bản quyền (`WordNest v3.0.0`)** làm tùy chọn tải thêm cho người thích dùng trên máy tính.
  4. Bàn giao **Sổ Tay Vận Hành 1 Trang A4 cho Chủ Dự Án** (quy trình 5 phút mỗi sáng xem doanh thu/lỗi, mẫu trả lời khách hàng thường gặp, cách tạo mã giảm giá cho CLB đại học).
- **Nghiệm thu cuối cùng:** Toàn bộ hệ thống vận hành xanh 100% trên `wordnest.vn` & `app.wordnest.vn`, 0 lỗi — **chính thức mở bán tự tin!**

---

## Phần 6. Bảng Kiểm Chứng Độ Tự Tin Phát Hành (Sau Khi Hoàn Thành Đợt 30)

Khi hoàn tất đủ 30 đợt, bạn có thể tự tin 100% giới thiệu WordNest tới sinh viên và các CLB đại học vì sản phẩm hội tụ đủ **7 trụ cột vàng**:

1. **Dễ hiểu ngay trong 5 giây:** 5 mục gọn gàng, có bài test đầu vào 3 phút, hướng dẫn chỉ tay tại chỗ và 3 nhiệm vụ nhỏ mỗi ngày — không còn cảm giác rối rắm.
2. **Nội dung có sẵn đủ dày để xứng đáng thu phí:** **2.000+ từ vựng sẵn**, **5 bộ đề thực chiến độc quyền (880 câu)** đủ mọi trình độ, **880 lời giải tĩnh tiếng Việt**, **300+ câu Tự lắp đề**, **24 đề Speaking/Writing**, toàn bộ đã qua kiểm định 3 lớp.
3. **Sạch 100% bản quyền:** Không dính bất kỳ 1 câu hay 1 trang nào từ sách nhà xuất bản bên ngoài — an tâm quảng cáo công khai trên TikTok/Facebook và hợp tác trường đại học.
4. **Không bao giờ sợ lỗ tiền AI:** Lời giải tĩnh 0đ giải quyết 70% nhu cầu chữa bài; hệ thống tự khóa lượt & tự xoay giọng Aoede → Hoài My giữ biên lợi nhuận luôn an toàn.
5. **Thu tiền hoàn toàn tự động 24/7:** Khách tự đăng ký, tự quét QR PayOS, 5 giây sau tự mở gói, tự chống chia sẻ quá 2 thiết bị — bạn không phải thức khuya kích hoạt thủ công.
6. **Chạy mượt trên mọi máy không cần cài đặt:** Mở `app.wordnest.vn` trên điện thoại hay máy tính là học được ngay trong 0 giây, tối ưu riêng âm thanh iPhone/Android và chống mất bài khi rớt mạng.
7. **Có sẵn công cụ hỗ trợ bạn bán hàng:** Trang giới thiệu làm thử đề trực tiếp, danh sách chờ Waitlist, hệ thống mã giảm giá/mã CLB đại học, và Thẻ khoe điểm đẹp mắt giúp học viên tự giới thiệu bạn bè.

---

## Bước Tiếp Theo

Nếu bạn đã thấy bản kế hoạch **30 đợt** này đủ sâu, đủ chắc và đúng hoàn toàn mong muốn của bạn, hãy bấm **Proceed** hoặc nhắn **"Duyệt bản 30 đợt, bắt đầu Đợt 1 ngay"** — tôi sẽ bắt tay triển khai **Đợt 1** (dọn sạch dữ liệu giả, chuẩn hóa thương hiệu và trạng thái trống) rồi kiểm thử live và bàn giao ngay cho bạn nghiệm thu!
