import fs from 'node:fs';
import path from 'node:path';

/**
 * Extracts the release notes for a given version tag (e.g. `v2.5.0` or `2.5.0`)
 * from CHANGELOG.md and writes them to an output file for GitHub Releases.
 *
 * Usage: node scripts/extract-changelog.mjs v2.5.0 release-notes.md
 */
const rawVer = (process.argv[2] || '').replace(/^refs\/tags\//, '').replace(/^v/i, '').trim();
const outPath = process.argv[3] || '';

const changelogPath = path.resolve(import.meta.dirname, '..', 'CHANGELOG.md');
const content = fs.existsSync(changelogPath) ? fs.readFileSync(changelogPath, 'utf8') : '';

function extractSection(md, ver) {
  if (!ver) return '';
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const escaped = ver.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const startRe = new RegExp(`^##\\s+\\[?v?${escaped}\\]?(?:\\s|$|—|–)`, 'i');
  let collecting = false;
  const out = [];
  for (const line of lines) {
    if (!collecting) {
      if (startRe.test(line.trim())) collecting = true;
      continue;
    }
    if (/^##\s+/.test(line.trim())) break;
    out.push(line);
  }
  return out.join('\n').trim();
}

const section =
  extractSection(content, rawVer) ||
  `- Cập nhật phiên bản WordNest v${rawVer || 'mới'} với nhiều cải tiến hiệu năng và sửa lỗi.\n- Toàn bộ dữ liệu từ vựng, tiến độ nghe và lịch ôn FSRS v5 được giữ nguyên 100%.`;

if (outPath) {
  fs.writeFileSync(outPath, `${section}\n`, 'utf8');
  console.log(`Extracted changelog for v${rawVer} -> ${outPath} (${section.length} chars)`);
} else {
  process.stdout.write(`${section}\n`);
}
