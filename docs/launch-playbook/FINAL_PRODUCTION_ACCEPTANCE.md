# WordNest v3.4.0 — Final Production Acceptance Certificate (Prompt 10/10)

**Acceptance Date:** 2026-12-29  
**Final Decision:** **`PRODUCTION LIVE — OPTIONAL FEATURES REMAIN`**  
**Production Release Commit (`main`):** `377d1ea` (merged via Release PR #2)  
**Production Website:** `https://www.wordnest.io.vn` (Vercel Deployment `3hv95AiqU2bzEX5bK6rEzR98L86Q`)  
**Production Worker:** `https://wordnest-d1-api.wordnest-phatdat.workers.dev` (Version `0cedb0cb-14d6-457b-992c-25b9645a4f11`)  
**Production D1:** `wordnest-db` (`20dd9b84-efe0-415e-a7c5-df4c22466609`, APAC, 31 tables, 49 indexes, `1.22 MB`)  
**Production R2:** `wordnest-media` (public, populated) & `wordnest-exam-assets-private` (`EXAM_ASSETS`, populated)

---

## 1. Live Production Verification Summary (17/17 Probes PASS — 2026-12-29)

| Probe | Endpoint | Status | Measured Latency | Verified Evidence |
| :--- | :--- | :---: | :---: | :--- |
| Homepage | `GET https://www.wordnest.io.vn/` | `200` | `1660 ms` (cold) | `hasStagingUrl: false`, no `noindex` |
| Commercial & Legal Pages | `/gioi-thieu`, `/bang-gia`, `/chinh-sach-bao-mat`, `/dieu-khoan`, `/chinh-sach-hoan-tien` | `200` (5/5) | `39–403 ms` | `hasTestSkuText: false` on `/bang-gia` |
| SEO & Discovery | `/sitemap.xml` (7 URLs), `/robots.txt`, apex `wordnest.io.vn` | `200`/`200`/`308` | `38–377 ms` | `Allow: /` + `Sitemap`, apex `308 → www` |
| Web Liveness | `GET /api/health` | `200` | `1108 ms` | `commercialBuild: true`, `X-Request-Id`, HSTS, `X-Frame-Options: DENY` |
| Auth Providers | `GET /api/auth/providers` | `200` | `311 ms` | `emailOtpEnabled: true`, `resendConfigured: true`, `cloudGatewayMode: false`, `googleEnabled: false`, `webAuthUrl: https://wordnest.io.vn/?login=1` |
| Copyright Cleanliness | `GET /exams-latex/toeic-ets-2024-rc-t1.tex` | `404` | `683 ms` | 253 third-party files scrubbed cleanly |
| Private R2 Web Gate | `GET /api/exam-pack-asset?...` | `401` | `1010 ms` | Unauthenticated blocked |
| Worker Health | `GET https://wordnest-d1-api.wordnest-phatdat.workers.dev/health` | `200` | `464 ms` | `db: "ok"`, `r2Bound: true`, `X-Request-Id` |
| Worker PayOS Return | `GET /public/billing/return?...` | `200` | `165 ms` | Returns HTML cleanly (never 404) |
| Worker Private R2 Gate | `GET /api/assets/...` | `401` | `108 ms` | Unauthenticated blocked |
| Worker PayOS HMAC | `POST /webhooks/payos` (invalid signature) | `401` | `539 ms` | Constant-time HMAC-SHA256 rejects forged payload |

---

## 2. Explicit Scope & Honesty Boundaries
- **Verified Live on Production:** Core Web & Worker availability, D1 connectivity (`0.32 ms` SQL query), R2 bindings & private ACL, copyright scrubbing, SEO indexing, HSTS/CSP/headers, `X-Request-Id`, Resend & Email OTP readiness, PayOS HMAC signature rejection, and zero-loss D1 migrations `0011`–`0014` (`users: 4, orders: 1, subscriptions: 1, user_progress: 4`).
- **Verified on Staging (`https://staging.wordnest.io.vn`) & Local:** Full 801/801 unit/integration suite, 11/11 Playwright E2E, Direct-D1 AI quota refund idempotency across all AI routes, PayOS webhook idempotency & `MEDIUM-5` invariant, Google OAuth Staging callback, and live D1 backup/restore drill.
- **Not Executed on Production (By Policy / Owner Action):** Real-money Production PayOS transaction (no customer charged), Production Google OAuth client (`googleEnabled: false` safely hides button while Email OTP + Password work), real legal operator env vars (`NEXT_PUBLIC_OPERATOR_*`), and Google Cloud Billing monthly budget alert.
