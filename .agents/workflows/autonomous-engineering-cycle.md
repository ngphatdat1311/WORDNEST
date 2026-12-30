---
description: Standard autonomous engineering execution cycle for WordNest completion and maintenance
---

# WordNest Autonomous Engineering Workflow

Use this workflow for every engineering batch on WordNest.

## Execution Loop
`INSPECT → PLAN → IMPLEMENT → TEST → REVIEW → DOCUMENT → CONTINUE`

### 1. INSPECT
- Check `git status`, `git branch`, and recent `git log -n 5`. Never touch unrelated user files.
- Read `docs/ai-engineering/TASK_BACKLOG.md` and `docs/launch-playbook/SESSION_HANDOFF.md`.
- Select the highest-priority safe task (`P0` → `P1` → `P2` → `P3`) with no unresolved blockers.

### 2. PLAN
- Read the exact target files (both Next.js and Cloudflare D1 Worker if applicable).
- Identify regression risks, security/RBAC implications, and `local_file` vs `D1` parity requirements.
- Define concrete verification criteria (unit/integration test + browser check if user-facing).

### 3. IMPLEMENT
- Make the smallest, cleanest, root-cause fix without unrelated refactoring.
- Preserve existing comments, docstrings, and backward compatibility.
- Add or update automated tests in `tests/*.test.ts` covering both positive and negative/edge cases.

### 4. TEST
- Run targeted tests first, then the full gate:
  ```bash
  npx tsc --noEmit && npx tsc -p cloudflare/d1-worker/tsconfig.json --noEmit && npm run lint && npm test
  ```
- For UI or end-to-end flows, run live browser verification (Playwright / Antigravity Browser) on Desktop (`1440x900`) and Mobile (`390x844`), checking console errors, failed network requests, layout overflow, and persistence.

### 5. REVIEW
- Inspect `git diff` carefully for unintended edits, leaked secrets, or regressions.
- Confirm 0 new lint warnings, 0 TypeScript errors, 0 failing or skipped tests.

### 6. DOCUMENT
- Update task status and evidence in `docs/ai-engineering/TASK_BACKLOG.md`.
- Update `docs/ai-engineering/TEST_REPORT.md` / `SECURITY_REPORT.md` / `MASTER_PLAN.md` as relevant.
- Prepend a concise session entry to `docs/launch-playbook/SESSION_HANDOFF.md` at session end.

### 7. CONTINUE
- Record the next highest-priority safe task and proceed autonomously unless a protected action or Owner decision is required.
