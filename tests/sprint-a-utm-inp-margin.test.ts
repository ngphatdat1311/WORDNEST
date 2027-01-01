import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  captureFirstTouchAttribution,
  getFirstTouchAttribution,
  toAttributionEventProps,
  UTM_FIRST_TOUCH_STORAGE_KEY,
  UTM_FIRST_TOUCH_TTL_MS,
} from '../src/lib/utm-attribution.client.ts';
import {
  resetClientObservabilityStateForTests,
  setAnalyticsOptOut,
} from '../src/lib/observability.client.ts';
import {
  dbCreateUser,
  invalidateLocalAuthDbCache,
} from '../src/lib/auth-db.server.ts';
import {
  getAdminTelemetrySummary,
  invalidateLocalTelemetryCache,
  recordAiTokenUsage,
} from '../src/lib/telemetry.server.ts';
import { buildAdminCommercialDashboard } from '../src/lib/admin-commercial.server.ts';
import { invalidateLocalCommercialDbCache } from '../src/lib/commercial-db.server.ts';

const REPO_ROOT = process.cwd();

function readSource(relPath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

describe('Đợt A — Chặng A3: First-Touch UTM (0-PII), Web Vitals INP, Funnel Wiring & Real 30d AI Cost Margin', () => {
  it('utm-attribution.client.ts captures first-touch UTM for 30 days, scrubs PII, and respects opt-out', () => {
    const prevWindow = (globalThis as Record<string, unknown>).window;
    const mockStorage = new Map<string, string>();
    const mockNavigator: { doNotTrack?: string; globalPrivacyControl?: boolean } = {};

    try {
      resetClientObservabilityStateForTests();
      (globalThis as Record<string, unknown>).window = {
        location: {
          origin: 'https://wordnest.io.vn',
          pathname: '/',
          search: '?utm_source=tiktok&utm_medium=short&utm_campaign=toeic_2027&utm_content=clip01&ref=clb_bkhn',
        },
        navigator: mockNavigator,
        localStorage: {
          getItem: (k: string) => mockStorage.get(k) ?? null,
          setItem: (k: string, v: string) => mockStorage.set(k, v),
          removeItem: (k: string) => mockStorage.delete(k),
        },
      };

      const t0 = 1_800_000_000_000;
      // 1. Capture first touch
      const captured = captureFirstTouchAttribution(undefined, t0);
      assert.ok(captured);
      assert.equal(captured.utm_source, 'tiktok');
      assert.equal(captured.utm_medium, 'short');
      assert.equal(captured.utm_campaign, 'toeic_2027');
      assert.equal(captured.utm_content, 'clip01');
      assert.equal(captured.ref, 'clb_bkhn');
      assert.equal(captured.expires_at - captured.captured_at, UTM_FIRST_TOUCH_TTL_MS);
      assert.ok(mockStorage.has(UTM_FIRST_TOUCH_STORAGE_KEY));

      // 2. Subsequent visit within 30 days MUST NOT overwrite first-touch
      const second = captureFirstTouchAttribution(
        '?utm_source=facebook&utm_campaign=retarget',
        t0 + 2 * 24 * 60 * 60 * 1000
      );
      assert.ok(second);
      assert.equal(second.utm_source, 'tiktok');
      assert.equal(second.utm_campaign, 'toeic_2027');

      const props = toAttributionEventProps(getFirstTouchAttribution(t0 + 10_000));
      assert.deepEqual(props, {
        utm_source: 'tiktok',
        utm_medium: 'short',
        utm_campaign: 'toeic_2027',
        utm_content: 'clip01',
        ref: 'clb_bkhn',
      });

      // 3. Expired after 30 days -> returns null & clears storage
      const expired = getFirstTouchAttribution(t0 + UTM_FIRST_TOUCH_TTL_MS + 1);
      assert.equal(expired, null);
      assert.equal(mockStorage.has(UTM_FIRST_TOUCH_STORAGE_KEY), false);

      // 4. PII stuffed into query params MUST be dropped (0-PII)
      const piiAttempt = captureFirstTouchAttribution(
        '?utm_source=youtube&utm_content=student@gmail.com&ref=0912345678&utm_campaign=AIzaSyAbCdEfGhIjKlMnOpQrStUvWx',
        t0 + UTM_FIRST_TOUCH_TTL_MS + 5_000
      );
      assert.ok(piiAttempt);
      assert.equal(piiAttempt.utm_source, 'youtube');
      assert.equal(piiAttempt.utm_content, undefined);
      assert.equal(piiAttempt.ref, undefined);
      assert.equal(piiAttempt.utm_campaign, undefined);
      const rawStored = mockStorage.get(UTM_FIRST_TOUCH_STORAGE_KEY) || '';
      assert.ok(!rawStored.includes('student@gmail.com'));
      assert.ok(!rawStored.includes('0912345678'));
      assert.ok(!rawStored.includes('AIzaSy'));

      // 5. Respects analytics opt-out, DNT, and GPC
      mockStorage.clear();
      setAnalyticsOptOut(true);
      assert.equal(captureFirstTouchAttribution('?utm_source=google', t0), null);
      assert.equal(getFirstTouchAttribution(t0), null);

      setAnalyticsOptOut(false);
      mockNavigator.doNotTrack = '1';
      assert.equal(captureFirstTouchAttribution('?utm_source=google', t0), null);

      delete mockNavigator.doNotTrack;
      mockNavigator.globalPrivacyControl = true;
      assert.equal(captureFirstTouchAttribution('?utm_source=google', t0), null);
    } finally {
      if (prevWindow === undefined) delete (globalThis as Record<string, unknown>).window;
      else (globalThis as Record<string, unknown>).window = prevWindow;
      resetClientObservabilityStateForTests();
    }
  });

  it('ObservabilityProvider measures INP with PerformanceObserver and attaches UTM to $pageview; funnel & soft paywall are wired cleanly', () => {
    const obsSrc = readSource('src/components/ObservabilityProvider.tsx');
    assert.ok(obsSrc.includes('captureFirstTouchAttribution'));
    assert.ok(obsSrc.includes('toAttributionEventProps'));
    assert.ok(obsSrc.includes("type: 'event'"));
    assert.ok(obsSrc.includes('durationThreshold: 40'));
    assert.ok(obsSrc.includes('inp_ms'));
    assert.ok(obsSrc.includes('web_vitals_snapshot'));

    // Funnel wiring in auth forms & exam result soft paywall
    const regSrc = readSource('src/components/auth/RegisterOtpForm.tsx');
    assert.ok(regSrc.includes("trackFunnelEvent('funnel_signup'"));
    const loginSrc = readSource('src/components/auth/LoginPasswordForm.tsx');
    assert.ok(loginSrc.includes("trackFunnelEvent('funnel_login'"));

    const bannerSrc = readSource('src/components/exam/studio/ExamResultSummaryBanner.tsx');
    assert.ok(bannerSrc.includes("trackFunnelEvent('funnel_free_exam_submit'"));
    assert.ok(bannerSrc.includes('exam-result-soft-paywall'));
    assert.ok(bannerSrc.includes('14 Bộ Đề Thực Chiến'));
    assert.ok(bannerSrc.includes('149k/năm'));

    // BillingCheckoutModal no longer double-fires legacy trackProductEvent alongside funnel events
    const checkoutSrc = readSource('src/components/BillingCheckoutModal.tsx');
    assert.ok(!checkoutSrc.includes("trackProductEvent('checkout_opened'"));
    assert.ok(!checkoutSrc.includes("trackProductEvent('checkout_paid'"));
    assert.ok(checkoutSrc.includes("trackFunnelEvent('funnel_checkout_open'"));
    assert.ok(checkoutSrc.includes("trackFunnelEvent('funnel_checkout_paid'"));
  });

  it('telemetry.server.ts exposes tokens.last30Days.estimatedCostVnd and admin-commercial.server.ts reflects actual 30d AI cost in net margin', async () => {
    const tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'wordnest-sprint-a3-margin-'));
    const envKeys = [
      'WORDNEST_AUTH_MODE',
      'WORDNEST_D1_WORKER_URL',
      'WORDNEST_D1_API_SECRET',
      'WORDNEST_CLOUD_URL',
      'WORDNEST_AUTH_DB_PATH',
      'WORDNEST_TELEMETRY_DB_PATH',
      'WORDNEST_COMMERCIAL_DB_PATH',
    ] as const;
    const prevEnv: Record<string, string | undefined> = {};
    for (const k of envKeys) prevEnv[k] = process.env[k];

    try {
      process.env.WORDNEST_AUTH_MODE = 'local_file';
      process.env.WORDNEST_D1_WORKER_URL = '';
      process.env.WORDNEST_D1_API_SECRET = '';
      process.env.WORDNEST_CLOUD_URL = '';
      process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth.json');
      process.env.WORDNEST_TELEMETRY_DB_PATH = path.join(tmpDir, 'telemetry.json');
      process.env.WORDNEST_COMMERCIAL_DB_PATH = path.join(tmpDir, 'commercial.json');
      invalidateLocalAuthDbCache();
      invalidateLocalTelemetryCache();
      invalidateLocalCommercialDbCache();

      const learner = await dbCreateUser({
        username: 'a3_margin_user',
        password: 'TestPassword123!',
        displayName: 'Margin Tester',
        role: 'learner',
        actor: 'system_test',
      });

      // Before any AI usage logs: fallback to reserve model
      const dashBefore = await buildAdminCommercialDashboard();
      assert.equal(dashBefore.revenue.aiCostSource, 'reserve_model');
      assert.equal(dashBefore.revenue.actualAiCost30dVnd, 0);

      // Record real AI usage -> last30Days must populate and drive estimatedNetMargin30dVnd
      await recordAiTokenUsage({
        userId: learner.id,
        username: learner.username,
        endpoint: 'exam-tutor',
        model: 'gemini-3.5-flash-lite',
        promptTokens: 500_000,
        completionTokens: 250_000,
        latencyMs: 520,
      });

      const summary = await getAdminTelemetrySummary();
      assert.equal(summary.tokens.last30Days.requests, 1);
      assert.equal(summary.tokens.last30Days.totalTokens, 750_000);
      assert.ok(summary.tokens.last30Days.estimatedCostUsd > 0);
      assert.ok(summary.tokens.last30Days.estimatedCostVnd > 0);

      const dashAfter = await buildAdminCommercialDashboard();
      assert.equal(dashAfter.revenue.aiCostSource, 'telemetry_30d');
      assert.equal(
        dashAfter.revenue.actualAiCost30dVnd,
        Math.round(summary.tokens.last30Days.estimatedCostVnd)
      );
      assert.equal(
        dashAfter.revenue.estimatedNetMargin30dVnd,
        dashAfter.revenue.last30dVnd - dashAfter.revenue.actualAiCost30dVnd
      );

      // Cockpit UI shows both actual 30d AI cost and reserve cost
      const cockpitSrc = readSource('src/components/admin/AdminCommercialCockpit.tsx');
      assert.ok(cockpitSrc.includes('actualAiCost30dVnd'));
      assert.ok(cockpitSrc.includes('estimatedMonthlyAiCostVnd'));
    } finally {
      for (const k of envKeys) {
        if (prevEnv[k] === undefined) delete process.env[k];
        else process.env[k] = prevEnv[k];
      }
      invalidateLocalAuthDbCache();
      invalidateLocalTelemetryCache();
      invalidateLocalCommercialDbCache();
      await fsp.rm(tmpDir, { recursive: true, force: true });
    }
  });
});
