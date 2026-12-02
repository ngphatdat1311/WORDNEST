function render() {
  // Hiển thị ngay danh sách hiện có, đồng thời thử đẩy các từ đang chờ vào app desktop nếu đang mở
  renderList();
  chrome.runtime.sendMessage({ type: 'FLUSH_QUEUE' }, () => {
    void chrome.runtime.lastError;
    renderList();
  });
}

function renderList() {
  chrome.storage.local.get('pendingWords', ({ pendingWords = [] }) => {
    const listEl = document.getElementById('list');
    if (!listEl) return;
    if (!pendingWords.length) {
      listEl.innerHTML = '<div class="empty">Hàng đợi đang trống ✨</div>';
      return;
    }
    const ul = document.createElement('ul');
    pendingWords.forEach((item) => {
      const li = document.createElement('li');
      const span = document.createElement('span');
      span.textContent = item.word;
      const btn = document.createElement('button');
      btn.className = 'rm';
      btn.textContent = '✕';
      btn.title = 'Xóa khỏi hàng đợi';
      btn.setAttribute('aria-label', `Xóa ${item.word}`);
      btn.addEventListener('click', () => removeWord(item.word));
      li.appendChild(span);
      li.appendChild(btn);
      ul.appendChild(li);
    });
    listEl.innerHTML = '';
    listEl.appendChild(ul);
  });
}

function removeWord(word) {
  chrome.runtime.sendMessage({ type: 'REMOVE_WORD', word }, () => {
    void chrome.runtime.lastError;
    renderList();
  });
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.pendingWords) {
    renderList();
  }
});

render();
