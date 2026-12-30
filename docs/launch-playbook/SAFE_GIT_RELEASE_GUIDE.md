# WORDNEST v3.4.0 — Safe Git Staging & Release Commit Guide (Prompt 10/10)

> **CRITICAL WARNING:** **NEVER run `git add -A` or `git add .` blindly!**
> Four untracked Owner social-media directories exist in the repository root and MUST remain untracked and untouched:
> - `wordnest-social-account-setup/`
> - `wordnest-social-brand/`
> - `wordnest-social-content-plan/`
> - `wordnest-social-production/`

---

## 1. Pre-Staging Inspection Commands (Read-Only)

Run these commands first to review all modified and untracked files before staging anything:

```bash
git branch --show-current
git status --short
git diff --stat
git diff --check
```

Verify no `.env*` secrets, `.backups/`, or temporary data files appear in `git status --short`:
```bash
git status --short | grep -E "\.env|wordnest-social-|\.backups|wordnest-auth-db\.json" || echo "Clean"
```

---

## 2. Recommended Scoped Staging by Subsystem

Stage files explicitly by subsystem (never using `git add -A` or `git add .`):

### Commit 1 — Cloudflare D1 Worker, Schema & Migration `0015`
```bash
git add cloudflare/d1-worker/schema.sql \
        cloudflare/d1-worker/migrations/0015_query_indexes.sql \
        cloudflare/d1-worker/src/
git diff --cached --stat
git diff --cached --check
# git commit -m "hardening(worker): RBAC, kill-switch parity, D1 chunking & migration 0015 indexes"
```

### Commit 2 — Next.js API Security, Error Sanitization & Commercial/Auth Hardening
```bash
git add src/app/api/ src/lib/ next.config.ts
git diff --cached --stat
git diff --cached --check
# git commit -m "security(api): TD-004 error sanitizer, RBAC/club_leader gating, rate limits & PayOS parity"
```

### Commit 3 — Frontend Learning Engine, UX/UI, Accessibility, PWA & Electron
```bash
git add src/app/globals.css src/components/ src/store/ src/types/ public/sw.js electron/
git diff --cached --stat
git diff --cached --check
# git commit -m "feat(ux): learning engine QA, WCAG 2.2 AA polish, PWA offline shell & Electron resilience"
```

### Commit 4 — Scripts, Regression Test Suites & Documentation
```bash
git add scripts/ tests/ .agents/ docs/ai-engineering/ docs/launch-playbook/
git diff --cached --stat
git diff --cached --check
# git commit -m "test(docs): Prompt 1-10 regression suites (852 tests), 7-viewport E2E & launch playbook"
```

---

## 3. Final Verification Before Push

After staging (and before pushing to `origin main`):
1. Confirm `wordnest-social-*` directories are still listed as untracked (`??`) and NOT staged (`A `):
   ```bash
   git status --short | grep "wordnest-social-"
   ```
2. Confirm no secrets or `.env*` files are in the staged diff:
   ```bash
   git diff --cached --name-only | grep -E "^\.env|secret|credential" || echo "No secret files staged"
   ```
3. Run the commercial cleanliness & test gates one final time before `git push origin main`:
   ```bash
   npm run verify:commercial && npm test
   ```
