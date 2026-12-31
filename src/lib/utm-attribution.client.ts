'use client';

/**
 * First-Touch UTM / Referral Attribution (0-PII, 30-day TTL, Opt-Out Aware)
 *
 * - Captures anonymous campaign parameters (`utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `ref`)
 *   on a visitor's first landing and stores them in `localStorage` under `wn_utm_first_touch_v1`.
 * - Preserves first-touch attribution for 30 days without overwriting on subsequent visits.
 * - Scrubs emails, Vietnamese phone numbers, JWTs, API keys, and secrets before storage/read.
 * - Respects DNT / GPC / localStorage analytics opt-out (`isAnalyticsOptedOut()`).
 */

import { sanitizeTelemetryMessage } from './observability-core.ts';
import { isAnalyticsOptedOut } from './observability.client.ts';

export const UTM_FIRST_TOUCH_STORAGE_KEY = 'wn_utm_first_touch_v1';
export const UTM_FIRST_TOUCH_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

const ATTRIBUTION_PARAM_KEYS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'ref',
] as const;

export type AttributionParamKey = (typeof ATTRIBUTION_PARAM_KEYS)[number];

export interface FirstTouchAttribution {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  ref?: string;
  captured_at: number;
  expires_at: number;
}

/**
 * Sanitizes a single campaign/referral value so zero PII or secrets can ever be persisted.
 * If redaction markers appear (e.g. an email or phone was stuffed into `ref`), the value is dropped.
 */
function sanitizeAttributionValue(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const scrubbed = sanitizeTelemetryMessage(trimmed, 80).trim();
  if (!scrubbed || scrubbed.includes('[REDACTED_')) return undefined;
  // Restrict to safe campaign slug characters (letters, digits, dot, dash, underscore, slash, space)
  const clean = scrubbed
    .replace(/[^a-zA-Z0-9._:/ -]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 64);
  return clean || undefined;
}

function readStoredAttribution(nowMs: number): FirstTouchAttribution | null {
  if (typeof window === 'undefined') return null;
  if (isAnalyticsOptedOut()) return null;

  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(UTM_FIRST_TOUCH_STORAGE_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown> | null;
    if (!parsed || typeof parsed !== 'object') return null;

    const capturedAt = Number(parsed.captured_at);
    const expiresAt = Number(parsed.expires_at);
    if (!Number.isFinite(capturedAt) || !Number.isFinite(expiresAt) || expiresAt <= nowMs) {
      try {
        window.localStorage.removeItem(UTM_FIRST_TOUCH_STORAGE_KEY);
      } catch {
        // ignore storage errors
      }
      return null;
    }

    const result: FirstTouchAttribution = {
      captured_at: capturedAt,
      expires_at: expiresAt,
    };
    let hasAnyField = false;
    for (const key of ATTRIBUTION_PARAM_KEYS) {
      const clean = sanitizeAttributionValue(parsed[key]);
      if (clean) {
        result[key] = clean;
        hasAnyField = true;
      }
    }
    return hasAnyField ? result : null;
  } catch {
    return null;
  }
}

/**
 * Returns the active (unexpired, 0-PII) first-touch attribution record, or `null` if none / opted out.
 */
export function getFirstTouchAttribution(nowMs: number = Date.now()): FirstTouchAttribution | null {
  return readStoredAttribution(nowMs);
}

/**
 * Captures first-touch UTM/referral parameters from the current URL (or `searchOverride` in tests).
 * Never overwrites an existing unexpired first-touch record; returns the active record or `null`.
 */
export function captureFirstTouchAttribution(
  searchOverride?: string,
  nowMs: number = Date.now()
): FirstTouchAttribution | null {
  if (typeof window === 'undefined') return null;
  if (isAnalyticsOptedOut()) return null;

  const existing = readStoredAttribution(nowMs);
  if (existing) return existing;

  const rawSearch =
    typeof searchOverride === 'string'
      ? searchOverride
      : typeof window.location?.search === 'string'
        ? window.location.search
        : '';
  if (!rawSearch) return null;

  let params: URLSearchParams;
  try {
    params = new URLSearchParams(rawSearch.startsWith('?') ? rawSearch.slice(1) : rawSearch);
  } catch {
    return null;
  }

  const record: FirstTouchAttribution = {
    captured_at: nowMs,
    expires_at: nowMs + UTM_FIRST_TOUCH_TTL_MS,
  };
  let hasAnyField = false;
  for (const key of ATTRIBUTION_PARAM_KEYS) {
    const clean = sanitizeAttributionValue(params.get(key));
    if (clean) {
      record[key] = clean;
      hasAnyField = true;
    }
  }

  if (!hasAnyField) return null;

  try {
    window.localStorage.setItem(UTM_FIRST_TOUCH_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Non-fatal if storage is blocked
  }

  return record;
}

/**
 * Converts a `FirstTouchAttribution` record into a flat anonymous event properties object
 * suitable for attaching to `$pageview` or funnel events.
 */
export function toAttributionEventProps(
  attr: FirstTouchAttribution | null
): Record<string, string> {
  if (!attr) return {};
  const out: Record<string, string> = {};
  for (const key of ATTRIBUTION_PARAM_KEYS) {
    const val = attr[key];
    if (typeof val === 'string' && val.length > 0) {
      out[key] = val;
    }
  }
  return out;
}
