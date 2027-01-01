import fs from 'node:fs/promises';
import path from 'node:path';
import {
  createAsyncJsonFileStore,
  withPerFileLock,
} from './async-json-store.server.ts';
import {
  buildD1AuthHeaders,
  dbGetUserProgress,
  getCloudGatewayUrl,
  getD1Config,
  getRequestBearerToken,
  isCloudGatewayMode,
} from './auth-db.server.ts';
import { AI_GENERATED_EXAM_SPECS } from './ai-generated-exams-meta.ts';
import { LOCAL_EXAM_CATALOG_MANIFEST } from './exam-catalog-version.ts';
import { isExternalCopyrightedExamsEnabled } from './feature-flags.ts';
import {
  resolveOtaLocalFilePath,
  resolveServerDataAssetFilePath,
  sanitizeOtaRelPath,
} from './exam-ota-store.server.ts';
import {
  getOrParseExamLatexAst,
  resetLatexAstCacheForTests,
  sliceExamContextFromAst,
} from './exam-latex-slicer.server.ts';
import { TtlLruCache } from './server-cache.ts';
import { groupTracksIntoUnifiedTests } from './unified-exam-audio.ts';
import type { ExamPaper } from '../types/exam.ts';

const DRIVE_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

interface TimedTranscriptSegment {
  qStart?: number;
  qEnd?: number;
  part?: number;
  startSec?: number;
  endSec?: number;
  text?: string;
}

interface TimedTranscriptFile {
  examId?: string;
  totalDurationSec?: number;
  segments?: TimedTranscriptSegment[];
}

// Server-side LRU caches so repeated questions on the same exam/track/user take 0ms
const latexTextCache = new TtlLruCache<string>(80, 60 * 60 * 1000);
const transcriptJsonCache = new TtlLruCache<TimedTranscriptFile>(40, 60 * 60 * 1000);
const audioClipCache = new TtlLruCache<{ base64: string; mimeType: string; label: string; bytes: number }>(
  48,
  45 * 60 * 1000
);
const driveSizeCache = new TtlLruCache<number>(200, 6 * 60 * 60 * 1000);
const userDbCache = new TtlLruCache<{ data: Record<string, unknown> | null }>(60, 20 * 1000);
const dbTranscriptMemo = new TtlLruCache<string>(240, 6 * 60 * 60 * 1000);
// Bounded short-TTL LRU cache for Worker Private R2 exam assets (ONLY populated/read after caller entitlement checks)
const remoteExamAssetCache = new TtlLruCache<Buffer>(30, 5 * 60 * 1000);
const MAX_REMOTE_EXAM_ASSET_BYTES = 3_000_000;

export interface ExamAssetReadOptions {
  userId?: string;
  bearerToken?: string;
  planTier?: string;
}

export function resetRemoteExamAssetCacheForTests(): void {
  remoteExamAssetCache.clear();
  latexTextCache.clear();
  transcriptJsonCache.clear();
  resetLatexAstCacheForTests();
}

// Token-efficient audio slicing: ~800 KB (~50s at 128kbps ≈ 1,500 tokens instead of 2.4MB ≈ 5,000+ tokens!)
// Anything > 1.8 MB is range-sliced around the exact question position to prevent 10k+ token spikes.
const MAX_INLINE_AUDIO_BYTES = 1_800_000;
const RANGE_SLICE_BYTES = 800_000;

type LocalTranscriptCacheMap = Record<string, { text: string; updatedAt: string }>;
const localTranscriptJsonStore = createAsyncJsonFileStore<LocalTranscriptCacheMap>(8);

function getLocalTranscriptCachePath(): string {
  const baseDir =
    (process.env.WORDNEST_DATA_DIR || '').trim() || path.join(process.cwd(), 'data');
  return path.join(baseDir, 'wordnest-transcript-cache.json');
}

async function readLocalTranscriptCache(): Promise<LocalTranscriptCacheMap> {
  try {
    const p = getLocalTranscriptCachePath();
    const res = await localTranscriptJsonStore.read(p);
    if (res.exists && res.value && typeof res.value === 'object') {
      return res.value;
    }
  } catch {
    // ignore corrupt cache
  }
  return {};
}

async function upsertLocalTranscriptCache(
  cacheKey: string,
  text: string
): Promise<void> {
  try {
    const p = getLocalTranscriptCachePath();
    await withPerFileLock(p, async () => {
      const map = await readLocalTranscriptCache();
      map[cacheKey] = { text, updatedAt: new Date().toISOString() };
      await localTranscriptJsonStore.writeAtomic(p, map);
    });
  } catch {
    // non-fatal
  }
}

