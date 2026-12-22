import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SpeechFirstStreamParser } from '../src/lib/tutor-stream-parser.ts';

describe('SpeechFirstStreamParser (Sub-Second Streaming AI Teacher)', () => {
  it('streams reply deltas immediately, emits clauses on sentence boundaries, and parses actions & chips cleanly', () => {
    const parser = new SpeechFirstStreamParser();
    const chunks = [
      '<rep',
      'ly>Rồi nhìn kỹ câu này nha bạn! Cụm <en>soaring ',
      'land prices</en> là giá đất tăng vọt đó. ',
      'Theo bạn nó khớp với câu hỏi không?</re',
      'ply>\n<actions>[{"type":"highlight","anchorId":"p1_s2","quote":"soaring land prices","color":"gold"}]</actions>\n',
      '<chips>["Chuẩn luôn thầy!", "Giải thích thêm đi"]</chips>',
    ];

    const allDeltas: string[] = [];
    const allClauses: string[] = [];
    for (const c of chunks) {
      const ev = parser.push(c);
      allDeltas.push(...ev.deltas);
      allClauses.push(...ev.clauses);
    }
    const fin = parser.finalize();
    allClauses.push(...fin.remainingClauses);

    const combinedDisplay = allDeltas.join('');
    assert.ok(combinedDisplay.includes('Rồi nhìn kỹ câu này nha bạn!'));
    assert.ok(combinedDisplay.includes('soaring land prices'));
    assert.equal(combinedDisplay.includes('</reply>'), false);
    assert.equal(combinedDisplay.includes('<actions>'), false);

    assert.ok(allClauses.length >= 2, 'Should emit multiple speech clauses incrementally');
    assert.ok(allClauses[0].startsWith('Rồi nhìn kỹ câu này nha bạn!'));
    assert.ok(
      allClauses.some((cl) => cl.includes('<en>soaring land prices</en>')),
      'Must keep <en>...</en> intact inside a single speech clause'
    );

    assert.ok(Array.isArray(fin.actionsRaw) && fin.actionsRaw.length === 1);
    assert.deepEqual(fin.chipsRaw, ['Chuẩn luôn thầy!', 'Giải thích thêm đi']);
  });

  it('does not split sentences prematurely on abbreviations like Mr. or e.g.', () => {
    const parser = new SpeechFirstStreamParser();
    const ev = parser.push(
      '<reply>Câu này nói về Mr. Smith ở đoạn B, e.g. phần chi phí bảo trì đó bạn.</reply>'
    );
    const fin = parser.finalize();
    const clauses = [...ev.clauses, ...fin.remainingClauses];
    assert.equal(clauses.length, 1);
    assert.ok(clauses[0].includes('Mr. Smith'));
  });
});
