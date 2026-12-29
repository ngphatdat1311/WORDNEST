# WordNest — Quy Chuẩn Thiết Kế Giao Diện & Mở Rộng Tính Năng (UI Design System)

> Tài liệu này quy định **bộ khung giao diện ổn định, hệ thống token, thành phần dùng chung và quy tắc thêm tính năng mới** của WordNest. Mọi phiên AI hoặc lập trình viên về sau khi bổ sung tính năng cần tuân thủ tài liệu này để sản phẩm mở rộng lâu dài mà không phải đập đi sắp xếp lại toàn bộ bố cục.

---

## 1. Nguyên Tắc Thiết Kế Cốt Lõi

1. **Hệ sinh thái học tiếng Anh, không chỉ là app luyện đề:** Người học tự do chọn **Học theo Hành trình** (`Hành trình 6 Chặng`) hoặc **Luyện đề trực tiếp** (`Kho đề chuẩn`). Từ vựng, Nghe chép, Tin nhắn, Cô My, Lớp học và Kết quả học hỗ trợ lẫn nhau theo ngữ cảnh, không bày tràn lan cùng lúc.
2. **Mỗi màn hình chỉ có 1 hành động chính nổi bật nhất:** Người mới vào phải biết ngay *mình đang ở đâu*, *nên làm gì tiếp theo*, và *tìm phần khác bằng cách nào*.
3. **Giữ bản sắc WordNest:** Tông giấy kem ấm (`#F5F0E6`), chữ nâu cà phê đậm (`#231D18`), màu nhấn nâu gỗ (`#8B6F47`), xanh lá trầm và hổ phách dịu — ấm áp, dễ đọc, không rực gắt.
4. **Phân biệt rõ 3 loại bài:**
   - **Đề chuẩn:** 12 bộ đề TOEIC sắp xếp cố định từ dễ đến khó (`450–550 → 600–700 → 750–850 → 850–990`). Có thể gắn huy hiệu `★ Phù hợp mục tiêu`, **không** tự đảo thứ tự danh sách theo từng tài khoản.
   - **Boss Chặng:** Bài vượt ải 10 câu trong Hành trình.
   - **Bài luyện ngắn:** Bài `Luyện theo chủ đề` (10–15 câu / 15 phút) hoặc bài ôn lỗi sai.
5. **Trạng thái không chỉ dựa vào màu sắc:** Mọi trạng thái đang chọn, đúng/sai, cảnh báo, bị khóa đều phải đi kèm **chữ, biểu tượng (`✓`, `✗`, ổ khóa, sao) hoặc viền**.

---

## 2. Hệ Thống Design Tokens (`src/app/globals.css`)

Toàn bộ giao diện (Học viên, Chat, Cổng Giáo viên, Cổng Admin) dùng chung **1 bộ CSS variables duy nhất** trong `src/app/globals.css`, tự động đổi theo `[data-theme="light"]` và `[data-theme="dark"]`.

### Quy tắc bắt buộc
- **Không** dùng màu Tailwind rời rạc kiểu `text-amber-700`, `bg-emerald-100`, `text-rose-600`, hay mã hex cứng trong component mới khi đã có token ngữ nghĩa.
- Chữ thường nhắm tới chuẩn tương phản **WCAG AA tối thiểu `4.5:1`** (chữ lớn/icon `>= 3:1`) trên cả Sáng và Tối.

### Bảng Token Chuẩn

| Nhóm | Token chính | Mục đích sử dụng |
|---|---|---|
| **Nền & Bề mặt** | `--bg`, `--bg2`, `--bg3`, `--card`, `--card-hover`, `--surface-subtle`, `--surface-elevated` | Nền trang (`--bg`), thẻ chính (`--card`), vùng phụ dịu (`--surface-subtle`), thẻ nổi (`--surface-elevated`) |
| **Chữ & Viền** | `--text`, `--text2`, `--text3`, `--border`, `--border2` | Chữ chính (`--text`), chữ mô tả (`--text2`), chữ phụ (`--text3` đã chỉnh đạt AA), viền chuẩn & viền nhấn |
| **Màu nhấn (CTA)** | `--accent`, `--accent-text`, `--accent-hover`, `--accent-soft`, `--accent-fg` | Nút hành động chính duy nhất trên mỗi màn hình, trạng thái đang chọn |
| **Trạng thái học** | `--green*` (thành công/đúng), `--amber*` (cảnh báo/bẫy/offline), `--red*` (lỗi/sai/nguy hiểm), `--blue*` (thông tin) | Mỗi trạng thái có đủ 4 biến: màu gốc, `*-soft` (nền), `*-border` (viền), `*-text` (chữ đạt AA cả Sáng & Tối) |
| **Bị khóa & Vô hiệu** | `--locked-bg`, `--locked-border`, `--locked-text`, `--disabled-opacity` | Chặng/đề bị khóa, nút vô hiệu hóa |
| **Hình khối & Bố cục** | `--radius-control` (`12px`), `--radius-card` (`16px`), `--radius-modal` (`24px`), `--radius-pill`, `--sidebar-w` (`256px`), `--touch-min` (`40px`) | Giữ đồng nhất bo góc, kích thước chạm Mobile và độ rộng nội dung |
| **Tầng lớp & Focus** | `--backdrop`, `--focus-ring`, `--z-nav` (`30`), `--z-sheet` (`40`), `--z-toast` (`50`), `--z-modal` (`60`), `--z-alert` (`80`) | Phủ nền modal, viền focus bàn phím `:focus-visible`, thứ tự lớp phủ không đè nhau |
| **Chuyển động** | `--duration-fast` (`150ms`), `--duration-normal` (`220ms`), `@media (prefers-reduced-motion: reduce)` | Giữ mượt 60fps và tự tắt chuyển động khi hệ thống bật giảm chuyển động |

