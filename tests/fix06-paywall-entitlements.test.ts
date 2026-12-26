import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import {
  gradeExamAttempt,
  isCustomExamPaper,
} from '../src/lib/exam-catalog.ts';
import {
  clearStaticExamExplanationsCache,
  EXAMS_WITH_STATIC_EXPLANATIONS,
  loadStaticExamExplanations,
  STATIC_EXAM_EXPLANATIONS,
} from '../src/lib/exam-static-explanations.ts';
import { canAccessExam, canViewStaticExplanation } from '../src/lib/plan-entitlements.ts';
import type { ExamPaper, ExamQuestion } from '../src/types/exam.ts';
import type { DictationLesson } from '../src/types/wordnest.ts';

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
      (url.includes('/src/app/api/') ||
        url.endsWith('/src/proxy.ts') ||
        url.includes('/src/lib/') ||
        url.includes('/src/store/'))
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
const proxyMod = (await import('../src/proxy.ts')) as typeof import('../src/proxy.ts');
const authDb = (await import('../src/lib/auth-db.server.ts')) as typeof import('../src/lib/auth-db.server.ts');
const examExplanationsRoute = (await import(
  '../src/app/api/exam-explanations/route.ts'
)) as typeof import('../src/app/api/exam-explanations/route.ts');
const examPackAssetRoute = (await import(
  '../src/app/api/exam-pack-asset/route.ts'
)) as typeof import('../src/app/api/exam-pack-asset/route.ts');
const examTutorRoute = (await import(
  '../src/app/api/exam-tutor/route.ts'
)) as typeof import('../src/app/api/exam-tutor/route.ts');
const authProgressRoute = (await import(
  '../src/app/api/auth/progress/route.ts'
)) as typeof import('../src/app/api/auth/progress/route.ts');
const storeMod = (await import(
  '../src/store/useWordNestStore.ts'
)) as typeof import('../src/store/useWordNestStore.ts');

