/**
 * WordNest Shared Auth Core (100% Web-Standard / Runtime-Agnostic)
 *
 * Single source of truth shared directly between:
 *  - Next.js Server (`src/lib/auth/auth-crypto.server.ts`, `src/lib/auth-db.server.ts`, `src/lib/admin-totp.server.ts`)
 *  - Cloudflare D1 Worker (`cloudflare/d1-worker/src/index.ts`)
 *
 * Strictly uses Web-standard APIs (`globalThis.crypto`, `crypto.subtle`, `TextEncoder`,
 * `TextDecoder`, `Uint8Array`) with ZERO `node:*` imports so both runtimes execute
 * identical cryptographic formats, token envelopes, TOTP RFC 6238, and auth mappers.
 */

import { resolveEffectiveAdminScopes, type AdminScope } from './admin-rbac.ts';

export type SharedUserRole = 'admin' | 'teacher' | 'club_leader' | 'learner';
export type SharedPlanTier = 'free' | 'self_study' | 'pro' | 'club';

export function isValidUserRole(role: unknown): role is SharedUserRole {
  return role === 'admin' || role === 'teacher' || role === 'club_leader' || role === 'learner';
}

export function isTeacherOrClubLeaderRole(role: unknown): boolean {
  return role === 'admin' || role === 'teacher' || role === 'club_leader';
}

export interface SharedSessionPayload {
  uid: string;
  u: string;
  role: SharedUserRole;
  exp: number;
  pv?: string;
  did?: string;
}

export interface SharedTwoFactorChallengePayload {
  kind: '2fa_login';
  uid: string;
  u: string;
  role: 'admin';
  pv: string;
  rememberMe: boolean;
  exp: number;
}

export interface SharedTwoFactorSetupPayload {
  kind: '2fa_setup';
  uid: string;
  pv: string;
  secret: string;
  exp: number;
}

export interface SharedUserRecordLike {
  id: string;
  username: string;
  displayName: string;
  role: SharedUserRole;
  disabled: boolean;
  mustChangePassword?: boolean;
  totpEnabled?: boolean;
  totpSecret?: string | null;
  totpRecoveryHashes?: string[];
  totpRecoveryCount?: unknown;
  email?: string | null;
  emailVerified?: boolean;
  googleSub?: string | null;
  planTier?: SharedPlanTier | string | null;
  planExpiresAt?: string | null;
  clubName?: string | null;
  adminScopes?: readonly AdminScope[] | null;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string | null;
}

