const CACHE_NAME = 'wordnest-v3-offline-v4';
const PRECACHE_URLS = [
  '/?app=1',
  '/',
  '/manifest.json',
  '/icon.svg',
  '/icons/icon-192.png',
];
const MAX_RUNTIME_ENTRIES = 240;

function isLocalDevHost() {
  try {
    const host = self.location && self.location.hostname;
    return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
  } catch {
    return false;
  }
}

function isProtectedShellPath(pathname, search = '') {
  const pathWithSearch = `${pathname}${search || ''}`;
  return (
    PRECACHE_URLS.includes(pathWithSearch) ||
    PRECACHE_URLS.includes(pathname) ||
    pathname.startsWith('/_next/static/')
  );
}

function isResponseCacheable(res) {
  if (!res || res.status !== 200 || res.type !== 'basic') return false;
  const cc = (res.headers ? res.headers.get('cache-control') || '' : '').toLowerCase();
  if (cc.includes('no-store') || cc.includes('private')) return false;
  return true;
}

async function trimCache(cache) {
  try {
    const keys = await cache.keys();
    // Only count & evict mutable runtime entries; NEVER evict PRECACHE_URLS or /_next/static/ bundles
    const evictable = keys.filter((req) => {
      try {
        const parsed = new URL(req.url, self.location.origin);
        return !isProtectedShellPath(parsed.pathname, parsed.search);
      } catch {
        return true;
      }
    });
    if (evictable.length <= MAX_RUNTIME_ENTRIES) return;
    const excess = evictable.length - MAX_RUNTIME_ENTRIES;
    for (let i = 0; i < excess; i++) {
      await cache.delete(evictable[i]);
    }
  } catch {
    // Ignore cache trim errors
  }
}

async function putInCache(cacheKey, response) {
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(cacheKey, response);
    await trimCache(cache);
  } catch {
    // Ignore quota/storage errors
  }
}

