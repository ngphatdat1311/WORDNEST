import crypto from 'node:crypto';
import { LOCAL_EXAM_CATALOG_MANIFEST } from './exam-catalog-version.ts';
import { TtlLruCache } from './server-cache.ts';
import type { ExamPaper, ExamTrack } from '../types/exam.ts';

export interface ExamLatexPassageBox {
  title: string;
  rawTex: string;
  readableText: string;
  imagePaths: string[];
}

export interface ExamLatexPassageGroup {
  qStart: number;
  qEnd: number;
  heading: string;
  passages: ExamLatexPassageBox[];
}

export interface ExamLatexQuestionItem {
  qNum: number;
  rawTex: string;
  readableText: string;
  imagePaths: string[];
  groupIndex: number | null;
}

export interface ExamLatexAst {
  examTrack?: ExamTrack;
  header: string;
  hasStructuredItems: boolean;
  groups: ExamLatexPassageGroup[];
  items: Map<number, ExamLatexQuestionItem>;
}

export interface AstSliceResult {
  usedAst: boolean;
  examTextExcerpt: string;
  questionImagePaths: string[];
  charBudget: number;
}

// In-memory LRU cache for parsed LaTeX ASTs keyed by exam/path + catalogVersion + content hash
const latexAstCache = new TtlLruCache<ExamLatexAst>(64, 60 * 60 * 1000);

export function resetLatexAstCacheForTests(): void {
  latexAstCache.clear();
}

function hashTexContent(rawTex: string): string {
  return crypto.createHash('sha1').update(rawTex).digest('hex').slice(0, 12);
}

function extractImagePaths(texChunk: string): string[] {
  const paths: string[] = [];
  const re = /\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(texChunk)) !== null) {
    const p = m[1]?.trim();
    if (p && !paths.includes(p)) paths.push(p);
  }
  return paths;
}

/**
 * Cleans a LaTeX snippet into compact, high-signal readable text while strictly preserving
 * `\blank[N]` placeholders and Part 7 sentence-insertion markers `—[1]—..—[4]—`.
 */
