import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  COPYRIGHT_YEAR,
  OPERATOR_ADDRESS,
  OPERATOR_HOTLINE,
  OPERATOR_LEGAL_NAME,
  POLICY_EFFECTIVE_DATE,
  SUPPORT_EMAIL,
} from '../src/lib/app-config.ts';
import {
  BILLING_SKUS,
  CLUB_PRICE_PER_MEMBER_VND,
  FREE_TOEIC_SAMPLE_SET_COUNT,
  getPricingComparisonRows,
  getPricingPlanCards,
  getPublicCheckoutSkuOptions,
} from '../src/lib/billing-catalog.ts';
import { formatVnd } from '../src/lib/format.ts';
import { BILLING_SKUS as PAYOS_BILLING_SKUS } from '../src/lib/payos.server.ts';
import { FREE_SAMPLE_EXAM_IDS, PLAN_ENTITLEMENTS } from '../src/lib/plan-entitlements.ts';

const ROOT = process.cwd();

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('T10-04: BILLING_SKUS in payos.server.ts and billing-catalog.ts are identical SSOT and match PLAN_ENTITLEMENTS', () => {
  assert.strictEqual(PAYOS_BILLING_SKUS, BILLING_SKUS, 'payos.server.ts must re-export BILLING_SKUS from billing-catalog.ts');
  assert.equal(BILLING_SKUS.self_study_year.amountVnd, 149_000);
  assert.equal(PLAN_ENTITLEMENTS.self_study.priceText, '149k/năm');
  assert.equal(BILLING_SKUS.pro_month.amountVnd, 69_000);
  assert.equal(BILLING_SKUS.pro_quarter.amountVnd, 179_000);
  assert.equal(FREE_TOEIC_SAMPLE_SET_COUNT, 1);
  assert.ok(FREE_SAMPLE_EXAM_IDS.has('toeic-ai-450-t1-lc'));
  assert.ok(FREE_SAMPLE_EXAM_IDS.has('toeic-ai-450-t1-rc'));

  const checkoutOptions = getPublicCheckoutSkuOptions();
  const selfStudyOpt = checkoutOptions.find((o) => o.id === 'self_study_year');
  const proMonthOpt = checkoutOptions.find((o) => o.id === 'pro_month');
  const proQuarterOpt = checkoutOptions.find((o) => o.id === 'pro_quarter');
  assert.equal(selfStudyOpt?.priceText, formatVnd(BILLING_SKUS.self_study_year.amountVnd));
  assert.equal(proMonthOpt?.priceText, formatVnd(BILLING_SKUS.pro_month.amountVnd));
  assert.equal(proQuarterOpt?.priceText, formatVnd(BILLING_SKUS.pro_quarter.amountVnd));
});

