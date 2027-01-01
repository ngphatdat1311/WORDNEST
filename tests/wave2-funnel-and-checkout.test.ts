import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  formatWebVitalsPayload,
  FUNNEL_EVENT_STAGE,
  FUNNEL_EVENTS,
  isFunnelEventName,
  sanitizeFunnelProperties,
  shouldSampleWebVitals,
  trackFunnelEvent,
  WEB_VITALS_SAMPLE_RATE,
} from '../src/lib/observability-funnel.ts';
import {
  resetClientObservabilityStateForTests,
  setAnalyticsOptOut,
} from '../src/lib/observability.client.ts';

const REPO_ROOT = process.cwd();

function readSource(relPath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

describe('Đợt 2 Chặng 2B — Phễu 15 sự kiện 0-PII, Core Web Vitals 0KB, Kiểm tra thanh toán & Tự quản lý thiết bị', () => {
  it('defines exactly 15 standardized anonymous funnel events with valid stages', () => {
    assert.equal(FUNNEL_EVENTS.length, 15);
    const required = [
      'funnel_signup',
      'funnel_onboarding_done',
      'funnel_free_exam_start',
      'funnel_paywall_hit',
      'funnel_checkout_open',
      'funnel_checkout_paid',
      'funnel_tutor_ask',
      'funnel_vocab_review',
      'funnel_checkout_recheck',
    ] as const;

    for (const ev of required) {
      assert.ok(isFunnelEventName(ev), `Expected funnel event ${ev}`);
      assert.ok(FUNNEL_EVENT_STAGE[ev], `Expected funnel stage for ${ev}`);
    }
    assert.equal(isFunnelEventName('arbitrary_unknown_event'), false);
  });

  it('sanitizeFunnelProperties drops PII keys outright and redacts embedded PII/secrets in remaining values', () => {
    const cleaned = sanitizeFunnelProperties({
      plan_tier: 'pro',
      sku: 'pro_quarter',
      amount_vnd: 149000,
      email: 'student@gmail.com',
      phone: '0912345678',
      username: 'hocvien01',
      display_name: 'Nguyen Van A',
      userId: 'usr_12345',
      orderCode: 'WN20270001',
      token: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig',
      secret: 'super_secret',
      source: 'paywall from student@gmail.com phone 0987654321 key AIzaSyAbCdEfGhIjKlMnOpQrStUvWx',
    });

    assert.equal(cleaned.plan_tier, 'pro');
    assert.equal(cleaned.sku, 'pro_quarter');
    assert.equal(cleaned.amount_vnd, 149000);

    // Forbidden keys must be dropped completely
    for (const forbidden of [
      'email',
      'phone',
      'username',
      'display_name',
      'userId',
      'orderCode',
      'token',
      'secret',
    ]) {
      assert.equal(forbidden in cleaned, false, `Key ${forbidden} must be stripped`);
    }

    // Embedded PII/secrets inside allowed string props must be redacted
    assert.equal(typeof cleaned.source, 'string');
    const sourceStr = String(cleaned.source);
    assert.ok(!sourceStr.includes('student@gmail.com'));
    assert.ok(!sourceStr.includes('0987654321'));
    assert.ok(!sourceStr.includes('AIzaSy'));
    assert.ok(sourceStr.includes('[REDACTED_EMAIL]'));
    assert.ok(sourceStr.includes('[REDACTED_PHONE]'));
    assert.ok(sourceStr.includes('[REDACTED_SECRET]'));
  });

  it('trackFunnelEvent dispatches sanitized payload via PostHog and respects opt-out / DNT / GPC', async () => {
    const prevWindow = (globalThis as Record<string, unknown>).window;
    const prevFetch = globalThis.fetch;
    const prevPosthogKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
    const prevPosthogHost = process.env.NEXT_PUBLIC_POSTHOG_HOST;

    const calls: Array<{ url: string; body: string }> = [];
    const mockStorage = new Map<string, string>();
    const mockNavigator: { doNotTrack?: string; globalPrivacyControl?: boolean } = {};

    try {
      resetClientObservabilityStateForTests();
      (globalThis as Record<string, unknown>).window = {
        location: { origin: 'https://app.wordnest.io.vn', pathname: '/bang-gia' },
        navigator: mockNavigator,
        localStorage: {
          getItem: (k: string) => mockStorage.get(k) ?? null,
          setItem: (k: string, v: string) => mockStorage.set(k, v),
          removeItem: (k: string) => mockStorage.delete(k),
        },
      };
      globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
        calls.push({ url: String(input), body: String(init?.body || '') });
        return new Response('', { status: 200 });
      }) as typeof fetch;

      process.env.NEXT_PUBLIC_POSTHOG_KEY = 'phc_wave2_test_key_123456';
      process.env.NEXT_PUBLIC_POSTHOG_HOST = 'https://us.i.posthog.com';

      // 1. Normal dispatch strips PII and attaches funnel_stage
      trackFunnelEvent('funnel_checkout_paid', {
        method: 'vietqr',
        plan_tier: 'pro',
        amount_vnd: 149000,
        email: 'leak@example.com',
        orderCode: 'WN999999',
      });
      assert.equal(calls.length, 1);
      const parsed = JSON.parse(calls[0].body) as {
        event: string;
        properties: Record<string, unknown>;
      };
      assert.equal(parsed.event, 'funnel_checkout_paid');
      assert.equal(parsed.properties.funnel_stage, 'monetization');
      assert.equal(parsed.properties.plan_tier, 'pro');
      assert.equal('email' in parsed.properties, false);
      assert.equal('orderCode' in parsed.properties, false);
      assert.ok(!calls[0].body.includes('leak@example.com'));
      assert.ok(!calls[0].body.includes('WN999999'));

      // 2. Respects localStorage opt-out
      setAnalyticsOptOut(true);
      trackFunnelEvent('funnel_tutor_ask', { part: 5 });
      assert.equal(calls.length, 1);

      // 3. Respects Do Not Track even after opt-out cleared
      setAnalyticsOptOut(false);
      mockNavigator.doNotTrack = '1';
      trackFunnelEvent('funnel_vocab_review', { count: 10 });
      assert.equal(calls.length, 1);

      // 4. Respects Global Privacy Control
      delete mockNavigator.doNotTrack;
      mockNavigator.globalPrivacyControl = true;
      trackFunnelEvent('funnel_paywall_hit', { trigger: 'exam_lock' });
      assert.equal(calls.length, 1);
    } finally {
      if (prevWindow === undefined) delete (globalThis as Record<string, unknown>).window;
      else (globalThis as Record<string, unknown>).window = prevWindow;
      globalThis.fetch = prevFetch;
      if (prevPosthogKey === undefined) delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
      else process.env.NEXT_PUBLIC_POSTHOG_KEY = prevPosthogKey;
      if (prevPosthogHost === undefined) delete process.env.NEXT_PUBLIC_POSTHOG_HOST;
      else process.env.NEXT_PUBLIC_POSTHOG_HOST = prevPosthogHost;
      resetClientObservabilityStateForTests();
    }
  });

  it('Core Web Vitals 0KB observer samples <= 15% sessions and formats LCP + CLS cleanly', () => {
    assert.ok(WEB_VITALS_SAMPLE_RATE > 0 && WEB_VITALS_SAMPLE_RATE <= 0.15);
    assert.equal(shouldSampleWebVitals(0), true);
    assert.equal(shouldSampleWebVitals(0.149), true);
    assert.equal(shouldSampleWebVitals(0.15), false);
    assert.equal(shouldSampleWebVitals(0.95), false);
    assert.equal(shouldSampleWebVitals(-0.1), false);
    assert.equal(shouldSampleWebVitals(Number.NaN), false);

    const payload = formatWebVitalsPayload({
      lcpMs: 1842.7,
      clsScore: 0.034567,
      pathname: '/?email=leak@example.com',
    });
    assert.equal(payload.lcp_ms, 1843);
    assert.equal(payload.cls, 0.0346);
    assert.equal(payload.sample_rate, WEB_VITALS_SAMPLE_RATE);
    assert.ok(!String(payload.pathname).includes('leak@example.com'));

    const obsSrc = readSource('src/components/ObservabilityProvider.tsx');
    assert.ok(obsSrc.includes('PerformanceObserver'));
    assert.ok(obsSrc.includes('largest-contentful-paint'));
    assert.ok(obsSrc.includes('layout-shift'));
    assert.ok(obsSrc.includes('shouldSampleWebVitals'));
    assert.ok(obsSrc.includes('isAnalyticsOptedOut'));
    assert.ok(obsSrc.includes('visibilitychange'));
    assert.ok(obsSrc.includes('pagehide'));
    assert.ok(obsSrc.includes('web_vitals_snapshot'));
  });

  it('BillingCheckoutModal renders prominent "Tôi đã chuyển khoản — Kiểm tra ngay" button with 3s cooldown & gentle notice', () => {
    const src = readSource('src/components/BillingCheckoutModal.tsx');
    assert.ok(src.includes('data-testid="billing-recheck-now"'));
    assert.ok(src.includes('Tôi đã chuyển khoản — Kiểm tra ngay'));
    assert.ok(src.includes('recheckCooldownSec'));
    assert.ok(src.includes('setRecheckCooldownSec(3)'));
    assert.ok(
      src.includes('Ngân hàng có thể cần 10–30 giây, bạn bấm kiểm tra lại sau giây lát nhé')
    );
    assert.ok(src.includes('/api/billing/orders/'));
    assert.ok(src.includes('funnel_checkout_recheck'));
    assert.ok(src.includes('funnel_checkout_open'));
    assert.ok(src.includes('funnel_checkout_paid'));
  });

  it('AccountProfileModal supports device list refresh/revoke ("Đăng xuất máy này") and clear Analytics privacy switch', () => {
    const src = readSource('src/components/AccountProfileModal.tsx');
    assert.ok(src.includes("fetch('/api/auth/devices'"));
    assert.ok(src.includes("method: 'DELETE'"));
    assert.ok(src.includes('data-testid="profile-refresh-devices-btn"'));
    assert.ok(src.includes('data-testid="revoke-other-device-btn"'));
    assert.ok(src.includes('Đăng xuất máy này'));
    assert.ok(src.includes('data-testid="profile-devices-limit-hint"'));
    assert.ok(src.includes('data-testid="profile-analytics-privacy-toggle"'));
    assert.ok(src.includes('data-testid="profile-analytics-opt-out-checkbox"'));
    assert.ok(src.includes('role="switch"'));
    assert.ok(src.includes('setAnalyticsOptOut('));
    assert.ok(src.includes('isAnalyticsOptedOut()'));
  });
});
