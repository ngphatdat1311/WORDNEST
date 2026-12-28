import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import { AI_EXAM_ANSWER_KEYS } from '../src/lib/ai-exam-answer-keys.ts';
import {
  AI_GENERATED_EXAM_SPECS,
  AI_GENERATED_EXAMS,
  FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS,
  getExclusiveWordNestAssetSet,
} from '../src/lib/ai-generated-exams.ts';
import { OFFICIAL_EXAM_ANSWER_KEYS } from '../src/lib/exam-answer-keys.ts';
import {
  isExternalCopyrightedExamsEnabled,
  isWordNestExclusiveAssetPath,
  isWordNestExclusiveExamId,
} from '../src/lib/feature-flags.ts';
import {
  auditClientChunksDir,
  collectCommercialAllowedRelativePaths,
  findThirdPartyAssetsInDir,
  scrubThirdPartyAssetsInDir,
  writeCommercialManifestInDir,
} from '../scripts/verify-commercial-clean.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');
const requireCjs = createRequire(import.meta.url);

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
        url.endsWith('/src/lib/auth-session.server.ts') ||
        url.endsWith('/src/lib/exam-ota-store.server.ts'))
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
const driveMediaRoute = (await import('../src/app/api/drive-media/route.ts')) as typeof import('../src/app/api/drive-media/route.ts');
const examPackAssetRoute = (await import('../src/app/api/exam-pack-asset/route.ts')) as typeof import('../src/app/api/exam-pack-asset/route.ts');
const examUpdatesRoute = (await import('../src/app/api/exam-updates/route.ts')) as typeof import('../src/app/api/exam-updates/route.ts');

function withEnv(overrides: Record<string, string | undefined>, fn: () => void | Promise<void>) {
  const prev: Record<string, string | undefined> = {};
  for (const key of Object.keys(overrides)) {
    prev[key] = process.env[key];
    const val = overrides[key];
    if (val === undefined) delete process.env[key];
    else process.env[key] = val;
  }
  const restore = () => {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  };
  try {
    const out = fn();
    if (out && typeof (out as Promise<void>).then === 'function') {
      return (out as Promise<void>).finally(restore);
    }
    restore();
  } catch (err) {
    restore();
    throw err;
  }
}

test('Fix 04 (T1-02/T4-03): ExamView & ai-generated-exams have 0 static imports of drive-exam-catalog or third-party answer keys', () => {
  const examViewSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/ExamView.tsx'), 'utf8');
  assert.equal(examViewSrc.includes('drive-exam-catalog'), false, 'ExamView must not import drive-exam-catalog');
  assert.equal(examViewSrc.includes('DRIVE_LIBRARY_EXAMS'), false, 'ExamView must not reference DRIVE_LIBRARY_EXAMS');
  assert.equal(examViewSrc.includes('exam-answer-keys'), false, 'ExamView must not import third-party exam-answer-keys');

  const aiExamsSrc = fs.readFileSync(path.join(SRC_ROOT, 'lib/ai-generated-exams.ts'), 'utf8');
  assert.equal(aiExamsSrc.includes('./exam-answer-keys'), false, 'ai-generated-exams must not import exam-answer-keys.ts');
  assert.equal(aiExamsSrc.includes('./ai-exam-answer-keys'), false, 'ai-generated-exams client facade must not import ai-exam-answer-keys.ts');
  assert.equal(aiExamsSrc.includes('./ai-generated-exams-meta'), true, 'ai-generated-exams client facade must import metadata-only ai-generated-exams-meta.ts');

  const aiExamsMetaSrc = fs.readFileSync(path.join(SRC_ROOT, 'lib/ai-generated-exams-meta.ts'), 'utf8');
  assert.equal(aiExamsMetaSrc.includes('exam-answer-keys'), false, 'ai-generated-exams-meta must not import any answer-key module');

  // Verify separately imported server answer keys are cleanly separated (all exclusive exams = 100 answers each, 0 third-party keys)
  const exclusiveIds = Object.keys(AI_EXAM_ANSWER_KEYS);
  assert.equal(exclusiveIds.length, AI_GENERATED_EXAM_SPECS.length);
  for (const id of exclusiveIds) {
    assert.equal(isWordNestExclusiveExamId(id), true, `Unexpected non-exclusive key in AI_EXAM_ANSWER_KEYS: ${id}`);
    assert.equal(Object.keys(AI_EXAM_ANSWER_KEYS[id]).length, 100);
    // Backward compatibility: OFFICIAL_EXAM_ANSWER_KEYS still merges all exclusive exams
    assert.deepEqual(OFFICIAL_EXAM_ANSWER_KEYS[id], AI_EXAM_ANSWER_KEYS[id]);
  }

  // Built client-safe exams match AI_GENERATED_EXAM_SPECS and expose ZERO usable answer keys
  assert.equal(AI_GENERATED_EXAMS.length, AI_GENERATED_EXAM_SPECS.length);
  for (const exam of AI_GENERATED_EXAMS) {
    assert.equal(exam.examOrigin, 'ai_generated');
    assert.equal(exam.questions.length, 100);
    assert.equal(
      exam.questions.every((q) => q.hasAnswerKey === false && q.correctAnswer === ''),
      true,
      `Client exam ${exam.id} must not contain usable answer keys or correctAnswer values`
    );
  }
});

