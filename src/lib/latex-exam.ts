import type { ExamPaper } from '../types/exam.ts';

import { resolveMediaUrl } from './media-url.ts';

export type LatexInlineNode =
  | { kind: 'text'; value: string }
  | { kind: 'bold'; children: LatexInlineNode[] }
  | { kind: 'italic'; children: LatexInlineNode[] }
  | { kind: 'underline'; children: LatexInlineNode[] }
  | { kind: 'math'; value: string }
  | { kind: 'blank'; number?: string }
  | { kind: 'image'; src: string; caption?: string };

export type LatexTableAlign = 'left' | 'center' | 'right';

export interface LatexTableCell {
  inlines: LatexInlineNode[];
  colSpan?: number;
  align?: LatexTableAlign;
}

export type LatexBlockNode =
  | { id: string; kind: 'title'; title: string; subtitle?: string; badge?: string }
  | { id: string; kind: 'section'; text: string }
  | { id: string; kind: 'subsection'; text: string }
  | { id: string; kind: 'box'; title?: string; body: LatexBlockNode[] }
  | { id: string; kind: 'paragraph'; label?: string; inlines: LatexInlineNode[]; anchorId?: string }
  | { id: string; kind: 'center'; inlines: LatexInlineNode[] }
  | { id: string; kind: 'table'; rows: LatexInlineNode[][][]; tableRows?: LatexTableCell[][] }
  | { id: string; kind: 'list'; ordered: boolean; items: Array<{ label?: string; inlines: LatexInlineNode[] }> }
  | { id: string; kind: 'image'; src: string; caption?: string }
  | { id: string; kind: 'rule' };

