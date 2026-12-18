// Service worker — quản lý hàng đợi từ đã chọn (chrome.storage.local.pendingWords)
// và đồng bộ số huy hiệu trên icon tiện ích.

const MENU_ID = 'wordnest-capture-selection';
// App desktop (Electron) mở 1 server cục bộ ở cổng này khi đang chạy — nếu gửi
// được nghĩa là app đang mở, từ sẽ vào thẳng app, không cần xếp hàng đợi.
const DESKTOP_APP_URL = 'http://127.0.0.1:51789';
const MAX_PENDING_WORDS = 200;

let queueChain = Promise.resolve();

function enqueueOp(fn) {
  const next = queueChain.then(fn, fn);
  queueChain = next.catch(() => {});
  return next;
}

function registerContextMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: 'Thêm "%s" vào WordNest',
      contexts: ['selection'],
    });
  });
}

chrome.runtime.onInstalled.addListener(() => {
  registerContextMenu();
  refreshBadge();
});

chrome.runtime.onStartup.addListener(() => {
  registerContextMenu();
  refreshBadge();
});

chrome.contextMenus.onClicked.addListener((info) => {
  if (info.menuItemId !== MENU_ID || !info.selectionText) return;
  void enqueueOp(() => captureWord(info.selectionText, info.pageUrl || ''));
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // Strictly accept messages only from our own extension contexts (content scripts / popup)
  if (sender?.id && sender.id !== chrome.runtime.id) {
    return false;
  }
  if (msg && msg.type === 'CAPTURE_WORD' && msg.word) {
    enqueueOp(() => captureWord(msg.word, msg.pageUrl || ''))
      .then((ok) => sendResponse({ ok: Boolean(ok) }))
      .catch(() => sendResponse({ ok: false }));
    return true;
  }
  if (msg && msg.type === 'FLUSH_QUEUE') {
    enqueueOp(() => flushPendingToDesktopApp())
      .then(() => sendResponse({ ok: true }))
      .catch(() => sendResponse({ ok: false }));
    return true;
  }
  if (msg && msg.type === 'REMOVE_WORD' && msg.word) {
    enqueueOp(() => removePendingWord(msg.word))
      .then(() => sendResponse({ ok: true }))
      .catch(() => sendResponse({ ok: false }));
    return true;
  }
  return false;
});

async function removePendingWord(rawWord) {
  const target = String(rawWord || '').trim().toLowerCase();
  if (!target) return;
  const { pendingWords = [] } = await chrome.storage.local.get('pendingWords');
  const next = pendingWords.filter((w) => String(w.word || '').trim().toLowerCase() !== target);
  if (next.length !== pendingWords.length) {
    await chrome.storage.local.set({ pendingWords: next });
  }
}

function sanitizeWord(raw) {
  return String(raw || '').trim().replace(/\s+/g, ' ').slice(0, 60);
}

function sanitizePageUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || ''));
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    // Strip query params and hash fragments to prevent leaking tokens/private query state
    return `${parsed.origin}${parsed.pathname}`.slice(0, 240);
  } catch {
    return '';
  }
}

async function captureWord(rawWord, rawPageUrl) {
  const word = sanitizeWord(rawWord);
  if (!word) return false;
  const pageUrl = sanitizePageUrl(rawPageUrl);

  // Write-ahead persist to chrome.storage.local FIRST so MV3 service worker suspension
  // during the 1.5s Desktop fetch can never lose a captured word.
  const { pendingWords = [] } = await chrome.storage.local.get('pendingWords');
  const exists = pendingWords.some((w) => String(w.word || '').toLowerCase() === word.toLowerCase());
  if (!exists) {
    pendingWords.push({ word, pageUrl, ts: Date.now() });
    if (pendingWords.length > MAX_PENDING_WORDS) {
      pendingWords.splice(0, pendingWords.length - MAX_PENDING_WORDS);
    }
    await chrome.storage.local.set({ pendingWords });
  }

  // Try delivering live to Desktop App; remove from storage only after HTTP 200 confirmation
  const sentToDesktopApp = await sendToDesktopApp(word, pageUrl);
  if (sentToDesktopApp) {
    await removePendingWord(word);
    await flushPendingToDesktopApp();
  }
  notifyCaptured(word, sentToDesktopApp);
  return true;
}

// Gọi khi: vừa capture 1 từ mới mà app đang mở (rất có thể các từ cũ trước đó
// app cũng đang chạy), hoặc khi người dùng mở popup tiện ích (lúc đó nhiều khả
// năng họ vừa mở app lên để xem). Mỗi từ gửi thành công sẽ bị xóa khỏi hàng đợi.
async function flushPendingToDesktopApp() {
  const { pendingWords = [] } = await chrome.storage.local.get('pendingWords');
  if (!pendingWords.length) return;
  const remaining = [];
  for (let i = 0; i < pendingWords.length; i++) {
    const item = pendingWords[i];
    const ok = await sendToDesktopApp(item.word, item.pageUrl);
    if (!ok) {
      // Desktop app is unreachable — stop immediately instead of waiting 1.5s × N items
      remaining.push(...pendingWords.slice(i));
      break;
    }
  }
  if (remaining.length !== pendingWords.length) {
    await chrome.storage.local.set({ pendingWords: remaining });
  }
}

async function sendToDesktopApp(word, pageUrl) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  try {
    const resp = await fetch(`${DESKTOP_APP_URL}/capture`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ word, pageUrl }),
      signal: controller.signal,
    });
    return resp.ok;
  } catch {
    return false; // app desktop không chạy — đây là tình huống bình thường, không phải lỗi
  } finally {
    clearTimeout(timer);
  }
}

function notifyCaptured(word, sentToDesktopApp) {
  if (!chrome.notifications) return;
  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: sentToDesktopApp ? 'Đã gửi vào WordNest' : 'Đã lưu vào hàng đợi',
    message: sentToDesktopApp
      ? `"${word}" — đã vào app WordNest đang mở.`
      : `"${word}" — mở app WordNest lên, từ sẽ tự vào ngay.`,
  });
}

// Mọi thay đổi của pendingWords (do background hoặc do content-bridge.js trên
// trang WordNest tự xóa sau khi xử lý) đều cập nhật lại số trên icon.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.pendingWords) refreshBadge();
});

async function refreshBadge() {
  const { pendingWords = [] } = await chrome.storage.local.get('pendingWords');
  const count = pendingWords.length;
  chrome.action.setBadgeText({ text: count ? String(count) : '' });
  chrome.action.setBadgeBackgroundColor({ color: '#C9993A' });
}
