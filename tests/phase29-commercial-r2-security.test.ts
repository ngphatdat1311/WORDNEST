import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { AI_GENERATED_EXAM_SPECS } from '../src/lib/ai-generated-exams.ts';
import { isCommercialBuild, isExternalCopyrightedExamsEnabled } from '../src/lib/feature-flags.ts';
import { getMediaBaseUrl, isR2EligibleMediaPath, resolveMediaUrl } from '../src/lib/media-url.ts';
import { parseSentryDsn, sanitizeTelemetryMessage } from '../src/lib/observability.client.ts';
import {
  auditCommercialSpecs,
  collectCommercialAllowedRelativePaths,
  scrubThirdPartyAssetsInDir,
} from '../scripts/verify-commercial-clean.mjs';
import { listR2CommercialMediaFiles } from '../scripts/upload-media-to-r2.mjs';

test('Phase 29: COMMERCIAL_BUILD=true strictly blocks third-party books even if NEXT_PUBLIC_SHOW_EXTERNAL_EXAMS=true', () => {
  const prevCom = process.env.COMMERCIAL_BUILD;
  const prevExt = process.env.NEXT_PUBLIC_SHOW_EXTERNAL_EXAMS;
  try {
    process.env.COMMERCIAL_BUILD = 'true';
    process.env.NEXT_PUBLIC_SHOW_EXTERNAL_EXAMS = 'true';
    assert.equal(isCommercialBuild(), true);
    assert.equal(isExternalCopyrightedExamsEnabled(), false);

    process.env.COMMERCIAL_BUILD = 'false';
    process.env.NEXT_PUBLIC_SHOW_EXTERNAL_EXAMS = 'false';
    assert.equal(isCommercialBuild(), false);
    assert.equal(isExternalCopyrightedExamsEnabled(), false);
  } finally {
    if (prevCom === undefined) delete process.env.COMMERCIAL_BUILD;
    else process.env.COMMERCIAL_BUILD = prevCom;
    if (prevExt === undefined) delete process.env.NEXT_PUBLIC_SHOW_EXTERNAL_EXAMS;
    else process.env.NEXT_PUBLIC_SHOW_EXTERNAL_EXAMS = prevExt;
  }
});

test('Phase 29: Commercial audit passes with 0 third-party books & scrubber removes non-commercial files cleanly', () => {
  const errors = auditCommercialSpecs();
  assert.deepEqual(errors, []);

  const setCount = AI_GENERATED_EXAM_SPECS.length / 2;
  const allowed = collectCommercialAllowedRelativePaths();
  // Each full TOEIC set has 2 .tex + 1 cover + 1 mp3 + 1 transcript + 6 Part 1 photos = 11 exclusive public files
  assert.equal(allowed.size, setCount * 11);

  const r2Files = listR2CommercialMediaFiles();
  // Each full TOEIC set has 1 MP3 + 6 Part 1 photos + 1 cover = 8 R2 binary media files
  assert.equal(r2Files.length, setCount * 8);
  assert.equal(r2Files.filter((f) => f.contentType === 'audio/mpeg').length, setCount);
  assert.equal(r2Files.filter((f) => f.contentType === 'image/jpeg').length, setCount * 7);

  // Simulate scrubbing a staged standalone public/ directory containing a leaked third-party book
  const tmpPub = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-scrub-'));
  try {
    fs.mkdirSync(path.join(tmpPub, 'exams-latex'), { recursive: true });
    fs.mkdirSync(path.join(tmpPub, 'exam-covers'), { recursive: true });
    fs.writeFileSync(path.join(tmpPub, 'exams-latex', 'toeic-ai-450-t1-lc.tex'), 'exclusive');
    fs.writeFileSync(path.join(tmpPub, 'exams-latex', 'ets-2024-test1.tex'), 'third-party');
    fs.writeFileSync(path.join(tmpPub, 'exam-covers', 'hackers-1000.jpg'), 'third-party');

    const res = scrubThirdPartyAssetsInDir(tmpPub);
    assert.equal(res.removedCount, 2);
    assert.equal(fs.existsSync(path.join(tmpPub, 'exams-latex', 'toeic-ai-450-t1-lc.tex')), true);
    assert.equal(fs.existsSync(path.join(tmpPub, 'exams-latex', 'ets-2024-test1.tex')), false);
    assert.equal(fs.existsSync(path.join(tmpPub, 'exam-covers', 'hackers-1000.jpg')), false);
  } finally {
    fs.rmSync(tmpPub, { recursive: true, force: true });
  }
});

