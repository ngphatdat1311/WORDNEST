import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { callD1Worker, getStorageMode } from './auth/auth-storage.server.ts';
import {
  buildOtpAuthUri,
  decodeBase32 as decodeBase32Bytes,
  encodeBase32 as encodeBase32Bytes,
  formatTotpSecretForDisplay,
  normalizeRecoveryCode,
  normalizeTotpInput,
  RECOVERY_ALPHABET,
  TOTP_DIGITS,
  TOTP_STEP_SECONDS,
} from './shared-auth-core.ts';

export { buildOtpAuthUri, formatTotpSecretForDisplay, normalizeRecoveryCode, normalizeTotpInput };

const MAX_REPLAY_ENTRIES = 1000;

// In-memory replay protection: maps userId -> highest verified TOTP time-step
const lastUsedTotpStep = new Map<string, number>();

export function encodeBase32(buf: Buffer | Uint8Array): string {
  return encodeBase32Bytes(buf);
}

export function decodeBase32(raw: string): Buffer {
  return Buffer.from(decodeBase32Bytes(raw));
}

export function generateTotpSecret(byteLength = 20): string {
  return encodeBase32(crypto.randomBytes(byteLength));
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

/**
 * Multi-instance durable TOTP verification + replay protection:
 * - Verifies HMAC-SHA1 TOTP code locally (RFC 6238, ±1 step window).
 * - In `cloudflare_d1` mode, atomically claims `(userId, matchedStep)` in D1's existing
 *   `used_totp_codes` table via Worker `/api/admin/totp/consume` so a captured 6-digit code
 *   cannot be replayed across different Vercel serverless instances.
 * - In `local_file` mode, uses the in-memory `lastUsedTotpStep` map.
 */
export async function verifyAndConsumeTotpCodeDistributed(
  secret: string,
  rawInput: string,
  options: {
    userId: string;
    nowMs?: number;
    window?: number;
  }
): Promise<{ valid: boolean; matchedStep?: number; replayed?: boolean }> {
  const check = verifyTotpCode(secret, rawInput, {
    nowMs: options.nowMs,
    window: options.window,
    userIdForReplayGuard: options.userId,
    consumeStep: false,
  });
  if (!check.valid || check.matchedStep === undefined) {
    return check;
  }

  const matchedStep = check.matchedStep;
  if (getStorageMode() === 'cloudflare_d1') {
    try {
      const res = await callD1Worker<{ ok?: boolean; replayed?: boolean }>(
        '/api/admin/totp/consume',
        {
          method: 'POST',
          body: JSON.stringify({ userId: options.userId, step: matchedStep }),
        }
      );
      if (res && res.replayed) {
        lastUsedTotpStep.delete(options.userId);
        lastUsedTotpStep.set(options.userId, matchedStep);
        return { valid: false, replayed: true };
      }
    } catch {
      // Fallback to local replay guard if Worker endpoint is unavailable
    }
  }

  lastUsedTotpStep.delete(options.userId);
  lastUsedTotpStep.set(options.userId, matchedStep);
  if (lastUsedTotpStep.size > MAX_REPLAY_ENTRIES) {
    const oldest = lastUsedTotpStep.keys().next().value;
    if (oldest !== undefined) lastUsedTotpStep.delete(oldest);
  }
  return { valid: true, matchedStep };
}

export async function clearTotpReplayGuardDistributed(userId: string): Promise<void> {
  clearTotpReplayGuard(userId);
  if (getStorageMode() !== 'cloudflare_d1') return;
  try {
    await callD1Worker('/api/admin/totp/consume', {
      method: 'DELETE',
      body: JSON.stringify({ userId }),
    });
  } catch {
    // Non-fatal cleanup
  }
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