async function fileExistsAsync(targetPath: string): Promise<boolean> {
  try {
    await fs.access(/*turbopackIgnore: true*/ targetPath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Loads a previously extracted Listening transcript from Cloudflare D1 (5GB free DB) or local DB cache
 * so repeated / follow-up questions use ~150 text tokens instead of re-sending ~1,500–5,000 audio tokens!
 */
export async function loadCachedDbTranscript(
  examId: string,
  questionNumber: number,
  bearerToken?: string
): Promise<string | null> {
  const cacheKey = `transcript:${examId}:q${questionNumber}`;
  const memHit = dbTranscriptMemo.get(cacheKey);
  if (memHit) return memHit;

  // 1. Check local file cache first (non-blocking mtime-cached read)
  const localMap = await readLocalTranscriptCache();
  if (localMap[cacheKey]?.text) {
    dbTranscriptMemo.set(cacheKey, localMap[cacheKey].text);
    return localMap[cacheKey].text;
  }

  // 2. Check shared Cloudflare D1 `exam_ai_cache` table
  try {
    let endpointUrl: string | null = null;
    let headers: Record<string, string> | null = null;
    const direct = getD1Config();
    if (direct) {
      endpointUrl = `${direct.url}/api/cache/exam-knowledge?key=${encodeURIComponent(cacheKey)}`;
      headers = { 'X-WordNest-Worker-Secret': direct.secret };
    } else if (isCloudGatewayMode()) {
      const cloudUrl = getCloudGatewayUrl();
      const token = bearerToken || getRequestBearerToken();
      if (cloudUrl && token) {
        endpointUrl = `${cloudUrl}/public/cache/exam-knowledge?key=${encodeURIComponent(cacheKey)}`;
        headers = { Authorization: `Bearer ${token}` };
      }
    }
    if (!endpointUrl || !headers) return null;

    const res = await fetch(endpointUrl, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(3000),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => ({}))) as { value?: { text?: string } | null };
    const text = typeof data.value?.text === 'string' ? data.value.text.trim() : '';
    if (text.length >= 30) {
      dbTranscriptMemo.set(cacheKey, text);
      await upsertLocalTranscriptCache(cacheKey, text);
      return text;
    }
  } catch {
    // Non-fatal fallback to audio clip
  }
  return null;
}

/**
 * Extracts and permanently saves a Listening transcript snippet to Cloudflare D1 + local DB cache
 * right after Gemini transcribes an audio clip for the first time.
 */
export async function saveCachedDbTranscript(params: {
  examId: string;
  questionNumber: number;
  replyText: string;
  bearerToken?: string;
}): Promise<void> {
  const { examId, questionNumber, replyText, bearerToken } = params;
  const cleanReply = String(replyText || '').trim();
  if (cleanReply.length < 80) return;

  // Extract the Transcript block (or compact first 1200 chars containing A/B/C/D lines)
  const transcriptSectionMatch = cleanReply.match(
    /(?:transcript|nội dung băng nghe|lời thoại)[\s\S]{0,1600}?(?=\n#{2,3}\s|\n\*\*(?:Mẹo|Chiến thuật|Mở rộng|Từ vựng)|$)/i
  );
  const extracted = (transcriptSectionMatch?.[0] || cleanReply.slice(0, 1100)).trim().slice(0, 1500);
  if (extracted.length < 50) return;

  const cacheKey = `transcript:${examId}:q${questionNumber}`;
  dbTranscriptMemo.set(cacheKey, extracted);

  await upsertLocalTranscriptCache(cacheKey, extracted);

  try {
    let endpointUrl: string | null = null;
    let headers: Record<string, string> | null = null;
    const authCfg = buildD1AuthHeaders(bearerToken);
    if (getD1Config() && authCfg) {
      endpointUrl = `${authCfg.url}/api/cache/exam-knowledge`;
      headers = authCfg.headers;
    } else if (isCloudGatewayMode()) {
      const cloudUrl = getCloudGatewayUrl();
      const token = bearerToken || getRequestBearerToken();
      if (cloudUrl && token) {
        endpointUrl = `${cloudUrl}/public/cache/exam-knowledge`;
        headers = { Authorization: `Bearer ${token}` };
      }
    }
    if (!endpointUrl || !headers) return;

    await fetch(endpointUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({
        key: cacheKey,
        kind: 'transcript',
        value: { examId, questionNumber, text: extracted },
      }),
      signal: AbortSignal.timeout(4000),
      cache: 'no-store',
    });
  } catch {
    // Non-fatal
  }
}

function normalizeExamAssetRelPath(relOrUrl: string | undefined): string | null {
  if (!relOrUrl || typeof relOrUrl !== 'string') return null;
  let candidate = relOrUrl.trim();
  if (!candidate) return null;
  if (candidate.startsWith('/api/exam-pack-asset')) {
    try {
      const parsed = new URL(candidate, 'http://localhost');
      candidate = parsed.searchParams.get('path') || '';
    } catch {
      return null;
    }
  } else {
    candidate = candidate.split('?')[0];
  }
  return sanitizeOtaRelPath(candidate);
}

async function resolveLocalExamAssetPath(
  publicRelUrl: string | undefined,
  userId?: string
): Promise<{ fullPath: string; relPath: string } | null> {
  if (!publicRelUrl || typeof publicRelUrl !== 'string') return null;
  const safeRel = normalizeExamAssetRelPath(publicRelUrl);
  if (!safeRel) return null;

  // 1. Desktop per-user locally synced OTA exam-packs storage
  const otaPath = resolveOtaLocalFilePath(publicRelUrl, userId);
  if (otaPath && (await fileExistsAsync(otaPath))) {
    return { fullPath: otaPath, relPath: safeRel };
  }
  if (userId) {
    // Fallback to shared desktop OTA dir if per-user dir doesn't have the asset
    const sharedOtaPath = resolveOtaLocalFilePath(publicRelUrl);
    if (sharedOtaPath && (await fileExistsAsync(sharedOtaPath))) {
      return { fullPath: sharedOtaPath, relPath: safeRel };
    }
  }

  // 2. Server-only paid exam assets (`src/server-data/exam-assets/`)
  const serverDataPath = resolveServerDataAssetFilePath(safeRel);
  if (serverDataPath && (await fileExistsAsync(serverDataPath))) {
    return { fullPath: serverDataPath, relPath: safeRel };
  }

  // 3. Bundled `public/` directory (free operational samples)
  const publicDirName = 'public';
  const publicRoot = path.resolve(/*turbopackIgnore: true*/ process.cwd(), publicDirName);
  const fullPath = path.resolve(publicRoot, safeRel);
  if (!fullPath.startsWith(publicRoot + path.sep)) return null;
  if (!(await fileExistsAsync(fullPath))) return null;
  return { fullPath, relPath: safeRel };
}

/**
 * Unified server-side exam asset reader supporting all 4 storage layers:
 * 1. Desktop per-user OTA partition (`resolveOtaLocalFilePath`)
 * 2. Local server-only paid exam assets (`src/server-data/exam-assets/`)
 * 3. Bundled `public/` free samples
 * 4. Authenticated Cloudflare Worker Private R2 (`/api/assets/` with worker secret or `/public/assets/` with user Bearer)
 *
 * SECURITY: Must ONLY be called after the caller has verified exam entitlement!
 */
export async function readExamAssetBuffer(
  relUrl: string | undefined,
  opts?: ExamAssetReadOptions
): Promise<{ buffer: Buffer; cacheKey: string; relPath: string } | null> {
  if (!relUrl || typeof relUrl !== 'string') return null;
  const safeRel = normalizeExamAssetRelPath(relUrl);
  if (!safeRel) return null;

  const local = await resolveLocalExamAssetPath(relUrl, opts?.userId);
  if (local) {
    try {
      const buf = await fs.readFile(/*turbopackIgnore: true*/ local.fullPath);
      return { buffer: buf, cacheKey: `local:${local.fullPath}`, relPath: local.relPath };
    } catch {
      // Fall through to remote R2 if local file read fails
    }
  }

  // 4. Authenticated Worker Private R2 (ONLY when an authenticated context is available)
  const direct = getD1Config();
  const cloudUrl = (getCloudGatewayUrl() || '').trim().replace(/\/+$/, '');
  const bearerToken = (opts?.bearerToken || getRequestBearerToken() || '').trim();
  const hasAuthContext = Boolean((direct?.url && direct?.secret) || (cloudUrl && bearerToken));
  if (!hasAuthContext) return null;

  const normalizedPlan = (opts?.planTier || 'free').trim().toLowerCase();
  const allowRemoteCache = normalizedPlan !== 'free';
  if (allowRemoteCache) {
    const cachedRemote = remoteExamAssetCache.get(safeRel);
    if (cachedRemote) {
      return { buffer: cachedRemote, cacheKey: `r2:${safeRel}`, relPath: safeRel };
    }
  }

  const encodedRel = safeRel
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');

  const tryFetchR2 = async (url: string, headers: Record<string, string>): Promise<Buffer | null> => {
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent': 'WordNest-ExamKnowledge/3.2',
          ...headers,
        },
        redirect: 'manual',
        signal: AbortSignal.timeout(10_000),
        cache: 'no-store',
      });
      if (!res.ok) {
        await res.body?.cancel().catch(() => {});
        return null;
      }
      const declared = Number(res.headers.get('content-length') || 0);
      if (Number.isFinite(declared) && declared > MAX_REMOTE_EXAM_ASSET_BYTES) {
        await res.body?.cancel().catch(() => {});
        return null;
      }
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length === 0 || buf.length > MAX_REMOTE_EXAM_ASSET_BYTES) return null;
      return buf;
    } catch {
      return null;
    }
  };

  let fetchedBuf: Buffer | null = null;
  if (direct?.url && direct?.secret) {
    fetchedBuf = await tryFetchR2(`${direct.url.replace(/\/+$/, '')}/api/assets/${encodedRel}`, {
      'X-WordNest-Worker-Secret': direct.secret,
      'X-WordNest-User-Plan': (opts?.planTier || 'free').trim().toLowerCase(),
    });
  }
  if (!fetchedBuf && cloudUrl && bearerToken) {
    fetchedBuf = await tryFetchR2(`${cloudUrl}/public/assets/${encodedRel}`, {
      Authorization: `Bearer ${bearerToken}`,
    });
  }

  if (!fetchedBuf) return null;
  remoteExamAssetCache.set(safeRel, fetchedBuf);
  return { buffer: fetchedBuf, cacheKey: `r2:${safeRel}`, relPath: safeRel };
}

