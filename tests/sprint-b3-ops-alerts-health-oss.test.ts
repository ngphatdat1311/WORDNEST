import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  sanitizeOpsAlertText,
  sendOpsTelegramAlert,
} from '../cloudflare/d1-worker/src/telegram-alert.ts';
import { CSKH_MACROS } from '../src/components/chat/cskh-macros.ts';

const ROOT = process.cwd();

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('B3-1: sendOpsTelegramAlert silently no-ops when TELEGRAM env vars are missing', async () => {
  let fetchCalled = false;
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    fetchCalled = true;
    return new Response('ok', { status: 200 });
  }) as typeof fetch;

  try {
    const resEmpty = await sendOpsTelegramAlert({}, {
      level: 'critical',
      title: 'PayOS Cron Alert',
      details: 'Order #123 failed',
    });
    assert.equal(resEmpty.sent, false);
    assert.equal(resEmpty.skipped, true);
    assert.equal(fetchCalled, false);

    const resPartial = await sendOpsTelegramAlert(
      { TELEGRAM_BOT_TOKEN: '123456:ABCDEFGHIJKLMNOPQRSTUVWX' },
      { level: 'warn', title: 'Missing chat id' }
    );
    assert.equal(resPartial.sent, false);
    assert.equal(resPartial.skipped, true);
    assert.equal(fetchCalled, false);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('B3-1: sanitizeOpsAlertText & sendOpsTelegramAlert redact PII/secrets and never throw', async () => {
  const dirty =
    'User student@example.com failed with key=AIzaSyD1234567890abcdefghijk ' +
    'resend=re_1234567890abcdef Bearer secret_bearer_token_999 ' +
    'jwt=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3OCJ9.abcdefghijklmno ' +
    'bot=987654321:AAH1234567890abcdefghijklmno checksum=supersecretchecksum123';

  const cleaned = sanitizeOpsAlertText(dirty);
  for (const forbidden of [
    'student@example.com',
    'AIzaSyD1234567890abcdefghijk',
    're_1234567890abcdef',
    'secret_bearer_token_999',
    'eyJhbGciOiJIUzI1NiJ9',
    '987654321:AAH1234567890abcdefghijklmno',
    'supersecretchecksum123',
  ]) {
    assert.equal(cleaned.includes(forbidden), false, `Sanitized alert must not contain: ${forbidden}`);
  }

  let capturedUrl = '';
  let capturedBody = '';
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    capturedUrl = String(input);
    capturedBody = String(init?.body || '');
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }) as typeof fetch;

  try {
    const botToken = '123456789:AAH_TEST_TOKEN_SECRET_1234567890';
    const res = await sendOpsTelegramAlert(
      { TELEGRAM_BOT_TOKEN: botToken, TELEGRAM_CHAT_ID: '-1001234567890' },
      {
        level: 'critical',
        title: 'PayOS Cron từ chối kích hoạt đơn',
        details: `Order #9001 user buyer@wordnest.io.vn token=${botToken}`,
      }
    );
    assert.equal(res.sent, true);
    assert.ok(capturedUrl.includes(`/bot${botToken}/sendMessage`));
    const parsed = JSON.parse(capturedBody) as { chat_id: string; text: string };
    assert.equal(parsed.chat_id, '-1001234567890');
    assert.ok(parsed.text.includes('[CRITICAL]'));
    assert.equal(parsed.text.includes('buyer@wordnest.io.vn'), false);
    assert.equal(parsed.text.includes(botToken), false);

    // Network failure must be absorbed cleanly without throwing
    globalThis.fetch = (async () => {
      throw new TypeError('network down');
    }) as typeof fetch;
    const failRes = await sendOpsTelegramAlert(
      { TELEGRAM_BOT_TOKEN: botToken, TELEGRAM_CHAT_ID: '-1001234567890' },
      { level: 'warn', title: 'Test failure absorption' }
    );
    assert.equal(failRes.sent, false);
    assert.equal(failRes.reason, 'TypeError');
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('B3-1: payos-reconcile.ts wires non-blocking sendOpsTelegramAlert for reject & connection errors', () => {
  const reconcileSrc = readRepoFile('cloudflare/d1-worker/src/payos/payos-reconcile.ts');
  assert.ok(reconcileSrc.includes("from '../telegram-alert.ts'"));
  assert.ok(reconcileSrc.includes('void sendOpsTelegramAlert('));
  assert.ok(reconcileSrc.includes('payos_cron_fulfill_rejected'));
});

test('B3-2: /api/admin/system-health emits warnings and degrades when D1 fails or all Gemini keys are unhealthy', () => {
  const healthSrc = readRepoFile('src/app/api/admin/system-health/route.ts');
  assert.ok(healthSrc.includes('warnings'), 'system-health route must expose warnings array');
  assert.ok(
    healthSrc.includes('aiSummary.total > 0 && aiSummary.healthy === 0'),
    'system-health must detect totalKeys > 0 && healthyKeys === 0'
  );
  assert.ok(
    healthSrc.includes("const status = isDegraded ? 'degraded' : 'ok'"),
    'system-health must degrade when D1 or all Gemini keys fail'
  );
  assert.ok(healthSrc.includes('isCommercialBuild()'), 'system-health must check commercial mode configs');
});

test('B3-3: All 3 v3.5.3 self-help surfaces mention the PayOS check button and use unified SUPPORT_EMAIL', () => {
  const expectedBtnText = 'Tôi đã chuyển khoản — Kiểm tra ngay';

  const huongDanSrc = readRepoFile('src/app/huong-dan/page.tsx');
  assert.ok(
    huongDanSrc.includes(expectedBtnText),
    '/huong-dan must instruct users to click "Tôi đã chuyển khoản — Kiểm tra ngay"'
  );

  const quickHelpSrc = readRepoFile('src/components/QuickHelpModal.tsx');
  assert.ok(
    quickHelpSrc.includes(expectedBtnText),
    'QuickHelpModal must instruct users to click "Tôi đã chuyển khoản — Kiểm tra ngay"'
  );
  assert.equal(
    quickHelpSrc.includes('Zalo OA'),
    false,
    'QuickHelpModal must not reference Zalo OA; must unify on SUPPORT_EMAIL'
  );
  assert.ok(
    quickHelpSrc.includes('SUPPORT_EMAIL'),
    'QuickHelpModal must reference canonical SUPPORT_EMAIL'
  );

  const payosMacro = CSKH_MACROS.find((m) => m.id === 'payos_pending');
  assert.ok(payosMacro, 'CSKH_MACROS must contain payos_pending macro');
  assert.ok(
    payosMacro.body.includes(expectedBtnText),
    'cskh-macros.ts payos_pending must instruct users to click "Tôi đã chuyển khoản — Kiểm tra ngay"'
  );
});

test('B3-4: /giay-phep attributes node-edge-tts (MIT) and MASTER_AI_BRIEF reflects 14 sets (2.800 Qs)', () => {
  const licensesSrc = readRepoFile('src/app/giay-phep/page.tsx');
  assert.ok(licensesSrc.includes("name: 'node-edge-tts'"), '/giay-phep must list node-edge-tts');
  assert.ok(
    /name:\s*'node-edge-tts'[\s\S]{0,80}license:\s*'MIT'/.test(licensesSrc),
    '/giay-phep must specify MIT license for node-edge-tts'
  );

  const briefSrc = readRepoFile('docs/launch-playbook/MASTER_AI_BRIEF.md');
  assert.ok(briefSrc.includes('14 Bộ Đề'), 'MASTER_AI_BRIEF.md must reflect 14 Bộ Đề');
  assert.ok(briefSrc.includes('2.800'), 'MASTER_AI_BRIEF.md must reflect 2.800 câu');
  assert.equal(briefSrc.includes('12 Bộ Đề'), false, 'MASTER_AI_BRIEF.md must not retain stale 12 Bộ Đề');
  assert.equal(
    /(?:^|[^\d])2\.400\s*[Cc]âu/.test(briefSrc),
    false,
    'MASTER_AI_BRIEF.md must not retain stale 2.400 câu'
  );
});
