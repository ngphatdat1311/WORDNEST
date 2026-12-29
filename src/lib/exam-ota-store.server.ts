import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { AiExamTargetLevel, ExamPaper, ExamQuestion, ExamSkill, ExamTrack } from '../types/exam.ts';
import { AI_EXAM_LEVEL_MAP } from './ai-exam-levels.ts';
import {
  FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS,
  type AiGeneratedExamSpec,
} from './ai-generated-exams-meta.ts';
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
  /** Optional relative asset paths to pre-download locally (tex, covers, part 1 photos, transcripts) */
  assets?: string[];
  /** Optional SHA-256 hex checksums keyed by relative asset path for tamper protection */
  assetChecksums?: Record<string, string>;
}

export const OTA_RELEASE_BASE_URL = OTA_EXAM_CATALOG_BASE_URL;

export const ALLOWED_OTA_REMOTE_PREFIXES = [
  GITHUB_RELEASES_DOWNLOAD_PREFIX,
  'https://objects.githubusercontent.com/',
  'https://release-assets.githubusercontent.com/',
];

const SAFE_REL_PATH_RE = /^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,180}$/;

function getRuntimeBaseDir(): string {
  const configured = (process.env.WORDNEST_DATA_DIR || '').trim();
  if (configured) return configured;
  return path.resolve(process.cwd(), 'data');
}

/**
 * Resolves the root directory containing S2 per-user partitions (`users/<uidHash>/`).
 * Desktop Electron passes `WORDNEST_DATA_DIR=<userData>/auth-data` alongside
 * `WORDNEST_USER_DATA_DIR=<userData>`, while S2 partitions live at `<userData>/users/<uidHash>/`.
 */
function getOtaPartitionRootDir(): string {
  const explicitUserDataDir = (process.env.WORDNEST_USER_DATA_DIR || '').trim();
  if (explicitUserDataDir) return path.resolve(explicitUserDataDir);
  const configured = (process.env.WORDNEST_DATA_DIR || '').trim();
  if (configured) {
    const resolved = path.resolve(configured);
    return path.basename(resolved) === 'auth-data' ? path.dirname(resolved) : resolved;
  }
  return path.resolve(process.cwd(), 'data');
}

/**
 * Deterministic full 64-char SHA-256 hash of userId for per-user Desktop partition isolation
 * (`users/<uidHash>/exam-packs/`, strictly aligned with S2 `deriveUserPartitionHash` & `deriveClientUidHash`).
 */
export function hashOtaUserId(userId: string): string {
  return crypto.createHash('sha256').update(String(userId || '').trim(), 'utf8').digest('hex');
}

export function getOtaPacksDir(userId?: string | null): string {
  const cleanUid = typeof userId === 'string' ? userId.trim() : '';
  if (cleanUid) {
    return path.join(getOtaPartitionRootDir(), 'users', hashOtaUserId(cleanUid), 'exam-packs');
  }
  return path.join(getRuntimeBaseDir(), 'exam-packs');
}

export function getOtaCatalogJsonPath(userId?: string | null): string {
  return path.join(getOtaPacksDir(userId), 'ota-catalog.json');
}

export function getOtaFilesDir(userId?: string | null): string {
  return path.join(getOtaPacksDir(userId), 'files');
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

export function resolveOtaLocalFilePath(
  relOrUrl: string,
  userId?: string | null
): string | null {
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
  const root = path.resolve(getOtaFilesDir(userId));
  const full = path.resolve(root, safeRel);
  if (!full.startsWith(root + path.sep)) return null;
  return full;
}

/**
 * Resolves a paid exam asset inside `src/server-data/exam-assets/` without triggering
 * `@vercel/nft` static glob tracing across `public/` or `src/server-data/`.
 */
export function resolveServerDataAssetFilePath(relOrUrl: string): string | null {
  const safeRel = sanitizeOtaRelPath(relOrUrl);
  if (!safeRel) return null;
  const parts = ['src', 'server-data', 'exam-assets'];
  const root = path.resolve(/*turbopackIgnore: true*/ process.cwd(), ...parts);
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

/**
 * Purges a user's downloaded paid offline exam packs (`users/<uidHash>/exam-packs/`).
 * Called on logout, account switch, or subscription downgrade (`D3` / `F12`).
 */
export function purgeUserOtaPacks(userId: string): { ok: boolean; purgedDir: string } {
  const dir = getOtaPacksDir(userId);
  try {
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
    invalidateOtaPackCache(userId);
    return { ok: true, purgedDir: dir };
  } catch {
    return { ok: false, purgedDir: dir };
  }
}

const cachedPacks = new Map<string, { mtimeMs: number; pack: OtaExamPackManifest | null }>();

export function invalidateOtaPackCache(userId?: string | null): void {
  if (userId === undefined) {
    cachedPacks.clear();
  } else {
    cachedPacks.delete(getOtaCatalogJsonPath(userId));
  }
}

export function readInstalledOtaPack(userId?: string | null): OtaExamPackManifest | null {
  const catalogPath = getOtaCatalogJsonPath(userId);
  try {
    if (!fs.existsSync(catalogPath)) {
      cachedPacks.delete(catalogPath);
      return null;
    }
    const stat = fs.statSync(catalogPath);
    const cached = cachedPacks.get(catalogPath);
    if (cached && cached.mtimeMs === stat.mtimeMs) {
      return cached.pack;
    }
    const raw = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.exams)) {
      return null;
    }
    // Never retain or expose `answerKeys` in OTA manifests (MR-03)
    const pack: OtaExamPackManifest = {
      catalogVersion: String(raw.catalogVersion || '').trim(),
      updatedAt: String(raw.updatedAt || '').trim(),
      highlights: Array.isArray(raw.highlights) ? raw.highlights.map(String).slice(0, 6) : [],
      exams: raw.exams as AiGeneratedExamSpec[],
      assets: Array.isArray(raw.assets) ? raw.assets.map(String) : [],
    };
    cachedPacks.set(catalogPath, { mtimeMs: stat.mtimeMs, pack });
    return pack;
  } catch {
    return null;
  }
}

