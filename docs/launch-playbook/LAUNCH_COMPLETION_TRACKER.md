# WordNest Launch Completion Tracker (28/12/2026)

> **Workspace duy nhất:** `/home/nguyendat/.gemini/antigravity/scratch/WORDNEST` (nhánh `main`, backup rollback: `backup/pre-wave2b`).

## Trạng thái tổng thể

| Đợt | Hạng mục | Trạng thái | Kết quả kiểm chứng |
| :--- | :--- | :---: | :--- |
| **Phase 1** | Thu gom 9 worktree về 1 thư mục `WORDNEST` (`main`), xóa nhánh tạm, backup tài liệu nháp | `DONE` | 1 workspace, 1 nhánh `main`, giải phóng ~9,4 GB, giữ nguyên `.env.local` & `.env.production.ready` |
| **Phase 2A** | Sửa 49 `evidenceQuote` không nguyên văn (5 file RC) → 2.400/2.400 câu nguyên văn tiếng Anh | `IN_PROGRESS` | Chờ `verifyEvidenceQuotes().ok === true` |
| **Phase 2B** | Chuẩn bị đủ 12 `drafts/*-lc-script.json` + Trộn đáp án `A/B/C/D` tự nhiên cho 24/24 đề (12 RC + 12 LC) | `IN_PROGRESS` | Chờ `24/24` PASS `H1..H4`, mean `zl` 24–32% |
| **Phase 2C** | Build lại Audio MP3 + Transcript mốc giây cho 12 đề LC (đồng bộ đáp án mới & chuẩn `<= 2640s / 44:00`) | `PENDING` | Chờ `12/12` PASS (`<= 2640s`, drift `<= 2s`) |
| **Phase 3** | Rà soát Hạ tầng Go-Live (`upload:r2` public/private, D1 migrations `0003`/`0004`, `D9`, `verify:commercial`, `build:commercial`, `build:electron`, OTA catalog version) | `IN_PROGRESS` | Chờ audit + sửa nếu thiếu |
| **Phase 4** | Kiểm thử toàn diện: `tsc`, `lint`, `npm test`, `verify-toeic-validity --strict`, Test Live AI Cô My + TTS bằng key thật (`.env.local`), Playwright Desktop & Mobile E2E | `PENDING` | Chờ 100% PASS |
| **Phase 5** | Cập nhật `SESSION_HANDOFF.md` & bàn giao bộ Go-Live 1-click (không tự ý push/deploy production) | `PENDING` | Chờ bàn giao cuối |
