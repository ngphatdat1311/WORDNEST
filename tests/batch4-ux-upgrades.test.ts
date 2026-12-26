import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { parseBulkLine } from '../src/lib/dictation-engine.ts';
import { TOEIC_AUDIO_DICTATION_LESSONS } from '../src/lib/toeic-audio-dictation-lessons.ts';
import { recoverEnglishFromVietnameseIme } from '../src/lib/vietnamese-ime-guard.ts';

const ROOT = process.cwd();
const readSrc = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('UX-401 — BYOK 3-step visual red-arrow guide, AIza auto-extract, BYOK status pill, Aoede save mode & clear 429 notice', () => {
  const visualSrc = readSrc('src/components/ByokVisualSteps.tsx');
  assert.ok(visualSrc.includes('byok-visual-steps'));
  assert.ok(visualSrc.includes('Set up billing'));
  assert.ok(visualSrc.includes('#DC2626'), 'Must include red pointer arrows in SVG illustrations');

  const wizardSrc = readSrc('src/components/PersonalGeminiKeyWizard.tsx');
  assert.ok(wizardSrc.includes('<ByokVisualSteps'));
  assert.ok(wizardSrc.includes('extractGeminiApiKey'));

  const guideSrc = readSrc('src/app/huong-dan/page.tsx');
  assert.ok(guideSrc.includes('<ByokVisualSteps'));
  assert.ok(guideSrc.includes('Kiểm tra khóa ngay'));

  const controlSrc = readSrc('src/components/exam/TeacherControlPanel.tsx');
  assert.ok(controlSrc.includes('toggle-aoede-save-mode'));

  const turnSrc = readSrc('src/components/exam/studio/useExamTutorTurn.ts');
  assert.ok(turnSrc.includes('shouldAutoSpeak') && turnSrc.includes('gemini-rate-limited-429'));

  const drawerSrc = readSrc('src/components/exam/studio/TutorDrawerPanel.tsx');
  assert.ok(drawerSrc.includes('tutor-key-mode-pill'));
});

test('UX-402 — Strict 3-tier Socratic prompt, sessionMistakePattern, voice review-before-send, quick vocab save + 👍/👎 & keyed InlineTeacherCoach reset + TTS', () => {
  const promptSrc = readSrc('src/lib/exam-tutor/tutor-prompt.server.ts');
  assert.ok(promptSrc.includes('isStrictSocraticTurn1'));
  assert.ok(promptSrc.includes('TUYỆT ĐỐI KHÔNG tiết lộ chữ cái đáp án đúng'));
  assert.ok(promptSrc.includes('sessionMistakePattern'));

  const micSrc = readSrc('src/components/exam/studio/TutorChatInputBar.tsx');
  assert.ok(micSrc.includes('btn-cancel-mic-recording'));
  assert.ok(micSrc.includes('setChatInput(finalText.trim())'));

  const listSrc = readSrc('src/components/exam/studio/TutorChatMessagesList.tsx');
  assert.ok(listSrc.includes('tutor-quick-save-vocab'));
  assert.ok(listSrc.includes('tutor-rate-up') && listSrc.includes('tutor-rate-down'));

  const inlineCoachSrc = readSrc('src/components/exam/InlineTeacherCoachButton.tsx');
  assert.ok(inlineCoachSrc.includes('InlineTeacherCoachInner key={`${props.mode}:${contextKey}`}'));
  assert.ok(inlineCoachSrc.includes('inline-coach-speak-btn'));
});

