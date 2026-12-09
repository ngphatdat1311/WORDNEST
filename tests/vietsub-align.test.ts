import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  alignVietnameseCaptions,
  cleanCaptionText,
  dedupeRollingRawCaptions,
  isNoiseCaption,
  isValidMyMemoryTranslation,
  mergeIntoSentences,
  pickVietnameseCaptionTrack,
  sanitizeTranslateText,
} from '../src/lib/vietsub-align.ts';

describe('Tier 0 — YouTube Caption Cleaning & Smart Clause Segmentation', () => {
  it('preserves literal < and > entities while stripping real HTML/XML tags', () => {
    const cleaned = cleanCaptionText('<i>if</i> x &lt; 5 and y &gt; 2 &amp; z &apos;ok&apos;');
    assert.equal(cleaned, "if x < 5 and y > 2 & z 'ok'");
  });

  it('strips zero-width spaces, speaker tags, music notes, and stage cues while preserving prose parentheses', () => {
    assert.equal(
      cleanCaptionText('\u200B[Mr. Beast] (contestants cheering) ♪ Hello world! ♪'),
      'Hello world!'
    );
    assert.equal(
      cleanCaptionText('So try cutting down (or even quitting).'),
      'So try cutting down (or even quitting).'
    );
    assert.equal(cleanCaptionText('Smile &#128512; &nbsp; ok'), 'Smile 😀 ok');
  });

  it('does not drop real dialogue wrapped between two stage cues', () => {
    assert.equal(isNoiseCaption('(Laughing) I cannot believe that (smiles)'), false);
    assert.equal(isNoiseCaption('[Music]'), true);
    assert.equal(isNoiseCaption('(Applause)'), true);
    assert.equal(isNoiseCaption('Transcriber: Jane Doe'), true);
  });

  it('deduplicates rolling ASR cumulative captions and consecutive repeats', () => {
    const deduped = dedupeRollingRawCaptions([
      { start: 1.0, dur: 2.0, text: 'Hello everyone' },
      { start: 1.5, dur: 2.0, text: 'Hello everyone' },
      { start: 2.2, dur: 2.5, text: 'Hello everyone welcome back to the show' },
    ]);
    assert.equal(deduped.length, 2);
    assert.equal(deduped[0].text, 'Hello everyone');
    assert.equal(deduped[1].text, 'welcome back to the show');
  });

  it('splits unpunctuated ASR captions at clause boundaries instead of dangling prepositions', () => {
    const raw = [
      { start: 0, dur: 2.5, text: 'when you think about how the brain learns new things every single day' },
      { start: 2.5, dur: 2.5, text: 'because most people try to memorize everything at once without taking a break' },
      { start: 5.0, dur: 2.5, text: 'so they forget almost everything before the next morning' },
    ];
    const segments = mergeIntoSentences(raw);
    assert.ok(segments.length >= 2);
    // Should split cleanly before "because"
    assert.ok(segments[0].text.endsWith('every single day'));
    assert.ok(segments[1].text.startsWith('because most people'));
  });

  it('resets bufEnd cleanly across segments so overlapping cues do not inflate later segment ends', () => {
    const raw = [
      { start: 0, dur: 12.0, text: 'First complete sentence right here.' },
      { start: 3.0, dur: 2.0, text: 'Second short sentence.' },
    ];
    const segments = mergeIntoSentences(raw);
    assert.equal(segments.length, 2);
    assert.ok(segments[1].end <= 6.0, `Expected seg 2 end <= 6.0, got ${segments[1].end}`);
    assert.ok(segments[1].end >= segments[1].start + 0.8);
  });
});

describe('Tier 1 — Native YouTube Vietnamese Track Selection & Alignment', () => {
  it('picks only manual Vietnamese tracks and ignores ASR Vietnamese tracks', () => {
    const asrOnly = [
      { baseUrl: 'https://youtube.com/en', languageCode: 'en', kind: 'asr' },
      { baseUrl: 'https://youtube.com/vi-asr', languageCode: 'vi', kind: 'asr' },
    ];
    assert.equal(pickVietnameseCaptionTrack(asrOnly), null);

    const withManualVi = [
      ...asrOnly,
      { baseUrl: 'https://youtube.com/vi-manual', languageCode: 'vi-VN' },
    ];
    assert.equal(pickVietnameseCaptionTrack(withManualVi)?.baseUrl, 'https://youtube.com/vi-manual');
  });

  it('aligns Vietnamese cues onto English segments by maximum timestamp overlap', () => {
    const enSegments = [
      { id: 'seg-1', start: 0.0, end: 4.0, text: 'Thank you for coming today.' },
      { id: 'seg-2', start: 4.2, end: 8.5, text: 'I want to tell you three stories.' },
    ];
    const viCues = [
      { start: 0.1, dur: 3.6, text: 'Cảm ơn các bạn đã đến hôm nay.' },
      { start: 4.3, dur: 2.0, text: 'Tôi muốn kể cho các bạn' },
      { start: 6.3, dur: 2.0, text: 'nghe ba câu chuyện.' },
    ];
    const aligned = alignVietnameseCaptions(enSegments, viCues);
    assert.equal(aligned[0].vi, 'Cảm ơn các bạn đã đến hôm nay.');
    assert.equal(aligned[0].viSource, 'youtube');
    assert.equal(aligned[1].vi, 'Tôi muốn kể cho các bạn nghe ba câu chuyện.');
    assert.equal(aligned[1].viSource, 'youtube');
  });

  it('rejects time-shifted Vietnamese tracks (e.g. TED Talks with added intro bumper)', () => {
    const enSegments = [
      { id: 'seg-1', start: 27.1, end: 29.7, text: 'Good morning. How are you?' },
      { id: 'seg-2', start: 29.8, end: 32.8, text: "It's been great, hasn't it?" },
    ];
    const shiftedViCues = [
      { start: 3.5, dur: 3.6, text: 'Xin chào. Quý vị khỏe không ạ?' },
      { start: 7.1, dur: 3.4, text: 'Những ngày qua thật là tuyệt vời phải không ạ?' },
    ];
    const aligned = alignVietnameseCaptions(enSegments, shiftedViCues);
    assert.equal(aligned[0].vi, undefined);
    assert.equal(aligned[0].viSource, undefined);
  });
});

describe('Tier 3 — Translation Safety & MyMemory Validation', () => {
  it('truncates UTF-16 surrogate pairs safely without throwing URIError', () => {
    const text = 'a'.repeat(189) + '😀😀😀';
    const truncated = sanitizeTranslateText(text, 190);
    assert.doesNotThrow(() => encodeURIComponent(truncated));
    assert.ok(truncated.length <= 190);
  });

  it('rejects MyMemory error messages and low-confidence fuzzy TM garbage', () => {
    assert.equal(
      isValidMyMemoryTranslation({
        responseStatus: 200,
        responseData: {
          translatedText: 'QUERY LENGTH LIMIT EXCEEDED. MAX ALLOWED QUERY : 500 CHARS',
          match: 1,
        },
      }),
      null
    );
    assert.equal(
      isValidMyMemoryTranslation({
        responseStatus: 200,
        responseData: { translatedText: 'Bản dịch mờ rác', match: 0.35 },
      }),
      null
    );
    assert.equal(
      isValidMyMemoryTranslation({
        responseStatus: 403,
        responseData: { translatedText: 'Error', match: 1 },
      }),
      null
    );
    assert.equal(
      isValidMyMemoryTranslation({
        responseStatus: 200,
        responseData: { translatedText: 'Xin chào thế giới', match: 0.92 },
      }),
      'Xin chào thế giới'
    );
  });
});
