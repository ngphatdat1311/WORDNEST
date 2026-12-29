# WordNest v3.4.0 — Production Incident Response Playbook

## Severity Classification
- **SEV-1 (Critical — Response < 15m):** Site/Worker down, D1 outage, data corruption, unauthorized secret/data exposure, or payment double-charge/broken activation.
- **SEV-2 (High — Response < 1h):** PayOS webhook delay, Resend OTP outage, Google OAuth error, Gemini AI outage, R2 asset failure.
- **SEV-3 (Medium — Next Business Day):** UI glitches, non-critical telemetry failure, single-user support issue.

---

## Scenario Playbooks

1. **Payment / PayOS Webhook Failure (SEV-1/2):**
   - Check `GET /api/admin/system-health` (`payosConfigured`, `lastCronRun`) and Cloudflare Worker logs by `X-Request-Id`.
   - Trigger `POST /api/billing/reconcile` (Admin) to reconcile pending orders against PayOS API.
   - For late-settled expired/cancelled orders (blocked by `MEDIUM-5` automated webhook protection), verify bank settlement in PayOS Dashboard then use Admin Manual-Fulfill (`POST /api/admin/commercial/orders/manual-activate` with mandatory reason + idempotency key).
2. **Login / Email OTP / Google OAuth Outage (SEV-2):**
   - Check `/api/auth/providers` (`googleEnabled`, `resendConfigured`).
   - If Resend is down: learners can still use Google OAuth or existing password login; check Resend status & DNS SPF/DKIM.
   - If Google OAuth returns `redirect_uri_mismatch`: verify `NEXT_PUBLIC_APP_URL` matches canonical domain and Google Cloud Console Authorized Redirect URI.
3. **Cloudflare D1 Outage or Data Corruption (SEV-1):**
   - Verify `GET /health` (`db: "unreachable"` → HTTP 503). Check [cloudflarestatus.com](https://www.cloudflarestatus.com).
   - For accidental data corruption: stop further migrations, inspect `wrangler d1 time-travel info wordnest-db`, and restore to pre-incident bookmark per `PRODUCTION_BACKUP_RECOVERY.md`.
4. **R2 Outage or Missing Paid Exam Assets (SEV-2):**
   - Check `GET /health` (`r2Bound: true`) and `GET /api/admin/system-health` (`privateR2Bound`).
   - If assets were deleted/corrupted: re-sync via `R2_BUCKET=wordnest-media R2_PRIVATE_BUCKET=wordnest-exam-assets-private npm run upload:r2:all`.
5. **Gemini AI Provider Outage / Quota Spike (SEV-2):**
   - Direct-D1 routes automatically refund failed quota (`refundQuotaIfConsumed`) and `tutor-tts` falls back to 0đ Edge Neural.
   - Rotate/add healthy keys in Admin AI Keys panel or pause heavy models; verify Google Cloud Billing budget alert.
6. **Security Incident / Suspected Secret Leak (SEV-1):**
   - Immediately revoke leaked credential at provider (PayOS/Resend/Gemini/Google) or rotate `WORKER_SECRET` / `SESSION_SECRET` (invalidates all active sessions immediately) in lockstep on Cloudflare Worker & Vercel.
   - Revoke compromised user/admin devices via Admin Device Management (`DELETE /api/admin/users/:id/devices?all=1`).
7. **Bad Deployment (SEV-1):**
   - Execute `PRODUCTION_ROLLBACK_PLAN.md` immediately (Vercel instant promote previous deployment + `npx wrangler rollback`).
