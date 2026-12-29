import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import worker from '../cloudflare/d1-worker/src/index.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'next/server') {
      const nextServerEntry = path.join(REPO_ROOT, 'node_modules/next/server.js');
      return nextResolve(pathToFileURL(nextServerEntry).href, context);
    }
    if (specifier === 'node-edge-tts/dist/drm') {
      const drmEntry = path.join(REPO_ROOT, 'node_modules/node-edge-tts/dist/drm.js');
      return nextResolve(pathToFileURL(drmEntry).href, context);
    }
    if (specifier.startsWith('@/')) {
      const candidateBase = path.join(SRC_ROOT, specifier.slice(2));
      for (const ext of ['', '.ts', '.tsx', '/index.ts']) {
        const full = candidateBase + ext;
        if (fs.existsSync(full) && fs.statSync(full).isFile()) {
          return nextResolve(pathToFileURL(full).href, context);
        }
      }
    }
    if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith('file://')) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const candidateBase = path.resolve(parentDir, specifier);
      if (!fs.existsSync(candidateBase)) {
        for (const ext of ['.ts', '.tsx']) {
          const full = candidateBase + ext;
          if (fs.existsSync(full) && fs.statSync(full).isFile()) {
            return nextResolve(pathToFileURL(full).href, context);
          }
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.endsWith('/src/lib/edge-tts-pool.ts')) {
      return {
        format: 'module',
        source: `export async function synthesizeEdgeNeuralSpeech() { return new Uint8Array(800).fill(0x55); }`,
        shortCircuit: true,
      };
    }
    if (url.startsWith('file://') && url.endsWith('.json')) {
      const filePath = fileURLToPath(url);
      return {
        format: 'module',
        source: `export default ${fs.readFileSync(filePath, 'utf8')};`,
        shortCircuit: true,
      };
    }
    if (
      url.startsWith('file://') &&
      url.endsWith('.ts') &&
      (url.includes('/src/app/api/') || url.includes('/src/lib/'))
    ) {
      const filePath = fileURLToPath(url);
      const source = fs.readFileSync(filePath, 'utf8');
      const transpiled = ts.transpileModule(source, {
        fileName: filePath,
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          verbatimModuleSyntax: false,
        },
      });
      return {
        format: 'module',
        source: transpiled.outputText,
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

const { NextRequest } = (await import('next/server')) as typeof import('next/server');
const authDb = (await import('../src/lib/auth-db.server.ts')) as typeof import('../src/lib/auth-db.server.ts');
const commercialDb = (await import(
  '../src/lib/commercial-db.server.ts'
)) as typeof import('../src/lib/commercial-db.server.ts');
const quotaGuard = (await import(
  '../src/lib/ai-quota-guard.server.ts'
)) as typeof import('../src/lib/ai-quota-guard.server.ts');
const voiceResilience = (await import(
  '../src/lib/tutor-voice-resilience.ts'
)) as typeof import('../src/lib/tutor-voice-resilience.ts');
const keyPool = (await import(
  '../src/lib/gemini-key-pool.server.ts'
)) as typeof import('../src/lib/gemini-key-pool.server.ts');

const examTutorRoute = (await import(
  '../src/app/api/exam-tutor/route.ts'
)) as typeof import('../src/app/api/exam-tutor/route.ts');
const tutorTtsRoute = (await import(
  '../src/app/api/tutor-tts/route.ts'
)) as typeof import('../src/app/api/tutor-tts/route.ts');
const tutorCompanionRoute = (await import(
  '../src/app/api/tutor-companion/route.ts'
)) as typeof import('../src/app/api/tutor-companion/route.ts');
const tutorSttRoute = (await import(
  '../src/app/api/tutor-stt/route.ts'
)) as typeof import('../src/app/api/tutor-stt/route.ts');
const aiCoachRoute = (await import(
  '../src/app/api/ai-coach/route.ts'
)) as typeof import('../src/app/api/ai-coach/route.ts');
const translateRoute = (await import(
  '../src/app/api/translate/route.ts'
)) as typeof import('../src/app/api/translate/route.ts');
const lookupRoute = (await import(
  '../src/app/api/lookup/route.ts'
)) as typeof import('../src/app/api/lookup/route.ts');
const youtubeTranscriptRoute = (await import(
  '../src/app/api/youtube/transcript/route.ts'
)) as typeof import('../src/app/api/youtube/transcript/route.ts');
const verifyKeyRoute = (await import(
  '../src/app/api/ai/verify-key/route.ts'
)) as typeof import('../src/app/api/ai/verify-key/route.ts');

async function withTempLocalEnv(fn: (tmpDir: string) => Promise<void>): Promise<void> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-fix07-'));
  const prev: Record<string, string | undefined> = {
    WORDNEST_AUTH_MODE: process.env.WORDNEST_AUTH_MODE,
    WORDNEST_AUTH_DB_PATH: process.env.WORDNEST_AUTH_DB_PATH,
    WORDNEST_DATA_DIR: process.env.WORDNEST_DATA_DIR,
    WORDNEST_D1_WORKER_URL: process.env.WORDNEST_D1_WORKER_URL,
    WORDNEST_D1_API_SECRET: process.env.WORDNEST_D1_API_SECRET,
    WORDNEST_CLOUD_URL: process.env.WORDNEST_CLOUD_URL,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GEMINI_API_KEYS: process.env.GEMINI_API_KEYS,
    WORDNEST_DEV_AUTO_LOGIN: process.env.WORDNEST_DEV_AUTO_LOGIN,
  };

  process.env.WORDNEST_AUTH_MODE = 'local_file';
  process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth.json');
  process.env.WORDNEST_DATA_DIR = tmpDir;
  delete process.env.WORDNEST_D1_WORKER_URL;
  delete process.env.WORDNEST_D1_API_SECRET;
  delete process.env.WORDNEST_CLOUD_URL;
  delete process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEYS;
  delete process.env.WORDNEST_DEV_AUTO_LOGIN;

  keyPool.invalidateAiKeyCache();
  voiceResilience.resetGeminiTtsCircuitForTests();
  quotaGuard.resetAoedeTurnDedupeForTests();

  try {
    await fn(tmpDir);
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    keyPool.invalidateAiKeyCache();
    voiceResilience.resetGeminiTtsCircuitForTests();
    quotaGuard.resetAoedeTurnDedupeForTests();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function createUserAndCookie(params: {
  username: string;
  planTier: 'free' | 'self_study' | 'pro' | 'club';
  role?: 'learner' | 'admin';
}): Promise<{ user: ReturnType<typeof authDb.toPublicUser>; cookie: string }> {
  const created = await authDb.dbCreateUser({
    username: params.username,
    displayName: params.username,
    password: 'StrongPassword@2026',
    role: params.role || 'learner',
    planTier: params.planTier,
    actor: 'admin',
  });
  const token = authDb.createSessionToken(created, 3600);
  return {
    user: authDb.toPublicUser(created),
    cookie: `${authDb.SESSION_COOKIE_NAME}=${token}`,
  };
}

function makeFakeWavBase64(): string {
  const pcm = Buffer.alloc(2048, 0x11);
  return pcm.toString('base64');
}

function signWorkerSessionToken(
  payload: { uid: string; u: string; role: 'admin' | 'learner'; pv: string; exp: number },
  secret: string
): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', secret)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

test('Fix 07 (T5-04): Atomic concurrency Promise.all 10x tutor quota for Free (limit 3) allows EXACTLY 3', async () => {
  await withTempLocalEnv(async () => {
    const { user: freeUser } = await createUserAndCookie({
      username: 'fix07_conc_free',
      planTier: 'free',
    });
    const now = new Date('2026-12-26T09:00:00.000Z');

    const results = await Promise.all(
      Array.from({ length: 10 }, () => quotaGuard.checkAndConsumeTutorQuota(freeUser, { now }))
    );

    const allowedCount = results.filter((r) => r.allowed).length;
    const blockedCount = results.filter((r) => !r.allowed).length;
    assert.equal(allowedCount, 3, 'Exactly 3 concurrent requests must succeed for Free limit 3');
    assert.equal(blockedCount, 7, 'Remaining 7 concurrent requests must be rejected');

    const summary = await quotaGuard.getUserLiveTutorQuotaSummary(freeUser, now);
    assert.equal(summary.used, 3);
    assert.equal(summary.remaining, 0);
  });
});

test('Fix 07 (T5-04): Free tier CANNOT bypass quota via x-gemini-key and verify-key returns 403', async () => {
  await withTempLocalEnv(async () => {
    const { user: freeUser, cookie: freeCookie } = await createUserAndCookie({
      username: 'fix07_byok_free',
      planTier: 'free',
    });
    const { user: selfStudyUser } = await createUserAndCookie({
      username: 'fix07_byok_self',
      planTier: 'self_study',
    });
    const now = new Date('2026-12-26T09:30:00.000Z');

    // Free user passing valid-looking BYOK key must STILL consume quota and be blocked on turn 4
    const fakeValidFormatKey = 'AIzaSyFreeUserByokAttempt123456789012345';
    const byokCheck = quotaGuard.resolveByokHeaderForUser(
      freeUser,
      new Headers({ 'x-gemini-key': fakeValidFormatKey }),
      now
    );
    assert.equal(byokCheck.canUsePersonalKey, false);
    assert.equal(byokCheck.hasValidPersonalKey, false);
    assert.equal(byokCheck.blockedByPlan, true);
    assert.equal(byokCheck.effectiveHeaders.get('x-gemini-key'), null);

    for (let i = 1; i <= 3; i += 1) {
      const r = await quotaGuard.checkAndConsumeTutorQuota(freeUser, {
        hasPersonalKey: true,
        now,
      });
      assert.equal(r.allowed, true);
      assert.equal(r.bypassedByPersonalKey, false);
      assert.equal(r.used, i);
    }
    const turn4 = await quotaGuard.checkAndConsumeTutorQuota(freeUser, {
      hasPersonalKey: true,
      now,
    });
    assert.equal(turn4.allowed, false);
    assert.equal(turn4.bypassedByPersonalKey, false);

    // Self-Study user CAN bypass via valid personal key
    const selfByok = quotaGuard.resolveByokHeaderForUser(
      selfStudyUser,
      new Headers({ 'x-gemini-key': fakeValidFormatKey }),
      now
    );
    assert.equal(selfByok.canUsePersonalKey, true);
    assert.equal(selfByok.hasValidPersonalKey, true);
    const selfTurn = await quotaGuard.checkAndConsumeTutorQuota(selfStudyUser, {
      hasValidPersonalKey: selfByok.hasValidPersonalKey,
      now,
    });
    assert.equal(selfTurn.allowed, true);
    assert.equal(selfTurn.bypassedByPersonalKey, true);

    // POST /api/ai/verify-key blocks Free tier with HTTP 403
    const verifyRes = await verifyKeyRoute.POST(
      new NextRequest('http://localhost:3000/api/ai/verify-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: freeCookie },
        body: JSON.stringify({ apiKey: fakeValidFormatKey }),
      })
    );
    assert.equal(verifyRes.status, 403);
    const verifyBody = (await verifyRes.json()) as { ok: boolean; reason?: string };
    assert.equal(verifyBody.ok, false);
    assert.equal(verifyBody.reason, 'plan_upgrade_required');
  });
});

test('Fix 07 (T5-01, T6-02, T7-06): Enforces swGradeLimit & general/youtube AI quotas across all 6 routes', async () => {
  await withTempLocalEnv(async () => {
    const { user: freeUser, cookie: freeCookie } = await createUserAndCookie({
      username: 'fix07_routes_free',
      planTier: 'free',
    });
    const { cookie: selfCookie } = await createUserAndCookie({
      username: 'fix07_routes_self',
      planTier: 'self_study',
    });
    const { user: proUser, cookie: proCookie } = await createUserAndCookie({
      username: 'fix07_routes_pro',
      planTier: 'pro',
    });

    // 1. Free user CANNOT grade Speaking or Writing (even when sending x-gemini-key!) -> 403
    const fakeKey = 'AIzaSyFreeCannotBypassSw123456789012345';
    const freeSpeakRes = await tutorCompanionRoute.POST(
      new NextRequest('http://localhost:3000/api/tutor-companion', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: freeCookie,
          'x-gemini-key': fakeKey,
        },
        body: JSON.stringify({
          mode: 'speaking_eval',
          partLabel: 'Part 1',
          question: 'What do you enjoy doing on weekends?',
          typedAnswer: 'I enjoy reading English books and practicing listening every morning.',
        }),
      })
    );
    assert.equal(freeSpeakRes.status, 403);

    const freeWriteRes = await tutorCompanionRoute.POST(
      new NextRequest('http://localhost:3000/api/tutor-companion', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: freeCookie,
          'x-gemini-key': fakeKey,
        },
        body: JSON.stringify({
          mode: 'writing_eval',
          taskLabel: 'Task 2',
          prompt: 'Some people think technology improves education.',
          essay:
            'Technology plays an increasingly vital role in modern education because students can access diverse learning materials anytime anywhere in the world today.',
        }),
      })
    );
    assert.equal(freeWriteRes.status, 403);

    // 2. Self-Study user without BYOK also gets 403 for S/W (swGradeLimit === 0)
    const selfWriteRes = await tutorCompanionRoute.POST(
      new NextRequest('http://localhost:3000/api/tutor-companion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: selfCookie },
        body: JSON.stringify({
          mode: 'writing_eval',
          taskLabel: 'Task 2',
          prompt: 'Some people think technology improves education.',
          essay:
            'Technology plays an increasingly vital role in modern education because students can access diverse learning materials anytime anywhere in the world today.',
        }),
      })
    );
    assert.equal(selfWriteRes.status, 403);

    // 3. Pro user has 15/month swGradeLimit -> simulate 15 used -> 16th returns 429
    const { dayKey, monthKey } = quotaGuard.getQuotaPeriodKeys();
    await commercialDb.commercialIncrementQuota({
      userId: proUser.id,
      periodKey: monthKey,
      metric: 'sw_grades',
      delta: 15,
    });
    const proWriteExhausted = await tutorCompanionRoute.POST(
      new NextRequest('http://localhost:3000/api/tutor-companion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: proCookie },
        body: JSON.stringify({
          mode: 'writing_eval',
          taskLabel: 'Task 2',
          prompt: 'Some people think technology improves education.',
          essay:
            'Technology plays an increasingly vital role in modern education because students can access diverse learning materials anytime anywhere in the world today.',
        }),
      })
    );
    assert.equal(proWriteExhausted.status, 429);

    // 4. Exhaust Free user's daily general AI quota (15/day) -> blocked across tutor-companion, ai-coach, tutor-stt, translate(preferAi)
    await commercialDb.commercialIncrementQuota({
      userId: freeUser.id,
      periodKey: `util:${dayKey}`,
      metric: 'tutor_turns',
      delta: 15,
    });

    const companionBlocked = await tutorCompanionRoute.POST(
      new NextRequest('http://localhost:3000/api/tutor-companion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: freeCookie },
        body: JSON.stringify({
          mode: 'dictation_coach',
          targetSentence: 'Check it out right now.',
        }),
      })
    );
    assert.equal(companionBlocked.status, 429);

    const coachBlocked = await aiCoachRoute.POST(
      new NextRequest('http://localhost:3000/api/ai-coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: freeCookie },
        body: JSON.stringify({ mode: 'explain', word: 'resilient' }),
      })
    );
    assert.equal(coachBlocked.status, 429);

    const form = new FormData();
    form.set('audio', new File([new Uint8Array(64)], 'clip.webm', { type: 'audio/webm' }));
    const sttHeaders = new Headers();
    sttHeaders.set('cookie', freeCookie);
    const sttReq = new NextRequest('http://localhost:3000/api/tutor-stt', {
      method: 'POST',
      headers: sttHeaders,
      body: form,
    });
    const sttBlocked = await tutorSttRoute.POST(sttReq);
    assert.equal(sttBlocked.status, 429);

    // Translate with preferAi=true when server key exists returns 429 when general quota exhausted
    process.env.GEMINI_API_KEY = 'AIzaSyTestServerKeyForTranslate1234567';
    keyPool.invalidateAiKeyCache();
    const translateBlocked = await translateRoute.POST(
      new NextRequest('http://localhost:3000/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: freeCookie },
        body: JSON.stringify({
          preferAi: true,
          segments: [{ id: 's1', text: 'Uncached unique fix07 sentence for quota test.' }],
        }),
      })
    );
    assert.equal(translateBlocked.status, 429);

    // Lookup fallback MUST NOT call Gemini when general AI quota is exhausted (falls back gracefully to 0đ dict/translate)
    const origLookupFetch = globalThis.fetch;
    let lookupGeminiCalls = 0;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.includes('generativelanguage.googleapis.com')) {
        lookupGeminiCalls += 1;
        return new Response(JSON.stringify({ candidates: [] }), { status: 200 });
      }
      if (url.includes('dictionaryapi.dev')) {
        return new Response(JSON.stringify([]), { status: 404 });
      }
      if (url.includes('translate.googleapis.com') || url.includes('mymemory.translated.net')) {
        return new Response(JSON.stringify([[['nghĩa thử nghiệm', 'fix07uncommonword']]]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return origLookupFetch(input, init);
    }) as typeof fetch;
    try {
      const lookupRes = await lookupRoute.GET(
        new NextRequest('http://localhost:3000/api/lookup?word=fix07uncommonword', {
          method: 'GET',
          headers: { Cookie: freeCookie },
        })
      );
      assert.equal(lookupRes.status, 200);
      assert.equal(
        lookupGeminiCalls,
        0,
        'Lookup must skip Gemini enrichment when general AI quota is exhausted'
      );
    } finally {
      globalThis.fetch = origLookupFetch;
    }

    // 5. YouTube transcript forceAi=1 capped at 2/day for Free user -> simulate 2 used -> 3rd returns 429
    await commercialDb.commercialIncrementQuota({
      userId: freeUser.id,
      periodKey: `ytai:${dayKey}`,
      metric: 'tutor_turns',
      delta: 2,
    });
    const ytBlocked = await youtubeTranscriptRoute.GET(
      new NextRequest('http://localhost:3000/api/youtube/transcript?url=https://youtu.be/dQw4w9WgXcQ&forceAi=1', {
        method: 'GET',
        headers: { Cookie: freeCookie },
      })
    );
    assert.equal(ytBlocked.status, 429);
  });
});

