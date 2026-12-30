# WordNest v3.4.0 — Teacher Portal & Educational Operations Audit (`TCH-001`..`TCH-004`)

**Audit Date:** 2026-12-30
**Scope:** `/giao-vien` (`TeacherClubPortal.tsx`), `/api/teacher/classes{/route.ts,/[id]/route.ts}`, `/api/learner/assignments/route.ts`, `src/lib/teacher-portal-db.server.ts`, and `cloudflare/d1-worker/src/teacher-routes.ts`.

---

## 1. Verified Isolation & Security Controls
- **Role & Cache-Bypass Enforcement:** `requireTeacherOrAdminUser` calls `requireAuthenticatedUser(req, { bypassCache: true })`, blocking normal learners with `403` and immediately cutting off demoted/disabled teachers.
- **Cross-Teacher Class Isolation:** `listTeacherClasses`, `importMembersFromCsv`, `createClassAssignment`, and `reallocateClassSeat` strictly enforce `cls.ownerUserId === params.actorUserId` for non-admin teachers.
- **Learner Assignment Isolation & Score Protection:** `GET /api/learner/assignments` returns only assignments for classes where the learner has an `active` membership; no teacher endpoint can mutate learner `user_progress` or exam scores.
- **No Password/Role Overwrite on CSV Import:** Existing emails are skipped; newly provisioned accounts are strictly `role: 'learner'`; `club` plan grants require Admin `billing_ops` scope.

---

## 2. Implemented Fixes (`TCH-001`..`TCH-004`)

| ID | Priority | Files | Root Cause & Resolution |
| :--- | :---: | :--- | :--- |
| **TCH-001** | **P1** | `src/components/TeacherClubPortal.tsx`, `src/lib/teacher-portal-db.server.ts` | **CSV Export Formula Injection (CWE-1236) & Import Edge Cases:** `handleExportAccountsCsv` exported unquoted cells without neutralizing `[=+\-@\t\r]`; `STRICT_ROSTER_EMAIL_RE` allowed leading `+`/`-`; `parseRosterCsv` didn't strip UTF-8 BOM `\uFEFF` or deduplicate duplicate MSSV across different emails. **Fix:** Added CWE-1236 neutralization + RFC-4180 quoting in export, disallowed leading `+`/`-` in email regex, stripped `\uFEFF`, and deduplicated emails and MSSV independently. |
| **TCH-002** | **P1** | `cloudflare/d1-worker/src/teacher-routes.ts` | `mapMemberRow` omitted `grantedClubEntitlement: false` in D1 mode (leaving it `undefined`), risking unintended `club` revocation on seat reallocation. **Fix:** Explicitly emit `grantedClubEntitlement: Number(r.granted_club_entitlement || 0) === 1`. |
| **TCH-003** | **P2** | `src/lib/teacher-portal-db.server.ts`, `cloudflare/d1-worker/src/teacher-routes.ts` | Revoked students could immediately self-rejoin via the static 6-character `joinCode`. **Fix:** Blocked self-rejoin (`403`) when a `status === 'revoked'` membership exists for the same `userId` or verified `email`. |
| **TCH-004** | **P2** | `src/components/TeacherClubPortal.tsx` | Switching classes left Class A's `provisionedAccounts` visible/exportable under Class B; `loadClasses` failed silently on HTTP/network errors. **Fix:** Cleared `provisionedAccounts` on class switch and surfaced error notices in `loadClasses`. |
