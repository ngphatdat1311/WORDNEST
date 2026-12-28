import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = process.cwd();
const readRel = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Mandatory Update Gate — Electron updater-bridge emits mandatory:true and schedules periodic/focus checks', () => {
  const bridgeSrc = readRel('electron/updater-bridge.js');
  assert.match(bridgeSrc, /status:\s*'available',\s*\n\s*mandatory:\s*true/);
  assert.match(bridgeSrc, /status:\s*'downloaded',\s*\n\s*mandatory:\s*true/);
  assert.match(bridgeSrc, /AUTO_RECHECK_INTERVAL_MS/);
  assert.match(bridgeSrc, /browser-window-focus/);
});

test('Mandatory Update Gate — UpdateNoticeModal locks close/Escape/backdrop/defer when mandatory=true and keeps retry fallback', () => {
  const modalSrc = readRel('src/components/UpdateNoticeModal.tsx');
  assert.match(modalSrc, /const isLocked = Boolean\(mandatory \|\| isInstalling\);/);
  assert.match(modalSrc, /if \(e\.key === 'Escape' && !isLocked\)/);
  assert.match(modalSrc, /if \(!isLocked\) onClose\(\);/);
  assert.match(modalSrc, /\{!mandatory && \(\s*<button/);
  assert.ok(modalSrc.includes('update-mandatory-badge'), 'Must expose mandatory badge testId');
  assert.ok(modalSrc.includes('Thử tải & cài lại'), 'Must provide retry CTA on download error');
  assert.ok(modalSrc.includes('Tải bộ cài thủ công'), 'Must provide manual GitHub download link');
});

test('Mandatory Update Gate — AppShell enforces global UpdateNoticeModal across Login, Admin & Learner views', () => {
  const appShellSrc = readRel('src/components/AppShell.tsx');
  const updaterHookSrc = readRel('src/components/shell/useAppUpdater.ts');

  assert.match(updaterHookSrc, /isMandatoryUpdate/);
  assert.match(updaterHookSrc, /if \(!nextOpen && isMandatoryUpdate\) return;/);

  const overlayMounts = (appShellSrc.match(/\{globalUpdateOverlay\}/g) || []).length;
  assert.equal(
    overlayMounts,
    3,
    'globalUpdateOverlay must be mounted across LoginGate, AdminPortalShell, and Learner workspace'
  );
  assert.match(appShellSrc, /mandatory=\{updater\.isMandatoryUpdate\}/);
});
