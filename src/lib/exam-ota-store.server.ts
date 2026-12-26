import fs from 'node:fs';
import path from 'node:path';
import type { AiExamTargetLevel, ExamPaper, ExamQuestion, ExamSkill, ExamTrack } from '../types/exam.ts';
import { AI_EXAM_LEVEL_MAP } from './ai-exam-levels.ts';
import type { AiGeneratedExamSpec } from './ai-generated-exams.ts';
import {
  GITHUB_RELEASES_DOWNLOAD_PREFIX,
  GITHUB_RELEASES_LATEST_DOWNLOAD_URL,
  OTA_EXAM_CATALOG_BASE_URL,
} from './app-config.ts';
import { compareCatalogVersions, LOCAL_EXAM_CATALOG_MANIFEST } from './exam-catalog-version.ts';

export interface OtaExamPackManifest {
  catalogVersion: string;
  updatedAt: string;
  highlights?: string[];
  exams: AiGeneratedExamSpec[];
  /** Compact or object answer keys keyed by examId */
  answerKeys?: Record<string, Record<string, string> | string>;
  /** Optional relative asset paths to pre-download locally (tex, covers, part 1 photos, transcripts) */
  assets?: string[];
}

export const OTA_RELEASE_BASE_URL = OTA_EXAM_CATALOG_BASE_URL;

export const ALLOWED_OTA_REMOTE_PREFIXES = [
  GITHUB_RELEASES_DOWNLOAD_PREFIX,
  'https://objects.githubusercontent.com/',
  'https://release-assets.githubusercontent.com/',
];

const SAFE_REL_PATH_RE = /^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,180}$/;

export function getOtaPacksDir(): string {
  const baseDir = (process.env.WORDNEST_DATA_DIR || '').trim() || path.join(process.cwd(), 'data');
  return path.join(baseDir, 'exam-packs');
}

export function getOtaCatalogJsonPath(): string {
  return path.join(getOtaPacksDir(), 'ota-catalog.json');
}

export function getOtaFilesDir(): string {
  return path.join(getOtaPacksDir(), 'files');
}

/**
 * Validates and normalizes a relative asset path (e.g. "exams-latex/toeic-ai-450-t2-lc.tex")
 * preventing directory traversal or absolute path injection.
 */
export function sanitizeOtaRelPath(input: string): string | null {
  const cleaned = String(input || '')
    .trim()
    .replace(/^\/+/, '')
    .replace(/\\/g, '/');
  if (!cleaned || cleaned.includes('..') || cleaned.includes('//') || !SAFE_REL_PATH_RE.test(cleaned)) {
    return null;
  }
  return cleaned;
}

export function resolveOtaLocalFilePath(relOrUrl: string): string | null {
  let candidate = String(relOrUrl || '').trim();
  if (!candidate) return null;
  if (candidate.startsWith('/api/exam-pack-asset')) {
    try {
      const parsed = new URL(candidate, 'http://localhost');
      candidate = parsed.searchParams.get('path') || '';
    } catch {
      return null;
    }
  }
  const safeRel = sanitizeOtaRelPath(candidate);
  if (!safeRel) return null;
  const root = path.resolve(getOtaFilesDir());
  const full = path.resolve(root, safeRel);
  if (!full.startsWith(root + path.sep)) return null;
  return full;
}

export function toOtaAssetUrl(relPath: string): string {
  const safe = sanitizeOtaRelPath(relPath);
  if (!safe) return relPath;
  return `/api/exam-pack-asset?path=${encodeURIComponent(safe)}`;
}