async function withTempLocalAuthDb(fn: () => Promise<void>): Promise<void> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-fix06-'));
  const prevEnv: Record<string, string | undefined> = {
    WORDNEST_AUTH_MODE: process.env.WORDNEST_AUTH_MODE,
    WORDNEST_AUTH_DB_PATH: process.env.WORDNEST_AUTH_DB_PATH,
    WORDNEST_COMMERCIAL_DB_PATH: process.env.WORDNEST_COMMERCIAL_DB_PATH,
    WORDNEST_D1_WORKER_URL: process.env.WORDNEST_D1_WORKER_URL,
    WORDNEST_D1_API_SECRET: process.env.WORDNEST_D1_API_SECRET,
    WORDNEST_CLOUD_URL: process.env.WORDNEST_CLOUD_URL,
    WORDNEST_DEV_AUTO_LOGIN: process.env.WORDNEST_DEV_AUTO_LOGIN,
    WORDNEST_SESSION_SECRET: process.env.WORDNEST_SESSION_SECRET,
    NODE_ENV: process.env.NODE_ENV,
  };
  const envMutable = process.env as Record<string, string | undefined>;
  envMutable.WORDNEST_AUTH_MODE = 'local_file';
  envMutable.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth-db.json');
  envMutable.WORDNEST_COMMERCIAL_DB_PATH = path.join(tmpDir, 'commercial-db.json');
  envMutable.WORDNEST_D1_WORKER_URL = '';
  envMutable.WORDNEST_D1_API_SECRET = '';
  envMutable.WORDNEST_CLOUD_URL = '';
  envMutable.WORDNEST_DEV_AUTO_LOGIN = '0';
  envMutable.WORDNEST_SESSION_SECRET = 'test-fix06-session-secret-key-32-chars-minimum!';
  envMutable.NODE_ENV = 'test';
  try {
    await fn();
  } finally {
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete envMutable[k];
      else envMutable[k] = v;
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function createUserCookie(params: {
  username: string;
  role?: 'admin' | 'learner';
  planTier: 'free' | 'self_study' | 'pro' | 'club';
  planExpiresAt?: string | null;
}): Promise<{ userId: string; cookie: string }> {
  const created = await authDb.dbCreateUser({
    username: params.username,
    displayName: params.username,
    password: 'StrongPassword!123',
    role: params.role || 'learner',
    planTier: params.planTier,
    planExpiresAt: params.planExpiresAt ?? null,
    actor: 'test',
  });
  const token = authDb.createSessionToken(created, 3600);
  return {
    userId: created.id,
    cookie: `${authDb.SESSION_COOKIE_NAME}=${token}`,
  };
}

// ═════════════════════════════════════════════════════════════════════════════
// 1. T4-01: Server-only explanation files + GET /api/exam-explanations paywall
// ═════════════════════════════════════════════════════════════════════════════
test('Fix 06 (T4-01): 10 explanation files live server-only under src/server-data and /api/exam-explanations enforces auth + tier + 15-Q truncation', async () => {
  // Public directory must not expose static explanation banks
  const publicExplDir = path.join(REPO_ROOT, 'public', 'exam-explanations');
  assert.equal(
    fs.existsSync(publicExplDir),
    false,
    'public/exam-explanations must be removed so CDN/Vercel cannot serve explanations publicly'
  );

  const serverExplDir = path.join(REPO_ROOT, 'src', 'server-data', 'exam-explanations');
  assert.equal(fs.existsSync(serverExplDir), true);
  for (const examId of EXAMS_WITH_STATIC_EXPLANATIONS) {
    assert.equal(
      fs.existsSync(path.join(serverExplDir, `${examId}.json`)),
      true,
      `Missing server-only explanation file: ${examId}.json`
    );
  }

  // Defense-in-depth proxy returns 404 for /exam-explanations/*
  const proxyRes = proxyMod.proxy(
    new NextRequest('https://wordnest.vn/exam-explanations/toeic-ai-450-t1-rc.json')
  );
  assert.equal(proxyRes.status, 404);

  await withTempLocalAuthDb(async () => {
    // 1. Unauthenticated -> 401
    const unauthRes = await examExplanationsRoute.GET(
      new NextRequest('https://app.wordnest.vn/api/exam-explanations?examId=toeic-ai-450-t1-rc')
    );
    assert.equal(unauthRes.status, 401);

    const freeUser = await createUserCookie({ username: 'free_expl_u', planTier: 'free' });
    const selfStudyUser = await createUserCookie({
      username: 'self_expl_u',
      planTier: 'self_study',
      planExpiresAt: new Date(Date.now() + 86_400_000 * 30).toISOString(),
    });
    const proUser = await createUserCookie({
      username: 'pro_expl_u',
      planTier: 'pro',
      planExpiresAt: new Date(Date.now() + 86_400_000 * 30).toISOString(),
    });
    const expiredProUser = await createUserCookie({
      username: 'expired_pro_u',
      planTier: 'pro',
      planExpiresAt: new Date(Date.now() - 86_400_000).toISOString(),
    });

    // 2. Traversal attempt -> 400
    const badRes = await examExplanationsRoute.GET(
      new NextRequest('https://app.wordnest.vn/api/exam-explanations?examId=../../package', {
        headers: { cookie: selfStudyUser.cookie },
      })
    );
    assert.equal(badRes.status, 400);

    // 3. Free tier on Set 1 RC -> strictly 15 leading questions (101..115), Q116..200 stripped server-side
    const freeRcRes = await examExplanationsRoute.GET(
      new NextRequest('https://app.wordnest.vn/api/exam-explanations?examId=toeic-ai-450-t1-rc', {
        headers: { cookie: freeUser.cookie },
      })
    );
    assert.equal(freeRcRes.status, 200);
    assert.match(freeRcRes.headers.get('cache-control') || '', /no-store/i);
    const freeRc = (await freeRcRes.json()) as {
      count: number;
      truncatedAt: number | null;
      totalAvailable: number;
      locked: boolean;
      questions: Record<string, { explanationVi: string }>;
    };
    const freeRcKeys = Object.keys(freeRc.questions).map(Number).sort((a, b) => a - b);
    assert.equal(freeRc.count, 15);
    assert.equal(freeRcKeys.length, 15);
    assert.equal(freeRc.truncatedAt, 15);
    assert.equal(freeRc.totalAvailable, 100);
    assert.equal(freeRc.locked, true);
    assert.equal(freeRcKeys[0], 101);
    assert.equal(freeRcKeys[14], 115);
    assert.equal(freeRc.questions['116'], undefined, 'Q116 must NOT be sent to Free tier');
    assert.equal(freeRc.questions['200'], undefined, 'Q200 must NOT be sent to Free tier');

    // 4. Free tier on Set 2–5 -> 403
    for (const lockedExamId of ['toeic-ai-600-t1-rc', 'toeic-ai-600-t2-lc', 'toeic-ai-750-t1-rc', 'toeic-ai-850-t1-lc']) {
      const lockedRes = await examExplanationsRoute.GET(
        new NextRequest(
          `https://app.wordnest.vn/api/exam-explanations?examId=${encodeURIComponent(lockedExamId)}`,
          { headers: { cookie: freeUser.cookie } }
        )
      );
      assert.equal(lockedRes.status, 403, `Free user must get 403 for ${lockedExamId}`);
    }

    // 5. Expired Pro behaves like Free (15 Qs on Set 1, 403 on Set 2)
    const expSet1 = await examExplanationsRoute.GET(
      new NextRequest('https://app.wordnest.vn/api/exam-explanations?examId=toeic-ai-450-t1-lc', {
        headers: { cookie: expiredProUser.cookie },
      })
    );
    assert.equal(expSet1.status, 200);
    const expSet1Json = (await expSet1.json()) as { questions: Record<string, unknown>; locked: boolean };
    assert.equal(Object.keys(expSet1Json.questions).length, 15);
    assert.equal(expSet1Json.locked, true);

    const expSet2 = await examExplanationsRoute.GET(
      new NextRequest('https://app.wordnest.vn/api/exam-explanations?examId=toeic-ai-600-t1-rc', {
        headers: { cookie: expiredProUser.cookie },
      })
    );
    assert.equal(expSet2.status, 403);

    // 6. Self-Study & Pro receive full 100/100 explanations for both Set 1 & Set 2–5
    for (const paidCookie of [selfStudyUser.cookie, proUser.cookie]) {
      const fullRes = await examExplanationsRoute.GET(
        new NextRequest('https://app.wordnest.vn/api/exam-explanations?examId=toeic-ai-600-t1-rc', {
          headers: { cookie: paidCookie },
        })
      );
      assert.equal(fullRes.status, 200);
      const fullJson = (await fullRes.json()) as {
        count: number;
        truncatedAt: number | null;
        totalAvailable: number;
        locked: boolean;
        questions: Record<string, unknown>;
      };
      assert.equal(fullJson.count, 100);
      assert.equal(Object.keys(fullJson.questions).length, 100);
      assert.equal(fullJson.truncatedAt, null);
      assert.equal(fullJson.totalAvailable, 100);
      assert.equal(fullJson.locked, false);
    }

    // 7. Client loader cache invalidates cleanly when plan tier changes (free 15 Qs -> self_study 100 Qs -> free 15 Qs)
    clearStaticExamExplanationsCache();
    const origFetch = globalThis.fetch;
    let activeCookie = freeUser.cookie;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const fullUrl = urlStr.startsWith('http') ? urlStr : `https://app.wordnest.vn${urlStr}`;
      return examExplanationsRoute.GET(
        new NextRequest(fullUrl, { headers: { cookie: activeCookie } })
      );
    }) as typeof fetch;
    try {
      const okFree = await loadStaticExamExplanations('toeic-ai-450-t1-rc', { planTier: 'free' });
      assert.equal(okFree, true);
      assert.equal(Object.keys(STATIC_EXAM_EXPLANATIONS['toeic-ai-450-t1-rc'] || {}).length, 15);

      activeCookie = selfStudyUser.cookie;
      const okPaid = await loadStaticExamExplanations('toeic-ai-450-t1-rc', {
        planTier: 'self_study',
      });
      assert.equal(okPaid, true);
      assert.equal(Object.keys(STATIC_EXAM_EXPLANATIONS['toeic-ai-450-t1-rc'] || {}).length, 100);

      activeCookie = freeUser.cookie;
      const okDowngraded = await loadStaticExamExplanations('toeic-ai-450-t1-rc', {
        planTier: 'free',
      });
      assert.equal(okDowngraded, true);
      assert.equal(Object.keys(STATIC_EXAM_EXPLANATIONS['toeic-ai-450-t1-rc'] || {}).length, 15);
    } finally {
      globalThis.fetch = origFetch;
      clearStaticExamExplanationsCache();
    }
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 2. T7-06: /api/exam-pack-asset & /api/exam-tutor plan access locks
// ═════════════════════════════════════════════════════════════════════════════
test('Fix 06 (T7-06): /api/exam-pack-asset & /api/exam-tutor enforce authentication and canAccessExam for Sets 2–5', async () => {
  await withTempLocalAuthDb(async () => {
    // Public library covers remain accessible without login
    const coverRes = await examPackAssetRoute.GET(
      new NextRequest('https://app.wordnest.vn/api/exam-pack-asset?path=exam-covers/toeic-ai-600-t1.jpg')
    );
    assert.equal(coverRes.status, 200);

    // Explanations cannot be fetched via exam-pack-asset
    const explAssetRes = await examPackAssetRoute.GET(
      new NextRequest(
        'https://app.wordnest.vn/api/exam-pack-asset?path=exam-explanations/toeic-ai-450-t1-rc.json'
      )
    );
    assert.equal(explAssetRes.status, 404);

    // Unauthenticated exam paper asset -> 401
    const unauthTexRes = await examPackAssetRoute.GET(
      new NextRequest(
        'https://app.wordnest.vn/api/exam-pack-asset?path=exams-latex/toeic-ai-450-t1-lc.tex'
      )
    );
    assert.equal(unauthTexRes.status, 401);

    const freeUser = await createUserCookie({ username: 'free_asset_u', planTier: 'free' });
    const paidUser = await createUserCookie({
      username: 'paid_asset_u',
      planTier: 'self_study',
      planExpiresAt: new Date(Date.now() + 86_400_000 * 30).toISOString(),
    });

    // Free user can fetch Set 1 sample assets, gets private cache header
    const freeSet1Tex = await examPackAssetRoute.GET(
      new NextRequest(
        'https://app.wordnest.vn/api/exam-pack-asset?path=exams-latex/toeic-ai-450-t1-lc.tex',
        { headers: { cookie: freeUser.cookie } }
      )
    );
    assert.equal(freeSet1Tex.status, 200);
    assert.match(freeSet1Tex.headers.get('cache-control') || '', /^private/i);

    // Free user blocked with 403 on Sets 2–5 (.tex, Part 1 image, transcript)
    for (const lockedPath of [
      'exams-latex/toeic-ai-600-t1-lc.tex',
      'exam-images/toeic-ai-600-t1-lc-q1.jpg',
      'exams-transcripts/toeic-ai-750-t1-lc.json',
      'exams-latex/toeic-ai-850-t1-rc.tex',
    ]) {
      const res = await examPackAssetRoute.GET(
        new NextRequest(
          `https://app.wordnest.vn/api/exam-pack-asset?path=${encodeURIComponent(lockedPath)}`,
          { headers: { cookie: freeUser.cookie } }
        )
      );
      assert.equal(res.status, 403, `Free user must get 403 for ${lockedPath}`);
    }

    // Paid user can fetch Sets 2–5 assets
    const paidSet2Tex = await examPackAssetRoute.GET(
      new NextRequest(
        'https://app.wordnest.vn/api/exam-pack-asset?path=exams-latex/toeic-ai-600-t1-lc.tex',
        { headers: { cookie: paidUser.cookie } }
      )
    );
    assert.equal(paidSet2Tex.status, 200);

    // /api/exam-tutor: Free user blocked with 403 for locked system exam (even if forging customExamContext)
    const tutorLockedRes = await examTutorRoute.POST(
      new NextRequest('https://app.wordnest.vn/api/exam-tutor', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: freeUser.cookie,
        },
        body: JSON.stringify({
          examId: 'toeic-ai-600-t1-rc',
          questionId: 'q101',
          trigger: 'student_ask',
          studentMessage: 'Giải câu 101 giúp mình',
          customExamContext: {
            questionNumber: 101,
            prompt: 'Forged context attempt',
          },
        }),
      })
    );
    assert.equal(tutorLockedRes.status, 403);
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 3. T3-01 / T4-01 / T4-07 / T4-09: Frontend paywall, wn- prefix & gradeExamAttempt
// ═════════════════════════════════════════════════════════════════════════════
test('Fix 06 (T3-01/T4-01/T4-07/T4-09): wn-custom/wn-mistake prefix recognition, gradeExamAttempt explanation cap & UI source guards', () => {
  // Prefix recognition (T4-07)
  assert.equal(isCustomExamPaper({ id: 'wn-custom-market-abc123' }), true);
  assert.equal(isCustomExamPaper({ id: 'wn-mistake-drill-xyz999' }), true);
  assert.equal(isCustomExamPaper({ id: 'custom-legacy-1' }), true);
  assert.equal(isCustomExamPaper({ id: 'mistake-legacy-2' }), true);
  assert.equal(isCustomExamPaper({ id: 'local-upload-1', isCustomPdf: true }), true);
  assert.equal(isCustomExamPaper({ id: 'toeic-ai-450-t1-rc' }), false);
  assert.equal(isCustomExamPaper({ id: 'toeic-ai-600-t1-rc' }), false);

  // Free user keeps full explanations on custom/mistake drills even at Q20
  assert.equal(
    canViewStaticExplanation('free', 20, {
      isCustomExam: isCustomExamPaper({ id: 'wn-custom-market-abc' }),
    }).allowed,
    true
  );
  assert.equal(
    canViewStaticExplanation('free', 20, {
      isCustomExam: isCustomExamPaper({ id: 'wn-mistake-drill-abc' }),
    }).allowed,
    true
  );
  // Free user is gated at Q16 on catalog exams
  assert.equal(
    canViewStaticExplanation('free', 15, {
      isCustomExam: isCustomExamPaper({ id: 'toeic-ai-450-t1-rc' }),
    }).allowed,
    true
  );
  assert.equal(
    canViewStaticExplanation('free', 16, {
      isCustomExam: isCustomExamPaper({ id: 'toeic-ai-450-t1-rc' }),
    }).allowed,
    false
  );

  // gradeExamAttempt strips explanationVi for Q16+ when maxExplanations=15
  const questions: ExamQuestion[] = Array.from({ length: 20 }, (_, i) => ({
    id: `q${101 + i}`,
    number: 101 + i,
    partLabel: 'Part 5',
    type: 'mcq',
    prompt: `Sample question ${101 + i}`,
    correctAnswer: 'A',
    hasAnswerKey: true,
    skillTags: ['grammar'],
    socraticHintVi: 'Xem loại từ phía trước chỗ trống.',
    explanationVi: `Secret explanation for question ${101 + i}`,
  }));
  const mockExam: ExamPaper = {
    id: 'toeic-ai-450-t1-rc',
    title: 'WordNest TOEIC 450–550 · RC',
    subtitle: 'Set 1',
    track: 'toeic_lr',
    skill: 'reading',
    badge: 'WORDNEST',
    durationMin: 75,
    levelLabel: 'TOEIC 450–550',
    targetLevel: '450-550',
    description: 'Test exam',
    passages: [],
    questions,
    vocabHighlights: [],
  };
  const allWrongAnswers: Record<string, string> = {};
  for (const q of questions) allWrongAnswers[q.id] = 'B';

  const freeGraded = gradeExamAttempt({
    exam: mockExam,
    answers: allWrongAnswers,
    mode: 'mock',
    durationSec: 600,
    maxExplanations: 15,
  });
  assert.equal(freeGraded.mistakes.length, 20);
  for (let i = 0; i < 15; i++) {
    assert.ok(
      freeGraded.mistakes[i].explanationVi.includes(`Secret explanation for question ${101 + i}`),
      `Q${101 + i} (within 15) should retain explanationVi`
    );
  }
  for (let i = 15; i < 20; i++) {
    assert.equal(
      freeGraded.mistakes[i].explanationVi,
      '',
      `Q${101 + i} (>15 on Free tier) must NOT copy locked explanationVi into examMistakes`
    );
  }

  const paidGraded = gradeExamAttempt({
    exam: mockExam,
    answers: allWrongAnswers,
    mode: 'mock',
    durationSec: 600,
    maxExplanations: null,
  });
  assert.ok(paidGraded.mistakes[19].explanationVi.includes('Secret explanation for question 120'));

  // Source guards for UI paywall & brand copy
  const roadmapSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'components/exam/ExamRoadmapMindMap.tsx'),
    'utf8'
  );
  assert.equal(roadmapSrc.includes('canAccessExam'), true);
  assert.equal(roadmapSrc.includes('Học kèm Cô My'), true);
  assert.equal(roadmapSrc.includes('Học kèm AI'), false, 'Roadmap must not keep legacy "Học kèm AI" label');

  const inlineDockSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'components/exam/InlineAnswerDock.tsx'),
    'utf8'
  );
  assert.equal(inlineDockSrc.includes('canViewStaticExplanation'), true);
  assert.equal(inlineDockSrc.includes('static-explanation-locked-'), true);

  const studioSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'components/exam/ExamStudio.tsx'),
    'utf8'
  );
  assert.equal(studioSrc.includes('canAccessExam'), true);
  assert.equal(studioSrc.includes('isCustomExamPaper'), true);
  assert.equal(studioSrc.includes('blur-[4px]'), false, 'ExamStudio must never CSS-blur real explanation text in DOM');
  assert.equal(studioSrc.includes("if (!examAccess.allowed || mode === 'mock') return;"), true);

  const builderSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'components/exam/CustomExamBuilderPanel.tsx'),
    'utf8'
  );
  assert.equal(builderSrc.includes('unlimitedCustomBuilder'), true);

  // Verify Roadmap canAccessExam behavior directly for Sets 1..5
  assert.equal(canAccessExam('free', 'toeic-ai-450-t1-lc').allowed, true);
  assert.equal(canAccessExam('free', 'toeic-ai-450-t1-rc').allowed, true);
  assert.equal(canAccessExam('free', 'toeic-ai-600-t1-lc').allowed, false);
  assert.equal(canAccessExam('free', 'toeic-ai-750-t1-rc').allowed, false);
  assert.equal(canAccessExam('free', 'toeic-ai-850-t1-rc').allowed, false);
});

