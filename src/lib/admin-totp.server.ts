import crypto from 'node:crypto';
import QRCode from 'qrcode';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TOTP_STEP_SECONDS = 30;
const TOTP_DIGITS = 6;
const MAX_REPLAY_ENTRIES = 1000;

// In-memory replay protection: maps userId -> highest verified TOTP time-step
const lastUsedTotpStep = new Map<string, number>();

export function encodeBase32(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < buf.length; i++) {
    value = (value << 8) | buf[i];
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

export function decodeBase32(raw: string): Buffer {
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
  return Buffer.from(bytes);
}

export function generateTotpSecret(byteLength = 20): string {
  return encodeBase32(crypto.randomBytes(byteLength));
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

export async function generateTotpQrDataUrl(otpAuthUri: string): Promise<string> {
  return QRCode.toDataURL(otpAuthUri, {
    width: 240,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#2D241C',
      light: '#FFFFFF',
    },
  });
}

export function computeHotp(secret: string, counter: number, digits = TOTP_DIGITS): string {
  const key = decodeBase32(secret);
  const counterBuf = Buffer.alloc(8);
  // Write 64-bit big-endian counter safely
  const high = Math.floor(counter / 0x100000000);
  const low = counter >>> 0;
  counterBuf.writeUInt32BE(high, 0);
  counterBuf.writeUInt32BE(low, 4);

  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const mod = 10 ** digits;
  return String(binary % mod).padStart(digits, '0');
}

export function generateTotpCode(
  secret: string,
  nowMs: number = Date.now(),
  stepSeconds: number = TOTP_STEP_SECONDS
): string {
  const counter = Math.floor(nowMs / 1000 / stepSeconds);
  return computeHotp(secret, counter, TOTP_DIGITS);
}

export function normalizeTotpInput(raw: string): string {
  return String(raw || '').replace(/[\s-]+/g, '').trim();
}

export function verifyTotpCode(
  secret: string,
  rawInput: string,
  options?: {
    nowMs?: number;
    window?: number;
    userIdForReplayGuard?: string;
    consumeStep?: boolean;
  }
): { valid: boolean; matchedStep?: number; replayed?: boolean } {
  const code = normalizeTotpInput(rawInput);
  if (!/^\d{6}$/.test(code) || !secret) {
    return { valid: false };
  }

  const nowMs = options?.nowMs ?? Date.now();
  const window = options?.window ?? 1;
  const currentStep = Math.floor(nowMs / 1000 / TOTP_STEP_SECONDS);
  const inputBuf = Buffer.from(code, 'utf8');

  for (let delta = -window; delta <= window; delta++) {
    const step = currentStep + delta;
    if (step < 0) continue;
    let candidate: string;
    try {
      candidate = computeHotp(secret, step, TOTP_DIGITS);
    } catch {
      return { valid: false };
    }
    const candBuf = Buffer.from(candidate, 'utf8');
    if (candBuf.length === inputBuf.length && crypto.timingSafeEqual(candBuf, inputBuf)) {
      const uid = options?.userIdForReplayGuard;
      if (uid) {
        const prevStep = lastUsedTotpStep.get(uid);
        if (prevStep !== undefined && step <= prevStep) {
          return { valid: false, replayed: true };
        }
        if (options?.consumeStep !== false) {
          lastUsedTotpStep.delete(uid);
          lastUsedTotpStep.set(uid, step);
          if (lastUsedTotpStep.size > MAX_REPLAY_ENTRIES) {
            const oldest = lastUsedTotpStep.keys().next().value;
            if (oldest !== undefined) lastUsedTotpStep.delete(oldest);
          }
        }
      }
      return { valid: true, matchedStep: step };
    }
  }

  return { valid: false };
}

export function clearTotpReplayGuard(userId: string): void {
  lastUsedTotpStep.delete(userId);
}

export function generateRecoveryCodes(count = 8): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const bytes = crypto.randomBytes(8);
    let raw = '';
    for (let j = 0; j < 8; j++) {
      raw += RECOVERY_ALPHABET[bytes[j] % RECOVERY_ALPHABET.length];
    }
    codes.push(`${raw.slice(0, 4)}-${raw.slice(4, 8)}`);
  }
  return codes;
}

export function normalizeRecoveryCode(raw: string): string {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

export function hashRecoveryCode(code: string): string {
  const norm = normalizeRecoveryCode(code);
  const salt = crypto.randomBytes(12).toString('hex');
  const derived = crypto.scryptSync(norm, salt, 32).toString('hex');
  return `rec$${salt}$${derived}`;
}

export function verifyRecoveryCodeHash(inputCode: string, storedHash: string): boolean {
  const norm = normalizeRecoveryCode(inputCode);
  if (norm.length < 6 || !storedHash) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'rec') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const actualBuf = crypto.scryptSync(norm, salt, 32);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (actualBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(actualBuf, expectedBuf);
  } catch {
    return false;
  }
}

export function verifyAndConsumeRecoveryCode(
  inputCode: string,
  storedHashes: string[] | undefined
): { valid: boolean; remainingHashes: string[] } {
  const list = Array.isArray(storedHashes) ? storedHashes : [];
  const norm = normalizeRecoveryCode(inputCode);
  if (norm.length < 6 || list.length === 0) {
    return { valid: false, remainingHashes: list };
  }
  let matchedIndex = -1;
  for (let i = 0; i < list.length; i++) {
    if (verifyRecoveryCodeHash(norm, list[i]) && matchedIndex === -1) {
      matchedIndex = i;
    }
  }
  if (matchedIndex === -1) {
    return { valid: false, remainingHashes: list };
  }
  return {
    valid: true,
    remainingHashes: list.filter((_, idx) => idx !== matchedIndex),
  };
}
