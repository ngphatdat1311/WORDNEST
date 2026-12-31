'use client';

import { useEffect, useRef } from 'react';

export type AdminLiveSyncScope =
  | 'all'
  | 'users'
  | 'commercial'
  | 'classes'
  | 'audit'
  | 'config';

export interface AdminLiveSyncDetail {
  scope: AdminLiveSyncScope;
  source?: string;
  at: number;
}

interface BroadcastSyncPayload extends AdminLiveSyncDetail {
  origin: string;
}

const LIVE_SYNC_EVENT = 'wordnest:admin-live-sync';
const LIVE_SYNC_CHANNEL = 'wordnest_admin_live_sync';
const DEFAULT_INTERVAL_MS = 15_000;
const FOCUS_THROTTLE_MS = 3_000;

const VALID_SCOPES = new Set<AdminLiveSyncScope>([
  'all',
  'users',
  'commercial',
  'classes',
  'audit',
  'config',
]);

// Unique per tab/module load so same-tab BroadcastChannel echoes are ignored
// (same-tab updates are already delivered once via window CustomEvent).
const TAB_ORIGIN_ID = `tab_${Math.random().toString(36).slice(2)}_${Date.now().toString(36)}`;

function isValidSyncDetail(value: unknown): value is AdminLiveSyncDetail {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.scope === 'string' &&
    VALID_SCOPES.has(candidate.scope as AdminLiveSyncScope) &&
    typeof candidate.at === 'number' &&
    Number.isFinite(candidate.at)
  );
}

export function broadcastAdminLiveSync(
  scope: AdminLiveSyncScope = 'all',
  source?: string
): void {
  if (typeof window === 'undefined') return;
  const detail: AdminLiveSyncDetail = {
    scope,
    source,
    at: Date.now(),
  };

  try {
    window.dispatchEvent(new CustomEvent<AdminLiveSyncDetail>(LIVE_SYNC_EVENT, { detail }));
  } catch {
    // Ignore CustomEvent dispatch failures in restricted environments
  }

  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(LIVE_SYNC_CHANNEL);
      const payload: BroadcastSyncPayload = { ...detail, origin: TAB_ORIGIN_ID };
      channel.postMessage(payload);
      channel.close();
    }
  } catch {
    // Ignore BroadcastChannel failures when unsupported or blocked
  }
}

export function subscribeAdminLiveSync(
  handler: (detail: AdminLiveSyncDetail) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  const onWindowEvent = (event: Event) => {
    const customEvent = event as CustomEvent<unknown>;
    if (isValidSyncDetail(customEvent.detail)) {
      handler({
        scope: customEvent.detail.scope,
        source: customEvent.detail.source,
        at: customEvent.detail.at,
      });
    }
  };

  window.addEventListener(LIVE_SYNC_EVENT, onWindowEvent);

  let channel: BroadcastChannel | null = null;
  const onChannelMessage = (event: MessageEvent<unknown>) => {
    if (!isValidSyncDetail(event.data)) return;
    const payload = event.data as Partial<BroadcastSyncPayload>;
    if (payload.origin === TAB_ORIGIN_ID) return;
    handler({
      scope: event.data.scope,
      source: event.data.source,
      at: event.data.at,
    });
  };

  try {
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(LIVE_SYNC_CHANNEL);
      channel.addEventListener('message', onChannelMessage);
    }
  } catch {
    channel = null;
  }

  return () => {
    window.removeEventListener(LIVE_SYNC_EVENT, onWindowEvent);
    if (channel) {
      try {
        channel.removeEventListener('message', onChannelMessage);
        channel.close();
      } catch {
        // Ignore teardown errors
      }
    }
  };
}

export function useAdminLivePolling(opts: {
  enabled: boolean;
  intervalMs?: number;
  onPoll: () => void | Promise<void>;
}): void {
  const { enabled, intervalMs = DEFAULT_INTERVAL_MS, onPoll } = opts;
  const onPollRef = useRef(onPoll);
  const inFlightRef = useRef(false);
  const lastFocusTriggerRef = useRef(0);

  useEffect(() => {
    onPollRef.current = onPoll;
  }, [onPoll]);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const safeIntervalMs = Math.max(3_000, intervalMs);

    const runPoll = () => {
      if (document.visibilityState !== 'visible' || inFlightRef.current) return;
      inFlightRef.current = true;
      try {
        const result = onPollRef.current();
        Promise.resolve(result)
          .catch(() => {})
          .finally(() => {
            inFlightRef.current = false;
          });
      } catch {
        inFlightRef.current = false;
      }
    };

    const runImmediateThrottled = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastFocusTriggerRef.current < FOCUS_THROTTLE_MS) return;
      lastFocusTriggerRef.current = now;
      runPoll();
    };

    const timer = window.setInterval(runPoll, safeIntervalMs);
    document.addEventListener('visibilitychange', runImmediateThrottled);
    window.addEventListener('focus', runImmediateThrottled);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', runImmediateThrottled);
      window.removeEventListener('focus', runImmediateThrottled);
    };
  }, [enabled, intervalMs]);
}
