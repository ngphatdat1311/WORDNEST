import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function readProjectFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('Phase 2: AppShell streamlines primary navigation to exactly 5 core destinations', () => {
  const appShell = readProjectFile('src/components/AppShell.tsx');

  const expectedNavIds = ['nav-home', 'nav-vocab', 'nav-exam', 'nav-dictation', 'nav-progress'];
  for (const id of expectedNavIds) {
    assert.equal(
      appShell.includes(`testId: '${id}'`),
      true,
      `AppShell should define primary nav item ${id}`
    );
  }

  // Ensure the old 3-group / 10-item sidebar array is removed
  assert.equal(
    appShell.includes('const sidebarGroups'),
    false,
    'Old 10-item sidebarGroups should be replaced by primaryNavItems'
  );
  // Ensure VocabHubView is wired for all vocab sub-tabs
  assert.equal(appShell.includes('<VocabHubView />'), true);
});

test('Phase 2: VocabHubView unifies Review, Starter Decks, Wordlist, Quick Practice, and Add Word', () => {
  const hub = readProjectFile('src/components/VocabHubView.tsx');

  for (const required of [
    'vocab-hub-view',
    'vocab-hub-tab-${tab.id}',
    "id: 'review'",
    "id: 'decks'",
    "id: 'wordlist'",
    "id: 'practice'",
    'vocab-hub-add-btn',
    'vocab-practice-${item.id}',
    "id: 'quiz'",
    "id: 'spelling'",
    "id: 'game'",
    'vocab-starter-decks-shelf',
  ]) {
    assert.equal(hub.includes(required), true, `VocabHubView must include ${required}`);
  }
});
