// Được nạp theo yêu cầu (activeTab + scripting) chỉ trên tab người dùng chủ động bật.
// Khi người dùng bôi đen một từ/cụm từ tiếng Anh ngắn, hiện nút "+ WordNest" bên trong
// Closed Shadow DOM để chống script lạ trên trang web giả lập click hoặc đọc/chỉnh DOM.

(() => {
  if (window.__wordnestCaptureInjected) return;
  if (window.location.protocol !== 'https:' && window.location.protocol !== 'http:') return;
  if (document.querySelector('meta[name="wordnest-app"]')) return;
  window.__wordnestCaptureInjected = true;

  const ENGLISH_PATTERN = /^[A-Za-z][A-Za-z'\u2019-]*(?:\s[A-Za-z][A-Za-z'\u2019-]*){0,3}$/;
  let hostEl = null;

  function removeBubble() {
    if (hostEl) {
      hostEl.remove();
      hostEl = null;
    }
  }

  function showBubble(text, rect) {
    removeBubble();
    hostEl = document.createElement('div');
    const clampedLeft = Math.max(8, Math.min(window.innerWidth - 116, rect.left));
    const topPos = rect.top >= 40 ? rect.top - 34 : Math.min(window.innerHeight - 36, rect.bottom + 8);
    Object.assign(hostEl.style, {
      position: 'fixed',
      left: `${clampedLeft}px`,
      top: `${Math.max(6, topPos)}px`,
      zIndex: '2147483647',
      margin: '0',
      padding: '0',
      border: 'none',
      background: 'transparent',
    });

    // Closed Shadow DOM prevents host page scripts from locating or dispatching fake clicks on the button
    const shadow = hostEl.attachShadow({ mode: 'closed' });
    const bubble = document.createElement('button');
    bubble.type = 'button';
    bubble.textContent = '+ WordNest';
    Object.assign(bubble.style, {
      background: '#8B6F47',
      color: '#fff',
      border: 'none',
      font: '600 12px/1 Inter, Arial, sans-serif',
      padding: '6px 12px',
      borderRadius: '999px',
      boxShadow: '0 4px 14px rgba(0,0,0,.25)',
      cursor: 'pointer',
      userSelect: 'none',
      transition: 'transform .12s ease',
    });

    bubble.addEventListener('mouseenter', () => {
      bubble.style.transform = 'scale(1.06)';
    });
    bubble.addEventListener('mouseleave', () => {
      bubble.style.transform = 'scale(1)';
    });
    bubble.addEventListener('mousedown', (e) => e.preventDefault());
    bubble.addEventListener('click', (e) => {
      if (!e.isTrusted) return;
      e.stopPropagation();
      const targetBubble = bubble;
      try {
        // pageUrl is derived authoritatively in background.js from sender.tab.url (T8-08)
        chrome.runtime.sendMessage({ type: 'CAPTURE_WORD', word: text }, (resp) => {
          if (chrome.runtime.lastError || !resp?.ok) {
            targetBubble.textContent = '⚠ Thử lại';
          } else {
            targetBubble.textContent = '✓ Đã lưu';
          }
          setTimeout(removeBubble, 700);
        });
      } catch {
        targetBubble.textContent = '⚠ Hãy tải lại trang';
        setTimeout(removeBubble, 1000);
      }
    });

    shadow.appendChild(bubble);
    document.documentElement.appendChild(hostEl);
  }

  document.addEventListener('mouseup', (e) => {
    if (!e.isTrusted) return;
    setTimeout(() => {
      const sel = window.getSelection();
      const text = sel ? sel.toString().trim() : '';
      if (!text || text.length > 60 || !ENGLISH_PATTERN.test(text)) {
        removeBubble();
        return;
      }
      if (sel.rangeCount === 0) return;
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      if (!rect || (rect.width === 0 && rect.height === 0)) return;
      showBubble(text, rect);
    }, 0);
  });

  document.addEventListener('mousedown', (e) => {
    if (hostEl && e.target !== hostEl) removeBubble();
  });
  document.addEventListener('scroll', removeBubble, { passive: true });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') removeBubble();
  });
})();
