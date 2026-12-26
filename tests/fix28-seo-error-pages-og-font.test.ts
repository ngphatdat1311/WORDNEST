import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import {
  APP_NAME,
  MARKETING_ORIGIN,
  OPERATOR_LEGAL_NAME,
  SUPPORT_EMAIL,
} from '../src/lib/app-config.ts';
import { BILLING_SKUS } from '../src/lib/billing-catalog.ts';
import {
  buildFaqPageJsonLd,
  buildOrganizationJsonLd,
  buildPricingOffersJsonLd,
  buildSoftwareApplicationJsonLd,
  serializeJsonLd,
} from '../src/lib/seo-jsonld.ts';

const ROOT = process.cwd();

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('T2-01 & T10-11: src/app/not-found.tsx is a Vietnamese WordNest branded 404 page with noindex & core links', () => {
  const notFoundPath = path.join(ROOT, 'src/app/not-found.tsx');
  assert.ok(fs.existsSync(notFoundPath), 'src/app/not-found.tsx must exist');

  const src = readSrc('src/app/not-found.tsx');
  // Pure Server Component — avoids pulling framer-motion/client bundle into every route
  assert.ok(!/^['"]use client['"]/m.test(src), 'not-found.tsx should remain a lightweight Server Component');
  assert.ok(!src.includes('framer-motion'), 'not-found.tsx must not pull framer-motion');

  // Vietnamese branding & 404 copy
  assert.ok(src.includes('Không tìm thấy trang · WordNest'), 'not-found.tsx must set Vietnamese title metadata');
  assert.ok(/index:\s*false/.test(src) && /follow:\s*true/.test(src), 'not-found.tsx must set robots { index: false, follow: true }');
  assert.ok(src.includes('404'), 'not-found.tsx must clearly indicate 404');

  // Required navigation links
  for (const href of ['/', '/gioi-thieu', '/bang-gia', '/huong-dan']) {
    assert.ok(
      src.includes(`href="${href}"`) || src.includes(`href: '${href}'`),
      `not-found.tsx must provide a navigation link to ${href}`
    );
  }

  // Mobile tap target >= 44px and warm desk CSS tokens
  assert.ok(src.includes('min-h-[44px]'), 'not-found.tsx interactive links must meet 44px touch target');
  assert.ok(src.includes('var(--bg)') && src.includes('var(--card)') && src.includes('var(--wood)'), 'not-found.tsx must use WordNest warm desk tokens');
});

test('T10-11: src/app/global-error.tsx is a safe RootLayout error boundary with inline styles & observability', () => {
  const globalErrorPath = path.join(ROOT, 'src/app/global-error.tsx');
  assert.ok(fs.existsSync(globalErrorPath), 'src/app/global-error.tsx must exist');

  const src = readSrc('src/app/global-error.tsx');
  assert.ok(/^['"]use client['"];?/m.test(src), 'global-error.tsx must start with "use client"');
  assert.ok(src.includes('<html lang="vi">'), 'global-error.tsx must render <html lang="vi">');
  assert.ok(src.includes('<body'), 'global-error.tsx must render <body>');
  assert.ok(src.includes('reset()'), 'global-error.tsx must invoke reset() on retry button');
  assert.ok(src.includes('Thử tải lại'), 'global-error.tsx must render Vietnamese retry button');
  assert.ok(src.includes('Về trang chủ') && src.includes('href="/"'), 'global-error.tsx must provide home recovery link');
  assert.ok(src.includes('error?.digest') || src.includes('error.digest'), 'global-error.tsx must display error.digest when present');

  // Must never leak stack traces or raw error messages to end users
  assert.ok(!src.includes('error.stack') && !src.includes('error?.stack'), 'global-error.tsx must NOT render stack trace');
  assert.ok(!src.includes('error.message') && !src.includes('error?.message'), 'global-error.tsx must NOT expose raw error.message in UI');

  // Safe observability capture wrapped in try/catch
  assert.ok(src.includes("from '@/lib/observability.client'"), 'global-error.tsx must import captureClientError');
  assert.ok(src.includes('captureClientError('), 'global-error.tsx must report error via captureClientError');
  assert.ok(/try\s*\{[\s\S]*captureClientError\([\s\S]*\}\s*catch/.test(src), 'captureClientError call must be wrapped in try/catch');
});

test('T10-12: alternates.canonical is configured on layout.tsx and all 6 public pages, plus JSON-LD scripts', () => {
  const canonicalExpectations: Array<{ file: string; canonical: string }> = [
    { file: 'src/app/layout.tsx', canonical: '/' },
    { file: 'src/app/gioi-thieu/page.tsx', canonical: '/gioi-thieu' },
    { file: 'src/app/bang-gia/page.tsx', canonical: '/bang-gia' },
    { file: 'src/app/huong-dan/page.tsx', canonical: '/huong-dan' },
    { file: 'src/app/dieu-khoan/page.tsx', canonical: '/dieu-khoan' },
    { file: 'src/app/chinh-sach-bao-mat/page.tsx', canonical: '/chinh-sach-bao-mat' },
    { file: 'src/app/chinh-sach-hoan-tien/page.tsx', canonical: '/chinh-sach-hoan-tien' },
  ];

  for (const { file, canonical } of canonicalExpectations) {
    const src = readSrc(file);
    assert.ok(
      new RegExp(`alternates:\\s*\\{[\\s\\S]*canonical:\\s*['"]${canonical.replace(/\//g, '\\/')}['"]`).test(src),
      `${file} must define metadata.alternates.canonical = '${canonical}'`
    );
  }

  const layoutSrc = readSrc('src/app/layout.tsx');
  assert.ok(layoutSrc.includes('metadataBase: new URL('), 'layout.tsx must set metadataBase');
  assert.ok(layoutSrc.includes('buildOrganizationJsonLd') && layoutSrc.includes('buildSoftwareApplicationJsonLd'));
  assert.ok(layoutSrc.includes('application/ld+json'));

  const pricingSrc = readSrc('src/app/bang-gia/page.tsx');
  assert.ok(pricingSrc.includes('buildPricingOffersJsonLd') && pricingSrc.includes('buildFaqPageJsonLd'));
  assert.ok(pricingSrc.includes('application/ld+json'));

  const guideSrc = readSrc('src/app/huong-dan/page.tsx');
  assert.ok(guideSrc.includes('buildFaqPageJsonLd') && guideSrc.includes('application/ld+json'));
});

test('T10-12: src/lib/seo-jsonld.ts generates valid schema.org JSON-LD synced 100% with BILLING_SKUS and escapes XSS safely', () => {
  const org = buildOrganizationJsonLd(MARKETING_ORIGIN);
  assert.equal(org['@context'], 'https://schema.org');
  assert.equal(org['@type'], 'Organization');
  assert.equal(org.name, APP_NAME);
  assert.equal(org.legalName, OPERATOR_LEGAL_NAME);
  assert.equal(org.url, MARKETING_ORIGIN);
  assert.equal(org.email, SUPPORT_EMAIL);
  assert.ok(org.logo.startsWith(`${MARKETING_ORIGIN}/icons/`));

  const app = buildSoftwareApplicationJsonLd(MARKETING_ORIGIN);
  assert.equal(app['@context'], 'https://schema.org');
  assert.equal(app['@type'], 'SoftwareApplication');
  assert.equal(app.applicationCategory, 'EducationalApplication');
  assert.equal(app.inLanguage, 'vi');
  assert.ok(app.operatingSystem.includes('Web'));

  const pricing = buildPricingOffersJsonLd(MARKETING_ORIGIN);
  assert.equal(pricing['@context'], 'https://schema.org');
  assert.equal(pricing['@type'], 'Product');
  assert.equal(pricing.offers['@type'], 'AggregateOffer');
  assert.equal(pricing.offers.priceCurrency, 'VND');

  const publicSkus = Object.values(BILLING_SKUS).filter((sku) => !sku.testOnly);
  for (const sku of publicSkus) {
    const appOffer = app.offers.find((o) => o.sku === sku.id);
    const pricingOffer = pricing.offers.offers.find((o) => o.sku === sku.id);
    assert.ok(appOffer, `SoftwareApplication offers must include SKU ${sku.id}`);
    assert.ok(pricingOffer, `Pricing offers must include SKU ${sku.id}`);
    assert.equal(appOffer.price, sku.amountVnd, `SoftwareApplication offer price for ${sku.id} must match BILLING_SKUS`);
    assert.equal(pricingOffer.price, sku.amountVnd, `Pricing offer price for ${sku.id} must match BILLING_SKUS`);
    assert.equal(pricingOffer.priceCurrency, 'VND');
  }

  // Test-only SKU must NOT leak into public SEO structured data
  assert.ok(!pricing.offers.offers.some((o) => o.sku === 'pro_test_2k'), 'pro_test_2k must not appear in public JSON-LD');

  const faq = buildFaqPageJsonLd([
    { question: 'Học thử có mất phí không?', answer: 'Hoàn toàn miễn phí với gói Trải Nghiệm.' },
  ]);
  assert.equal(faq['@context'], 'https://schema.org');
  assert.equal(faq['@type'], 'FAQPage');
  assert.equal(faq.mainEntity.length, 1);
  assert.equal(faq.mainEntity[0]['@type'], 'Question');
  assert.equal(faq.mainEntity[0].acceptedAnswer['@type'], 'Answer');

  // XSS safety: serializeJsonLd must escape '<' so </script> cannot break out of script tags
  const dangerous = { payload: '</script><script>alert("xss")</script>&test' };
  const serialized = serializeJsonLd(dangerous);
  assert.ok(!serialized.includes('</script>'), 'serializeJsonLd must never contain raw </script>');
  assert.ok(serialized.includes('\\u003c/script'), 'serializeJsonLd must escape < as \\u003c');
  assert.deepEqual(JSON.parse(serialized), dangerous, 'serialized JSON-LD must remain valid JSON');
});

test('T10-13: Local Vietnamese fonts exist, are valid TrueType files, and next.config.ts traces them for standalone', () => {
  const fontFiles = ['NotoSans-Regular.ttf', 'NotoSans-Bold.ttf'];
  for (const fileName of fontFiles) {
    const fullPath = path.join(ROOT, 'src/assets/fonts', fileName);
    assert.ok(fs.existsSync(fullPath), `Local font ${fileName} must exist in src/assets/fonts/`);
    const buf = fs.readFileSync(fullPath);
    assert.ok(buf.length > 10_000, `${fileName} must be a non-empty font file`);
    const magic = buf.readUInt32BE(0);
    const isValidTtfOrOtf = magic === 0x00010000 || magic === 0x4f54544f; // TTF or CFF OTF
    assert.ok(isValidTtfOrOtf, `${fileName} must have a valid TTF/OTF magic header (got 0x${magic.toString(16)})`);
  }

  const ogSrc = readSrc('src/app/opengraph-image.tsx');
  assert.ok(ogSrc.includes("export const runtime = 'nodejs'"), 'opengraph-image.tsx must declare nodejs runtime');
  assert.ok(!/\bfetch\s*\(/.test(ogSrc), 'opengraph-image.tsx must NOT call fetch()');
  assert.ok(!ogSrc.includes('fonts.googleapis.com'), 'opengraph-image.tsx must NOT reference fonts.googleapis.com');
  assert.ok(ogSrc.includes('BILLING_SKUS') && ogSrc.includes('PLAN_ENTITLEMENTS') && ogSrc.includes('SITE_DOMAIN'));

  const nextConfigSrc = readSrc('next.config.ts');
  assert.ok(
    nextConfigSrc.includes('outputFileTracingIncludes') && nextConfigSrc.includes('./src/assets/fonts/**/*'),
    'next.config.ts must include src/assets/fonts in outputFileTracingIncludes'
  );
});

test('T10-13: OpenGraphImage() renders a valid 1200x630 PNG completely offline with local Vietnamese fonts', async () => {
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === 'next/og') {
        return nextResolve('next/og.js', context);
      }
      if (specifier.startsWith('@/')) {
        const mapped = path.join(ROOT, 'src', specifier.slice(2));
        const candidate = fs.existsSync(`${mapped}.ts`)
          ? `${mapped}.ts`
          : fs.existsSync(`${mapped}.tsx`)
            ? `${mapped}.tsx`
            : mapped;
        return { url: pathToFileURL(candidate).href, shortCircuit: true };
      }
      return nextResolve(specifier, context);
    },
    load(url, context, nextLoad) {
      if (url.startsWith('file:') && new URL(url).pathname.endsWith('.tsx')) {
        const filePath = fileURLToPath(url);
        const source = fs.readFileSync(filePath, 'utf8');
        const transpiled = ts.transpileModule(source, {
          fileName: filePath,
          compilerOptions: {
            module: ts.ModuleKind.ESNext,
            target: ts.ScriptTarget.ES2022,
            jsx: ts.JsxEmit.ReactJSX,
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

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    throw new Error('Network fetch() is forbidden during offline OpenGraphImage rendering');
  }) as typeof fetch;

  try {
    const ogModuleUrl = `${pathToFileURL(path.join(ROOT, 'src/app/opengraph-image.tsx')).href}?t=${Date.now()}`;
    const ogMod = (await import(ogModuleUrl)) as {
      default: () => Promise<Response>;
      runtime: string;
      contentType: string;
      size: { width: number; height: number };
    };

    assert.equal(ogMod.runtime, 'nodejs');
    assert.equal(ogMod.contentType, 'image/png');
    assert.deepEqual(ogMod.size, { width: 1200, height: 630 });

    const response = await ogMod.default();
    assert.equal(response.status, 200, 'OpenGraphImage() must return HTTP 200');
    assert.equal(response.headers.get('content-type'), 'image/png');

    const pngBuf = Buffer.from(await response.arrayBuffer());
    const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    assert.ok(pngBuf.length > 10_000, `Expected substantial PNG buffer, got ${pngBuf.length} bytes`);
    assert.ok(
      pngBuf.subarray(0, 8).equals(PNG_SIGNATURE),
      'OpenGraphImage() must output a valid PNG signature (\\x89PNG\\r\\n\\x1a\\n)'
    );

    // Verify IHDR width=1200, height=630 directly from PNG header
    const width = pngBuf.readUInt32BE(16);
    const height = pngBuf.readUInt32BE(20);
    assert.equal(width, 1200, 'PNG IHDR width must be 1200');
    assert.equal(height, 630, 'PNG IHDR height must be 630');
  } finally {
    globalThis.fetch = originalFetch;
    hooks.deregister();
  }
});