### Class chữ & bề mặt dùng nhanh (`@layer components`)
- `.wn-heading-page`: Tiêu đề `<h1>` đầu trang (Lora serif, `24px → 28px`).
- `.wn-heading-section`: Tiêu đề `<h2>` cho từng khu vực/thẻ (`16px`).
- `.bg-warm-card` / `.wn-surface-subtle`: Bề mặt thẻ chuẩn và thẻ phụ.

---

## 3. Bộ Thành Phần Dùng Chung (`src/components/ui/`)

Import gọn từ `@/components/ui`:

| Thành phần | Biến thể chính | Khi nào dùng |
|---|---|---|
| `Button` | `primary`, `secondary`, `soft`, `ghost`, `danger` · cỡ `sm`, `md`, `lg`, `icon` | Mọi nút bấm tương tác (hỗ trợ `loading`, `leftIcon`, `rightIcon`, vùng chạm Mobile chuẩn) |
| `Badge` | `neutral`, `accent`, `success`, `warning`, `danger`, `info`, `locked` | Nhãn trạng thái (`Đề chuẩn`, `★ Phù hợp mục tiêu`, `Đúng/Sai`, `Đã khóa`) — nên kèm `icon` |
| `Card` & `SectionHeading` | `default`, `subtle`, `elevated`, `accent`, `locked` · `accentTop` | Khối nội dung, Hero, thẻ thống kê, khối bài tập |
| `PageHeader` | `eyebrow`, `title`, `subtitle`, `actions`, `bottomBorder`, `children` | Tiêu đề chuẩn thống nhất ở đầu mọi trang chính (`Hành trình`, `Từ vựng`, `Nghe chép`, `Kết quả học`, ...) |
| `PageTabs` | `mobileLayout: 'grid-mobile' \| 'scroll'` | Thanh tab gạch chân chuẩn accessible (`role="tablist"`, `aria-selected`) |
| `FilterChip` | `selected`, `showCheck`, `count` | Bộ lọc trạng thái (`Tất cả / Chưa đọc / Lớp học`), luôn có `aria-pressed` và dấu `✓` |
| `EmptyState` | `icon`, `title`, `description`, `actions`, `compact` | Trạng thái trống khi chưa có từ, chưa có tin nhắn, lọc không ra kết quả |
| `StatusBanner` & `InlineErrorState` | `info`, `success`, `warning`, `danger`, `offline` | Thông báo mất mạng, lỗi tải dữ liệu kèm nút thử lại, thông báo đồng bộ |
| `TextInput`, `SelectInput`, `FieldError` | `invalid`, `active` | Ô nhập liệu, bộ chọn dropdown, thông báo lỗi form đồng nhất Sáng/Tối |
| `ConfirmDialog` (`src/components/ConfirmDialog.tsx`) | `primary`, `warning`, `danger` | Hộp thoại xác nhận hành động quan trọng (có focus trap & `Escape`) |

---

## 4. Khung Ứng Dụng Ổn Định & Navigation Registry

Nguồn sự thật duy nhất (SSOT) cho điều hướng học viên nằm tại **`src/lib/app-navigation.ts`**:

- **Desktop (`>= 1024px`):** Thanh bên trái cố định (`w-64`), chia làm **4 nhóm ổn định** có thể thu gọn:
  1. `Học tập`: Hôm nay · Hành trình · Luyện đề
  2. `Luyện kỹ năng`: Từ vựng · Nghe chép
  3. `Kết nối`: Tin nhắn *(+ Lớp học cho Giáo viên/CLB/Admin)*
  4. `Cá nhân`: Kết quả học · Hồ sơ & Cài đặt
- **Mobile (`< 1024px`):** Thanh đáy cố định **tối đa 5 mục** (khóa trong `MAX_MOBILE_PRIMARY_TABS = 4` + mục `Thêm`):
  - **`Hôm nay · Hành trình · Luyện đề · Từ vựng · Thêm`**
  - Các mục phụ (`Nghe chép`, `Tin nhắn`, `Kết quả học`, `Hồ sơ & Cài đặt`) nằm gọn theo nhóm trong bảng trượt `Thêm` (`mobile-more-nav-sheet`). Khi đang mở mục nằm trong `Thêm`, nhãn tab 5 tự đổi thành tên mục đó (`Tin nhắn`, `Nghe chép`, `Kết quả`) để người học luôn biết mình đang ở đâu.