export async function readExamAssetText(
  relUrl: string | undefined,
  opts?: ExamAssetReadOptions
): Promise<{ text: string; cacheKey: string; relPath: string } | null> {
  const res = await readExamAssetBuffer(relUrl, opts);
  if (!res) return null;
  return {
    text: res.buffer.toString('utf8'),
    cacheKey: res.cacheKey,
    relPath: res.relPath,
  };
}

/**
 * Converts a WordNest exam .tex source into clean, readable plain text preserving
 * all sections, directions, passages, question numbers, and (A)-(D) options.
 */
export function stripLatexToReadableText(tex: string): string {
  return String(tex || '')
    .replace(/^\s*%.*$/gm, '')
    .replace(/\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}/g, '[Hình ảnh: $1]')
    .replace(/\\begin\{exambox\}(?:\[([^\]]*)\])?/g, '\n=== $1 ===\n')
    .replace(/\\end\{exambox\}/g, '\n===========\n')
    .replace(/\\begin\{tabular\}\{[^}]*\}/g, '\n')
    .replace(/\\end\{tabular\}/g, '\n')
    .replace(/\\begin\{(?:enumerate|itemize|quote|center|minipage)\}(?:\[[^\]]*\])?/g, '\n')
    .replace(/\\end\{(?:enumerate|itemize|quote|center|minipage)\}/g, '\n')
    .replace(/\\hline\b/g, '')
    .replace(/(?<!\\)\s&\s/g, ' | ')
    .replace(/\\section\*?\{([^}]+)\}/g, '\n\n## $1\n')
    .replace(/\\subsection\*?\{([^}]+)\}/g, '\n### $1\n')
    .replace(/\\(?:title|subtitle|badge)\{([^}]+)\}/g, '$1\n')
    .replace(/\\item\[([^\]]+)\]/g, '\nCâu $1 ')
    .replace(/\\item\b/g, '\n- ')
    .replace(/\\blank(?:\[([^\]]*)\])?/g, (_, n) => (n ? `_____(${n})_____` : '_____'))
    .replace(/\\textbf\{([^}]+)\}/g, '$1')
    .replace(/\\textit\{([^}]+)\}/g, '$1')
    .replace(/\\emph\{([^}]+)\}/g, '$1')
    .replace(/\\underline\{([^}]+)\}/g, '$1')
    .replace(/\\texttt\{([^}]+)\}/g, '$1')
    .replace(/\\url\{([^}]+)\}/g, '$1')
    .replace(/\\(?:quad|qquad|hfill|hrule|medskip|bigskip|smallskip|noindent|newline|par)\b/g, ' ')
    .replace(/\\\\(?:\*?\s*\[[-+]?[0-9.]+(?:pt|em|ex|mm|cm)\])?/gi, '\n')
    .replace(/\\([%&$_#{}])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Extracts explicit question numbers referenced in a student's question
 * (e.g., "câu 27", "Q45", "question 102", "câu 32-34").
 */
export function extractReferencedQuestionNumbers(message: string | undefined, activeQNum: number): number[] {
  const out = new Set<number>([activeQNum]);
  const msg = String(message || '');
  const re = /(?:câu|cau|question|q\.?|number|số)\s*#?\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(msg)) !== null) {
    const start = parseInt(m[1], 10);
    const end = m[2] ? parseInt(m[2], 10) : start;
    if (Number.isFinite(start) && start >= 1 && start <= 200) {
      out.add(start);
      if (Number.isFinite(end) && end > start && end - start <= 5) {
        for (let q = start + 1; q <= end; q++) out.add(q);
      }
    }
    if (out.size >= 4) break;
  }
  return Array.from(out);
}

/**
 * Loads the exam LaTeX paper (from Desktop OTA, `src/server-data/exam-assets/`, `public/`, or Worker R2)
 * and slices the exact target question(s) + surrounding passage/group + official Answer Keys.
 */
export async function loadExamLatexContext(
  exam: ExamPaper,
  targetQuestionNumbers: number[],
  opts?: ExamAssetReadOptions
): Promise<{ examTextExcerpt: string; questionImagePaths: string[] }> {
  const safeLatexRel = normalizeExamAssetRelPath(exam.latexUrl);
  const memoBaseKey = safeLatexRel ? `${opts?.userId ? `u:${opts.userId}:` : ''}${safeLatexRel}` : '';

  let rawTex = memoBaseKey ? latexTextCache.get(`raw:${memoBaseKey}`) : undefined;
  let resolvedCacheKey = memoBaseKey;
  if (!rawTex) {
    const loaded = await readExamAssetText(exam.latexUrl, opts);
    if (!loaded) return { examTextExcerpt: '', questionImagePaths: [] };
    rawTex = loaded.text;
    resolvedCacheKey = memoBaseKey || loaded.cacheKey;
    latexTextCache.set(`raw:${resolvedCacheKey}`, rawTex);
  }

  // Primary path (Cô My V2): AST-based structural slicer (exact Part 1/2/5 items, full Part 3/4 clusters + charts,
  // and 100% of all consecutive exambox documents for Part 6 & Part 7 Single/Double/Triple Passages).
  const ast = getOrParseExamLatexAst(resolvedCacheKey || exam.id, rawTex, exam.track);
  const astSlice = sliceExamContextFromAst(ast, targetQuestionNumbers, exam);
  if (astSlice.usedAst) {
    const imagePaths = [...astSlice.questionImagePaths];
    for (const qNum of targetQuestionNumbers.slice(0, 2)) {
      if (exam.skill === 'listening' && qNum >= 1 && qNum <= 6 && imagePaths.length === 0) {
        const candidate = `/exam-images/${exam.id}-q${qNum}.jpg`;
        if (await readExamAssetBuffer(candidate, opts)) imagePaths.push(candidate);
      }
    }
    return {
      examTextExcerpt: astSlice.examTextExcerpt,
      questionImagePaths: Array.from(new Set(imagePaths)),
    };
  }

  // Safe fallback for legacy/unstructured `.tex` files without `\item[N.]` structure
  let readable = latexTextCache.get(`txt:${resolvedCacheKey}`);
  if (!readable) {
    readable = stripLatexToReadableText(rawTex);
    latexTextCache.set(`txt:${resolvedCacheKey}`, readable);
  }

  // Extract any referenced local/private image paths for the requested question(s) (e.g. Part 1 photographs!)
  const imagePaths: string[] = [];
  for (const qNum of targetQuestionNumbers.slice(0, 2)) {
    const imgMatch = rawTex.match(
      new RegExp(`\\\\item\\[${qNum}\\.?\\][\\s\\S]{0,450}?\\\\includegraphics(?:\\[[^\\]]*\\])?\\{([^}]+)\\}`, 'i')
    );
    if (imgMatch && imgMatch[1]) {
      imagePaths.push(imgMatch[1].trim());
    } else if (exam.skill === 'listening' && qNum >= 1 && qNum <= 6) {
      const candidate = `/exam-images/${exam.id}-q${qNum}.jpg`;
      if (await readExamAssetBuffer(candidate, opts)) imagePaths.push(candidate);
    }
  }

  // Build concise, high-signal excerpt around each requested question number (preserving passages without token bloat!)
  const chunks: string[] = [];
  const headerSlice = readable.slice(0, 200);
  if (headerSlice) chunks.push(`[ĐỀ THI]: ${headerSlice}`);

  for (const qNum of targetQuestionNumbers.slice(0, 2)) {
    const qRe = new RegExp(`(?:^|\\n)Câu\\s+${qNum}\\.?\\s+`, 'i');
    const idx = readable.search(qRe);
    if (idx >= 0) {
      const isPassagePart =
        (exam.track === 'toeic_lr' && ((qNum >= 32 && qNum <= 100) || (qNum >= 131 && qNum <= 200))) ||
        exam.track === 'ielts_academic';
      const beforeChars = isPassagePart ? 1400 : 140;
      const afterChars = isPassagePart ? 850 : 340;
      const slice = readable.slice(Math.max(0, idx - beforeChars), idx + afterChars).trim();
      chunks.push(`[CÂU ${qNum}]:\n${slice}`);
    }
  }

  // Include Official Answer Keys for the requested questions & nearby group if present on the exam
  const keyLines: string[] = [];
  for (const qNum of targetQuestionNumbers) {
    const qObj = exam.questions.find((q) => q.number === qNum);
    if (qObj && qObj.hasAnswerKey !== false && qObj.correctAnswer) {
      keyLines.push(`Câu ${qNum}: Đáp án chuẩn sách = (${qObj.correctAnswer})`);
    }
  }
  if (keyLines.length > 0) {
    chunks.push(`[ĐÁP ÁN CHÍNH THỨC]: ${keyLines.join(' | ')}`);
  }

  return {
    examTextExcerpt: chunks.join('\n\n').slice(0, 4200),
    questionImagePaths: Array.from(new Set(imagePaths)),
  };
}

function formatClockSec(sec: number | undefined): string {
  if (typeof sec !== 'number' || !Number.isFinite(sec) || sec < 0) return '00:00';
  const s = Math.floor(sec);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Loads pre-built timecoded Listening transcript segments (from Desktop OTA, `src/server-data/exam-assets/`,
 * `public/`, or Worker R2) matching the requested question number(s) or active playback timestamp (`currentSec`).
 * Eliminates 8-9s MP3 download + ~15k audio-token upload latency when an exact transcript is already available!
 */
export async function loadExamTranscriptContext(
  exam: ExamPaper,
  targetQuestionNumbers: number[],
  activeAudioContext?: { currentSec?: number; durationSec?: number },
  opts?: ExamAssetReadOptions
): Promise<{ transcriptExcerpt: string; matchedSegmentCount: number }> {
  const relUrl = exam.transcriptSegmentsUrl;
  const safeRel = normalizeExamAssetRelPath(relUrl);
  if (!safeRel) return { transcriptExcerpt: '', matchedSegmentCount: 0 };

  const cacheKey = `${opts?.userId ? `u:${opts.userId}:` : ''}${safeRel}`;
  let parsed = transcriptJsonCache.get(cacheKey);
  if (!parsed) {
    const loaded = await readExamAssetText(relUrl, opts);
    if (!loaded) return { transcriptExcerpt: '', matchedSegmentCount: 0 };
    try {
      const raw = JSON.parse(loaded.text) as TimedTranscriptFile;
      if (raw && Array.isArray(raw.segments)) {
        parsed = raw;
        transcriptJsonCache.set(cacheKey, parsed);
      }
    } catch {
      return { transcriptExcerpt: '', matchedSegmentCount: 0 };
    }
  }
  const segments = parsed?.segments;
  if (!Array.isArray(segments) || segments.length === 0) {
    return { transcriptExcerpt: '', matchedSegmentCount: 0 };
  }

  const matched: TimedTranscriptSegment[] = [];
  const seenIdx = new Set<number>();

  // 1. Match by explicit question number(s)
  for (const qNum of targetQuestionNumbers.slice(0, 3)) {
    segments.forEach((seg, idx) => {
      if (seenIdx.has(idx)) return;
      const qs = typeof seg.qStart === 'number' ? seg.qStart : -1;
      const qe = typeof seg.qEnd === 'number' ? seg.qEnd : qs;
      if (qs > 0 && qNum >= qs && qNum <= qe) {
        seenIdx.add(idx);
        matched.push(seg);
      }
    });
  }

  // 2. Also match by active audio playback timestamp if student paused/asked at a specific timecode
  const curSec = activeAudioContext?.currentSec;
  if (typeof curSec === 'number' && Number.isFinite(curSec) && curSec > 0) {
    segments.forEach((seg, idx) => {
      if (seenIdx.has(idx)) return;
      const s0 = typeof seg.startSec === 'number' ? seg.startSec : -1;
      const s1 = typeof seg.endSec === 'number' ? seg.endSec : s0;
      if (s0 >= 0 && curSec >= s0 - 3 && curSec <= s1 + 3) {
        seenIdx.add(idx);
        matched.push(seg);
      }
    });
  }

  if (matched.length === 0) {
    return { transcriptExcerpt: '', matchedSegmentCount: 0 };
  }

  const formatted = matched.slice(0, 4).map((seg) => {
    const qRange =
      seg.qStart && seg.qEnd && seg.qEnd !== seg.qStart
        ? `Câu ${seg.qStart}–${seg.qEnd}`
        : seg.qStart
          ? `Câu ${seg.qStart}`
          : 'Đoạn nghe';
    const timeRange =
      typeof seg.startSec === 'number' && typeof seg.endSec === 'number'
        ? ` [${formatClockSec(seg.startSec)}–${formatClockSec(seg.endSec)}]`
        : '';
    return `${qRange}${timeRange}:\n${String(seg.text || '').trim()}`;
  });

  return {
    transcriptExcerpt: `[TRANSCRIPT BĂNG NGHE CHÍNH THỨC THEO MỐC GIỜ ĐÃ NẠP SẴN]:\n${formatted.join('\n\n')}`.slice(
      0,
      4500
    ),
    matchedSegmentCount: matched.length,
  };
}

/**
 * Reads a Part 1 / diagram exam image (from Desktop OTA, `src/server-data/exam-assets/`,
 * `public/`, or Worker R2) as base64 for Gemini Vision.
 */
export async function loadLocalExamImageBase64(
  relPath: string | undefined,
  opts?: ExamAssetReadOptions
): Promise<{ mimeType: string; data: string } | null> {
  const loaded = await readExamAssetBuffer(relPath, opts);
  if (!loaded) return null;
  try {
    const buf = loaded.buffer;
    if (buf.length === 0 || buf.length > 2_500_000) return null;
    const ext = path.extname(loaded.relPath).toLowerCase();
    const mimeType =
      ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    return { mimeType, data: buf.toString('base64') };
  } catch {
    return null;
  }
}

async function extractDriveFileIdFromUrl(url: string | undefined): Promise<string | null> {
  if (!url || !isExternalCopyrightedExamsEnabled()) return null;
  const m = String(url).match(/[?&]id=([A-Za-z0-9_-]+)/);
  if (!m) return null;
  const id = m[1];
  const { ALLOWED_DRIVE_MEDIA } = await import('./drive-media-allowlist.server.ts');
  return Object.hasOwn(ALLOWED_DRIVE_MEDIA, id) ? id : null;
}

/**
 * Finds the exact audio track URL matching a specific question number in split-track exams
 * (e.g., ETS 2026 "E26-T01-27" / "E26-T01-32-34", ETS 2019 "Test-01-Part-2-27", YBM Vol 3 "Test 01_Part02").
 */
export function pickAudioTrackForQuestion(
  exam: ExamPaper,
  questionNumber: number,
  activeAudioContext?: {
    segmentUrl?: string;
    trackTitle?: string;
    testIndex?: number;
    currentSec?: number;
    durationSec?: number;
  }
): { url: string; label: string; isExactQuestionClip: boolean; partHint?: number } | null {
  const rawTracks =
    exam.audioTracks && exam.audioTracks.length > 0
      ? exam.audioTracks
      : exam.audioUrl
        ? [{ id: 'main', title: 'Full Audio', url: exam.audioUrl }]
        : [];
  if (rawTracks.length === 0) return null;

  // Group by Test so multi-test books (ETS 2019, YBM Vol 3, ETS 2024) stay inside the student's active Test!
  const unifiedTests = groupTracksIntoUnifiedTests(rawTracks, 'Full Audio');
  const tIdx =
    typeof activeAudioContext?.testIndex === 'number' &&
    activeAudioContext.testIndex >= 0 &&
    activeAudioContext.testIndex < unifiedTests.length
      ? activeAudioContext.testIndex
      : 0;
  const activeTest = unifiedTests[tIdx] || unifiedTests[0];
  const segs = activeTest.segments;

  // 1. Exact per-question or per-group track match (ETS 2026 54 tracks, ETS 2019 162 tracks)
  if (segs.length >= 20) {
    for (const seg of segs) {
      // Match trailing question range like "(E26-T01-89-91)" or "Test-01-Part-4-89-91"
      const rangeMatch = seg.title.match(/[-_\s]0*(\d{1,3})\s*[-–]\s*0*(\d{1,3})\)?$/);
      if (rangeMatch) {
        const a = parseInt(rangeMatch[1], 10);
        const b = parseInt(rangeMatch[2], 10);
        if (questionNumber >= a && questionNumber <= b && b - a <= 5) {
          return { url: seg.url, label: seg.title, isExactQuestionClip: true };
        }
        continue;
      }
      // Match single question number at end like "(E26-T01-27)" or "Test-01-Part-2-27"
      const tailMatch = seg.title.match(/[-_\s]0*(\d{1,3})\)?$/);
      if (tailMatch) {
        const n = parseInt(tailMatch[1], 10);
        if (n === questionNumber) {
          return { url: seg.url, label: seg.title, isExactQuestionClip: true };
        }
      }
    }
  }

  // 2. Part-split tracks (e.g., YBM Vol 3: Test 01_Part01 .. Part04)
  if (segs.length === 4 && segs.every((s) => /part\s*0?[1-4]/i.test(s.title))) {
    const partNum =
      questionNumber <= 6 ? 1 : questionNumber <= 31 ? 2 : questionNumber <= 70 ? 3 : 4;
    const partSeg = segs.find((s) => new RegExp(`part\\s*0?${partNum}(?!\\d)`, 'i').test(s.title));
    if (partSeg) {
      return { url: partSeg.url, label: partSeg.title, isExactQuestionClip: false, partHint: partNum };
    }
  }

  // 3. If the student is actively playing a specific segment (e.g. IELTS Mindset clip), prefer that exact clip!
  if (activeAudioContext?.segmentUrl) {
    const matched = segs.find((s) => s.url === activeAudioContext.segmentUrl);
    if (matched) {
      return {
        url: matched.url,
        label: matched.title,
        isExactQuestionClip: segs.length > 1,
      };
    }
  }

  // 4. Single full-test MP3 (ETS 2024, ETS 2022, ETS 2021, ETS 2020, Hackers, Sinagong, YBM)
  return {
    url: segs[0].url,
    label: activeTest.label,
    isExactQuestionClip: false,
  };
}

/**
 * Estimates the playback ratio (0.0 .. 1.0) of a TOEIC Listening question inside a 45-min full track
 * or inside a single Part track when the student has not manually scrubbed the audio player yet.
 */
function estimateQuestionAudioRatio(questionNumber: number, partHint?: number): number {
  if (partHint === 1) return Math.min(0.95, Math.max(0.05, (questionNumber - 1) / 6));
  if (partHint === 2) return Math.min(0.95, Math.max(0.03, (questionNumber - 7) / 25));
  if (partHint === 3) return Math.min(0.95, Math.max(0.02, (questionNumber - 32) / 39));
  if (partHint === 4) return Math.min(0.95, Math.max(0.02, (questionNumber - 71) / 30));

  // Standard 45-min (2700s) TOEIC Listening pacing:
  // Part 1 (Q1-6): 1:35 -> 4:50 | Part 2 (Q7-31): 5:25 -> 14:30
  // Part 3 (Q32-70): 15:00 -> 29:30 | Part 4 (Q71-100): 30:00 -> 44:00
  let estSec = 100;
  if (questionNumber <= 6) {
    estSec = 95 + (questionNumber - 1) * 35;
  } else if (questionNumber <= 31) {
    estSec = 325 + (questionNumber - 7) * 21;
  } else if (questionNumber <= 70) {
    estSec = 900 + Math.floor((questionNumber - 32) / 3) * 66;
  } else {
    estSec = 1800 + Math.floor((questionNumber - 71) / 3) * 82;
  }
  return Math.min(0.96, Math.max(0.02, estSec / 2700));
}

function alignMp3FrameSync(buf: Buffer): Buffer {
  const limit = Math.min(buf.length - 1, 16_384);
  for (let i = 0; i < limit; i++) {
    if (buf[i] === 0xff && (buf[i + 1] & 0xe0) === 0xe0) {
      return buf.subarray(i);
    }
  }
  return buf;
}

/**
 * Fetches the exact Listening MP3 clip (or a clean MPEG-frame-aligned Byte-Range slice for 45-min files)
 * directly from allowlisted Google Drive media so Gemini ACTUALLY LISTENS to the exam audio!
 */
export async function loadExamAudioClipForGemini(params: {
  exam: ExamPaper;
  questionNumber: number;
  activeAudioContext?: {
    segmentUrl?: string;
    trackTitle?: string;
    testIndex?: number;
    currentSec?: number;
    durationSec?: number;
  };
  signal?: AbortSignal;
}): Promise<{ mimeType: string; data: string; label: string; isPartialSlice: boolean } | null> {
  const { exam, questionNumber, activeAudioContext, signal } = params;
  if (exam.skill !== 'listening' && !exam.audioUrl && !(exam.audioTracks && exam.audioTracks.length)) {
    return null;
  }

  const picked = pickAudioTrackForQuestion(exam, questionNumber, activeAudioContext);
  if (!picked) return null;
  const fileId = await extractDriveFileIdFromUrl(picked.url);
  if (!fileId) return null;

  const dlUrl = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`;

  // Check file size via HEAD (cached 6h) so we decide full-download vs clean byte-range slice
  let totalBytes = driveSizeCache.get(fileId) ?? 0;
  if (totalBytes <= 0) {
    try {
      const headRes = await fetch(dlUrl, {
        method: 'HEAD',
        headers: { 'User-Agent': DRIVE_UA },
        redirect: 'follow',
        signal: signal
          ? AbortSignal.any([signal, AbortSignal.timeout(4500)])
          : AbortSignal.timeout(4500),
      });
      if (headRes.ok) {
        totalBytes = Number(headRes.headers.get('content-length') || 0);
        if (totalBytes > 0) driveSizeCache.set(fileId, totalBytes);
      }
    } catch {
      // Fall through to bounded GET
    }
  }

  // Case A: Exact small clip (<= 5.8 MB — covers 100% of ETS 2026, ETS 2019, IELTS Mindset, YBM Part 1/2!)
  if (totalBytes > 0 && totalBytes <= MAX_INLINE_AUDIO_BYTES) {
    const cacheKey = `full:${fileId}`;
    const cached = audioClipCache.get(cacheKey);
    if (cached) {
      return { mimeType: cached.mimeType, data: cached.base64, label: cached.label, isPartialSlice: false };
    }
    try {
      const res = await fetch(dlUrl, {
        headers: { 'User-Agent': DRIVE_UA },
        redirect: 'follow',
        signal: signal
          ? AbortSignal.any([signal, AbortSignal.timeout(8000)])
          : AbortSignal.timeout(8000),
      });
      if (!res.ok) return null;
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (ct.includes('text/html')) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 1024 || buf.length > MAX_INLINE_AUDIO_BYTES + 200_000) return null;
      const base64 = buf.toString('base64');
      audioClipCache.set(cacheKey, {
        base64,
        mimeType: 'audio/mpeg',
        label: picked.label,
        bytes: buf.length,
      });
      return { mimeType: 'audio/mpeg', data: base64, label: picked.label, isPartialSlice: false };
    } catch {
      return null;
    }
  }

  // Case B: Large full-test MP3 (e.g., 42 MB ETS 2024 Test 01) -> clean HTTP 206 Byte-Range slice (~2.4 MB)
  if (totalBytes > MAX_INLINE_AUDIO_BYTES) {
    // Prefer exact playback position if student has started listening (> 5s); otherwise estimate by question #
    let centerRatio = estimateQuestionAudioRatio(questionNumber, picked.partHint);
    if (
      typeof activeAudioContext?.currentSec === 'number' &&
      activeAudioContext.currentSec > 5 &&
      typeof activeAudioContext?.durationSec === 'number' &&
      activeAudioContext.durationSec > 30
    ) {
      centerRatio = Math.min(
        0.98,
        Math.max(0.01, activeAudioContext.currentSec / activeAudioContext.durationSec)
      );
    }

    const halfWindow = Math.floor(RANGE_SLICE_BYTES / 2);
    const centerByte = Math.floor(centerRatio * totalBytes);
    const startByte = Math.max(0, centerByte - halfWindow);
    const endByte = Math.min(totalBytes - 1, startByte + RANGE_SLICE_BYTES - 1);
    const bucket = Math.floor(startByte / 400_000);
    const cacheKey = `slice:${fileId}:${bucket}`;

    const cached = audioClipCache.get(cacheKey);
    if (cached) {
      return { mimeType: cached.mimeType, data: cached.base64, label: cached.label, isPartialSlice: true };
    }

    try {
      const res = await fetch(dlUrl, {
        headers: {
          'User-Agent': DRIVE_UA,
          Range: `bytes=${startByte}-${endByte}`,
        },
        redirect: 'follow',
        signal: signal
          ? AbortSignal.any([signal, AbortSignal.timeout(8000)])
          : AbortSignal.timeout(8000),
      });
      if (!res.ok && res.status !== 206) return null;
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (ct.includes('text/html')) return null;
      const rawBuf = Buffer.from(await res.arrayBuffer());
      if (rawBuf.length < 4096) return null;
      const aligned = startByte > 0 ? alignMp3FrameSync(rawBuf) : rawBuf;
      const base64 = aligned.toString('base64');
      audioClipCache.set(cacheKey, {
        base64,
        mimeType: 'audio/mpeg',
        label: picked.label,
        bytes: aligned.length,
      });
      return { mimeType: 'audio/mpeg', data: base64, label: picked.label, isPartialSlice: true };
    } catch {
      return null;
    }
  }

  return null;
}

export interface ClientLearnerDbSnapshot {
  words?: Array<{
    word?: string;
    meaning?: string;
    type?: string;
    mastery?: number;
    category?: string;
    folderIds?: string[];
  }>;
  folders?: Array<{ id?: string; name?: string }>;
  savedExamIds?: string[];
  examHistory?: Array<{ examTitle?: string; scoreLabel?: string; completedAt?: string }>;
  examMistakes?: Array<{
    examTitle?: string;
    questionNumber?: number;
    explanationVi?: string;
    skillTags?: string[];
  }>;
  streakCount?: number;
  dailyGoal?: number;
}

/**
 * Loads the authenticated learner's FULL personal database context (Cloudflare D1 / Local DB
 * merged with live client snapshot): vocabulary, folders, mastery stats, exam history,
 * mistake notebook, and saved exams so the Teacher knows EVERYTHING about the student!
 */
export async function buildLearnerDatabaseBriefing(params: {
  userId: string;
  displayName: string;
  studentMessage?: string;
  clientSnapshot?: ClientLearnerDbSnapshot;
}): Promise<string> {
  const { userId, displayName, studentMessage = '', clientSnapshot } = params;

  const msgLower = studentMessage.toLowerCase();
  const wantsPersonalDb =
    /từ vựng|thư mục|folder|đã lưu|kho từ|ôn tập|mastery|từ mới|chưa thuộc|lịch sử|tiến độ|điểm số|lỗi sai|sổ tay|lộ trình|chuỗi|streak|của tôi|kệ đề|hồ sơ/i.test(
      msgLower
    );

  // Fast-path BEFORE touching D1: if the student did NOT ask about personal DB, return a lightweight
  // 1-line summary in 0ms without pulling ~900KB `user_progress` JSON from Cloudflare D1!
  if (!wantsPersonalDb) {
    if (clientSnapshot) {
      const snapWords = Array.isArray(clientSnapshot.words) ? clientSnapshot.words : [];
      const snapStreak = typeof clientSnapshot.streakCount === 'number' ? clientSnapshot.streakCount : 0;
      const snapSaved = Array.isArray(clientSnapshot.savedExamIds) ? clientSnapshot.savedExamIds.length : 0;
      const snapHistory = Array.isArray(clientSnapshot.examHistory) ? clientSnapshot.examHistory.length : 0;
      return `Học viên: ${displayName} | Chuỗi học: ${snapStreak} ngày | Kho từ: ${snapWords.length} từ | Đề đã lưu: ${snapSaved} | Lịch sử thi: ${snapHistory} lượt.`;
    }
    return `Học viên: ${displayName}.`;
  }

  let dbObj: Record<string, unknown> | null = null;
  const cachedEntry = userDbCache.get(userId);
  if (cachedEntry !== undefined) {
    dbObj = cachedEntry.data;
  } else {
    try {
      const rec = await dbGetUserProgress(userId);
      if (rec?.payloadJson) {
        dbObj = JSON.parse(rec.payloadJson) as Record<string, unknown>;
      } else {
        dbObj = null;
      }
      userDbCache.set(userId, { data: dbObj });
    } catch {
      dbObj = null;
    }
  }

  const rawWords =
    (Array.isArray(clientSnapshot?.words) && clientSnapshot.words.length > 0
      ? clientSnapshot.words
      : Array.isArray(dbObj?.words)
        ? (dbObj.words as ClientLearnerDbSnapshot['words'])
        : []) || [];

  const rawFolders =
    (Array.isArray(clientSnapshot?.folders) && clientSnapshot.folders.length > 0
      ? clientSnapshot.folders
      : Array.isArray(dbObj?.folders)
        ? (dbObj.folders as ClientLearnerDbSnapshot['folders'])
        : []) || [];

  const rawHistory =
    (Array.isArray(clientSnapshot?.examHistory) && clientSnapshot.examHistory.length > 0
      ? clientSnapshot.examHistory
      : Array.isArray(dbObj?.examHistory)
        ? (dbObj.examHistory as ClientLearnerDbSnapshot['examHistory'])
        : []) || [];

  const rawMistakes =
    (Array.isArray(clientSnapshot?.examMistakes) && clientSnapshot.examMistakes.length > 0
      ? clientSnapshot.examMistakes
      : Array.isArray(dbObj?.examMistakes)
        ? (dbObj.examMistakes as ClientLearnerDbSnapshot['examMistakes'])
        : []) || [];

  const rawSavedExams =
    (Array.isArray(clientSnapshot?.savedExamIds) && clientSnapshot.savedExamIds.length > 0
      ? clientSnapshot.savedExamIds
      : Array.isArray(dbObj?.savedExamIds)
        ? (dbObj.savedExamIds as string[])
        : []) || [];

  const streakCount =
    typeof clientSnapshot?.streakCount === 'number'
      ? clientSnapshot.streakCount
      : typeof (dbObj?.streak as { count?: number } | undefined)?.count === 'number'
        ? ((dbObj?.streak as { count: number }).count)
        : 0;

  const masteredCount = rawWords.filter((w) => (Number(w?.mastery) || 0) >= 3).length;
  const learningCount = rawWords.filter((w) => {
    const m = Number(w?.mastery) || 0;
    return m >= 1 && m <= 2;
  }).length;
  const newCount = Math.max(0, rawWords.length - masteredCount - learningCount);

  const lines: string[] = [
    `Học viên: ${displayName} | Chuỗi học: ${streakCount} ngày | Kho từ: ${rawWords.length} từ (${masteredCount} thuộc, ${learningCount} đang ôn, ${newCount} mới) | Đề đã lưu: ${rawSavedExams.length} | Lịch sử thi: ${rawHistory.length} lượt.`,
  ];

  if (rawSavedExams.length > 0) {
    const libraryTotal = isExternalCopyrightedExamsEnabled()
      ? LOCAL_EXAM_CATALOG_MANIFEST.totalExams
      : AI_GENERATED_EXAM_SPECS.length;
    lines.push(`Kệ đề "Của tôi": ${rawSavedExams.slice(0, 12).join(', ')} (Tổng thư viện: ${libraryTotal} bộ đề).`);
  }

  // Folder breakdown + auto-expand any folder mentioned by the student!
  const folderMap = new Map<string, string>();
  for (const f of rawFolders) {
    if (f?.id && f?.name) folderMap.set(String(f.id), String(f.name));
  }

  if (rawFolders.length > 0) {
    const folderSummaries = rawFolders.slice(0, 15).map((f) => {
      const fWords = rawWords.filter((w) => Array.isArray(w?.folderIds) && f?.id && w.folderIds.includes(f.id));
      const preview = fWords
        .slice(0, 6)
        .map((w) => `${w.word} (${w.meaning})`)
        .join(', ');
      return `• Thư mục "${f.name}" (${fWords.length} từ)${preview ? `: ${preview}${fWords.length > 6 ? '...' : ''}` : ''}`;
    });
    lines.push(`Danh sách thư mục từ vựng:\n${folderSummaries.join('\n')}`);

    // If student explicitly mentions a folder name, include words in that folder (up to 60)
    for (const f of rawFolders) {
      if (f?.name && f.name.length >= 2 && msgLower.includes(f.name.toLowerCase())) {
        const fWords = rawWords.filter((w) => Array.isArray(w?.folderIds) && f.id && w.folderIds.includes(f.id));
        if (fWords.length > 0) {
          lines.push(
            `Chi tiết thư mục "${f.name}": ${fWords
              .slice(0, 60)
              .map((w) => `${w.word}=${w.meaning}[m:${w.mastery ?? 0}]`)
              .join('; ')}`
          );
        }
      }
    }
  }

  if (rawWords.length > 0) {
    const matchedWords = rawWords.filter((w) => {
      const wd = String(w?.word || '').toLowerCase();
      return wd.length >= 3 && msgLower.includes(wd);
    });
    if (matchedWords.length > 0) {
      lines.push(
        `Từ trong kho trùng câu hỏi: ${matchedWords
          .slice(0, 10)
          .map((w) => `${w.word} (${w.meaning}, m:${w.mastery ?? 0}/3)`)
          .join('; ')}`
      );
    }
    const sampleVocab = rawWords
      .slice(0, 35)
      .map((w) => `${w.word}: ${w.meaning}`)
      .join(' | ');
    lines.push(`Từ vựng tiêu biểu (${Math.min(35, rawWords.length)}/${rawWords.length}): ${sampleVocab}`);
  }

  if (rawHistory.length > 0) {
    const hist = rawHistory
      .slice(0, 6)
      .map((h) => `${h.examTitle || 'Đề'} (${h.scoreLabel || '?'})`)
      .join(' | ');
    lines.push(`Lịch sử luyện đề: ${hist}`);
  }

  if (rawMistakes.length > 0) {
    const mList = rawMistakes
      .slice(0, 6)
      .map((m) => `Câu #${m.questionNumber} ${m.examTitle || ''}: ${(m.explanationVi || '').slice(0, 80)}`)
      .join(' | ');
    lines.push(`Sổ tay lỗi sai (${rawMistakes.length} lỗi): ${mList}`);
  }

  return lines.join('\n').slice(0, 2600);
}
