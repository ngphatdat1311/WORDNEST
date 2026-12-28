import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  buildInstalledOtaExamPapers,
  getEffectiveLocalCatalogVersion,
  invalidateOtaPackCache,
  mergeWithOtaExams,
  resolveOtaLocalFilePath,
  sanitizeOtaRelPath,
} from '../src/lib/exam-ota-store.server.ts';

describe('OTA Exam Pack Store (Independent Exam Catalog Updates)', () => {
  it('blocks path traversal and unsafe asset paths strictly', () => {
    assert.equal(sanitizeOtaRelPath('../etc/passwd'), null);
    assert.equal(sanitizeOtaRelPath('exams-latex/../../secret.env'), null);
    assert.equal(sanitizeOtaRelPath('exams-latex//bad.tex'), null);
    assert.equal(sanitizeOtaRelPath('exams-latex/toeic-ai-450-t2-lc.tex'), 'exams-latex/toeic-ai-450-t2-lc.tex');
    assert.equal(sanitizeOtaRelPath('/exam-images/test-q1.jpg'), 'exam-images/test-q1.jpg');
  });

  it('loads installed OTA metadata without exposing answer keys and merges without duplicates', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-ota-test-'));
    const prevDataDir = process.env.WORDNEST_DATA_DIR;
    process.env.WORDNEST_DATA_DIR = tmpDir;
    invalidateOtaPackCache();

    try {
      const packDir = path.join(tmpDir, 'exam-packs');
      fs.mkdirSync(path.join(packDir, 'files', 'exams-latex'), { recursive: true });
      fs.writeFileSync(path.join(packDir, 'files', 'exams-latex', 'toeic-ota-mock-999-rc.tex'), '\\title{OTA Test}');

      const manifest = {
        catalogVersion: '2099.01.01-1',
        updatedAt: '2099-01-01',
        highlights: ['OTA Test Exam'],
        exams: [
          {
            id: 'toeic-ota-mock-999-rc',
            track: 'toeic_lr',
            skill: 'reading',
            targetLevel: '600-700',
            bookGroup: 'WordNest TOEIC OTA Mock · Bộ 99',
            testNumber: 99,
            title: 'WordNest TOEIC OTA Mock · Bộ 99 — Reading (RC)',
            subtitle: 'OTA Test',
            badge: 'WORDNEST · 600–700 RC',
            durationMin: 75,
            description: 'OTA test exam',
            latexUrl: '/exams-latex/toeic-ota-mock-999-rc.tex',
            qSpec: { startNum: 101, count: 100, track: 'toeic_lr', skill: 'reading' },
          },
        ],
        answerKeys: {
          'toeic-ota-mock-999-rc': 'ABCD'.repeat(25),
        },
      };
      fs.writeFileSync(path.join(packDir, 'ota-catalog.json'), JSON.stringify(manifest));
      invalidateOtaPackCache();

      assert.equal(getEffectiveLocalCatalogVersion(), '2099.01.01-1');

      const otaPapers = buildInstalledOtaExamPapers();
      assert.equal(otaPapers.length, 1);
      assert.equal(otaPapers[0].id, 'toeic-ota-mock-999-rc');
      assert.equal(otaPapers[0].questions.length, 100);
      assert.equal(otaPapers[0].questions[0].number, 101);
      assert.equal(otaPapers[0].questions[0].correctAnswer, '');
      assert.equal(otaPapers[0].questions[0].hasAnswerKey, false);
      assert.equal(otaPapers[0].questions[3].correctAnswer, '');
      assert.equal(otaPapers[0].questions[3].hasAnswerKey, false);
      assert.equal(otaPapers[0].latexUrl, '/api/exam-pack-asset?path=exams-latex%2Ftoeic-ota-mock-999-rc.tex');

      const resolved = resolveOtaLocalFilePath(otaPapers[0].latexUrl!);
      assert.ok(resolved && fs.existsSync(resolved));

      const merged = mergeWithOtaExams([
        { ...otaPapers[0], title: 'Old Bundled Version' },
      ]);
      assert.equal(merged.length, 1);
      assert.equal(merged[0].title, 'WordNest TOEIC OTA Mock · Bộ 99 — Reading (RC)');
    } finally {
      if (prevDataDir === undefined) delete process.env.WORDNEST_DATA_DIR;
      else process.env.WORDNEST_DATA_DIR = prevDataDir;
      invalidateOtaPackCache();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
