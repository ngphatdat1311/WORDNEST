const CACHE_NAME = 'wordnest-v2-offline-v7';
const PRECACHE_URLS = [
  '/',
  '/manifest.json',
  '/icon.svg',
  '/icons/icon-192.png',
  '/pdf.worker.min.mjs',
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
      const pathname = new URL(req.url).pathname;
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
  // Never intercept cross-origin requests, API calls, Service Worker script, or Next.js RSC payloads
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/') ||
    url.pathname === '/sw.js' ||
    request.headers.get('RSC') === '1' ||
    url.searchParams.has('_rsc')
  ) {
    return;
  }

  // Navigation requests: Network-first, cache ONLY valid HTTP 200 HTML responses normalized to '/'
  if (request.mode === 'navigate') {
    const networkAndCache = fetch(request).then((res) => {
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (res && res.status === 200 && res.type === 'basic' && ct.includes('text/html')) {
        const copy = res.clone();
        // Keep cache write inside the response chain instead of calling event.waitUntil asynchronously
        return putInCache('/', copy).then(() => res);
      }
      return res;
    });

    event.respondWith(
      networkAndCache.catch(() =>
        caches
          .match('/')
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

  // Static assets (_next/static, lessons, icons): Stale-while-revalidate with synchronous event.waitUntil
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
