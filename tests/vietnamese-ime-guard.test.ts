import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { recoverEnglishFromVietnameseIme } from '../src/lib/vietnamese-ime-guard.ts';

function simulateUnikeyStep(prev: string, rawNext: string, caret?: number): string {
  return recoverEnglishFromVietnameseIme(prev, rawNext, caret ?? rawNext.length).value;
}

describe('Vietnamese IME (Unikey/Telex) Auto-English Guard', () => {
  it('passes pure ASCII and whitelisted English loanwords through untouched', () => {
    const res = recoverEnglishFromVietnameseIme('hello', 'hello world');
    assert.equal(res.value, 'hello world');
    assert.equal(res.cursorOffsetDelta, 0);

    // Loanwords with accents should NOT be mangled
    assert.equal(recoverEnglishFromVietnameseIme('', 'café').value, 'café');
    assert.equal(recoverEnglishFromVietnameseIme('', 'résumé').value, 'résumé');
    assert.equal(recoverEnglishFromVietnameseIme('', 'naïve').value, 'naïve');
  });

  it('recovers tone-mark words (s, f, r, x, j) cleanly at every Unikey keystroke', () => {
    assert.equal(simulateUnikeyStep('thi', 'thí'), 'this');
    assert.equal(simulateUnikeyStep('hi', 'hỉ'), 'hir');
    assert.equal(simulateUnikeyStep('o', 'ò'), 'of');
    assert.equal(simulateUnikeyStep('e', 'ẽ'), 'ex');
    assert.equal(simulateUnikeyStep('ob', 'ọb'), 'obj');
    assert.equal(simulateUnikeyStep('skill', 'skíll'), 'skills');
  });

  it('recovers double-vowel & d-stroke words (aa, ee, oo, dd) cleanly', () => {
    assert.equal(simulateUnikeyStep('fre', 'frê'), 'free');
    assert.equal(simulateUnikeyStep('to', 'tô'), 'too');
    assert.equal(simulateUnikeyStep('ad', 'ađ'), 'add');
    assert.equal(simulateUnikeyStep('a', 'â'), 'aa');
  });

  it('recovers w-based words (standalone ư, post-consonant ư, aw -> ă, ow -> ơ, uw -> ư)', () => {
    assert.equal(simulateUnikeyStep('', 'ư'), 'w');
    assert.equal(simulateUnikeyStep('wo', 'wỏ'), 'wor');
    assert.equal(simulateUnikeyStep('', 'Ư'), 'W');
    assert.equal(simulateUnikeyStep('Wo', 'Wỏ'), 'Wor');
    assert.equal(simulateUnikeyStep('a', 'ă'), 'aw');
    assert.equal(simulateUnikeyStep('awe', 'awé'), 'awes');
    assert.equal(simulateUnikeyStep('ho', 'hơ'), 'how');
    assert.equal(simulateUnikeyStep('s', 'sư'), 'sw');
    assert.equal(simulateUnikeyStep('t', 'tư'), 'tw');
  });

  it('inserts recovered key at cursor position when editing middle of a word', () => {
    const res = recoverEnglishFromVietnameseIme('he', 'hẻ', 2);
    assert.equal(res.value, 'her');
    assert.equal(res.cursorOffsetDelta, 1);
  });

  it('normalizes macOS/Safari NFD decomposed Vietnamese input cleanly', () => {
    const nfdThis = 'thí'.normalize('NFD');
    assert.equal(simulateUnikeyStep('thi', nfdThis), 'this');
    const nfdFallback = 'thí'.normalize('NFD');
    assert.equal(recoverEnglishFromVietnameseIme('', nfdFallback).value, 'this');
  });

  it('handles stateless fallback for pasted/composed Vietnamese strings including post-consonant/post-vowel ư -> w and punctuated loanwords', () => {
    assert.equal(recoverEnglishFromVietnameseIme('', 'thí hỉed').value, 'this hired');
    assert.equal(recoverEnglishFromVietnameseIme('', 'tưo sưim betưeen').value, 'two swim between');
    assert.equal(recoverEnglishFromVietnameseIme('', 'neưs revieư (ưord)').value, 'news review (word)');
    assert.equal(recoverEnglishFromVietnameseIme('', 'café.').value, 'café.');
  });

  it('maps NFD mid-word cursor positions accurately into NFC offsets', () => {
    const nfdMid = 'thí end'.normalize('NFD'); // 't','h','i','\u0301',' ','e','n','d' -> len 8, caret after combining mark is 4
    const res = recoverEnglishFromVietnameseIme('thi end', nfdMid, 4);
    assert.equal(res.value, 'this end');
    assert.equal(4 + res.cursorOffsetDelta, 4);
  });
});
