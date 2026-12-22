# WordNest 2.x — Ghi chú kiến trúc & quy ước phát triển

Ứng dụng học tiếng Anh đa nền tảng (**Next.js 16 + React 19 + TypeScript + Tailwind CSS v4** cho Web/PWA, đóng gói cùng **Electron 43** cho Desktop Windows/macOS/Linux, và **Chrome Extension Manifest V3**). Xem [README.md](README.md) để biết tính năng theo góc nhìn người dùng.

## Kiến trúc hệ thống

- **Web / UI (`src/`)**:
  - `src/app/`: Next.js App Router (`page.tsx`, `layout.tsx`, `globals.css`) và các Route Handlers server-side trong `src/app/api/`:
    - Gia sư AI & Luyện Đề: `exam-tutor` (hỗ trợ NDJSON Speech-First Streaming + `learnerProfile`), `tutor-companion` (`dictation_coach`, `shadowing_coach` native audio, `leech_coach`, `speaking_eval`, `writing_eval`), `tutor-stt` (chép lời Micro song ngữ VI+EN), `tutor-tts` (VieNeu-TTS / Edge Neural / fallback), `exam-pdf-scan`, `exam-latex-typeset`.
    - Từ vựng & Nghe chép: `lookup`, `translate` GET/POST batch, `tts`, `ai-coach`, `updates`, `youtube/transcript`.
  - `src/store/useWordNestStore.ts`: Zustand store duy nhất với `persist` middleware thông qua `src/lib/storage-adapter.ts`.
  - `src/lib/`: Các module logic thuần (123 unit tests across 32 suites):
    - `ai-models.ts` & `tutor-stream-parser.ts`: Cấu hình tập trung danh sách model Gemini, header `x-goog-api-key`, và bộ phân tích luồng Speech-First (`SpeechFirstStreamParser`) tách mệnh đề TTS theo thời gian thực.
    - `bilingual-speech.ts`: Bộ phát âm song ngữ Việt–Anh hỗ trợ phát cuốn chiếu (`beginStream`/`enqueueClause`/`endStream`), phân tích sóng âm lip-sync và dọn `AudioContext` an toàn.
    - `exam-catalog.ts`, `latex-exam.ts`, `pdf-exam-storage.ts`: Quản lý bộ đề IELTS/TOEIC (thang Band & TOEIC Reading `5..495`), bộ phân tích & chuyển đổi LaTeX an toàn, và lưu trữ PDF độc lập theo đĩa Desktop (`wordnestDesktop.pdfExams`) hoặc IndexedDB.
    - `srs.ts`: Thuật toán lặp lại ngắt quãng **FSRS v5** (tương thích ngược dữ liệu SM-2 cũ), `getEffectiveStreakCount`, Streak Freeze.
    - `dictation-engine.ts`: Tokenize, đánh giá chính tả từng từ, viết tắt/đồng âm, SRT/VTT/LRC parser, Shadowing scorer (LCS).
    - `vietsub-align.ts` & `vietsub-cache.ts`: Đường ống dịch Vietsub YouTube 4 tầng (làm sạch & ngắt mệnh đề ASR, căn khớp track `vi` gốc chống lệch intro, lưu đệm IndexedDB riêng 40 bài).
    - `release-notes.ts`: Phân tích Markdown nhật ký phát hành an toàn (không dùng `dangerouslySetInnerHTML`) cho hộp thoại cập nhật trong app.
    - `vietnamese-ime-guard.ts`: Tự động khôi phục phím tiếng Anh khi Unikey/EVKey/macOS Telex (NFC & NFD) đang bật tiếng Việt.
    - `sync-merge.ts` & `cloud-sync.ts`: Hợp nhất 2 chiều không xung đột (gồm cả `examHistory`, `examMistakes`, `teacherSettings`, tombstone 30 ngày, remap folder trùng tên, Supabase Auth + RLS + đồng bộ refresh token đa tab qua `BroadcastChannel` + `navigator.locks`).
    - `cefr.ts` & `server-cache.ts`: Phân loại CEFR, lemmatizer, `TtlLruCache`, `SlidingWindowRateLimiter`, xác thực IP chống giả mạo header.
  - `src/components/`: Các view chính (`AppShell`, `HomeView`, `ExamView`, `DictationView`, `DictationPlayerStudio`, `FlashcardView`, `QuizView`, `SpellingView`, `AirCombatView`, `WordlistView`, `AddWordView`, `ProgressView`, `ProtectedVaultCard`, `UpdateNoticeModal`, `WordLookupPopover`, `CommandPalette`, `OnboardingWizard`) và hệ sinh thái Thầy AI trong `src/components/exam/` (`ExamStudio`, `WordPaperEditor`, `PdfExamViewer`, `SpeakingWritingStudio`, `InlineTeacherCoachButton`, `TeacherAvatar`, `TeacherControlPanel`, `PdfExamImportModal`, `AntigravityConnectionModal`, `ResourceLibrarySection`).