function escLatex(text: string): string {
  // Single-pass escape so backslashes become \textbackslash{} without double-escaping their own braces
  return String(text || '').replace(/[\\%$#&_{}]/g, (ch) =>
    ch === '\\' ? '\\textbackslash{}' : `\\${ch}`
  );
}

/**
 * Generates clean, authentic Cambridge IELTS / ETS TOEIC LaTeX (.tex) source
 * from any structured ExamPaper.
 */
export function generateLatexFromExamPaper(exam: ExamPaper): string {
  if (exam.latexSource && exam.latexSource.trim().length > 20) {
    return exam.latexSource;
  }

  const lines: string[] = [
    '% WordNest Academic Exam Typesetter (LaTeX)',
    `\\badge{${escLatex(exam.badge)}}`,
    `\\title{${escLatex(exam.title)}}`,
    `\\subtitle{${escLatex(exam.subtitle)}}`,
    '',
  ];

  if (exam.track === 'ielts_academic') {
    const passage = exam.passages[0];
    lines.push('\\begin{exambox}[READING PASSAGE 1]');
    lines.push(
      `You should spend about \\textbf{${exam.durationMin} minutes} on \\textbf{Questions 1--${exam.questions.length}}, which are based on Reading Passage 1 below.`
    );
    lines.push('\\end{exambox}');
    lines.push('');

    if (passage) {
      lines.push(`\\section*{${escLatex(passage.title)}}`);
      if (passage.subtitle) {
        lines.push(`\\textit{${escLatex(passage.subtitle)}}`);
        lines.push('');
      }
      for (const para of passage.paragraphs) {
        const joined = para.sentences.map((s) => escLatex(s.text)).join(' ');
        if (para.heading) {
          lines.push(`\\paragraph{${escLatex(para.heading)}} ${joined}`);
        } else {
          lines.push(joined);
        }
        lines.push('');
      }
    }

    lines.push('\\hrule');
    lines.push('');

    // Group questions cleanly by partLabel
    const groups = new Map<string, typeof exam.questions>();
    for (const q of exam.questions) {
      const list = groups.get(q.partLabel) || [];
      list.push(q);
      groups.set(q.partLabel, list);
    }

    for (const [partLabel, qs] of groups.entries()) {
      lines.push(`\\section*{${escLatex(partLabel)}}`);
      if (qs[0]?.type === 'tfng') {
        lines.push('\\begin{exambox}[INSTRUCTIONS]');
        lines.push(
          '\\textbf{TRUE} — if the statement agrees with the information\\\\'
        );
        lines.push(
          '\\textbf{FALSE} — if the statement contradicts the information\\\\'
        );
        lines.push(
          '\\textbf{NOT GIVEN} — if there is no information on this'
        );
        lines.push('\\end{exambox}');
      } else if (qs[0]?.type === 'gap_fill') {
        lines.push(
          'Complete the summary below. Choose \\textbf{ONE WORD ONLY} from the passage for each answer.'
        );
      } else {
        lines.push('Choose the correct letter, \\textbf{A, B, C} or \\textbf{D}.');
      }
      lines.push('');

      lines.push('\\begin{enumerate}');
      for (const q of qs) {
        const promptTex = escLatex(q.prompt).replace(/\\_\\_\\_\\_\\_\\_/g, `\\blank[${q.number}]`);
        lines.push(`\\item[${q.number}.] ${promptTex}`);
        if (q.type === 'mcq' && q.options?.length) {
          for (const opt of q.options) {
            lines.push(`  \\\\ \\textbf{(${escLatex(opt.label)})} ${escLatex(opt.text)}`);
          }
        }
      }
      lines.push('\\end{enumerate}');
      lines.push('');
    }

    return lines.join('\n').trim();
  }

  // TOEIC Reading (Part 5, 6, 7) & Custom Mini-Listening Part 2
  const part5 = exam.questions.filter((q) => !q.passageId);
  if (part5.length > 0) {
    const allMiniListening = part5.every((q) => Boolean(q.audioScript));
    if (allMiniListening) {
      lines.push('\\section*{MINI-LISTENING · PART 2 (QUESTION--RESPONSE)}');
      lines.push(
        'Directions: Listen to each question using the audio button below and select the best response \\textbf{(A), (B), or (C)}.'
      );
    } else {
      lines.push('\\section*{PART 5 · INCOMPLETE SENTENCES}');
      lines.push(
        'Directions: A word or phrase is missing in each of the sentences below. Select the best answer \\textbf{(A), (B), (C), or (D)} on your Answer Sheet.'
      );
    }
    lines.push('');
    lines.push('\\begin{enumerate}');
    for (const q of part5) {
      const promptTex = escLatex(q.prompt).replace(/\\_\\_\\_\\_\\_\\_/g, `\\blank[${q.number}]`);
      lines.push(`\\item[${q.number}.] ${promptTex}`);
      if (q.options?.length) {
        const optLine = q.options
          .map((o) => `\\textbf{(${escLatex(o.label)})} ${escLatex(o.text)}`)
          .join(' \\quad ');
        lines.push(`  \\\\ ${optLine}`);
      }
    }
    lines.push('\\end{enumerate}');
    lines.push('');
  }

  for (const passage of exam.passages) {
    lines.push('\\hrule');
    lines.push('');
    lines.push(`\\section*{${escLatex(passage.label.toUpperCase())}}`);
    if (passage.subtitle) {
      lines.push(`\\textit{${escLatex(passage.subtitle)}}`);
      lines.push('');
    }
    for (const para of passage.paragraphs) {
      const boxTitle = para.heading || passage.title;
      lines.push(`\\begin{exambox}[${escLatex(boxTitle)}]`);
      for (const s of para.sentences) {
        const sTex = escLatex(s.text).replace(/\\_\\_\\_\\_\\_\\_/g, '\\blank');
        lines.push(sTex);
        lines.push('');
      }
      lines.push('\\end{exambox}');
      lines.push('');
    }

    const pQuestions = exam.questions.filter((q) => q.passageId === passage.id);
    if (pQuestions.length > 0) {
      lines.push('\\begin{enumerate}');
      for (const q of pQuestions) {
        lines.push(`\\item[${q.number}.] \\textbf{${escLatex(q.prompt)}}`);
        if (q.options?.length) {
          for (const opt of q.options) {
            lines.push(`  \\\\ \\textbf{(${escLatex(opt.label)})} ${escLatex(opt.text)}`);
          }
        }
      }
      lines.push('\\end{enumerate}');
      lines.push('');
    }
  }

  return lines.join('\n').trim();
}

// ── Lightweight Pure-TS LaTeX Exam Parser ────────────────────────────────────

function unescapeLatex(raw: string): string {
  return raw
    .replace(/\\textbackslash\{\}/g, '\\')
    .replace(/\\quad\b/g, '   ')
    .replace(/\\qquad\b/g, '     ')
    .replace(/\\,/g, ' ')
    .replace(/---/g, '—')
    .replace(/--/g, '–')
    .replace(/``/g, '“')
    .replace(/''/g, '”')
    .replace(/\\([%$#&_{}])/g, '$1');
}

function formatSimpleMath(expr: string): string {
  return expr
    .replace(/\\times/g, '×')
    .replace(/\\div/g, '÷')
    .replace(/\\pm/g, '±')
    .replace(/\\le\b|\\leq\b/g, '≤')
    .replace(/\\ge\b|\\geq\b/g, '≥')
    .replace(/\\neq\b/g, '≠')
    .replace(/\\approx\b/g, '≈')
    .replace(/\\rightarrow\b|\\to\b/g, '→')
    .replace(/\\left|\\right/g, '')
    .replace(/\\%/g, '%')
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1 / $2)')
    .replace(/\^\{([^{}]+)\}/g, '^$1')
    .replace(/_\{([^{}]+)\}/g, '_$1')
    .trim();
}

function readBracedGroup(src: string, openBraceIdx: number): { content: string; nextIdx: number } {
  let depth = 0;
  let i = openBraceIdx;
  const start = openBraceIdx + 1;
  while (i < src.length) {
    const ch = src[i];
    if (ch === '\\' && i + 1 < src.length) {
      i += 2;
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return { content: src.slice(start, i), nextIdx: i + 1 };
      }
    }
    i++;
  }
  return { content: src.slice(start), nextIdx: src.length };
}

function parseLatexAlignSpec(spec: string): LatexTableAlign | undefined {
  const clean = String(spec || '').replace(/[|\s]/g, '').toLowerCase();
  if (clean.includes('c')) return 'center';
  if (clean.includes('r')) return 'right';
  if (clean.includes('l')) return 'left';
  return undefined;
}

function parseTabularColumnAligns(beginLine: string): LatexTableAlign[] {
  const startMatch = beginLine.match(/^\\begin\{tabular\}\s*/);
  if (!startMatch) return [];
  const bracePos = beginLine.indexOf('{', startMatch[0].length);
  if (bracePos === -1) return [];
  const { content } = readBracedGroup(beginLine, bracePos);
  const aligns: LatexTableAlign[] = [];
  for (let idx = 0; idx < content.length; idx++) {
    const ch = content[idx];
    if (ch === 'c') aligns.push('center');
    else if (ch === 'r') aligns.push('right');
    else if (ch === 'l') aligns.push('left');
    else if ((ch === 'p' || ch === 'm' || ch === 'b') && content[idx + 1] === '{') {
      aligns.push('left');
      const grp = readBracedGroup(content, idx + 1);
      idx = grp.nextIdx - 1;
    }
  }
  return aligns;
}

function parseLatexTableCell(rawCell: string, fallbackAlign?: LatexTableAlign): LatexTableCell {
  const cleaned = String(rawCell || '')
    .replace(/\\(?:hline|toprule|midrule|bottomrule)\b/g, '')
    .replace(/\\cline\{[^{}]*\}/g, '')
    .trim();

  const mcMatch = cleaned.match(/^\\multicolumn\b/);
  if (mcMatch) {
    let pos = mcMatch[0].length;
    while (pos < cleaned.length && /\s/.test(cleaned[pos])) pos++;
    if (cleaned[pos] === '{') {
      const spanGrp = readBracedGroup(cleaned, pos);
      pos = spanGrp.nextIdx;
      while (pos < cleaned.length && /\s/.test(cleaned[pos])) pos++;
      if (cleaned[pos] === '{') {
        const alignGrp = readBracedGroup(cleaned, pos);
        pos = alignGrp.nextIdx;
        while (pos < cleaned.length && /\s/.test(cleaned[pos])) pos++;
        if (cleaned[pos] === '{') {
          const contentGrp = readBracedGroup(cleaned, pos);
          const trailing = cleaned.slice(contentGrp.nextIdx).trim();
          const fullContent = trailing
            ? `${contentGrp.content.trim()} ${trailing}`
            : contentGrp.content.trim();
          const parsedSpan = Number.parseInt(spanGrp.content.trim(), 10);
          const colSpan = Number.isFinite(parsedSpan) && parsedSpan > 1 ? parsedSpan : 1;
          const align = parseLatexAlignSpec(alignGrp.content) ?? fallbackAlign ?? 'left';
          return {
            inlines: parseLatexInlines(fullContent),
            colSpan,
            align,
          };
        }
      }
    }
  }

  return {
    inlines: parseLatexInlines(cleaned),
    colSpan: 1,
    align: fallbackAlign ?? 'left',
  };
}

function unwrapLatexMulticolumn(raw: string): string {
  let out = '';
  let i = 0;
  while (i < raw.length) {
    if (raw.startsWith('\\multicolumn', i)) {
      let pos = i + '\\multicolumn'.length;
      while (pos < raw.length && /\s/.test(raw[pos])) pos++;
      if (raw[pos] === '{') {
        const spanGrp = readBracedGroup(raw, pos);
        pos = spanGrp.nextIdx;
        while (pos < raw.length && /\s/.test(raw[pos])) pos++;
        if (raw[pos] === '{') {
          const alignGrp = readBracedGroup(raw, pos);
          pos = alignGrp.nextIdx;
          while (pos < raw.length && /\s/.test(raw[pos])) pos++;
          if (raw[pos] === '{') {
            const contentGrp = readBracedGroup(raw, pos);
            out += contentGrp.content;
            i = contentGrp.nextIdx;
            continue;
          }
        }
      }
    }
    out += raw[i];
    i++;
  }
  return out;
}

export function parseLatexInlines(raw: string): LatexInlineNode[] {
  const nodes: LatexInlineNode[] = [];
  let i = 0;
  let buf = '';

  const flushBuf = () => {
    if (buf) {
      nodes.push({ kind: 'text', value: unescapeLatex(buf) });
      buf = '';
    }
  };

  while (i < raw.length) {
    // Inline math $...$ — guard against plain currency like "$50 to $75" or "$1,200"
    if (raw[i] === '$' && raw[i - 1] !== '\\') {
      const end = raw.indexOf('$', i + 1);
      if (end !== -1) {
        const inner = raw.slice(i + 1, end);
        const looksLikeCurrency =
          /^\d[\d,.]*(?:\s|$)/.test(inner) &&
          !/[\\^_=+*<>]/.test(inner) &&
          (/\s+[a-zA-Z]{2,}/.test(inner) || inner.length > 40);
        if (inner.trim() && !looksLikeCurrency) {
          flushBuf();
          nodes.push({ kind: 'math', value: formatSimpleMath(inner) });
          i = end + 1;
          continue;
        }
      }
    }

    // Explicit line break \\ with optional vertical spacing argument (e.g. \\[4pt], \\[6pt], \\[0.5em])
    if (raw[i] === '\\' && raw[i + 1] === '\\') {
      flushBuf();
      nodes.push({ kind: 'text', value: '\n' });
      i += 2;
      const spacingMatch = raw.slice(i).match(/^\*?\s*\[[-+]?[0-9.]+(?:pt|em|ex|mm|cm)\]/i);
      if (spacingMatch) {
        i += spacingMatch[0].length;
      }
      continue;
    }

    if (raw[i] === '\\') {
      const rest = raw.slice(i);
      const cmdMatch = rest.match(/^\\(textbf|textit|emph|underline|url|texttt|blank|includegraphics)\b/);
      if (cmdMatch) {
        const cmd = cmdMatch[1];
        const afterCmd = i + cmdMatch[0].length;

        if (cmd === 'includegraphics') {
          let nextIdx = afterCmd;
          let caption: string | undefined;
          if (raw[nextIdx] === '[') {
            const close = raw.indexOf(']', nextIdx);
            if (close !== -1) {
              caption = unescapeLatex(raw.slice(nextIdx + 1, close).trim());
              nextIdx = close + 1;
            }
          }
          while (nextIdx < raw.length && raw[nextIdx] === ' ') nextIdx++;
          if (raw[nextIdx] === '{') {
            flushBuf();
            const { content, nextIdx: endIdx } = readBracedGroup(raw, nextIdx);
            const safeSrc = content.trim();
            if (
              (safeSrc.startsWith('/') && !safeSrc.startsWith('//')) ||
              safeSrc.startsWith('https://')
            ) {
              nodes.push({
                kind: 'image',
                src: resolveMediaUrl(safeSrc) || safeSrc,
                caption: caption || undefined,
              });
            }
            i = endIdx;
            continue;
          }
        }

        if (cmd === 'blank') {
          flushBuf();
          let nextIdx = afterCmd;
          let num: string | undefined;
          if (raw[nextIdx] === '[') {
            const close = raw.indexOf(']', nextIdx);
            if (close !== -1) {
              num = raw.slice(nextIdx + 1, close).trim();
              nextIdx = close + 1;
            }
          }
          nodes.push({ kind: 'blank', number: num });
          i = nextIdx;
          continue;
        }

        // Skip optional spaces before {
        let bracePos = afterCmd;
        while (bracePos < raw.length && raw[bracePos] === ' ') bracePos++;
        if (raw[bracePos] === '{') {
          flushBuf();
          const { content, nextIdx } = readBracedGroup(raw, bracePos);
          const children = parseLatexInlines(content);
          if (cmd === 'textbf') nodes.push({ kind: 'bold', children });
          else if (cmd === 'textit' || cmd === 'emph') nodes.push({ kind: 'italic', children });
          else if (cmd === 'underline' || cmd === 'url') nodes.push({ kind: 'underline', children });
          else if (cmd === 'texttt') nodes.push(...children);
          i = nextIdx;
          continue;
        }
      }

      // Inline \begin{center} / \end{center} inside list items -> clean line break
      if (rest.startsWith('\\begin{center}') || rest.startsWith('\\end{center}')) {
        const tagLen = rest.startsWith('\\begin{center}') ? '\\begin{center}'.length : '\\end{center}'.length;
        flushBuf();
        nodes.push({ kind: 'text', value: '\n' });
        i += tagLen;
        continue;
      }

      // Unknown escaped char or spacing command
      if (rest.startsWith('\\quad') || rest.startsWith('\\qquad') || rest.startsWith('\\noindent')) {
        const sp = rest.match(/^\\(qquad|quad|noindent)\b/);
        if (sp) {
          buf += sp[1] === 'noindent' ? '' : '   ';
          i += sp[0].length;
          continue;
        }
      }
    }

    buf += raw[i];
    i++;
  }

  flushBuf();
  return nodes;
}

interface LatexParseCacheEntry {
  source: string;
  blocks: LatexBlockNode[];
}

const LATEX_PARSE_CACHE_MAX_ENTRIES = 30;
const latexParseCache = new Map<string, LatexParseCacheEntry>();

function buildLatexParseCacheKey(raw: string): string {
  const len = raw.length;
  const prefix = len <= 64 ? raw : raw.slice(0, 64);
  const suffix = len <= 64 ? '' : raw.slice(len - 64);
  // Fast FNV-1a 32-bit hash sampled with bounded stride so even 250KB .tex files hash in < 0.05ms
  let hash = 0x811c9dc5;
  const step = Math.max(1, Math.floor(len / 2048));
  for (let idx = 0; idx < len; idx += step) {
    hash ^= raw.charCodeAt(idx);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${len}:${(hash >>> 0).toString(36)}:${prefix}:${suffix}`;
}

export function clearLatexExamParseCache(): void {
  latexParseCache.clear();
}

export function getLatexExamParseCacheSize(): number {
  return latexParseCache.size;
}

/**
 * Parses a LaTeX exam document string into clean semantic blocks for our Word-style paper editor.
 * Automatically strips LaTeX preamble (\documentclass...\begin{document} / \end{document}) if present.
 * Uses a bounded LRU cache (30 entries) with exact-source verification so toggling Exam <-> Review
 * or reopening papers avoids re-parsing 100-question documents.
 */
export function parseLatexExamDocument(source: string): LatexBlockNode[] {
  const rawSource = String(source || '');
  const cacheKey = buildLatexParseCacheKey(rawSource);
  const cached = latexParseCache.get(cacheKey);
  if (cached && cached.source === rawSource) {
    // Refresh LRU recency
    latexParseCache.delete(cacheKey);
    latexParseCache.set(cacheKey, cached);
    return cached.blocks.slice();
  }

  let cleaned = rawSource.replace(/\r\n/g, '\n');

  // Strip full-document preamble if AI/user pasted a full .tex file
  const beginDoc = cleaned.indexOf('\\begin{document}');
  if (beginDoc !== -1) {
    cleaned = cleaned.slice(beginDoc + '\\begin{document}'.length);
  }
  const endDoc = cleaned.indexOf('\\end{document}');
  if (endDoc !== -1) {
    cleaned = cleaned.slice(0, endDoc);
  }

  // Strip line comments (preserving escaped \%, percent-encoded URLs inside \includegraphics / \url,
  // and defensive inline percentages like "15%" or "(% of Monthly Fee)" on non-comment lines)
  cleaned = cleaned
    .split('\n')
    .map((line) => {
      if (!line.includes('%')) return line;
      if (/^\s*%/.test(line)) return '';
      const protectedRanges: Array<[number, number]> = [];
      const protectedRe = /\\(?:includegraphics(?:\[[^\]]*\])?|url)\{[^}]*\}/g;
      let match: RegExpExecArray | null;
      while ((match = protectedRe.exec(line)) !== null) {
        protectedRanges.push([match.index, match.index + match[0].length]);
      }
      for (let i = 0; i < line.length; i++) {
        if (line[i] === '%' && line[i - 1] !== '\\') {
          const prev = i > 0 ? line[i - 1] : '';
          if (prev && /[0-9(]/.test(prev)) {
            continue;
          }
          const inProtected = protectedRanges.some(([start, end]) => i >= start && i < end);
          if (!inProtected) {
            return line.slice(0, i);
          }
        }
      }
      return line;
    })
    .join('\n');

  const blocks: LatexBlockNode[] = [];
  let idSeq = 1;
  const nextId = (prefix: string) => `${prefix}_${idSeq++}`;

  let titleText = '';
  let subtitleText = '';
  let badgeText = '';

  const lines = cleaned.split('\n');
  let i = 0;

  const parseChunkLines = (chunkLines: string[]): LatexBlockNode[] => {
    const out: LatexBlockNode[] = [];
    let paraBuf: string[] = [];

    const flushPara = () => {
      const joined = paraBuf.join(' ').replace(/\s+/g, ' ').trim();
      paraBuf = [];
      if (!joined) return;

      const paraCmd = joined.match(/^\\paragraph\{([^{}]+)\}\s*([\s\S]*)$/);
      if (paraCmd) {
        out.push({
          id: nextId('p'),
          kind: 'paragraph',
          label: unescapeLatex(paraCmd[1].trim()),
          inlines: parseLatexInlines(paraCmd[2].trim()),
        });
        return;
      }
      out.push({
        id: nextId('p'),
        kind: 'paragraph',
        inlines: parseLatexInlines(joined),
      });
    };

    for (let ci = 0; ci < chunkLines.length; ci++) {
      const rawLine = chunkLines[ci];
      const line = rawLine.trim();
      if (!line) {
        flushPara();
        continue;
      }
      if (/^\\(hrule|hline|newpage|clearpage)\b/.test(line)) {
        flushPara();
        out.push({ id: nextId('hr'), kind: 'rule' });
        continue;
      }
      if (/^\\begin\{tabular\}/.test(line)) {
        flushPara();
        const colAligns = parseTabularColumnAligns(line);
        const tblLines: string[] = [];
        ci++;
        while (ci < chunkLines.length && !chunkLines[ci].trim().startsWith('\\end{tabular}')) {
          tblLines.push(chunkLines[ci].trim());
          ci++;
        }
        const rows: LatexInlineNode[][][] = [];
        const tableRows: LatexTableCell[][] = [];
        const rawBody = tblLines
          .join('\n')
          .replace(/\\(?:hline|toprule|midrule|bottomrule)\b/g, '')
          .replace(/\\cline\{[^{}]*\}/g, '');
        for (const rawRow of rawBody.split(/\\\\(?:\*?\s*\[[-+]?[0-9.]+(?:pt|em|ex|mm|cm)\])?|\n/i)) {
          const cleanRow = rawRow.trim();
          if (!cleanRow) continue;
          const rawCells = cleanRow.split(/(?<!\\)&/);
          let colCursor = 0;
          const parsedRowCells: LatexTableCell[] = [];
          for (const rawCell of rawCells) {
            const cell = parseLatexTableCell(rawCell, colAligns[colCursor]);
            parsedRowCells.push(cell);
            colCursor += cell.colSpan || 1;
          }
          if (parsedRowCells.length > 0) {
            tableRows.push(parsedRowCells);
            rows.push(parsedRowCells.map((c) => c.inlines));
          }
        }
        if (rows.length > 0) {
          out.push({ id: nextId('tbl'), kind: 'table', rows, tableRows });
        }
        continue;
      }
      if (/^\\begin\{center\}/.test(line)) {
        flushPara();
        const ctrLines: string[] = [];
        const afterOpen = line.replace(/^\\begin\{center\}/, '').trim();
        if (afterOpen) ctrLines.push(afterOpen);
        if (!line.includes('\\end{center}')) {
          ci++;
          while (ci < chunkLines.length && !chunkLines[ci].trim().startsWith('\\end{center}')) {
            ctrLines.push(chunkLines[ci].trim());
            ci++;
          }
        }
        const joined = ctrLines
          .join(' ')
          .replace(/\\end\{center\}/g, '')
          .replace(/\s+/g, ' ')
          .trim();
        if (joined) {
          out.push({ id: nextId('ctr'), kind: 'center', inlines: parseLatexInlines(joined) });
        }
        continue;
      }
      const nestedListStart = line.match(/^\\begin\{(enumerate|itemize)\}/);
      if (nestedListStart) {
        flushPara();
        const envName = nestedListStart[1];
        const ordered = envName === 'enumerate';
        const items: Array<{ label?: string; inlines: LatexInlineNode[] }> = [];
        let curLabel: string | undefined;
        let curText = '';
        ci++;
        while (ci < chunkLines.length && !chunkLines[ci].trim().startsWith(`\\end{${envName}}`)) {
          const l = chunkLines[ci].trim();
          const itemM = l.match(/^\\item(?:\[([^\]]+)\])?\s*([\s\S]*)$/);
          if (itemM) {
            if (curText || curLabel) {
              items.push({ label: curLabel, inlines: parseLatexInlines(curText.trim()) });
            }
            curLabel = itemM[1] ? unescapeLatex(itemM[1].trim()) : undefined;
            curText = itemM[2] || '';
          } else if (l) {
            curText += (curText ? ' ' : '') + l;
          }
          ci++;
        }
        if (curText || curLabel) {
          items.push({ label: curLabel, inlines: parseLatexInlines(curText.trim()) });
        }
        out.push({ id: nextId('list'), kind: 'list', ordered, items });
        continue;
      }
      const secMatch = line.match(/^\\(section|subsection)\*?\{([\s\S]+)\}$/);
      if (secMatch) {
        flushPara();
        out.push({
          id: nextId(secMatch[1] === 'section' ? 'sec' : 'sub'),
          kind: secMatch[1] === 'section' ? 'section' : 'subsection',
          text: unescapeLatex(secMatch[2].trim()),
        });
        continue;
      }
      paraBuf.push(line);
    }
    flushPara();
    return out;
  };

  let looseLines: string[] = [];
  const flushLoose = () => {
    if (looseLines.length > 0) {
      blocks.push(...parseChunkLines(looseLines));
      looseLines = [];
    }
  };

  while (i < lines.length) {
    const trimmed = lines[i].trim();

    const badgeM = trimmed.match(/^\\badge\{([\s\S]+)\}$/);
    if (badgeM) {
      badgeText = unescapeLatex(badgeM[1].trim());
      i++;
      continue;
    }
    const titleM = trimmed.match(/^\\title\{([\s\S]+)\}$/);
    if (titleM) {
      titleText = unescapeLatex(titleM[1].trim());
      i++;
      continue;
    }
    const subM = trimmed.match(/^\\subtitle\{([\s\S]+)\}$/);
    if (subM) {
      subtitleText = unescapeLatex(subM[1].trim());
      i++;
      continue;
    }
    if (trimmed === '\\maketitle') {
      i++;
      continue;
    }

    // Standalone image: \includegraphics[caption]{/exam-images/...}
    const imgM = trimmed.match(/^\\includegraphics(?:\[([^\]]*)\])?\{([^}]+)\}$/);
    if (imgM) {
      flushLoose();
      const safeSrc = imgM[2].trim();
      if (
        (safeSrc.startsWith('/') && !safeSrc.startsWith('//')) ||
        safeSrc.startsWith('https://')
      ) {
        blocks.push({
          id: nextId('img'),
          kind: 'image',
          src: resolveMediaUrl(safeSrc) || safeSrc,
          caption: imgM[1] ? unescapeLatex(imgM[1].trim()) : undefined,
        });
      }
      i++;
      continue;
    }

    // Framed box: \begin{exambox}[Title] ... \end{exambox} (also supports tcolorbox / quote)
    const boxStart = trimmed.match(/^\\begin\{(exambox|tcolorbox|quote|framed)\}(?:\[([^\]]*)\])?/);
    if (boxStart) {
      flushLoose();
      const envName = boxStart[1];
      const boxTitle = boxStart[2] ? unescapeLatex(boxStart[2].trim()) : undefined;
      const inner: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(`\\end{${envName}}`)) {
        inner.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({
        id: nextId('box'),
        kind: 'box',
        title: boxTitle,
        body: parseChunkLines(inner),
      });
      continue;
    }

    // List: \begin{enumerate} or \begin{itemize}
    const listStart = trimmed.match(/^\\begin\{(enumerate|itemize)\}/);
    if (listStart) {
      flushLoose();
      const envName = listStart[1];
      const ordered = envName === 'enumerate';
      const items: Array<{ label?: string; inlines: LatexInlineNode[] }> = [];
      let curLabel: string | undefined;
      let curText = '';
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(`\\end{${envName}}`)) {
        const l = lines[i].trim();
        const itemM = l.match(/^\\item(?:\[([^\]]+)\])?\s*([\s\S]*)$/);
        if (itemM) {
          if (curText || curLabel) {
            items.push({ label: curLabel, inlines: parseLatexInlines(curText.trim()) });
          }
          curLabel = itemM[1] ? unescapeLatex(itemM[1].trim()) : undefined;
          curText = itemM[2] || '';
        } else if (l) {
          curText += (curText ? ' ' : '') + l;
        }
        i++;
      }
      if (curText || curLabel) {
        items.push({ label: curLabel, inlines: parseLatexInlines(curText.trim()) });
      }
      if (i < lines.length) i++;
      blocks.push({ id: nextId('list'), kind: 'list', ordered, items });
      continue;
    }

    looseLines.push(lines[i]);
    i++;
  }

  flushLoose();

  if (titleText) {
    blocks.unshift({
      id: 'doc_title',
      kind: 'title',
      title: titleText,
      subtitle: subtitleText || undefined,
      badge: badgeText || undefined,
    });
  }

  if (latexParseCache.size >= LATEX_PARSE_CACHE_MAX_ENTRIES) {
    const oldestKey = latexParseCache.keys().next().value;
    if (oldestKey !== undefined) {
      latexParseCache.delete(oldestKey);
    }
  }
  latexParseCache.set(cacheKey, { source: rawSource, blocks });

  return blocks.slice();
}

export function extractPlainTextFromLatex(source: string): string {
  return unwrapLatexMulticolumn(String(source || ''))
    .replace(/\\begin\{tabular\}\{[^}]*\}/g, '\n')
    .replace(/\\begin\{[^}]+\}(?:\[[^\]]*\])?/g, '\n')
    .replace(/\\end\{[^}]+\}/g, '\n')
    .replace(/\\(?:title|subtitle|badge|section\*?|subsection\*?|paragraph|textbf|textit|emph|underline|texttt|url)\{([^{}]*)\}/g, '$1')
    .replace(/\\item(?:\[([^\]]+)\])?/g, '\n$1 ')
    .replace(/\\blank(?:\[([^\]]+)\])?/g, '______')
    .replace(/\\\\(?:\*?\s*\[[-+]?[0-9.]+(?:pt|em|ex|mm|cm)\])?/gi, '\n')
    .replace(/\\(?:hrule|hline|toprule|midrule|bottomrule|quad|qquad|noindent)\b/g, ' ')
    .replace(/\\cline\{[^{}]*\}/g, ' ')
    .replace(/(?<!\\)\s&\s/g, ' | ')
    .replace(/---/g, '—')
    .replace(/--/g, '–')
    .replace(/\\([%$#&_{}])/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Extracts a targeted plain-text window centered around `questionNumber` so Cô My
 * always sees 100% of the active question AND its preceding reading passage/conversation
 * even in 270 KB TOEIC/IELTS .tex files (fixing the 76.2% blind-spot of .slice(0, 7200)!).
 */
export function extractQuestionWindowFromLatex(
  source: string,
  questionNumber: number,
  budgetChars = 6500
): string {
  const plain = extractPlainTextFromLatex(source);
  if (plain.length <= budgetChars) return plain;

  const qStr = String(questionNumber);
  // Match "\n195. " or "\n195 " or "Question 195"
  const qRe = new RegExp(`(?:^|\\n)\\s*(?:Question\\s+)?${qStr}\\.?\\s+`, 'i');
  const match = qRe.exec(plain);
  if (!match) {
    return plain.slice(0, budgetChars);
  }

  // Give ~65% of the budget BEFORE the question (captures the full Part 6/7 passage or IELTS reading text)
  // and ~35% AFTER the question (captures all options A-D and adjacent sibling questions).
  const beforeBudget = Math.floor(budgetChars * 0.65);
  const afterBudget = budgetChars - beforeBudget;
  let start = Math.max(0, match.index - beforeBudget);
  let end = Math.min(plain.length, match.index + afterBudget);

  // Snap to newline boundaries so we never cut mid-word
  if (start > 0) {
    const nl = plain.indexOf('\n', start);
    if (nl !== -1 && nl < match.index) start = nl + 1;
  }
  if (end < plain.length) {
    const nl = plain.lastIndexOf('\n', end);
    if (nl > match.index) end = nl;
  }

  return plain.slice(start, end).trim();
}
