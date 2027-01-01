import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import robots from '../src/app/robots.ts';
import sitemap from '../src/app/sitemap.ts';

const ROOT = process.cwd();

test('Phase 28: sitemap.ts covers canonical home root plus all public marketing & legal pages without duplicate /gioi-thieu', () => {
  const entries = sitemap();
  const urls = entries.map((e) => e.url);
  assert.ok(!urls.some((u) => u.endsWith('/gioi-thieu')), 'sitemap.ts should omit /gioi-thieu because canonical is /');
  assert.ok(urls.some((u) => u.endsWith('/bang-gia')));
  assert.ok(urls.some((u) => u.endsWith('/huong-dan')));
  assert.ok(urls.some((u) => u.endsWith('/chinh-sach-bao-mat')));
  assert.ok(urls.some((u) => u.endsWith('/dieu-khoan')));
  assert.ok(urls.some((u) => u.endsWith('/chinh-sach-hoan-tien')));
  assert.ok(urls.some((u) => u.endsWith('/giay-phep')));
  assert.ok(urls.some((u) => /wordnest\.(io\.)?vn\/$/.test(u) || u.endsWith('/')));
});

test('Phase 28: robots.ts blocks /api/ and /admin/ and publishes sitemap URL', () => {
  const cfg = robots();
  const rules = Array.isArray(cfg.rules) ? cfg.rules : [cfg.rules];
  const disallow = rules.flatMap((r) => (Array.isArray(r.disallow) ? r.disallow : r.disallow ? [r.disallow] : []));
  assert.ok(disallow.includes('/api/'));
  assert.ok(disallow.includes('/admin/'));
  assert.ok(String(cfg.sitemap || '').endsWith('/sitemap.xml'));
});

test('Phase 28: All 3 mandatory legal pages and EarlyBirdWaitlistCard exist and link properly in footer', () => {
  for (const rel of [
    'src/app/chinh-sach-bao-mat/page.tsx',
    'src/app/dieu-khoan/page.tsx',
    'src/app/chinh-sach-hoan-tien/page.tsx',
    'src/app/opengraph-image.tsx',
    'src/components/marketing/EarlyBirdWaitlistCard.tsx',
  ]) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing file: ${rel}`);
  }

  const footerSrc = fs.readFileSync(path.join(ROOT, 'src/components/marketing/MarketingChrome.tsx'), 'utf8');
  assert.ok(footerSrc.includes('/chinh-sach-bao-mat'));
  assert.ok(footerSrc.includes('/dieu-khoan'));
  assert.ok(footerSrc.includes('/chinh-sach-hoan-tien'));

  const landingSrc = fs.readFileSync(path.join(ROOT, 'src/app/gioi-thieu/page.tsx'), 'utf8');
  assert.ok(landingSrc.includes('EarlyBirdWaitlistCard'));
  assert.ok(landingSrc.includes('2.000+'));
  assert.ok(landingSrc.includes('2.800 câu'));
  assert.ok(landingSrc.includes('373 câu'));
  assert.ok(!/IELTS/i.test(landingSrc), 'Landing page must stay 100% TOEIC-First for v3.0 launch');
});