- **Desktop (`electron/`) & Sidecars (`scripts/`)**:
  - `electron/main.js`: Chạy Next.js standalone server cục bộ trên `127.0.0.1` (`ELECTRON_RUN_AS_NODE=1`), `sandbox: true`, lưu trữ PDF độc lập (`wordnestDesktop.pdfExams`), quyền media chỉ âm thanh, menu chuột phải 3 OS + phím Zoom/`F11`, IPC fail-closed theo origin, máy chủ nhận từ từ Chrome Extension (`127.0.0.1:51789`), và bộ điều phối cập nhật trong app.
  - `electron/ai-tutor-bridge.js`, `scripts/antigravity-tutor-bridge.py`, `scripts/vieneu-tts-server.py`: Cầu nối Antigravity Local và máy chủ giọng nói VieNeu-TTS 48kHz có xác thực `X-WordNest-Token` + kiểm tra `Host`/`Origin` chống CSRF, thực thi không nghẽn bằng `asyncio.to_thread`.
  - `electron/self-updater.js`: Tự cập nhật 1 chạm 0đ cho cả 3 OS — Windows NSIS cài ngầm `/S` + Linux `.AppImage` (`electron-updater` delta `.blockmap`), Linux `.deb` (`pkexec apt-get install` + SHA-256 fail-closed), macOS Universal chưa ký (tải `.zip` + SHA-256/512 + `ditto` thay thế nguyên tử `WordNest.app`).
  - `electron/durable-storage.js`: Lưu JSON nguyên tử (temp + fsync + rename), bản sao `.prev`, tombstone `.deleted`, backup xoay vòng 7 ngày và pre-update snapshots.
  - `electron/backup-vault.js`: Két sao lưu mã hóa AES-256-GCM + nén Gzip (`.wnbak`) và khóa chống xóa theo hệ điều hành.
  - `electron/preload.js`: Bridge `window.wordnestDesktop` qua `contextBridge` (`contextIsolation: true`, `nodeIntegration: false`).
- **Chrome Extension (`extension/`)**: Manifest V3 (`background.js`, `content-capture.js`, `content-bridge.js`, `popup.js`) gửi từ về Desktop App hoặc hàng đợi `chrome.storage.local` cho bản Web.

## Lưu trữ dữ liệu & quy ước an toàn

- **Desktop**: `storage-adapter.ts` đồng bộ qua `window.wordnestDesktop.storage` (`durable-storage.js`).
- **Web/PWA**: Lưu qua IndexedDB (`wordnest-idb` v2, gồm `kv` và `audio_blobs`), tự động dọn `localStorage` fallback và không bao giờ ghi đè IndexedDB thật khi kết nối đang bị `onblocked`.
- **URL `blob:`**: Không bao giờ persist hoặc export `blob:` URL vào JSON/localStorage; audio cục bộ được lưu trong IndexedDB và cấp `ObjectURL` động khi mở bài.
- **React 19 / ESLint**: Không gọi `setState` đồng bộ trong `useEffect` (dùng derived state hoặc cập nhật trong event handler / callback bất đồng bộ). Luôn có `AbortController` cho `fetch` và kiểm tra `mountedRef` / `signal.aborted`.
- **Không dùng `confirm()`/`alert()`/`prompt()`**: Dùng inline confirmation UI hoặc modal có `role="dialog"`, `aria-modal="true"` và hỗ trợ phím `Escape`.

## Lệnh phát triển & kiểm thử

Yêu cầu **Node.js >= 22.12.0**:

```bash
npm install
npm run dev            # Chạy Next.js web dev (http://localhost:3000)
npx tsc --noEmit       # Kiểm tra kiểu TypeScript
npm run lint           # Chạy ESLint (Next.js + React 19 hooks)
npm test               # Chạy toàn bộ unit tests (node --experimental-strip-types --test tests/*.test.ts)
npm run build:electron # Build Next.js standalone + chuẩn bị tài nguyên Electron
npm run test:e2e       # Chạy 8 bộ test Playwright E2E trên standalone server
npm start              # Khởi chạy ứng dụng Electron Desktop
npm run dist           # Đóng gói bộ cài (.exe / .dmg / .AppImage / .deb)
```

## CI/CD

- `.github/workflows/build.yml`: Chạy `tsc`, `lint`, `test`, `build:electron`, và `electron-builder --publish never` trên 3 hệ điều hành (`windows-latest`, `macos-latest`, `ubuntu-latest`), sau đó gom vào 1 job `release` duy nhất (có `permissions: contents: write`) khi đẩy tag `v*`.
