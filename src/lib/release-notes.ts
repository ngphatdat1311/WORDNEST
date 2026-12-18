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