test('Fix 04 (T4-04/T10-02): Next.js 16 src/proxy.ts blocks all third-party static exam assets with 404 and allows WordNest exclusive assets', async () => {
  const allowedFromDisk = collectCommercialAllowedRelativePaths();
  const allowedStaticSet = getExclusiveWordNestAssetSet();
  // Owner Ruling C-3 (strict free two-sample public/ policy):
  // - All 12 book covers (`exam-covers/*`) are public catalog art.
  // - ONLY the 2 free operational sample exams (`FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS`) are allowed in `public/`:
  //   2 .tex + 1 audio + 1 transcript + 6 Part 1 images = 10 free sample files -> 22 total allowed in public/.
  assert.equal(FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS.size, 2);
  const freeListeningSampleCount = AI_GENERATED_EXAM_SPECS.filter(
    (spec) => FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS.has(spec.id) && spec.skill === 'listening'
  ).length;
  const uniqueCoverCount = new Set(
    AI_GENERATED_EXAM_SPECS.map((spec) => spec.coverImageUrl).filter(Boolean)
  ).size;
  const expectedAllowedFromDiskCount =
    uniqueCoverCount + FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS.size + freeListeningSampleCount * 8;
  assert.equal(allowedFromDisk.size, expectedAllowedFromDiskCount);
  assert.equal(allowedStaticSet.size, (AI_GENERATED_EXAM_SPECS.length / 2) * 11);
  assert.deepEqual(
    [...allowedFromDisk].filter((rel) => rel.startsWith('exam-images/')).sort(),
    [
      'exam-images/toeic-ai-450-t1-lc-q1.jpg',
      'exam-images/toeic-ai-450-t1-lc-q2.jpg',
      'exam-images/toeic-ai-450-t1-lc-q3.jpg',
      'exam-images/toeic-ai-450-t1-lc-q4.jpg',
      'exam-images/toeic-ai-450-t1-lc-q5.jpg',
      'exam-images/toeic-ai-450-t1-lc-q6.jpg',
    ]
  );
  for (const rel of allowedFromDisk) {
    assert.equal(isWordNestExclusiveAssetPath(rel), true, `Exclusive path should be allowed: ${rel}`);
    assert.equal(allowedStaticSet.has(rel), true, `Exclusive path should exist in static set: ${rel}`);
  }

  // Traversal & third-party paths must always fail allowlist
  for (const blocked of [
    'exams-latex/toeic-ets-2024-lc.tex',
    'exams-latex/toeic-hackers-1000-2-lc.tex',
    'exam-covers/toeic-sinagong-850.jpg',
    'exam-images/toeic-ets-2024-lc-q1.jpg',
    'exams-transcripts/toeic-ybm-vol1-lc.json',
    'exams/ielts-academic-sample-1.pdf',
    'exams-latex/toeic-ai-450-t1-lc.tex/../../exams-latex/toeic-ets-2024-lc.tex',
    'exams-latex/%2e%2e/exams/ielts-academic-sample-1.pdf',
  ]) {
    assert.equal(isWordNestExclusiveAssetPath(blocked), false, `Expected blocked path: ${blocked}`);
  }

  await withEnv(
    {
      COMMERCIAL_BUILD: undefined,
      NEXT_PUBLIC_COMMERCIAL_BUILD: undefined,
      NEXT_PUBLIC_SHOW_EXTERNAL_EXAMS: undefined,
    },
    () => {
      assert.equal(isExternalCopyrightedExamsEnabled(), false);

      // Third-party static URLs -> 404
      for (const blockedUrl of [
        'https://wordnest.vn/exams-latex/toeic-ets-2024-lc.tex',
        'https://wordnest.vn/exam-covers/toeic-hackers-1000-2-lc.jpg',
        'https://wordnest.vn/exam-images/toeic-ets-2024-lc-q1.jpg',
        'https://wordnest.vn/exams-transcripts/toeic-ybm-vol1-lc.json',
        'https://wordnest.vn/exams/cambridge-18-academic.pdf',
        'https://wordnest.vn/exams/toeic-ets-2024-lc.pdf',
      ]) {
        const res = proxyMod.proxy(new NextRequest(blockedUrl));
        assert.equal(res.status, 404, `Proxy must return 404 for ${blockedUrl}`);
      }

      // Paid WordNest static URLs (C-3 / W2A-S3) -> 404 (must go through authenticated /api/exam-pack-asset)
      for (const paidBlockedUrl of [
        'https://wordnest.vn/exams-latex/toeic-ai-600-t1-lc.tex',
        'https://wordnest.vn/exam-audio/toeic-ai-600-t1-lc.mp3',
        'https://wordnest.vn/exam-images/toeic-ai-850-t1-lc-q6.jpg',
        'https://wordnest.vn/exams-transcripts/toeic-ai-750-t1-lc.json',
      ]) {
        const res = proxyMod.proxy(new NextRequest(paidBlockedUrl));
        assert.equal(res.status, 404, `Proxy must return 404 for paid static asset ${paidBlockedUrl}`);
      }

      // Free operational WordNest sample URLs & public covers -> pass through (NextResponse.next())
      for (const allowedUrl of [
        'https://wordnest.vn/exams-latex/toeic-ai-450-t1-lc.tex',
        'https://wordnest.vn/exams-latex/toeic-ai-450-t1-rc.tex',
        'https://wordnest.vn/exam-covers/toeic-ai-600-t2.jpg',
        'https://wordnest.vn/exam-images/toeic-ai-450-t1-lc-q6.jpg',
        'https://wordnest.vn/exams-transcripts/toeic-ai-450-t1-lc.json',
        'https://wordnest.vn/exam-audio/toeic-ai-450-t1-lc.mp3',
      ]) {
        const res = proxyMod.proxy(new NextRequest(allowedUrl));
        assert.notEqual(res.status, 404, `Proxy must allow free operational asset/cover ${allowedUrl}`);
      }
    }
  );
});

