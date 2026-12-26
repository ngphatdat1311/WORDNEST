import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import {
  clearSwDraft,
  listSwDraftPromptIds,
  loadSwDraft,
  saveSwDraft,
  SW_DRAFT_STORAGE_KEY,
  type SwStorageLike,
} from '../src/lib/sw-draft-storage.ts';
import {
  MAX_TUTOR_COMPANION_MULTIPART_BYTES,
  MAX_TUTOR_STT_MULTIPART_BYTES,
  parseMultipartFormDataWithByteLimit,
  readRequestBodyWithByteLimit,
} from '../src/lib/multipart-limit.server.ts';
import { formatTutorFallbackNotice } from '../src/components/exam/studio/studio-helpers.ts';
import type { ExamPaper, ExamQuestion } from '../src/types/exam.ts';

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
          esModuleInterop: true,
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

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

function createMemoryStorage(): SwStorageLike & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };
}

function makeSampleExamAndQuestion(): { exam: ExamPaper; question: ExamQuestion } {
  const question: ExamQuestion = {
    id: 'q-101',
    number: 101,
    partLabel: 'Part 5 · Incomplete Sentences',
    type: 'mcq',
    prompt: 'The marketing team _______ the quarterly report before Friday.',
    options: [
      { id: 'A', label: 'A', text: 'submit' },
      { id: 'B', label: 'B', text: 'submitted' },
      { id: 'C', label: 'C', text: 'submitting' },
      { id: 'D', label: 'D', text: 'submission' },
    ],
    correctAnswer: 'B',
    skillTags: ['tenses'],
    socraticHintVi: 'Xem chủ ngữ số ít và mốc thời gian.',
    explanationVi: 'Cần động từ chia thì quá khứ đơn submitted.',
  };
  const exam: ExamPaper = {
    id: 'toeic-ai-600-s1-rc',
    track: 'toeic_lr',
    skill: 'reading',
    title: 'WordNest TOEIC 600 RC',
    subtitle: 'Reading',
    badge: 'WORDNEST · 600 RC',
    durationMin: 75,
    levelLabel: '600-700',
    description: 'Sample exam for stream test',
    passages: [],
    questions: [question],
    vocabHighlights: [],
  };
  return { exam, question };
}

// ═══════════════════════════════════════════════════════════════════════════════
// 1. T5-07: NDJSON STREAM INTERRUPTION, UTF-8 FLUSH, FALLBACK BANNER & SWITCH ABORT
// ═══════════════════════════════════════════════════════════════════════════════

