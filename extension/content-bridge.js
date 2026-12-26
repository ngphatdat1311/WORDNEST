// Chỉ hoạt động trên đúng origin chính thức của WordNest (kèm <meta name="wordnest-app">).
// Cầu nối hai chiều giữa chrome.storage.local (chỉ extension đọc được) và
// window.postMessage (cách duy nhất để nói chuyện với JS của trang web).

(() => {
  const ALLOWED_BRIDGE_ORIGINS = new Set([
    'https://wordnest.vn',
    'https://app.wordnest.vn',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ]);

  if (!ALLOWED_BRIDGE_ORIGINS.has(window.location.origin)) return;
  if (!document.querySelector('meta[name="wordnest-app"]')) return;

  function pushPendingWords() {
    if (!ALLOWED_BRIDGE_ORIGINS.has(window.location.origin)) return;
    chrome.storage.local.get('pendingWords', ({ pendingWords = [] }) => {
      window.postMessage(
        { source: 'wordnest-extension', type: 'PENDING_WORDS', words: pendingWords },
        window.location.origin
      );
    });
  }

  // Gửi ngay khi trang vừa tải xong
  pushPendingWords();

  // Nếu người dùng để tab WordNest mở và bôi đen từ ở tab khác, tự đồng bộ luôn
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.pendingWords) pushPendingWords();
  });

  // Lắng nghe yêu cầu đồng bộ lại (sau khi React hydrate) hoặc xóa từ đã xử lý
  window.addEventListener('message', (event) => {
    // Kiểm tra đồng thời exact origin allowlist + same-window source
    if (
      event.source !== window ||
      event.origin !== window.location.origin ||
      !ALLOWED_BRIDGE_ORIGINS.has(event.origin)
    ) {
      return;
    }
    const data = event.data;
    if (!data || data.source !== 'wordnest-page') return;
    if (data.type === 'REQUEST_PENDING_WORDS') {
      pushPendingWords();
      return;
    }
    if (data.type !== 'CONSUME_WORD') return;
    try {
      chrome.runtime.sendMessage({ type: 'REMOVE_WORD', word: data.word }, () => {
        void chrome.runtime.lastError;
      });
    } catch {
      // Extension context may be invalidated after reload
    }
  });
})();