export function getEffectiveLocalCatalogVersion(userId?: string | null): string {
  const ota = readInstalledOtaPack(userId);
  if (
    ota?.catalogVersion &&
    compareCatalogVersions(ota.catalogVersion, LOCAL_EXAM_CATALOG_MANIFEST.catalogVersion) > 0
  ) {
    return ota.catalogVersion;
  }
  return LOCAL_EXAM_CATALOG_MANIFEST.catalogVersion;
}

function buildOtaQuestionsMeta(
  examId: string,
  qSpec: { startNum: number; count: number; track: ExamTrack; skill: ExamSkill }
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

    // ZERO answer keys in OTA exam papers — server-side grading only (MR-02 / MR-03)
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
      correctAnswer: '',
      hasAnswerKey: false,
      skillTags: [qSpec.track, qSpec.skill],
      socraticHintVi: 'Em xem kỹ từ khóa trong câu hỏi và đối chiếu với ngữ cảnh trong đề nhé.',
      explanationVi: `Bấm Hỏi Cô My để được hướng dẫn chi tiết câu ${num} nhé!`,
    });
  }
  return out;
}

function rewriteToOtaAssetUrl(url: string | undefined, examId: string): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('/api/')) {
    return url;
  }
  const safe = sanitizeOtaRelPath(url);
  if (!safe) return url;
  if (safe.startsWith('exam-covers/') || FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS.has(examId)) {
    return '/' + safe;
  }
  return toOtaAssetUrl(safe);
}

export function buildInstalledOtaExamPapers(userId?: string | null): ExamPaper[] {
  const pack = readInstalledOtaPack(userId);
  if (!pack || pack.exams.length === 0) return [];

  const result: ExamPaper[] = [];
  for (const spec of pack.exams) {
    if (!spec || typeof spec.id !== 'string' || !spec.qSpec) continue;
    const levelMeta = AI_EXAM_LEVEL_MAP[spec.targetLevel as AiExamTargetLevel];
    result.push({
      id: spec.id,
      track: spec.track,
      skill: spec.skill,
      sourceGroup: 'WordNest',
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
      description: spec.description,
      pdfUrl: rewriteToOtaAssetUrl(spec.pdfUrl, spec.id),
      coverImageUrl: rewriteToOtaAssetUrl(spec.coverImageUrl, spec.id),
      audioUrl: rewriteToOtaAssetUrl(spec.audioUrl, spec.id),
      audioTracks: spec.audioTracks?.map((t) => ({
        ...t,
        url: rewriteToOtaAssetUrl(t.url, spec.id) || t.url,
      })),
      latexUrl: rewriteToOtaAssetUrl(spec.latexUrl, spec.id),
      transcriptSegmentsUrl: rewriteToOtaAssetUrl(spec.transcriptSegmentsUrl, spec.id),
      passages: [],
      questions: buildOtaQuestionsMeta(spec.id, spec.qSpec),
      vocabHighlights: [],
    });
  }
  return result;
}

export function getOtaExamById(examId: string, userId?: string | null): ExamPaper | undefined {
  return buildInstalledOtaExamPapers(userId).find((e) => e.id === examId);
}