// ═════════════════════════════════════════════════════════════════════════════
// 4. T6-01 & T7-06: 100 FSRS words & 5 custom Dictation lessons (Store + Server API)
// ═════════════════════════════════════════════════════════════════════════════
test('Fix 06 (T6-01): useWordNestStore enforces 100 FSRS words and 5 custom Dictation lessons on Free tier', () => {
  const store = storeMod.useWordNestStore;
  store.setState({
    activePlanTier: 'free',
    words: [],
    customLessons: [],
    toast: null,
  });

  // 1. Add 100 words via bulkAddWords (trying 115 -> capped at 100)
  const batch = Array.from({ length: 115 }, (_, i) => ({
    word: `vocab_${i + 1}`,
    phonetic: '/vəʊˈkæb/',
    meaning: `nghĩa ${i + 1}`,
    example: `Example sentence ${i + 1}.`,
    type: 'noun' as const,
  }));
  const bulkRes = store.getState().bulkAddWords(batch);
  assert.equal(bulkRes.added, 100);
  assert.equal(bulkRes.skipped, 15);
  assert.equal(store.getState().words.length, 100);

  // 2. Adding word #101 via addWord is blocked on Free tier
  const word101 = store.getState().addWord({ word: 'overflow_word', meaning: 'từ vượt hạn mức' });
  assert.equal(word101.ok, false);
  assert.equal(store.getState().words.length, 100);

  // 3. importCuratedDeck is also blocked once at 100 words
  const deckRes = store.getState().importCuratedDeck(
    { folderName: 'TOEIC Test', category: 'TOEIC' },
    [
      {
        word: 'extra_deck_word',
        phonetic: '/test/',
        meaning: 'nghĩa',
        example: 'ex',
        type: 'noun',
        level: 'easy',
      },
    ]
  );
  assert.equal(deckRes.added, 0);
  assert.equal(store.getState().words.length, 100);

  // 4. Upgrading to self_study unlocks word #101+
  store.getState().setActivePlanTier('self_study');
  const paidWord101 = store.getState().addWord({ word: 'overflow_word', meaning: 'từ mở khóa' });
  assert.equal(paidWord101.ok, true);
  assert.equal(store.getState().words.length, 101);

  // 5. Free tier caps custom Dictation lessons at 5
  store.getState().setActivePlanTier('free');
  const makeLesson = (idx: number): DictationLesson => ({
    id: `yt_vid_${idx}`,
    youtubeId: `vid_${idx}`,
    sourceType: 'youtube',
    title: `Lesson ${idx}`,
    channel: 'Test Channel',
    category: 'custom',
    level: 'medium',
    durationSec: 120,
    thumbnail: 'https://i.ytimg.com/vi/abc/hqdefault.jpg',
    segments: [],
    isCustom: true,
    addedAt: new Date().toISOString(),
  });

  for (let i = 1; i <= 5; i++) {
    assert.equal(store.getState().addCustomLesson(makeLesson(i)), true);
  }
  assert.equal(store.getState().customLessons.length, 5);

  // 6th new custom lesson is rejected on Free
  assert.equal(store.getState().addCustomLesson(makeLesson(6)), false);
  assert.equal(store.getState().customLessons.length, 5);

  // Updating an existing custom lesson (same id / youtubeId) is still permitted
  assert.equal(store.getState().addCustomLesson({ ...makeLesson(3), title: 'Updated Lesson 3' }), true);
  assert.equal(store.getState().customLessons.length, 5);

  // Upgrading to self_study unlocks 6th custom lesson
  store.getState().setActivePlanTier('self_study');
  assert.equal(store.getState().addCustomLesson(makeLesson(6)), true);
  assert.equal(store.getState().customLessons.length, 6);

  // Clean up store timers/state
  store.getState().clearToast();
  store.setState({ words: [], customLessons: [], activePlanTier: 'free' });
});

