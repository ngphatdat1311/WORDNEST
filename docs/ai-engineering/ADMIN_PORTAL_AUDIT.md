# WordNest v3.4.0 — Admin Portal & RBAC Audit (`ADM-001`..`ADM-010`)

**Audit Date:** 2026-12-30
**Scope:** Admin RBAC (`src/lib/admin-rbac.ts`), 22 `/api/admin/*` routes, Cloudflare D1 Worker `admin-routes.ts`, User Management, Dashboard/Analytics, System Configuration, and Admin Portal Frontend UI (`AdminPortalShell`, tabs, modals).

---

## 1. RBAC Permission Matrix (Verified Server-Side)

All 22 Next.js `/api/admin/*` routes enforce `requireAdminScope` / `requireAdminUser` with `{ bypassCache: true }` and `verifySameOriginRequest` (CSRF).

| Scope / Role | Overview / Health / Telemetry | Users & Devices | Commercial / Billing / Coupons | Content / Feedback | Classes (`/giao-vien`) | System Config | Maintenance Mode & Rollback | Audit Logs & CSV Export |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`owner` (Super Admin)** | Full | Full (cannot strip last Owner) | Full | Full | Full | Full | **Owner Only** | Full |
| **`sys_ops`** | Full | Read/Ops | — | — | — | Edit non-maintenance | **Blocked (403)** (incl. Worker via `ADM-001`) | `audit_logs` |
| **`support`** | Read | Support / Devices / Chat reports | — | — | — | — | — | `users` |
| **`billing_ops`** | Read | Read | Orders / Coupons / Manual Activate | — | Grant `club` CSV | — | — | `orders`, `coupons`, `waitlist` |
| **`content_ops`** | Read | — | Feedback | Feedback | — | — | — | `feedback` |
| **`class_ops`** | Read | — | — | — | Full Classes | — | — | — |
| **`teacher` / `club_leader`** | Blocked (403) | Blocked (403) | Blocked (403) | Blocked (403) | Own classes only | Blocked (403) | Blocked (403) | Blocked (403) |
| **`learner` / Unauth** | Blocked (401/403) | Blocked | Blocked | Blocked | Join own / own assignments | Blocked | Blocked | Blocked |

---

## 2. Implemented Fixes (`ADM-001`..`ADM-009`)

| ID | Priority | Files | Root Cause & Resolution |
| :--- | :---: | :--- | :--- |
| **ADM-001** | **P1** | `cloudflare/d1-worker/src/admin-routes.ts` | Worker `PUT /api/admin/settings/:key` allowed non-Owner `sys_ops` `admin_bearer` tokens to overwrite `system_config_v1` / `system_config_history_v1` / `cron_last_run`, bypassing Owner-only Maintenance Mode & Rollback locks. **Fix:** Require `owner` scope for `admin_bearer` writes to those 3 keys. |
| **ADM-002** | **P1** | `src/lib/auth-db.server.ts` | Sending `{ adminScopes: null }` on the sole legacy Owner in `local_file` mode bypassed `removesOwnerScope` and stripped the Owner to `['support']`. **Fix:** Resolve `resolvedNextAdminScopes` before checking `removesOwnerScope`. |
| **ADM-003** | **P2** | `src/app/api/admin/export-csv/route.ts` | `serializeSafeCsvCell` missed leading-whitespace formula payloads (`" =HYPERLINK(...)"`, `"\n=1+1"`); `?resource=` was validated before auth (leaking valid resource names to unauthenticated callers). **Fix:** Strip leading `[\x00-\x20]+` before checking `/^[=+\-@]/` and require Admin auth before `?resource=` validation. |
| **ADM-004** | **P2** | `src/lib/system-config.server.ts`, `src/app/api/admin/{system-config,system-health}/route.ts` | `null`/`""` coerced to `0` for `limits`; non-object `body.config` saved no-op revisions; `/api/admin/system-health` lacked `status: 'ok' \| 'degraded'` & `healthy`. **Fix:** Strict `typeof === 'number'` checks, 400 on non-object `config`, and computed `status`/`healthy` fields. |
| **ADM-006** | **P1** | `src/components/admin/AdminCommercialCockpit.tsx`, `src/components/admin/tabs/AdminSystemConfigTab.tsx` | Inline callbacks in `AdminPortalShell` caused an infinite refetch loop on error toast in `AdminCommercialCockpit` and silently wiped unsaved `draft` edits in `AdminSystemConfigTab`. **Fix:** Stabilized callbacks via refs (`onNotifyRef`, `onConfigChangedRef`). |
| **ADM-007** | **P1** | `AdminCommercialCockpit.tsx`, `AdminSystemConfigTab.tsx`, `AdminSystemTab.tsx` | Replaced fake `0đ` revenue, infinite loading spinner, and fake green `"✓ Đang kết nối ổn định với Cloudflare D1"` badges on API/D1 failure with explicit error banners + Retry buttons and real `health?.d1Status.reachable` status checks. |
| **ADM-008** | **P1** | `src/lib/commercial-db.server.ts`, `cloudflare/d1-worker/src/commercial-routes.ts` | Bucketed `dailyRevenue` by `Asia/Ho_Chi_Minh` (`+07:00`) date key (`COALESCE(paid_at, updated_at, created_at)`) instead of UTC, preventing `00:00–06:59` VN payments from shifting to the prior day or dropping on null `paid_at`. |
| **ADM-009** | **P2** | `AdminEditUserModal.tsx`, `AdminUserAccountModals.tsx`, `ConfirmDialog.tsx`, `AdminGlobalSearchModal.tsx` | Added `max-h-[90dvh] overflow-y-auto` to Admin modals for `390×844` mobile scrolling and wired `useModalEscape` in `AdminGlobalSearchModal`. |
