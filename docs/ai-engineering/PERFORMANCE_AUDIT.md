# WORDNEST — Performance & Resource Efficiency Audit (Prompt 8/10)

**Audit Date:** 2026-12-30
**Methodology:** Static & runtime query-plan analysis (SQLite `EXPLAIN QUERY PLAN` against `cloudflare/d1-worker/schema.sql` + `migrations/0015_query_indexes.sql`), Cloudflare D1 parameter/batch limit inspection, frontend lifecycle/ObjectURL/IDB leak review, and bundle/build verification (`npm run build:commercial`, `npm run build:electron`).

---

## 1. Performance & Reliability Fixes Implemented (`PERF-001` .. `PERF-004`)

| ID | Priority | Component | Bottleneck / Defect | Fix & Measured Verification |
|---|---|---|---|---|
| **PERF-001** | **P1** | `cloudflare/d1-worker/src/chat-routes.ts` | Combined `classIds` + `peerIds` `IN (...)` query exceeded Cloudflare D1's hard **100 bound-parameter limit** for active teachers/club leaders (`21+` classes × `80` peers → deterministic HTTP `500`), plus unchunked `ownerIds`/`classIds` `IN (...)` queries. | **FIXED** — Chunked `classIds` (`<= 40`) × `peerIds` (`<= 40`) so every D1 statement stays `<= 80` bound parameters; chunked `ownerIds` (`<= 80`) and `classIds` (`<= 75`). |
| **PERF-002** | **P2** | `cloudflare/d1-worker/src/teacher-routes.ts`, `migrations/0015_query_indexes.sql`, `schema.sql` | (1) `PUT /api/teacher/classes/:id` sent up to `503+` statements in a single `env.DB.batch(statements)` for 500-seat classrooms. (2) `migrations/0015_query_indexes.sql` omitted `idx_admin_idempotency_expires` (5-min cron cleanup full table scan) and `idx_teacher_classes_created` (class listing temp B-tree sort). | **FIXED** — Chunked `env.DB.batch(...)` to `<= 80` statements per call; added `idx_admin_idempotency_expires` and `idx_teacher_classes_created` idempotently. **Measured via SQLite `EXPLAIN QUERY PLAN`:** `DELETE FROM admin_idempotency_keys WHERE expires_at <= ?` now uses `SEARCH admin_idempotency_keys USING INDEX idx_admin_idempotency_expires`; `SELECT * FROM teacher_classes ORDER BY created_at DESC LIMIT 20` now uses `SCAN teacher_classes USING INDEX idx_teacher_classes_created` (eliminating temp B-tree sort). |
| **PERF-003** | **P2** | `src/components/DictationView.tsx` | (1) When `addCustomLesson(audioLesson)` rejected an audio upload, `liveAudioUrl` (`URL.createObjectURL`) was never revoked and the multi-MB IndexedDB blob remained orphaned. (2) YouTube imports returning `0` segments still consumed a Free user's 5-lesson custom slot. | **FIXED** — Revoked `liveAudioUrl` and called `deleteLocalAudioBlob(audioLesson.id)` on rejection; aborted before `addCustomLesson` when `parsedSegments.length === 0`. |
| **PERF-004** | **P2** | `src/lib/custom-question-bank.server.ts`, `Commercial{Feedback,Coupons,Revenue}Tab.tsx` | (1) ~120 lines of duplicated `VOCAB_TOPICS`/`GRAMMAR_PATTERNS` metadata in `custom-question-bank.server.ts`. (2) 7 async `fetch` handlers in secondary commercial admin tabs lacked `catch` blocks (unhandled promise rejections on network errors). | **FIXED** — Re-exported metadata directly from `custom-question-bank-meta.ts` (`-96` net lines); added `catch` + error toast to all 7 admin commercial mutation handlers. |

---

## 2. Verified Healthy Runtime Patterns (No Speculative Refactoring Needed)
- **Polling & Visibility:** `AppShell.tsx` and `ChatView.tsx` pause background intervals when `document.visibilityState === 'hidden'` and clean up all timers on unmount.
- **Media & Speech Cleanup:** `SpeakingWritingStudio.tsx`, `useTutorVoice.ts`, and `AudioUploadModal.tsx` properly revoke Blob URLs and stop audio tracks on unmount.
- **Build & Packaging Footprint:** `npm run build:commercial` compiles cleanly (75/75 static pages, 133 client chunks audited, 0 leaks); `npm run build:electron` packages 2,689 standalone files cleanly (0 leaks).

---

## 3. Deferred Scalability Items (Documented in `TECHNICAL_DEBT_REGISTER.md`)
- Unbounded `SELECT *` on legacy unpaginated Admin/Teacher endpoints (`GET /api/users` without `page`, `GET /api/admin/overview`, `GET /api/coupons`, `GET /api/teacher/classes?includeAll=1`) — acceptable at early launch scale (`< 2,000` rows); add pagination/cursor caps once user base exceeds 5,000.
- Electron sidecar `localStorage` per-user partitioning (`electron/ipc-storage.js` + `useCloudAuthSync.ts`) — deferred to avoid destabilizing offline draft migration semantics right before launch.
