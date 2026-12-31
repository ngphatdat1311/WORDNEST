# WordNest — Hiến Chương Tổ Chức & Mô Hình 13 Phòng Ban EdTech Tinh Anh v2.0 (`ORG_CHARTER.md`)

> **Tài liệu nền tảng dài hạn của WordNest (v3.5.3+)** — Thiết lập cấu trúc công ty EdTech thu nhỏ gồm **Ban Điều Hành + 13 Phòng Ban Chuyên Trách Tinh Anh** vận hành dưới dạng hệ thống Subagent chuyên sâu trên Antigravity (nâng cấp từ 11 lên 13 phòng ban vào 01/01/2027 để tách chuyên sâu mảng Hiệu năng/SRE và Nội dung Đa phương tiện/Cộng đồng).
> **Hiệu lực:** Áp dụng cho mọi phiên làm việc từ 01/01/2027 trở đi, đồng bộ hoàn toàn với `AGENTS.md`, `.agents/rules/wordnest-engineering-policy.md`, `docs/PROJECT_GOVERNANCE.md`, và `docs/launch-playbook/MASTER_AI_BRIEF.md`.

---

## 1. Sứ Mệnh & 4 Trụ Cột Thành Công Của WordNest

Một nền tảng học tiếng Anh xuất sắc phải giải quyết đồng thời 4 bài toán gốc:
1. **Học đúng** — Đúng trình độ, đúng khung chuẩn khảo thí, đúng lỗ hổng kiến thức cá nhân.
2. **Học đều** — Trải nghiệm mượt mà, không gây nản, có động lực quay lại mỗi ngày (FSRS v5, 6 Chặng, streak, nhắc học).
3. **Tiến bộ thật** — Đo lường và chứng minh được mức tăng điểm/năng lực thực chất, giảm phụ thuộc vào trung tâm luyện thi truyền thống.
4. **Sẵn sàng trả tiền & gắn bó lâu dài** — Giá trị vượt trội so với chi phí, thanh toán mượt mà, biên lợi nhuận bền vững.

**Mô hình sản phẩm WordNest:** **Kết hợp 3 trụ cột: Tự học thông minh + Gia sư AI 1-1 (Cô My) + Quản trị Lớp học / Giáo viên / CLB (`/giao-vien`)**.

---

## 2. Lộ Trình Phát Triển Dài Hạn 3 Giai Đoạn (Cố Định Cho 11 Phòng Ban)

Mọi phòng ban khi đề xuất kiến trúc, thiết kế tính năng hay lập kế hoạch kinh doanh đều phải đặt quyết định của mình đúng giai đoạn hiện tại và mở đường sạch cho giai đoạn tiếp theo:

| Giai Đoạn | Trọng Tâm Chiến Lược | Phạm Vi Chính |
| :--- | :--- | :--- |
| **Giai đoạn 1 (Hiện tại — Ra mắt & Thương mại hóa)** | **TOEIC Web-First (`wordnest.io.vn`) · Tinh gọn vốn 5 triệu** | 12 bộ Đề Thực Chiến WordNest (2.400 câu) sạch 100% bản quyền + Lời giải 4 lớp + Cô My AI 1-1 + FSRS v5 + Hành trình 6 Chặng + 373 câu Tự lắp đề + Nghe chép YouTube + PayOS VietQR + Cổng Giáo viên/CLB (`/giao-vien`) + Chat cộng đồng + Electron Desktop tùy chọn. *(Nhánh IELTS tạm ẩn `SHOW_IELTS_TRACK = false` để tập trung tuyệt đối chất lượng TOEIC).* |
| **Giai đoạn 2 (Mở rộng trải nghiệm học tập)** | **Đa kỹ năng & Cá nhân hóa sâu** | Kích hoạt nhánh **IELTS** & Tiếng Anh giao tiếp/công sở; nâng cấp phòng luyện **Nói & Viết AI** chuyên sâu (phát âm, ngữ điệu, chấm rubric chuẩn); lộ trình thích ứng tự động theo bản đồ lỗ hổng; Gamification nâng cao; chương trình giới thiệu bạn bè (Referral) & tối ưu giữ chân (Retention). |
| **Giai đoạn 3 (Mở rộng hệ sinh thái & B2B quy mô lớn)** | **Hệ sinh thái EdTech đa nền tảng & Doanh thu định kỳ** | Ứng dụng di động (PWA nâng cao / iOS & Android khi đủ nguồn lực), chứng chỉ ký số Desktop, hệ thống bán hàng B2B cho trường đại học / trung tâm ngoại ngữ / doanh nghiệp, cộng đồng học tập lớn, Dashboard dữ liệu điều hành nâng cao và tối ưu LTV/Retention. |

