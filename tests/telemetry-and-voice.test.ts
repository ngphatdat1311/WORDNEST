import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import {
  distillSpokenVoiceFallback,
  SpeechFirstStreamParser,
} from '../src/lib/tutor-stream-parser.ts';
import {
  buildMp3SilenceBuffer,
  concatMp3ChunksWithPause,
  normalizeTutorSpeechForTts,
  splitBilingualVoiceSegments,
  trimMpeg2SilenceFrames,
} from '../src/lib/bilingual-voice-synth.ts';
import {
  DEFAULT_TUTOR_VOICE_ID,
  findTutorVoicePreset,
  migrateTeacherSettingsVoice,
} from '../src/lib/tutor-voices.ts';
import { mergeWordNestBackups } from '../src/lib/sync-merge.ts';

describe('Board-vs-Voice Stream Parser (<reply> + <voice>)', () => {
  it('streams <voice> clauses FIRST for instant simultaneous speech while <reply> whiteboard streams right after', () => {
    const parser = new SpeechFirstStreamParser();
    const e1 = parser.push('<voice>Nhìn tranh câu hai nhé, hai người đang xem <en>looking at a book</en> trên bàn. ');
    assert.equal(e1.clauses.length, 1);
    assert.ok(e1.clauses[0].includes('<en>looking at a book</en>'));
    assert.equal(e1.deltas.length, 0);

    const e2 = parser.push('Nên mình chốt luôn đáp án D nhé!</voice><reply>### Chốt đáp án & Dẫn chứng\n- **Đáp án D**');
    assert.equal(e2.clauses.length, 1);
    assert.ok(e2.deltas.join('').includes('### Chốt đáp án'));

    const fin = parser.finalize();
    assert.ok(fin.replyText.includes('Đáp án D'));
    assert.ok(fin.voiceScript.includes('<en>looking at a book</en>'));
  });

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

  it('splits explicit <en> tags and quoted English phrases cleanly for Brian (VI) + Ava (EN) synthesis', () => {
    const segs = splitBilingualVoiceSegments(
      'Với câu này bạn nghe cụm <en>have all the new windows been installed</en> nhé, nên đáp án B "The construction crew is almost finished" là chuẩn nhất.'
    );
    assert.equal(segs.length, 5);
    assert.equal(segs[0].lang, 'vi');
    assert.equal(segs[1].lang, 'en');
    assert.equal(segs[1].text, 'have all the new windows been installed');
    assert.equal(segs[2].lang, 'vi');
    assert.equal(segs[3].lang, 'en');
    assert.equal(segs[3].text, 'The construction crew is almost finished');
    assert.equal(segs[4].lang, 'vi');
  });

  it('generates valid MPEG-2 24kHz 48kbps silent pause frames and splices them only at VI<->EN boundaries', () => {
    const pause = buildMp3SilenceBuffer(150);
    assert.equal(pause.byteLength % 144, 0);
    assert.equal(pause[0], 0xff);
    assert.equal(pause[1], 0xf3);
    assert.equal(pause[2], 0x64);
    assert.equal(pause[3], 0xc4);

    const a = buildMp3SilenceBuffer(48);
    const b = buildMp3SilenceBuffer(48);
    const mergedSwitch = concatMp3ChunksWithPause(
      [
        { lang: 'vi', bytes: a },
        { lang: 'en', bytes: b },
      ],
      150
    );
    assert.equal(mergedSwitch.byteLength, a.byteLength + b.byteLength + pause.byteLength);

    const mergedSame = concatMp3ChunksWithPause(
      [
        { lang: 'vi', bytes: a },
        { lang: 'vi', bytes: b },
      ],
      150
    );
    assert.equal(mergedSame.byteLength, a.byteLength + b.byteLength);
  });

  it('defaults to Cô My (Hoài My Tươi Sáng +5Hz VI) + Ava (-10% EN slower than VI) and forcibly migrates legacy sessions & cloud backups', () => {
    assert.equal(DEFAULT_TUTOR_VOICE_ID, 'hybrid-hoaimy-bright-vi-ava-en');
    const preset = findTutorVoicePreset(DEFAULT_TUTOR_VOICE_ID);
    assert.equal(preset.viVoiceId, 'vi-VN-HoaiMyNeural');
    assert.equal(preset.viPitchHz, 5);
    assert.equal(preset.enVoiceId, 'en-US-AvaMultilingualNeural');
    assert.equal(preset.switchPauseMs, 85);
    assert.equal(preset.defaultRateOffset, 14);
    assert.equal(preset.enRateOffset, -10);
    assert.ok(
      (preset.enRateOffset ?? 0) < preset.defaultRateOffset,
      'English speaking rate must be slower and clearer than Vietnamese'
    );

    // Existing v2.13.4 localStorage session on Emma MUST migrate once to Cô My (Hoài My Tươi Sáng)
    const migratedFromEmma = migrateTeacherSettingsVoice({
      tutorVoiceId: 'hybrid-emma-vi-ava-en',
      voiceEnabled: true,
      voicePresetV2113: true,
    });
    assert.equal(migratedFromEmma.tutorVoiceId, 'hybrid-hoaimy-bright-vi-ava-en');
    assert.equal(migratedFromEmma.voiceEnabled, true);
    assert.equal(migratedFromEmma.voicePresetV2135, true);

    // Post-migration manual choice is respected
    const manualChoice = migrateTeacherSettingsVoice({
      tutorVoiceId: 'hybrid-hoaimy-warm-vi-ava-en',
      voiceEnabled: true,
      voicePresetV2113: true,
      voicePresetV2135: true,
    });
    assert.equal(manualChoice.tutorVoiceId, 'hybrid-hoaimy-warm-vi-ava-en');

    // Old Cloudflare D1 backup holding hybrid-brian-vi-ava-en or hybrid-emma-vi-ava-en must migrate to Cô My
    const mergedBackup = mergeWordNestBackups(
      {
        version: '2.13.4',
        exportedAt: new Date().toISOString(),
        words: [],
        folders: [],
        teacherSettings: { tutorVoiceId: 'hybrid-emma-vi-ava-en', voicePresetV2113: true },
      },
      {
        version: '2.8.2',
        exportedAt: new Date().toISOString(),
        words: [],
        folders: [],
        teacherSettings: { tutorVoiceId: 'hybrid-brian-vi-ava-en' },
      }
    );
    assert.equal(mergedBackup.teacherSettings?.tutorVoiceId, 'hybrid-hoaimy-bright-vi-ava-en');
    assert.equal(mergedBackup.teacherSettings?.voicePresetV2135, true);
  });

  it('normalizes grammar shorthand, drops dangling particles after <en>, trims dead MPEG-2 padding, and never splits inside <en>', () => {
    const normalized = normalizeTutorSpeechForTts(
      'Ở Part 5, chọn (C) vì sau be + V3 cần Adv bổ nghĩa cho <en>precisely locate</en>.'
    );
    assert.ok(normalized.includes('phần 5'));
    assert.ok(normalized.includes('trạng từ'));
    assert.ok(normalized.includes('<en>precisely locate</en>'));

    const segs = splitBilingualVoiceSegments('Nhớ cụm <en>precisely locate</en> nha!');
    assert.equal(segs.length, 2);
    assert.equal(segs[1].lang, 'en');
    assert.equal(segs[1].text, 'precisely locate');

    // SpeechFirstStreamParser must never split on a period inside <en>...</en>
    const parser = new SpeechFirstStreamParser();
    const ev = parser.push(
      '<voice>Đáp án chuẩn là <en>The team is ready. We can go.</en> Bạn nhớ kỹ cấu trúc này. </voice>'
    );
    assert.equal(ev.clauses.length, 1);
    assert.ok(ev.clauses[0].includes('<en>The team is ready. We can go.</en>'));

    // trimMpeg2SilenceFrames strips leading/trailing low-gain frames AND sentinel p23=0 gain=210 padding frames
    const FRAME = 144;
    const fakeMp3 = new Uint8Array(20 * FRAME);
    for (let f = 0; f < 20; f++) {
      const off = f * FRAME;
      fakeMp3[off] = 0xff;
      fakeMp3[off + 1] = 0xf3;
      fakeMp3[off + 2] = 0x64;
      fakeMp3[off + 3] = 0xc4;
      if (f >= 5 && f <= 10) {
        // Active speech frame: p23=1024 (bits 9..20), global_gain=180 (bits 30..37)
        fakeMp3[off + 5] = 0x20;
        fakeMp3[off + 7] = 0x02;
        fakeMp3[off + 8] = 0xd0;
      } else if (f === 19) {
        // Edge Neural trailing sentinel padding frame: p23=0, global_gain=210
        fakeMp3[off + 7] = 0x03;
        fakeMp3[off + 8] = 0x48;
      }
    }
    const trimmed = trimMpeg2SilenceFrames(fakeMp3, 1, 2);
    assert.ok(trimmed.byteLength < fakeMp3.byteLength, 'Must strip bloated dead silence frames');
    assert.equal(trimmed.byteLength, 9 * FRAME); // frames 4..12 inclusive = 9 frames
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
    assert.equal(summary.dailyQuota.dailyHistory7d.length, 7);
    assert.equal(summary.dailyQuota.config.enforceBlocking, false);
    assert.equal(summary.dailyQuota.system.tokensUsed, 1800);
    assert.equal(summary.dailyQuota.system.requestsUsed, 1);

    // Lower soft daily limits to trigger notify-only alerts & verify enforceBlocking stays strictly false
    const savedCfg = await telemetryMod.saveAiQuotaConfig(
      {
        dailyTokenLimit: 10_000,
        perUserDailyTokenLimit: 5_000,
        warnThresholdPct: 80,
        // Even if forced, blocking must remain strictly false
        enforceBlocking: false,
      },
      'admin'
    );
    assert.equal(savedCfg.dailyTokenLimit, 10_000);
    assert.equal(savedCfg.perUserDailyTokenLimit, 5_000);
    assert.equal(savedCfg.enforceBlocking, false);

    await telemetryMod.recordAiTokenUsage({
      userId: 'usr_learner_1',
      username: 'hocvien1',
      endpoint: 'exam-tutor',
      model: 'gemini-3.5-flash-lite',
      promptTokens: 7000,
      completionTokens: 2500,
      totalTokens: 9500,
      latencyMs: 1400,
    });

    const alerted = await telemetryMod.getAdminTelemetrySummary();
    assert.equal(alerted.dailyQuota.system.tokensUsed, 11_300);
    assert.equal(alerted.dailyQuota.system.tokensStatus, 'exceeded');
    assert.equal(alerted.dailyQuota.system.tokensRemaining, 0);
    assert.ok(
      alerted.dailyQuota.alerts.some((a) => a.id === 'sys-token-exceeded' && a.severity === 'critical'),
      'Expected critical notify-only system token alert when exceeding daily target'
    );
    const hv1 = alerted.tokens.byUser.find((u) => u.username === 'hocvien1');
    assert.ok(hv1);
    assert.equal(hv1.todayQuotaStatus, 'exceeded');
    assert.ok(hv1.todayTokenPct >= 100);
  });
});
