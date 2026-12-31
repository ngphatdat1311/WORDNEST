import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import robots from '../src/app/robots.ts';
import sitemap from '../src/app/sitemap.ts';
import { buildFsrs7DayForecast } from '../src/lib/toeic-analytics.ts';
import {
  TOEIC_LISTENING_SCALE,
  TOEIC_READING_SCALE,
  convertToeicRawToScaled,
  mapToeicTotalToCefr,
} from '../src/lib/toeic-score-scale.ts';

const ROOT = process.cwd();

test('Wave 3B: convertToeicRawToScaled handles boundaries 0/0, 50/50, 100/100 and clamping', () => {
  const zero = convertToeicRawToScaled(0, 0);
  assert.equal(zero.listeningScaled, 5);
  assert.equal(zero.readingScaled, 5);
  assert.equal(zero.totalScaled, 10);
  assert.equal(zero.cefr.level, 'A1');
  assert.equal(zero.recommendation.band, '450-550');

  const mid = convertToeicRawToScaled(50, 50);
  assert.equal(mid.listeningScaled, 255);
  assert.equal(mid.readingScaled, 225);
  assert.equal(mid.totalScaled, 480);
  assert.equal(mid.cefr.level, 'A2');
  assert.equal(mid.recommendation.band, '450-550');

  const max = convertToeicRawToScaled(100, 100);
  assert.equal(max.listeningScaled, 495);
  assert.equal(max.readingScaled, 495);
  assert.equal(max.totalScaled, 990);
  assert.equal(max.cefr.level, 'C1');
  assert.equal(max.recommendation.band, '850-990');

  const clamped = convertToeicRawToScaled(-10, 150);
  assert.equal(clamped.listeningRaw, 0);
  assert.equal(clamped.readingRaw, 100);
  assert.equal(clamped.listeningScaled, 5);
  assert.equal(clamped.readingScaled, 495);
  assert.equal(clamped.balanceStatus, 'reading_stronger');

  const nanSafe = convertToeicRawToScaled(Number.NaN, Number.POSITIVE_INFINITY);
  assert.equal(nanSafe.listeningRaw, 0);
  assert.equal(nanSafe.readingRaw, 0);
  assert.equal(nanSafe.totalScaled, 10);
});

test('Wave 3B: TOEIC conversion scales are monotonically non-decreasing and multiples of 5', () => {
  assert.equal(TOEIC_LISTENING_SCALE.length, 101);
  assert.equal(TOEIC_READING_SCALE.length, 101);

  for (let i = 0; i <= 100; i++) {
    assert.equal(TOEIC_LISTENING_SCALE[i] % 5, 0);
    assert.equal(TOEIC_READING_SCALE[i] % 5, 0);
    if (i > 0) {
      assert.ok(
        TOEIC_LISTENING_SCALE[i] >= TOEIC_LISTENING_SCALE[i - 1],
        `Listening scale dipped at raw=${i}`
      );
      assert.ok(
        TOEIC_READING_SCALE[i] >= TOEIC_READING_SCALE[i - 1],
        `Reading scale dipped at raw=${i}`
      );
    }
  }
});

test('Wave 3B: CEFR mapping and balance/band recommendations cover all tiers', () => {
  assert.equal(mapToeicTotalToCefr(150).level, 'A1');
  assert.equal(mapToeicTotalToCefr(450).level, 'A2');
  assert.equal(mapToeicTotalToCefr(650).level, 'B1');
  assert.equal(mapToeicTotalToCefr(850).level, 'B2');
  assert.equal(mapToeicTotalToCefr(960).level, 'C1');

  const band600 = convertToeicRawToScaled(65, 60);
  assert.equal(band600.recommendation.band, '600-700');

  const band750 = convertToeicRawToScaled(78, 75);
  assert.equal(band750.recommendation.band, '750-850');

  const listeningHeavy = convertToeicRawToScaled(85, 50);
  assert.equal(listeningHeavy.balanceStatus, 'listening_stronger');
  assert.ok(listeningHeavy.scoreDiff > 35);
});