export function mergeWithOtaExams(bundledExams: ExamPaper[], userId?: string | null): ExamPaper[] {
  const otaExams = buildInstalledOtaExamPapers(userId);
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

function writeAtomicallyPrivate(dst: string, data: Buffer | string): void {
  fs.mkdirSync(path.dirname(dst), { recursive: true, mode: 0o700 });
  const tmp = `${dst}.tmp-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  fs.writeFileSync(tmp, data, { mode: 0o600 });
  fs.renameSync(tmp, dst);
}

/**
 * Authenticated Desktop learner OTA sync via Cloudflare Worker Private R2 (`D3` / `MR-28`).
 * Downloads ONLY Worker-authorized entitled assets into per-user `users/<uidHash>/exam-packs/`
 * and strips any `answerKeys` field defensively.
 */
export async function syncOtaExamPackFromWorker(options: {
  workerUrl: string;
  bearerToken: string;
  userId: string;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
}): Promise<{
  ok: boolean;
  catalogVersion: string;
  syncedExamCount: number;
  downloadedFiles: number;
  error?: string;
}> {
  const fetchFn = options.fetchImpl ?? globalThis.fetch;
  const baseUrl = options.workerUrl.trim().replace(/\/+$/, '');
  const headers: Record<string, string> = {
    Authorization: `Bearer ${options.bearerToken}`,
    Accept: 'application/json',
    'User-Agent': 'WordNest-DesktopOTA/3.2',
  };

  let manifest: OtaExamPackManifest | null = null;
  try {
    const res = await fetchFn(`${baseUrl}/public/ota/manifest`, {
      method: 'GET',
      headers,
      cache: 'no-store',
      signal: options.signal,
    });
    if (!res.ok) {
      return {
        ok: false,
        catalogVersion: getEffectiveLocalCatalogVersion(options.userId),
        syncedExamCount: 0,
        downloadedFiles: 0,
        error:
          res.status === 403
            ? 'Tài khoản hiện tại không có quyền tải gói đề trả phí.'
            : `Không thể tải danh mục đề từ máy chủ (${res.status}).`,
      };
    }
    const parsed = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!parsed || typeof parsed.catalogVersion !== 'string' || !Array.isArray(parsed.exams)) {
      return {
        ok: false,
        catalogVersion: getEffectiveLocalCatalogVersion(options.userId),
        syncedExamCount: 0,
        downloadedFiles: 0,
        error: 'Danh mục đề từ máy chủ không hợp lệ.',
      };
    }
    // Validate optional SHA-256 assetChecksums map (64-char hex digests) so Worker OTA downloads
    // verify integrity just like GitHub remote manifest syncs.
    const rawChecksums = parsed.assetChecksums;
    const validChecksums: Record<string, string> = {};
    if (rawChecksums && typeof rawChecksums === 'object' && !Array.isArray(rawChecksums)) {
      for (const [k, v] of Object.entries(rawChecksums as Record<string, unknown>)) {
        const safeRelKey = sanitizeOtaRelPath(k);
        if (safeRelKey && typeof v === 'string' && /^[a-f0-9]{64}$/i.test(v)) {
          validChecksums[safeRelKey] = v.toLowerCase();
        }
      }
    }
    // Strip answerKeys defensively even if upstream ever included them
    manifest = {
      catalogVersion: parsed.catalogVersion,
      updatedAt: String(parsed.updatedAt || ''),
      highlights: Array.isArray(parsed.highlights) ? parsed.highlights.map(String).slice(0, 6) : [],
      exams: parsed.exams as AiGeneratedExamSpec[],
      assets: Array.isArray(parsed.assets) ? parsed.assets.map(String) : [],
      ...(Object.keys(validChecksums).length > 0 ? { assetChecksums: validChecksums } : {}),
    };
  } catch {
    return {
      ok: false,
      catalogVersion: getEffectiveLocalCatalogVersion(options.userId),
      syncedExamCount: 0,
      downloadedFiles: 0,
      error: 'Không thể kết nối máy chủ kho đề lúc này.',
    };
  }

  const relSet = new Set<string>();
  for (const a of manifest.assets || []) {
    const safe = sanitizeOtaRelPath(a);
    if (safe && !safe.toLowerCase().endsWith('.mp3')) relSet.add(safe);
  }
  for (const ex of manifest.exams) {
    for (const u of [ex.latexUrl, ex.coverImageUrl, ex.transcriptSegmentsUrl]) {
      if (u && !u.startsWith('http') && !u.startsWith('/api/')) {
        const safe = sanitizeOtaRelPath(u);
        if (safe && !safe.toLowerCase().endsWith('.mp3')) relSet.add(safe);
      }
    }
  }

  const filesDir = getOtaFilesDir(options.userId);
  fs.mkdirSync(filesDir, { recursive: true, mode: 0o700 });

  let downloadedFiles = 0;
  for (const rel of relSet) {
    const dst = resolveOtaLocalFilePath(rel, options.userId);
    if (!dst) continue;
    try {
      const res = await fetchFn(`${baseUrl}/public/assets/${rel}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${options.bearerToken}`,
          'User-Agent': 'WordNest-DesktopOTA/3.2',
        },
        cache: 'no-store',
        signal: options.signal,
      });
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      const expectedSha256 = manifest.assetChecksums?.[rel];
      if (expectedSha256) {
        const actualSha256 = crypto.createHash('sha256').update(buf).digest('hex');
        if (actualSha256 !== expectedSha256) {
          console.warn(`[WordNest OTA] SHA-256 mismatch for ${rel}; skipping untrusted file.`);
          continue;
        }
      }
      writeAtomicallyPrivate(dst, buf);
      downloadedFiles++;
    } catch {
      // non-fatal per-asset failure
    }
  }

  const catalogPath = getOtaCatalogJsonPath(options.userId);
  writeAtomicallyPrivate(catalogPath, JSON.stringify(manifest, null, 2));
  invalidateOtaPackCache(options.userId);

  return {
    ok: true,
    catalogVersion: manifest.catalogVersion,
    syncedExamCount: manifest.exams.length,
    downloadedFiles,
  };
}

/**
 * Admin-only metadata sync from remote release manifest (`ota-catalog.json`).
 * Strips `answerKeys` unconditionally and never downloads paid assets from public GitHub Releases.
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
        headers: { 'User-Agent': 'WordNest-ExamOTA/3.2', Accept: 'application/json' },
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(10_000)]) : AbortSignal.timeout(10_000),
        cache: 'no-store',
      });
      if (res.ok) {
        const parsed = (await res.json().catch(() => null)) as Record<string, unknown> | null;
        if (parsed && typeof parsed.catalogVersion === 'string' && Array.isArray(parsed.exams)) {
          // Strip answerKeys & non-cover paid assets defensively (MR-03)
          pack = {
            catalogVersion: parsed.catalogVersion,
            updatedAt: String(parsed.updatedAt || ''),
            highlights: Array.isArray(parsed.highlights)
              ? parsed.highlights.map(String).slice(0, 6)
              : [],
            exams: parsed.exams as AiGeneratedExamSpec[],
            assets: Array.isArray(parsed.assets)
              ? parsed.assets
                  .map(String)
                  .filter((a) => a.startsWith('exam-covers/'))
              : [],
            ...(parsed.assetChecksums && typeof parsed.assetChecksums === 'object'
              ? {
                  assetChecksums: Object.fromEntries(
                    Object.entries(parsed.assetChecksums as Record<string, unknown>)
                      .filter(
                        ([k, v]) =>
                          typeof k === 'string' &&
                          typeof v === 'string' &&
                          /^[a-f0-9]{64}$/i.test(v)
                      )
                      .map(([k, v]) => [k, String(v).toLowerCase()])
                  ),
                }
              : {}),
          };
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

  const filesDir = getOtaFilesDir();
  fs.mkdirSync(filesDir, { recursive: true, mode: 0o700 });

  let downloadedFiles = 0;
  for (const rel of pack.assets || []) {
    const safe = sanitizeOtaRelPath(rel);
    if (!safe || !safe.startsWith('exam-covers/')) continue;
    const dst = resolveOtaLocalFilePath(safe);
    if (!dst) continue;
    const remoteUrl = getRemoteReleaseAssetUrl(safe);
    if (!remoteUrl) continue;
    try {
      const res = await fetch(remoteUrl, {
        headers: { 'User-Agent': 'WordNest-ExamOTA/3.2' },
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15_000)]) : AbortSignal.timeout(15_000),
        cache: 'no-store',
      });
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      const expectedSha256 = pack.assetChecksums?.[safe];
      if (expectedSha256) {
        const actualSha256 = crypto.createHash('sha256').update(buf).digest('hex');
        if (actualSha256 !== expectedSha256) {
          console.warn(`[WordNest OTA] SHA-256 mismatch for ${safe}; skipping untrusted file.`);
          continue;
        }
      }
      writeAtomicallyPrivate(dst, buf);
      downloadedFiles++;
    } catch {
      // non-fatal
    }
  }

  const catalogPath = getOtaCatalogJsonPath();
  writeAtomicallyPrivate(catalogPath, JSON.stringify(pack, null, 2));
  invalidateOtaPackCache();

  return {
    ok: true,
    catalogVersion: pack.catalogVersion,
    syncedExamCount: pack.exams.length,
    downloadedFiles,
  };
}