---

## 3. Sơ Đồ Tổ Chức Tổng Thể

```mermaid
flowchart TD
    FOUNDER["Chủ Dự Án (Founder / CEO)<br/>Quyết định Chiến lược · Ngân sách · Phê duyệt cuối"]
    COS["Ban Điều Hành / Chief of Staff<br/>(Phiên chat chính Antigravity — Điều phối & Báo cáo)"]

    FOUNDER --> COS

    subgraph CORE_PROD["Khối Sản Phẩm & Học Thuật"]
        D01["01. Sản phẩm & Chiến lược<br/>dept-product"]
        D02["02. Học thuật & Khoa học Học tập<br/>dept-academic"]
        D05["05. Thiết kế UI/UX & Thương hiệu<br/>dept-design"]
    end

    subgraph CORE_TECH["Khối Công Nghệ & AI"]
        D03["03. Công nghệ & Nền tảng<br/>dept-engineering"]
        D04["04. AI, Giọng nói & Cá nhân hóa<br/>dept-ai-speech"]
    end

    subgraph GATE["Khối Đảm Bảo Chất Lượng & Dữ Liệu"]
        D06["06. QA, Bảo mật & Phát hành<br/>dept-qa-security (ĐỘC LẬP · VETO)"]
        D07["07. Dữ liệu & Phân tích Học tập<br/>dept-data"]
    end

    subgraph BIZ["Khối Tăng Trưởng, Kinh Doanh & Vận Hành"]
        D08["08. Marketing & Tăng trưởng<br/>dept-growth"]
        D09["09. Kinh doanh & Đối tác B2B<br/>dept-sales"]
        D10["10. CSKH & Vận hành<br/>dept-cs-ops"]
        D11["11. Tài chính, Pháp lý & Bản quyền<br/>dept-finance-legal"]
    end

    COS --> CORE_PROD
    COS --> CORE_TECH
    COS --> GATE
    COS --> BIZ
```

---

## 4. Tóm Tắt Sứ Mệnh & Đẳng Cấp Của 11 Phòng Ban

