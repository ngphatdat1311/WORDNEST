---
description: Full local quality, security, build, and real-browser verification workflow for WordNest
---

# WordNest Release & Product Verification Workflow

Run this workflow before declaring any milestone or release candidate ready.

## 1. Static, Unit & Integrity Gates
```bash
npx tsc --noEmit
npx tsc -p cloudflare/d1-worker/tsconfig.json --noEmit
npm run lint
npm test
npm run verify:commercial
npm run verify:toeic
npm run preflight:prod
```

## 2. Commercial & Desktop Build Gates
```bash
npm run build:commercial
npm run build:electron
```

## 3. Automated E2E Suite
```bash
COMMERCIAL_BUILD=true NEXT_PUBLIC_COMMERCIAL_BUILD=true npm run test:e2e
```

## 4. Real-Browser Interactive Verification (Desktop 1440×900 & Mobile 390×844)
Start local server in isolated local-file mode (never using production data):
```bash
WORDNEST_AUTH_MODE=local_file WORDNEST_D1_WORKER_URL="" WORDNEST_D1_API_SECRET="" WORDNEST_CLOUD_URL="" WORDNEST_DEV_AUTO_LOGIN=1 npm run dev
```
Verify in a real browser:
- Public marketing & legal pages (`/`, `/gioi-thieu`, `/bang-gia`, `/huong-dan`, `/chinh-sach-bao-mat`, `/dieu-khoan`, `/chinh-sach-hoan-tien`)
- Authentication (login / logout / invalid credentials / protected route handling)
- Student learning flows (Home, Vocabulary FSRS review, Exam library, Exam taking & grading, Custom exam builder)
- AI Tutor (Cô My panel, streaming/fallback behavior)
- Teacher Portal (`/giao-vien`) & Admin Portal (RBAC & System Config)
- Billing modal & error/recovery states
- Assert: 0 console errors, 0 uncaught page errors, 0 broken images, 0 horizontal overflow on Mobile `390×844`.
