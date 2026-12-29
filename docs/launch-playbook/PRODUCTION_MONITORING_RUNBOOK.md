# WordNest v3.4.0 — Production Monitoring & Observability Runbook

---

## 1. Health & Telemetry Endpoints

| Probe | Endpoint | Auth | What It Checks |
| :--- | :--- | :---: | :--- |
| **Web Liveness** | `GET /api/health` | Public | HTTP `200`, `commercialBuild: true`, `X-Request-Id` header, `Cache-Control: no-store` |
| **Worker + D1 + R2 Health** | `GET /health` (Worker) | Public | Live `SELECT 1` D1 probe (`db: "ok"` or HTTP `503`), `r2Bound: true`, `X-Request-Id` |
| **Deep Internal Diagnostics** | `GET /api/admin/system-health` | Admin (`sys_ops`/`owner`) | Worker D1 latency (`d1LatencyMs`), `privateR2Bound`, `payosConfigured`, `resendConfigured`, **`testSkuEnabled`** (must be `false` in Prod!), `lastCronRun` |
| **Error & Event Telemetry** | Opt-in Sentry + PostHog (`src/lib/observability-core.ts`) | Env-gated | Automatic PII/secret redaction (`email`, `phone`, `otp`, `password`, `token`, `API keys`, `JWT`) |
| **Worker Traces & Logs** | Cloudflare Workers Observability (`wrangler.toml:6-10`) | Cloudflare Dashboard | Structured JSON error logs with `requestId`, `method`, `path`, `errorName` (zero secrets/PII) |

---

## 2. Recommended Free-Tier Alerting & Thresholds

Configure external uptime monitors (e.g., UptimeRobot / BetterStack Free — 5-minute interval, 0 VND):
1. `https://www.wordnest.io.vn/api/health` → alert if non-200 for 2 consecutive checks (`SEV-1`).
2. `https://wordnest-d1-api.wordnest-phatdat.workers.dev/health` → alert if non-200 or `db !== "ok"` (`SEV-1`).

| Signal | Threshold | Severity | Action |
| :--- | :--- | :---: | :--- |
| `/health` or `/api/health` down | `>= 2` consecutive failures | **SEV-1** | Execute Incident Response §DB/Deployment |
| HTTP 5xx rate | `> 2%` over 5 min | **SEV-1** | Check `X-Request-Id` in Cloudflare/Vercel logs; rollback if recent deploy |
| `lastCronRun` stale | `> 20 min` since last PayOS cron | **SEV-2** | Run manual `POST /api/billing/reconcile` & inspect Worker cron logs |
| `testSkuEnabled === true` in Prod | Any occurrence after launch | **SEV-1** | Immediately set `WORDNEST_ENABLE_2K_TEST_SKU=0` on Worker & Vercel |
| Gemini 429/5xx or quota refund spike | `> 20%` failed AI calls in 15 min | **SEV-2** | Check Google AI Studio billing/RPM cap; verify Direct-D1 refunds active |
| Resend OTP delivery errors | `> 5` HTTP 503s in 10 min | **SEV-2** | Inspect Resend Dashboard domain/quota status |