test('UX-403 — Flashcard 5-step Undo (Ctrl+Z), session persistence, swipe stamps, bulk CSV/TSV parser & VocabHub front-door shortcuts', () => {
  const fcSrc = readSrc('src/components/FlashcardView.tsx');
  assert.ok(fcSrc.includes('flashcard-undo-btn') && fcSrc.includes('MAX_UNDO_STACK = 5'));
  assert.ok(fcSrc.includes('FLASHCARD_SESSION_STORAGE_KEY'));
  assert.ok(fcSrc.includes('flashcard-swipe-stamp') && fcSrc.includes('QUÊN'));

  const hubSrc = readSrc('src/components/VocabHubView.tsx');
  assert.ok(hubSrc.includes('btn-vocab-quick-8') && hubSrc.includes('btn-vocab-arcade-shortcut'));

  const addSrc = readSrc('src/components/AddWordView.tsx');
  assert.ok(addSrc.includes('btn-upload-csv-vocab'));

  // Test CSV/TSV/Pipe parsing & header skipping
  assert.equal(parseBulkLine('word,meaning'), null, 'CSV header must be skipped');
  assert.equal(parseBulkLine('Term\tDefinition'), null, 'TSV header must be skipped');

  const tsv = parseBulkLine('reimbursement\tkhoản hoàn ứng');
  assert.deepEqual(tsv?.word, 'reimbursement');
  assert.deepEqual(tsv?.meaning, 'khoản hoàn ứng');

  const csv = parseBulkLine('"negotiate","đàm phán, thương lượng"');
  assert.deepEqual(csv?.word, 'negotiate');
  assert.deepEqual(csv?.meaning, 'đàm phán, thương lượng');

  const pipe = parseBulkLine('agenda | /əˈdʒen.də/ | chương trình họp | Check the agenda. | noun');
  assert.equal(pipe?.word, 'agenda');
  assert.equal(pipe?.phonetic, '/əˈdʒen.də/');
  assert.equal(pipe?.meaning, 'chương trình họp');
});

test('UX-404 — Dictation VNI/Telex/Off IME toggle, auto-jump guard, compact mobile cards + fallback thumb, 10 Pure-Audio TOEIC MP3 lessons & 0.8x real Shadowing audio', () => {
  // VNI recovery works cleanly when imeMode === 'vni'
  const vniRes = recoverEnglishFromVietnameseIme('a', 'á', 1, { lastKey: '1', imeMode: 'vni' });
  assert.equal(vniRes.value, 'a1');

  const typingSrc = readSrc('src/components/dictation/studio/DictationTypingArea.tsx');
  assert.ok(typingSrc.includes('dictation-ime-mode-group'));
  assert.ok(typingSrc.includes('dictation-auto-jump-toggle'));

  const dictViewSrc = readSrc('src/components/DictationView.tsx');
  assert.ok(dictViewSrc.includes('TOEIC_AUDIO_DICTATION_LESSONS'));
  assert.ok(dictViewSrc.includes('dictation-fallback-thumb'));
  assert.ok(dictViewSrc.includes('flex-row sm:flex-col'));

  const shadowSrc = readSrc('src/components/ShadowingPanel.tsx');
  assert.ok(shadowSrc.includes('shadowing-slow-audio-btn') && shadowSrc.includes('onReplayAudioSlow'));
  assert.ok(shadowSrc.includes('shadowing-electron-notice'));

  // All 10 Pure-Audio TOEIC Office Dictation lessons exist on disk with valid timestamps & VI translations
  assert.equal(TOEIC_AUDIO_DICTATION_LESSONS.length, 10);
  for (const lesson of TOEIC_AUDIO_DICTATION_LESSONS) {
    assert.equal(lesson.sourceType, 'audio');
    assert.ok(lesson.audioUrl && lesson.audioUrl.startsWith('/audio/dictation-toeic-'));
    const diskPath = path.join(ROOT, 'public', lesson.audioUrl.replace(/^\/+/, ''));
    assert.ok(fs.existsSync(diskPath), `Missing MP3 file: ${diskPath}`);
    assert.ok(fs.statSync(diskPath).size > 50_000, `MP3 too small: ${diskPath}`);
    assert.ok(lesson.segments.length >= 5, `Expected >=5 segments in ${lesson.id}`);
    for (const seg of lesson.segments) {
      assert.ok(seg.end > seg.start, `Invalid segment timing in ${lesson.id}`);
      assert.ok(seg.vi && seg.vi.length > 8, `Missing Vietnamese translation in ${lesson.id}`);
    }
  }
});