test('Fix 07 (T5-03, T5-05, T5-06): Fake BYOK key never trips global Aoede circuit, turnId dedupes 3->1, split TTS cache & no wasted exam-tutor quota', async () => {
  await withTempLocalEnv(async () => {
    const SERVER_KEY = 'AIzaSyRealServerAoedeKey123456789012345';
    const FAKE_BYOK_KEY = 'AIzaSyFakeClientByokKey1234567890123456';
    process.env.GEMINI_API_KEY = SERVER_KEY;
    keyPool.invalidateAiKeyCache();

    const { user: freeUser, cookie: freeCookie } = await createUserAndCookie({
      username: 'fix07_voice_free',
      planTier: 'free',
    });
    const { user: proUser, cookie: proCookie } = await createUserAndCookie({
      username: 'fix07_voice_pro',
      planTier: 'pro',
    });

    // 1. exam-tutor MUST NOT deduct quota on bad JSON (400), locked exam (403), or offline/proactive mode (200)
    const badJsonRes = await examTutorRoute.POST(
      new NextRequest('http://localhost:3000/api/exam-tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: freeCookie },
        body: '{invalid-json',
      })
    );
    assert.equal(badJsonRes.status, 400);

    const lockedExamRes = await examTutorRoute.POST(
      new NextRequest('http://localhost:3000/api/exam-tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: freeCookie },
        body: JSON.stringify({ examId: 'toeic-ai-600-t1-rc', questionId: 'q101', studentMessage: 'Giải câu 101' }),
      })
    );
    assert.equal(lockedExamRes.status, 403);

    const offlineRes = await examTutorRoute.POST(
      new NextRequest('http://localhost:3000/api/exam-tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: freeCookie },
        body: JSON.stringify({
          examId: 'toeic-ai-450-t1-rc',
          questionId: 'q101',
          backendMode: 'offline',
          customExamContext: {
            questionNumber: 101,
            track: 'toeic_lr',
            prompt: 'Sample question',
            correctAnswer: 'A',
            explanationVi: 'Giải thích mẫu',
          },
        }),
      })
    );
    assert.equal(offlineRes.status, 200);
    const summaryAfterNonAi = await quotaGuard.getUserLiveTutorQuotaSummary(freeUser);
    assert.equal(summaryAfterNonAi.used, 0, 'Non-LLM/invalid/403 exam-tutor calls must NOT deduct quota');

    // 2. Mock fetch for Gemini TTS to test Global Circuit Breaker DoS & Split Cache & turnId dedupe
    const origFetch = globalThis.fetch;
    let geminiCallsWithServerKey = 0;
    const fakeWavB64 = makeFakeWavBase64();

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.includes('generativelanguage.googleapis.com')) {
        const hdrs = new Headers(init?.headers);
        const sentKey = hdrs.get('x-goog-api-key') || '';
        if (sentKey === FAKE_BYOK_KEY) {
          return new Response(JSON.stringify({ error: { message: 'API key not valid' } }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        if (sentKey === SERVER_KEY) {
          geminiCallsWithServerKey += 1;
          return new Response(
            JSON.stringify({
              candidates: [
                {
                  content: {
                    parts: [{ inlineData: { mimeType: 'audio/l16;rate=24000', data: fakeWavB64 } }],
                  },
                },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
      }
      return origFetch(input, init);
    }) as typeof fetch;

    try {
      // 2a. Pro user sends FAKE BYOK key -> Google returns 401 -> MUST NOT open global Aoede circuit breaker!
      voiceResilience.resetGeminiTtsCircuitForTests();
      const fakeByokReq = new NextRequest('http://localhost:3000/api/tutor-tts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: proCookie,
          'x-gemini-key': FAKE_BYOK_KEY,
        },
        body: JSON.stringify({
          text: 'Thử nghiệm khóa cá nhân giả.',
          voiceId: 'gemini-aoede-co-my',
        }),
      });
      await tutorTtsRoute.POST(fakeByokReq);
      assert.equal(
        voiceResilience.getGeminiTtsCircuitState().isOpen,
        false,
        'Client BYOK 401 MUST NOT trip global Aoede circuit breaker'
      );

      // Pro user sends malformed BYOK key -> 400 and MUST NOT open global circuit breaker
      const malformedRes = await tutorTtsRoute.POST(
        new NextRequest('http://localhost:3000/api/tutor-tts', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Cookie: proCookie,
            'x-gemini-key': 'bad-key-format',
          },
          body: JSON.stringify({
            text: 'Thử nghiệm khóa sai định dạng.',
            voiceId: 'gemini-aoede-co-my',
          }),
        })
      );
      assert.equal(malformedRes.status, 400);
      assert.equal(voiceResilience.getGeminiTtsCircuitState().isOpen, false);

      // 2b. Immediately after, Pro user WITHOUT BYOK still gets real Gemini Aoede!
      const proNormalRes = await tutorTtsRoute.POST(
        new NextRequest('http://localhost:3000/api/tutor-tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: proCookie },
          body: JSON.stringify({
            text: 'Câu 101 chọn đáp án A nhé.',
            voiceId: 'gemini-aoede-co-my',
            turnId: 'pro-turn-check-circuit',
          }),
        })
      );
      assert.equal(proNormalRes.status, 200);
      assert.equal(proNormalRes.headers.get('X-WordNest-TTS-Provider'), 'gemini-tts');

      // 2c. 1 turnId firing 3 clauses (concurrent + sequential) consumes EXACTLY 1 aoede_turns!
      const freeTurnId = 'free-reply-turn-3-clauses';
      const [c1, c2] = await Promise.all([
        tutorTtsRoute.POST(
          new NextRequest('http://localhost:3000/api/tutor-tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Cookie: freeCookie },
            body: JSON.stringify({
              text: 'Mệnh đề một của Cô My.',
              voiceId: 'gemini-aoede-co-my',
              turnId: freeTurnId,
            }),
          })
        ),
        tutorTtsRoute.POST(
          new NextRequest('http://localhost:3000/api/tutor-tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Cookie: freeCookie },
            body: JSON.stringify({
              text: 'Mệnh đề hai của Cô My.',
              voiceId: 'gemini-aoede-co-my',
              turnId: freeTurnId,
            }),
          })
        ),
      ]);
      const c3 = await tutorTtsRoute.POST(
        new NextRequest('http://localhost:3000/api/tutor-tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: freeCookie },
          body: JSON.stringify({
            text: 'Mệnh đề ba của Cô My.',
            voiceId: 'gemini-aoede-co-my',
            turnId: freeTurnId,
          }),
        })
      );
      assert.equal(c1.headers.get('X-WordNest-TTS-Provider'), 'gemini-tts');
      assert.equal(c2.headers.get('X-WordNest-TTS-Provider'), 'gemini-tts');
      assert.equal(c3.headers.get('X-WordNest-TTS-Provider'), 'gemini-tts');

      // Verify getUserLiveTutorQuotaSummary reads dayKey for Free user and sees EXACTLY 1 aoede_turns!
      const freeSummary = await quotaGuard.getUserLiveTutorQuotaSummary(freeUser);
      assert.equal(freeSummary.aoedeUsed, 1, '3 clauses with same turnId must consume only 1 aoede_turns');

      // 2d. When circuit breaker IS open, tutor-tts does NOT deduct aoede_turns
      voiceResilience.recordGeminiTtsFailure('simulated-server-outage', 503);
      assert.equal(voiceResilience.getGeminiTtsCircuitState().isOpen, true);
      const beforeCircuitOpen = (await quotaGuard.getUserLiveTutorQuotaSummary(proUser)).aoedeUsed;
      await tutorTtsRoute.POST(
        new NextRequest('http://localhost:3000/api/tutor-tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: proCookie },
          body: JSON.stringify({
            text: 'Câu test khi circuit breaker mở.',
            voiceId: 'gemini-aoede-co-my',
            turnId: 'turn-when-circuit-open',
          }),
        })
      );
      const afterCircuitOpen = (await quotaGuard.getUserLiveTutorQuotaSummary(proUser)).aoedeUsed;
      assert.equal(
        afterCircuitOpen,
        beforeCircuitOpen,
        'Open circuit breaker must NOT deduct aoede_turns'
      );
      voiceResilience.resetGeminiTtsCircuitForTests();

      // 2e. Split cache: Free user exhausted Aoede -> Edge fallback caches under edge-neural only;
      // Pro user requesting the EXACT SAME text MUST still get gemini-tts (NOT poisoned edge cache)!
      const { dayKey } = quotaGuard.getQuotaPeriodKeys();
      await commercialDb.commercialIncrementQuota({
        userId: freeUser.id,
        periodKey: dayKey,
        metric: 'aoede_turns',
        delta: 3,
      });
      const sharedText = 'Câu 105 bẫy chia động từ rất hay ra thi.';
      const callsBeforeShared = geminiCallsWithServerKey;

      // Free user is over Aoede quota -> will NOT call Gemini Aoede
      const freeEdgeRes = await tutorTtsRoute.POST(
        new NextRequest('http://localhost:3000/api/tutor-tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: freeCookie },
          body: JSON.stringify({
            text: sharedText,
            voiceId: 'gemini-aoede-co-my',
            turnId: 'free-exhausted-edge',
          }),
        })
      );
      assert.equal(
        geminiCallsWithServerKey,
        callsBeforeShared,
        'Quota-exhausted Free user must not call Gemini Aoede'
      );
      assert.equal(freeEdgeRes.status, 200);
      assert.equal(freeEdgeRes.headers.get('X-WordNest-TTS-Provider'), 'edge-neural');

      // Second Free request hits the Edge cache (edge-neural HIT)
      const freeEdgeHitRes = await tutorTtsRoute.POST(
        new NextRequest('http://localhost:3000/api/tutor-tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: freeCookie },
          body: JSON.stringify({
            text: sharedText,
            voiceId: 'gemini-aoede-co-my',
            turnId: 'free-exhausted-edge-2',
          }),
        })
      );
      assert.equal(freeEdgeHitRes.status, 200);
      assert.equal(freeEdgeHitRes.headers.get('X-WordNest-TTS-Provider'), 'edge-neural');
      assert.equal(freeEdgeHitRes.headers.get('X-WordNest-TTS-Cache'), 'HIT');

      const proSameTextRes = await tutorTtsRoute.POST(
        new NextRequest('http://localhost:3000/api/tutor-tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: proCookie },
          body: JSON.stringify({
            text: sharedText,
            voiceId: 'gemini-aoede-co-my',
            turnId: 'pro-same-text-aoede',
          }),
        })
      );
      assert.equal(proSameTextRes.status, 200);
      assert.equal(
        proSameTextRes.headers.get('X-WordNest-TTS-Provider'),
        'gemini-tts',
        'Pro user must receive Gemini Aoede and NEVER poisoned Edge cache'
      );
      assert.equal(geminiCallsWithServerKey, callsBeforeShared + 1);
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});