export function getRemoteReleaseAssetUrl(relPath: string): string | null {
  const safe = sanitizeOtaRelPath(relPath);
  if (!safe) return null;
  // GitHub Release assets are flat filenames; we map "/" -> "__" when uploaded to exam-catalog-latest
  const flatName = safe.replace(/\//g, '__');
  return `${OTA_RELEASE_BASE_URL}/${encodeURIComponent(flatName)}`;
}

let cachedPack: { mtimeMs: number; pack: OtaExamPackManifest | null } | null = null;

export function invalidateOtaPackCache(): void {
  cachedPack = null;
}

export function readInstalledOtaPack(): OtaExamPackManifest | null {
  const catalogPath = getOtaCatalogJsonPath();
  try {
    if (!fs.existsSync(/*turbopackIgnore: true*/ catalogPath)) {
      cachedPack = null;
      return null;
    }
    const stat = fs.statSync(/*turbopackIgnore: true*/ catalogPath);
    if (cachedPack && cachedPack.mtimeMs === stat.mtimeMs) {
      return cachedPack.pack;
    }
    const raw = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ catalogPath, 'utf8'));
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.exams)) {
      return null;
    }
    const pack: OtaExamPackManifest = {
      catalogVersion: String(raw.catalogVersion || '').trim(),
      updatedAt: String(raw.updatedAt || '').trim(),
      highlights: Array.isArray(raw.highlights) ? raw.highlights.map(String).slice(0, 6) : [],
      exams: raw.exams as AiGeneratedExamSpec[],
      answerKeys: raw.answerKeys && typeof raw.answerKeys === 'object' ? raw.answerKeys : {},
      assets: Array.isArray(raw.assets) ? raw.assets.map(String) : [],
    };
    cachedPack = { mtimeMs: stat.mtimeMs, pack };
    return pack;
  } catch {
    return null;
  }
}

export function getEffectiveLocalCatalogVersion(): string {
  const ota = readInstalledOtaPack();
  if (
    ota?.catalogVersion &&
    compareCatalogVersions(ota.catalogVersion, LOCAL_EXAM_CATALOG_MANIFEST.catalogVersion) > 0
  ) {
    return ota.catalogVersion;
  }
  return LOCAL_EXAM_CATALOG_MANIFEST.catalogVersion;
}

function normalizeAnswerMap(
  startNum: number,
  raw: Record<string, string> | string | undefined
): Record<number, string> {
  const out: Record<number, string> = {};
  if (!raw) return out;
  if (typeof raw === 'string') {
    const clean = raw.trim().toUpperCase();
    for (let i = 0; i < clean.length; i++) {
      out[startNum + i] = clean[i];
    }
    return out;
  }
  for (const [k, v] of Object.entries(raw)) {
    const n = Number(k);
    if (Number.isFinite(n) && typeof v === 'string' && v.trim()) {
      out[n] = v.trim().toUpperCase();
    }
  }
  return out;
}

function buildOtaQuestions(
  examId: string,
  qSpec: { startNum: number; count: number; track: ExamTrack; skill: ExamSkill },
  answerMap: Record<number, string>
): ExamQuestion[] {
  const out: ExamQuestion[] = [];
  for (let i = 0; i < qSpec.count; i++) {
    const num = qSpec.startNum + i;
    const isPart2 = qSpec.track === 'toeic_lr' && qSpec.skill === 'listening' && num >= 7 && num <= 31;
    const partLabel =
      qSpec.track === 'toeic_lr'
        ? qSpec.skill === 'listening'
          ? num <= 6
            ? 'Part 1 · Photographs'
            : num <= 31
              ? 'Part 2 · Question-Response'
              : num <= 70
                ? 'Part 3 · Conversations'
                : 'Part 4 · Talks'
          : num <= 130
            ? 'Part 5 · Incomplete Sentences'
            : num <= 146
              ? 'Part 6 · Text Completion'
              : 'Part 7 · Reading Comprehension'
        : qSpec.skill === 'listening'
          ? 'IELTS Listening'
          : 'IELTS Reading';

    const officialKey = answerMap[num] || '';
    out.push({
      id: `${examId}_q${num}`,
      number: num,
      partLabel,
      type: 'mcq',
      prompt: `Câu ${num} (Xem trực tiếp trên đề thi & hỏi Cô My bất kỳ lúc nào)`,
      options: isPart2
        ? [
            { id: 'A', label: 'A', text: '(A)' },
            { id: 'B', label: 'B', text: '(B)' },
            { id: 'C', label: 'C', text: '(C)' },
          ]
        : [
            { id: 'A', label: 'A', text: '(A)' },
            { id: 'B', label: 'B', text: '(B)' },
            { id: 'C', label: 'C', text: '(C)' },
            { id: 'D', label: 'D', text: '(D)' },
          ],
      correctAnswer: officialKey,
      hasAnswerKey: Boolean(officialKey),
      skillTags: [qSpec.track, qSpec.skill],
      socraticHintVi: 'Em xem kỹ từ khóa trong câu hỏi và đối chiếu với ngữ cảnh trong đề nhé.',
      explanationVi: officialKey
        ? `Đáp án chính thức của câu ${num} là (${officialKey}). Bấm Hỏi Cô My để xem giải thích chi tiết từng phương án & từ bẫy nhé!`
        : `Bấm Hỏi Cô My để được hướng dẫn chi tiết câu ${num} nhé!`,
    });
  }
  return out;
}

