import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  APP_NAME,
  APP_ORIGIN,
  COPYRIGHT_YEAR,
  DEFAULT_ANTIGRAVITY_BRIDGE_URL,
  DEFAULT_EMAIL_FROM,
  DEFAULT_LOCAL_OLLAMA_BASE_URL,
  GITHUB_OWNER,
  GITHUB_RELEASES_LATEST_URL,
  LOOPBACK_PORTS,
  MARKETING_ORIGIN,
  OTA_EXAM_CATALOG_BASE_URL,
  SITE_DOMAIN,
  SUPPORT_EMAIL,
  WORDNEST_RELEASES_REPO,
  getPublicAppOrigin,
  getPublicSiteOrigin,
  getReleasesRepoName,
} from '../src/lib/app-config.ts';
import { AI_EXAM_LEVELS, AI_EXAM_LEVEL_MAP } from '../src/lib/ai-exam-levels.ts';
import {
  DEFAULT_TEACHER_SETTINGS as CATALOG_DEFAULT_TEACHER_SETTINGS,
  TEACHER_PERSONAS as CATALOG_TEACHER_PERSONAS,
} from '../src/lib/exam-catalog.ts';
import { formatBytes, formatBytesMb, formatVnd } from '../src/lib/format.ts';
import {
  DEFAULT_TEACHER_SETTINGS,
  TEACHER_PERSONAS,
} from '../src/lib/teacher-defaults.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');

function readRel(relPath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

function listFilesRecursive(dir: string, exts: Set<string>): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listFilesRecursive(full, exts));
    } else if (exts.has(path.extname(entry.name))) {
      out.push(full);
    }
  }
  return out;
}

test('T1-07: verified dead code files are deleted and have zero remaining references in src/', () => {
  const deletedFiles = [
    'src/components/ProtectedVaultCard.tsx',
    'src/lib/exam-resource-library.ts',
    'src/app/api/admin/commercial-health/route.ts',
  ];
  for (const rel of deletedFiles) {
    assert.equal(
      fs.existsSync(path.join(REPO_ROOT, rel)),
      false,
      `Dead file must be deleted: ${rel}`
    );
  }

  const srcFiles = listFilesRecursive(SRC_ROOT, new Set(['.ts', '.tsx']));
  for (const file of srcFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(REPO_ROOT, file);
    assert.equal(content.includes('ProtectedVaultCard'), false, `Stale ref in ${rel}`);
    assert.equal(content.includes('exam-resource-library'), false, `Stale ref in ${rel}`);
    assert.equal(content.includes('/api/admin/commercial-health'), false, `Stale ref in ${rel}`);
  }
});

