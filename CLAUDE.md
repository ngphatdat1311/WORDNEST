# WordNest v3.4.0 — AI Tool Entry Point

This repository is **WordNest v3.4.0** (Next.js 16 + React 19 + TypeScript + Tailwind CSS v4, Cloudflare Workers/D1/R2, Electron 43, PayOS VietQR, Gemini AI Tutor "Cô My", Chrome Extension MV3).

Before making any edits, read these authoritative documents in order:
1. **`AGENTS.md`** — Project conventions, Cô My tutor rules, exam workflows, local dev & live testing mandates.
2. **`.agents/rules/wordnest-engineering-policy.md`** — Commercial/brand invariants, security/RBAC rules, protected actions, and mandatory verification gates.
3. **`docs/INDEX.md`** — Active documentation map vs. historical archive (`docs/archive/`).
4. **`docs/ai-engineering/SYSTEM_MAP.md`** — End-to-end architecture and module overview.
5. **`docs/ai-engineering/BACKEND_MODULE_INDEX.md`** — Scannable domain-by-domain backend route & module index.

Verification gates before finishing work:
`npx tsc --noEmit && npx tsc -p cloudflare/d1-worker/tsconfig.json --noEmit && npm run lint && npm test && npm run verify:commercial`