export function cleanLatexAstSnippet(tex: string): string {
  return String(tex || '')
    .replace(/^\s*%.*$/gm, '')
    .replace(/\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}/g, '[Hình ảnh: $1]')
    .replace(/\\begin\{tabular\}\{[^}]*\}/g, '\n')
    .replace(/\\end\{tabular\}/g, '\n')
    .replace(/\\begin\{(?:enumerate|itemize|quote|center|minipage)\}(?:\[[^\]]*\])?/g, '\n')
    .replace(/\\end\{(?:enumerate|itemize|quote|center|minipage)\}/g, '\n')
    .replace(/\\hline\b/g, '')
    .replace(/(?<!\\)\s&\s/g, ' | ')
    .replace(/\\textbf\{([^}]*)\}/g, '$1')
    .replace(/\\textit\{([^}]*)\}/g, '$1')
    .replace(/\\emph\{([^}]*)\}/g, '$1')
    .replace(/\\underline\{([^}]*)\}/g, '$1')
    .replace(/\\texttt\{([^}]*)\}/g, '$1')
    .replace(/\\url\{([^}]*)\}/g, '$1')
    .replace(/\\(?:quad|qquad|hfill|hrule|medskip|bigskip|smallskip|noindent|newline|par)\b/g, ' ')
    .replace(/\\\\(?:\*?\s*\[[-+]?[0-9.]+(?:pt|em|ex|mm|cm)\])?/gi, '\n')
    .replace(/\\([%&$_#{}])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function parseQuestionRange(text: string): { qStart: number; qEnd: number } | null {
  const m = text.match(/Questions?\s+(\d{1,3})\s*(?:--|–|-)\s*(\d{1,3})/i);
  if (!m) return null;
  const qStart = parseInt(m[1], 10);
  const qEnd = parseInt(m[2], 10);
  // Only treat narrow clusters (2..6 questions) as passage/conversation groups;
  // skip broad section headings like "Double Passages (Questions 176--185)" or "PART 7 (Questions 147--200)".
  if (
    !Number.isFinite(qStart) ||
    !Number.isFinite(qEnd) ||
    qStart < 1 ||
    qEnd > 200 ||
    qEnd < qStart ||
    qEnd - qStart > 5
  ) {
    return null;
  }
  return { qStart, qEnd };
}

function extractHeader(rawTex: string): string {
  const parts: string[] = [];
  for (const cmd of ['badge', 'title', 'subtitle']) {
    const m = rawTex.match(new RegExp(`\\\\${cmd}\\{([^}]+)\\}`));
    if (m && m[1]?.trim()) {
      parts.push(cleanLatexAstSnippet(m[1].trim()));
    }
  }
  return parts.join(' · ').slice(0, 220);
}

type AstToken =
  | { kind: 'section'; index: number; end: number; title: string }
  | { kind: 'subsection'; index: number; end: number; title: string }
  | { kind: 'exambox'; index: number; end: number; title: string; body: string }
  | { kind: 'item'; index: number; end: number; qNum: number; rawTex: string };

/**
 * Parses a WordNest `.tex` exam source into a structured AST of passage groups (`exambox` clusters
 * and `\subsection*{Questions X--Y}` headers) and individual question items (`\item[N.]`).
 */
export function parseExamLatexAst(rawTex: string, examTrack?: ExamTrack): ExamLatexAst {
  const source = String(rawTex || '');
  const header = extractHeader(source);
  const groups: ExamLatexPassageGroup[] = [];
  const items = new Map<number, ExamLatexQuestionItem>();

  if (!source.trim()) {
    return { examTrack, header, hasStructuredItems: false, groups, items };
  }

  const tokens: AstToken[] = [];

  // 1. Find all \begin{exambox}[title] ... \end{exambox} blocks
  const examboxRanges: Array<{ start: number; end: number }> = [];
  const boxRe = /\\begin\{exambox\}(?:\[([^\]]*)\])?([\s\S]*?)\\end\{exambox\}/g;
  let bm: RegExpExecArray | null;
  while ((bm = boxRe.exec(source)) !== null) {
    const start = bm.index;
    const end = bm.index + bm[0].length;
    examboxRanges.push({ start, end });
    tokens.push({
      kind: 'exambox',
      index: start,
      end,
      title: (bm[1] || '').trim(),
      body: (bm[2] || '').trim(),
    });
  }

  const isInsideExambox = (pos: number): boolean =>
    examboxRanges.some((r) => pos >= r.start && pos < r.end);

  // 2. Find all \section*{...} and \subsection*{...} outside exambox
  const secRe = /\\(sub)?section\*?\{([^}]+)\}/g;
  let sm: RegExpExecArray | null;
  while ((sm = secRe.exec(source)) !== null) {
    if (isInsideExambox(sm.index)) continue;
    tokens.push({
      kind: sm[1] ? 'subsection' : 'section',
      index: sm.index,
      end: sm.index + sm[0].length,
      title: sm[2].trim(),
    });
  }

  // 3. Find all \item[N.] blocks outside exambox
  const itemStarts: Array<{ index: number; headerEnd: number; qNum: number }> = [];
  const itemRe = /\\item\[\s*(\d{1,3})\.?\s*\]/g;
  let im: RegExpExecArray | null;
  while ((im = itemRe.exec(source)) !== null) {
    if (isInsideExambox(im.index)) continue;
    const qNum = parseInt(im[1], 10);
    if (Number.isFinite(qNum) && qNum >= 1 && qNum <= 200) {
      itemStarts.push({ index: im.index, headerEnd: im.index + im[0].length, qNum });
    }
  }

  // Compute boundary offsets for items (next \item, \end{enumerate}, \begin{exambox}, \section, \subsection, or EOF)
  const structuralBoundaries: number[] = [source.length];
  for (const r of examboxRanges) structuralBoundaries.push(r.start);
  for (const t of tokens) {
    if (t.kind === 'section' || t.kind === 'subsection') structuralBoundaries.push(t.index);
  }
  const endEnumRe = /\\end\{enumerate\}/g;
  let em: RegExpExecArray | null;
  while ((em = endEnumRe.exec(source)) !== null) {
    if (!isInsideExambox(em.index)) structuralBoundaries.push(em.index);
  }
  for (const it of itemStarts) structuralBoundaries.push(it.index);
  structuralBoundaries.sort((a, b) => a - b);

  for (const it of itemStarts) {
    let endPos = source.length;
    for (const b of structuralBoundaries) {
      if (b > it.headerEnd) {
        endPos = b;
        break;
      }
    }
    tokens.push({
      kind: 'item',
      index: it.index,
      end: endPos,
      qNum: it.qNum,
      rawTex: source.slice(it.headerEnd, endPos).trim(),
    });
  }

  // Sort all tokens by source position so we can associate examboxes & items to their passage groups
  tokens.sort((a, b) => a.index - b.index);

  let currentGroupIdx: number | null = null;
  let groupHasSeenItems = false;

  for (const tok of tokens) {
    if (tok.kind === 'section') {
      currentGroupIdx = null;
      groupHasSeenItems = false;
      continue;
    }

    if (tok.kind === 'subsection') {
      const range = parseQuestionRange(tok.title);
      if (range) {
        groups.push({
          qStart: range.qStart,
          qEnd: range.qEnd,
          heading: cleanLatexAstSnippet(tok.title),
          passages: [],
        });
        currentGroupIdx = groups.length - 1;
        groupHasSeenItems = false;
      } else {
        // Broad subsection like "Double Passages (Questions 176--185)" resets any previous cluster
        currentGroupIdx = null;
        groupHasSeenItems = false;
      }
      continue;
    }

    if (tok.kind === 'exambox') {
      const range = parseQuestionRange(tok.title);
      const boxObj: ExamLatexPassageBox = {
        title: cleanLatexAstSnippet(tok.title),
        rawTex: tok.body,
        readableText: cleanLatexAstSnippet(tok.body),
        imagePaths: extractImagePaths(tok.body),
      };

      if (range) {
        // Starts a new passage group (Part 6 / Part 7 Single, Double, or Triple Passage Document 1)
        groups.push({
          qStart: range.qStart,
          qEnd: range.qEnd,
          heading: boxObj.title,
          passages: [boxObj],
        });
        currentGroupIdx = groups.length - 1;
        groupHasSeenItems = false;
      } else if (currentGroupIdx !== null && !groupHasSeenItems) {
        // Consecutive exambox under the active group before its items:
        // - Document 2 / Document 3 in Part 7 Double & Triple Passages
        // - Schedule / chart / table exambox right under Part 3–4 `\subsection*{Questions X--Y}`
        groups[currentGroupIdx].passages.push(boxObj);
      }
      continue;
    }

    if (tok.kind === 'item') {
      let assignedGroup: number | null = null;
      if (currentGroupIdx !== null) {
        const g = groups[currentGroupIdx];
        if (tok.qNum >= g.qStart && tok.qNum <= g.qEnd) {
          assignedGroup = currentGroupIdx;
          groupHasSeenItems = true;
        }
      }
      if (assignedGroup === null) {
        // Fallback scan in case items appear after a group range match
        const foundIdx = groups.findIndex((g) => tok.qNum >= g.qStart && tok.qNum <= g.qEnd);
        if (foundIdx >= 0) assignedGroup = foundIdx;
      }

      const itemObj: ExamLatexQuestionItem = {
        qNum: tok.qNum,
        rawTex: tok.rawTex,
        readableText: cleanLatexAstSnippet(tok.rawTex),
        imagePaths: extractImagePaths(tok.rawTex),
        groupIndex: assignedGroup,
      };
      if (!items.has(tok.qNum)) {
        items.set(tok.qNum, itemObj);
      }
    }
  }

  return {
    examTrack,
    header,
    hasStructuredItems: items.size > 0,
    groups,
    items,
  };
}

