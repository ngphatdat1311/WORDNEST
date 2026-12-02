// Chỉ hoạt động trên chính trang WordNest (nhận diện qua <meta name="wordnest-app">).
// Cầu nối hai chiều giữa chrome.storage.local (chỉ extension đọc được) và
// window.postMessage (cách duy nhất để nói chuyện với JS của trang web).

(() => {
  if (!document.querySelector('meta[name="wordnest-app"]')) return;

  function pushPendingWords() {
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
    // event.origin === window.location.origin đảm bảo chỉ tin message từ chính
    // trang đang chạy script này, không phải script lạ nào khác giả mạo.
    if (event.source !== window || event.origin !== window.location.origin) return;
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
