# WORDNEST v3.4.0 — Monitoring, Alerting & Incident Response Plan (Prompt 9/10)

**Last Updated:** 2026-12-30
**Scope:** Production Web (`https://www.wordnest.io.vn`), Cloudflare D1 Worker (`wordnest-d1-api`), Cloudflare D1 & Private R2, PayOS Billing, Resend OTP, Gemini AI Tutor, PWA, and Electron Desktop.

---

## 1. Launch Monitoring Coverage

| Signal | Endpoint / Source | Threshold / Alert Trigger | Owner Setup Required |
|---|---|---|---|
| **Web Availability** | `GET https://www.wordnest.io.vn/api/health` | Non-200 or timeout `> 5s` for 2 consecutive checks (1–5 min interval) | UptimeRobot / BetterStack |
| **Worker & D1/R2 Health** | `GET https://wordnest-d1-api.wordnest-phatdat.workers.dev/health` | `ok !== true`, `db !== "ok"`, or `r2Bound !== true` | UptimeRobot / Cloudflare Alerts |
| **Admin System Health** | `GET /api/admin/system-health` | `status === "degraded"` or `healthy === false` | Admin Portal Dashboard |
| **Worker Errors & Latency** | Cloudflare Workers Observability (`wrangler.toml` `observability.enabled = true`) | 5xx error rate `> 1%` over 5 min or p95 latency `> 2,000ms` | Cloudflare Dashboard Alert |
| **PayOS Webhook & Reconcile** | Cron `*/5 * * * *` logs + Admin Commercial Cockpit pending orders | Any pending order stuck `> 30 min` after user reports payment, or webhook 5xx spike | Admin Cockpit + Worker Logs |
| **Auth / Abuse / Rate Limits** | Worker & Vercel logs (`401`/`403`/`429` spikes) | Sudden spike in `429` or failed OTP/login attempts | Vercel / Cloudflare Logs |
| **AI Provider & Quota Spend** | Admin Telemetry tab (`/api/admin/telemetry`) + Google Cloud Billing | Daily token/request warn threshold crossed or GCP budget alert (`50%`, `80%`, `100%`) | GCP Billing Budget Alert |

---

## 2. Incident Severity Levels & Response Playbook

| Severity | Definition & Examples | Detection | Immediate Containment | Recovery & Communication |
|---|---|---|---|---|
| **P0 — Critical** | Complete site/Worker outage; confirmed cross-user data breach; payment integrity failure (paid order not credited at scale or forged webhook accepted); database corruption. | Uptime alert, Worker 5xx spike, Admin/user report. | 1. Enable Admin **Maintenance Mode** (`/admin` → System Config) or disable affected kill-switch (`enablePayosCheckout`, `enableAiTutor`, `enableCommunityChat`).<br>2. Rotate compromised secrets immediately if credential leak suspected.<br>3. Notify Owner immediately (`< 15 min`). | Roll back Vercel/Worker per `ROLLBACK_AND_RECOVERY_PLAN.md`; for DB corruption, restore D1 Time Travel bookmark; publish status banner to users; complete blameless post-incident review within 48h. |
| **P1 — High** | Major feature unavailable (TOEIC exam loading, AI Tutor outage, PayOS webhook delayed, Teacher Portal down, OTP email failure). | Admin System Health `degraded`, Telemetry/Worker logs, user support tickets. | 1. Isolate failing subsystem via `featureFlags` (e.g., `enableAiTutor=false` if Gemini quota exhausted; fallback to static explanations).<br>2. For delayed PayOS webhooks, run manual **Đối soát đơn treo** (`POST /api/billing/reconcile`) or manual approval with mandatory reason + idempotency key. | Apply targeted fix or rollback; display Admin System Banner explaining ETA; verify recovery via smoke probes. |
| **P2 — Medium** | Partial degradation (single exam audio asset slow, CSV export warning, secondary admin tab error, mobile layout glitch). | User feedback tab, Sentry/logs, Admin review. | Log issue in `TASK_BACKLOG.md`; provide workaround to affected user if needed. | Fix in next scheduled release; verify with regression test. |
| **P3 — Low** | Cosmetic UI polish, minor copy typo, non-blocking warning. | Internal QA or user suggestion. | Track in backlog. | Bundle into routine polish update. |

---

## 3. Built-In Emergency Kill Switches (Zero-Deploy Containment)
Admins with `owner` scope can toggle these live in **Admin Portal → Cấu hình hệ thống** (`/api/admin/system-config`, persisted in D1 `app_settings.system_config_v1` with 1-click rollback history):
- `maintenanceMode.enabled`: Displays maintenance screen to learners while preserving Admin bypass.
- `featureFlags.enablePayosCheckout`: Immediately halts new PayOS checkouts on both Next.js and Worker (`503 CHECKOUT_DISABLED`).
- `featureFlags.enableAiTutor`: Immediately halts live AI Tutor requests on both Next.js and Worker (`503`).
- `featureFlags.enableCommunityChat`: Immediately halts community chat on both Next.js and Worker (`503 CHAT_DISABLED`).
- `featureFlags.enableSelfSignup`: Immediately halts new self-signup OTP requests and verifications (`503 SIGNUP_DISABLED`).