test('Wave 3B: buildFsrs7DayForecast accurately counts overdue, today, T+1..T+6, and skips suspended/future cards', () => {
  // 2026-12-31 12:00 Asia/Ho_Chi_Minh (05:00 UTC)
  const nowMs = Date.UTC(2026, 11, 31, 5, 0, 0);

  const forecast = buildFsrs7DayForecast(
    [
      { srsDue: '2026-12-28' }, // overdue (-3) -> today + overdue
      { srsDue: '2026-12-30' }, // overdue (-1) -> today + overdue
      { srsDue: '2026-12-31' }, // today (0)
      { srsDue: undefined }, // unscheduled -> today (not overdue)
      { srsDue: '2027-01-01' }, // tomorrow (+1)
      { srsDue: '2027-01-01' }, // tomorrow (+1)
      { srsDue: '2027-01-02' }, // T+2
      { srsDue: '2027-01-04' }, // T+4
      { srsDue: '2027-01-06' }, // T+6
      { srsDue: '2027-01-07' }, // T+7 -> outside 7-day window
      { srsDue: '2026-12-31', suspended: true }, // suspended -> ignored
    ],
    nowMs
  );

  assert.equal(forecast.days.length, 7);
  assert.deepEqual(
    forecast.days.map((d) => d.label),
    ['Hôm nay', 'Ngày mai', 'T+2', 'T+3', 'T+4', 'T+5', 'T+6']
  );
  assert.deepEqual(
    forecast.days.map((d) => d.count),
    [4, 2, 1, 0, 1, 0, 1]
  );
  assert.equal(forecast.todayCount, 4);
  assert.equal(forecast.overdueCount, 2);
  assert.equal(forecast.total7Days, 9);
  assert.equal(forecast.peakDayCount, 4);
  assert.equal(forecast.activeWordCount, 10);
  assert.equal(forecast.loadLevel, 'light');
  assert.ok(forecast.pacingAdviceVi.length > 20);

  const emptyForecast = buildFsrs7DayForecast([], nowMs);
  assert.equal(emptyForecast.loadLevel, 'empty');
  assert.equal(emptyForecast.total7Days, 0);

  const heavyWords = Array.from({ length: 30 }, () => ({ srsDue: '2026-12-25' }));
  const heavyForecast = buildFsrs7DayForecast(heavyWords, nowMs);
  assert.equal(heavyForecast.loadLevel, 'heavy');
  assert.equal(heavyForecast.overdueCount, 30);
  assert.equal(heavyForecast.todayCount, 30);
});

test('Wave 3B: sitemap.ts and robots.ts publish /tinh-diem-toeic and page adheres to brand/perf rules', () => {
  const sitemapEntries = sitemap();
  assert.ok(
    sitemapEntries.some((entry) => entry.url.endsWith('/tinh-diem-toeic')),
    'sitemap.ts must include /tinh-diem-toeic'
  );

  const robotsCfg = robots();
  const rules = Array.isArray(robotsCfg.rules) ? robotsCfg.rules : [robotsCfg.rules];
  const allowed = rules.flatMap((r) => (Array.isArray(r.allow) ? r.allow : r.allow ? [r.allow] : []));
  assert.ok(allowed.includes('/tinh-diem-toeic'), 'robots.ts must allow /tinh-diem-toeic');

  const pageSrc = fs.readFileSync(path.join(ROOT, 'src/app/tinh-diem-toeic/page.tsx'), 'utf8');
  const calcSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/marketing/ToeicScoreCalculator.tsx'),
    'utf8'
  );
  assert.ok(pageSrc.includes('buildFaqPageJsonLd'), 'Page must include FAQPage JSON-LD');
  assert.ok(!calcSrc.includes('framer-motion'), 'Calculator must not import framer-motion');
  assert.ok(!pageSrc.includes('framer-motion'), 'Page must not import framer-motion');
  assert.ok(!/\bBYOK\b/i.test(pageSrc), 'Page must not expose BYOK jargon');
  assert.ok(!/\bBYOK\b/i.test(calcSrc), 'Calculator must not expose BYOK jargon');
});
