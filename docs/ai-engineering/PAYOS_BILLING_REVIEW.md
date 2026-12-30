# WordNest v3.4.0 — PayOS Payment & Billing State Machine Review

**Audit Date:** 2026-12-30
**Scope:** Checkout creation, HMAC-SHA256 webhook verification, atomic D1 fulfillment, state-machine transitions, idempotency, Cron reconciliation, and coupon redemption.

---

## 1. Payment State Machine & Security Invariants

```mermaid
stateDiagram-v2
  [*] --> pending : POST /public/billing/checkout (server SKU SSOT + CSPRNG orderCode)
  pending --> paid : PayOS HMAC-SHA256 Webhook / Live Poll / Cron Reconcile (exact amountPaid check)
  pending --> cancelled : PayOS CANCELLED status
  pending --> expired : PayOS EXPIRED or >72h Cron stale cleanup (BILL-004)
  expired --> paid : Admin Manual-Fulfill ONLY (MEDIUM-5 — automated webhook returns 422)
  cancelled --> paid : Admin Manual-Fulfill ONLY (MEDIUM-5 — automated webhook returns 422)
  paid --> refunded : Admin Refund record only (paid -> pending blocked 409 via BILL-004)
```

### Verified Security Invariants (0 P0 Exploits)
1. **Zero Client Price/Order Tampering:** SKU prices, tiers, and durations resolve strictly from `SHARED_BILLING_SKUS` on server/Worker; `pro_test_2k` is gated by `WORDNEST_ENABLE_2K_TEST_SKU === '1'`; `orderCode` is generated server-side via Web Crypto CSPRNG.
2. **Webhook Signature & Fail-Closed Amount:** Constant-time HMAC-SHA256 over raw untouched `body.data` (`shared-payos-core.ts:457-479`). Webhook verifies `data.amount` strictly (no fallback to `amountPaid`); live status polling verifies `data.amountPaid` strictly (no fallback to `amount`).
3. **Atomic Fulfillment & Replay Protection:** `fulfillPaidOrderAtomicD1` executes a single D1 `db.batch()` with `idx_subscriptions_source_order_unique`, `CHECK` rollback invariant, and optimistic CAS on `users.plan_tier`/`plan_expires_at`. Duplicate/concurrent webhooks return idempotent `alreadyPaid: true` with zero double-credit.
4. **MEDIUM-5 Late-Webhook Guard:** Automated PayOS webhooks return HTTP `422` for `expired`/`cancelled` orders; only Admin `manual-fulfill` (`billing_ops`) may rescue them.
5. **Cross-User Order IDOR Protection:** `GET /public/billing/orders/:orderCode` enforces `WHERE order_code = ? AND user_id = ?`; Next.js verifies `order.userId === auth.user.id || canBillingInspect`.
6. **Sandbox Lockout:** `POST /api/billing/sandbox-confirm` fails closed with `403` in production, when PayOS keys exist, when `WORDNEST_ENABLE_BILLING_SANDBOX !== '1'`, or without `billing_ops`.

---

## 2. Prompt 5 PayOS Hardening Highlights
- **`BILL-001`:** Worker `POST /public/billing/checkout` now respects `featureFlags.enablePayosCheckout === false` (`503 CHECKOUT_DISABLED`).
- **`BILL-004`:** Cron reconciliation isolates per-order exceptions (`try/catch`), expires >72h stale pending orders so users aren't locked out of coupons, and Worker `PATCH /api/commercial/orders/:orderCode` rejects `paid -> non-paid` reversion (`409`).
- **`BILL-007` & `BILL-008`:** `/bang-gia?paid=...` verifies order status server-side before displaying success; order polling is capped at 15 minutes and pauses in hidden tabs.