/**
 * Returns a cached AST from RAM LRU keyed by `cacheKey + catalogVersion + contentHash`.
 */
export function getOrParseExamLatexAst(
  cacheKey: string,
  rawTex: string,
  examTrack?: ExamTrack
): ExamLatexAst {
  const fullKey = `${cacheKey}::${LOCAL_EXAM_CATALOG_MANIFEST.catalogVersion}::${hashTexContent(rawTex)}`;
  const hit = latexAstCache.get(fullKey);
  if (hit) return hit;
  const parsed = parseExamLatexAst(rawTex, examTrack);
  latexAstCache.set(fullKey, parsed);
  return parsed;
}

function formatPassageBox(box: ExamLatexPassageBox): string {
  const titleLine = box.title ? `=== ${box.title} ===\n` : '=== ĐOẠN VĂN / BẢNG BIỂU ===\n';
  return `${titleLine}${box.readableText}\n===========`;
}

/**
 * Slices exact, high-signal exam context from a parsed AST:
 * - Part 1 & Part 2 (Q1–31): exact `\item[N.]` + image paths only (zero neighbor bleed).
 * - Part 5 (Q101–130): exact single `\item[N.]` (~180–250 chars — ~55% input token savings!).
 * - Part 3 & Part 4 (Q32–100): full 3-question cluster + attached chart/schedule `exambox`.
 * - Part 6 & Part 7 (Q131–200) / IELTS: 100% of all consecutive `exambox` documents in the
 *   `Questions X--Y` cluster (Single / Double / Triple Passage, dynamic cap 6800 chars) + target item(s),
 *   preserving `\blank[N]` and `—[1]—..—[4]—`.
 */
