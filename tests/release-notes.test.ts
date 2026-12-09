import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  cleanInlineMarkdown,
  extractChangelogSection,
  parseReleaseNotes,
} from '../src/lib/release-notes.ts';

describe('In-App Update Release Notes Parser & Changelog Extractor', () => {
  it('strips inline markdown links and backticks cleanly without HTML injection', () => {
    assert.equal(
      cleanInlineMarkdown('Xem [`route.ts`](src/app/api/translate/route.ts) và `vietsub-align.ts`'),
      'Xem route.ts và vietsub-align.ts'
    );
  });

  it('extracts the exact version section from CHANGELOG.md', () => {
    const changelogPath = path.resolve(import.meta.dirname, '..', 'CHANGELOG.md');
    const md = fs.readFileSync(changelogPath, 'utf8');
    const v260 = extractChangelogSection(md, 'v2.6.0');
    assert.ok(v260.includes('Vietsub YouTube 4 Tầng'), 'Expected v2.6.0 notes');
    assert.ok(!v260.includes('## [2.5.0]'), 'Should stop before previous version header');
  });

  it('parses nested Vietnamese release bullets into structured sections and items', () => {
    const sample = `
## [2.6.0] - 2026-12-10

- **Cập nhật lớn**: Bổ sung hộp thoại cập nhật trong app
  - Liệt kê chi tiết mọi tính năng mới
  - Có thanh tiến độ tải và nút cài đặt ngay
- **Sửa lỗi**: Vá 3 lỗi nhỏ về âm thanh
`;
    const sections = parseReleaseNotes(sample);
    assert.equal(sections.length, 1);
    assert.equal(sections[0].items.length, 2);
    assert.equal(sections[0].items[0].title, 'Cập nhật lớn');
    assert.equal(sections[0].items[0].text, 'Bổ sung hộp thoại cập nhật trong app');
    assert.deepEqual(sections[0].items[0].children, [
      'Liệt kê chi tiết mọi tính năng mới',
      'Có thanh tiến độ tải và nút cài đặt ngay',
    ]);
    assert.equal(sections[0].items[1].title, 'Sửa lỗi');
  });
});