test('Fix 07 (T7-05, T8-01, T8-04): D1 Worker /public/ai/gemini allowlist + payload cap + quota, /public/cache/exam-knowledge 403 for learner, atomic /api/commercial/quota', async () => {
  const WORKER_SECRET = 'test-worker-secret-fix07-32chars-minimum!!';
  const SESSION_SECRET = 'test-session-secret-fix07-32chars-minimum!';
  const freePassHash = 'scrypt$salt123$deadbeef';
  const adminPassHash = 'scrypt$salt456$cafebabe';
  const freePv = crypto.createHash('sha256').update(`wn-pv::${freePassHash}`).digest('base64url').slice(0, 12);
  const adminPv = crypto.createHash('sha256').update(`wn-pv::${adminPassHash}`).digest('base64url').slice(0, 12);

  const users = new Map<string, Record<string, unknown>>([
    [
      'usr_free_w',
      {
        id: 'usr_free_w',
        username: 'free_worker',
        display_name: 'Free Worker',
        role: 'learner',
        password_hash: freePassHash,
        disabled: 0,
        must_change_password: 0,
        totp_enabled: 0,
        totp_secret: null,
        totp_recovery_hashes: '[]',
        email: 'free@example.com',
        email_verified: 1,
        google_sub: null,
        plan_tier: 'free',
        plan_expires_at: null,
        club_name: null,
        created_at: '2026-12-26T00:00:00.000Z',
        updated_at: '2026-12-26T00:00:00.000Z',
        last_login_at: null,
      },
    ],
    [
      'usr_admin_w',
      {
        id: 'usr_admin_w',
        username: 'admin_worker',
        display_name: 'Admin Worker',
        role: 'admin',
        password_hash: adminPassHash,
        disabled: 0,
        must_change_password: 0,
        totp_enabled: 0,
        totp_secret: null,
        totp_recovery_hashes: '[]',
        email: 'admin@example.com',
        email_verified: 1,
        google_sub: null,
        plan_tier: 'pro',
        plan_expires_at: null,
        club_name: null,
        created_at: '2026-12-26T00:00:00.000Z',
        updated_at: '2026-12-26T00:00:00.000Z',
        last_login_at: null,
      },
    ],
  ]);

  const quotaCounters = new Map<string, { used_count: number; updated_at: string }>();
  const examCache = new Map<string, { kind: string; payload_json: string; updated_at: string }>();

  const mockDb = {
    prepare(query: string) {
      const q = query.replace(/\s+/g, ' ').trim();
      let bound: unknown[] = [];
      const stmt = {
        bind(...values: unknown[]) {
          bound = values;
          return stmt;
        },
        async first<T = Record<string, unknown>>(): Promise<T | null> {
          if (q.startsWith('SELECT * FROM users WHERE id = ?')) {
            const row = users.get(String(bound[0]));
            return (row ? { ...row } : null) as T | null;
          }
          if (q.startsWith('SELECT used_count') && q.includes('FROM quota_counters')) {
            const k = `${String(bound[0])}::${String(bound[1])}::${String(bound[2])}`;
            const row = quotaCounters.get(k);
            return (row ? { ...row } : null) as T | null;
          }
          if (q.startsWith('SELECT payload_json, updated_at FROM exam_ai_cache')) {
            const row = examCache.get(String(bound[0]));
            return (row ? { ...row } : null) as T | null;
          }
          return null;
        },
        async all() {
          if (q.includes('PRAGMA table_info(users)')) {
            return {
              results: [
                { name: 'totp_enabled' },
                { name: 'totp_secret' },
                { name: 'totp_recovery_hashes' },
                { name: 'email' },
                { name: 'email_verified' },
                { name: 'google_sub' },
                { name: 'plan_tier' },
                { name: 'plan_expires_at' },
                { name: 'club_name' },
              ],
            };
          }
          if (q.includes('FROM ai_keys WHERE enabled = 1')) {
            return { results: [] };
          }
          return { results: [] };
        },
        async run() {
          if (q.startsWith('INSERT INTO quota_counters') && q.includes('WHERE quota_counters.used_count + excluded.used_count <= ?')) {
            const [userId, periodKey, metric, deltaRaw, updatedAt, maxLimitRaw] = bound;
            const k = `${String(userId)}::${String(periodKey)}::${String(metric)}`;
            const delta = Number(deltaRaw) || 1;
            const maxLimit = Number(maxLimitRaw) || 0;
            const cur = quotaCounters.get(k);
            if (!cur) {
              if (delta <= maxLimit) {
                quotaCounters.set(k, { used_count: delta, updated_at: String(updatedAt) });
                return { success: true, meta: { changes: 1 } };
              }
              return { success: true, meta: { changes: 0 } };
            }
            if (cur.used_count + delta <= maxLimit) {
              cur.used_count += delta;
              cur.updated_at = String(updatedAt);
              return { success: true, meta: { changes: 1 } };
            }
            return { success: true, meta: { changes: 0 } };
          }
          if (q.startsWith('INSERT INTO quota_counters')) {
            const [userId, periodKey, metric, deltaRaw, updatedAt] = bound;
            const k = `${String(userId)}::${String(periodKey)}::${String(metric)}`;
            const delta = Number(deltaRaw) || 1;
            const cur = quotaCounters.get(k);
            quotaCounters.set(k, {
              used_count: (cur?.used_count || 0) + delta,
              updated_at: String(updatedAt),
            });
            return { success: true, meta: { changes: 1 } };
          }
          if (q.startsWith('INSERT INTO exam_ai_cache')) {
            const [cacheKey, kind, payloadJson, updatedAt] = bound;
            examCache.set(String(cacheKey), {
              kind: String(kind),
              payload_json: String(payloadJson),
              updated_at: String(updatedAt),
            });
            return { success: true, meta: { changes: 1 } };
          }
          return { success: true, meta: { changes: 1 } };
        },
      };
      return stmt;
    },
    async batch(stmts: Array<{ run: () => Promise<unknown> }>) {
      const results = [];
      for (const s of stmts) results.push(await s.run());
      return results;
    },
  };

  const env = {
    DB: mockDb,
    WORKER_SECRET,
    SESSION_SECRET,
    GEMINI_API_KEY: 'AIzaSyWorkerMockGeminiKey12345678901234',
  } as unknown as Parameters<typeof worker.fetch>[1];
  const ctx = {
    waitUntil: () => {},
    passThroughOnException: () => {},
  } as unknown as Parameters<typeof worker.fetch>[2];

  const freeToken = signWorkerSessionToken(
    {
      uid: 'usr_free_w',
      u: 'free_worker',
      role: 'learner',
      pv: freePv,
      exp: Math.floor(Date.now() / 1000) + 3600,
    },
    SESSION_SECRET
  );
  const adminToken = signWorkerSessionToken(
    {
      uid: 'usr_admin_w',
      u: 'admin_worker',
      role: 'admin',
      pv: adminPv,
      exp: Math.floor(Date.now() / 1000) + 3600,
    },
    SESSION_SECRET
  );

  // 1. Block non-allowlisted expensive model (gemini-2.5-pro)
  const badModelRes = await worker.fetch(
    new Request('https://worker.test/public/ai/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${freeToken}` },
      body: JSON.stringify({
        model: 'gemini-2.5-pro',
        payload: { contents: [{ parts: [{ text: 'hi' }] }] },
      }),
    }),
    env,
    ctx
  );
  assert.equal(badModelRes.status, 400, 'gemini-2.5-pro must be rejected by model allowlist');

  // 2. Block oversized payload (> 4MB) with 413
  const hugePayloadRes = await worker.fetch(
    new Request('https://worker.test/public/ai/gemini', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${freeToken}`,
        'Content-Length': String(5 * 1024 * 1024),
      },
      body: JSON.stringify({ model: 'gemini-3.5-flash-lite', payload: {} }),
    }),
    env,
    ctx
  );
  assert.equal(hugePayloadRes.status, 413);

  // 3. Enforce Free quota on /public/ai/gemini (TTS 3/day -> 4th returns 429 BEFORE upstream fetch!)
  const origFetch = globalThis.fetch;
  let upstreamCalls = 0;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url.includes('generativelanguage.googleapis.com')) {
      upstreamCalls += 1;
      return new Response(JSON.stringify({ candidates: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return origFetch(input, init);
  }) as typeof fetch;

  try {
    // Phương án 1: Free Aoede TTS = 1/day -> 1st returns 200, 2nd returns 429 BEFORE upstream fetch!
    const okRes = await worker.fetch(
      new Request('https://worker.test/public/ai/gemini', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${freeToken}` },
        body: JSON.stringify({
          model: 'gemini-3.8-flash-lite-tts',
          payload: { contents: [{ parts: [{ text: 'hello 1' }] }] },
        }),
      }),
      env,
      ctx
    );
    assert.equal(okRes.status, 200);
    assert.equal(upstreamCalls, 1);

    const blocked2nd = await worker.fetch(
      new Request('https://worker.test/public/ai/gemini', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${freeToken}` },
        body: JSON.stringify({
          model: 'gemini-3.8-flash-lite-tts',
          payload: { contents: [{ parts: [{ text: 'hello 2' }] }] },
        }),
      }),
      env,
      ctx
    );
    assert.equal(blocked2nd.status, 429, '2nd Free Aoede TTS call on Worker proxy must return 429');
    assert.equal(upstreamCalls, 1, 'Blocked 2nd call must NOT hit upstream Gemini');
  } finally {
    globalThis.fetch = origFetch;
  }

  // 4. PUT /public/cache/exam-knowledge returns 403 for learner, 200 for Admin/Worker-Secret (T8-04)
  const learnerPoisonRes = await worker.fetch(
    new Request('https://worker.test/public/cache/exam-knowledge', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${freeToken}` },
      body: JSON.stringify({ key: 'exam1:q1', value: { text: 'POISONED TRANSCRIPT' } }),
    }),
    env,
    ctx
  );
  assert.equal(learnerPoisonRes.status, 403, 'Learner must be forbidden from writing shared exam-knowledge cache');

  const adminWriteRes = await worker.fetch(
    new Request('https://worker.test/public/cache/exam-knowledge', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ key: 'exam1:q1', value: { text: 'OFFICIAL TRANSCRIPT' } }),
    }),
    env,
    ctx
  );
  assert.equal(adminWriteRes.status, 200);

  // 5. POST /api/commercial/quota atomic maxLimit enforcement
  const atomicResults: Array<{ consumed: boolean; usedCount: number }> = [];
  for (let i = 0; i < 5; i += 1) {
    const r = await worker.fetch(
      new Request('https://worker.test/api/commercial/quota', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-WordNest-Worker-Secret': WORKER_SECRET,
        },
        body: JSON.stringify({
          userId: 'usr_free_w',
          periodKey: '2026-12-26',
          metric: 'tutor_turns',
          delta: 1,
          maxLimit: 3,
        }),
      }),
      env,
      ctx
    );
    assert.equal(r.status, 200);
    atomicResults.push((await r.json()) as { consumed: boolean; usedCount: number });
  }
  assert.deepEqual(
    atomicResults.map((x) => x.consumed),
    [true, true, true, false, false]
  );
  assert.equal(atomicResults[4].usedCount, 3);
});