- **Độ rộng nội dung chuẩn (`resolveCanvasContainerClass`):**
  - `narrow` (`max-w-4xl`): Trang đọc/thống kê gọn (`Kết quả học`).
  - `standard` (`max-w-5xl`): Không gian học tập chuẩn (`Hôm nay`, `Hành trình`, `Từ vựng`).
  - `wide` (`max-w-6xl`): Không gian làm đề/nghe/game (`Luyện đề`, `Nghe chép`, `Trò chơi`).
  - `full_bleed`: Bố cục 2 cột chia đôi (`Tin nhắn` — Desktop 2 cột danh sách + hội thoại; Mobile chuyển mượt giữa danh sách ↔ phòng chat).
- **Cổng Admin & Giáo viên:** Giữ bố cục quản trị chuyên biệt (`AdminPortalShell`, `TeacherClubPortal`), nhưng bắt buộc dùng chung bảng token trong `globals.css` và các thành phần nền tảng trong `src/components/ui/`.

---

## 5. Quy Tắc Mở Rộng Tính Năng (Không Phá Vỡ Bố Cục Chính)

Khi thêm một tính năng mới vào WordNest, **KHÔNG** tự động thêm mục mới lên thanh đáy Mobile hay tạo nhóm sidebar thứ 5. Hãy phân loại trước theo bảng sau:

| Loại tính năng | Ví dụ | Vị trí đặt đúng |
|---|---|---|
| **1. Tính năng theo ngữ cảnh (Ưu tiên số 1)** | Gợi ý ngữ pháp, Lưu từ vào sổ, Hỏi Cô My, Báo lỗi câu hỏi, Chia sẻ thành tích | Đặt **ngay cạnh nội dung liên quan** (trong thẻ câu hỏi, trong modal kết quả, trong cột phải phòng thi). **Không** tạo mục menu mới. |
| **2. Chế độ con của phân hệ sẵn có (Ưu tiên số 2)** | Một kiểu ôn từ mới, một bộ đề kỹ năng mới (IELTS, Speaking/Writing), một dạng lọc mới | Thêm thành 1 tab con trong `PageTabs` của phân hệ đó (`Từ vựng`, `Luyện đề`, `Nghe chép`) hoặc 1 nút phụ trong `PageHeader.actions`. |
| **3. Phân hệ độc lập mới (Hiếm — chỉ khi có mục đích học riêng)** | Một khu vực hoàn toàn mới cho học viên | Khai báo 1 dòng trong `LEARNER_NAV_REGISTRY` (`src/lib/app-navigation.ts`), chọn 1 trong 4 nhóm có sẵn (`study \| skills \| connect \| personal`), mặc định đặt **`mobileSlot: 'more'`** (vào bảng `Thêm`) để thanh đáy Mobile luôn giữ gọn 5 mục. |
| **4. Công cụ nâng cao / ít người dùng** | Cài đặt khóa riêng, xuất/nhập bản sao lưu, báo cáo quản trị | Đặt trong `Hồ sơ & Cài đặt`, phần gập gọn (`Cài đặt nâng cao`) hoặc Cổng Admin/Giáo viên — tuyệt đối không chiếm diện tích Trang chủ người mới. |

### Checklist bắt buộc trước khi ghép tính năng mới
1. **Người dùng & mục tiêu:** Ai dùng? Làm việc gì trong 1 câu?
2. **Đặt ở đâu:** Ngữ cảnh, tab con, hay `LEARNER_NAV_REGISTRY` (`mobileSlot: 'more'`)?
3. **Quyền truy cập:** Học viên thường, gói trả phí, Giáo viên hay Admin? Nếu bị khóa phải hiện trạng thái rõ (`Badge tone="locked"` + lý do), không ẩn lỗi im lặng.
4. **Hành động chính duy nhất:** Màn hình mới chỉ có 1 nút `Button variant="primary"`.
5. **Đủ 4 trạng thái:** Đã thiết kế trạng thái **Đang tải (Loading)**, **Trống (`EmptyState`)**, **Lỗi (`InlineErrorState`)** và **Mất mạng (`StatusBanner tone="offline"`)** chưa?
6. **Sáng/Tối & Mobile:** Đã kiểm tra trên `1440×900` và `390×844`, cả Light & Dark, không tràn ngang, nút chạm `>= 40px` trên Mobile, đóng modal bằng `Escape`?
7. **Không phá ranh giới nghiệp vụ:** Không sửa nội dung/đáp án đề, thứ tự đề chuẩn, giá gói hay quyền truy cập ngoài phạm vi yêu cầu.