export function sliceExamContextFromAst(
  ast: ExamLatexAst,
  targetQNums: number[],
  exam: ExamPaper
): AstSliceResult {
  if (!ast.hasStructuredItems) {
    return { usedAst: false, examTextExcerpt: '', questionImagePaths: [], charBudget: 4200 };
  }

  const targets = targetQNums.slice(0, 2);
  const foundTargets = targets
    .map((qNum) => ({ qNum, item: ast.items.get(qNum) }))
    .filter((entry): entry is { qNum: number; item: ExamLatexQuestionItem } => Boolean(entry.item));

  if (foundTargets.length === 0) {
    return { usedAst: false, examTextExcerpt: '', questionImagePaths: [], charBudget: 4200 };
  }

  const imagePaths: string[] = [];
  const chunks: string[] = [];
  const includedGroupIndices = new Set<number>();
  let needsPassageBudget = exam.track === 'ielts_academic';

  // Determine whether all targets are compact standalone items (Part 1, Part 2, Part 5)
  const isCompactStandaloneOnly =
    exam.track === 'toeic_lr' &&
    foundTargets.every(
      ({ qNum, item }) =>
        item.groupIndex === null && ((qNum >= 1 && qNum <= 31) || (qNum >= 101 && qNum <= 130))
    );

  if (ast.header) {
    const compactHeader = isCompactStandaloneOnly ? ast.header.slice(0, 90) : ast.header;
    chunks.push(`[ĐỀ THI]: ${compactHeader}`);
  }

  for (const { qNum, item } of foundTargets) {
    for (const p of item.imagePaths) {
      if (!imagePaths.includes(p)) imagePaths.push(p);
    }

    const isToeicLr = exam.track === 'toeic_lr';
    const isPart1Or2 = isToeicLr && qNum >= 1 && qNum <= 31;
    const isPart5 = isToeicLr && qNum >= 101 && qNum <= 130;
    const isPart3Or4 = isToeicLr && qNum >= 32 && qNum <= 100;
    const isPart6Or7 = (isToeicLr && qNum >= 131 && qNum <= 200) || exam.track === 'ielts_academic';

    if (isPart1Or2 || isPart5) {
      chunks.push(`[CÂU ${qNum}]:\nCâu ${qNum}. ${item.readableText}`);
      continue;
    }

    const group = item.groupIndex !== null ? ast.groups[item.groupIndex] : null;

    if (isPart3Or4 && group && item.groupIndex !== null) {
      if (!includedGroupIndices.has(item.groupIndex)) {
        includedGroupIndices.add(item.groupIndex);
        const groupParts: string[] = [];
        if (group.heading) groupParts.push(`### ${group.heading}`);
        for (const box of group.passages) {
          for (const p of box.imagePaths) {
            if (!imagePaths.includes(p)) imagePaths.push(p);
          }
          groupParts.push(formatPassageBox(box));
        }
        // Include all 3 questions in the Part 3/4 cluster so Cô My sees full conversation context
        for (let n = group.qStart; n <= group.qEnd; n++) {
          const clusterItem = ast.items.get(n);
          if (clusterItem) {
            groupParts.push(`Câu ${n}. ${clusterItem.readableText}`);
          }
        }
        chunks.push(`[CỤM CÂU ${group.qStart}–${group.qEnd}]:\n${groupParts.join('\n\n')}`);
      }
      continue;
    }

    if (isPart6Or7 && group && item.groupIndex !== null) {
      needsPassageBudget = true;
      if (!includedGroupIndices.has(item.groupIndex)) {
        includedGroupIndices.add(item.groupIndex);
        const passageBlocks: string[] = [];
        for (const box of group.passages) {
          for (const p of box.imagePaths) {
            if (!imagePaths.includes(p)) imagePaths.push(p);
          }
          passageBlocks.push(formatPassageBox(box));
        }
        if (passageBlocks.length > 0) {
          chunks.push(
            `[ĐOẠN VĂN CÂU ${group.qStart}–${group.qEnd}]:\n${passageBlocks.join('\n\n')}`
          );
        }
      }
      chunks.push(`[CÂU ${qNum}]:\nCâu ${qNum}. ${item.readableText}`);
      continue;
    }

    // Generic structured item fallback (e.g. standalone item outside TOEIC part ranges)
    chunks.push(`[CÂU ${qNum}]:\nCâu ${qNum}. ${item.readableText}`);
  }

  // Append Official Answer Keys from exam.questions if present
  const keyLines: string[] = [];
  for (const qNum of targetQNums) {
    const qObj = exam.questions.find((q) => q.number === qNum);
    if (qObj && qObj.hasAnswerKey !== false && qObj.correctAnswer) {
      keyLines.push(`Câu ${qNum}: Đáp án chuẩn sách = (${qObj.correctAnswer})`);
    }
  }
  if (keyLines.length > 0) {
    chunks.push(`[ĐÁP ÁN CHÍNH THỨC]: ${keyLines.join(' | ')}`);
  }

  const charBudget = needsPassageBudget ? 6800 : 4200;
  return {
    usedAst: true,
    examTextExcerpt: chunks.join('\n\n').slice(0, charBudget),
    questionImagePaths: imagePaths,
    charBudget,
  };
}