test('Fix 06 (T7-06): PUT /api/auth/progress enforces 100 FSRS words & 5 custom lessons for Free while preserving grandfathered data after plan expiry', async () => {
  await withTempLocalAuthDb(async () => {
    const makeWords = (n: number) =>
      Array.from({ length: n }, (_, i) => ({
        id: `w_${i + 1}`,
        word: `word_${i + 1}`,
        meaning: `nghĩa ${i + 1}`,
      }));
    const makeLessons = (n: number) =>
      Array.from({ length: n }, (_, i) => ({
        id: `yt_${i + 1}`,
        title: `Lesson ${i + 1}`,
      }));

    // 1. Fresh Free user: 100 words + 5 lessons -> 200 OK
    const freeUser = await createUserCookie({ username: 'free_sync_u', planTier: 'free' });
    const okRes = await authProgressRoute.PUT(
      new NextRequest('https://app.wordnest.vn/api/auth/progress', {
        method: 'PUT',
        headers: { 'content-type': 'application/json', cookie: freeUser.cookie },
        body: JSON.stringify({
          payload: { words: makeWords(100), customLessons: makeLessons(5) },
        }),
      })
    );
    assert.equal(okRes.status, 200);

    // 2. Fresh Free user tries to sync 101 words -> 403
    const overWordsRes = await authProgressRoute.PUT(
      new NextRequest('https://app.wordnest.vn/api/auth/progress', {
        method: 'PUT',
        headers: { 'content-type': 'application/json', cookie: freeUser.cookie },
        body: JSON.stringify({
          payload: { words: makeWords(101), customLessons: makeLessons(5) },
        }),
      })
    );
    assert.equal(overWordsRes.status, 403);

    // 3. Fresh Free user tries to sync 6 custom lessons -> 403
    const overLessonsRes = await authProgressRoute.PUT(
      new NextRequest('https://app.wordnest.vn/api/auth/progress', {
        method: 'PUT',
        headers: { 'content-type': 'application/json', cookie: freeUser.cookie },
        body: JSON.stringify({
          payload: { words: makeWords(100), customLessons: makeLessons(6) },
        }),
      })
    );
    assert.equal(overLessonsRes.status, 403);

    // 4. Former Pro user saves 140 words & 8 lessons, then subscription expires
    const proUser = await createUserCookie({
      username: 'grandfathered_u',
      planTier: 'pro',
      planExpiresAt: new Date(Date.now() + 86_400_000 * 30).toISOString(),
    });
    const proSaveRes = await authProgressRoute.PUT(
      new NextRequest('https://app.wordnest.vn/api/auth/progress', {
        method: 'PUT',
        headers: { 'content-type': 'application/json', cookie: proUser.cookie },
        body: JSON.stringify({
          payload: { words: makeWords(140), customLessons: makeLessons(8) },
        }),
      })
    );
    assert.equal(proSaveRes.status, 200);

    // Expire the subscription -> effective tier becomes 'free'
    await authDb.dbUpdateUser({
      userId: proUser.userId,
      actor: 'test',
      actorId: 'test',
      planTier: 'pro',
      planExpiresAt: new Date(Date.now() - 60_000).toISOString(),
    });

    // Existing 140 words & 8 lessons remain 100% preserved & syncable
    const grandfatheredRes = await authProgressRoute.PUT(
      new NextRequest('https://app.wordnest.vn/api/auth/progress', {
        method: 'PUT',
        headers: { 'content-type': 'application/json', cookie: proUser.cookie },
        body: JSON.stringify({
          payload: { words: makeWords(140), customLessons: makeLessons(8) },
        }),
      })
    );
    assert.equal(
      grandfatheredRes.status,
      200,
      'Expired paid users must still be able to sync updates to their existing grandfathered words/lessons'
    );

    // Adding a 141st word or 9th lesson while expired is blocked with 403
    const expiredGrowWordsRes = await authProgressRoute.PUT(
      new NextRequest('https://app.wordnest.vn/api/auth/progress', {
        method: 'PUT',
        headers: { 'content-type': 'application/json', cookie: proUser.cookie },
        body: JSON.stringify({
          payload: { words: makeWords(141), customLessons: makeLessons(8) },
        }),
      })
    );
    assert.equal(expiredGrowWordsRes.status, 403);

    const expiredGrowLessonsRes = await authProgressRoute.PUT(
      new NextRequest('https://app.wordnest.vn/api/auth/progress', {
        method: 'PUT',
        headers: { 'content-type': 'application/json', cookie: proUser.cookie },
        body: JSON.stringify({
          payload: { words: makeWords(140), customLessons: makeLessons(9) },
        }),
      })
    );
    assert.equal(expiredGrowLessonsRes.status, 403);
  });
});