self.addEventListener('install', (event) => {
  if (isLocalDevHost()) {
    event.waitUntil(self.skipWaiting());
    return;
  }
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_URLS.map((u) =>
            cache.add(new Request(u, { cache: 'reload', credentials: 'omit' })).catch(() => {})
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  if (isLocalDevHost()) {
    event.waitUntil(
      caches
        .keys()
        .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .then(() => self.clients.claim())
    );
    return;
  }
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  const data = event && event.data;
  const msgType = typeof data === 'string' ? data : data && data.type;
  if (msgType !== 'CLEAR_USER_CACHES') return;

  const clearTask = (async () => {
    try {
      const keys = await caches.keys();
      for (const key of keys) {
        if (key !== CACHE_NAME) {
          await caches.delete(key);
          continue;
        }
        const cache = await caches.open(key);
        const reqs = await cache.keys();
        await Promise.all(
          reqs.map((req) => {
            try {
              const parsed = new URL(req.url, self.location.origin);
              const pathname = parsed.pathname;
              const isAnonymousAppShell = pathname === '/' && parsed.search === '?app=1';
              const isImmutableShellAsset =
                isAnonymousAppShell ||
                pathname.startsWith('/_next/static/') ||
                pathname === '/manifest.json' ||
                pathname === '/icon.svg' ||
                pathname === '/icons/icon-192.png' ||
                pathname === '/favicon.ico';
              return isImmutableShellAsset ? Promise.resolve(false) : cache.delete(req);
            } catch {
              return cache.delete(req);
            }
          })
        );
      }
    } catch {
      // Ignore cache cleanup errors
    }
  })();

  if (event && typeof event.waitUntil === 'function') {
    event.waitUntil(clearTask);
  }
  if (event && event.ports && event.ports[0]) {
    clearTask.finally(() => {
      try {
        event.ports[0].postMessage({ ok: true, type: 'CLEAR_USER_CACHES_DONE' });
      } catch {
        // Ignore MessageChannel close errors
      }
    });
  }
});

// MR-05 & PR-MED-5: Exam content & gated media paths (`/exams/`, `/exams-latex/`, `/exams-transcripts/`,
// `/exam-images/`, `/exams-keys/`, `/exam-audio/`, `/audio/mini-lc-`) are intentionally excluded from
// Service Worker caching to prevent cross-account & entitlement leakage.
function isCacheableStaticPath(pathname) {
  return (
    pathname.startsWith('/_next/static/') ||
    pathname.startsWith('/lessons/') ||
    pathname.startsWith('/exam-covers/') ||
    pathname.startsWith('/images/') ||
    pathname.startsWith('/icons/') ||
    pathname === '/pdf.worker.min.mjs' ||
    pathname === '/icon.svg' ||
    pathname === '/manifest.json' ||
    pathname === '/favicon.ico'
  );
}

self.addEventListener('fetch', (event) => {
  if (isLocalDevHost()) return;
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Never intercept cross-origin requests, API calls, gated exam content/media, Service Worker script, or Next.js RSC payloads
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/exams/') ||
    url.pathname.startsWith('/exam-audio/') ||
    url.pathname.startsWith('/audio/mini-lc-') ||
    url.pathname.startsWith('/exam-explanations/') ||
    url.pathname.startsWith('/exams-latex/') ||
    url.pathname.startsWith('/exams-transcripts/') ||
    url.pathname.startsWith('/exam-images/') ||
    url.pathname.startsWith('/exams-keys/') ||
    url.pathname === '/sw.js' ||
    request.headers.get('RSC') === '1' ||
    url.searchParams.has('_rsc')
  ) {
    return;
  }

  // Navigation requests: Network-first, cache per-pathname (never overwrite '/' with child pages)
  if (request.mode === 'navigate') {
    const isAppStartUrl = url.pathname === '/' && url.searchParams.get('app') === '1';
    const navCacheKey = isAppStartUrl ? '/?app=1' : url.pathname || '/';
    let cacheWritePromise = Promise.resolve();
    const networkFetch = fetch(request).then((res) => {
      const ct = (res && res.headers ? res.headers.get('content-type') || '' : '').toLowerCase();
      if (isResponseCacheable(res) && ct.includes('text/html')) {
        const copy = res.clone();
        // Fire-and-forget cache write via event.waitUntil so HTML delivery is never blocked by Cache API I/O
        cacheWritePromise = putInCache(navCacheKey, copy);
      }
      return res;
    });

    event.waitUntil(networkFetch.then(() => cacheWritePromise).catch(() => {}));

    event.respondWith(
      networkFetch.catch(() =>
        caches
          .match(navCacheKey)
          .then((matched) => {
            if (matched) return matched;
            if (isAppStartUrl) {
              return caches.match('/?app=1').then((appShell) => appShell || caches.match('/'));
            }
            if (navCacheKey !== '/') {
              return caches.match('/?app=1').then((appShell) => appShell || caches.match('/'));
            }
            return undefined;
          })
          .then(
            (fallback) =>
              fallback ||
              new Response('WordNest đang ngoại tuyến. Vui lòng kiểm tra kết nối mạng.', {
                status: 503,
                headers: { 'Content-Type': 'text/plain; charset=utf-8' },
              })
          )
      )
    );
    return;
  }

  // Only cache immutable/static paths; pass all other same-origin GETs straight to network
  if (!isCacheableStaticPath(url.pathname)) {
    return;
  }

  // Content-hashed immutable Next.js static chunks: Cache-First (protected from runtime FIFO trim)
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) {
          return cached;
        }
        return fetch(request)
          .then((res) => {
            if (isResponseCacheable(res)) {
              const copy = res.clone();
              return putInCache(request, copy).then(() => res);
            }
            return res;
          })
          .catch(() => new Response('', { status: 503, statusText: 'Offline' }));
      })
    );
    return;
  }

  // Other public static assets (lessons, icons, exam-covers, pdf.worker.min.mjs): Stale-while-revalidate
  const revalidatePromise = fetch(request).then((res) => {
    if (isResponseCacheable(res)) {
      const copy = res.clone();
      return putInCache(request, copy).then(() => res);
    }
    return res;
  });

  // Register background revalidation synchronously during the fetch event dispatch (spec-compliant)
  event.waitUntil(revalidatePromise.catch(() => {}));

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) {
        return cached;
      }
      return revalidatePromise.catch(
        () => new Response('', { status: 503, statusText: 'Offline' })
      );
    })
  );
});