test('T10-04: Pricing cards and comparison rows derive 100% from PLAN_ENTITLEMENTS & BILLING_SKUS with zero drift', () => {
  const cardsQuarterly = getPricingPlanCards('quarterly', false);
  const cardsMonthly = getPricingPlanCards('monthly', false);
  const rows = getPricingComparisonRows(false);

  const freeCard = cardsQuarterly.find((c) => c.id === 'free');
  const selfStudyCard = cardsQuarterly.find((c) => c.id === 'self_study');
  const proCardQ = cardsQuarterly.find((c) => c.id === 'pro');
  const proCardM = cardsMonthly.find((c) => c.id === 'pro');
  const clubCard = cardsQuarterly.find((c) => c.id === 'b2b');

  assert.ok(freeCard && selfStudyCard && proCardQ && proCardM && clubCard);
  assert.equal(freeCard.price, PLAN_ENTITLEMENTS.free.priceText);
  assert.equal(selfStudyCard.price, formatVnd(BILLING_SKUS.self_study_year.amountVnd));
  assert.equal(proCardQ.price, formatVnd(BILLING_SKUS.pro_quarter.amountVnd));
  assert.equal(proCardM.price, formatVnd(BILLING_SKUS.pro_month.amountVnd));
  assert.equal(clubCard.price, formatVnd(CLUB_PRICE_PER_MEMBER_VND));

  const freeJoined = freeCard.features.join(' | ');
  assert.ok(
    freeJoined.includes(`${PLAN_ENTITLEMENTS.free.tutorQuotaLimit} lượt hỏi Cô My/${PLAN_ENTITLEMENTS.free.tutorQuotaPeriod}`),
    'Free card must show 3 lượt/ngày from PLAN_ENTITLEMENTS'
  );
  assert.ok(
    freeJoined.includes(`${PLAN_ENTITLEMENTS.free.maxActiveDevices} thiết bị`),
    'Free card must show 2 thiết bị from PLAN_ENTITLEMENTS'
  );
  assert.ok(
    freeJoined.includes(`${PLAN_ENTITLEMENTS.free.maxFsrsWords} từ`) &&
      freeJoined.includes(`${PLAN_ENTITLEMENTS.free.maxCustomLessons} bài`),
    'Free card must reflect maxFsrsWords=100 and maxCustomLessons=5'
  );
  assert.ok(
    freeJoined.includes(`${PLAN_ENTITLEMENTS.free.staticExplanationFreeLimit} câu đầu`),
    'Free card must reflect staticExplanationFreeLimit=15'
  );
  assert.ok(
    freeJoined.includes(`${FREE_TOEIC_SAMPLE_SET_COUNT} bộ Đề Thực Chiến mẫu`),
    'Free card must reflect 1 sample TOEIC set from FREE_SAMPLE_EXAM_IDS'
  );
  assert.ok(!/20 lượt|1 máy|1 thiết bị|2 bộ/.test(freeJoined));

  const tutorRow = rows.find((r) => r.feature.includes('Hỏi Gia sư Cô My'));
  const aoedeRow = rows.find((r) => r.feature.includes('Aoede'));
  const byokRow = rows.find((r) => r.feature.includes('khóa Gemini cá nhân'));
  const deviceRow = rows.find((r) => r.feature.includes('thiết bị'));
  const fsrsRow = rows.find((r) => r.feature.includes('FSRS'));
  const customLessonRow = rows.find((r) => r.feature.includes('Nghe chép'));

  assert.equal(tutorRow?.free, `${PLAN_ENTITLEMENTS.free.tutorQuotaLimit} lượt / ${PLAN_ENTITLEMENTS.free.tutorQuotaPeriod}`);
  assert.equal(tutorRow?.pro, `${PLAN_ENTITLEMENTS.pro.tutorQuotaLimit} lượt / ${PLAN_ENTITLEMENTS.pro.tutorQuotaPeriod}`);
  assert.equal(aoedeRow?.free, `${PLAN_ENTITLEMENTS.free.aoedeQuotaLimit} lượt / ${PLAN_ENTITLEMENTS.free.tutorQuotaPeriod}`);
  assert.equal(aoedeRow?.pro, `${PLAN_ENTITLEMENTS.pro.aoedeQuotaLimit} lượt / ${PLAN_ENTITLEMENTS.pro.tutorQuotaPeriod}`);
  assert.equal(byokRow?.free, 'Không');
  assert.equal(byokRow?.selfStudy, 'Có');
  assert.equal(byokRow?.pro, 'Có');
  assert.equal(byokRow?.club, 'Có');
  assert.equal(deviceRow?.free, `${PLAN_ENTITLEMENTS.free.maxActiveDevices} thiết bị`);
  assert.equal(deviceRow?.selfStudy, `${PLAN_ENTITLEMENTS.self_study.maxActiveDevices} thiết bị`);
  assert.equal(deviceRow?.pro, `${PLAN_ENTITLEMENTS.pro.maxActiveDevices} thiết bị`);
  assert.equal(deviceRow?.club, `${PLAN_ENTITLEMENTS.club.maxActiveDevices} thiết bị`);
  assert.equal(fsrsRow?.free, `Tối đa ${PLAN_ENTITLEMENTS.free.maxFsrsWords} từ`);
  assert.equal(customLessonRow?.free, `Tối đa ${PLAN_ENTITLEMENTS.free.maxCustomLessons} bài`);
});

