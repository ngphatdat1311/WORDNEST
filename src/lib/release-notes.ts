export interface ReleaseNoteItem {
  title?: string;
  text: string;
  children?: string[];
}

export interface ReleaseNoteSection {
  heading?: string;
  items: ReleaseNoteItem[];
}

/**
 * Strips raw Markdown links `[label](url)` -> `label` and backticks cleanly for safe React rendering
 * without ever using dangerouslySetInnerHTML.
 */
export function cleanInlineMarkdown(raw: string): string {
  return String(raw || '')
    .replace(/\[([^\]]+)\]\((?:https?:\/\/|\/|[^)]+)\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Splits a bold prefix like `**Tiêu đề**: nội dung` into `{ title, text }`.
 */
function splitBoldLead(line: string): { title?: string; text: string } {
  const cleaned = cleanInlineMarkdown(line);
  const match = /^\*\*([^*]+)\*\*\s*[:：–—-]?\s*(.*)$/.exec(cleaned);
  if (match) {
    const title = match[1].trim();
    const rest = match[2].replace(/\*\*/g, '').trim();
    return rest ? { title, text: rest } : { text: title };
  }
  return { text: cleaned.replace(/\*\*/g, '').trim() };
}

/**
 * Parses GitHub Release / CHANGELOG.md Markdown body into structured sections and bullet items.
 * Works cleanly on nested Vietnamese/English bullet lists.
 */
export function parseReleaseNotes(markdown: string): ReleaseNoteSection[] {
  const raw = String(markdown || '').replace(/\r\n/g, '\n').trim();
  if (!raw) return [];

  const sections: ReleaseNoteSection[] = [];
  let current: ReleaseNoteSection = { items: [] };

  const pushCurrent = () => {
    if (current.items.length > 0 || current.heading) {
      sections.push(current);
    }
  };

  for (const rawLine of raw.split('\n')) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    // Skip top-level version header (e.g. "## [2.5.0] - 2026-12-09") because the modal already shows version
    if (/^##\s+\[?v?\d+\.\d+\.\d+/.test(trimmed)) continue;

    // Section sub-heading (### ...)
    const headingMatch = /^#{2,4}\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      pushCurrent();
      current = {
        heading: cleanInlineMarkdown(headingMatch[1]).replace(/\*\*/g, '').trim(),
        items: [],
      };
      continue;
    }

    // Nested bullet (indented by >= 2 spaces or tab)
    const nestedMatch = /^(?:\s{2,}|\t+)[-*•]\s+(.+)$/.exec(rawLine);
    if (nestedMatch && current.items.length > 0) {
      const parent = current.items[current.items.length - 1];
      const childText = cleanInlineMarkdown(nestedMatch[1]).replace(/\*\*/g, '').trim();
      if (childText) {
        parent.children = parent.children ? [...parent.children, childText] : [childText];
      }
      continue;
    }

    // Top-level bullet
    const bulletMatch = /^[-*•]\s+(.+)$/.exec(trimmed);
    if (bulletMatch) {
      const parsed = splitBoldLead(bulletMatch[1]);
      if (parsed.text) {
        current.items.push(parsed);
      }
      continue;
    }

    // Plain paragraph line
    const plain = splitBoldLead(trimmed);
    if (plain.text) {
      current.items.push(plain);
    }
  }

  pushCurrent();
  return sections;
}

/**
 * Extracts a specific `## [X.Y.Z]` version block from CHANGELOG.md text.
 */
