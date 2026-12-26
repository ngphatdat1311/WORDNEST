function render() {
  renderList();
  renderPairingStatus();
  chrome.runtime.sendMessage({ type: 'FLUSH_QUEUE' }, () => {
    void chrome.runtime.lastError;
    renderList();
    renderPairingStatus();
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

function renderPairingStatus() {
  chrome.storage.local.get(
    ['capturePairingToken', 'lastDesktopAuthError'],
    ({ capturePairingToken = '', lastDesktopAuthError = false }) => {
      const inputEl = document.getElementById('pairing-token-input');
      const statusEl = document.getElementById('pairing-status');
      if (inputEl && document.activeElement !== inputEl) {
        inputEl.value = capturePairingToken ? '••••••••••••••••' : '';
      }
      if (!statusEl) return;
      if (!capturePairingToken) {
        statusEl.className = 'status';
        statusEl.textContent = 'Chưa ghép Desktop (vẫn đồng bộ tự động với web wordnest.vn).';
      } else if (lastDesktopAuthError) {
        statusEl.className = 'status err';
        statusEl.textContent = '⚠ Token không khớp với WordNest Desktop (401). Hãy dán lại.';
      } else {
        statusEl.className = 'status';
        statusEl.textContent = '✓ Đã lưu Pairing Token cho WordNest Desktop.';
      }
    }
  );
}

function removeWord(word) {
  chrome.runtime.sendMessage({ type: 'REMOVE_WORD', word }, () => {
    void chrome.runtime.lastError;
    renderList();
  });
}

function bindControls() {
  const enableBtn = document.getElementById('enable-tab-btn');
  const tabStatus = document.getElementById('tab-status');
  if (enableBtn) {
    enableBtn.addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'ENABLE_TAB_CAPTURE' }, (resp) => {
        void chrome.runtime.lastError;
        if (!tabStatus) return;
        if (resp?.ok) {
          tabStatus.className = 'status';
          tabStatus.textContent = '✓ Đã bật nút "+ WordNest" trên tab này.';
        } else {
          tabStatus.className = 'status err';
          tabStatus.textContent = resp?.error || 'Không thể bật trên tab này.';
        }
      });
    });
  }

  const saveBtn = document.getElementById('save-token-btn');
  const tokenInput = document.getElementById('pairing-token-input');
  if (saveBtn && tokenInput) {
    saveBtn.addEventListener('click', () => {
      const raw = tokenInput.value.trim();
      const nextToken = raw === '••••••••••••••••' ? null : raw;
      if (nextToken === null) return;
      chrome.runtime.sendMessage({ type: 'SET_PAIRING_TOKEN', token: nextToken }, () => {
        void chrome.runtime.lastError;
        renderPairingStatus();
        renderList();
      });
    });
  }
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.pendingWords) {
    renderList();
  }
  if (area === 'local' && (changes.capturePairingToken || changes.lastDesktopAuthError)) {
    renderPairingStatus();
  }
});

bindControls();
render();
