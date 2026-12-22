import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getClientIp,
  getLemmaCandidates,
  pickEnglishCaptionTrack,
  resolveGeminiApiKey,
  SlidingWindowRateLimiter,
  TtlLruCache,
} from '../src/lib/server-cache.ts';

describe('TtlLruCache', () => {
  it('evicts least-recently-used entry when maxEntries is reached', () => {
    const cache = new TtlLruCache<string>(2, 10_000);
    cache.set('a', '1', 10_000, 1000);
    cache.set('b', '2', 10_000, 1000);
    // Touch 'a' so 'b' becomes least-recently-used
    assert.equal(cache.get('a', 1001), '1');
    cache.set('c', '3', 10_000, 1002);

    assert.equal(cache.get('b', 1003), undefined);
    assert.equal(cache.get('a', 1003), '1');
    assert.equal(cache.get('c', 1003), '3');
  });

  it('expires entries after TTL elapses', () => {
    const cache = new TtlLruCache<string>(5, 500);
    cache.set('hello', 'xin chào', 500, 1000);
    assert.equal(cache.get('hello', 1499), 'xin chào');
    assert.equal(cache.get('hello', 1500), undefined);
  });
});

describe('SlidingWindowRateLimiter', () => {
  it('blocks requests exceeding the window quota and recovers after window passes', () => {
    const limiter = new SlidingWindowRateLimiter(2, 1000);
    assert.equal(limiter.allow('1.2.3.4', 100).allowed, true);
    assert.equal(limiter.allow('1.2.3.4', 200).allowed, true);

    const blocked = limiter.allow('1.2.3.4', 300);
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterSec >= 1);

    // After first request expires (> 1100ms), a new request is allowed
    assert.equal(limiter.allow('1.2.3.4', 1101).allowed, true);
  });
});

describe('getLemmaCandidates', () => {
  it('generates base lemma candidates for inflected and irregular English words with CVC de-doubling prioritized', () => {
    assert.ok(getLemmaCandidates('procrastinating').includes('procrastinate'));
    assert.equal(getLemmaCandidates('running')[0], 'run');
    assert.equal(getLemmaCandidates('stopped')[0], 'stop');
    assert.equal(getLemmaCandidates('getting')[0], 'get');
    assert.ok(getLemmaCandidates('studies').includes('study'));
    assert.ok(getLemmaCandidates('happily').includes('happy'));
    assert.ok(getLemmaCandidates('using').includes('use'));
    assert.ok(getLemmaCandidates('dying').includes('die'));
    assert.ok(getLemmaCandidates('goes').includes('go'));
    assert.deepEqual(getLemmaCandidates('give up'), []);
  });

  it('extracts client IP safely preferring trusted edge headers, blocking cf-connecting-ip spoofing, and rejecting malformed keys', () => {
    // Spoofed cf-connecting-ip without cf-ray must be ignored in favor of x-forwarded-for rightmost IP
    const hSpoof = new Headers({ 'cf-connecting-ip': '203.0.113.5', 'x-forwarded-for': '1.1.1.1, 2.2.2.2' });
    assert.equal(getClientIp(hSpoof), '2.2.2.2');
    // Genuine Cloudflare request carrying cf-ray honors cf-connecting-ip
    const h1 = new Headers({
      'cf-ray': '8a1b2c3d4e5f6789-SGN',
      'cf-connecting-ip': '203.0.113.5',
      'x-forwarded-for': '1.1.1.1, 2.2.2.2',
    });
    assert.equal(getClientIp(h1), '203.0.113.5');
    const h2 = new Headers({ 'x-forwarded-for': 'spoofed, 198.51.100.9' });
    assert.equal(getClientIp(h2), '198.51.100.9');
    // Rejects arbitrary oversized/non-IP spoofed header values
    const h3 = new Headers({ 'cf-ray': 'abc', 'cf-connecting-ip': 'not-an-ip-'.repeat(20) });
    assert.equal(getClientIp(h3), 'local');

    // Explicit invalid client key must NOT fall back to server key
    const badKey = resolveGeminiApiKey(new Headers({ 'x-gemini-key': 'short' }), 'AIzaServerKey123456789012345');
    assert.equal(badKey.invalidHeaderKey, true);
    assert.equal(badKey.apiKey, '');
  });
});

describe('pickEnglishCaptionTrack', () => {
  it('prefers manual English over auto-generated ASR English', () => {
    const tracks = [
      { baseUrl: 'https://example.com/asr', languageCode: 'en', kind: 'asr' },
      { baseUrl: 'https://example.com/manual', languageCode: 'en-US' },
    ];
    assert.equal(pickEnglishCaptionTrack(tracks)?.baseUrl, 'https://example.com/manual');
  });

  it('returns null instead of silently picking non-English tracks', () => {
    const tracks = [
      { baseUrl: 'https://example.com/ko', languageCode: 'ko' },
      { baseUrl: 'https://example.com/ja', languageCode: 'ja' },
      { baseUrl: 'https://example.com/vi', languageCode: 'vi' },
    ];
    assert.equal(pickEnglishCaptionTrack(tracks), null);
  });
});