test('T1-05 & T1-07: useWordNestStore, ExamView, AdminAiPromptPanel, and exam-catalog avoid pulling heavy static data into client chunks', () => {
  const storeSrc = readRel('src/store/useWordNestStore.ts');
  assert.equal(
    /from\s+['"]@\/lib\/exam-catalog['"]/.test(storeSrc),
    false,
    'useWordNestStore.ts must not import exam-catalog.ts'
  );
  assert.equal(
    /from\s+['"]@\/lib\/teacher-defaults['"]/.test(storeSrc),
    true,
    'useWordNestStore.ts must import DEFAULT_TEACHER_SETTINGS from teacher-defaults.ts'
  );

  // Backward-compat re-exports from exam-catalog.ts stay identical by reference
  assert.strictEqual(CATALOG_DEFAULT_TEACHER_SETTINGS, DEFAULT_TEACHER_SETTINGS);
  assert.strictEqual(CATALOG_TEACHER_PERSONAS, TEACHER_PERSONAS);

  // exam-catalog.ts itself no longer embeds the ~850L EXAM_CATALOG fixture or top-level mutation loop
  const examCatalogSrc = readRel('src/lib/exam-catalog.ts');
  assert.equal(
    examCatalogSrc.includes('export const EXAM_CATALOG'),
    false,
    'EXAM_CATALOG sample fixture must be isolated out of exam-catalog.ts'
  );
  assert.equal(
    examCatalogSrc.includes('for (const exam of EXAM_CATALOG)'),
    false,
    'exam-catalog.ts must not have a top-level EXAM_CATALOG side-effect loop'
  );

  // ExamView.tsx must not import the answer-bearing question bank into the client bundle.
  const examViewSrc = readRel('src/components/ExamView.tsx');
  assert.equal(
    /^import\s+[\s\S]*?from\s+['"]@\/lib\/custom-question-bank['"]/m.test(examViewSrc),
    false,
    'ExamView.tsx must not statically import custom-question-bank'
  );
  assert.equal(
    /(?:from\s+|import\()['"]@\/lib\/custom-question-bank(?:['"]|\.)/.test(examViewSrc),
    false,
    'ExamView.tsx must not load the answer-bearing custom-question-bank'
  );

  // AdminAiPromptPanel must import AI_EXAM_LEVELS from lightweight ai-exam-levels.ts (not ai-generated-exams.ts)
  const adminPromptSrc = readRel('src/components/admin/AdminAiPromptPanel.tsx');
  assert.equal(
    /from\s+['"]@\/lib\/ai-generated-exams['"]/.test(adminPromptSrc),
    false,
    'AdminAiPromptPanel.tsx must not pull ai-generated-exams.ts / exam-warmup-data.ts'
  );
  assert.equal(
    /from\s+['"]@\/lib\/ai-exam-levels['"]/.test(adminPromptSrc),
    true,
    'AdminAiPromptPanel.tsx must import AI_EXAM_LEVELS from ai-exam-levels.ts'
  );

  assert.equal(AI_EXAM_LEVELS.length, 4);
  assert.equal(AI_EXAM_LEVEL_MAP['750-850'].cefr, 'B2');
});

test('T1-08: src/lib/app-config.ts is canonical, uses 2026 copyright, and honors env overrides', () => {
  assert.equal(APP_NAME, 'WordNest');
  assert.equal(COPYRIGHT_YEAR, 2026);
  assert.equal(SITE_DOMAIN, 'wordnest.io.vn');
  assert.equal(MARKETING_ORIGIN, 'https://wordnest.io.vn');
  assert.equal(APP_ORIGIN, 'https://wordnest.io.vn');
  assert.equal(SUPPORT_EMAIL, 'support@wordnest.io.vn');
  assert.equal(DEFAULT_EMAIL_FROM, 'WordNest <no-reply@wordnest.io.vn>');
  assert.equal(GITHUB_OWNER, 'ngphatdat1311');
  assert.equal(WORDNEST_RELEASES_REPO, 'WORDNEST-releases');
  assert.equal(
    GITHUB_RELEASES_LATEST_URL,
    'https://github.com/ngphatdat1311/WORDNEST-releases/releases/latest'
  );
  assert.equal(
    OTA_EXAM_CATALOG_BASE_URL,
    'https://github.com/ngphatdat1311/WORDNEST-releases/releases/download/exam-catalog-latest'
  );
  assert.equal(DEFAULT_ANTIGRAVITY_BRIDGE_URL, `http://127.0.0.1:${LOOPBACK_PORTS.ANTIGRAVITY_BRIDGE}`);
  assert.equal(DEFAULT_LOCAL_OLLAMA_BASE_URL, `http://127.0.0.1:${LOOPBACK_PORTS.OLLAMA}/v1`);

  // Verify env override behavior while restoring original env
  const prevSite = process.env.NEXT_PUBLIC_SITE_URL;
  const prevApp = process.env.NEXT_PUBLIC_APP_URL;
  const prevRepo = process.env.WORDNEST_RELEASES_REPO;
  try {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.WORDNEST_RELEASES_REPO;
    assert.equal(getPublicSiteOrigin(), MARKETING_ORIGIN);
    assert.equal(getPublicAppOrigin(), APP_ORIGIN);
    assert.equal(getReleasesRepoName(), WORDNEST_RELEASES_REPO);

    process.env.NEXT_PUBLIC_SITE_URL = 'https://staging.wordnest.vn/';
    process.env.NEXT_PUBLIC_APP_URL = 'https://beta.wordnest.vn///';
    process.env.WORDNEST_RELEASES_REPO = 'WORDNEST-staging-releases';
    assert.equal(getPublicSiteOrigin(), 'https://staging.wordnest.vn');
    assert.equal(getPublicAppOrigin(), 'https://beta.wordnest.vn');
    assert.equal(getReleasesRepoName(), 'WORDNEST-staging-releases');
  } finally {
    if (prevSite === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = prevSite;
    if (prevApp === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = prevApp;
    if (prevRepo === undefined) delete process.env.WORDNEST_RELEASES_REPO;
    else process.env.WORDNEST_RELEASES_REPO = prevRepo;
  }

  // No stale "© 2027" copyright string remains anywhere in src/
  const srcFiles = listFilesRecursive(SRC_ROOT, new Set(['.ts', '.tsx']));
  for (const file of srcFiles) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(
      content.includes('© 2027'),
      false,
      `Stale "© 2027" found in ${path.relative(REPO_ROOT, file)}`
    );
  }
});

test('T1-09: src/lib/format.ts formats VND & bytes accurately, duplicates removed, electron-updater out of web dependencies', () => {
  assert.equal(formatVnd(0), '0đ');
  assert.equal(formatVnd(199000), '199.000đ');
  assert.equal(formatVnd(199499.6), '199.500đ');
  assert.equal(formatVnd(-50000), '-50.000đ');
  assert.equal(formatVnd(-50000, { clampNonNegative: true }), '0đ');
  assert.equal(formatVnd(Number.NaN), '0đ');

  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(-10), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(1536), '1.5 KB');
  assert.equal(formatBytes(2.5 * 1024 * 1024), '2.50 MB');
  assert.equal(formatBytes(1.25 * 1024 * 1024 * 1024), '1.25 GB');

  assert.equal(formatBytesMb(0), '0 MB');
  assert.equal(formatBytesMb(5 * 1024 * 1024), '5.0 MB');

  // Duplicate local helper definitions must be gone from consumer components
  for (const rel of [
    'src/components/admin/AdminCommercialCockpit.tsx',
    'src/components/BillingCheckoutModal.tsx',
    'src/components/AdminPortalShell.tsx',
    'src/components/UpdateNoticeModal.tsx',
  ]) {
    const content = readRel(rel);
    assert.equal(content.includes("from '@/lib/format'"), true, `${rel} must import from @/lib/format`);
    assert.equal(/function\s+format(?:Vnd|Bytes|BytesMb)\s*\(/.test(content), false, `Duplicate formatter in ${rel}`);
  }

  // package.json must not list electron-updater in web runtime dependencies
  const pkg = JSON.parse(readRel('package.json')) as {
    dependencies?: Record<string, string>;
    optionalDependencies?: Record<string, string>;
  };
  assert.equal(
    Boolean(pkg.dependencies && 'electron-updater' in pkg.dependencies),
    false,
    'electron-updater must not remain in web dependencies'
  );
  assert.equal(
    Boolean(pkg.optionalDependencies && 'electron-updater' in pkg.optionalDependencies),
    true,
    'electron-updater should live in optionalDependencies for Electron desktop builds'
  );
});

test('T1-10: src/types/window.d.ts augments Window cleanly and src/ has zero `window as unknown as` casts', () => {
  const dtsPath = path.join(SRC_ROOT, 'types', 'window.d.ts');
  assert.equal(fs.existsSync(dtsPath), true, 'src/types/window.d.ts must exist');
  const dts = fs.readFileSync(dtsPath, 'utf8');
  for (const member of [
    'wordnestDesktop?:',
    'webkitAudioContext?:',
    'SpeechRecognition?:',
    'webkitSpeechRecognition?:',
    'YT?:',
    'onYouTubeIframeAPIReady?:',
  ]) {
    assert.equal(dts.includes(member), true, `window.d.ts missing Window member: ${member}`);
  }

  const srcFiles = listFilesRecursive(SRC_ROOT, new Set(['.ts', '.tsx']));
  for (const file of srcFiles) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(
      /window\s+as\s+unknown\s+as\b/.test(content),
      false,
      `Redundant "window as unknown as" cast found in ${path.relative(REPO_ROOT, file)}`
    );
  }
});
