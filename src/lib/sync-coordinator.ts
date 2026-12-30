/**
 * Module-level Cloud Sync Coordinator.
 * Serializes all Supabase sync operations (background auto-sync in AppShell + manual syncs
 * in ProgressView) so single-use Supabase refresh tokens are NEVER raced concurrently,
 * and allows manual syncs to suppress redundant follow-up auto-sync ticks cleanly.
 */

let syncTail: Promise<unknown> = Promise.resolve();
let skipNextAutoSync = false;

/**
 * Runs an async sync operation strictly serialized behind any in-flight sync.
 * Callers should read fresh `cloudSync` credentials INSIDE `task` (e.g. via
 * `useWordNestStore.getState().cloudSync`) so rotated refresh tokens from an earlier
 * sync are always visible to the next queued operation.
 */
export function runSerializedCloudSync<T>(task: () => Promise<T>): Promise<T> {
  const next = syncTail.then(task, task);
  syncTail = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

/**
 * Signals that the immediately following store mutation came from Cloud Sync itself
 * and should NOT trigger a redundant debounced background auto-sync.
 * Uses a bounded boolean flag (ARCH-005) so repeated remote-guarded syncs never
 * accumulate an unbounded skip counter that silently drops subsequent user edits.
 */
export function markSkipNextAutoSync(): void {
  skipNextAutoSync = true;
}

/**
 * Consumes a pending skip signal if one was recorded by a completed sync.
 */
export function consumeSkipNextAutoSync(): boolean {
  if (skipNextAutoSync) {
    skipNextAutoSync = false;
    return true;
  }
  return false;
}

/**
 * Clears any unconsumed skip signal (e.g. after a synchronous `runWithRemoteGuard` finishes).
 */
export function clearSkipNextAutoSync(): void {
  skipNextAutoSync = false;
}
