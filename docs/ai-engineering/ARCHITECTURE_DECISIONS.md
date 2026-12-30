# WordNest v3.4.0 — Architecture Decision Records (ADRs)

**Last Updated:** 2026-12-30

---

## ADR-001: Cross-Tab Logout Must Reset In-Memory Zustand State Immediately
- **Status:** Accepted & Implemented (`ARCH-001`)
- **Context:** When Tab 1 logs out, it clears `wn_last_auth_uid` and wipes IndexedDB, then broadcasts `logout` via `BroadcastChannel`. Previously, Tab 2 cleared `authState.user` but left User A's Zustand store intact in RAM. If User B logged into Tab 2, `prevUid === null` caused `hydrateUserProgressWithIsolation` to treat User A's RAM state as pre-auth legacy data and merge/push it into User B's D1 account.
- **Decision:** In `useCloudAuthSync.ts`, the `subscribeCrossTabAuthSync` handler resets `useWordNestStore` via `buildCleanUserStoreState()` inside `runWithRemoteGuard` and clears `staticExamExplanationsCache` immediately on `logout` or cross-user `login`.
- **Consequences:** Zero cross-account RAM leakage across tabs; slight visual reset on inactive tabs upon logout (desired security behavior).

## ADR-002: Gate Offline Pending-Grades Flusher on Post-Hydration User Identity
- **Status:** Accepted & Implemented (`ARCH-002`)
- **Context:** `handleLoginSuccess` updated `authState.user` synchronously while `hydrateUserProgressFromDb` ran asynchronously (including account-switch `localStorage` purge). `AppShell`'s `createGlobalPendingGradesFlusher` effect fired immediately on `authenticatedUserId`, racing the purge and risking submitting User A's queued offline exam under User B's session cookie.
- **Decision:** Expose `authHydratedUserId` from `useCloudAuthSync` (set ONLY after `hydrateUserProgressWithIsolation` completes for `user.id`) and gate both flusher startup and `onGraded` store commits on `activeAuthUserIdRef.current === targetUid`.
- **Consequences:** Offline pending grades flush ~100–300ms later (post-hydration) with zero cross-account contamination risk.

## ADR-003: Re-Merge Fresh Local State on In-Flight D1 Sync Completion
- **Status:** Accepted & Implemented (`ARCH-003`)
- **Context:** `syncAuthProgressConflictFree` snapshotted local state at `t0` and called `importBackup(payloadToPush, 'replace')` after `PUT /api/auth/progress` resolved. Any local edit made while `PUT` was in-flight (`localMutationSeq !== startSeq`) was overwritten before the follow-up sync could upload it.
- **Decision:** Inside `createAuthProgressSyncController`, check `localMutationSeq !== startSeq` when `applyMergedLocal(merged)` runs; if local edits occurred in-flight, apply `mergeWordNestBackups(opts.getLocalSnapshot(), merged)` instead of blindly replacing with the `t0` payload.
- **Consequences:** Preserves every in-flight local edit while keeping the follow-up CAS sync clean and deterministic.

## ADR-004: Bounded Boolean Skip Flag in `sync-coordinator.ts`
- **Status:** Accepted & Implemented (`ARCH-005`)
- **Context:** `markSkipNextAutoSync()` incremented an unbounded integer counter `skipAutoSyncCount`. When called inside `runWithRemoteGuard(...)`, the Supabase auto-sync subscriber returned early before consuming the counter, leaking `+1` per D1 sync and silently suppressing subsequent real user edits.
- **Decision:** Replace `skipAutoSyncCount` with a single boolean `skipNextAutoSync` plus `clearSkipNextAutoSync()`.
- **Consequences:** Eliminates unbounded skip accumulation while preserving 1-tick self-echo suppression for manual Supabase syncs.

## ADR-005: Additive Forward-Only D1 Index Migration (`0015_query_indexes.sql`) + Partial-Index Query Predicates
- **Status:** Accepted & Implemented locally (`ARCH-009`, `ARCH-013`, `ARCH-014`); Production apply pending Owner approval
- **Context:** `EXPLAIN QUERY PLAN` against `schema.sql` proved that `WHERE LOWER(email) = LOWER(?)` bypassed SQLite partial index `idx_users_lower_email (WHERE email IS NOT NULL)`, `COALESCE(paid_at, ...)` bypassed `idx_orders_paid_at`, `LEFT JOIN ... OR` full-scanned `teacher_classes`, and Admin lists lacked `created_at` indexes.
- **Decision:** Fix query predicates in Worker code (`email IS NOT NULL AND ...`, `paid_at >= ?`, indexed `UNION`), chunk `export-snapshot` `IN(...)` to `<= 80` bound params, and add idempotent `0015_query_indexes.sql` (`CREATE INDEX IF NOT EXISTS` only, zero table rebuilds).
- **Consequences:** Full index coverage verified by automated `EXPLAIN QUERY PLAN` unit tests; 100% backward compatible with existing Production D1 data.

## ADR-006: Retain `electron-updater@^6.8.9` Despite Non-Exploitable Transitive `semver` Advisory
- **Status:** Accepted (`TD-010`)
- **Context:** `npm audit --omit=dev` flags 2 moderate entries tied to `semver` (`GHSA-rfgr-cjwv-66j6`, ReDoS) nested inside `optionalDependencies` `electron-updater`. `npm audit fix` proposes a breaking downgrade to `6.6.8`.
- **Decision:** Keep `electron-updater@^6.8.9` pinned. It is excluded from Web builds and only parses trusted release version tags from `ngphatdat1311/WORDNEST-releases`.
- **Consequences:** Preserves Electron 43 packaging and 3-OS self-updater stability with zero real-world exploit exposure.