function rewriteToOtaUrlIfPresent(url: string | undefined): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('/api/')) {
    return url;
  }
  const safe = sanitizeOtaRelPath(url);
  if (!safe) return url;
  // If bundled in public/, return as-is; otherwise route through /api/exam-pack-asset
  const publicPath = path.join(process.cwd(), 'public', safe);
  if (fs.existsSync(/*turbopackIgnore: true*/ publicPath)) {
    return '/' + safe;
  }
  return toOtaAssetUrl(safe);
}

export function buildInstalledOtaExamPapers(): ExamPaper[] {
  const pack = readInstalledOtaPack();
  if (!pack || pack.exams.length === 0) return [];

  const result: ExamPaper[] = [];
  for (const spec of pack.exams) {
    if (!spec || typeof spec.id !== 'string' || !spec.qSpec) continue;
    const levelMeta = AI_EXAM_LEVEL_MAP[spec.targetLevel as AiExamTargetLevel];
    const answerMap = normalizeAnswerMap(spec.qSpec.startNum, pack.answerKeys?.[spec.id]);
    const hasOfficialKeys = Object.keys(answerMap).length > 0;
    result.push({
      id: spec.id,
      track: spec.track,
      skill: spec.skill,
      sourceGroup: 'WordNest AI',
      examOrigin: 'ai_generated',
      targetLevel: spec.targetLevel,
      bookGroup: spec.bookGroup,
      testNumber: spec.testNumber,
      isLibraryDriveExam: true,
      isCustomPdf: false,
      title: spec.title,
      subtitle: spec.subtitle,
      badge: spec.badge,
      durationMin: spec.durationMin,
      levelLabel: levelMeta ? levelMeta.label : `Level ${spec.targetLevel}`,
      description:
        spec.description + (hasOfficialKeys ? '' : ' (Đang chờ nạp đáp án chính thức)'),
      pdfUrl: rewriteToOtaUrlIfPresent(spec.pdfUrl),
      coverImageUrl: rewriteToOtaUrlIfPresent(spec.coverImageUrl),
      audioUrl: rewriteToOtaUrlIfPresent(spec.audioUrl),
      audioTracks: spec.audioTracks?.map((t) => ({
        ...t,
        url: rewriteToOtaUrlIfPresent(t.url) || t.url,
      })),
      latexUrl: rewriteToOtaUrlIfPresent(spec.latexUrl),
      transcriptSegmentsUrl: rewriteToOtaUrlIfPresent(spec.transcriptSegmentsUrl),
      passages: [],
      questions: buildOtaQuestions(spec.id, spec.qSpec, answerMap),
      vocabHighlights: [],
    });
  }
  return result;
}

export function getOtaExamById(examId: string): ExamPaper | undefined {
  return buildInstalledOtaExamPapers().find((e) => e.id === examId);
}

export function mergeWithOtaExams(bundledExams: ExamPaper[]): ExamPaper[] {
  const otaExams = buildInstalledOtaExamPapers();
  if (otaExams.length === 0) return bundledExams;
  const otaById = new Map(otaExams.map((e) => [e.id, e]));
  const merged = bundledExams.map((e) => otaById.get(e.id) || e);
  const bundledIds = new Set(bundledExams.map((e) => e.id));
  for (const e of otaExams) {
    if (!bundledIds.has(e.id)) {
      merged.push(e);
    }
  }
  return merged;
}

/**
 * Downloads the latest OTA exam pack (`ota-catalog.json` + lightweight assets: .tex, .jpg, .json)
 * from `WORDNEST-releases/releases/download/exam-catalog-latest` into local `exam-packs/` storage.
 * Audio MP3s are streamed on-demand with Range 206 via `/api/exam-pack-asset` so OTA sync stays < 1MB and completes in ~2-3s.
 */
