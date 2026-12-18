/**
 * Module-level Cloud Sync Coordinator.
 * Serializes all Supabase sync operations (background auto-sync in AppShell + manual syncs
 * in ProgressView) so single-use Supabase refresh tokens are NEVER raced concurrently,
 * and allows manual syncs to suppress redundant follow-up auto-sync ticks cleanly.
 */

let syncTail: Promise<unknown> = Promise.resolve();
let skipAutoSyncCount = 0;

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
 */
export function markSkipNextAutoSync(): void {
  skipAutoSyncCount += 1;
}

/**
 * Consumes a pending skip signal if one was recorded by a completed sync.
 */
export function consumeSkipNextAutoSync(): boolean {
  if (skipAutoSyncCount > 0) {
    skipAutoSyncCount -= 1;
    return true;
  }
  return false;
}
