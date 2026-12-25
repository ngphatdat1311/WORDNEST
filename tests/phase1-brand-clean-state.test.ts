import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function readProjectFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('Phase 1: fresh store has zero hardcoded fake/demo default words', () => {
  const storeSrc = readProjectFile('src/store/useWordNestStore.ts');
  assert.equal(
    storeSrc.includes("id: 'w_def_1'"),
    false,
    'useWordNestStore.ts must not ship fake demo seed words with fabricated seen/mastery counts'
  );
  assert.equal(
    storeSrc.includes('const INITIAL_EMPTY_WORDS: WordItem[] = [];'),
    true,
    'useWordNestStore.ts should initialize fresh accounts with an empty word list'
  );
  assert.equal(
    storeSrc.includes('isUntouchedLegacySeedWords'),
    true,
    'persist.merge should auto-clean untouched legacy w_def_* seed words'
  );
});

test('Phase 1: public brand metadata & UI contain zero legacy competitor branding (DOL)', () => {
  const filesToAudit = [
    'src/app/layout.tsx',
    'public/manifest.json',
    'package.json',
    'src/components/CommandPalette.tsx',
    'src/components/dictation/AudioUploadModal.tsx',
  ];

  for (const relPath of filesToAudit) {
    const content = readProjectFile(relPath);
    assert.equal(
      /\bDOL\b/i.test(content),
      false,
      `${relPath} must not contain legacy competitor brand reference "DOL"`
    );
  }
});

test('Phase 1: light theme background & PWA manifest theme_color are unified (#F5F0E6)', () => {
  const css = readProjectFile('src/app/globals.css');
  const layout = readProjectFile('src/app/layout.tsx');
  const manifest = JSON.parse(readProjectFile('public/manifest.json')) as {
    background_color?: string;
    theme_color?: string;
    name?: string;
  };

  assert.match(css, /--bg:\s*#F5F0E6/i);
  assert.match(layout, /#F5F0E6/i);
  assert.equal(manifest.background_color, '#F5F0E6');
  assert.equal(manifest.theme_color, '#F5F0E6');
  assert.match(manifest.name || '', /WordNest/i);
});
