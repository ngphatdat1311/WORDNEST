# WordNest v3.4.0 — Final Incident Response Quick-Reference

*(Full detailed playbooks live in `docs/launch-playbook/PRODUCTION_INCIDENT_RESPONSE.md` & `PRODUCTION_ROLLBACK_PLAN.md`.)*

| Incident | Severity | First Check | Immediate Mitigation |
| :--- | :---: | :--- | :--- |
| **Site / Worker Down** | SEV-1 | `curl -i https://www.wordnest.io.vn/api/health` & Worker `/health` (note `X-Request-Id`) | Vercel Instant Rollback + `cd cloudflare/d1-worker && npx wrangler rollback` |
| **D1 Unreachable / Corruption** | SEV-1 | Worker `/health` (`db: "unreachable"`) & `cloudflarestatus.com` | Restore via `wrangler d1 time-travel restore wordnest-db --bookmark=<BOOKMARK>` (pre-launch bookmark: `00000374-00000002-00005150-423413da790b3f6c1556df0e6b792a50`) |
| **PayOS Webhook Delay** | SEV-2 | Admin `GET /api/admin/system-health` (`lastCronRun`, `payosConfigured`) | Run `POST /api/billing/reconcile`; for late-settled expired orders (`MEDIUM-5`), verify PayOS dashboard and use Admin Manual-Fulfill |
| **Gemini Outage / Cost Spike** | SEV-2 | Google AI Studio quota & Worker logs | Direct-D1 routes auto-refund failed quota; `tutor-tts` falls back to 0đ Edge Neural |
| **Resend OTP Outage** | SEV-2 | Resend Dashboard & `/api/auth/providers` | Existing password login continues; check Resend domain SPF/DKIM status |
| **Suspected Secret Leak** | SEV-1 | Audit logs & Cloudflare/Vercel logs | Revoke leaked key at provider; rotate `WORKER_SECRET`/`SESSION_SECRET` in lockstep on Worker + Vercel |