export interface SharedPublicUser {
  id: string;
  username: string;
  displayName: string;
  role: SharedUserRole;
  disabled: boolean;
  mustChangePassword: boolean;
  totpEnabled: boolean;
  totpRecoveryCount: number;
  email: string | null;
  emailVerified: boolean;
  googleSub: string | null;
  planTier: SharedPlanTier;
  planExpiresAt: string | null;
  clubName: string | null;
  adminScopes?: AdminScope[];
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

export interface ParsedDeviceInfo {
  browser: string;
  os: string;
  deviceLabel: string;
}

// ═══ SHARED AUTH CONSTANTS ═══

export const SESSION_COOKIE_NAME = 'wn_session';
export const DEVICE_COOKIE_NAME = 'wn_device_id';
export const MAX_ACTIVE_DEVICES_PER_USER = 2;
export const SESSION_REMEMBER_TTL_SEC = 60 * 60 * 24 * 90; // 90 days
export const SESSION_SHORT_TTL_SEC = 60 * 60 * 12; // 12 hours
export const SESSION_TTL_MS = SESSION_REMEMBER_TTL_SEC * 1000;
export const SESSION_TOKEN_PREFIX = 'wn1.';
export const SECRET_ENC_PREFIX = 'enc:v1:';
export const PBKDF2_HASH_PREFIX = 'pbkdf2_sha256';
export const PBKDF2_DEFAULT_ITERATIONS = 100_000;
export const PBKDF2_KEY_BYTES = 32;
export const RECOVERY_PBKDF2_PREFIX = 'rec_pbkdf2';
export const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const TOTP_STEP_SECONDS = 30;
export const TOTP_DIGITS = 6;
export const USERNAME_REGEX = /^[a-z0-9_.-]{3,32}$/;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function getWebCrypto(): Crypto {
  if (!globalThis.crypto || !globalThis.crypto.subtle) {
    throw new Error('Web Crypto API (globalThis.crypto.subtle) is unavailable in this runtime.');
  }
  return globalThis.crypto;
}

function toExactArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function toBytes(input: Uint8Array | string): Uint8Array {
  return typeof input === 'string' ? textEncoder.encode(input) : input;
}

export function randomBytesWeb(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  getWebCrypto().getRandomValues(bytes);
  return bytes;
}

export function randomHexWeb(byteLength: number): string {
  return encodeHex(randomBytesWeb(byteLength));
}

// ═══ BASE64URL, HEX, BASE32 & CONSTANT-TIME COMPARE ═══

export function encodeHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export function decodeHex(hex: string): Uint8Array {
  const clean = String(hex || '').trim();
  if (clean.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(clean)) {
    throw new Error('Invalid hex string');
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function encodeBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    for (let j = 0; j < chunk.length; j++) {
      binary += String.fromCharCode(chunk[j]);
    }
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function decodeBase64Url(input: string): Uint8Array {
  const clean = String(input || '').trim();
  if (!clean || !/^[A-Za-z0-9_-]+$/.test(clean)) {
    throw new Error('Invalid base64url string');
  }
  const base64 = clean.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (base64.length % 4)) % 4;
  const padded = base64 + '='.repeat(padLen);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function encodeUtf8Base64Url(text: string): string {
  return encodeBase64Url(textEncoder.encode(text));
}

export function decodeUtf8Base64Url(input: string): string {
  return textDecoder.decode(decodeBase64Url(input));
}

export function encodeBase32(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function decodeBase32(raw: string): Uint8Array {
  const cleaned = String(raw || '')
    .toUpperCase()
    .replace(/[\s=-]+/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx < 0) {
      throw new Error('Khóa Base32 không hợp lệ.');
    }
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(bytes);
}

export function constantTimeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export function constantTimeEqualStrings(a: string, b: string): boolean {
  return constantTimeEqualBytes(textEncoder.encode(a), textEncoder.encode(b));
}

// ═══ WEB CRYPTO SHA-256 / HMAC-SHA256 / PBKDF2-SHA256 ═══

export async function sha256Bytes(input: Uint8Array | string): Promise<Uint8Array> {
  const digest = await getWebCrypto().subtle.digest('SHA-256', toExactArrayBuffer(toBytes(input)));
  return new Uint8Array(digest);
}

export async function hmacBytes(
  hash: 'SHA-256' | 'SHA-1',
  keyInput: Uint8Array | string,
  dataInput: Uint8Array | string
): Promise<Uint8Array> {
  const subtle = getWebCrypto().subtle;
  const key = await subtle.importKey(
    'raw',
    toExactArrayBuffer(toBytes(keyInput)),
    { name: 'HMAC', hash },
    false,
    ['sign']
  );
  const sig = await subtle.sign('HMAC', key, toExactArrayBuffer(toBytes(dataInput)));
  return new Uint8Array(sig);
}

export async function computePasswordVersionAsync(passwordHash: string): Promise<string> {
  const digest = await sha256Bytes(`wn-pv::${passwordHash}`);
  return encodeBase64Url(digest).slice(0, 12);
}

export function isPbkdf2PasswordHash(storedHash: string): boolean {
  return typeof storedHash === 'string' && storedHash.startsWith(`${PBKDF2_HASH_PREFIX}$`);
}

export function isLegacyScryptPasswordHash(storedHash: string): boolean {
  return typeof storedHash === 'string' && storedHash.startsWith('scrypt$');
}

async function derivePbkdf2Sha256(
  secret: string,
  salt: Uint8Array,
  iterations: number,
  keyBytes: number
): Promise<Uint8Array> {
  const subtle = getWebCrypto().subtle;
  const baseKey = await subtle.importKey(
    'raw',
    toExactArrayBuffer(textEncoder.encode(secret)),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: toExactArrayBuffer(salt),
      iterations,
    },
    baseKey,
    keyBytes * 8
  );
  return new Uint8Array(derived);
}

export async function hashPasswordPbkdf2(
  password: string,
  iterations: number = PBKDF2_DEFAULT_ITERATIONS
): Promise<string> {
  const safeIter = Math.max(10_000, Math.min(100_000, Math.round(iterations)));
  const salt = randomBytesWeb(16);
  const derived = await derivePbkdf2Sha256(password, salt, safeIter, PBKDF2_KEY_BYTES);
  return `${PBKDF2_HASH_PREFIX}$${safeIter}$${encodeHex(salt)}$${encodeHex(derived)}`;
}

export async function verifyPasswordPbkdf2(
  password: string,
  storedHash: string
): Promise<boolean> {
  if (!storedHash || typeof password !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== PBKDF2_HASH_PREFIX) return false;
  const iterations = Number(parts[1]);
  const [, , saltHex, expectedHex] = parts;
  if (
    !Number.isInteger(iterations) ||
    iterations < 10_000 ||
    iterations > 600_000 ||
    !saltHex ||
    !expectedHex
  ) {
    return false;
  }
  try {
    const salt = decodeHex(saltHex);
    const expected = decodeHex(expectedHex);
    if (salt.length < 8 || expected.length < 16) return false;
    const actual = await derivePbkdf2Sha256(password, salt, iterations, expected.length);
    return constantTimeEqualBytes(actual, expected);
  } catch {
    return false;
  }
}

// ═══ HMAC-SHA256 SESSION & SCOPED TOKENS (`wn1.<payload>.<sig>` + legacy `<payload>.<sig>`) ═══

export interface ParsedTokenEnvelope {
  versioned: boolean;
  signingInput: string;
  payloadB64: string;
  sigB64: string;
}

export function parseSignedTokenEnvelope(
  token: string | undefined | null
): ParsedTokenEnvelope | null {
  if (!token || typeof token !== 'string') return null;
  if (token.startsWith(SESSION_TOKEN_PREFIX)) {
    const rest = token.slice(SESSION_TOKEN_PREFIX.length);
    const dot = rest.indexOf('.');
    if (dot <= 0) return null;
    const payloadB64 = rest.slice(0, dot);
    const sigB64 = rest.slice(dot + 1);
    if (!payloadB64 || !sigB64 || sigB64.includes('.')) return null;
    return {
      versioned: true,
      signingInput: `${SESSION_TOKEN_PREFIX}${payloadB64}`,
      payloadB64,
      sigB64,
    };
  }
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const payloadB64 = token.slice(0, dot);
  const sigB64 = token.slice(dot + 1);
  if (!payloadB64 || !sigB64 || sigB64.includes('.')) return null;
  return {
    versioned: false,
    signingInput: payloadB64,
    payloadB64,
    sigB64,
  };
}

export async function signScopedTokenAsync(
  payload: object,
  secret: string,
  opts?: { versioned?: boolean }
): Promise<string> {
  const payloadB64 = encodeUtf8Base64Url(JSON.stringify(payload));
  const versioned = Boolean(opts?.versioned);
  const signingInput = versioned ? `${SESSION_TOKEN_PREFIX}${payloadB64}` : payloadB64;
  const sigBytes = await hmacBytes('SHA-256', secret, signingInput);
  const sigB64 = encodeBase64Url(sigBytes);
  return `${signingInput}.${sigB64}`;
}

export async function verifyScopedTokenAsync<T extends { exp?: number }>(
  token: string | undefined | null,
  secret: string,
  nowSec: number = Math.floor(Date.now() / 1000)
): Promise<T | null> {
  const env = parseSignedTokenEnvelope(token);
  if (!env || !secret) return null;
  const expectedSigBytes = await hmacBytes('SHA-256', secret, env.signingInput);
  const expectedSig = encodeBase64Url(expectedSigBytes);
  if (!constantTimeEqualStrings(env.sigB64, expectedSig)) return null;
  try {
    const parsed = JSON.parse(decodeUtf8Base64Url(env.payloadB64)) as T;
    if (!parsed || typeof parsed.exp !== 'number') return null;
    if (parsed.exp < nowSec) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function signSessionTokenAsync(
  payload: SharedSessionPayload,
  secret: string,
  opts?: { versioned?: boolean }
): Promise<string> {
  return signScopedTokenAsync(payload, secret, { versioned: opts?.versioned ?? true });
}

export async function verifySessionTokenAsync(
  token: string | undefined | null,
  secret: string,
  nowSec: number = Math.floor(Date.now() / 1000)
): Promise<SharedSessionPayload | null> {
  const parsed = await verifyScopedTokenAsync<SharedSessionPayload>(token, secret, nowSec);
  if (!parsed || typeof parsed.uid !== 'string' || typeof parsed.exp !== 'number') return null;
  if (!isValidUserRole(parsed.role)) return null;
  return parsed;
}

// ═══ AT-REST AES-256-GCM SECRET ENCRYPTION (Web Crypto, byte-identical to Node AES-256-GCM) ═══

export function isEncryptedSecret(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.startsWith(SECRET_ENC_PREFIX);
}

export async function encryptSecretAtRestWeb(
  plaintext: string,
  keyMaterial: string
): Promise<string> {
  const clean = String(plaintext || '');
  if (!clean) return '';
  if (clean.startsWith(SECRET_ENC_PREFIX)) return clean;
  const subtle = getWebCrypto().subtle;
  const keyBytes = await sha256Bytes(`wn-secrets-v1::${keyMaterial}`);
  const key = await subtle.importKey(
    'raw',
    toExactArrayBuffer(keyBytes),
    { name: 'AES-GCM' },
    false,
    ['encrypt']
  );
  const iv = randomBytesWeb(12);
  const encrypted = new Uint8Array(
    await subtle.encrypt(
      { name: 'AES-GCM', iv: toExactArrayBuffer(iv), tagLength: 128 },
      key,
      toExactArrayBuffer(textEncoder.encode(clean))
    )
  );
  // Web Crypto appends the 16-byte GCM auth tag at the end of ciphertext
  const ciphertext = encrypted.subarray(0, encrypted.length - 16);
  const tag = encrypted.subarray(encrypted.length - 16);
  return `${SECRET_ENC_PREFIX}${encodeBase64Url(iv)}:${encodeBase64Url(tag)}:${encodeBase64Url(ciphertext)}`;
}

export async function decryptSecretAtRestWeb(
  stored: string | null | undefined,
  keyMaterials: string[]
): Promise<string> {
  const raw = String(stored || '');
  if (!raw) return '';
  if (!raw.startsWith(SECRET_ENC_PREFIX)) return raw;
  const payload = raw.slice(SECRET_ENC_PREFIX.length);
  const parts = payload.split(':');
  if (parts.length !== 3) return '';
  let iv: Uint8Array;
  let tag: Uint8Array;
  let data: Uint8Array;
  try {
    iv = decodeBase64Url(parts[0]);
    tag = decodeBase64Url(parts[1]);
    data = decodeBase64Url(parts[2]);
    if (iv.length !== 12 || tag.length !== 16) return '';
  } catch {
    return '';
  }
  const combined = new Uint8Array(data.length + tag.length);
  combined.set(data, 0);
  combined.set(tag, data.length);

  const subtle = getWebCrypto().subtle;
  for (const material of keyMaterials) {
    const cleanMat = String(material || '').trim();
    if (!cleanMat) continue;
    try {
      const keyBytes = await sha256Bytes(`wn-secrets-v1::${cleanMat}`);
      const key = await subtle.importKey(
        'raw',
        toExactArrayBuffer(keyBytes),
        { name: 'AES-GCM' },
        false,
        ['decrypt']
      );
      const plainBuf = await subtle.decrypt(
        { name: 'AES-GCM', iv: toExactArrayBuffer(iv), tagLength: 128 },
        key,
        toExactArrayBuffer(combined)
      );
      return textDecoder.decode(plainBuf);
    } catch {
      // Try next candidate key material (supports seamless key rotation)
    }
  }
  return '';
}

// ═══ RFC 6238 TOTP & RECOVERY CODE HELPERS ═══

export function generateTotpSecretWeb(byteLength = 20): string {
  return encodeBase32(randomBytesWeb(byteLength));
}

export function formatTotpSecretForDisplay(secret: string): string {
  return secret.replace(/\s+/g, '').replace(/(.{4})/g, '$1 ').trim();
}

export function buildOtpAuthUri(
  username: string,
  secret: string,
  issuer = 'WordNest Admin'
): string {
  const safeIssuer = issuer.trim() || 'WordNest Admin';
  const label = `${encodeURIComponent(safeIssuer)}:${encodeURIComponent(username)}`;
  return `otpauth://totp/${label}?secret=${encodeURIComponent(secret)}&issuer=${encodeURIComponent(safeIssuer)}&algorithm=SHA1&digits=${TOTP_DIGITS}&period=${TOTP_STEP_SECONDS}`;
}

export function normalizeTotpInput(raw: string): string {
  return String(raw || '').replace(/[\s-]+/g, '').trim();
}

export async function computeHotpAsync(
  secret: string,
  counter: number,
  digits: number = TOTP_DIGITS
): Promise<string> {
  const key = decodeBase32(secret);
  const counterBytes = new Uint8Array(8);
  const view = new DataView(counterBytes.buffer);
  const high = Math.floor(counter / 0x100000000);
  const low = counter >>> 0;
  view.setUint32(0, high, false);
  view.setUint32(4, low, false);

  const hmac = await hmacBytes('SHA-1', key, counterBytes);
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binary % 10 ** digits).padStart(digits, '0');
}

export async function generateTotpCodeAsync(
  secret: string,
  nowMs: number = Date.now(),
  stepSeconds: number = TOTP_STEP_SECONDS
): Promise<string> {
  const counter = Math.floor(nowMs / 1000 / stepSeconds);
  return computeHotpAsync(secret, counter, TOTP_DIGITS);
}

export async function verifyTotpCodeAsync(
  secret: string,
  rawInput: string,
  options?: {
    nowMs?: number;
    window?: number;
    replayMap?: Map<string, number>;
    userIdForReplayGuard?: string;
    consumeStep?: boolean;
    maxReplayEntries?: number;
  }
): Promise<{ valid: boolean; matchedStep?: number; replayed?: boolean }> {
  const code = normalizeTotpInput(rawInput);
  if (!/^\d{6}$/.test(code) || !secret) {
    return { valid: false };
  }
  const nowMs = options?.nowMs ?? Date.now();
  const window = options?.window ?? 1;
  const currentStep = Math.floor(nowMs / 1000 / TOTP_STEP_SECONDS);

  for (let delta = -window; delta <= window; delta++) {
    const step = currentStep + delta;
    if (step < 0) continue;
    let candidate: string;
    try {
      candidate = await computeHotpAsync(secret, step, TOTP_DIGITS);
    } catch {
      return { valid: false };
    }
    if (constantTimeEqualStrings(candidate, code)) {
      const uid = options?.userIdForReplayGuard;
      const replayMap = options?.replayMap;
      if (uid && replayMap) {
        const prevStep = replayMap.get(uid);
        if (prevStep !== undefined && step <= prevStep) {
          return { valid: false, replayed: true };
        }
        if (options?.consumeStep !== false) {
          replayMap.delete(uid);
          replayMap.set(uid, step);
          const maxEntries = options?.maxReplayEntries ?? 1000;
          if (replayMap.size > maxEntries) {
            const oldest = replayMap.keys().next().value;
            if (oldest !== undefined) replayMap.delete(oldest);
          }
        }
      }
      return { valid: true, matchedStep: step };
    }
  }
  return { valid: false };
}

export function normalizeRecoveryCode(raw: string): string {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

export async function hashRecoveryCodePbkdf2(
  code: string,
  iterations: number = PBKDF2_DEFAULT_ITERATIONS
): Promise<string> {
  const norm = normalizeRecoveryCode(code);
  const safeIter = Math.max(10_000, Math.min(100_000, Math.round(iterations)));
  const salt = randomBytesWeb(12);
  const derived = await derivePbkdf2Sha256(norm, salt, safeIter, PBKDF2_KEY_BYTES);
  return `${RECOVERY_PBKDF2_PREFIX}$${safeIter}$${encodeHex(salt)}$${encodeHex(derived)}`;
}

export async function verifyRecoveryCodePbkdf2(
  inputCode: string,
  storedHash: string
): Promise<boolean> {
  const norm = normalizeRecoveryCode(inputCode);
  if (norm.length < 6 || !storedHash) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== RECOVERY_PBKDF2_PREFIX) return false;
  const iterations = Number(parts[1]);
  const [, , saltHex, expectedHex] = parts;
  if (!Number.isInteger(iterations) || iterations < 10_000 || !saltHex || !expectedHex) {
    return false;
  }
  try {
    const salt = decodeHex(saltHex);
    const expected = decodeHex(expectedHex);
    const actual = await derivePbkdf2Sha256(norm, salt, iterations, expected.length);
    return constantTimeEqualBytes(actual, expected);
  } catch {
    return false;
  }
}

// ═══ SHARED AUTH VALIDATORS, NORMALIZERS & MAPPERS ═══

export function normalizeUsername(raw: unknown): string {
  return String(raw || '').trim().toLowerCase();
}

export function isValidUsername(username: string): boolean {
  return USERNAME_REGEX.test(username);
}

export function isValidPassword(password: string): boolean {
  return typeof password === 'string' && password.length >= 6 && password.length <= 128;
}

export function normalizeEmail(raw: unknown): string {
  return String(raw || '').trim().toLowerCase();
}

export function normalizePlanTier(raw: unknown): SharedPlanTier {
  if (raw === 'self_study' || raw === 'pro' || raw === 'club') return raw;
  return 'free';
}

export function parseUserAgentDeviceInfo(userAgent: string): ParsedDeviceInfo {
  const ua = String(userAgent || '');
  let browser = 'Trình duyệt Web';
  if (/Electron/i.test(ua)) browser = 'WordNest Desktop';
  else if (/Edg\//i.test(ua)) browser = 'Microsoft Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Google Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';

  let os = 'Máy tính';
  if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Macintosh|Mac OS X/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  return {
    browser,
    os,
    deviceLabel: `${browser} · ${os}`,
  };
}

export function toPublicAuthUser(u: SharedUserRecordLike): SharedPublicUser {
  const isAdmin = u.role === 'admin';
  const strippedTotpCount = typeof u.totpRecoveryCount === 'number' ? u.totpRecoveryCount : null;
  const totpEnabled =
    isAdmin && Boolean(u.totpEnabled && (u.totpSecret || strippedTotpCount !== null));
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    role: u.role,
    disabled: Boolean(u.disabled),
    mustChangePassword: Boolean(u.mustChangePassword),
    totpEnabled,
    totpRecoveryCount: totpEnabled
      ? Array.isArray(u.totpRecoveryHashes)
        ? u.totpRecoveryHashes.length
        : (strippedTotpCount ?? 0)
      : 0,
    email: u.email ? normalizeEmail(u.email) : null,
    emailVerified: Boolean(u.emailVerified),
    googleSub: u.googleSub ?? null,
    planTier: normalizePlanTier(u.planTier),
    planExpiresAt: u.planExpiresAt ?? null,
    clubName: u.clubName ?? null,
    ...(isAdmin ? { adminScopes: resolveEffectiveAdminScopes(u) } : {}),
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
    lastLoginAt: u.lastLoginAt ?? null,
  };
}