test('T10-04: No stale 119k, 20 lượt, 1 máy, 2 bộ đề, or © 2027 remain in pricing, legal, OpenGraph, or checkout sources', () => {
  const checkedFiles = [
    'src/components/marketing/PricingInteractive.tsx',
    'src/components/marketing/EarlyBirdWaitlistCard.tsx',
    'src/components/marketing/MarketingChrome.tsx',
    'src/components/BillingCheckoutModal.tsx',
    'src/app/opengraph-image.tsx',
    'src/app/bang-gia/page.tsx',
    'src/app/dieu-khoan/page.tsx',
    'src/app/chinh-sach-bao-mat/page.tsx',
    'src/app/chinh-sach-hoan-tien/page.tsx',
    'src/app/huong-dan/page.tsx',
    'src/app/gioi-thieu/page.tsx',
  ];

  for (const rel of checkedFiles) {
    const src = readSrc(rel);
    assert.ok(!/119k|119\.000/i.test(src), `${rel} must not contain stale 119k / 119.000 price`);
    assert.ok(!/20 lượt/.test(src), `${rel} must not contain stale "20 lượt" tutor quota`);
    assert.ok(!/['"]1 máy['"]|Sử dụng trên 1 thiết bị/.test(src), `${rel} must not state 1-device limit`);
    assert.ok(!/\b2 bộ mẫu|\b2 bộ Đề|\b2 bộ đề/.test(src), `${rel} must not state 2 sample exam sets`);
    assert.ok(!/©\s*2027/.test(src), `${rel} must not contain stale © 2027 copyright`);
  }

  const ogSrc = readSrc('src/app/opengraph-image.tsx');
  assert.ok(ogSrc.includes('PLAN_ENTITLEMENTS') && ogSrc.includes('BILLING_SKUS'), 'opengraph-image.tsx must read price from SSOT');

  const pricingSrc = readSrc('src/components/marketing/PricingInteractive.tsx');
  assert.ok(pricingSrc.includes('getPricingPlanCards') && pricingSrc.includes('getPricingComparisonRows'));

  const modalSrc = readSrc('src/components/BillingCheckoutModal.tsx');
  assert.ok(modalSrc.includes('getPublicCheckoutSkuOptions'));
});

test('T3-02: TOEIC-First positioning omits IELTS marketing claims when SHOW_IELTS_TRACK=false and cleans IELTS copy', () => {
  const cardsNoIelts = getPricingPlanCards('quarterly', false);
  const rowsNoIelts = getPricingComparisonRows(false);
  const allTextNoIelts = [
    ...cardsNoIelts.flatMap((c) => [c.name, c.desc, ...c.features]),
    ...rowsNoIelts.flatMap((r) => [r.feature, r.free, r.selfStudy, r.pro, r.club]),
  ].join('\n');
  assert.ok(!/IELTS/i.test(allTextNoIelts), 'Pricing data must not advertise IELTS when SHOW_IELTS_TRACK=false');

  // When SHOW_IELTS_TRACK=true, Wave-2 IELTS S&W row appears accurately (Free = —, Pro = 15 lượt / tháng)
  const rowsWithIelts = getPricingComparisonRows(true);
  const swRow = rowsWithIelts.find((r) => r.feature.includes('IELTS Nói & Viết'));
  assert.ok(swRow, 'IELTS S&W row should appear when SHOW_IELTS_TRACK=true');
  assert.equal(swRow.free, '—', 'Free swGradeLimit is 0 so must not advertise 1 lượt thử');
  assert.equal(swRow.pro, `${PLAN_ENTITLEMENTS.pro.swGradeLimit} lượt / tháng`);

  const dictationSrc = readSrc('src/components/DictationView.tsx');
  assert.ok(dictationSrc.includes('SHOW_IELTS_TRACK'), 'DictationView must gate IELTS labels behind SHOW_IELTS_TRACK');
  assert.ok(!dictationSrc.includes('>Nạp MP3 + SRT (IELTS)<'), 'DictationView must not unconditionally render IELTS button');
  assert.ok(!dictationSrc.includes('>Audio IELTS / MP3<'), 'DictationView must not unconditionally render IELTS audio badge');

  const homeSrc = readSrc('src/components/HomeView.tsx');
  assert.ok(homeSrc.includes('SHOW_IELTS_TRACK'), 'HomeView must gate IELTS copy behind SHOW_IELTS_TRACK');
});

test('T10-05: Legal operator info, COPYRIGHT_YEAR=2026, POLICY_EFFECTIVE_DATE=26/12/2026 & /huong-dan Gemini path', () => {
  assert.equal(COPYRIGHT_YEAR, 2026);
  assert.equal(POLICY_EFFECTIVE_DATE, '26/12/2026');
  assert.ok(OPERATOR_LEGAL_NAME.length > 5);
  assert.ok(OPERATOR_ADDRESS.length > 5);
  assert.ok(OPERATOR_HOTLINE.length > 5);
  assert.ok(SUPPORT_EMAIL.includes('@'));

  const chromeSrc = readSrc('src/components/marketing/MarketingChrome.tsx');
  assert.ok(chromeSrc.includes('COPYRIGHT_YEAR'));
  assert.ok(chromeSrc.includes('OPERATOR_LEGAL_NAME'));
  assert.ok(chromeSrc.includes('OPERATOR_ADDRESS'));
  assert.ok(chromeSrc.includes('OPERATOR_HOTLINE'));

  for (const legalRel of [
    'src/app/dieu-khoan/page.tsx',
    'src/app/chinh-sach-bao-mat/page.tsx',
    'src/app/chinh-sach-hoan-tien/page.tsx',
  ]) {
    const src = readSrc(legalRel);
    assert.ok(src.includes('POLICY_EFFECTIVE_DATE'), `${legalRel} must use POLICY_EFFECTIVE_DATE`);
    assert.ok(src.includes('OPERATOR_LEGAL_NAME'), `${legalRel} must display OPERATOR_LEGAL_NAME`);
    assert.ok(src.includes('OPERATOR_ADDRESS'), `${legalRel} must display OPERATOR_ADDRESS`);
    assert.ok(src.includes('OPERATOR_HOTLINE'), `${legalRel} must display OPERATOR_HOTLINE`);
    assert.ok(src.includes('SUPPORT_EMAIL'), `${legalRel} must display SUPPORT_EMAIL`);
  }

  const guideSrc = readSrc('src/app/huong-dan/page.tsx');
  assert.ok(!guideSrc.includes('Kết quả học'), '/huong-dan must not tell users to delete Gemini key in Kết quả học');
  assert.ok(guideSrc.includes('Hồ sơ &amp; Cài đặt') || guideSrc.includes('Hồ sơ & Cài đặt'));
});

test('T3-09: Brand rule compliance — no AI labels attached to exams or roadmap in UI', () => {
  const adminPromptSrc = readSrc('src/components/admin/AdminAiPromptPanel.tsx');
  assert.ok(!adminPromptSrc.includes('Đề AI biên soạn'));
  assert.ok(!adminPromptSrc.includes('do AI tạo'));
  assert.ok(!adminPromptSrc.includes('Xuất bản mục AI'));
  assert.ok(!adminPromptSrc.includes('TOEIC AI'));
  assert.ok(adminPromptSrc.includes('Bộ đề độc quyền WordNest'));
  assert.ok(adminPromptSrc.includes('Xuất bản đề độc quyền'));
  // Ensure internal exam IDs are preserved for user progress compatibility
  assert.ok(adminPromptSrc.includes('toeic-ai-${code}-t${safeTestNum}-lc'));

  const roadmapSrc = readSrc('src/components/exam/ExamRoadmapMindMap.tsx');
  assert.ok(!roadmapSrc.includes('Học kèm AI'));
  assert.ok(roadmapSrc.includes('Học kèm Cô My'));

  const scanDirs = [path.join(ROOT, 'src/components'), path.join(ROOT, 'src/app')];
  const forbiddenPatterns = [/Đề AI biên soạn/i, /do AI tạo/i, /Xuất bản mục AI/i, /Học kèm AI/i, /bộ đề AI/i, /đề thi AI/i];

  function walk(dir: string): string[] {
    const out: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...walk(full));
      else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
    }
    return out;
  }

  for (const dir of scanDirs) {
    for (const file of walk(dir)) {
      const text = fs.readFileSync(file, 'utf8');
      for (const re of forbiddenPatterns) {
        assert.ok(!re.test(text), `Brand violation ${re} found in ${path.relative(ROOT, file)}`);
      }
    }
  }
});