export async function syncOtaExamPackFromRemote(
  signal?: AbortSignal
): Promise<{
  ok: boolean;
  catalogVersion: string;
  syncedExamCount: number;
  downloadedFiles: number;
  error?: string;
}> {
  const catalogUrls = [
    `${OTA_RELEASE_BASE_URL}/ota-catalog.json`,
    `${GITHUB_RELEASES_LATEST_DOWNLOAD_URL}/ota-catalog.json`,
  ];

  let pack: OtaExamPackManifest | null = null;
  for (const url of catalogUrls) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'WordNest-ExamOTA/2.14', Accept: 'application/json' },
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(10_000)]) : AbortSignal.timeout(10_000),
        cache: 'no-store',
      });
      if (res.ok) {
        const parsed = (await res.json().catch(() => null)) as OtaExamPackManifest | null;
        if (parsed && typeof parsed.catalogVersion === 'string' && Array.isArray(parsed.exams)) {
          pack = parsed;
          break;
        }
      }
    } catch {
      // try next URL
    }
  }

  if (!pack) {
    return {
      ok: false,
      catalogVersion: getEffectiveLocalCatalogVersion(),
      syncedExamCount: 0,
      downloadedFiles: 0,
      error: 'Không tìm thấy gói đề OTA (ota-catalog.json) trên máy chủ phát hành.',
    };
  }

  // Collect all lightweight assets (exclude heavy .mp3 which streams on-demand with Range 206)
  const relSet = new Set<string>();
  for (const a of pack.assets || []) {
    const safe = sanitizeOtaRelPath(a);
    if (safe && !safe.toLowerCase().endsWith('.mp3')) relSet.add(safe);
  }
  for (const ex of pack.exams) {
    for (const u of [ex.latexUrl, ex.coverImageUrl, ex.transcriptSegmentsUrl]) {
      if (u && !u.startsWith('http')) {
        const safe = sanitizeOtaRelPath(u);
        if (safe && !safe.toLowerCase().endsWith('.mp3')) relSet.add(safe);
      }
    }
  }

  const filesDir = getOtaFilesDir();
  fs.mkdirSync(filesDir, { recursive: true, mode: 0o700 });

  let downloadedFiles = 0;
  const relList = Array.from(relSet);
  const CONCURRENCY = 5;
  let cursor = 0;

  async function worker() {
    while (cursor < relList.length) {
      const idx = cursor++;
      const rel = relList[idx];
      const dst = resolveOtaLocalFilePath(rel);
      if (!dst) continue;
      // Skip if already bundled in public/
      const publicFile = path.join(process.cwd(), 'public', rel);
      if (fs.existsSync(/*turbopackIgnore: true*/ publicFile)) continue;

      const remoteUrl = getRemoteReleaseAssetUrl(rel);
      if (!remoteUrl) continue;
      try {
        const res = await fetch(remoteUrl, {
          headers: { 'User-Agent': 'WordNest-ExamOTA/2.14' },
          signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15_000)]) : AbortSignal.timeout(15_000),
          cache: 'no-store',
        });
        if (!res.ok) continue;
        const buf = Buffer.from(await res.arrayBuffer());
        fs.mkdirSync(path.dirname(dst), { recursive: true, mode: 0o700 });
        const tmp = `${dst}.tmp-${process.pid}-${Date.now()}`;
        fs.writeFileSync(tmp, buf, { mode: 0o600 });
        fs.renameSync(tmp, dst);
        downloadedFiles++;

        // If this is a .tex file, also discover any \includegraphics{/exam-images/...} referenced inside it
        if (rel.endsWith('.tex')) {
          const texStr = buf.toString('utf8');
          const imgRe = /\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}/g;
          let m: RegExpExecArray | null;
          while ((m = imgRe.exec(texStr)) !== null) {
            const imgRel = sanitizeOtaRelPath(m[1]);
            if (imgRel && !relSet.has(imgRel)) {
              relSet.add(imgRel);
              relList.push(imgRel);
            }
          }
        }
      } catch {
        // non-fatal per-asset error
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, Math.max(1, relList.length)) }, () => worker()));

  // Persist ota-catalog.json atomically
  const catalogPath = getOtaCatalogJsonPath();
  fs.mkdirSync(path.dirname(catalogPath), { recursive: true, mode: 0o700 });
  const tmpCatalog = `${catalogPath}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmpCatalog, JSON.stringify(pack, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpCatalog, catalogPath);
  invalidateOtaPackCache();

  return {
    ok: true,
    catalogVersion: pack.catalogVersion,
    syncedExamCount: pack.exams.length,
    downloadedFiles,
  };
}
