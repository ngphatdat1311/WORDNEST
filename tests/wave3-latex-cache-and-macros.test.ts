import assert from 'node:assert/strict';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  clearLatexExamParseCache,
  getLatexExamParseCacheSize,
  parseLatexExamDocument,
} from '../src/lib/latex-exam.ts';
import { CSKH_MACROS } from '../src/components/chat/cskh-macros.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'next/server') {
      const nextServerEntry = path.join(REPO_ROOT, 'node_modules/next/server.js');
      return nextResolve(pathToFileURL(nextServerEntry).href, context);
    }
    if (specifier.startsWith('@/')) {
      const candidateBase = path.join(SRC_ROOT, specifier.slice(2));
      for (const ext of ['', '.ts', '.tsx', '/index.ts']) {
        const full = candidateBase + ext;
        if (fsSync.existsSync(full) && fsSync.statSync(full).isFile()) {
          return nextResolve(pathToFileURL(full).href, context);
        }
      }
    }
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      context.parentURL?.startsWith('file://')
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const candidateBase = path.resolve(parentDir, specifier);
      if (!fsSync.existsSync(candidateBase)) {
        for (const ext of ['.ts', '.tsx']) {
          const full = candidateBase + ext;
          if (fsSync.existsSync(full) && fsSync.statSync(full).isFile()) {
            return nextResolve(pathToFileURL(full).href, context);
          }
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

describe('Wave 3C — LaTeX Exam Parser LRU Cache', () => {
  it('returns identical results on cache HIT, isolates shallow array mutations, and updates on changed input', () => {
    clearLatexExamParseCache();
    assert.equal(getLatexExamParseCacheSize(), 0);

    const sampleTex = `
\\badge{WORDNEST · 600-700 RC}
\\title{WordNest TOEIC 600-700 · Bộ 1}
\\subtitle{Reading Comprehension}
\\section*{Part 5: Incomplete Sentences}
\\begin{enumerate}
\\item[101.] Ms. Tran \\blank[101] the quarterly report before Friday.
\\textbf{(A)} submit \\quad \\textbf{(B)} submitted \\quad \\textbf{(C)} submitting \\quad \\textbf{(D)} submission
\\end{enumerate}
`;

    const first = parseLatexExamDocument(sampleTex);
    assert.equal(getLatexExamParseCacheSize(), 1);
    assert.ok(first.length >= 3, 'Expected title, heading, and list blocks');

    const second = parseLatexExamDocument(sampleTex);
    assert.equal(getLatexExamParseCacheSize(), 1, 'Cache HIT should not add a duplicate entry');
    assert.deepEqual(second, first, 'Cached parse result must match original parse result');
    assert.notEqual(second, first, 'Must return a shallow array copy to prevent external mutation');

    // Mutating returned array must not pollute cache
    first.push({ id: 'mutated', kind: 'rule' });
    const third = parseLatexExamDocument(sampleTex);
    assert.equal(third.length, second.length, 'Mutating caller array must not affect cached blocks');

    // Changing a single character of the exact same length must produce updated blocks
    const modifiedTex = sampleTex.replace('Ms. Tran', 'Mr. Minh');
    assert.equal(modifiedTex.length, sampleTex.length);
    const fourth = parseLatexExamDocument(modifiedTex);
    assert.equal(getLatexExamParseCacheSize(), 2);
    assert.notDeepEqual(fourth, second, 'Modified input must not collide with cached entry');
  });

  it('evicts oldest entries cleanly when exceeding LRU maxEntries (30)', () => {
    clearLatexExamParseCache();
    for (let i = 1; i <= 35; i++) {
      const doc = `\\title{WordNest TOEIC Test ${i}}\n\\section*{Part 5}\n\\begin{enumerate}\n\\item[${100 + i}.] Sample sentence number ${i}.\n\\end{enumerate}`;
      const blocks = parseLatexExamDocument(doc);
      assert.ok(blocks.length >= 2);
    }
    assert.equal(
      getLatexExamParseCacheSize(),
      30,
      'LRU cache size must stay bounded at maxEntries = 30'
    );
  });
});

describe('Wave 3C — CSKH Quick Reply Macros (8 templates + Brand Invariants)', () => {
  it('provides exactly 8 complete Vietnamese macros covering all 4 CSKH tracks', () => {
    assert.equal(CSKH_MACROS.length, 8);

    const ids = new Set(CSKH_MACROS.map((m) => m.id));
    assert.equal(ids.size, 8, 'Every CSKH macro must have a unique id');

    const expectedIds = [
      'otp_missing',
      'payos_pending',
      'device_limit',
      'audio_troubleshoot',
      'question_report_thanks',
      'group_club_consult',
      'fsrs_guide',
      'refund_7_days',
    ];
    for (const id of expectedIds) {
      assert.ok(ids.has(id), `Missing expected CSKH macro id: ${id}`);
    }

    const categories = new Set(CSKH_MACROS.map((m) => m.category));
    assert.deepEqual(
      [...categories].sort(),
      ['account', 'billing', 'content', 'learning_tech'],
      'Macros must cover all 4 CSKH tracks'
    );

    for (const macro of CSKH_MACROS) {
      assert.ok(macro.title.trim().length >= 8, `Macro ${macro.id} title too short`);
      assert.ok(macro.shortLabel.trim().length >= 4, `Macro ${macro.id} shortLabel too short`);
      assert.ok(macro.body.trim().length >= 80, `Macro ${macro.id} body should be detailed and helpful`);
    }
  });

  it('strictly obeys commercial brand invariants (no BYOK jargon, no AI attached to exam names)', () => {
    const forbiddenExamAiPattern =
      /(?:đề(?:\s+thi|\s+thực\s+chiến)?\s+ai\b|bộ\s+đề\s+ai\b|ai\s+toeic\b|toeic\s+ai\b|ai\s+ielts\b|ielts\s+ai\b)/i;

    for (const macro of CSKH_MACROS) {
      const combined = `${macro.title}\n${macro.shortLabel}\n${macro.categoryLabel}\n${macro.body}`;
      assert.equal(
        /\bbyok\b/i.test(combined),
        false,
        `CSKH macro ${macro.id} must NEVER mention BYOK jargon`
      );
      assert.equal(
        forbiddenExamAiPattern.test(combined),
        false,
        `CSKH macro ${macro.id} must NEVER attach "AI" to exam titles`
      );
    }
  });

  it('gates the CSKH macro toggle in ChatView strictly behind currentUser.role === admin', async () => {
    const chatViewSource = await fs.readFile(
      path.join(process.cwd(), 'src/components/ChatView.tsx'),
      'utf8'
    );
    const toggleIdx = chatViewSource.indexOf('data-testid="admin-cskh-macros-toggle"');
    assert.ok(toggleIdx > 0, 'ChatView.tsx must render admin-cskh-macros-toggle');
    const surrounding = chatViewSource.slice(Math.max(0, toggleIdx - 800), toggleIdx);
    assert.ok(
      surrounding.includes("currentUser.role === 'admin'"),
      'admin-cskh-macros-toggle must be strictly gated behind currentUser.role === admin'
    );
  });
});

describe('Wave 3C — Tutor STT short-circuit for ultra-short real audio without consuming quota', () => {
  it('returns HTTP 200 tooShort=true for real WebM header < 1200 bytes without consuming AI quota or calling Gemini', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'wn-wave3c-stt-'));
    const prevEnv = {
      WORDNEST_AUTH_MODE: process.env.WORDNEST_AUTH_MODE,
      WORDNEST_AUTH_DB_PATH: process.env.WORDNEST_AUTH_DB_PATH,
      WORDNEST_DATA_DIR: process.env.WORDNEST_DATA_DIR,
      WORDNEST_D1_WORKER_URL: process.env.WORDNEST_D1_WORKER_URL,
      WORDNEST_D1_API_SECRET: process.env.WORDNEST_D1_API_SECRET,
      WORDNEST_CLOUD_URL: process.env.WORDNEST_CLOUD_URL,
      GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    };
    const origFetch = globalThis.fetch;
    let geminiCalls = 0;

    try {
      process.env.WORDNEST_AUTH_MODE = 'local_file';
      process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth.json');
      process.env.WORDNEST_DATA_DIR = tmpDir;
      delete process.env.WORDNEST_D1_WORKER_URL;
      delete process.env.WORDNEST_D1_API_SECRET;
      delete process.env.WORDNEST_CLOUD_URL;
      process.env.GEMINI_API_KEY = 'AIzaSyWave3cSttShortCircuitTestKey12345';

      const { NextRequest } = (await import('next/server')) as typeof import('next/server');
      const authDb = await import('../src/lib/auth-db.server.ts');
      const quotaGuard = await import('../src/lib/ai-quota-guard.server.ts');
      const sttRoute = await import('../src/app/api/tutor-stt/route.ts');

      authDb.invalidateLocalAuthDbCache();
      const created = await authDb.dbCreateUser({
        username: 'wave3c_stt_user',
        email: 'wave3c_stt@example.com',
        password: 'Password123!',
        displayName: 'Wave 3C STT Learner',
        role: 'learner',
        planTier: 'free',
        actor: 'admin',
      });

      const token = authDb.createSessionToken(created, 3600);
      const cookie = `${authDb.SESSION_COOKIE_NAME}=${token}`;
      const publicUser = authDb.toPublicUser(created);

      globalThis.fetch = (async (...args: Parameters<typeof fetch>) => {
        const url = String(args[0]);
        if (url.includes('generativelanguage.googleapis.com')) {
          geminiCalls += 1;
        }
        return origFetch(...args);
      }) as typeof fetch;

      // Build a real WebM/EBML header buffer (500 bytes < 1200 bytes)
      const shortWebm = new Uint8Array(500);
      shortWebm[0] = 0x1a;
      shortWebm[1] = 0x45;
      shortWebm[2] = 0xdf;
      shortWebm[3] = 0xa3;

      const form = new FormData();
      form.set('audio', new File([shortWebm], 'tap.webm', { type: 'audio/webm' }));

      const res = await sttRoute.POST(
        new NextRequest('http://localhost:3000/api/tutor-stt', {
          method: 'POST',
          headers: { Cookie: cookie, 'x-forwarded-for': '10.30.3.1' },
          body: form,
        })
      );

      assert.equal(res.status, 200);
      const body = (await res.json()) as {
        transcript?: string;
        text?: string;
        tooShort?: boolean;
        message?: string;
      };
      assert.equal(body.tooShort, true);
      assert.equal(body.text, '');
      assert.equal(body.transcript, '');
      assert.ok((body.message || '').includes('Cô My'));
      assert.equal(geminiCalls, 0, 'Short real WebM must NOT call Gemini STT');

      // Verify zero general AI quota was consumed (first real consumption must report used === 1)
      const quotaAfter = await quotaGuard.checkAndConsumeGeneralAiQuota(publicUser, {
        hasValidPersonalKey: false,
      });
      assert.equal(quotaAfter.allowed, true);
      assert.equal(quotaAfter.used, 1, 'Short real WebM must NOT have consumed any general AI quota');
      await quotaGuard.refundQuotaIfConsumed(quotaAfter.consumptionReceipt);
    } finally {
      globalThis.fetch = origFetch;
      for (const [k, v] of Object.entries(prevEnv)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
      await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
  });
});
