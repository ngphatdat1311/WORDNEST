# WordNest v3.4.0 — Business & Commercial System Audit (`BILL-001`..`BILL-009`)

**Audit Date:** 2026-12-30
**Scope:** Commercial Plan Architecture (Plan 1 SSOT), PayOS VietQR Checkout/Webhook/Reconcile, Subscriptions & Coupons, Entitlement Enforcement, Database Integrity, and Billing UX across Web, Mobile (`390×844`), and Electron Desktop.

---

## 1. Locked Commercial Business Model (Plan 1 SSOT — Unchanged)
- **SSOT Files:** [`src/lib/shared-entitlements-core.ts`](../../src/lib/shared-entitlements-core.ts), [`src/lib/shared-payos-core.ts`](../../src/lib/shared-payos-core.ts), [`src/lib/app-config.ts`](../../src/lib/app-config.ts).
- **Plans:**
  - `free` (**Trải Nghiệm · 0đ**): 1 sample TOEIC set (450–550 LC+RC), 15 explanations, 3 Cô My turns/day + 1 Aoede/day, 15 util/day, 1 YouTube AI/day, 100 FSRS words, 5 custom dictation lessons, 2 active devices.
  - `self_study` (**Tự Học · `self_study_year` · 149.000đ/năm · 365 ngày**): All 12 TOEIC sets (2,400 questions), 100% static explanations, unlimited FSRS/Dictation/Custom Bank, 3 Cô My turns/day (Hoài My 0đ, 0 Aoede) + personal Gemini key option, 40 util/day, 2 YouTube AI/day, 3 devices.
  - `pro` (**Gia Sư Pro · `pro_month` 69.000đ/30 ngày · `pro_quarter` 179.000đ/90 ngày**): All Level 1 + 300 Cô My turns/month (80 Aoede/month), 10 Speaking/Writing grades/month, 150 util/day, 5 YouTube AI/day, 3 devices.
  - `club` (**Lớp Học / CLB · từ 39.000đ/HV/tháng**): All 12 sets + `/giao-vien` Teacher Portal + 150 Cô My turns/month (30 Aoede/month), 5 S/W grades/month, 100 util/day, 3 YouTube AI/day, 3 devices.
- **No prices, quotas, SKUs, or refund policies were altered.**

---

## 2. Implemented Fixes (`BILL-001`..`BILL-009`)

| ID | Priority | Files | Defect & Resolution |
| :--- | :---: | :--- | :--- |
| **BILL-001** | **P1** | `cloudflare/d1-worker/src/payos-routes.ts` | Enforced `featureFlags.enablePayosCheckout` symmetrically on Worker `POST /public/billing/checkout` (15s cached `system_config_v1`, admin bypass, HTTP `503 CHECKOUT_DISABLED`). |
| **BILL-002** | **P1** | `src/lib/shared-payos-core.ts`, `src/app/api/billing/redeem/route.ts` | Added `self_study -> club` to `detectPlanTierSwitch` (preventing silent loss of remaining 1-year `self_study` days), removed raw `(confirmPlanSwitch)` from Vietnamese user-facing warnings, and forwarded `acknowledgePlanSwitch` in `/api/billing/redeem`. |
| **BILL-003** | **P1** | `src/app/api/auth/{me,profile}/route.ts`, `src/app/api/billing/{checkout,redeem}/route.ts` | Passed `{ bypassCache: true }` to `resolveAuthenticatedSession` / `requireAuthenticatedUser` so cross-instance/cross-device upgrades, webhook activations, and Admin revocations reflect immediately (0s stale cache). |
| **BILL-004** | **P2** | `cloudflare/d1-worker/src/{payos-routes,commercial-routes}.ts` | Wrapped per-order loop in `reconcilePendingPayosOrdersWorker` with `try/catch` isolation, added >72h stale pending-order expiration cleanup (preventing permanent `409 COUPON_ORDER_PENDING` lockouts), and blocked illegal `paid -> pending/cancelled/expired` reversion (`409`) in `PATCH /api/commercial/orders/:orderCode`. |
| **BILL-005** | **P2** | `src/lib/shared-entitlements-core.ts`, `src/app/api/auth/progress/route.ts`, `cloudflare/d1-worker/src/public-routes.ts`, `src/app/api/billing/sandbox-confirm/route.ts` | Made `resolveEffectivePlanTierCore` fail closed to `'free'` on malformed `planExpiresAt`; aligned `dictationLessons` fallback counting in `/api/auth/progress` with Worker; added 16KB body cap to `POST /public/billing/redeem-club`; sanitized `sandbox-confirm` error log. |
| **BILL-006** | **P1** | `src/components/AccountProfileModal.tsx` | Triggered `setProfileReloadTick` inside `BillingCheckoutModal`'s `onActivated` so modal immediately shows upgraded plan/quotas; added clear expired-subscription notice reassuring learners that saved words & exam history remain intact. |
| **BILL-007** | **P1** | `src/components/marketing/PricingInteractive.tsx` | Handled `?paid=<orderCode>` and `?cancelled=<orderCode>` return URLs via server-side `GET /api/billing/orders/:orderCode` verification (never trusting query params), `broadcastEntitlementRefetch('paid')`, status banner, and `history.replaceState` cleanup. |
| **BILL-008** | **P2** | `src/lib/entitlement-sync.ts`, `src/components/BillingCheckoutModal.tsx` | Bounded `startOrderPollingLoop` to 15-minute `maxDurationMs` + paused ticks when `document.visibilityState === 'hidden'`; added double-submit `if (loading) return;` guard in `submitCheckout` and mobile wrapping on long buttons. |
| **BILL-009** | **P2** | `src/components/marketing/PricingInteractive.tsx`, `src/components/shell/useAppUpdater.ts` | Added `max-h-[90dvh] overflow-y-auto` to B2B quote modal on `390×844` mobile; replaced raw `AbortSignal.any` in `useAppUpdater.ts` with Safari-safe `combineAbortSignals` + `createTimeoutAbortSignal`. |

---

## 3. Deferred / Owner Decisions Required
- **Admin `limits.freeDailyTutorTurns` Runtime Wiring (`NEEDS OWNER DECISION`):** Kept locked at Plan 1 SSOT `3/day` until Owner approves dynamic override.
- **Founders Early-Bird Coupon Discount Rate (`NEEDS OWNER DECISION`):** Per `MASTER_AI_BRIEF.md`, exact discount amount/percentage on Plan 1 base prices (`149k`/`69k`) requires Owner confirmation before creating/issuing coupons.
- **Admin `maxActiveDevices` SSOT Alignment (`5` vs `10`) & Partial-Discount Coupon Atomic Capacity Insert:** Tracked as low-risk P2 follow-ups (no customer exploit on 100% or club coupons).
