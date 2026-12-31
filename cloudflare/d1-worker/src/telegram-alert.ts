/**
 * WordNest Cloudflare D1 Worker — Zero-Cost Founder Ops Telegram Alerts
 * Strictly uses Web-standard APIs (ZERO node:* imports).
 *
 * Non-blocking, fail-safe: silently no-ops when TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID
 * is not configured, strips PII/secrets before transmission, and aborts after 4 seconds.
 */

import type { Env } from './types.ts';

export type OpsAlertLevel = 'info' | 'warn' | 'critical';

export interface OpsTelegramAlertPayload {
  level: OpsAlertLevel;
  title: string;
  details?: string;
}

export interface OpsTelegramAlertResult {
  sent: boolean;
  skipped?: boolean;
  reason?: string;
}

const ALERT_TIMEOUT_MS = 4000;
const MAX_MESSAGE_CHARS = 1500;

const LEVEL_PREFIX: Record<OpsAlertLevel, string> = {
  critical: '[CRITICAL]',
  warn: '[WARN]',
  info: '[INFO]',
};

/**
 * Redacts emails, API keys, Bearer/JWT tokens, Telegram bot tokens, and inline secrets
 * so operational alerts never leak PII or credentials into chat history.
 */
export function sanitizeOpsAlertText(raw: string): string {
  let text = String(raw || '');
  if (!text) return '';

  // JWT tokens (header.payload.signature)
  text = text.replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, '[redacted-jwt]');
  // Authorization Bearer tokens
  text = text.replace(/\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, 'Bearer [redacted]');
  // Telegram bot tokens (<digits>:<secret>)
  text = text.replace(/\b\d{6,15}:[A-Za-z0-9_-]{20,}\b/g, '[redacted-bot-token]');
  // Google / Gemini API keys
  text = text.replace(/\bAIza[A-Za-z0-9_-]{15,}\b/g, '[redacted-key]');
  // Resend API keys
  text = text.replace(/\bre_[A-Za-z0-9_]{12,}\b/g, '[redacted-key]');
  // Generic key/token/secret/password/checksum assignments
  text = text.replace(
    /\b(api[_-]?key|secret|token|password|checksum|authorization)\s*([:=])\s*(['"]?)[^\s'",;}{]+(\3)/gi,
    '$1$2[redacted]'
  );
  // Email addresses (PII)
  text = text.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[redacted-email]');

  text = text.replace(/\s+/g, ' ').trim();
  if (text.length > MAX_MESSAGE_CHARS) {
    text = `${text.slice(0, MAX_MESSAGE_CHARS - 3)}...`;
  }
  return text;
}

export async function sendOpsTelegramAlert(
  env: Pick<Env, 'TELEGRAM_BOT_TOKEN' | 'TELEGRAM_CHAT_ID'> | undefined | null,
  payload: OpsTelegramAlertPayload
): Promise<OpsTelegramAlertResult> {
  const botToken = String(env?.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = String(env?.TELEGRAM_CHAT_ID || '').trim();
  if (!botToken || !chatId) {
    return { sent: false, skipped: true, reason: 'not_configured' };
  }

  const levelTag = LEVEL_PREFIX[payload.level] || LEVEL_PREFIX.info;
  const safeTitle = sanitizeOpsAlertText(payload.title || 'WordNest Ops Alert');
  const safeDetails = payload.details ? sanitizeOpsAlertText(payload.details) : '';

  let message = `${levelTag} WordNest Ops — ${safeTitle}`;
  if (safeDetails) {
    message += `\n${safeDetails}`;
  }
  // Defense-in-depth: never allow the configured bot token itself to appear in message text
  if (botToken && message.includes(botToken)) {
    message = message.split(botToken).join('[redacted-bot-token]');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ALERT_TIMEOUT_MS);

  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        disable_web_page_preview: true,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      return { sent: false, reason: `http_${res.status}` };
    }
    return { sent: true };
  } catch (err) {
    const reason = err instanceof Error ? err.name : 'network_error';
    return { sent: false, reason };
  } finally {
    clearTimeout(timer);
  }
}
