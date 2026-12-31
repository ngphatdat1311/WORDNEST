import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  parseReleaseNotes,
  toUserFriendlyReleaseNotes,
  USER_FRIENDLY_RELEASE_NOTES,
} from '../src/lib/release-notes.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');

test('toUserFriendlyReleaseNotes returns curated everyday Vietnamese notes for known versions (3.6.1, 3.6.2, 3.6.0, 3.5.3)', () => {
  for (const version of ['3.6.2', '3.6.1', 'v3.6.1', '3.6.0', '3.5.3']) {
    const output = toUserFriendlyReleaseNotes(
      '- Run Cloudflare D1 SQL migration in src/app/api/updates/route.ts',
      version
    );
    const cleanVer = version.replace(/^v/i, '');
    const expectedLines = USER_FRIENDLY_RELEASE_NOTES[cleanVer];
    assert.ok(expectedLines && expectedLines.length >= 3, `Expected curated notes for ${cleanVer}`);
    for (const line of expectedLines) {
      assert.ok(output.includes(line), `Expected output for ${version} to include "${line}"`);
    }
    assert.doesNotMatch(
      output,
      /\b(D1|SQL|NDJSON|Worker|migration|RBAC|BYOK|ESLint|TypeScript|Cloudflare)\b/i
    );
  }
});

test('toUserFriendlyReleaseNotes strips technical jargon for newer unknown versions and keeps up to 4 concise friendly lines', () => {
  const rawTechnicalAndFriendly = [
    '## [3.9.0] - 2027-02-01',
    '### Cải tiến',
    '- Tối ưu Cloudflare D1 migration và SQL schema cho bảng attempts.',
    '- Streaming NDJSON trong src/app/api/exam-tutor/route.ts nhanh hơn.',
    '- Sửa lỗi RBAC, CSRF và HMAC webhook trên Worker.',
    '- Loại bỏ BYOK trong ExamStudio.tsx và giảm kích thước bundle chunk.',
    '- Giao diện phòng nghe rõ ràng hơn, dễ bấm trên điện thoại.',
    '- Bổ sung nhắc lịch ôn từ vựng thông minh vào buổi tối mỗi ngày.',
    '- Cải thiện giọng đọc Cô My tự nhiên hơn khi giải thích bài nghe dài.',
    '- Tăng tốc độ mở sổ từ vựng khi học viên có nhiều từ đã lưu.',
    '- Thêm chế độ luyện tập nhanh 5 phút trước giờ thi để ôn lại câu hay sai và ghi nhớ cấu trúc ngữ pháp quan trọng hơn mỗi ngày trên mọi thiết bị.',
  ].join('\n');

  const result = toUserFriendlyReleaseNotes(rawTechnicalAndFriendly, '3.9.0');
  const parsed = parseReleaseNotes(result);
  const items = parsed.flatMap((s) => s.items.map((i) => i.text));

  assert.equal(items.length, 4, 'Should cap output at 4 user-friendly bullet items');
  assert.doesNotMatch(
    result,
    /(migration|NDJSON|Cloudflare|D1|\.tsx|RBAC|BYOK|SQL|CSRF|HMAC|webhook|Worker|bundle|chunk|src\/|api\/)/i
  );
  assert.ok(items.some((line) => line.includes('Giao diện phòng nghe rõ ràng hơn')));
  assert.ok(items.some((line) => line.includes('Bổ sung nhắc lịch ôn từ vựng')));
  for (const item of items) {
    assert.ok(item.length <= 120, `Item should be <= 120 chars, got ${item.length}: "${item}"`);
  }
});

test('toUserFriendlyReleaseNotes truncates long non-technical bullets to <= 120 chars', () => {
  const longLine =
    '- Nâng cấp trải nghiệm luyện nghe và đọc hiểu toàn diện giúp học viên dễ dàng theo dõi tiến độ từng kỹ năng mỗi ngày trên cả máy tính lẫn điện thoại mà không bị gián đoạn.';
  const result = toUserFriendlyReleaseNotes(longLine, '4.0.0');
  const items = parseReleaseNotes(result).flatMap((s) => s.items.map((i) => i.text));
  assert.equal(items.length, 1);
  assert.ok(items[0].length <= 120, `Expected truncated length <= 120, got ${items[0].length}`);
});

test('toUserFriendlyReleaseNotes falls back to 3 default friendly highlights when input is all technical or empty', () => {
  const allTechnical = [
    '- Refactor src/components/AppShell.tsx and run ESLint + Playwright preflight audit.',
    '- Fix LRU TTL cache key and cron hydrate SSR/SSG/ISR endpoint regex.',
    '- Update D1 SQL schema migration .mjs and .json configs.',
  ].join('\n');

  const fromTechnical = toUserFriendlyReleaseNotes(allTechnical, '3.9.9');
  const fromEmpty = toUserFriendlyReleaseNotes('', '3.9.9');

  for (const output of [fromTechnical, fromEmpty]) {
    const items = parseReleaseNotes(output).flatMap((s) => s.items.map((i) => i.text));
    assert.equal(items.length, 3);
    assert.ok(output.includes('Cải thiện tốc độ tải và độ mượt khi học tập và làm đề.'));
    assert.ok(output.includes('Nâng cấp trải nghiệm gia sư Cô My và tính năng ôn luyện từ vựng.'));
    assert.ok(output.includes('Sửa một số lỗi nhỏ giúp ứng dụng hoạt động ổn định hơn.'));
  }
});

test('AccountProfileModal exposes in-app check-updates button and desktop download link', () => {
  const src = fs.readFileSync(
    path.join(REPO_ROOT, 'src/components/AccountProfileModal.tsx'),
    'utf8'
  );
  assert.ok(src.includes('data-testid="btn-check-updates-profile"'));
  assert.ok(src.includes('wordnest:check-updates'));
  assert.ok(src.includes('/tai-ung-dung'));
  assert.ok(src.includes('Phiên bản ứng dụng'));
});

test('UpdateNoticeModal, /api/updates, and useAppUpdater enforce user-friendly notes and error messages', () => {
  const modalSrc = fs.readFileSync(
    path.join(REPO_ROOT, 'src/components/UpdateNoticeModal.tsx'),
    'utf8'
  );
  assert.ok(modalSrc.includes('toUserFriendlyReleaseNotes'));

  const apiSrc = fs.readFileSync(
    path.join(REPO_ROOT, 'src/app/api/updates/route.ts'),
    'utf8'
  );
  assert.ok(apiSrc.includes('toUserFriendlyReleaseNotes'));
  assert.ok(!apiSrc.includes('Không thể kết nối GitHub Releases'));
  assert.ok(!apiSrc.includes('Không thể kiểm tra GitHub Releases'));

  const hookSrc = fs.readFileSync(
    path.join(REPO_ROOT, 'src/components/shell/useAppUpdater.ts'),
    'utf8'
  );
  assert.ok(!hookSrc.includes('Không thể kết nối GitHub Releases'));

  const navSrc = fs.readFileSync(
    path.join(REPO_ROOT, 'src/components/shell/AppShellNavigation.tsx'),
    'utf8'
  );
  assert.ok(navSrc.includes('desktop-check-updates-btn'));
  assert.ok(navSrc.includes('mobile-check-updates-btn'));
  assert.ok(navSrc.includes('wordnest:check-updates'));
});
