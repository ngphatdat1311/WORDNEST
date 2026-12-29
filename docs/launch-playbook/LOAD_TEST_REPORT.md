# WordNest v3.4.0 — Controlled Multi-User Load & Capacity Validation Report

**Date:** 2026-12-29  
**Branch:** `feature/release-validation` → `integration/wordnest-production-readiness`  
**Environment:** Controlled isolated local Next.js 16.4.6 standalone production server (`PORT=3199`, `NODE_ENV=production`, temp `WORDNEST_DATA_DIR`, 100 synthetic learner accounts) + Cloudflare D1 Worker (`workerModule.fetch`) backed by in-memory SQLite (`schema.sql`)  
**Production Impact:** **ZERO** (no production endpoints, no real user accounts, no real payment/AI provider traffic)

---

## 1. Capacity Distinction (Critical Commercial Baseline)

Do **not** conflate these three very different capacity profiles:

| Metric | Target | What It Means for WordNest | Evidence Status |
| :--- | :--- | :--- | :--- |
| **300 Registered Accounts** | ~5–15 active users at peak | Trivial for Next.js + Cloudflare D1 + R2 | **Verified locally** (100 concurrent synthetic users sustained with 0% error) |
| **300 Daily Active Users (DAU)** | ~15–45 concurrent users during peak evening study hours (20:00–22:00 VN) | Well within measured `c30`–`c50` envelope (p95 ≤ 95 ms reads, ≤ 321 ms writes) | **Verified locally** (`c10`/`c30`/`c50` all 0.00% error) |
| **300 Concurrent Users (Simultaneous Requests)** | 300 simultaneous HTTP requests in the same second | **NOT measured locally** (tested up to `c100`). Requires real staging/production Cloudflare D1 write-serialization + Gemini RPM quota testing before claiming 300 simultaneous users. | **UNVERIFIED** (honestly scoped — do not claim 300 concurrent) |

---

## 2. Next.js Standalone Production Server Measurements (`local_file` mode)

Server RSS memory: **107.8 MB** (idle after startup) → **211.0 MB** (after all concurrency waves + 10 concurrent scrypt logins).  
All waves below achieved **0.00% error rate** (`0` HTTP 5xx, `0` HTTP 4xx, `0` timeouts).

### 2.1 `GET /api/health` (Read-Only Health Probe)
| Concurrency | Requests | 2xx | Error Rate | p50 (ms) | p95 (ms) | p99 (ms) | Max (ms) | Throughput (req/s) | Server RSS (MB) |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **10** | 10 | 10 | 0.00% | 30.69 | 51.31 | 51.31 | 51.31 | 183.8 | 113.8 |
| **30** | 30 | 30 | 0.00% | 46.79 | 62.54 | 62.55 | 62.55 | 462.9 | 123.7 |
| **50** | 50 | 50 | 0.00% | 61.27 | 95.51 | 95.94 | 95.94 | 511.9 | 132.6 |
| **100** | 100 | 100 | 0.00% | 217.16 | 253.84 | 258.75 | 258.77 | 380.3 | 137.6 |

### 2.2 `GET /api/auth/me` (Authenticated Session Verification + Plan Entitlement)
| Concurrency | Requests | 2xx | Error Rate | p50 (ms) | p95 (ms) | p99 (ms) | Max (ms) | Throughput (req/s) | Server RSS (MB) |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **10** | 10 | 10 | 0.00% | 38.62 | 45.92 | 45.92 | 45.92 | 215.5 | 138.4 |
| **30** | 30 | 30 | 0.00% | 58.76 | 60.07 | 60.30 | 60.30 | 486.4 | 141.0 |
| **50** | 50 | 50 | 0.00% | 81.15 | 81.79 | 81.80 | 81.80 | 603.8 | 143.0 |
| **100** | 100 | 100 | 0.00% | 136.48 | 140.42 | 140.44 | 140.45 | 695.1 | 148.1 |

