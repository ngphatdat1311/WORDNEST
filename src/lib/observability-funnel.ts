'use client';

/**
 * Standardized 15-Event Monetization & Activation Funnel + Web Vitals Sampling Helpers
 *
 * - Strictly anonymous: strips PII-bearing keys (email, phone, username, name, userId, token, secret, orderCode, etc.)
 *   BEFORE delegating to `trackProductEvent` (which also redacts embedded PII & respects DNT/GPC/opt-out).
 * - Zero external dependencies (0KB overhead).
 */

import {
  sanitizeTelemetryMessage,
  sanitizeTelemetryRecord,
  type TelemetryPrimitive,
} from './observability-core.ts';
import { trackProductEvent } from './observability.client.ts';

export const FUNNEL_EVENTS = [
  'funnel_landing_view',
  'funnel_signup',
  'funnel_login',
  'funnel_onboarding_done',
  'funnel_free_exam_start',
  'funnel_free_exam_submit',
  'funnel_vocab_review',
  'funnel_tutor_ask',
  'funnel_paywall_hit',
  'funnel_pricing_view',
  'funnel_checkout_open',
  'funnel_checkout_qr_created',
  'funnel_checkout_recheck',
  'funnel_checkout_paid',
  'funnel_club_redeemed',
] as const;

export type FunnelEventName = (typeof FUNNEL_EVENTS)[number];

export type FunnelStage = 'acquisition' | 'activation' | 'engagement' | 'monetization';

export const FUNNEL_EVENT_STAGE: Record<FunnelEventName, FunnelStage> = {
  funnel_landing_view: 'acquisition',
  funnel_signup: 'acquisition',
  funnel_login: 'acquisition',
  funnel_onboarding_done: 'activation',
  funnel_free_exam_start: 'activation',
  funnel_free_exam_submit: 'activation',
  funnel_vocab_review: 'engagement',
  funnel_tutor_ask: 'engagement',
  funnel_paywall_hit: 'monetization',
  funnel_pricing_view: 'monetization',
  funnel_checkout_open: 'monetization',
  funnel_checkout_qr_created: 'monetization',
  funnel_checkout_recheck: 'monetization',
  funnel_checkout_paid: 'monetization',
  funnel_club_redeemed: 'monetization',
};

const FUNNEL_EVENT_SET = new Set<string>(FUNNEL_EVENTS);

/**
 * Keys that MUST NEVER leave the browser in anonymous funnel analytics.
 * Dropped outright (key + value omitted) before reaching PostHog.
 */
const FUNNEL_FORBIDDEN_KEY_RE =
  /(?:^|[_.-])(?:email|e-?mail|phone|mobile|tel|name|full[-_]?name|display[-_]?name|username|user[-_]?id|account[-_]?id|password|passwd|pwd|otp|secret|token|api[-_]?key|checksum|authorization|cookie|session|credential|private[-_]?key|ip|ip[-_]?address|address|order[-_]?code|bank[-_]?account)(?:$|[_.-])/i;

export function isFunnelEventName(value: string): value is FunnelEventName {
  return FUNNEL_EVENT_SET.has(value);
}

/**
 * Removes any PII/sensitive property keys completely and runs value-level PII/secret redaction.
 */
export function sanitizeFunnelProperties(
  props?: Record<string, TelemetryPrimitive | undefined | null> | null
): Record<string, TelemetryPrimitive> {
  if (!props || typeof props !== 'object') return {};
  const filtered: Record<string, TelemetryPrimitive | undefined | null> = {};
  for (const [rawKey, value] of Object.entries(props)) {
    const key = String(rawKey).trim();
    if (!key || FUNNEL_FORBIDDEN_KEY_RE.test(key)) continue;
    filtered[key] = value;
  }
  return sanitizeTelemetryRecord(filtered);
}

/**
 * Emits a standardized anonymous funnel event through `trackProductEvent`.
 * Automatically respects DNT / GPC / localStorage opt-out and `NEXT_PUBLIC_POSTHOG_KEY`.
 */
export function trackFunnelEvent(
  event: FunnelEventName,
  props?: Record<string, TelemetryPrimitive | undefined | null>
): void {
  if (!isFunnelEventName(event)) return;
  const safeProps = sanitizeFunnelProperties(props);
  trackProductEvent(event, {
    funnel_stage: FUNNEL_EVENT_STAGE[event],
    ...safeProps,
  });
}

/** Sample at most 15% of sessions for lightweight Core Web Vitals telemetry. */
export const WEB_VITALS_SAMPLE_RATE = 0.15;

export function shouldSampleWebVitals(randomValue: number = Math.random()): boolean {
  if (!Number.isFinite(randomValue) || randomValue < 0) return false;
  return randomValue < WEB_VITALS_SAMPLE_RATE;
}

export interface WebVitalsSnapshotInput {
  lcpMs: number | null;
  clsScore: number | null;
  pathname?: string;
}

export function formatWebVitalsPayload(
  input: WebVitalsSnapshotInput
): Record<string, TelemetryPrimitive> {
  const payload: Record<string, TelemetryPrimitive> = {
    pathname: sanitizeTelemetryMessage(input.pathname || '/', 120),
    sample_rate: WEB_VITALS_SAMPLE_RATE,
  };
  if (typeof input.lcpMs === 'number' && Number.isFinite(input.lcpMs) && input.lcpMs >= 0) {
    payload.lcp_ms = Math.round(input.lcpMs);
  }
  if (typeof input.clsScore === 'number' && Number.isFinite(input.clsScore) && input.clsScore >= 0) {
    payload.cls = Math.round(input.clsScore * 10_000) / 10_000;
  }
  return payload;
}
