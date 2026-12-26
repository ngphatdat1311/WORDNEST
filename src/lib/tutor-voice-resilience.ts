/**
 * Resilient Voice Circuit Breaker for Cô My (Aoede Gemini TTS -> Edge Hoài My/Ava).
 *
 * Prevents repeated multi-second stalls whenever Gemini TTS is rate-limited (429),
 * slow (>4.5s), or temporarily unavailable. Once Aoede fails, subsequent voice clauses
 * switch directly to Hoài My + Ava in <1s with zero red error notifications to learners.
 */

export interface GeminiTtsCircuitState {
  openUntilMs: number;
  consecutiveFailures: number;
  lastReason: string;
}

const DEFAULT_COOLDOWN_MS = 90_000;
const RATE_LIMIT_COOLDOWN_MS = 120_000;
const AUTH_ERROR_COOLDOWN_MS = 300_000;

let circuitState: GeminiTtsCircuitState = {
  openUntilMs: 0,
  consecutiveFailures: 0,
  lastReason: '',
};

export function getGeminiTtsCircuitState(nowMs = Date.now()): GeminiTtsCircuitState & {
  isOpen: boolean;
  remainingCooldownMs: number;
} {
  const remaining = Math.max(0, circuitState.openUntilMs - nowMs);
  return {
    ...circuitState,
    isOpen: remaining > 0,
    remainingCooldownMs: remaining,
  };
}

export function shouldAttemptGeminiTts(nowMs = Date.now()): boolean {
  return nowMs >= circuitState.openUntilMs;
}

export function recordGeminiTtsSuccess(): void {
  circuitState = {
    openUntilMs: 0,
    consecutiveFailures: 0,
    lastReason: '',
  };
}

export function recordGeminiTtsFailure(reason: string, status?: number, nowMs = Date.now()): void {
  const nextFailures = circuitState.consecutiveFailures + 1;
  let cooldownMs = DEFAULT_COOLDOWN_MS;
  if (status === 401 || status === 403) {
    cooldownMs = AUTH_ERROR_COOLDOWN_MS;
  } else if (status === 429) {
    cooldownMs = RATE_LIMIT_COOLDOWN_MS;
  } else if (nextFailures >= 2) {
    cooldownMs = Math.min(300_000, DEFAULT_COOLDOWN_MS * 2);
  }
  circuitState = {
    openUntilMs: nowMs + cooldownMs,
    consecutiveFailures: nextFailures,
    lastReason: reason,
  };
}

export function resetGeminiTtsCircuitForTests(): void {
  circuitState = {
    openUntilMs: 0,
    consecutiveFailures: 0,
    lastReason: '',
  };
}
