import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';
import sharp from 'sharp';
import ts from 'typescript';
import {
  auditUiImages,
  discoverExclusiveImageTargets,
  EXCLUSIVE_FILENAME_RE,
  optimizeImageBuffer,
} from '../scripts/optimize-media-images.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'next/server') {
      const nextServerEntry = path.join(REPO_ROOT, 'node_modules/next/server.js');
      return nextResolve(pathToFileURL(nextServerEntry).href, context);
    }
    if (specifier.startsWith('@/')) {
      const candidateBase = path.join(SRC_ROOT, specifier.slice(2));
      for (const ext of ['', '.ts', '.tsx', '/index.ts']) {
        const full = candidateBase + ext;
        if (fs.existsSync(full) && fs.statSync(full).isFile()) {
          return nextResolve(pathToFileURL(full).href, context);
        }
      }
    }
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      context.parentURL?.startsWith('file://')
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const candidateBase = path.resolve(parentDir, specifier);
      if (!fs.existsSync(candidateBase)) {
        for (const ext of ['.ts', '.tsx']) {
          const full = candidateBase + ext;
          if (fs.existsSync(full) && fs.statSync(full).isFile()) {
            return nextResolve(pathToFileURL(full).href, context);
          }
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.startsWith('file://') && url.endsWith('.json')) {
      const filePath = fileURLToPath(url);
      return {
        format: 'module',
        source: `export default ${fs.readFileSync(filePath, 'utf8')};`,
        shortCircuit: true,
      };
    }
    if (
      url.startsWith('file://') &&
      url.endsWith('.ts') &&
      (url.includes('/src/app/api/') || url.includes('/src/lib/') || url.endsWith('/next.config.ts'))
    ) {
      const filePath = fileURLToPath(url);
      const source = fs.readFileSync(filePath, 'utf8');
      const transpiled = ts.transpileModule(source, {
        fileName: filePath,
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          verbatimModuleSyntax: false,
        },
      });
      return {
        format: 'module',
        source: transpiled.outputText,
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

const httpCache = (await import(
  '../src/lib/http-cache.server.ts'
)) as typeof import('../src/lib/http-cache.server.ts');
const examCatalogRoute = (await import(
  '../src/app/api/exam-catalog/route.ts'
)) as typeof import('../src/app/api/exam-catalog/route.ts');
const authProvidersRoute = (await import(
  '../src/app/api/auth/providers/route.ts'
)) as typeof import('../src/app/api/auth/providers/route.ts');

// ═══════════════════════════════════════════════════════════════════════════════
// SERVICE WORKER MOCK HARNESS (T9-03)
// ═══════════════════════════════════════════════════════════════════════════════

interface MockSwResponse {
  status: number;
  statusText: string;
  type: string;
  headers: Headers;
  body: string;
  text: () => Promise<string>;
  clone: () => MockSwResponse;
}

interface MockSwRequest {
  url: string;
  method: string;
  mode: string;
  headers: Headers;
}

interface MockCacheEntry {
  keyUrl: string;
  response: MockSwResponse;
}

interface MockSwHarness {
  listeners: Map<string, Array<(event: Record<string, unknown>) => void>>;
  cacheStore: Map<string, Map<string, MockCacheEntry>>;
  fetchCalls: string[];
  setFetchHandler: (fn: (req: MockSwRequest | string) => Promise<MockSwResponse>) => void;
  skipWaitingCalled: () => boolean;
  clientsClaimCalled: () => boolean;
  dispatchLifecycle: (type: 'install' | 'activate') => Promise<void>;
  dispatchFetch: (
    urlPath: string,
    opts?: { method?: string; mode?: string; headers?: Record<string, string> }
  ) => Promise<{ intercepted: boolean; response?: MockSwResponse }>;
  makeResponse: (
    body: string,
    opts?: { status?: number; type?: string; headers?: Record<string, string> }
  ) => MockSwResponse;
  seedCache: (cacheName: string, keyPath: string, res: MockSwResponse) => void;
  getCachedResponse: (cacheName: string, keyPath: string) => MockSwResponse | undefined;
}

function createMockSwHarness(origin = 'https://wordnest.vn'): MockSwHarness {
  const swSource = fs.readFileSync(path.join(REPO_ROOT, 'public/sw.js'), 'utf8');
  const listeners = new Map<string, Array<(event: Record<string, unknown>) => void>>();
  const cacheStore = new Map<string, Map<string, MockCacheEntry>>();
  const fetchCalls: string[] = [];
  let skipWaitingCount = 0;
  let clientsClaimCount = 0;

  const makeResponse = (
    body: string,
    opts: { status?: number; statusText?: string; type?: string; headers?: Record<string, string> } = {}
  ): MockSwResponse => {
    const status = opts.status ?? 200;
    const statusText = opts.statusText ?? (status === 200 ? 'OK' : '');
    const type = opts.type ?? 'basic';
    const headers = new Headers(opts.headers || {});
    const res: MockSwResponse = {
      status,
      statusText,
      type,
      headers,
      body,
      text: async () => body,
      clone: () =>
        makeResponse(body, {
          status,
          statusText,
          type,
          headers: Object.fromEntries(headers.entries()),
        }),
    };
    return res;
  };

  class MockResponseCtor {
    status: number;
    statusText: string;
    type: string;
    headers: Headers;
    body: string;
    constructor(
      body = '',
      init?: { status?: number; statusText?: string; headers?: Record<string, string> }
    ) {
      this.body = String(body);
      this.status = init?.status ?? 200;
      this.statusText = init?.statusText ?? '';
      this.type = 'basic';
      this.headers = new Headers(init?.headers || {});
    }
    async text(): Promise<string> {
      return this.body;
    }
    clone(): MockSwResponse {
      return makeResponse(this.body, {
        status: this.status,
        statusText: this.statusText,
        type: this.type,
        headers: Object.fromEntries(this.headers.entries()),
      });
    }
  }

  class MockRequestCtor implements MockSwRequest {
    url: string;
    method: string;
    mode: string;
    headers: Headers;
    constructor(
      input: string | MockSwRequest,
      init?: { method?: string; mode?: string; headers?: Record<string, string>; cache?: string }
    ) {
      const rawUrl = typeof input === 'string' ? input : input.url;
      this.url = new URL(rawUrl, origin).toString();
      this.method = (init?.method || (typeof input === 'string' ? 'GET' : input.method) || 'GET').toUpperCase();
      this.mode = init?.mode || (typeof input === 'string' ? 'cors' : input.mode) || 'cors';
      this.headers = new Headers(init?.headers || {});
    }
  }

  const normalizeKeyUrl = (key: string | MockSwRequest): string => {
    const raw = typeof key === 'string' ? key : key.url;
    return new URL(raw, origin).toString();
  };

  let fetchHandler: (req: MockSwRequest | string) => Promise<MockSwResponse> = async (req) => {
    const u = normalizeKeyUrl(req);
    return makeResponse(`network:${u}`, {
      status: 200,
      headers: { 'content-type': 'text/plain' },
    });
  };

  const mockFetch = async (req: MockSwRequest | string): Promise<MockSwResponse> => {
    fetchCalls.push(normalizeKeyUrl(req));
    return fetchHandler(req);
  };

  const makeCacheBucket = (name: string) => {
    let bucket = cacheStore.get(name);
    if (!bucket) {
      bucket = new Map<string, MockCacheEntry>();
      cacheStore.set(name, bucket);
    }
    const activeBucket = bucket;
    return {
      async add(req: string | MockSwRequest) {
        const res = await mockFetch(req);
        if (res.status >= 200 && res.status < 300) {
          const keyUrl = normalizeKeyUrl(req);
          activeBucket.set(keyUrl, { keyUrl, response: res.clone() });
        }
      },
      async put(key: string | MockSwRequest, res: MockSwResponse) {
        const keyUrl = normalizeKeyUrl(key);
        activeBucket.set(keyUrl, { keyUrl, response: res.clone() });
      },
      async match(key: string | MockSwRequest) {
        const keyUrl = normalizeKeyUrl(key);
        const entry = activeBucket.get(keyUrl);
        return entry ? entry.response.clone() : undefined;
      },
      async keys() {
        return Array.from(activeBucket.keys()).map((u) => new MockRequestCtor(u));
      },
      async delete(key: string | MockSwRequest) {
        return activeBucket.delete(normalizeKeyUrl(key));
      },
    };
  };

  const cachesApi = {
    async open(name: string) {
      return makeCacheBucket(name);
    },
    async keys() {
      return Array.from(cacheStore.keys());
    },
    async delete(name: string) {
      return cacheStore.delete(name);
    },
    async match(key: string | MockSwRequest) {
      const keyUrl = normalizeKeyUrl(key);
      for (const bucket of cacheStore.values()) {
        const entry = bucket.get(keyUrl);
        if (entry) return entry.response.clone();
      }
      return undefined;
    },
  };

  const selfObj = {
    location: new URL(origin),
    addEventListener(type: string, cb: (event: Record<string, unknown>) => void) {
      const list = listeners.get(type) || [];
      list.push(cb);
      listeners.set(type, list);
    },
    skipWaiting: async () => {
      skipWaitingCount += 1;
    },
    clients: {
      claim: async () => {
        clientsClaimCount += 1;
      },
    },
  };

  const sandbox = {
    self: selfObj,
    caches: cachesApi,
    fetch: mockFetch,
    Request: MockRequestCtor,
    Response: MockResponseCtor,
    Headers,
    URL,
    Promise,
  };

  vm.runInNewContext(swSource, sandbox, { filename: 'public/sw.js' });

  return {
    listeners,
    cacheStore,
    fetchCalls,
    setFetchHandler(fn) {
      fetchHandler = fn;
    },
    skipWaitingCalled: () => skipWaitingCount > 0,
    clientsClaimCalled: () => clientsClaimCount > 0,
    async dispatchLifecycle(type) {
      const waits: Promise<unknown>[] = [];
      for (const cb of listeners.get(type) || []) {
        cb({
          waitUntil(p: Promise<unknown>) {
            waits.push(Promise.resolve(p));
          },
        });
      }
      await Promise.all(waits);
    },
    async dispatchFetch(urlPath, opts = {}) {
      const request = new MockRequestCtor(new URL(urlPath, origin).toString(), {
        method: opts.method || 'GET',
        mode: opts.mode || 'cors',
        headers: opts.headers || {},
      });
      let respondPromise: Promise<MockSwResponse> | null = null;
      const waits: Promise<unknown>[] = [];
      for (const cb of listeners.get('fetch') || []) {
        cb({
          request,
          respondWith(p: Promise<MockSwResponse> | MockSwResponse) {
            respondPromise = Promise.resolve(p);
          },
          waitUntil(p: Promise<unknown>) {
            waits.push(Promise.resolve(p));
          },
        });
      }
      if (!respondPromise) {
        return { intercepted: false };
      }
      const response = await respondPromise;
      await Promise.allSettled(waits);
      return { intercepted: true, response };
    },
    makeResponse,
    seedCache(cacheName, keyPath, res) {
      let bucket = cacheStore.get(cacheName);
      if (!bucket) {
        bucket = new Map<string, MockCacheEntry>();
        cacheStore.set(cacheName, bucket);
      }
      const keyUrl = normalizeKeyUrl(keyPath);
      bucket.set(keyUrl, { keyUrl, response: res.clone() });
    },
    getCachedResponse(cacheName, keyPath) {
      const bucket = cacheStore.get(cacheName);
      if (!bucket) return undefined;
      return bucket.get(normalizeKeyUrl(keyPath))?.response;
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// 1. T9-03: SERVICE WORKER v3 SPEC COMPLIANCE
// ═══════════════════════════════════════════════════════════════════════════════

describe('Fix27 (T9-03): Service Worker v3 precache, per-pathname nav cache, Cache-First chunks & exclusions', () => {
  it('uses CACHE_NAME wordnest-v3-offline-v3 (PR-MED-5), excludes /pdf.worker.min.mjs from install precache, and purges older caches on activate', async () => {
    const swSrc = fs.readFileSync(path.join(REPO_ROOT, 'public/sw.js'), 'utf8');
    assert.match(swSrc, /const CACHE_NAME = 'wordnest-v3-offline-v3';/);

    const sw = createMockSwHarness();
    sw.seedCache('wordnest-v2-offline-v7', '/', sw.makeResponse('legacy-v2'));
    sw.seedCache('wordnest-v3-offline-v1', '/', sw.makeResponse('legacy-v3-v1'));
    sw.seedCache('wordnest-v3-offline-v2', '/', sw.makeResponse('legacy-v3-v2'));

    await sw.dispatchLifecycle('install');
    assert.equal(sw.skipWaitingCalled(), true);

    const v3Bucket = sw.cacheStore.get('wordnest-v3-offline-v3');
    assert.ok(v3Bucket, 'Expected wordnest-v3-offline-v3 cache to be created on install');
    const precachedPaths = Array.from(v3Bucket.keys()).map((u) => new URL(u).pathname);
    assert.ok(precachedPaths.includes('/'));
    assert.ok(precachedPaths.includes('/manifest.json'));
    assert.ok(precachedPaths.includes('/icon.svg'));
    assert.ok(precachedPaths.includes('/icons/icon-192.png'));
    assert.equal(
      precachedPaths.includes('/pdf.worker.min.mjs'),
      false,
      '/pdf.worker.min.mjs (1.3 MB) must NOT be precached during SW install'
    );

    await sw.dispatchLifecycle('activate');
    assert.equal(sw.clientsClaimCalled(), true);
    assert.equal(sw.cacheStore.has('wordnest-v2-offline-v7'), false, 'Legacy v2 cache must be purged');
    assert.equal(sw.cacheStore.has('wordnest-v3-offline-v1'), false, 'Legacy v3-v1 cache must be purged');
    assert.equal(sw.cacheStore.has('wordnest-v3-offline-v2'), false, 'Legacy v3-v2 cache must be purged');
    assert.equal(sw.cacheStore.has('wordnest-v3-offline-v3'), true, 'Active v3-v3 cache must survive activate');
  });

  it('caches navigation HTML per exact pathname without overwriting "/" and respects private/no-store + offline fallbacks', async () => {
    const sw = createMockSwHarness();
    sw.seedCache(
      'wordnest-v3-offline-v3',
      '/',
      sw.makeResponse('<html><body>HOME_SHELL</body></html>', {
        headers: { 'content-type': 'text/html; charset=utf-8' },
      })
    );

    sw.setFetchHandler(async (req) => {
      const pathname = new URL(typeof req === 'string' ? req : req.url).pathname;
      if (pathname === '/bang-gia') {
        return sw.makeResponse('<html><body>BANG_GIA_PAGE</body></html>', {
          headers: {
            'content-type': 'text/html; charset=utf-8',
            'cache-control': 'public, max-age=0, must-revalidate',
          },
        });
      }
      if (pathname === '/tai-khoan') {
        return sw.makeResponse('<html><body>PRIVATE_ACCOUNT</body></html>', {
          headers: {
            'content-type': 'text/html; charset=utf-8',
            'cache-control': 'private, no-store',
          },
        });
      }
      return sw.makeResponse('<html><body>OTHER</body></html>', {
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });
    });

    // Navigate to /bang-gia with query string -> caches under /bang-gia, NEVER overwrites '/'
    const pricingNav = await sw.dispatchFetch('/bang-gia?ref=campaign&token=secret', {
      mode: 'navigate',
    });
    assert.equal(pricingNav.intercepted, true);
    assert.equal(await pricingNav.response?.text(), '<html><body>BANG_GIA_PAGE</body></html>');

    const rootCached = sw.getCachedResponse('wordnest-v3-offline-v3', '/');
    const pricingCached = sw.getCachedResponse('wordnest-v3-offline-v3', '/bang-gia');
    assert.equal(
      await rootCached?.text(),
      '<html><body>HOME_SHELL</body></html>',
      'Navigating to /bang-gia MUST NOT overwrite cache key "/"'
    );
    assert.equal(
      await pricingCached?.text(),
      '<html><body>BANG_GIA_PAGE</body></html>',
      '/bang-gia must be cached under its own clean pathname key (no query string)'
    );
    assert.equal(
      sw.getCachedResponse('wordnest-v3-offline-v3', '/bang-gia?ref=campaign&token=secret'),
      undefined,
      'Query strings must NOT be stored as part of navigation cache key'
    );

    // Navigate to private/no-store page -> must NOT be cached
    const privateNav = await sw.dispatchFetch('/tai-khoan', { mode: 'navigate' });
    assert.equal(privateNav.intercepted, true);
    assert.equal(
      sw.getCachedResponse('wordnest-v3-offline-v3', '/tai-khoan'),
      undefined,
      'Pages with Cache-Control: private / no-store must NOT be cached'
    );

    // Offline simulation
    sw.setFetchHandler(async () => {
      throw new TypeError('Failed to fetch (offline)');
    });

    // Offline hit for /bang-gia returns /bang-gia's own cached HTML
    const offlinePricing = await sw.dispatchFetch('/bang-gia', { mode: 'navigate' });
    assert.equal(offlinePricing.response?.status, 200);
    assert.equal(await offlinePricing.response?.text(), '<html><body>BANG_GIA_PAGE</body></html>');

    // Offline miss for /dieu-khoan falls back to '/' shell
    const offlineTerms = await sw.dispatchFetch('/dieu-khoan', { mode: 'navigate' });
    assert.equal(offlineTerms.response?.status, 200);
    assert.equal(await offlineTerms.response?.text(), '<html><body>HOME_SHELL</body></html>');

    // Offline when neither page nor '/' is cached returns 503 Vietnamese offline message
    sw.cacheStore.clear();
    const offlineCold = await sw.dispatchFetch('/huong-dan', { mode: 'navigate' });
    assert.equal(offlineCold.response?.status, 503);
    assert.match(await offlineCold.response!.text(), /ngoại tuyến/i);
  });

  it('uses Cache-First for /_next/static/* (0 network fetches on cache hit), caches /pdf.worker.min.mjs on-demand, and bypasses /api/* & /exam-explanations/*', async () => {
    const sw = createMockSwHarness();
    sw.setFetchHandler(async (req) => {
      const url = typeof req === 'string' ? req : req.url;
      return sw.makeResponse(`asset:${new URL(url).pathname}`, {
        status: 200,
        headers: { 'content-type': 'application/javascript' },
      });
    });

    // 1. /_next/static/ Cache-First: miss fetches once & populates cache
    const firstChunk = await sw.dispatchFetch('/_next/static/chunks/abc123.js');
    assert.equal(firstChunk.intercepted, true);
    assert.equal(await firstChunk.response?.text(), 'asset:/_next/static/chunks/abc123.js');
    assert.equal(sw.fetchCalls.length, 1);

    // 2. /_next/static/ Cache-First: hit returns cached response with ZERO background fetch
    sw.fetchCalls.length = 0;
    const secondChunk = await sw.dispatchFetch('/_next/static/chunks/abc123.js');
    assert.equal(secondChunk.intercepted, true);
    assert.equal(await secondChunk.response?.text(), 'asset:/_next/static/chunks/abc123.js');
    assert.equal(
      sw.fetchCalls.length,
      0,
      'Cache-First for /_next/static/* must NOT trigger wasted background fetch on cache hit'
    );

    // 3. /pdf.worker.min.mjs is cached on-demand when actually requested
    const pdfWorker = await sw.dispatchFetch('/pdf.worker.min.mjs');
    assert.equal(pdfWorker.intercepted, true);
    assert.ok(
      sw.getCachedResponse('wordnest-v3-offline-v3', '/pdf.worker.min.mjs'),
      '/pdf.worker.min.mjs should be cached on-demand once requested'
    );

    // 4. /api/*, /exam-explanations/*, /exams/*, /exam-audio/*, and /audio/mini-lc-* are NEVER intercepted or cached by SW (PR-MED-5)
    sw.fetchCalls.length = 0;
    const apiResult = await sw.dispatchFetch('/api/exam-catalog');
    assert.equal(apiResult.intercepted, false, '/api/* must bypass Service Worker');
    const expResult = await sw.dispatchFetch('/exam-explanations/toeic-ai-450-t1-lc.json');
    assert.equal(expResult.intercepted, false, '/exam-explanations/* must bypass Service Worker');
    const examsResult = await sw.dispatchFetch('/exams/paid-exam.pdf');
    assert.equal(examsResult.intercepted, false, '/exams/* must bypass Service Worker (PR-MED-5)');
    const examAudioResult = await sw.dispatchFetch('/exam-audio/toeic-ai-600-t1-lc.mp3');
    assert.equal(examAudioResult.intercepted, false, '/exam-audio/* must bypass Service Worker (PR-MED-5)');
    const miniLcResult = await sw.dispatchFetch('/audio/mini-lc-01.mp3');
    assert.equal(miniLcResult.intercepted, false, '/audio/mini-lc-* must bypass Service Worker (PR-MED-5)');
    assert.equal(sw.fetchCalls.length, 0);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// 2. T9-10: HTTP CACHING + ETAG (304 NOT MODIFIED)
// ═══════════════════════════════════════════════════════════════════════════════

describe('Fix27 (T9-10): HTTP Cache helper + ETag / 304 on /api/exam-catalog & /api/auth/providers', () => {
  it('computes deterministic ETag and evaluates If-None-Match (*, multi-tag, W/"...") per RFC 9110', () => {
    const first = httpCache.computeJsonETag({ a: 1, b: 'ok' });
    const second = httpCache.computeJsonETag({ a: 1, b: 'ok' });
    const changed = httpCache.computeJsonETag({ a: 2, b: 'ok' });

    assert.equal(first.etag, second.etag);
    assert.notEqual(first.etag, changed.etag);
    assert.match(first.etag, /^"[a-f0-9]{32}"$/);

    assert.equal(httpCache.isIfNoneMatchSatisfied(first.etag, first.etag), true);
    assert.equal(httpCache.isIfNoneMatchSatisfied(`W/${first.etag}`, first.etag), true);
    assert.equal(httpCache.isIfNoneMatchSatisfied(`"deadbeef", ${first.etag}`, first.etag), true);
    assert.equal(httpCache.isIfNoneMatchSatisfied('*', first.etag), true);
    assert.equal(httpCache.isIfNoneMatchSatisfied('"00000000000000000000000000000000"', first.etag), false);
    assert.equal(httpCache.isIfNoneMatchSatisfied(null, first.etag), false);
  });

  it('GET /api/exam-catalog emits public Cache-Control + ETag and returns 304 Not Modified on If-None-Match', async () => {
    const req1 = new Request('https://wordnest.vn/api/exam-catalog', { method: 'GET' });
    const res1 = await examCatalogRoute.GET(req1);

    assert.equal(res1.status, 200);
    const etag = res1.headers.get('etag');
    const cacheControl = res1.headers.get('cache-control') || '';
    const vary = res1.headers.get('vary') || '';
    assert.ok(etag && etag.startsWith('"') && etag.endsWith('"'), `Expected strong ETag, got ${etag}`);
    assert.equal(cacheControl, 'public, max-age=60, stale-while-revalidate=300');
    assert.equal(cacheControl.includes('no-store'), false);
    assert.ok(vary.includes('Accept-Encoding'));

    const body1 = (await res1.json()) as {
      catalogVersion: string;
      otaCount: number;
      totalExams: number;
      otaExams: unknown[];
    };
    assert.ok(typeof body1.catalogVersion === 'string' && body1.catalogVersion.length > 0);
    assert.ok(body1.totalExams >= 10);

    // Conditional request with matching ETag -> 304 empty body
    const req2 = new Request('https://wordnest.vn/api/exam-catalog', {
      method: 'GET',
      headers: { 'If-None-Match': etag },
    });
    const res2 = await examCatalogRoute.GET(req2);
    assert.equal(res2.status, 304);
    assert.equal(res2.headers.get('etag'), etag);
    assert.equal(res2.headers.get('cache-control'), 'public, max-age=60, stale-while-revalidate=300');
    assert.equal(await res2.text(), '');

    // Conditional request with weak ETag in comma-separated list -> 304
    const req3 = new Request('https://wordnest.vn/api/exam-catalog', {
      method: 'GET',
      headers: { 'If-None-Match': `"stale-tag", W/${etag}` },
    });
    const res3 = await examCatalogRoute.GET(req3);
    assert.equal(res3.status, 304);

    // Non-matching ETag -> 200 full payload
    const req4 = new Request('https://wordnest.vn/api/exam-catalog', {
      method: 'GET',
      headers: { 'If-None-Match': '"outdated-tag"' },
    });
    const res4 = await examCatalogRoute.GET(req4);
    assert.equal(res4.status, 200);
  });

  it('GET /api/auth/providers emits production Cache-Control + ETag, returns 304 on match, and invalidates ETag when provider env changes', async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevGoogleId = process.env.GOOGLE_CLIENT_ID;
    const prevGoogleSecret = process.env.GOOGLE_CLIENT_SECRET;

    try {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
      delete process.env.GOOGLE_CLIENT_ID;
      delete process.env.GOOGLE_CLIENT_SECRET;

      const res1 = await authProvidersRoute.GET(
        new Request('https://wordnest.vn/api/auth/providers', { method: 'GET' })
      );
      assert.equal(res1.status, 200);
      const etag1 = res1.headers.get('etag');
      const ccProd = res1.headers.get('cache-control') || '';
      assert.ok(etag1 && etag1.startsWith('"'));
      assert.equal(ccProd, 'public, max-age=300, stale-while-revalidate=600');
      assert.equal(ccProd.includes('no-store'), false);
      const data1 = (await res1.json()) as {
        ok: boolean;
        googleEnabled: boolean;
        localDevOtpPreview: boolean;
      };
      assert.equal(data1.ok, true);
      assert.equal(data1.googleEnabled, false);
      assert.equal(data1.localDevOtpPreview, false);

      // Matching If-None-Match -> 304 Not Modified with empty body
      const res304 = await authProvidersRoute.GET(
        new Request('https://wordnest.vn/api/auth/providers', {
          method: 'GET',
          headers: { 'If-None-Match': etag1 },
        })
      );
      assert.equal(res304.status, 304);
      assert.equal(res304.headers.get('etag'), etag1);
      assert.equal(await res304.text(), '');

      // Changing env flips googleEnabled -> ETag changes -> old If-None-Match yields 200
      process.env.GOOGLE_CLIENT_ID = 'test-google-client-id';
      process.env.GOOGLE_CLIENT_SECRET = 'test-google-client-secret';
      const resChanged = await authProvidersRoute.GET(
        new Request('https://wordnest.vn/api/auth/providers', {
          method: 'GET',
          headers: { 'If-None-Match': etag1 },
        })
      );
      assert.equal(resChanged.status, 200);
      const etag2 = resChanged.headers.get('etag');
      assert.ok(etag2 && etag2 !== etag1);
      const data2 = (await resChanged.json()) as { googleEnabled: boolean };
      assert.equal(data2.googleEnabled, true);
    } finally {
      if (prevNodeEnv === undefined) delete (process.env as Record<string, string | undefined>).NODE_ENV;
      else (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
      if (prevGoogleId === undefined) delete process.env.GOOGLE_CLIENT_ID;
      else process.env.GOOGLE_CLIENT_ID = prevGoogleId;
      if (prevGoogleSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
      else process.env.GOOGLE_CLIENT_SECRET = prevGoogleSecret;
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// 3. T9-08: NEXT/IMAGE CONFIG, EXCLUSIVE IMAGE OPTIMIZER & R2/LAZY COVERAGE
// ═══════════════════════════════════════════════════════════════════════════════

describe('Fix27 (T9-08): next.config.ts image optimization, optimize-media-images.mjs & client lazy/R2 audit', () => {
  it('next.config.ts enables AVIF/WebP + R2 remotePatterns on Web and switches unoptimized=true only for Electron builds', async () => {
    const prevElectron = process.env.WORDNEST_ELECTRON_BUILD;
    const prevElectronApp = process.env.WORDNEST_ELECTRON_APP;
    const prevRunAsNode = process.env.ELECTRON_RUN_AS_NODE;
    const prevMediaBase = process.env.NEXT_PUBLIC_MEDIA_BASE_URL;

    try {
      delete process.env.WORDNEST_ELECTRON_BUILD;
      delete process.env.WORDNEST_ELECTRON_APP;
      delete process.env.ELECTRON_RUN_AS_NODE;
      process.env.NEXT_PUBLIC_MEDIA_BASE_URL = 'https://cdn-custom.wordnest.vn';

      const webMod = (await import(
        `${pathToFileURL(path.join(REPO_ROOT, 'next.config.ts')).href}?mode=web-${Date.now()}`
      )) as { default: import('next').NextConfig };
      const webCfg = webMod.default;

      assert.equal(webCfg.images?.unoptimized, false, 'Web build should enable next/image optimization');
      assert.deepEqual(webCfg.images?.formats, ['image/avif', 'image/webp']);
      const patterns = webCfg.images?.remotePatterns || [];
      const hostnames = patterns.map((p) => ('hostname' in p ? p.hostname : ''));
      assert.ok(hostnames.includes('media.wordnest.vn'));
      assert.ok(hostnames.includes('**.r2.dev'));
      assert.ok(hostnames.includes('cdn-custom.wordnest.vn'));

      const headersList = webCfg.headers ? await webCfg.headers() : [];
      const imagesHeaderRule = headersList.find((h) => h.source === '/images/:path*');
      assert.ok(imagesHeaderRule, 'Expected /images/:path* Cache-Control rule in next.config.ts');
      assert.ok(
        imagesHeaderRule.headers.some(
          (h) => h.key === 'Cache-Control' && h.value.includes('max-age=')
        )
      );

      // Electron build must keep unoptimized: true for offline desktop compatibility
      process.env.WORDNEST_ELECTRON_BUILD = '1';
      const electronMod = (await import(
        `${pathToFileURL(path.join(REPO_ROOT, 'next.config.ts')).href}?mode=electron-${Date.now()}`
      )) as { default: import('next').NextConfig };
      assert.equal(electronMod.default.images?.unoptimized, true);
    } finally {
      if (prevElectron === undefined) delete process.env.WORDNEST_ELECTRON_BUILD;
      else process.env.WORDNEST_ELECTRON_BUILD = prevElectron;
      if (prevElectronApp === undefined) delete process.env.WORDNEST_ELECTRON_APP;
      else process.env.WORDNEST_ELECTRON_APP = prevElectronApp;
      if (prevRunAsNode === undefined) delete process.env.ELECTRON_RUN_AS_NODE;
      else process.env.ELECTRON_RUN_AS_NODE = prevRunAsNode;
      if (prevMediaBase === undefined) delete process.env.NEXT_PUBLIC_MEDIA_BASE_URL;
      else process.env.NEXT_PUBLIC_MEDIA_BASE_URL = prevMediaBase;
    }
  });

  it('optimize-media-images.mjs targets ONLY exclusive WordNest images, keeps them progressive & compact, and passes --dry-run', async () => {
    const targets = discoverExclusiveImageTargets();
    assert.ok(targets.length >= 35, `Expected >= 35 exclusive commercial images (got ${targets.length})`);
    for (const t of targets) {
      assert.match(path.basename(t.relPath), EXCLUSIVE_FILENAME_RE);
      assert.equal(t.relPath.includes('ets'), false, 'Must NEVER touch legacy ETS files');
      assert.equal(t.relPath.includes('hackers'), false, 'Must NEVER touch legacy Hackers files');
      const meta = await sharp(t.absPath).metadata();
      assert.equal(meta.isProgressive, true, `${t.relPath} should be optimized progressive JPEG`);
      if (t.relPath.startsWith('exam-covers/')) {
        const sizeBytes = fs.statSync(t.absPath).size;
        assert.ok(sizeBytes <= 25 * 1024, `${t.relPath} cover should be <= 25 KB (got ${sizeBytes})`);
      }
      if (t.relPath.startsWith('exam-images/')) {
        assert.ok((meta.width || 0) <= 800, `${t.relPath} width should be <= 800px`);
      }
    }

    // Verify optimizeImageBuffer actually compresses an oversized synthetic uncompressed JPEG
    const rawBuf = await sharp({
      create: { width: 1200, height: 800, channels: 3, background: { r: 120, g: 160, b: 200 } },
    })
      .jpeg({ quality: 100, progressive: false })
      .toBuffer();
    const optimized = await optimizeImageBuffer(rawBuf, '.jpg', { maxWidth: 800, quality: 80 });
    assert.equal(optimized.wouldShrink, true);
    assert.ok(optimized.afterWidth <= 800);
    assert.ok(optimized.afterBytes < optimized.beforeBytes);

    // Verify UI images audit reports WebP assets cleanly
    const uiAudit = await auditUiImages();
    assert.ok(uiAudit.length >= 6);
    assert.equal(uiAudit.every((u) => u.format === 'webp'), true);

    // Verify CLI --dry-run executes cleanly
    const stdout = execFileSync(
      process.execPath,
      [path.join(REPO_ROOT, 'scripts/optimize-media-images.mjs'), '--dry-run'],
      { encoding: 'utf8' }
    );
    assert.match(stdout, /\[DRY-RUN\] — \d+ files/);
    assert.match(stdout, /TOTAL EXCLUSIVE:/);
  });

  it('client image & audio components enforce loading="lazy", decoding="async", and resolveMediaUrl() coverage', () => {
    const examViewSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/components/ExamView.tsx'), 'utf8');
    const paperEditorSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src/components/exam/WordPaperEditor.tsx'),
      'utf8'
    );
    const dockSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src/components/exam/InlineAnswerDock.tsx'),
      'utf8'
    );
    const dictationSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src/components/DictationView.tsx'),
      'utf8'
    );
    const arcadeSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src/components/VocabArcadeView.tsx'),
      'utf8'
    );

    assert.ok(examViewSrc.includes('resolveMediaUrl(paper.coverImageUrl)'));
    assert.ok(examViewSrc.includes('loading="lazy"') && examViewSrc.includes('decoding="async"'));
    assert.ok(paperEditorSrc.includes('resolveMediaUrl(src)'));
    assert.ok(paperEditorSrc.includes('loading="lazy"') && paperEditorSrc.includes('decoding="async"'));
    assert.ok(dockSrc.includes('resolveMediaUrl('));
    assert.ok(dictationSrc.includes('loading="lazy"') && dictationSrc.includes('decoding="async"'));
    assert.ok(arcadeSrc.includes("idx < 2 ? 'eager' : 'lazy'") && arcadeSrc.includes('decoding="async"'));
  });
});
