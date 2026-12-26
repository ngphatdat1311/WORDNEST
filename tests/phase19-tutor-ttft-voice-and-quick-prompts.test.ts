import assert from 'node:assert/strict';
import test from 'node:test';
import { getContextualQuickPrompts } from '../src/lib/tutor-quick-prompts.ts';
import {
  getGeminiTtsCircuitState,
  recordGeminiTtsFailure,
  recordGeminiTtsSuccess,
  resetGeminiTtsCircuitForTests,
  shouldAttemptGeminiTts,
} from '../src/lib/tutor-voice-resilience.ts';

test('Phase 19 — Gemini Aoede TTS circuit breaker opens cleanly on failure & recovers after cooldown or success', () => {
  resetGeminiTtsCircuitForTests();
  const t0 = 1_700_000_000_000;
  assert.equal(shouldAttemptGeminiTts(t0), true);

  // Rate limit (429) -> opens circuit for 120s so subsequent clauses skip Aoede immediately (<1ms)
  recordGeminiTtsFailure('http-429', 429, t0);
  assert.equal(shouldAttemptGeminiTts(t0 + 1_000), false);
  const st = getGeminiTtsCircuitState(t0 + 1_000);
  assert.equal(st.isOpen, true);
  assert.equal(st.consecutiveFailures, 1);
  assert.ok(st.remainingCooldownMs >= 115_000 && st.remainingCooldownMs <= 120_000);

  // After cooldown expires -> allows probing Aoede again
  assert.equal(shouldAttemptGeminiTts(t0 + 121_000), true);

  // Auth error (401/403) -> longer 5-minute cooldown
  recordGeminiTtsFailure('http-403', 403, t0 + 121_000);
  assert.equal(shouldAttemptGeminiTts(t0 + 300_000), false);

  // Success resets breaker cleanly
  recordGeminiTtsSuccess();
  assert.equal(shouldAttemptGeminiTts(t0 + 300_000), true);
  assert.equal(getGeminiTtsCircuitState(t0 + 300_000).consecutiveFailures, 0);
  resetGeminiTtsCircuitForTests();
});

test('Phase 19 — getContextualQuickPrompts returns tailored Vietnamese prompts for all 7 TOEIC Parts', () => {
  const p1 = getContextualQuickPrompts({ questionNumber: 2, examId: 'toeic-ai-600-t2-lc' });
  assert.equal(p1.length, 3);
  assert.ok(p1.some((s) => s.includes('tranh')));

  const p2 = getContextualQuickPrompts({ questionNumber: 15, examId: 'toeic-ai-600-t2-lc' });
  assert.ok(p2.some((s) => s.includes('đồng âm')));

  const p3 = getContextualQuickPrompts({ questionNumber: 45, examId: 'toeic-ai-600-t2-lc' });
  assert.ok(p3.some((s) => s.includes('hội thoại') || s.includes('paraphrase')));

  const p4 = getContextualQuickPrompts({ questionNumber: 80, examId: 'toeic-ai-600-t2-lc' });
  assert.ok(p4.some((s) => s.includes('bài nói')));

  const p5 = getContextualQuickPrompts({ questionNumber: 105, examId: 'toeic-ai-600-t2-rc' });
  assert.ok(p5.some((s) => s.includes('công thức ngữ pháp')));

  const p6 = getContextualQuickPrompts({ questionNumber: 135, examId: 'toeic-ai-600-t2-rc' });
  assert.ok(p6.some((s) => s.includes('liên kết')));

  const p7 = getContextualQuickPrompts({ questionNumber: 185, examId: 'toeic-ai-600-t2-rc' });
  assert.ok(p7.some((s) => s.includes('đoạn chứng cứ') || s.includes('thông tin chéo')));

  // Every Part has distinct primary prompt
  const primaries = new Set([p1[0], p2[0], p3[0], p4[0], p5[0], p6[0], p7[0]]);
  assert.equal(primaries.size, 7);
});
