const CACHE_NAME = 'wordnest-v3-offline-v1';
const PRECACHE_URLS = [
  '/',
  '/manifest.json',
  '/icon.svg',
  '/icons/icon-192.png',
];
const MAX_RUNTIME_ENTRIES = 240;

async function trimCache(cache) {
  try {
    const keys = await cache.keys();
    if (keys.length <= MAX_RUNTIME_ENTRIES) return;
    const excess = keys.length - MAX_RUNTIME_ENTRIES;
    let deleted = 0;
    for (const req of keys) {
      if (deleted >= excess) break;
      const pathname = new URL(req.url, self.location.origin).pathname;
      if (!PRECACHE_URLS.includes(pathname)) {
        await cache.delete(req);
        deleted++;
      }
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
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_URLS.map((u) =>
            cache.add(new Request(u, { cache: 'reload' })).catch(() => {})
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

function isCacheableStaticPath(pathname) {
  return (
    pathname.startsWith('/_next/static/') ||
    pathname.startsWith('/lessons/') ||
    pathname.startsWith('/exams/') ||
    pathname.startsWith('/exams-latex/') ||
    pathname.startsWith('/exam-covers/') ||
    pathname.startsWith('/exam-images/') ||
    pathname.startsWith('/exams-transcripts/') ||
    pathname.startsWith('/exams-keys/') ||
    pathname.startsWith('/images/') ||
    pathname.startsWith('/icons/') ||
    pathname === '/pdf.worker.min.mjs' ||
    pathname === '/icon.svg' ||
    pathname === '/manifest.json' ||
    pathname === '/favicon.ico'
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Never intercept cross-origin requests, API calls, paid explanations, Service Worker script, or Next.js RSC payloads
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/exam-explanations/') ||
    url.pathname === '/sw.js' ||
    request.headers.get('RSC') === '1' ||
    url.searchParams.has('_rsc')
  ) {
    return;
  }

  // Navigation requests: Network-first, cache per-pathname (never overwrite '/' with child pages)
  if (request.mode === 'navigate') {
    const navCacheKey = url.pathname || '/';
    const networkAndCache = fetch(request).then((res) => {
      const ct = (res && res.headers ? res.headers.get('content-type') || '' : '').toLowerCase();
      const cc = (res && res.headers ? res.headers.get('cache-control') || '' : '').toLowerCase();
      const cacheAllowed = !cc.includes('no-store') && !cc.includes('private');
      if (res && res.status === 200 && res.type === 'basic' && ct.includes('text/html') && cacheAllowed) {
        const copy = res.clone();
        // Keep cache write inside the response chain instead of calling event.waitUntil asynchronously
        return putInCache(navCacheKey, copy).then(() => res);
      }
      return res;
    });

    event.respondWith(
      networkAndCache.catch(() =>
        caches
          .match(navCacheKey)
          .then((matched) => {
            if (matched) return matched;
            if (navCacheKey !== '/') {
              return caches.match('/');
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

  // Content-hashed immutable Next.js static chunks: Cache-First (zero wasted background revalidation)
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) {
          return cached;
        }
        return fetch(request)
          .then((res) => {
            if (res && res.status === 200 && res.type === 'basic') {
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

  // Exam LaTeX papers, transcripts, and official keys: ALWAYS Network-First so app updates
  // immediately deliver cleaned single-column .tex files instead of stale cached copies!
  if (
    url.pathname.startsWith('/exams-latex/') ||
    url.pathname.startsWith('/exams-transcripts/') ||
    url.pathname.startsWith('/exams-keys/')
  ) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            return putInCache(request, copy).then(() => res);
          }
          return res;
        })
        .catch(() =>
          caches
            .match(request)
            .then(
              (cached) =>
                cached || new Response('', { status: 503, statusText: 'Offline' })
            )
        )
    );
    return;
  }

  // Other static assets (lessons, icons, exam-covers, exam-images, pdf.worker.min.mjs): Stale-while-revalidate
  const revalidatePromise = fetch(request).then((res) => {
    if (res && res.status === 200 && res.type === 'basic') {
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