### 2.3 `PUT /api/auth/progress` (Concurrent Learning Progress Writes)
| Concurrency | Requests | 2xx | Error Rate | p50 (ms) | p95 (ms) | p99 (ms) | Max (ms) | Throughput (req/s) | Server RSS (MB) |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **10** | 10 | 10 | 0.00% | 73.27 | 111.50 | 111.50 | 111.50 | 87.8 | 149.9 |
| **30** | 30 | 30 | 0.00% | 156.10 | 187.58 | 190.32 | 190.32 | 148.7 | 153.1 |
| **50** | 50 | 50 | 0.00% | 263.13 | 320.84 | 324.48 | 324.48 | 151.5 | 158.2 |
| **100** | 100 | 100 | 0.00% | 267.99 | 463.39 | 475.71 | 475.76 | 208.3 | 175.3 |

### 2.4 `GET /api/chat/conversations` (Authenticated In-App Chat Read)
| Concurrency | Requests | 2xx | Error Rate | p50 (ms) | p95 (ms) | p99 (ms) | Max (ms) | Throughput (req/s) | Server RSS (MB) |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **10** | 10 | 10 | 0.00% | 34.17 | 34.58 | 34.58 | 34.58 | 279.7 | 176.8 |
| **30** | 30 | 30 | 0.00% | 62.22 | 62.82 | 63.05 | 63.05 | 473.0 | 178.4 |
| **50** | 50 | 50 | 0.00% | 92.51 | 93.03 | 93.03 | 93.03 | 526.1 | 178.4 |
| **100** | 100 | 100 | 0.00% | 194.00 | 195.88 | 195.91 | 195.91 | 503.5 | 189.6 |

### 2.5 `POST /api/auth/login` (CPU-Bound `scrypt` Password Verification)
| Concurrency | Requests | 2xx | Error Rate | p50 (ms) | p95 (ms) | p99 (ms) | Max (ms) | Throughput (req/s) | Server RSS (MB) |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **10** | 10 | 10 | 0.00% | 366.94 | 383.62 | 383.62 | 383.62 | 26.0 | 211.0 |

---

## 3. Cloudflare D1 Worker Combined Workload (SQLite-Backed `workerModule.fetch`)

Each virtual user executed **3 operations in sequence**: `GET /public/auth/me` + `PUT /public/progress` + `POST /api/commercial/quota` (atomic quota deduction).

| Concurrency | Total Ops | 2xx | Error Rate | p50 (ms) | p95 (ms) | p99 (ms) | Max (ms) | Throughput (ops/s) |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **10** | 30 | 30 | 0.00% | 9.88 | 12.95 | 13.65 | 13.65 | 1,133.5 |
| **30** | 90 | 90 | 0.00% | 5.88 | 9.92 | 10.80 | 10.80 | 4,829.2 |
| **50** | 150 | 150 | 0.00% | 7.31 | 18.14 | 19.05 | 19.19 | 5,091.9 |
| **100** | 300 | 300 | 0.00% | 15.65 | 35.49 | 37.05 | 37.41 | 5,198.5 |

---

## 4. Bottleneck & Production Risk Observations

1. **Auth Login (`scrypt`):** Intentionally CPU-bound (~37 ms/hash single-threaded; ~367 ms p50 at 10 concurrent logins on local Node). On Cloudflare Workers Free (10 ms CPU limit per request), PBKDF2-SHA256 / WebCrypto password verification in Worker should be monitored on real staging traffic; Workers Paid ($5/month) raises CPU time to 30 seconds if needed.
2. **Gemini API Provider Limits (External — Not Load-Tested Here):** Live Gemini RPM/TPM limits depend on the Owner's real Google Cloud billing tier and hard quota caps (`FOUNDER_LAUNCH_HANDBOOK.md` recommends `60 RPM` initially + `$40/month` budget alert). Static 4-layer explanations (2,400 questions) and Edge Neural TTS fallback ensure zero core-app outage even if Gemini returns `429`.
3. **Cloudflare D1 Real-Network Latency:** Local SQLite measures CPU/serialization overhead without WAN RTT (~20–60 ms additional RTT expected between Vercel/VPS and Cloudflare D1 in production).
4. **D1 100 KB Inline SQL Limit (`MR-15`):** Empirically confirmed via `wrangler 4.177.0` (`tests/d1-payload-limits-repro.test.ts` — 3/3 PASS): 95 KB passes, 105 KB fails with `SQLITE_TOOBIG` on `d1 execute --file`. Production DR restores MUST use `wrangler d1 time-travel restore`.