test('Fix 04 (T4-04/T7-07): /api/drive-media, /api/exam-pack-asset, /api/exam-updates & /api/exam-tutor lock down third-party books by default', async () => {
  await withEnv(
    {
      COMMERCIAL_BUILD: undefined,
      NEXT_PUBLIC_COMMERCIAL_BUILD: undefined,
      NEXT_PUBLIC_SHOW_EXTERNAL_EXAMS: undefined,
    },
    async () => {
      // 1. /api/drive-media returns 404 by default (even without COMMERCIAL_BUILD=true)
      const driveGet = await driveMediaRoute.GET(
        new NextRequest('http://localhost:3000/api/drive-media?id=1ja_9GqUYAW3rqVTFfS54Ajlh0wl6HgS6')
      );
      assert.equal(driveGet.status, 404);
      const driveHead = await driveMediaRoute.HEAD(
        new NextRequest('http://localhost:3000/api/drive-media?id=1ja_9GqUYAW3rqVTFfS54Ajlh0wl6HgS6', {
          method: 'HEAD',
        })
      );
      assert.equal(driveHead.status, 404);

      // 2. /api/exam-pack-asset returns 404 for third-party files, 200 for WordNest exclusive files
      const blockedAsset = await examPackAssetRoute.GET(
        new NextRequest('http://localhost:3000/api/exam-pack-asset?path=exams/ielts-academic-sample-1.pdf')
      );
      assert.equal(blockedAsset.status, 404);

      const blockedEts = await examPackAssetRoute.GET(
        new NextRequest('http://localhost:3000/api/exam-pack-asset?path=exams-latex/toeic-ets-2024-lc.tex')
      );
      assert.equal(blockedEts.status, 404);

      const allowedExclusive = await examPackAssetRoute.GET(
        new NextRequest('http://localhost:3000/api/exam-pack-asset?path=exam-covers/toeic-ai-450-t1.jpg')
      );
      assert.equal(allowedExclusive.status, 200);

      // 3. /api/exam-updates reflects 10 exclusive WordNest exams (never 69) even if remote manifest reports 69
      const origFetch = globalThis.fetch;
      globalThis.fetch = (async () =>
        new Response(
          JSON.stringify({
            catalogVersion: '2026.12.26-4',
            updatedAt: '2026-12-26',
            totalExams: 69,
            totalMediaFiles: 1188,
            highlights: ['ETS 2026 full pack', 'WordNest TOEIC 600–700 Bộ 2'],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )) as typeof fetch;
      try {
        const updRes = await examUpdatesRoute.GET(
          new NextRequest('http://localhost:3000/api/exam-updates?force=1')
        );
        assert.equal(updRes.status, 200);
        const payload = (await updRes.json()) as {
          localTotalExams: number;
          latestTotalExams: number;
          highlights: string[];
        };
        assert.equal(payload.localTotalExams, AI_GENERATED_EXAM_SPECS.length);
        assert.equal(payload.latestTotalExams, AI_GENERATED_EXAM_SPECS.length);
        assert.equal(
          payload.highlights.some((h) => /ETS\s*20\d{2}/i.test(h)),
          false,
          'Commercial exam-updates highlights must filter out third-party publisher names'
        );
      } finally {
        globalThis.fetch = origFetch;
      }

      // 4. exam-tutor route enforces !isExternalCopyrightedExamsEnabled() for drive exams & external drive audio
      const tutorSrc = fs.readFileSync(path.join(SRC_ROOT, 'app/api/exam-tutor/route.ts'), 'utf8');
      assert.equal(tutorSrc.includes('isExternalCopyrightedExamsEnabled()'), true);
      assert.equal(tutorSrc.includes("driveCandidate.examOrigin !== 'ai_generated'"), true);
    }
  );
});

test('Fix 04 (T1-02/T4-03/T8-03/T10-02): chunk auditor, manifest rewriter, after-pack gate & CI workflows enforce 0 copyright leaks', async () => {
  // 1. Client chunks auditor catches forbidden strings & passes clean chunks
  const tmpChunks = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-chunks-'));
  try {
    fs.writeFileSync(path.join(tmpChunks, 'clean.js'), 'export const app="WordNest TOEIC 600";');
    const cleanRes = auditClientChunksDir(tmpChunks);
    assert.equal(cleanRes.scannedFiles, 1);
    assert.deepEqual(cleanRes.errors, []);

    fs.writeFileSync(
      path.join(tmpChunks, 'leaked.js'),
      'const a="ETS TOEIC 2024";const b="Hackers 1000";const c="Sinagong";const d="/api/drive-media?id=abc";'
    );
    const leakedRes = auditClientChunksDir(tmpChunks);
    assert.equal(leakedRes.scannedFiles, 2);
    assert.ok(leakedRes.errors.some((e) => e.includes('ETS TOEIC')));
    assert.ok(leakedRes.errors.some((e) => e.includes('Hackers 1000')));
    assert.ok(leakedRes.errors.some((e) => e.includes('Sinagong')));
    assert.ok(leakedRes.errors.some((e) => e.includes('/api/drive-media')));
  } finally {
    fs.rmSync(tmpChunks, { recursive: true, force: true });
  }

  // 2. Scrubber + manifest rewriter + after-pack.cjs commercial gate
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-afterpack-'));
    fs.mkdirSync(path.join(tmpRoot, 'electron'), { recursive: true });
    fs.writeFileSync(path.join(tmpRoot, 'electron', 'standalone-bootstrap.cjs'), '// bootstrap fixture');
  try {
    const srcNodeModules = path.join(tmpRoot, '.next', 'standalone', 'node_modules', 'next');
    fs.mkdirSync(srcNodeModules, { recursive: true });
    fs.writeFileSync(path.join(srcNodeModules, 'package.json'), '{"name":"next"}');

    const srcExplDir = path.join(tmpRoot, 'src', 'server-data', 'exam-explanations');
    fs.mkdirSync(srcExplDir, { recursive: true });
    fs.writeFileSync(
      path.join(srcExplDir, 'toeic-ai-450-t1-lc.json'),
      '{"examId":"toeic-ai-450-t1-lc","count":100,"questions":{}}'
    );
    fs.writeFileSync(
      path.join(srcExplDir, 'toeic-ai-450-t1-rc.json'),
      '{"examId":"toeic-ai-450-t1-rc","count":100,"questions":{}}'
    );

    const appOutDir = path.join(tmpRoot, 'out');
    const resourcesDir = path.join(appOutDir, 'resources');
    const standaloneDir = path.join(resourcesDir, 'standalone');
    const pubDir = path.join(standaloneDir, 'public');

    fs.mkdirSync(path.join(standaloneDir, '.next', 'static'), { recursive: true });
    fs.writeFileSync(path.join(standaloneDir, '.next', 'required-server-files.json'), '{}');
    fs.mkdirSync(path.join(pubDir, 'lessons'), { recursive: true });
    fs.writeFileSync(path.join(pubDir, 'pdf.worker.min.mjs'), '// worker');
    fs.writeFileSync(path.join(resourcesDir, 'antigravity-tutor-bridge.py'), '# bridge');

    for (const d of ['exams-latex', 'exam-images', 'exam-covers', 'exams-transcripts', 'exams']) {
      fs.mkdirSync(path.join(pubDir, d), { recursive: true });
    }
    fs.writeFileSync(path.join(pubDir, 'exams-latex', 'toeic-ai-450-t1-lc.tex'), 'exclusive');
    fs.writeFileSync(path.join(pubDir, 'exam-covers', 'toeic-ai-450-t1.jpg'), 'exclusive');
    fs.writeFileSync(path.join(pubDir, 'exams-transcripts', 'toeic-ai-450-t1-lc.json'), '{}');
    fs.writeFileSync(path.join(pubDir, 'exams-latex', 'toeic-ets-2024-lc.tex'), 'third-party');
    fs.writeFileSync(path.join(pubDir, 'exams', 'ielts-academic-sample-1.pdf'), 'third-party');

    const scrubRes = scrubThirdPartyAssetsInDir(pubDir);
    assert.equal(scrubRes.removedCount, 2);
    assert.deepEqual(findThirdPartyAssetsInDir(pubDir), []);

    const manifest = writeCommercialManifestInDir(pubDir);
    assert.equal(manifest.totalExams, AI_GENERATED_EXAM_SPECS.length);
    assert.equal(manifest.totalMediaFiles, collectCommercialAllowedRelativePaths().size);

    const afterPackMod = requireCjs(path.join(REPO_ROOT, 'scripts/after-pack.cjs')) as {
      default: (ctx: unknown) => Promise<void>;
    };
    const fakeContext = {
      electronPlatformName: 'linux',
      arch: 'x64',
      appOutDir,
      packager: {
        projectDir: tmpRoot,
        appInfo: { productFilename: 'WordNest' },
      },
    };

    // Clean standalone passes afterPack gate and bundles only the 2 allowed free explanations
    await afterPackMod.default(fakeContext);
    const dstExplDir = path.join(standaloneDir, 'src', 'server-data', 'exam-explanations');
    assert.deepEqual(fs.readdirSync(dstExplDir).sort(), [
      'toeic-ai-450-t1-lc.json',
      'toeic-ai-450-t1-rc.json',
    ]);

    // Leaking a third-party file must fail afterPack gate hard
    fs.writeFileSync(path.join(pubDir, 'exams-latex', 'toeic-ets-2024-lc.tex'), 'leaked');
    await assert.rejects(
      () => afterPackMod.default(fakeContext),
      /Commercial cleanliness gate failed/
    );
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  // 3. Verify package.json, prepare-electron.mjs, ci.yml & build.yml enforce COMMERCIAL_BUILD + verify:commercial
  const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8')) as {
    scripts: Record<string, string>;
  };
  assert.ok(pkg.scripts['build:electron'].includes('COMMERCIAL_BUILD'));
  assert.ok(pkg.scripts['build:electron'].includes('NEXT_PUBLIC_COMMERCIAL_BUILD'));
  assert.ok(pkg.scripts['build:electron'].includes('WORDNEST_ELECTRON_BUILD'));
  assert.ok(pkg.scripts['build:commercial'].includes('--check-chunks .next/static/chunks'));

  const ciYml = fs.readFileSync(path.join(REPO_ROOT, '.github/workflows/ci.yml'), 'utf8');
  assert.ok(ciYml.includes('npm run verify:commercial'));
  assert.ok(ciYml.includes('COMMERCIAL_BUILD'));

  const buildYml = fs.readFileSync(path.join(REPO_ROOT, '.github/workflows/build.yml'), 'utf8');
  assert.ok(buildYml.includes('npm run verify:commercial'));
  assert.ok(buildYml.includes('COMMERCIAL_BUILD'));
  assert.ok(buildYml.includes('NEXT_PUBLIC_COMMERCIAL_BUILD'));
});