test('Phase 29: Cloudflare R2 media URL resolver rewrites audio/image/cover cleanly and preserves local fallback', () => {
  assert.equal(getMediaBaseUrl('https://media.wordnest.vn/'), 'https://media.wordnest.vn');
  assert.equal(getMediaBaseUrl('not-a-url'), '');
  assert.equal(isR2EligibleMediaPath('/exam-audio/toeic-ai-600-t2-lc.mp3'), true);
  assert.equal(isR2EligibleMediaPath('/exam-images/toeic-ai-600-t2-lc-q6.jpg'), true);
  assert.equal(isR2EligibleMediaPath('/exam-covers/toeic-ai-600-t2.jpg'), true);
  assert.equal(isR2EligibleMediaPath('/exams-latex/toeic-ai-600-t2-lc.tex'), false);

  assert.equal(
    resolveMediaUrl('/exam-audio/toeic-ai-600-t2-lc.mp3', 'https://media.wordnest.vn/'),
    'https://media.wordnest.vn/exam-audio/toeic-ai-600-t2-lc.mp3'
  );
  assert.equal(
    resolveMediaUrl('/exam-audio/toeic-ai-600-t2-lc.mp3', ''),
    '/exam-audio/toeic-ai-600-t2-lc.mp3'
  );
  assert.equal(
    resolveMediaUrl('/exams-latex/toeic-ai-600-t2-lc.tex', 'https://media.wordnest.vn'),
    '/exams-latex/toeic-ai-600-t2-lc.tex'
  );
});

test('Phase 29: Security CSP, PWA manifest & observability DSN sanitization are production-ready', () => {
  const nextCfg = fs.readFileSync(path.join(process.cwd(), 'next.config.ts'), 'utf8');
  assert.ok(nextCfg.includes('https://media.wordnest.vn'));
  assert.ok(nextCfg.includes('https://api-merchant.payos.vn'));
  assert.ok(nextCfg.includes('https://lh3.googleusercontent.com'));
  assert.ok(nextCfg.includes('microphone=(self)'));
  assert.ok(nextCfg.includes('Strict-Transport-Security'));

  const manifest = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public/manifest.json'), 'utf8')) as {
    display?: string;
    shortcuts?: unknown[];
    icons?: unknown[];
  };
  assert.equal(manifest.display, 'standalone');
  assert.ok(Array.isArray(manifest.shortcuts) && manifest.shortcuts.length >= 3);
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 4);

  const dsn = parseSentryDsn('https://abc123key@o99999.ingest.sentry.io/4500123');
  assert.ok(dsn);
  assert.equal(dsn.publicKey, 'abc123key');
  assert.equal(dsn.projectId, '4500123');
  assert.ok(dsn.envelopeEndpoint.includes('o99999.ingest.sentry.io/api/4500123/envelope/'));
  assert.ok(!dsn.envelopeEndpoint.includes('/store/'));

  const safeMsg = sanitizeTelemetryMessage('Failed with key AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz and Bearer eyJhbGciOi.test');
  assert.ok(!safeMsg.includes('AIzaSy'));
  assert.ok(!safeMsg.includes('eyJhbGciOi'));
  assert.ok(safeMsg.includes('[REDACTED_SECRET]'));
  assert.ok(safeMsg.includes('Bearer [REDACTED_SECRET]'));
});