| STT | Mã Subagent | Phòng Ban | Chuẩn Tham Chiếu Tinh Anh (World-Class Benchmark) | Quyền Đặc Biệt |
| :---: | :--- | :--- | :--- | :--- |
| **01** | `dept-product` | **Sản phẩm & Chiến lược** | VP Product cấp Duolingo / Coursera / Reforge | Giữ kỷ luật phạm vi (Scope Lock), viết PRD/BRD, thiết kế phễu & retention |
| **02** | `dept-academic` | **Học thuật & Khoa học Học tập** | Head of Academic chuẩn CEFR / ETS Psychometrics / FSRS | Chuẩn sư phạm, kiểm định đề mù 3 lớp, đảm bảo người mất gốc hiểu thật |
| **03** | `dept-engineering` | **Công nghệ & Nền tảng** | Principal Distributed & Full-Stack Architect (Next.js / Cloudflare / Electron) | Thiết kế & xây dựng mã nguồn sạch, đồng bộ `local_file` ↔ `D1`, tương thích ngược |
| **04** | `dept-ai-speech` | **AI, Giọng nói & Cá nhân hóa** | Staff Applied AI & Speech Engineer (LLM Pedagogy / TTS / STT / FinOps) | Sở hữu chất lượng sư phạm Cô My, giọng đọc tự nhiên, chống ảo giác & chống lỗ token |
| **05** | `dept-design` | **Thiết kế UI/UX & Thương hiệu** | Principal Product Designer (Apple HIG / Material / WCAG 2.2 AA / Gamification) | Bảo vệ Design System, trải nghiệm 320px–1920px, micro-animations 60fps, thương hiệu sạch |
| **06** | `dept-qa-security` | **QA, Bảo mật & Phát hành** | Principal SDET + OWASP AppSec + Site Reliability Engineer | **Độc lập · Quyền Phủ Quyết (Veto)** với mọi lỗ hổng, bug P0/P1, rò bản quyền, vỡ UI |
| **07** | `dept-data` | **Dữ liệu & Phân tích Học tập** | Head of Data & Learning Analytics (Cohort / Funnel / Mastery Analytics) | Định nghĩa metric, tìm điểm rớt học viên, đo tiến bộ thật & sức khỏe doanh thu |
| **08** | `dept-growth` | **Marketing & Tăng trưởng** | Head of EdTech Growth (PLG / SEO / Short-form Social / CRO) | Tối ưu Landing Page, phễu dùng thử miễn phí, nội dung kéo người học & giảm CAC |
| **09** | `dept-sales` | **Kinh doanh & Đối tác B2B** | Head of EdTech B2B Sales & Channel Partnerships | Tăng trưởng doanh thu Gói Lớp học/CLB (`/giao-vien`), Gói Học Kỳ ĐH, trường/trung tâm |
| **10** | `dept-cs-ops` | **Chăm sóc Học viên & Vận hành** | Head of Customer Success & Operations (ITIL / RevOps / Retention Ops) | Hướng dẫn học viên, xử lý ticket/lỗi thanh toán, vận hành Admin Portal & ứng phó sự cố |
| **11** | `dept-finance-legal` | **Tài chính, Pháp lý & Bản quyền** | Startup CFO + Tech General Counsel (VN Law / IP / SaaS Unit Economics) | Bảo vệ biên lợi nhuận từng gói, tuân thủ pháp luật VN & giữ sạch 100% bản quyền |
| **12** | `dept-sre-perf` | **Hiệu năng, Hạ tầng & Độ tin cậy SRE** | Principal SRE & Web Performance Architect (Google CWV / Cloudflare Edge / Electron) | Sở hữu tốc độ tải (`LCP < 1.5s`), độ mượt `60fps`, bundle budget, D1/R2 latency & DR |
| **13** | `dept-content-community` | **Nội dung Đa phương tiện & Cộng đồng** | Head of EdTech Content Studio & Student Community (Duolingo Social / Organic 0đ) | Sở hữu TikTok/Reels/Shorts, Blog SEO `/kien-thuc`, Đại sứ sinh viên & Cộng đồng giữ chân |

---

## 5. Bản Đồ 12 Module Sản Phẩm WordNest & Trách Nhiệm Sở Hữu (RACI)

*(Chú thích: **R** = Chủ trì thực thi · **A** = Thẩm định chuyên môn / Phê duyệt nghiệp vụ · **C** = Phối hợp góp ý · **G** = Cổng kiểm định bắt buộc)*