export interface TutorTimingSnapshot {
  t_auth: number;
  t_config: number;
  t_quota: number;
  t_knowledge: number;
  t_pre_llm: number;
}

export interface TutorStreamMetaEvent extends TutorTimingSnapshot {
  tier: string;
  intent: string;
}

/**
 * Lightweight high-resolution pre-LLM timing tracker (`performance.now()`).
 * Emits standard HTTP `Server-Timing` headers and NDJSON `{ type: 'meta', ... }` telemetry.
 */
export class TutorTimingTracker {
  private readonly t0: number;
  private readonly steps: Record<'auth' | 'config' | 'quota' | 'knowledge', number> = {
    auth: 0,
    config: 0,
    quota: 0,
    knowledge: 0,
  };

  constructor() {
    this.t0 = performance.now();
  }

  record(step: 'auth' | 'config' | 'quota' | 'knowledge', startMs: number): void {
    this.steps[step] = Math.max(0, Math.round((performance.now() - startMs) * 10) / 10);
  }

  snapshot(): TutorTimingSnapshot {
    const preLlm = Math.max(0, Math.round((performance.now() - this.t0) * 10) / 10);
    return {
      t_auth: this.steps.auth,
      t_config: this.steps.config,
      t_quota: this.steps.quota,
      t_knowledge: this.steps.knowledge,
      t_pre_llm: preLlm,
    };
  }

  toServerTimingHeader(): string {
    const s = this.snapshot();
    return `auth;dur=${s.t_auth}, config;dur=${s.t_config}, quota;dur=${s.t_quota}, knowledge;dur=${s.t_knowledge}, pre_llm;dur=${s.t_pre_llm}`;
  }
}
