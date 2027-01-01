import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import robots from '../src/app/robots.ts';
import sitemap from '../src/app/sitemap.ts';
import {
  KNOWLEDGE_ARTICLES,
  getKnowledgeArticleBySlug,
  getRelatedKnowledgeArticles,
} from '../src/lib/knowledge-articles.ts';

const ROOT = process.cwd();

const EXPECTED_SLUGS = [
  'bang-quy-doi-diem-toeic-va-cefr',
  'lo-trinh-tu-hoc-toeic-450-len-650-trong-90-ngay',
  '10-bay-part-1-va-part-2-hay-mat-diem-oan',
  'meo-lam-nhanh-part-5-va-part-6-trong-18-phut',
  'chien-thuat-doc-hieu-part-7-khong-thieu-gio',
  'cach-dung-fsrs-v5-nho-2000-tu-toeic-khong-quen',
] as const;

test('Sprint C3: Knowledge Hub has exactly 6 pillar TOEIC articles with unique required slugs', () => {
  assert.equal(KNOWLEDGE_ARTICLES.length, 6);

  const slugs = KNOWLEDGE_ARTICLES.map((a) => a.slug);
  assert.equal(new Set(slugs).size, 6, 'All article slugs must be unique');

  for (const expectedSlug of EXPECTED_SLUGS) {
    const found = getKnowledgeArticleBySlug(expectedSlug);
    assert.ok(found, `Missing required article slug: ${expectedSlug}`);
    assert.ok(found.title.length >= 20, `Title too short for ${expectedSlug}`);
    assert.ok(found.keyTakeaways.length >= 3, `Expected >= 3 key takeaways for ${expectedSlug}`);
    assert.ok(found.sections.length >= 3, `Expected >= 3 sections for ${expectedSlug}`);

    const related = getRelatedKnowledgeArticles(found);
    assert.ok(related.length >= 2, `Expected >= 2 related articles for ${expectedSlug}`);
    assert.ok(
      related.every((r) => r.slug !== found.slug),
      `Related articles for ${expectedSlug} must not include itself`,
    );
  }
});

test('Sprint C3: Knowledge Hub content & pages are 100% clean (0 BYOK, 0 copyrighted books, 0 AI-exam naming, 0 framer-motion)', () => {
  const serializedArticles = JSON.stringify(KNOWLEDGE_ARTICLES);
  const indexPageSrc = fs.readFileSync(path.join(ROOT, 'src/app/kien-thuc/page.tsx'), 'utf8');
  const slugPageSrc = fs.readFileSync(path.join(ROOT, 'src/app/kien-thuc/[slug]/page.tsx'), 'utf8');

  const combinedContent = `${serializedArticles}\n${indexPageSrc}\n${slugPageSrc}`;

  assert.ok(!/\bBYOK\b/i.test(combinedContent), 'Must never mention BYOK jargon');
  assert.ok(!/ETS\s*2026/i.test(combinedContent), 'Must never mention ETS 2026');
  assert.ok(
    !/\b(ETS|Hackers|YBM|Sinagong|Cambridge)\b/i.test(combinedContent),
    'Must remain 100% original with zero third-party copyrighted publisher names',
  );
  assert.ok(
    !/(đề\s+thi\s+AI|bộ\s+đề\s+AI|đề\s+AI|AI\s+TOEIC|TOEIC\s+AI)/i.test(combinedContent),
    'Must never attach "AI" onto exam titles or exam packs',
  );
  assert.ok(
    !/framer-motion/.test(indexPageSrc) && !/framer-motion/.test(slugPageSrc),
    'Knowledge Hub pages must use pure CSS with zero framer-motion',
  );
  assert.ok(slugPageSrc.includes('generateStaticParams'), 'Article page must export generateStaticParams');
  assert.ok(slugPageSrc.includes('generateMetadata'), 'Article page must export generateMetadata');
  assert.ok(slugPageSrc.includes("'@type': 'Article'"), 'Article page must emit JSON-LD Article schema');
});

test('Sprint C3: sitemap.ts, robots.ts, and MarketingFooter properly wire /kien-thuc and all 6 slugs', () => {
  const entries = sitemap();
  const urls = entries.map((e) => e.url);

  assert.ok(
    urls.some((u) => u.endsWith('/kien-thuc')),
    'sitemap.ts must include /kien-thuc',
  );
  for (const slug of EXPECTED_SLUGS) {
    assert.ok(
      urls.some((u) => u.endsWith(`/kien-thuc/${slug}`)),
      `sitemap.ts must include /kien-thuc/${slug}`,
    );
  }

  const robotsCfg = robots();
  const rules = Array.isArray(robotsCfg.rules) ? robotsCfg.rules : [robotsCfg.rules];
  const allow = rules.flatMap((r) => (Array.isArray(r.allow) ? r.allow : r.allow ? [r.allow] : []));
  assert.ok(allow.includes('/kien-thuc'), 'robots.ts allow list must include /kien-thuc');

  const footerSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/marketing/MarketingChrome.tsx'),
    'utf8',
  );
  assert.ok(footerSrc.includes('href="/kien-thuc"'), 'MarketingFooter must link to /kien-thuc');
  assert.ok(footerSrc.includes('Kiến thức TOEIC'), 'MarketingFooter must label link as Kiến thức TOEIC');
});
