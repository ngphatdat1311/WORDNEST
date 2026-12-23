import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import {
  distillSpokenVoiceFallback,
  SpeechFirstStreamParser,
} from '../src/lib/tutor-stream-parser.ts';

describe('Board-vs-Voice Stream Parser (<reply> + <voice>)', () => {
  it('separates full structured board <reply> from concise spoken <voice> lecture', () => {
    const parser = new SpeechFirstStreamParser();
    parser.push(
      '<reply>### 1. Transcript\n- (A) Some people are standing.\n- (D) Some people are sitting at a round table.\n**Chốt đáp án: (D)**</reply>'
    );
    parser.push(
      '<voice>Với câu hai này, bạn để ý bức tranh có hai người đang ngồi ở bàn tròn xem tài liệu, nên phương án D "sitting at a round table" là chuẩn xác nhất nhé.</voice>'
    );
    parser.push('<actions>[]</actions><chips>["Giải thích câu 3"]</chips>');
    const fin = parser.finalize();
    assert.ok(fin.replyText.includes('Chốt đáp án: (D)'));
    assert.ok(fin.voiceScript.includes('sitting at a round table'));
    assert.equal(/###|\*\*|- \(A\)/.test(fin.voiceScript), false);
  });

  it('distills clean spoken fallback when model omits <voice> tag', () => {
    const spoken = distillSpokenVoiceFallback(
      '### 1. Phân tích\n- **Câu 101**: Chọn **(B) his** vì đứng trước danh từ `career experiences`. Nhớ dùng tính từ sở hữu trước danh từ nhé!'
    );
    assert.ok(spoken.includes('phương án B'));
    assert.equal(/###|\*\*|`/.test(spoken), false);
  });
});

describe('Admin Token Usage & Database Size Telemetry', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-tel-test-'));
  const authDbPath = path.join(tmpDir, 'auth.json');
  const telDbPath = path.join(tmpDir, 'telemetry.json');
  let telemetryMod: typeof import('../src/lib/telemetry.server.ts');

  before(async () => {
    process.env.WORDNEST_AUTH_DB_PATH = authDbPath;
    process.env.WORDNEST_TELEMETRY_DB_PATH = telDbPath;
    process.env.WORDNEST_D1_WORKER_URL = '';
    process.env.WORDNEST_D1_API_SECRET = '';
    telemetryMod = await import('../src/lib/telemetry.server.ts');
  });

  after(() => {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  });

  it('extracts usageMetadata and aggregates global + per-account token & DB size metrics', async () => {
    const extracted = telemetryMod.extractGeminiUsageMetadata({
      usageMetadata: {
        promptTokenCount: 1420,
        candidatesTokenCount: 380,
        totalTokenCount: 1800,
      },
    });
    assert.deepEqual(extracted, {
      promptTokens: 1420,
      completionTokens: 380,
      totalTokens: 1800,
    });

    await telemetryMod.recordAiTokenUsage({
      userId: 'usr_hocvien1',
      username: 'hocvien1',
      endpoint: 'exam-tutor',
      model: 'gemini-3.5-flash-lite',
      promptTokens: 1420,
      completionTokens: 380,
      totalTokens: 1800,
      latencyMs: 2100,
    });

    const summary = await telemetryMod.getAdminTelemetrySummary();
    assert.equal(summary.tokens.allTime.requests, 1);
    assert.equal(summary.tokens.allTime.totalTokens, 1800);
    assert.equal(summary.tokens.byEndpoint[0]?.endpoint, 'exam-tutor');
    assert.ok(summary.database.totalBytes > 0);
    assert.ok(summary.database.byUser.length >= 1);
  });
});
