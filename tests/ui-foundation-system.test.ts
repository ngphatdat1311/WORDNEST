import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  getMobileMoreActiveLabel,
  getMobileMoreNavEntriesByGroup,
  getMobilePrimaryNavEntries,
  getNavEntriesByGroup,
  isMobileMoreTabActive,
  LEARNER_NAV_REGISTRY,
  MAX_MOBILE_PRIMARY_TABS,
  NAV_GROUPS,
  resolveCanvasContainerClass,
  resolveCanvasWidthPreset,
} from '../src/lib/app-navigation.ts';

const ROOT = process.cwd();

test('UI Foundation: Navigation Registry enforces 4 stable groups and locked 5-slot Mobile bottom bar', () => {
  assert.deepEqual(
    NAV_GROUPS.map((g) => g.key),
    ['study', 'skills', 'connect', 'personal']
  );

  // Unique IDs and testIds
  const ids = new Set(LEARNER_NAV_REGISTRY.map((e) => e.id));
  const testIds = new Set(LEARNER_NAV_REGISTRY.map((e) => e.testId));
  assert.equal(ids.size, LEARNER_NAV_REGISTRY.length);
  assert.equal(testIds.size, LEARNER_NAV_REGISTRY.length);

  // Locked 4 primary tabs + 1 fixed "Thêm" tab = 5 bottom tabs on Mobile
  const mobilePrimary = getMobilePrimaryNavEntries();
  assert.equal(mobilePrimary.length, MAX_MOBILE_PRIMARY_TABS);
  assert.deepEqual(
    mobilePrimary.map((e) => e.shortLabel),
    ['Hôm nay', 'Hành trình', 'Luyện đề', 'Từ vựng']
  );

  // Secondary items live in grouped Mobile "Thêm" sheet
  assert.deepEqual(
    getMobileMoreNavEntriesByGroup('skills').map((e) => e.id),
    ['dictation']
  );
  assert.deepEqual(
    getMobileMoreNavEntriesByGroup('connect').map((e) => e.id),
    ['messages']
  );
  assert.deepEqual(
    getMobileMoreNavEntriesByGroup('personal').map((e) => e.id),
    ['progress']
  );

  // Desktop groups cover every registered workspace
  const totalGrouped = NAV_GROUPS.reduce(
    (sum, g) => sum + getNavEntriesByGroup(g.key).length,
    0
  );
  assert.equal(totalGrouped, LEARNER_NAV_REGISTRY.length);
});

test('UI Foundation: Mobile More active state & canvas width presets resolve consistently', () => {
  assert.equal(isMobileMoreTabActive('home'), false);
  assert.equal(isMobileMoreTabActive('journey'), false);
  assert.equal(isMobileMoreTabActive('exam'), false);
  assert.equal(isMobileMoreTabActive('flashcard'), false);

  assert.equal(isMobileMoreTabActive('dictation'), true);
  assert.equal(isMobileMoreTabActive('messages'), true);
  assert.equal(isMobileMoreTabActive('progress'), true);

  assert.equal(getMobileMoreActiveLabel('home'), 'Thêm');
  assert.equal(getMobileMoreActiveLabel('dictation'), 'Nghe chép');
  assert.equal(getMobileMoreActiveLabel('messages'), 'Tin nhắn');
  assert.equal(getMobileMoreActiveLabel('progress'), 'Kết quả');

  assert.equal(resolveCanvasWidthPreset('messages'), 'full_bleed');
  assert.equal(resolveCanvasWidthPreset('exam'), 'wide');
  assert.equal(resolveCanvasWidthPreset('dictation'), 'wide');
  assert.equal(resolveCanvasWidthPreset('game'), 'wide');
  assert.equal(resolveCanvasWidthPreset('progress'), 'narrow');
  assert.equal(resolveCanvasWidthPreset('home'), 'standard');
  assert.equal(resolveCanvasWidthPreset('journey'), 'standard');

  assert.ok(resolveCanvasContainerClass('messages').includes('px-0'));
  assert.ok(resolveCanvasContainerClass('exam').includes('max-w-6xl'));
  assert.ok(resolveCanvasContainerClass('progress').includes('max-w-4xl'));
});

test('UI Foundation: globals.css defines semantic light & dark tokens, focus-visible & reduced-motion', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src/app/globals.css'), 'utf8');
  const darkSplit = css.indexOf('[data-theme="dark"]');
  assert.ok(darkSplit > 0, 'globals.css must declare [data-theme="dark"]');

  const lightSection = css.slice(0, darkSplit);
  const darkSection = css.slice(darkSplit);

  const requiredTokens = [
    '--bg:',
    '--card:',
    '--text:',
    '--text2:',
    '--text3:',
    '--border:',
    '--border2:',
    '--accent:',
    '--accent-text:',
    '--accent-soft:',
    '--amber:',
    '--amber-soft:',
    '--amber-text:',
    '--amber-border:',
    '--green:',
    '--green-soft:',
    '--green-text:',
    '--green-border:',
    '--red:',
    '--red-soft:',
    '--red-text:',
    '--red-border:',
    '--blue-border:',
    '--surface-subtle:',
    '--surface-elevated:',
    '--locked-bg:',
    '--locked-border:',
    '--locked-text:',
    '--backdrop:',
    '--focus-ring:',
  ];

  for (const token of requiredTokens) {
    assert.ok(lightSection.includes(token), `Light theme missing token ${token}`);
    assert.ok(darkSection.includes(token), `Dark theme missing token ${token}`);
  }

  assert.ok(css.includes(':focus-visible'), 'globals.css must define keyboard :focus-visible ring');
  assert.ok(css.includes('prefers-reduced-motion: reduce'), 'globals.css must respect prefers-reduced-motion');
});
