import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');

registerHooks({
  resolve(specifier, context, nextResolve) {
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
    if (url.startsWith('file://') && url.endsWith('.ts') && url.includes('/src/')) {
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

const billingCatalog = await import('../src/lib/billing-catalog.ts');
const seoJsonLd = await import('../src/lib/seo-jsonld.ts');
const uiSliceMod = await import('../src/store/slices/uiSlice.ts');

describe('S02 Frontend UX, Public Funnel & Design System Hardening', () => {
  it('FE-01 & PROD-01: APP_ENTRY_QUERY_KEYS handles auth_error, google_auth, yt and app-entry CTAs point to /?app=1 or /?login=1', () => {
    const pageSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/app/page.tsx'), 'utf8');
    assert.match(pageSrc, /'auth_error'/);
    assert.match(pageSrc, /'google_auth'/);
    assert.match(pageSrc, /'yt'/);

    const manifest = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, 'public/manifest.json'), 'utf8')
    ) as { start_url: string; description: string };
    assert.equal(manifest.start_url, '/?app=1');
    assert.match(manifest.description, /2\.400/);

    const cards = billingCatalog.getPricingPlanCards('monthly', false);
    const freeCard = cards.find((t) => t.id === 'free');
    assert.ok(freeCard);
    assert.equal(freeCard.href, '/?app=1');

    const modalSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src/components/BillingCheckoutModal.tsx'),
      'utf8'
    );
    assert.match(modalSrc, /href="\/\?login=1"/);
  });

  it('PROD-03 & PROD-06: Club tier copy matches Plan 1 SSOT (not full Pro) and zero forbidden BYOK jargon in user-facing copy', () => {
    const catalogJson = JSON.stringify({
      tiers: billingCatalog.getPricingPlanCards('monthly', false),
      rows: billingCatalog.getPricingComparisonRows(false),
    });
    assert.equal(/\bBYOK\b/.test(catalogJson), false, 'Billing catalog must not expose BYOK jargon');

    const privacySrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src/app/chinh-sach-bao-mat/page.tsx'),
      'utf8'
    );
    assert.equal(/\bBYOK\b/.test(privacySrc), false, 'Privacy policy must not expose BYOK jargon');

    const offersJson = JSON.stringify(seoJsonLd.buildPricingOffersJsonLd());
    assert.doesNotMatch(offersJson, /Gói Gia Sư Pro cho CLB/);
  });

  it('FE-02: setActiveTab preserves examStudioActive when switching away from exam tab', () => {
    let state: Record<string, unknown> = {
      activeTab: 'exam',
      examStudioActive: true,
      selectedWordId: null,
      searchQuery: '',
      filterLevel: 'all',
      filterStatus: 'all',
      reviewMode: 'srs',
    };
    const set = (updater: unknown) => {
      const patch = typeof updater === 'function' ? (updater as (s: typeof state) => Record<string, unknown>)(state) : updater;
      state = { ...state, ...(patch as Record<string, unknown>) };
    };
    const slice = uiSliceMod.createUiSlice(set as never, (() => state) as never, {} as never);
    state = { ...state, ...slice, activeTab: 'exam', examStudioActive: true };

    (state.setActiveTab as (tab: string) => void)('messages');
    assert.equal(state.activeTab, 'messages');
    assert.equal(
      state.examStudioActive,
      true,
      'Switching to messages must preserve examStudioActive keep-mounted session'
    );
  });

  it('FE-03 & FE-08: useWordNestStore mergePersistedState restores progressResetAt and never overrides voice to namminh_vi', () => {
    const storeSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src/store/useWordNestStore.ts'),
      'utf8'
    );
    assert.match(storeSrc, /progressResetAt:\s*\n?\s*typeof persisted\.progressResetAt === 'string'/);
    assert.doesNotMatch(storeSrc, /voiceId:\s*'namminh_vi'/);
  });

  it('FE-04: MarketingHeader gates theme DOM sync on useStoreHydrated to eliminate Dark FOUC', () => {
    const chromeSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src/components/marketing/MarketingChrome.tsx'),
      'utf8'
    );
    assert.match(chromeSrc, /useStoreHydrated/);
    assert.match(chromeSrc, /if\s*\(!hydrated\b/);
  });

  it('FE-09: useTutorVoice revokes prefetched Blob URLs when clearing queue on stop or unmount', () => {
    const voiceSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src/components/exam/studio/useTutorVoice.ts'),
      'utf8'
    );
    assert.match(voiceSrc, /revokeObjectURL/);
    assert.match(voiceSrc, /item\.promise/);
  });
});
