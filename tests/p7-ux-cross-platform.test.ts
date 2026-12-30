import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createRequire } from 'node:module';

const ROOT = process.cwd();
const require = createRequire(import.meta.url);

test('UX-009: Electron computeInitialWindowBounds clamps initial size to display workAreaSize', () => {
  const { computeInitialWindowBounds } = require(path.join(ROOT, 'electron/window.js'));

  assert.deepEqual(computeInitialWindowBounds(null), {
    width: 1240,
    height: 840,
    minWidth: 480,
    minHeight: 620,
  });

  // 1366x728 student laptop work area -> height clamped below 728, width stays <= 1240
  const laptop = computeInitialWindowBounds({ width: 1366, height: 728 });
  assert.equal(laptop.width, 1240);
  assert.equal(laptop.height, 696);

  // Small 1024x640 work area -> clamped to minHeight 620
  const small = computeInitialWindowBounds({ width: 1024, height: 640 });
  assert.equal(small.width, 992);
  assert.equal(small.height, 620);

  // Wide 1920x1040 display -> capped at default 1240x840
  const wide = computeInitialWindowBounds({ width: 1920, height: 1040 });
  assert.equal(wide.width, 1240);
  assert.equal(wide.height, 840);
});

test('UX-009: Electron createMainWindow recovers from did-fail-load / render-process-gone and supports reload shortcuts', () => {
  const { createMainWindow } = require(path.join(ROOT, 'electron/window.js'));

  const wcListeners = new Map<string, (...args: unknown[]) => void>();
  let visible = false;
  let loadCount = 0;
  let reloadCount = 0;
  let forceReloadCount = 0;
  const errorBoxes: Array<{ title: string; content: string }> = [];

  class FakeBrowserWindow {
    opts: Record<string, unknown>;
    webContents = {
      setWindowOpenHandler: () => {},
      on: (event: string, fn: (...args: unknown[]) => void) => {
        wcListeners.set(event, fn);
      },
      getZoomFactor: () => 1.0,
      setZoomFactor: () => {},
      reload: () => {
        reloadCount += 1;
      },
      reloadIgnoringCache: () => {
        forceReloadCount += 1;
      },
      navigationHistory: {
        canGoBack: () => false,
        canGoForward: () => false,
        goBack: () => {},
        goForward: () => {},
      },
    };
    constructor(opts: Record<string, unknown>) {
      this.opts = opts;
    }
    once() {}
    on() {}
    isDestroyed() {
      return false;
    }
    isVisible() {
      return visible;
    }
    show() {
      visible = true;
    }
    isFullScreen() {
      return false;
    }
    setFullScreen() {}
    loadURL() {
      loadCount += 1;
      return Promise.resolve();
    }
  }

  const win = createMainWindow({
    BrowserWindow: FakeBrowserWindow,
    Menu: { buildFromTemplate: () => ({ popup: () => {} }) },
    shell: { openExternal: () => Promise.resolve() },
    screen: { getPrimaryDisplay: () => ({ workAreaSize: { width: 1366, height: 728 } }) },
    dialog: {
      showErrorBox: (title: string, content: string) => {
        errorBoxes.push({ title, content });
      },
    },
    appUrl: 'http://127.0.0.1:43210/?app=1',
    getAllowedAppOrigin: () => 'http://127.0.0.1:43210',
    isSafeExternalUrl: () => true,
  });

  assert.equal(win.opts.height, 696);
  assert.equal(loadCount, 1);

  // Benign ERR_ABORTED (-3) must not trigger failure recovery
  const onFailLoad = wcListeners.get('did-fail-load');
  assert.ok(onFailLoad, 'did-fail-load handler must be registered');
  onFailLoad!({}, -3, 'ERR_ABORTED', 'http://127.0.0.1:43210', true);
  assert.equal(visible, false);
  assert.equal(errorBoxes.length, 0);

  // Real failure shows hidden window and schedules retry; second failure shows error box
  onFailLoad!({}, -102, 'ERR_CONNECTION_REFUSED', 'http://127.0.0.1:43210', true);
  assert.equal(visible, true, 'Hidden window must become visible on load failure');
  assert.equal(errorBoxes.length, 0, 'First failure should retry before showing error dialog');

  const onRenderGone = wcListeners.get('render-process-gone');
  assert.ok(onRenderGone, 'render-process-gone handler must be registered');
  onRenderGone!({}, { reason: 'crashed' });
  assert.equal(errorBoxes.length, 1, 'Repeated failure should surface Vietnamese error dialog');

  // Verify F5 and Ctrl+R reload shortcuts on non-macOS
  const onBeforeInput = wcListeners.get('before-input-event');
  if (process.platform !== 'darwin') {
    assert.ok(onBeforeInput, 'before-input-event handler must be registered on Linux/Windows');
    let prevented = false;
    const ev = { preventDefault: () => { prevented = true; } };
    onBeforeInput!(ev, { type: 'keyDown', key: 'F5', control: false, alt: false, meta: false, shift: false });
    assert.equal(prevented, true);
    assert.equal(reloadCount, 1);

    onBeforeInput!(ev, { type: 'keyDown', key: 'r', control: true, alt: false, meta: false, shift: true });
    assert.equal(forceReloadCount, 1);
  }
});

test('UX-008: PWA service worker precaches anonymous /?app=1 start_url and preserves it across logout cache clear', () => {
  const swSource = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/manifest.json'), 'utf8'));

  assert.equal(manifest.start_url, '/?app=1');
  assert.match(swSource, /PRECACHE_URLS\s*=\s*\[[\s\S]*'\/\?app=1'/);
  assert.match(swSource, /credentials:\s*'omit'/);
  assert.match(swSource, /isAnonymousAppShell\s*=\s*pathname\s*===\s*'\/'\s*&&\s*parsed\.search\s*===\s*'\?app=1'/);
  assert.match(swSource, /caches\.match\('\/\?app=1'\)/);
});

test('UX-001/004/005/007/012: CSS focus-visible, WCAG AA contrast tokens, and A11y guards remain intact', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src/app/globals.css'), 'utf8');
  assert.match(
    css,
    /\/\* UX-001:[\s\S]*:where\(a, button, input, select, textarea, \[tabindex\]\):focus-visible\s*\{/,
    'Unlayered :focus-visible rule must exist to override Tailwind v4 outline-none'
  );
  assert.match(css, /--teal-text:\s*#0F766E;/, 'Dark-mode light paper surface must override --teal-text');
  assert.match(css, /--accent-hover:\s*#83592B;/, 'Dark --accent-hover must meet >= 4.5:1 with white text');

  const flashcard = fs.readFileSync(path.join(ROOT, 'src/components/FlashcardView.tsx'), 'utf8');
  assert.match(flashcard, /e\.stopPropagation\(\);/, 'Flashcard keyDown must stopPropagation to prevent double-flip');

  const modal = fs.readFileSync(path.join(ROOT, 'src/components/ui/Modal.tsx'), 'utf8');
  assert.match(modal, /useModalEscape\(open && closeOnEscape, onClose\)/, 'Modal must use LIFO useModalEscape');

  const profileModal = fs.readFileSync(path.join(ROOT, 'src/components/AccountProfileModal.tsx'), 'utf8');
  assert.match(profileModal, /aria-label="Mật khẩu hiện tại"/);
  assert.match(profileModal, /aria-label="Mật khẩu mới"/);
  assert.match(profileModal, /aria-label="Nhập lại mật khẩu mới"/);
});