export function extractChangelogSection(changelogMd: string, version: string): string {
  const cleanVer = String(version || '').replace(/^v/i, '').trim();
  if (!cleanVer) return '';
  const lines = String(changelogMd || '').replace(/\r\n/g, '\n').split('\n');
  const escaped = cleanVer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const startRe = new RegExp(`^##\\s+\\[?v?${escaped}\\]?(?:\\s|$|-)`, 'i');

  let collecting = false;
  const out: string[] = [];
  for (const line of lines) {
    if (!collecting) {
      if (startRe.test(line.trim())) {
        collecting = true;
      }
      continue;
    }
    if (/^##\s+/.test(line.trim())) break;
    out.push(line);
  }
  return out.join('\n').trim();
}

/**
 * Curated, everyday Vietnamese release highlights for learners (strictly non-technical).
 */
export const USER_FRIENDLY_RELEASE_NOTES: Record<string, string[]> = {
  '3.6.6': [
    'Gia sư AI Cô My v2 phản hồi nhanh gấp nhiều lần, bắt đúng lỗi sai bạn vừa chọn và nhớ các bẫy bạn hay vấp.',
    'Giao diện phòng thi & trò chuyện Cô My mượt mà hơn trên cả máy tính lẫn điện thoại, có thẻ thử nhanh 10 giây và lưu từ 1 chạm.',
    'Nâng cấp toàn bộ lời giải 2.800 câu trong kho đề đạt chuẩn 4 lớp dễ hiểu cho người mất gốc.',
    'Cải thiện độ chính xác khi giảng bài đọc đôi/ba Part 7 và tăng tốc độ tải bài học.',
  ],
  '3.6.5': [
    'Bổ sung trang Tải ứng dụng về máy tính và điện thoại cực dễ thao tác.',
    'Thêm nút Kiểm tra cập nhật ngay trong tài khoản và thanh điều hướng.',
    'Thông báo bản cập nhật mới gọn gàng, dễ hiểu hơn cho học viên.',
    'Ứng dụng mở nhanh hơn, Gia sư Cô My phản hồi mượt mà và tự nhiên hơn.',
  ],
  '3.6.4': [
    'Bổ sung trang Tải ứng dụng về máy tính và điện thoại cực dễ thao tác.',
    'Thêm nút Kiểm tra cập nhật ngay trong tài khoản và thanh điều hướng.',
    'Thông báo bản cập nhật mới gọn gàng, dễ hiểu hơn cho học viên.',
    'Ứng dụng mở nhanh hơn, Gia sư Cô My phản hồi mượt mà và tự nhiên hơn.',
  ],
  '3.6.3': [
    'Bổ sung trang Tải ứng dụng về máy tính và điện thoại cực dễ thao tác.',
    'Thêm nút Kiểm tra cập nhật ngay trong tài khoản và thanh điều hướng.',
    'Thông báo bản cập nhật mới gọn gàng, dễ hiểu hơn cho học viên.',
    'Ứng dụng mở nhanh hơn, Gia sư Cô My phản hồi mượt mà và tự nhiên hơn.',
  ],
  '3.6.2': [
    'Ứng dụng tải nhanh hơn và thao tác mượt mà hơn trên cả máy tính lẫn điện thoại.',
    'Gia sư Cô My phản hồi nhanh hơn, giải thích dễ hiểu và tự nhiên hơn.',
    'Bổ sung nút lưu nhanh từ vựng làm sai vào lịch ôn tập chỉ với 1 chạm.',
    'Thêm trang Tải ứng dụng và nút Kiểm tra cập nhật ngay trong tài khoản.',
  ],
  '3.6.1': [
    'Ứng dụng tải nhanh hơn và thao tác mượt mà hơn trên cả máy tính lẫn điện thoại.',
    'Gia sư Cô My phản hồi nhanh hơn, giải thích dễ hiểu và tự nhiên hơn.',
    'Bổ sung nút lưu nhanh từ vựng làm sai vào lịch ôn tập chỉ với 1 chạm.',
    'Thêm trang Tải ứng dụng và nút Kiểm tra cập nhật ngay trong tài khoản.',
  ],
  '3.6.0': [
    'Mở rộng kho đề thực chiến TOEIC với đầy đủ phần Nghe, Đọc và giải thích chi tiết.',
    'Nâng cấp tính năng Đi chợ tự lắp đề theo chủ đề và điểm yếu ngữ pháp.',
    'Cải thiện giao diện phòng thi giúp đọc đề rõ ràng, thoải mái hơn trên mọi màn hình.',
    'Đồng bộ tiến độ học và lịch ôn từ vựng ổn định hơn giữa các thiết bị.',
  ],
  '3.5.3': [
    'Cải thiện tốc độ mở đề thi và phát âm thanh bài nghe liền mạch hơn.',
    'Nâng cấp giọng đọc và cách giải thích từng câu của Gia sư Cô My.',
    'Tối ưu hiển thị trên điện thoại và sửa một số lỗi nhỏ khi làm bài.',
  ],
};

const DEFAULT_FRIENDLY_RELEASE_NOTES: readonly string[] = [
  'Cải thiện tốc độ tải và độ mượt khi học tập và làm đề.',
  'Nâng cấp trải nghiệm gia sư Cô My và tính năng ôn luyện từ vựng.',
  'Sửa một số lỗi nhỏ giúp ứng dụng hoạt động ổn định hơn.',
];

const TECHNICAL_JARGON_RE =
  /(\.tsx?\b|\.mjs\b|\.sql\b|\.json\b|\bsrc\/|\bapi\/|\bHTTP\s+\d{3}\b|\bD1\b|\bSQL\b|\bNDJSON\b|\bWorker\b|\bCloudflare\b|\bVercel\b|\bTypeScript\b|\bESLint\b|\bPlaywright\b|\bmigration\b|\bchunk\b|\bbundle\b|\bLRU\b|\bTTL\b|\bRBAC\b|\bCSRF\b|\bHMAC\b|\bwebhook\b|\bcommit\b|\bpreflight\b|\baudit\b|\bendpoint\b|\bschema\b|\bregex\b|\bcron\b|\bhydrate\b|\bSSR\b|\bSSG\b|\bISR\b|\bBYOK\b)/i;

function truncateFriendlyLine(line: string, maxLen = 120): string {
  const normalized = line.replace(/\s+/g, ' ').replace(/[:：]+$/, '').trim();
  if (normalized.length <= maxLen) return normalized;
  const sliced = normalized.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace >= Math.floor(maxLen * 0.65) ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.replace(/[,;:\-–—]+$/, '').trimEnd()}…`;
}

/**
 * Converts raw GitHub Release / CHANGELOG markdown into concise, student-friendly Vietnamese bullet notes.
 * Strips all developer/infrastructure jargon and falls back to safe everyday highlights when needed.
 */
export function toUserFriendlyReleaseNotes(rawMarkdown: string, version?: string): string {
  const cleanVer = String(version || '').replace(/^v/i, '').trim();
  if (cleanVer && USER_FRIENDLY_RELEASE_NOTES[cleanVer]) {
    return USER_FRIENDLY_RELEASE_NOTES[cleanVer].map((line) => `- ${line}`).join('\n');
  }

  const sections = parseReleaseNotes(rawMarkdown || '');
  const friendlyLines: string[] = [];
  const seen = new Set<string>();

  for (const section of sections) {
    for (const item of section.items) {
      const combined = item.title ? `${item.title}: ${item.text}` : item.text;
      const cleaned = cleanInlineMarkdown(combined).replace(/\*\*/g, '').trim();
      if (!cleaned || TECHNICAL_JARGON_RE.test(cleaned)) continue;

      const concise = truncateFriendlyLine(cleaned, 120);
      const dedupeKey = concise.toLowerCase();
      if (seen.has(dedupeKey)) continue;

      seen.add(dedupeKey);
      friendlyLines.push(concise);
      if (friendlyLines.length >= 4) break;
    }
    if (friendlyLines.length >= 4) break;
  }

  const finalLines =
    friendlyLines.length > 0 ? friendlyLines : [...DEFAULT_FRIENDLY_RELEASE_NOTES];
  return finalLines.map((line) => `- ${line}`).join('\n');
}