test('T5-07 (Server): mid-stream Gemini failure after partial chunk emits {type:error, interrupted:true} and NEVER appends Offline Coach', async () => {
  const { createGeminiTutorStreamResponse } = await import(
    '../src/lib/exam-tutor/tutor-stream.server.ts'
  );
  const { exam, question } = makeSampleExamAndQuestion();

  const origFetch = globalThis.fetch;
  const encoder = new TextEncoder();

  globalThis.fetch = (async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const ssePayload = JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: '<voice>Câu 101 cần động từ chính chia thì quá khứ.</voice><reply>Câu 101 cần động từ chính chia thì quá khứ vì',
                  },
                ],
              },
            },
          ],
        });
        controller.enqueue(encoder.encode(`data: ${ssePayload}\n\n`));
        setTimeout(() => {
          controller.error(new Error('ECONNRESET mid-stream'));
        }, 10);
      },
    });
    return new Response(stream, {
      status: 200,
      headers: { 'Content-Type': 'text/event-stream' },
    });
  }) as typeof fetch;

  try {
    const ctrl = new AbortController();
    const res = createGeminiTutorStreamResponse({
      models: ['gemini-2.5-flash'],
      initialKey: {
        apiKey: 'AIzaSyTestStreamKey1234567890',
        fromClientHeader: true,
        invalidHeaderKey: false,
      },
      effectiveHeaders: new Headers(),
      streamSystemPrompt: 'system',
      streamUserPrompt: 'user',
      multimodalParts: [{ text: 'user' }],
      temperature: 0.4,
      useProRoute: false,
      hasAudioClip: false,
      perStepTimeoutMs: 5_000,
      startedAt: Date.now(),
      remainingBudgetMs: () => 20_000,
      validAnchors: new Set(['q_q-101']),
      fallbackAnchor: 'q_q-101',
      suppressAnswerReveal: false,
      authUser: { id: 'u-test', username: 'tester' },
      requestSignal: ctrl.signal,
      offlineFallbackParams: {
        exam,
        question,
        pedagogy: 'direct',
        trigger: 'student_ask',
        studentMessage: 'Giải thích câu 101',
        personaId: 'minh',
        chatHistory: [],
      },
    });

    const rawBody = await res.text();
    const events = rawBody
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => JSON.parse(l) as Record<string, unknown>);

    const deltas = events.filter((e) => e.type === 'delta');
    const errors = events.filter((e) => e.type === 'error');
    const dones = events.filter((e) => e.type === 'done');

    assert.ok(deltas.length >= 1, 'Expected at least 1 streamed delta chunk before disconnect');
    assert.equal(errors.length, 1, 'Expected exactly 1 structured error event on mid-stream disconnect');
    assert.equal(errors[0].interrupted, true, 'Error event must flag interrupted: true');
    assert.equal(
      typeof errors[0].message === 'string' && errors[0].message.length > 10,
      true,
      'Error event must include user-facing Vietnamese message'
    );
    assert.equal(
      dones.some((d) => d.provider === 'offline-coach'),
      false,
      'Must NEVER append offline-coach reply onto a partially streamed Gemini turn'
    );
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('T5-07 (Server): initial connection failure BEFORE any chunk still falls back cleanly to offline-coach with fallbackReason', async () => {
  const { createGeminiTutorStreamResponse } = await import(
    '../src/lib/exam-tutor/tutor-stream.server.ts'
  );
  const { exam, question } = makeSampleExamAndQuestion();

  const origFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    return new Response(JSON.stringify({ error: { message: 'Service Unavailable' } }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  try {
    const ctrl = new AbortController();
    const res = createGeminiTutorStreamResponse({
      models: ['gemini-2.5-flash'],
      initialKey: {
        apiKey: 'AIzaSyTestStreamKey1234567890',
        fromClientHeader: true,
        invalidHeaderKey: false,
      },
      effectiveHeaders: new Headers(),
      streamSystemPrompt: 'system',
      streamUserPrompt: 'user',
      multimodalParts: [{ text: 'user' }],
      temperature: 0.4,
      useProRoute: false,
      hasAudioClip: false,
      perStepTimeoutMs: 5_000,
      startedAt: Date.now(),
      remainingBudgetMs: () => 20_000,
      validAnchors: new Set(['q_q-101']),
      fallbackAnchor: 'q_q-101',
      suppressAnswerReveal: false,
      authUser: { id: 'u-test', username: 'tester' },
      requestSignal: ctrl.signal,
      offlineFallbackParams: {
        exam,
        question,
        pedagogy: 'direct',
        trigger: 'student_ask',
        studentMessage: 'Giải thích câu 101',
        personaId: 'minh',
        chatHistory: [],
      },
    });

    const rawBody = await res.text();
    const events = rawBody
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => JSON.parse(l) as Record<string, unknown>);

    const doneEv = events.find((e) => e.type === 'done');
    const errorEv = events.find((e) => e.type === 'error');
    assert.equal(errorEv, undefined, 'Initial failure before streaming should fall back, not emit interrupted error');
    assert.ok(doneEv, 'Expected offline fallback done event');
    assert.equal(doneEv.provider, 'offline-coach');
    assert.equal(doneEv.fallbackReason, 'gemini-stream-http-503');
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('T5-07 (Client): formatTutorFallbackNotice explains offline fallback reasons clearly and clears on real Gemini', () => {
  assert.equal(formatTutorFallbackNotice('gemini-stream:gemini-2.5-flash', undefined), null);
  assert.equal(formatTutorFallbackNotice('local-openai', undefined), null);

  const noKey = formatTutorFallbackNotice('offline-coach', 'no-provider-configured');
  assert.ok(noKey && noKey.message.includes('Offline'));

  const rateLimited = formatTutorFallbackNotice('offline-coach', 'gemini-stream-http-429');
  assert.ok(rateLimited && rateLimited.tone === 'warning' && rateLimited.message.includes('quá tải'));

  const byokBad = formatTutorFallbackNotice('byok-auth-error', 'byok-auth-401');
  assert.ok(byokBad && byokBad.tone === 'warning' && byokBad.message.includes('Khóa Gemini'));
});

test('T5-07 (Client): UTF-8 decoder flush, interrupted retry handling, fallback banner & ExamStudio question-switch abort', () => {
  const turnHookSrc = readSrc('src/components/exam/studio/useExamTutorTurn.ts');
  assert.ok(
    turnHookSrc.includes('ndBuf += decoder.decode();'),
    'useExamTutorTurn must flush TextDecoder without { stream: true } after reader loop ends'
  );
  assert.ok(
    turnHookSrc.includes("ev.type === 'error'"),
    'useExamTutorTurn must handle NDJSON { type: "error", interrupted: true } events'
  );
  assert.ok(
    turnHookSrc.includes('formatTutorFallbackNotice'),
    'useExamTutorTurn must compute and expose learner-facing fallbackNotice'
  );
  assert.ok(
    turnHookSrc.includes('retryLastTutorTurn'),
    'useExamTutorTurn must expose retryLastTutorTurn for interrupted stream recovery'
  );

  // Verify split multi-byte UTF-8 Vietnamese character decoding matches client flush behavior
  const rawLine = JSON.stringify({ type: 'delta', text: 'Cô My chữa câu hỏi tiếng Việt chuẩn 100%!' });
  const encoded = new TextEncoder().encode(rawLine);
  // Split right inside a multi-byte Vietnamese character ("ệ")
  const splitIdx = encoded.byteLength - 9;
  const decoder = new TextDecoder();
  let buf = '';
  buf += decoder.decode(encoded.slice(0, splitIdx), { stream: true });
  buf += decoder.decode(encoded.slice(splitIdx), { stream: true });
  buf += decoder.decode();
  const parsed = JSON.parse(buf) as { type: string; text: string };
  assert.equal(parsed.text, 'Cô My chữa câu hỏi tiếng Việt chuẩn 100%!');

  const drawerSrc = readSrc('src/components/exam/studio/TutorDrawerPanel.tsx');
  assert.ok(drawerSrc.includes('data-testid="tutor-fallback-banner"'));
  const listSrc = readSrc('src/components/exam/studio/TutorChatMessagesList.tsx');
  assert.ok(listSrc.includes('data-testid="tutor-stream-interrupted-banner"'));
  assert.ok(listSrc.includes('data-testid="tutor-stream-retry-btn"'));

  const studioSrc = readSrc('src/components/exam/ExamStudio.tsx');
  const selectRowMatch = studioSrc.match(/const selectQuestionRow = useCallback\(([\s\S]*?)\n  \);/);
  assert.ok(selectRowMatch, 'selectQuestionRow must exist in ExamStudio.tsx');
  assert.ok(
    selectRowMatch[1].includes('abortTutorTurn()'),
    'selectQuestionRow must immediately call abortTutorTurn()'
  );
  assert.ok(
    selectRowMatch[1].includes('stopTutorVoice()'),
    'selectQuestionRow must immediately call stopTutorVoice()'
  );
});

// ═══════════════════════════════════════════════════════════════════════════════
// 2. T5-09: AUTO-SAVE WRITING & SPEAKING DRAFTS PER PROMPT ID
// ═══════════════════════════════════════════════════════════════════════════════

test('T5-09: per-prompt Speaking & Writing draft storage isolates prompts, restores on reload & clears cleanly', () => {
  const storage = createMemoryStorage();

  // Save draft on Writing prompt #1
  const saved1 = saveSwDraft('writing', 'wr-task2-tech', 'Technology has transformed education...', storage);
  assert.ok(saved1);
  assert.equal(saved1.promptId, 'wr-task2-tech');

  // Switch to Writing prompt #2 -> must be empty (no cross-prompt contamination!)
  assert.equal(loadSwDraft('writing', 'wr-task2-env', storage), null);

  // Save draft on Writing prompt #2
  saveSwDraft('writing', 'wr-task2-env', 'Climate change requires coordinated policy.', storage);

  // Switch back / F5 reload prompt #1 -> full draft preserved
  const reloaded1 = loadSwDraft('writing', 'wr-task2-tech', storage);
  assert.equal(reloaded1?.text, 'Technology has transformed education...');

  // Speaking namespace with same promptId stays strictly isolated from Writing
  assert.equal(loadSwDraft('speaking', 'wr-task2-tech', storage), null);
  saveSwDraft('speaking', 'sp-part2-book', 'Personally, my favorite book is Atomic Habits.', storage);
  assert.equal(
    loadSwDraft('speaking', 'sp-part2-book', storage)?.text,
    'Personally, my favorite book is Atomic Habits.'
  );

  // List active draft prompt IDs per skill
  assert.deepEqual(listSwDraftPromptIds('writing', storage).sort(), ['wr-task2-env', 'wr-task2-tech']);
  assert.deepEqual(listSwDraftPromptIds('speaking', storage), ['sp-part2-book']);

  // Clear prompt #1 without touching prompt #2
  clearSwDraft('writing', 'wr-task2-tech', storage);
  assert.equal(loadSwDraft('writing', 'wr-task2-tech', storage), null);
  assert.equal(
    loadSwDraft('writing', 'wr-task2-env', storage)?.text,
    'Climate change requires coordinated policy.'
  );

  // Saving whitespace-only text removes draft entry
  saveSwDraft('writing', 'wr-task2-env', '   \n\t  ', storage);
  assert.equal(loadSwDraft('writing', 'wr-task2-env', storage), null);

  // Expired draft (>30 days) is pruned automatically
  const expiredDate = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString();
  storage.setItem(
    SW_DRAFT_STORAGE_KEY,
    JSON.stringify({
      'writing:old-prompt': {
        skill: 'writing',
        promptId: 'old-prompt',
        text: 'Stale essay',
        updatedAt: expiredDate,
      },
    })
  );
  assert.equal(loadSwDraft('writing', 'old-prompt', storage), null);
});

test('T5-09: SpeakingWritingStudio integrates per-prompt draft auto-save, pagehide flush & reset on prompt switch', () => {
  const swSrc = readSrc('src/components/exam/SpeakingWritingStudio.tsx');
  assert.ok(swSrc.includes("from '@/lib/sw-draft-storage'"));
  assert.ok(swSrc.includes("addEventListener('pagehide'"));
  assert.ok(swSrc.includes("saveSwDraft('writing'"));
  assert.ok(swSrc.includes("loadSwDraft('writing'"));
  assert.ok(swSrc.includes("saveSwDraft('speaking'"));
  assert.ok(swSrc.includes("loadSwDraft('speaking'"));
  assert.ok(swSrc.includes('data-testid="sw-wr-clear-draft-btn"'));
  assert.ok(swSrc.includes('data-testid="sw-sp-clear-draft-btn"'));
  assert.ok(swSrc.includes('Đã khôi phục bản nháp'));
});

// ═══════════════════════════════════════════════════════════════════════════════
// 3. T5-10: CHUNKED MULTIPART OOM GUARD (SERVER) & MIC LEAK / DURATION CAP (CLIENT)
// ═══════════════════════════════════════════════════════════════════════════════

test('T5-10 (Server): readRequestBodyWithByteLimit cancels chunked stream WITHOUT Content-Length immediately on overflow (413)', async () => {
  let chunksPulled = 0;
  let cancelled = false;
  const chunkSize = 1024;
  const maxBytes = 3 * 1024; // 3 KB cap

  const chunkedBody = new ReadableStream<Uint8Array>({
    pull(controller) {
      chunksPulled += 1;
      if (chunksPulled > 100) {
        controller.close();
        return;
      }
      controller.enqueue(new Uint8Array(chunkSize).fill(65));
    },
    cancel() {
      cancelled = true;
    },
  });

  // No Content-Length header at all (simulates Transfer-Encoding: chunked)
  const fakeReq = {
    body: chunkedBody,
    headers: new Headers({ 'content-type': 'multipart/form-data; boundary=----wn' }),
    arrayBuffer: async () => new ArrayBuffer(0),
  };

  const res = await readRequestBodyWithByteLimit(fakeReq, maxBytes);
  assert.equal(res.ok, false);
  if (!res.ok) {
    assert.equal(res.status, 413);
  }
  assert.equal(cancelled, true, 'Underlying chunked ReadableStream must be cancelled immediately');
  assert.ok(
    chunksPulled <= 5,
    `Must abort after crossing 3KB cap without buffering all 100 chunks (pulled=${chunksPulled})`
  );
});

test('T5-10 (Server): parseMultipartFormDataWithByteLimit parses valid chunked multipart FormData and rejects oversized chunked upload with 413', async () => {
  const boundary = '----WordNestBoundaryTest18';
  const validPayload = [
    `--${boundary}`,
    'Content-Disposition: form-data; name="mode"',
    '',
    'speaking_eval',
    `--${boundary}`,
    'Content-Disposition: form-data; name="audio"; filename="clip.webm"',
    'Content-Type: audio/webm',
    '',
    'FAKE_WEBM_AUDIO_BYTES_12345',
    `--${boundary}--`,
    '',
  ].join('\r\n');

  const encoded = new TextEncoder().encode(validPayload);
  // Stream in tiny 19-byte chunks with NO Content-Length header
  const validStream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (let i = 0; i < encoded.byteLength; i += 19) {
        controller.enqueue(encoded.slice(i, i + 19));
      }
      controller.close();
    },
  });

  const okRes = await parseMultipartFormDataWithByteLimit(
    {
      url: 'http://localhost:3000/api/tutor-stt',
      method: 'POST',
      headers: new Headers({ 'content-type': `multipart/form-data; boundary=${boundary}` }),
      body: validStream,
      arrayBuffer: async () => new ArrayBuffer(0),
    },
    1024 * 1024
  );

  assert.equal(okRes.ok, true);
  if (okRes.ok) {
    assert.equal(okRes.formData.get('mode'), 'speaking_eval');
    const audio = okRes.formData.get('audio');
    assert.ok(audio instanceof File);
    assert.equal(await audio.text(), 'FAKE_WEBM_AUDIO_BYTES_12345');
  }

  // Oversized chunked multipart (no Content-Length) returns 413
  let hugeCancelled = false;
  const hugeStream = new ReadableStream<Uint8Array>({
    pull(controller) {
      controller.enqueue(new Uint8Array(2048).fill(90));
    },
    cancel() {
      hugeCancelled = true;
    },
  });

  const overRes = await parseMultipartFormDataWithByteLimit(
    {
      url: 'http://localhost:3000/api/tutor-companion',
      method: 'POST',
      headers: new Headers({ 'content-type': `multipart/form-data; boundary=${boundary}` }),
      body: hugeStream,
      arrayBuffer: async () => new ArrayBuffer(0),
    },
    4096
  );

  assert.equal(overRes.ok, false);
  if (!overRes.ok) {
    assert.equal(overRes.status, 413);
  }
  assert.equal(hugeCancelled, true);
});

test('T5-10 (Server Routes): /api/tutor-stt and /api/tutor-companion return HTTP 413 on oversized chunked multipart without Content-Length', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-fix18-'));
  const prevEnv: Record<string, string | undefined> = {
    WORDNEST_AUTH_MODE: process.env.WORDNEST_AUTH_MODE,
    WORDNEST_AUTH_DB_PATH: process.env.WORDNEST_AUTH_DB_PATH,
    WORDNEST_DATA_DIR: process.env.WORDNEST_DATA_DIR,
    WORDNEST_D1_WORKER_URL: process.env.WORDNEST_D1_WORKER_URL,
    WORDNEST_D1_API_SECRET: process.env.WORDNEST_D1_API_SECRET,
    WORDNEST_CLOUD_URL: process.env.WORDNEST_CLOUD_URL,
  };
  process.env.WORDNEST_AUTH_MODE = 'local_file';
  process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth.json');
  process.env.WORDNEST_DATA_DIR = tmpDir;
  delete process.env.WORDNEST_D1_WORKER_URL;
  delete process.env.WORDNEST_D1_API_SECRET;
  delete process.env.WORDNEST_CLOUD_URL;

  try {
    const { NextRequest } = await import('next/server');
    const authDb = await import('../src/lib/auth-db.server.ts');
    const { POST: sttPost } = await import('../src/app/api/tutor-stt/route.ts');
    const { POST: companionPost } = await import('../src/app/api/tutor-companion/route.ts');

    const created = await authDb.dbCreateUser({
      username: 'fix18_tester',
      displayName: 'Fix18 Tester',
      password: 'StrongPassword@2026',
      role: 'learner',
      planTier: 'pro',
      actor: 'admin',
    });
    const sessionToken = authDb.createSessionToken(created, 3600);
    const cookieHeader = `${authDb.SESSION_COOKIE_NAME}=${sessionToken}`;

    const makeOversizedChunkedReq = (url: string, byteLimit: number) => {
      let emitted = 0;
      let streamCancelled = false;
      const chunk = new Uint8Array(512 * 1024).fill(66); // 512 KB chunks
      const stream = new ReadableStream<Uint8Array>({
        pull(controller) {
          emitted += chunk.byteLength;
          controller.enqueue(chunk);
          if (emitted > byteLimit + 10 * 1024 * 1024) {
            controller.close();
          }
        },
        cancel() {
          streamCancelled = true;
        },
      });
      const baseReq = new Request(url, {
        method: 'POST',
        headers: {
          'content-type': 'multipart/form-data; boundary=----OversizedChunkedTest',
          cookie: cookieHeader,
          'user-agent': 'Fix18TestAgent/1.0',
        },
        body: stream,
        duplex: 'half',
      } as RequestInit & { duplex: 'half' });
      const req = new NextRequest(baseReq);
      return {
        req,
        wasCancelled: () => streamCancelled,
        bytesEmitted: () => emitted,
      };
    };

    const sttCase = makeOversizedChunkedReq(
      'http://localhost:3000/api/tutor-stt',
      MAX_TUTOR_STT_MULTIPART_BYTES
    );
    const sttRes = await sttPost(sttCase.req);
    assert.equal(sttRes.status, 413, 'Chunked multipart exceeding limit on /api/tutor-stt must return 413');
    assert.equal(sttCase.wasCancelled(), true, '/api/tutor-stt must cancel oversized chunked stream');

    const compCase = makeOversizedChunkedReq(
      'http://localhost:3000/api/tutor-companion',
      MAX_TUTOR_COMPANION_MULTIPART_BYTES
    );
    const compRes = await companionPost(compCase.req);
    assert.equal(
      compRes.status,
      413,
      'Chunked multipart exceeding limit on /api/tutor-companion must return 413'
    );
    assert.equal(compCase.wasCancelled(), true, '/api/tutor-companion must cancel oversized chunked stream');
  } finally {
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('T5-10 (Client): SpeakingWritingStudio & TutorChatInputBar guard getUserMedia races, clean up tracks on all error paths & enforce duration caps', () => {
  const swSrc = readSrc('src/components/exam/SpeakingWritingStudio.tsx');
  assert.ok(swSrc.includes('export const MAX_SPEAKING_RECORD_SEC = 180;'));
  assert.ok(swSrc.includes('isStartingMicRef'));
  assert.ok(swSrc.includes('micSessionTokenRef'));
  assert.ok(swSrc.includes('stopAllMicTracks'));
  assert.ok(swSrc.includes('recorder.onerror'));
  assert.ok(swSrc.includes('cancelActiveRecording'));

  const chatInputSrc = readSrc('src/components/exam/studio/TutorChatInputBar.tsx');
  assert.ok(chatInputSrc.includes('export const MAX_CHAT_MIC_RECORD_SEC = 60;'));
  assert.ok(chatInputSrc.includes('isStartingMicRef'));
  assert.ok(chatInputSrc.includes('micSessionTokenRef'));
  assert.ok(chatInputSrc.includes('stopAllMicTracks'));
  assert.ok(chatInputSrc.includes('recorder.onerror'));
  assert.ok(chatInputSrc.includes('abortActiveMicSession'));
});

// ═══════════════════════════════════════════════════════════════════════════════
// 4. T5-11: REAL /api/tutor-tts IN SPEAKING/WRITING STUDIO
// ═══════════════════════════════════════════════════════════════════════════════

test('T5-11: SpeakingWritingStudio uses real /api/tutor-tts with BYOK, turnId, audio coordinator & Blob URL cleanup (no dead BilingualVoicePlayer)', () => {
  const swSrc = readSrc('src/components/exam/SpeakingWritingStudio.tsx');
  assert.equal(
    swSrc.includes('BilingualVoicePlayer'),
    false,
    'SpeakingWritingStudio must NOT rely on BilingualVoicePlayer (whose fetchUnifiedAudio returns null)'
  );
  assert.ok(swSrc.includes("fetch('/api/tutor-tts'"));
  assert.ok(swSrc.includes("headers['x-gemini-key']"));
  assert.ok(swSrc.includes('turnId: feedbackKey'));
  assert.ok(swSrc.includes('voiceId: teacherSettings.tutorVoiceId || DEFAULT_TUTOR_VOICE_ID'));
  assert.ok(swSrc.includes("claimAudioChannel('tutor_voice'"));
  assert.ok(swSrc.includes("releaseAudioChannel('tutor_voice')"));
  assert.ok(swSrc.includes('coachTtsAbortRef'));
  assert.ok(swSrc.includes('URL.revokeObjectURL'));
});

// ═══════════════════════════════════════════════════════════════════════════════
// 5. T5-14 & T9-07: TEACHER CONTROL PANEL AUDITION ABORTCONTROLLER & BLOB CLEANUP
// ═══════════════════════════════════════════════════════════════════════════════

test('T5-14 & T9-07: TeacherControlPanel audition uses AbortController, session guard & Blob URL cleanup on switch/close/unmount', () => {
  const panelSrc = readSrc('src/components/exam/TeacherControlPanel.tsx');
  assert.ok(panelSrc.includes('auditionAbortRef'), 'Must track AbortController in auditionAbortRef');
  assert.ok(panelSrc.includes('auditionSessionRef'), 'Must guard async races with auditionSessionRef');
  assert.ok(panelSrc.includes('signal: controller.signal'), 'Must pass AbortSignal into /api/tutor-tts fetch');
  assert.ok(
    panelSrc.includes('auditionAbortRef.current?.abort()'),
    'Must abort in-flight audition request on voice switch, stop, close, or unmount'
  );
  assert.ok(
    panelSrc.includes('URL.revokeObjectURL'),
    'Must revoke created Blob URLs cleanly'
  );
  assert.ok(
    panelSrc.includes("claimAudioChannel('tutor_voice'"),
    'Must coordinate audition playback through shared audio coordinator'
  );
});