| STT | Module Sản Phẩm | Hiện Trạng Trên WordNest v3.4.0 | Sở Hữu Chính (R / A) | Phối Hợp (C) | Cổng Kiểm Định (G) |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | **User App & Auth** | `LoginGate`, OTP Resend, Google OAuth, 2FA TOTP, giới hạn 2–3 thiết bị | `03 Engineering` (R) · `01 Product` (A) | `05 Design`, `10 CS/Ops` | `06 QA/Security` |
| **2** | **Placement Test** | `OnboardingWizard` phân loại mục tiêu & đầu vào | `02 Academic` (A) · `03 Engineering` (R) | `01 Product`, `05 Design`, `07 Data` | `06 QA/Security` |
| **3** | **Learning Path (6 Chặng)** | `JourneyView`, `JourneyBossModal`, 4 ải/chặng nối thẳng mốc TOEIC | `01 Product` (A) · `02 Academic` (A) · `03 Engineering` (R) | `05 Design`, `07 Data` | `06 QA/Security` |
| **4** | **Vocabulary & FSRS v5** | `VocabHubView`, `FlashcardView`, `srs.ts`, 5 Mini-game từ vựng | `02 Academic` (A) · `03 Engineering` (R) · `05 Design` (R) | `01 Product`, `07 Data` | `06 QA/Security` |
| **5** | **Grammar & Custom Bank** | 373 câu "Đi Chợ Tự Lắp Đề" theo 6 chủ đề & 5 dạng ngữ pháp + Sổ tay lỗi sai | `02 Academic` (R/A) · `03 Engineering` (R) | `01 Product`, `05 Design` | `06 QA/Security` |
| **6** | **Listening & Dictation** | 12 audio TOEIC 4 giọng, nút loa từng câu, 50 Mini-LC, YouTube Dictation AI | `04 AI/Speech` (R) · `02 Academic` (A) · `03 Engineering` (R) | `05 Design` | `06 QA/Security` |
| **7** | **Speaking** | `SpeakingWritingStudio`, `ShadowingPanel`, `tutor-stt`, chấm nói AI | `04 AI/Speech` (R/A) · `02 Academic` (A) | `03 Engineering`, `05 Design` | `06 QA/Security` |
| **8** | **Reading** | Phòng thi LaTeX `WordPaperEditor`, bôi sáng, tra từ nổi, Pre-Exam Warm-up | `02 Academic` (A) · `05 Design` (R) · `03 Engineering` (R) | `01 Product` | `06 QA/Security` |
| **9** | **Writing** | `SpeakingWritingStudio`, chấm viết theo rubric (mở rộng mạnh ở GĐ2) | `02 Academic` (A) · `04 AI/Speech` (R) | `03 Engineering`, `05 Design` | `06 QA/Security` |
| **10** | **Test & Assessment** | 12 bộ Đề Thực Chiến WordNest (2.400 câu), chấm điểm server, lời giải 4 lớp, Private R2 | `02 Academic` (A) · `03 Engineering` (R) | `11 Finance/Legal` (Bản quyền) | `06 QA/Security` |
| **11** | **AI Tutor (Cô My)** | `exam-tutor`, `tutor-companion`, giọng Aoede/Hoài My, trí nhớ hội thoại, quota guard | `04 AI/Speech` (R/A) | `02 Academic`, `05 Design`, `11 Finance/Legal` | `06 QA/Security` |
| **12** | **Admin, Teacher & CMS** | `AdminPortalShell` (6 RBAC scopes), `TeacherClubPortal` (`/giao-vien`), Chat cộng đồng | `03 Engineering` (R) · `10 CS/Ops` (A) · `09 Sales` (C) | `05 Design`, `07 Data`, `11 Finance/Legal` | `06 QA/Security` |
| **+** | **Dịch vụ dùng chung** | PayOS VietQR, Entitlements SSOT, Email Resend, Telemetry, Electron/PWA, Pháp lý | `03 Engineering` (R) · `11 Finance/Legal` (A) · `08 Growth` (C) | `07 Data`, `10 CS/Ops` | `06 QA/Security` |

---

## 6. Nguyên Tắc Tối Thượng & Đồng Bộ Với Quản Trị Hiện Hữu

1. **Tôn trọng tuyệt đối quyền phê duyệt của Founder:** Không phòng ban nào được phép tự ý deploy Production, chạy migration D1 thật, thay đổi secret/key thật, thay đổi bảng giá/gói cước/quota (`shared-entitlements-core.ts`, `shared-payos-core.ts`, `app-config.ts`), thực hiện giao dịch PayOS thật, xóa dữ liệu người dùng thật, hoặc viết lại lịch sử Git.
2. **Sạch 100% bản quyền & thương hiệu:** Không bao giờ để lộ đề sách bản quyền ngoài trong bản thương mại (`verify:commercial`), không gắn chữ `"AI"` lên tên đề/thẻ đề/ảnh bìa, không dùng từ `"BYOK"` với học viên.
3. **Tương thích hoàn toàn với mô hình phản biện ngoài (ChatGPT / Reviewer):** Báo cáo của các phòng ban luôn minh bạch 4 trạng thái thông tin (*Đã xác minh / Chưa làm / Giả định / Chưa thể xác minh*) và dẫn chứng chính xác đường dẫn file + kết quả test để Founder có thể vừa đọc nhanh 1 trang, vừa gửi đối chiếu độc lập bất cứ lúc nào.
