import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import {
  claimAudioChannel,
  hasActiveAudioChannel,
  isAbortPlaybackError,
  isAutoplayBlockedError,
  releaseAudioChannel,
  stopAllAudioChannels,
} from '../src/lib/audio-coordinator.ts';
import {
  assembleCustomExamPaper,
  assembleMistakeDrillPaper,
  CUSTOM_QUESTION_BANK,
} from '../src/lib/custom-question-bank.ts';
import { MAX_PARTIAL_CHUNK_BYTES, parseHttpByteRange } from '../src/lib/http-range.ts';
import { generateLatexFromExamPaper } from '../src/lib/latex-exam.ts';
import { getOtaFilesDir } from '../src/lib/exam-ota-store.server.ts';
import { speakEnglish, stopSpeaking } from '../src/lib/speech.ts';
import type { ExamMistakeRecord } from '../src/types/exam.ts';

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
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      context.parentURL?.startsWith('file://')
    ) {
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
const examPackAssetRoute = (await import(
  '../src/app/api/exam-pack-asset/route.ts'
)) as typeof import('../src/app/api/exam-pack-asset/route.ts');

async function withTempAssetEnv(fn: (tmpDir: string, freeCookie: string, userId: string) => Promise<void>): Promise<void> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-fix17-'));
  const prevEnv: Record<string, string | undefined> = {
    WORDNEST_AUTH_MODE: process.env.WORDNEST_AUTH_MODE,
    WORDNEST_AUTH_DB_PATH: process.env.WORDNEST_AUTH_DB_PATH,
    WORDNEST_AUTH_SECRET: process.env.WORDNEST_AUTH_SECRET,
    WORDNEST_DATA_DIR: process.env.WORDNEST_DATA_DIR,
    WORDNEST_DEV_AUTO_LOGIN: process.env.WORDNEST_DEV_AUTO_LOGIN,
    WORDNEST_D1_WORKER_URL: process.env.WORDNEST_D1_WORKER_URL,
    WORDNEST_D1_API_SECRET: process.env.WORDNEST_D1_API_SECRET,
    COMMERCIAL_BUILD: process.env.COMMERCIAL_BUILD,
    NEXT_PUBLIC_COMMERCIAL_BUILD: process.env.NEXT_PUBLIC_COMMERCIAL_BUILD,
    SHOW_EXTERNAL_COPYRIGHTED_EXAMS: process.env.SHOW_EXTERNAL_COPYRIGHTED_EXAMS,
  };

  process.env.WORDNEST_AUTH_MODE = 'local_file';
  process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth-db.json');
  process.env.WORDNEST_AUTH_SECRET = 'fix17-test-secret-0123456789abcdef';
  process.env.WORDNEST_DATA_DIR = tmpDir;
  process.env.WORDNEST_DEV_AUTO_LOGIN = '0';
  process.env.WORDNEST_D1_WORKER_URL = '';
  process.env.WORDNEST_D1_API_SECRET = '';
  process.env.COMMERCIAL_BUILD = 'true';
  process.env.NEXT_PUBLIC_COMMERCIAL_BUILD = 'true';
  process.env.SHOW_EXTERNAL_COPYRIGHTED_EXAMS = 'false';

  try {
    const created = await authDb.dbCreateUser({
      username: 'fix17_free_learner',
      displayName: 'Fix 17 Learner',
      password: 'StrongPassword!123',
      role: 'learner',
      planTier: 'free',
      planExpiresAt: null,
      actor: 'test',
    });
    const token = authDb.createSessionToken(created, 3600);
    const freeCookie = `${authDb.SESSION_COOKIE_NAME}=${token}`;
    await fn(tmpDir, freeCookie, created.id);
  } finally {
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

// ============================================================================
// 1. T4-11: HTTP Range Parser (RFC 9110) & /api/exam-pack-asset Streaming + HEAD
// ============================================================================

test('Fix 17 (T4-11): parseHttpByteRange implements RFC 9110 ranges, suffix-ranges, 2MB chunk cap & 416 guards', () => {
  const fileSize = 15 * 1024 * 1024; // 15 MB audio

  // Standard small closed range
  const r1 = parseHttpByteRange('bytes=0-999', fileSize);
  assert.equal(r1.ok, true);
  if (r1.ok) {
    assert.equal(r1.start, 0);
    assert.equal(r1.end, 999);
    assert.equal(r1.chunkLength, 1000);
    assert.equal(r1.contentRange, `bytes 0-999/${fileSize}`);
  }

  // Open-ended range capped strictly at 2 MB
  const r2 = parseHttpByteRange('bytes=0-', fileSize);
  assert.equal(r2.ok, true);
  if (r2.ok) {
    assert.equal(r2.start, 0);
    assert.equal(r2.end, MAX_PARTIAL_CHUNK_BYTES - 1);
    assert.equal(r2.chunkLength, MAX_PARTIAL_CHUNK_BYTES);
    assert.equal(r2.chunkLength, 2 * 1024 * 1024);
  }

  // Overly wide closed range also capped at 2 MB
  const r3 = parseHttpByteRange(`bytes=1024-${fileSize - 1}`, fileSize);
  assert.equal(r3.ok, true);
  if (r3.ok) {
    assert.equal(r3.start, 1024);
    assert.equal(r3.chunkLength, MAX_PARTIAL_CHUNK_BYTES);
    assert.equal(r3.end, 1024 + MAX_PARTIAL_CHUNK_BYTES - 1);
  }

  // Suffix-range bytes=-500 returns last 500 bytes
  const rSuffix = parseHttpByteRange('bytes=-500', 10_000);
  assert.equal(rSuffix.ok, true);
  if (rSuffix.ok) {
    assert.equal(rSuffix.start, 9500);
    assert.equal(rSuffix.end, 9999);
    assert.equal(rSuffix.chunkLength, 500);
    assert.equal(rSuffix.contentRange, 'bytes 9500-9999/10000');
  }

  // Suffix-range larger than fileSize starts at 0
  const rSuffixAll = parseHttpByteRange('bytes=-99999', 4096);
  assert.equal(rSuffixAll.ok, true);
  if (rSuffixAll.ok) {
    assert.equal(rSuffixAll.start, 0);
    assert.equal(rSuffixAll.end, 4095);
    assert.equal(rSuffixAll.chunkLength, 4096);
  }

  // Suffix-range bytes=-0 must return 416
  const rSuffixZero = parseHttpByteRange('bytes=-0', 4096);
  assert.equal(rSuffixZero.ok, false);
  if (!rSuffixZero.ok) {
    assert.equal(rSuffixZero.status, 416);
    assert.equal(rSuffixZero.contentRange, 'bytes */4096');
  }

  // Unsatisfiable & malformed ranges return 416 with Content-Range: bytes */<size>
  for (const bad of [
    'bytes=4096-',
    'bytes=99999-100000',
    'bytes=500-100',
    'bytes=-',
    'bytes=abc-def',
    'items=0-10',
    'bytes=0-10, 20-30',
  ]) {
    const res = parseHttpByteRange(bad, 4096);
    assert.equal(res.ok, false, `Expected 416 for ${bad}`);
    if (!res.ok) {
      assert.equal(res.status, 416);
      assert.equal(res.contentRange, 'bytes */4096');
    }
  }

  // Empty 0-byte file always returns 416
  const emptyRes = parseHttpByteRange('bytes=0-0', 0);
  assert.equal(emptyRes.ok, false);
  if (!emptyRes.ok) {
    assert.equal(emptyRes.status, 416);
    assert.equal(emptyRes.contentRange, 'bytes */0');
  }
});

test('Fix 17 (T4-11): /api/exam-pack-asset streams 200/206/416/HEAD asynchronously with zero sync fs reads', async () => {
  const routeSource = fs.readFileSync(
    path.join(REPO_ROOT, 'src/app/api/exam-pack-asset/route.ts'),
    'utf8'
  );
  for (const forbidden of [
    'readFileSync',
    'readSync',
    'openSync',
    'closeSync',
    'statSync',
    'existsSync',
  ]) {
    assert.equal(
      routeSource.includes(forbidden),
      false,
      `/api/exam-pack-asset/route.ts must not use sync fs.${forbidden}`
    );
  }
  assert.ok(routeSource.includes('fs.promises.stat'), 'Route must use fs.promises.stat');
  assert.ok(routeSource.includes('fs.createReadStream'), 'Route must use fs.createReadStream');
  assert.ok(routeSource.includes('nodeStream.destroy()'), 'Stream cancel() must destroy nodeStream');
  assert.ok(/export\s+async\s+function\s+HEAD\b/.test(routeSource), 'Route must export HEAD handler');

  await withTempAssetEnv(async (tmpDir, freeCookie, userId) => {
    // Write a 2.6 MB deterministic MP3 fixture into OTA files directory for Set 1 (free accessible)
    const audioSize = 2 * 1024 * 1024 + 600_000;
    const payload = Buffer.alloc(audioSize);
    for (let i = 0; i < audioSize; i++) {
      payload[i] = (i * 31 + 7) & 0xff;
    }
    const audioPath = path.join(getOtaFilesDir(userId), 'exam-audio', 'toeic-ai-450-t1-lc.mp3');
    fs.mkdirSync(path.dirname(audioPath), { recursive: true });
    fs.writeFileSync(audioPath, payload);

    const url = 'https://app.wordnest.vn/api/exam-pack-asset?path=exam-audio%2Ftoeic-ai-450-t1-lc.mp3';

    // 1. HEAD returns 200 with metadata headers and empty body
    const headRes = await examPackAssetRoute.HEAD(
      new NextRequest(url, { method: 'HEAD', headers: { cookie: freeCookie } })
    );
    assert.equal(headRes.status, 200);
    assert.equal(headRes.headers.get('accept-ranges'), 'bytes');
    assert.equal(headRes.headers.get('content-length'), String(audioSize));
    assert.equal(headRes.headers.get('content-type'), 'audio/mpeg');
    assert.ok(headRes.headers.get('cache-control'));
    const headBuf = Buffer.from(await headRes.arrayBuffer());
    assert.equal(headBuf.byteLength, 0, 'HEAD response body must be empty');

    // 2. HEAD preserves all security/copyright/entitlement guards
    const headUnauth = await examPackAssetRoute.HEAD(new NextRequest(url, { method: 'HEAD' }));
    assert.equal(headUnauth.status, 401);
    assert.equal((await headUnauth.arrayBuffer()).byteLength, 0);

    const headTraversal = await examPackAssetRoute.HEAD(
      new NextRequest('https://app.wordnest.vn/api/exam-pack-asset?path=..%2F..%2Fetc%2Fpasswd', {
        method: 'HEAD',
        headers: { cookie: freeCookie },
      })
    );
    assert.equal(headTraversal.status, 400);

    const headCopyright = await examPackAssetRoute.HEAD(
      new NextRequest('https://app.wordnest.vn/api/exam-pack-asset?path=exams-latex%2Ftoeic-ets-2024-lc.tex', {
        method: 'HEAD',
        headers: { cookie: freeCookie },
      })
    );
    assert.equal(headCopyright.status, 404);

    const headLockedSet2 = await examPackAssetRoute.HEAD(
      new NextRequest('https://app.wordnest.vn/api/exam-pack-asset?path=exam-audio%2Ftoeic-ai-600-t1-lc.mp3', {
        method: 'HEAD',
        headers: { cookie: freeCookie },
      })
    );
    assert.equal(headLockedSet2.status, 403);

    // 3. GET open-ended Range: bytes=0- caps chunk at strictly 2 MB (206 Partial Content)
    const openRangeRes = await examPackAssetRoute.GET(
      new NextRequest(url, {
        headers: { cookie: freeCookie, range: 'bytes=0-' },
      })
    );
    assert.equal(openRangeRes.status, 206);
    assert.equal(openRangeRes.headers.get('accept-ranges'), 'bytes');
    assert.equal(openRangeRes.headers.get('content-length'), String(MAX_PARTIAL_CHUNK_BYTES));
    assert.equal(
      openRangeRes.headers.get('content-range'),
      `bytes 0-${MAX_PARTIAL_CHUNK_BYTES - 1}/${audioSize}`
    );
    const openRangeBuf = Buffer.from(await openRangeRes.arrayBuffer());
    assert.equal(openRangeBuf.byteLength, MAX_PARTIAL_CHUNK_BYTES);
    assert.ok(openRangeBuf.equals(payload.subarray(0, MAX_PARTIAL_CHUNK_BYTES)));

    // 4. GET suffix-range bytes=-500 returns exact last 500 bytes
    const suffixRes = await examPackAssetRoute.GET(
      new NextRequest(url, {
        headers: { cookie: freeCookie, range: 'bytes=-500' },
      })
    );
    assert.equal(suffixRes.status, 206);
    assert.equal(suffixRes.headers.get('content-length'), '500');
    assert.equal(
      suffixRes.headers.get('content-range'),
      `bytes ${audioSize - 500}-${audioSize - 1}/${audioSize}`
    );
    const suffixBuf = Buffer.from(await suffixRes.arrayBuffer());
    assert.equal(suffixBuf.byteLength, 500);
    assert.ok(suffixBuf.equals(payload.subarray(audioSize - 500)));

    // 5. GET invalid / out-of-bounds Range returns 416 with Content-Range: bytes */<size>
    for (const badRange of ['bytes=99999999-', 'bytes=500-100', 'bytes=-0', 'bytes=nope']) {
      const badRes = await examPackAssetRoute.GET(
        new NextRequest(url, {
          headers: { cookie: freeCookie, range: badRange },
        })
      );
      assert.equal(badRes.status, 416, `Expected 416 for ${badRange}`);
      assert.equal(badRes.headers.get('content-range'), `bytes */${audioSize}`);
      assert.equal((await badRes.arrayBuffer()).byteLength, 0);
    }

    // 6. GET full 200 stream + mid-stream cancellation cleans up without error
    const fullRes = await examPackAssetRoute.GET(
      new NextRequest(url, { headers: { cookie: freeCookie } })
    );
    assert.equal(fullRes.status, 200);
    assert.equal(fullRes.headers.get('content-length'), String(audioSize));
    assert.equal(fullRes.headers.get('accept-ranges'), 'bytes');
    const reader = fullRes.body?.getReader();
    assert.ok(reader, '200 response must expose a Web ReadableStream');
    const firstChunk = await reader.read();
    assert.equal(firstChunk.done, false);
    assert.ok(firstChunk.value && firstChunk.value.byteLength > 0);
    await reader.cancel();
  });
});

// ============================================================================
// 2. T4-05: Audio Coordinator, speakEnglish channel exclusivity & ListeningAudioBar
// ============================================================================

test('Fix 17 (T4-05): audio-coordinator & speakEnglish enforce single-channel playback without overlap', () => {
  stopAllAudioChannels();

  let examAudioPaused = 0;
  let tutorVoiceStopped = 0;

  claimAudioChannel('exam_audio', () => {
    examAudioPaused += 1;
  });
  assert.equal(hasActiveAudioChannel('exam_audio'), true);

  // Mock minimal browser globals (window + Audio) so speakEnglish runs end-to-end in Node
  const createdAudios: Array<{
    src: string;
    paused: boolean;
    playbackRate: number;
    volume: number;
    preload: string;
    currentTime: number;
    onerror: (() => void) | null;
    onended: (() => void) | null;
    play: () => Promise<void>;
    pause: () => void;
    removeAttribute: (name: string) => void;
  }> = [];

  class MockAudio {
    src: string;
    paused = true;
    playbackRate = 1;
    volume = 1;
    preload = '';
    currentTime = 0;
    onerror: (() => void) | null = null;
    onended: (() => void) | null = null;

    constructor(url: string) {
      this.src = url;
      createdAudios.push(this);
    }

    play(): Promise<void> {
      this.paused = false;
      return Promise.resolve();
    }

    pause(): void {
      this.paused = true;
    }

    removeAttribute(name: string): void {
      if (name === 'src') this.src = '';
    }
  }

  const prevWindow = (globalThis as Record<string, unknown>).window;
  const prevAudio = (globalThis as Record<string, unknown>).Audio;
  (globalThis as Record<string, unknown>).window = {};
  (globalThis as Record<string, unknown>).Audio = MockAudio;

  try {
    // speakEnglish must claim 'tts' and immediately pause active 'exam_audio'
    speakEnglish('Where will the quarterly staff recognition ceremony be held?', 0.95);
    assert.equal(examAudioPaused, 1, 'speakEnglish must stop active exam_audio channel');
    assert.equal(hasActiveAudioChannel('exam_audio'), false);
    assert.equal(hasActiveAudioChannel('tts'), true);
    assert.equal(createdAudios.length, 1);
    assert.equal(createdAudios[0].paused, false);

    // When Cô My ('tutor_voice') claims channel, active speakEnglish audio must pause immediately
    claimAudioChannel('tutor_voice', () => {
      tutorVoiceStopped += 1;
    });
    assert.equal(createdAudios[0].paused, true, 'tutor_voice claim must pause active speakEnglish audio');
    assert.equal(hasActiveAudioChannel('tts'), false);
    assert.equal(hasActiveAudioChannel('tutor_voice'), true);

    // Next speakEnglish call stops Cô My and releases 'tts' on onended
    speakEnglish('Has the bakery delivered the boxed lunches yet?', 0.95);
    assert.equal(tutorVoiceStopped, 1, 'speakEnglish must stop active tutor_voice channel');
    assert.equal(hasActiveAudioChannel('tts'), true);
    createdAudios[1].onended?.();
    assert.equal(hasActiveAudioChannel('tts'), false, 'speakEnglish must release tts channel on end');

    // stopSpeaking cleanly releases tts channel
    speakEnglish('Can my suitcase be stored here?', 0.95);
    assert.equal(hasActiveAudioChannel('tts'), true);
    stopSpeaking();
    assert.equal(hasActiveAudioChannel('tts'), false);

    // Error classification helpers for iOS Safari NotAllowedError & AbortError
    assert.equal(isAutoplayBlockedError({ name: 'NotAllowedError' }), true);
    assert.equal(isAutoplayBlockedError({ name: 'AbortError' }), false);
    assert.equal(isAbortPlaybackError({ name: 'AbortError' }), true);
    assert.equal(isAbortPlaybackError(null), false);

    // Unmount/manual release cleans up active channel
    claimAudioChannel('exam_audio', () => {});
    releaseAudioChannel('exam_audio');
    assert.equal(hasActiveAudioChannel('exam_audio'), false);
  } finally {
    stopAllAudioChannels();
    if (prevWindow === undefined) delete (globalThis as Record<string, unknown>).window;
    else (globalThis as Record<string, unknown>).window = prevWindow;
    if (prevAudio === undefined) delete (globalThis as Record<string, unknown>).Audio;
    else (globalThis as Record<string, unknown>).Audio = prevAudio;
  }
});

test('Fix 17 (T4-05): ListeningAudioBar implements error retry, pending seek before loadedmetadata, NotAllowedError notice & unmount channel cleanup', () => {
  const dockSource = fs.readFileSync(
    path.join(REPO_ROOT, 'src/components/exam/ListeningAudioBar.tsx'),
    'utf8'
  );
  assert.ok(dockSource.includes('pendingSeekSecRef'), 'Must queue seeks before loadedmetadata');
  assert.ok(dockSource.includes('applyPendingSeekIfReady'), 'Must apply pending seek when ready');
  assert.ok(dockSource.includes('el.readyState < 1'), 'Must guard seek before loadedmetadata (readyState < 1)');
  assert.ok(dockSource.includes('onLoadedMetadata='), 'Audio element must handle onLoadedMetadata');
  assert.ok(dockSource.includes('onCanPlay='), 'Audio element must handle onCanPlay');
  assert.ok(dockSource.includes('onError='), 'Audio element must handle onError');
  assert.ok(dockSource.includes('data-testid="listening-audio-error"'), 'Must render error banner');
  assert.ok(dockSource.includes('data-testid="listening-audio-retry"'), 'Must render retry button');
  assert.ok(dockSource.includes('Thử lại'), 'Retry button must display Thử lại');
  assert.ok(dockSource.includes('isAutoplayBlockedError'), 'Must handle iOS Safari NotAllowedError gracefully');
  assert.ok(
    /return\s*\(\)\s*=>\s*\{\s*releaseAudioChannel\('exam_audio'\);/m.test(dockSource),
    'Must call releaseAudioChannel("exam_audio") in cleanup effect on unmount'
  );
});

// ============================================================================
// 3. T4-08: Mini-Listening audioScript, Hidden Script During Exam & Part 2 3-Option Guard
// ============================================================================

test('Fix 17 (T4-08): All mini_listening items have non-empty audioScript, strictly 3 options (A-C) & hidden spoken text during exam', () => {
  const miniBankItems = CUSTOM_QUESTION_BANK.filter((q) => q.format === 'mini_listening');
  assert.ok(miniBankItems.length >= 19, `Expected >= 19 mini_listening bank items, got ${miniBankItems.length}`);

  for (const q of miniBankItems) {
    assert.ok(
      typeof q.audioScript === 'string' && q.audioScript.trim().length > 10,
      `${q.id} must have non-empty audioScript`
    );
    assert.equal(q.options.length, 3, `${q.id} TOEIC Part 2 must have strictly 3 options`);
    assert.deepEqual(
      q.options.map((o) => o.id),
      ['A', 'B', 'C'],
      `${q.id} options must be A, B, C only (no D)`
    );
    assert.ok(
      (['A', 'B', 'C'] as const).includes(q.correctAnswer as 'A' | 'B' | 'C'),
      `${q.id} correctAnswer must be A, B, or C (got ${q.correctAnswer})`
    );
    assert.equal(
      /\b(?:ở|loại|và|chọn)\s+D\b|\(D\)/i.test(`${q.trapNoteVi} ${q.explanationVi}`),
      false,
      `${q.id} trap/explanation must not reference nonexistent option D`
    );
  }

  // Assemble a Mini-Listening exam paper via Đi chợ builder
  const paper = assembleCustomExamPaper({
    mode: 'random',
    topics: [],
    grammars: [],
    levelFilter: 'all',
    formatFilter: 'mini_listening',
    questionCount: miniBankItems.length,
    seed: 20261226,
  });

  assert.equal(paper.questions.length, miniBankItems.length);
  for (const q of paper.questions) {
    assert.ok(q.audioScript && q.audioScript.trim().length > 10, `${q.id} ExamQuestion needs audioScript`);
    assert.equal(q.options?.length, 3, `${q.id} ExamQuestion Part 2 must have strictly 3 options`);
    assert.deepEqual(
      q.options?.map((o) => o.id),
      ['A', 'B', 'C']
    );
    assert.ok(
      ['A', 'B', 'C'].includes(q.correctAnswer),
      `${q.id} ExamQuestion correctAnswer must be in A|B|C`
    );
    assert.equal(
      q.prompt.toLowerCase().includes(q.audioScript.trim().toLowerCase()),
      false,
      `${q.id} prompt must NOT leak raw audioScript while learner is taking the test`
    );
  }

  // Generated LaTeX paper must not leak raw audioScript or render (D)
  const latex = generateLatexFromExamPaper(paper);
  assert.equal(latex.includes('\\textbf{(D)}'), false, 'Mini-Listening Part 2 LaTeX must never emit (D)');
  for (const q of paper.questions) {
    assert.equal(
      latex.toLowerCase().includes(q.audioScript!.trim().toLowerCase()),
      false,
      `LaTeX must not leak spoken script for ${q.id}`
    );
  }

  // Assemble a Mistake Drill paper from a Mini-Listening mistake
  const sampleMini = paper.questions[0];
  const mistakes: ExamMistakeRecord[] = [
    {
      id: 'm-mini-1',
      examId: paper.id,
      examTitle: paper.title,
      track: 'toeic_lr',
      questionId: sampleMini.id,
      questionNumber: sampleMini.number,
      prompt: sampleMini.prompt,
      userAnswer: sampleMini.correctAnswer === 'A' ? 'B' : 'A',
      correctAnswer: sampleMini.correctAnswer,
      skillTags: sampleMini.skillTags,
      explanationVi: sampleMini.explanationVi || '',
      createdAt: new Date().toISOString(),
    },
  ];
  const drill = assembleMistakeDrillPaper(mistakes, { maxQuestions: 10, seed: 7 });
  assert.ok(drill, 'Mistake drill must assemble cleanly');
  const firstDrillQ = drill.questions[0];
  assert.ok(firstDrillQ.audioScript && firstDrillQ.audioScript.trim().length > 10);
  assert.equal(firstDrillQ.options?.length, 3);
  assert.ok(['A', 'B', 'C'].includes(firstDrillQ.correctAnswer));
  assert.equal(
    firstDrillQ.prompt.toLowerCase().includes(firstDrillQ.audioScript.trim().toLowerCase()),
    false
  );

  // UI wiring verification for Play button + reveal-after-submit script
  const dockSource = fs.readFileSync(
    path.join(REPO_ROOT, 'src/components/exam/InlineAnswerDock.tsx'),
    'utf8'
  );
  assert.ok(dockSource.includes('Nghe câu hỏi'), 'InlineAnswerDock must render Nghe câu hỏi button');
  assert.ok(dockSource.includes('playMiniListeningQuestionAudio(question.audioUrl, question.audioScript!)'));
  assert.ok(dockSource.includes('speakEnglish(script, 0.95)'));
  assert.ok(dockSource.includes('mini-listening-script-'), 'Must reveal script only in review/explanation mode');
  assert.ok(dockSource.includes("question.audioScript && (mode === 'review' || explanationVisible)"));

  const editorSource = fs.readFileSync(
    path.join(REPO_ROOT, 'src/components/exam/WordPaperEditor.tsx'),
    'utf8'
  );
  assert.ok(editorSource.includes('shouldMaskRawAudioScript'), 'WordPaperEditor must mask raw audioScript during active exam');
});
