'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  FileCode2,
  Image as ImageIcon,
  Network,
  Volume2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { speakEnglish } from '@/lib/speech';
import { FolderItem, WordItem, WordType } from '@/types/wordnest';

export type MindMapGroupBy = 'folder' | 'mastery' | 'pos';

interface VocabMindMapProps {
  words: WordItem[];
  folders: FolderItem[];
  activeFolder: FolderItem | null;
  onPracticeFlashcards: () => void;
  onToast: (msg: string, tone?: 'default' | 'success' | 'error') => void;
}

interface MindBranch {
  id: string;
  label: string;
  color: string;
  words: WordItem[];
}

const POS_META: Record<WordType, { label: string; color: string }> = {
  noun: { label: 'Danh từ (Noun)', color: '#2563EB' },
  verb: { label: 'Động từ (Verb)', color: '#0F766E' },
  adj: { label: 'Tính từ (Adj)', color: '#9333EA' },
  adv: { label: 'Trạng từ (Adv)', color: '#D97706' },
  phrase: { label: 'Cụm từ (Phrase)', color: '#DB2777' },
  other: { label: 'Từ loại khác', color: '#64748B' },
};

const BRANCH_PALETTE = [
  '#8C6B43',
  '#15803D',
  '#1D4ED8',
  '#7E22CE',
  '#B45309',
  '#0F766E',
  '#BE123C',
  '#4338CA',
];

function masteryColor(mastery: number): string {
  if (mastery >= 3) return '#16A34A';
  if (mastery >= 1) return '#D97706';
  return '#9CA3AF';
}

function masteryLabel(mastery: number): string {
  if (mastery >= 3) return 'Đã thuộc vững';
  if (mastery >= 1) return 'Đang ôn tập';
  return 'Từ mới';
}

function escapeXml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function truncateText(s: string, max: number): string {
  const clean = String(s || '').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

export function VocabMindMap({
  words,
  folders,
  activeFolder,
  onPracticeFlashcards,
  onToast,
}: VocabMindMapProps) {
  const [groupBy, setGroupBy] = useState<MindMapGroupBy>(activeFolder ? 'pos' : 'folder');
  const [zoom, setZoom] = useState(1);
  const [hideMeanings, setHideMeanings] = useState(false);
  const [collapsedBranches, setCollapsedBranches] = useState<Record<string, boolean>>({});
  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const rootTitle = activeFolder ? activeFolder.name : 'Toàn bộ kho từ vựng';

  const branches = useMemo<MindBranch[]>(() => {
    if (words.length === 0) return [];

    if (groupBy === 'mastery') {
      const buckets: MindBranch[] = [
        {
          id: 'm-new',
          label: 'Từ mới cần học',
          color: '#DC2626',
          words: words.filter((w) => w.mastery === 0),
        },
        {
          id: 'm-learning',
          label: 'Đang ôn tập (SRS)',
          color: '#D97706',
          words: words.filter((w) => w.mastery >= 1 && w.mastery <= 2),
        },
        {
          id: 'm-mastered',
          label: 'Đã thuộc vững',
          color: '#15803D',
          words: words.filter((w) => w.mastery >= 3),
        },
      ];
      return buckets.filter((b) => b.words.length > 0);
    }

    if (groupBy === 'pos') {
      const order: WordType[] = ['noun', 'verb', 'adj', 'adv', 'phrase', 'other'];
      return order
        .map((pos) => ({
          id: `pos-${pos}`,
          label: POS_META[pos].label,
          color: POS_META[pos].color,
          words: words.filter((w) => (w.type || 'other') === pos),
        }))
        .filter((b) => b.words.length > 0);
    }

    // Group by Folder (or Category when inside a single folder)
    if (activeFolder) {
      const byCat = new Map<string, WordItem[]>();
      for (const w of words) {
        const cat = (w.category || 'Chung').trim() || 'Chung';
        const list = byCat.get(cat) || [];
        list.push(w);
        byCat.set(cat, list);
      }
      return Array.from(byCat.entries()).map(([cat, list], idx) => ({
        id: `cat-${cat}`,
        label: cat,
        color: BRANCH_PALETTE[idx % BRANCH_PALETTE.length],
        words: list,
      }));
    }

    const folderMap = new Map(folders.map((f) => [f.id, f.name]));
    const grouped = new Map<string, { label: string; words: WordItem[] }>();
    for (const w of words) {
      const matchedFolderId = w.folderIds.find((fid) => folderMap.has(fid));
      const key = matchedFolderId || `cat:${w.category || 'Chưa phân thư mục'}`;
      const label = matchedFolderId
        ? folderMap.get(matchedFolderId)!
        : w.category || 'Chưa phân thư mục';
      const entry = grouped.get(key) || { label, words: [] };
      entry.words.push(w);
      grouped.set(key, entry);
    }
    return Array.from(grouped.entries()).map(([id, entry], idx) => ({
      id,
      label: entry.label,
      color: BRANCH_PALETTE[idx % BRANCH_PALETTE.length],
      words: entry.words,
    }));
  }, [words, folders, activeFolder, groupBy]);

  const selectedWord = useMemo(
    () => words.find((w) => w.id === selectedWordId) || words[0] || null,
    [words, selectedWordId]
  );

  // Compute deterministic Mind Map tree coordinates
  const layout = useMemo(() => {
    const ROOT_X = 36;
    const ROOT_W = 204;
    const BRANCH_X = 310;
    const BRANCH_W = 210;
    const LEAF_X = 590;
    const LEAF_W = hideMeanings ? 200 : 320;
    const LEAF_H = 34;
    const LEAF_GAP = 8;
    const BRANCH_GAP = 26;
    const MAX_LEAVES_PER_BRANCH = 40;

    let cursorY = 34;
    const branchNodes: Array<{
      branch: MindBranch;
      x: number;
      y: number;
      w: number;
      h: number;
      collapsed: boolean;
      overflowCount: number;
      leaves: Array<{ word: WordItem; x: number; y: number; w: number; h: number }>;
    }> = [];

    for (const branch of branches) {
      const collapsed = Boolean(collapsedBranches[branch.id]);
      const visibleWords = collapsed ? [] : branch.words.slice(0, MAX_LEAVES_PER_BRANCH);
      const overflowCount = collapsed ? 0 : Math.max(0, branch.words.length - MAX_LEAVES_PER_BRANCH);

      if (visibleWords.length === 0) {
        const y = cursorY;
        branchNodes.push({
          branch,
          x: BRANCH_X,
          y,
          w: BRANCH_W,
          h: 38,
          collapsed,
          overflowCount: 0,
          leaves: [],
        });
        cursorY += 38 + BRANCH_GAP;
      } else {
        const startY = cursorY;
        const leaves = visibleWords.map((w) => {
          const ly = cursorY;
          cursorY += LEAF_H + LEAF_GAP;
          return { word: w, x: LEAF_X, y: ly, w: LEAF_W, h: LEAF_H };
        });
        const endY = cursorY - LEAF_GAP;
        // Anchor tall branches near their first leaves so root + branches + leaves are immediately visible above the fold
        const branchY = startY + Math.min(36, Math.max(0, (endY - startY - 38) / 2));
        branchNodes.push({
          branch,
          x: BRANCH_X,
          y: branchY,
          w: BRANCH_W,
          h: 38,
          collapsed,
          overflowCount,
          leaves,
        });
        cursorY += BRANCH_GAP;
      }
    }

    const totalHeight = Math.max(260, cursorY + 24);
    const totalWidth = LEAF_X + LEAF_W + 44;
    const rootY =
      totalHeight <= 420
        ? totalHeight / 2 - 28
        : Math.max(30, Math.min(96, (branchNodes[0]?.y ?? 34) + 12));
    return {
      totalWidth,
      totalHeight,
      root: { x: ROOT_X, y: rootY, w: ROOT_W, h: 56 },
      branchNodes,
    };
  }, [branches, collapsedBranches, hideMeanings]);

  const buildExportSvgString = () => {
    const { totalWidth, totalHeight, root, branchNodes } = layout;
    const parts: string[] = [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="${totalHeight}" viewBox="0 0 ${totalWidth} ${totalHeight}" style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#FAF6EE;">`,
      `<rect width="100%" height="100%" fill="#FAF6EE"/>`,
    ];

    for (const bn of branchNodes) {
      const rx = root.x + root.w;
      const ry = root.y + root.h / 2;
      const bx = bn.x;
      const by = bn.y + bn.h / 2;
      const midX = (rx + bx) / 2;
      parts.push(
        `<path d="M ${rx} ${ry} C ${midX} ${ry}, ${midX} ${by}, ${bx} ${by}" fill="none" stroke="${bn.branch.color}" stroke-width="2.2" stroke-opacity="0.55"/>`
      );
      for (const lf of bn.leaves) {
        const lStartX = bn.x + bn.w;
        const lEndX = lf.x;
        const lEndY = lf.y + lf.h / 2;
        const lMidX = (lStartX + lEndX) / 2;
        parts.push(
          `<path d="M ${lStartX} ${by} C ${lMidX} ${by}, ${lMidX} ${lEndY}, ${lEndX} ${lEndY}" fill="none" stroke="${bn.branch.color}" stroke-width="1.4" stroke-opacity="0.35"/>`
        );
        const dotColor = masteryColor(lf.word.mastery);
        const label = hideMeanings
          ? truncateText(lf.word.word, 24)
          : `${truncateText(lf.word.word, 18)} — ${truncateText(lf.word.meaning, 22)}`;
        parts.push(
          `<rect x="${lf.x}" y="${lf.y}" width="${lf.w}" height="${lf.h}" rx="10" fill="#FFFFFF" stroke="#E5DEC9" stroke-width="1"/>`,
          `<circle cx="${lf.x + 14}" cy="${lf.y + lf.h / 2}" r="4.5" fill="${dotColor}"/>`,
          `<text x="${lf.x + 26}" y="${lf.y + 21}" font-size="12.5" font-weight="600" fill="#29221A">${escapeXml(label)}</text>`
        );
      }
      parts.push(
        `<rect x="${bn.x}" y="${bn.y}" width="${bn.w}" height="${bn.h}" rx="12" fill="${bn.branch.color}"/>`,
        `<text x="${bn.x + 14}" y="${bn.y + 23}" font-size="13" font-weight="700" fill="#FFFFFF">${escapeXml(truncateText(bn.branch.label, 20))} (${bn.branch.words.length})</text>`
      );
    }

    parts.push(
      `<rect x="${root.x}" y="${root.y}" width="${root.w}" height="${root.h}" rx="16" fill="#6E5538"/>`,
      `<text x="${root.x + root.w / 2}" y="${root.y + 25}" text-anchor="middle" font-size="14" font-weight="700" fill="#FDFAF5">${escapeXml(truncateText(rootTitle, 22))}</text>`,
      `<text x="${root.x + root.w / 2}" y="${root.y + 43}" text-anchor="middle" font-size="11" fill="#E8D9C5">${words.length} từ vựng · WordNest</text>`,
      `</svg>`
    );
    return parts.join('\n');
  };

  const handleExportSvg = () => {
    const svg = buildExportSvgString();
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wordnest-mindmap-${activeFolder ? activeFolder.name.replace(/\s+/g, '-') : 'all'}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Đã xuất sơ đồ tư duy dạng SVG siêu nét!', 'success');
  };

  const handleExportPng = () => {
    const svg = buildExportSvgString();
    const img = new Image();
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = layout.totalWidth * scale;
      canvas.height = layout.totalHeight * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(scale, scale);
        ctx.fillStyle = '#FAF6EE';
        ctx.fillRect(0, 0, layout.totalWidth, layout.totalHeight);
        ctx.drawImage(img, 0, 0);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `wordnest-mindmap-${activeFolder ? activeFolder.name.replace(/\s+/g, '-') : 'all'}.png`;
        a.click();
        onToast('Đã xuất ảnh PNG độ nét cao 2x!', 'success');
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      onToast('Không thể chuyển sang PNG, hãy thử xuất SVG.', 'error');
    };
    img.src = url;
  };

  const handleExportMarkdown = () => {
    const lines = [`# ${rootTitle} (${words.length} từ)`];
    for (const b of branches) {
      lines.push('', `## ${b.label} (${b.words.length})`);
      for (const w of b.words) {
        const ipa = w.phonetic ? ` (${w.phonetic})` : '';
        const status = masteryLabel(w.mastery);
        lines.push(`- **${w.word}**${ipa} — ${w.meaning} _[${status}]_`);
      }
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wordnest-mindmap-${activeFolder ? activeFolder.name.replace(/\s+/g, '-') : 'all'}.md`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Đã xuất Markdown Mind Map (mở được bằng Xmind / Obsidian / Notion)!', 'success');
  };

  if (words.length === 0) {
    return (
      <div
        className="rounded-2xl border p-10 text-center space-y-2"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <Network className="w-8 h-8 mx-auto opacity-45" style={{ color: 'var(--accent)' }} />
        <p className="text-sm font-medium">Chưa có từ vựng trong phạm vi này để vẽ sơ đồ tư duy.</p>
      </div>
    );
  }

  return (
    <div data-testid="vocab-mindmap" className="space-y-4">
      {/* ═══ TOOLBAR: GROUPING + ACTIVE RECALL + ZOOM + EXPORT ═══ */}
      <div
        className="rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-2.5"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] font-semibold mr-1" style={{ color: 'var(--text3)' }}>
            Phân nhánh:
          </span>
          {(
            [
              { id: 'folder', label: activeFolder ? 'Theo Chủ đề' : 'Theo Thư mục' },
              { id: 'mastery', label: 'Theo Độ thuộc' },
              { id: 'pos', label: 'Theo Loại từ (POS)' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setGroupBy(opt.id)}
              className="px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors"
              style={{
                backgroundColor: groupBy === opt.id ? 'var(--accent)' : 'var(--bg)',
                borderColor: groupBy === opt.id ? 'var(--accent)' : 'var(--border)',
                color: groupBy === opt.id ? '#fff' : 'var(--text2)',
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setHideMeanings((v) => !v)}
            className="px-2.5 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: hideMeanings ? 'var(--accent-soft)' : 'var(--bg)',
              borderColor: hideMeanings ? 'var(--accent)' : 'var(--border)',
              color: hideMeanings ? 'var(--accent)' : 'var(--text2)',
            }}
            title="Che nghĩa tiếng Việt để luyện nhớ chủ động (Active Recall)"
          >
            {hideMeanings ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            {hideMeanings ? 'Hiện nghĩa' : 'Che nghĩa'}
          </button>

          <div
            className="inline-flex items-center rounded-xl border overflow-hidden"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
          >
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
              className="p-1.5 hover:opacity-75 cursor-pointer"
              aria-label="Thu nhỏ sơ đồ"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-[11px] font-semibold tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
              className="p-1.5 hover:opacity-75 cursor-pointer"
              aria-label="Phóng to sơ đồ"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportPng}
            className="px-2.5 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            PNG
          </button>
          <button
            type="button"
            onClick={handleExportSvg}
            className="px-2.5 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <Download className="w-3.5 h-3.5" />
            SVG
          </button>
          <button
            type="button"
            onClick={handleExportMarkdown}
            className="px-2.5 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <FileCode2 className="w-3.5 h-3.5" />
            MD
          </button>
        </div>
      </div>

      {/* ═══ QUICK STUDY INSPECTOR CARD (Click any leaf on the Mind Map) ═══ */}
      {selectedWord && (
        <div
          className="rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => void speakEnglish(selectedWord.word)}
                className="w-8 h-8 rounded-xl border inline-flex items-center justify-center cursor-pointer hover:opacity-85 shrink-0"
                style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--border)', color: 'var(--accent)' }}
                aria-label={`Phát âm ${selectedWord.word}`}
              >
                <Volume2 className="w-4 h-4" />
              </button>
              <span className="font-serif-display text-lg font-bold">{selectedWord.word}</span>
              {selectedWord.phonetic && (
                <span className="text-xs font-mono" style={{ color: 'var(--text3)' }}>
                  {selectedWord.phonetic}
                </span>
              )}
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white"
                style={{ backgroundColor: masteryColor(selectedWord.mastery) }}
              >
                {masteryLabel(selectedWord.mastery)}
              </span>
            </div>
            <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>
              {selectedWord.meaning}
            </p>
            {selectedWord.example && (
              <p className="text-xs italic" style={{ color: 'var(--text3)' }}>
                &ldquo;{selectedWord.example}&rdquo;
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onPracticeFlashcards}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90 shrink-0 self-start sm:self-center"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Ôn ngay Flashcard →
          </button>
        </div>
      )}

      {/* ═══ INTERACTIVE VECTOR MIND MAP CANVAS ═══ */}
      <div
        data-testid="vocab-mindmap-canvas"
        className="rounded-2xl border overflow-auto max-h-[68vh]"
        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
      >
        <div
          style={{
            width: Math.round(layout.totalWidth * zoom),
            height: Math.round(layout.totalHeight * zoom),
          }}
        >
          <svg
            ref={svgRef}
            width={Math.round(layout.totalWidth * zoom)}
            height={Math.round(layout.totalHeight * zoom)}
            viewBox={`0 0 ${layout.totalWidth} ${layout.totalHeight}`}
            className="block select-none"
          >
            {/* Bezier Connectors */}
            {layout.branchNodes.map((bn) => {
              const rx = layout.root.x + layout.root.w;
              const ry = layout.root.y + layout.root.h / 2;
              const bx = bn.x;
              const by = bn.y + bn.h / 2;
              const midX = (rx + bx) / 2;
              return (
                <g key={`links-${bn.branch.id}`}>
                  <path
                    d={`M ${rx} ${ry} C ${midX} ${ry}, ${midX} ${by}, ${bx} ${by}`}
                    fill="none"
                    stroke={bn.branch.color}
                    strokeWidth="2.2"
                    strokeOpacity="0.55"
                  />
                  {bn.leaves.map((lf) => {
                    const lStartX = bn.x + bn.w;
                    const lEndX = lf.x;
                    const lEndY = lf.y + lf.h / 2;
                    const lMidX = (lStartX + lEndX) / 2;
                    return (
                      <path
                        key={`edge-${lf.word.id}`}
                        d={`M ${lStartX} ${by} C ${lMidX} ${by}, ${lMidX} ${lEndY}, ${lEndX} ${lEndY}`}
                        fill="none"
                        stroke={bn.branch.color}
                        strokeWidth="1.4"
                        strokeOpacity="0.35"
                      />
                    );
                  })}
                </g>
              );
            })}

            {/* Root Node */}
            <g>
              <rect
                x={layout.root.x}
                y={layout.root.y}
                width={layout.root.w}
                height={layout.root.h}
                rx="16"
                fill="var(--accent)"
              />
              <text
                x={layout.root.x + layout.root.w / 2}
                y={layout.root.y + 25}
                textAnchor="middle"
                fontSize="13.5"
                fontWeight="700"
                fill="#FFFFFF"
              >
                {truncateText(rootTitle, 22)}
              </text>
              <text
                x={layout.root.x + layout.root.w / 2}
                y={layout.root.y + 43}
                textAnchor="middle"
                fontSize="11"
                fill="rgba(255,255,255,0.86)"
              >
                {words.length} từ · {branches.length} nhánh
              </text>
            </g>

            {/* Branch Nodes & Word Leaves */}
            {layout.branchNodes.map((bn) => (
              <g key={`branch-${bn.branch.id}`}>
                <g
                  className="cursor-pointer"
                  onClick={() =>
                    setCollapsedBranches((prev) => ({
                      ...prev,
                      [bn.branch.id]: !prev[bn.branch.id],
                    }))
                  }
                >
                  <rect
                    x={bn.x}
                    y={bn.y}
                    width={bn.w}
                    height={bn.h}
                    rx="12"
                    fill={bn.branch.color}
                  />
                  <text
                    x={bn.x + 14}
                    y={bn.y + 23}
                    fontSize="12.5"
                    fontWeight="700"
                    fill="#FFFFFF"
                  >
                    {bn.collapsed ? '▸ ' : '▾ '}
                    {truncateText(bn.branch.label, 18)} ({bn.branch.words.length})
                  </text>
                </g>

                {bn.leaves.map((lf) => {
                  const isSelected = selectedWord?.id === lf.word.id;
                  return (
                    <g
                      key={`leaf-${lf.word.id}`}
                      className="cursor-pointer"
                      onClick={() => {
                        setSelectedWordId(lf.word.id);
                        void speakEnglish(lf.word.word);
                      }}
                    >
                      <rect
                        x={lf.x}
                        y={lf.y}
                        width={lf.w}
                        height={lf.h}
                        rx="10"
                        fill="var(--card)"
                        stroke={isSelected ? bn.branch.color : 'var(--border)'}
                        strokeWidth={isSelected ? 2 : 1}
                      />
                      <circle
                        cx={lf.x + 14}
                        cy={lf.y + lf.h / 2}
                        r="4.5"
                        fill={masteryColor(lf.word.mastery)}
                      />
                      <text
                        x={lf.x + 26}
                        y={lf.y + 21}
                        fontSize="12.5"
                        fontWeight="600"
                        fill="var(--text)"
                      >
                        {hideMeanings
                          ? truncateText(lf.word.word, 22)
                          : `${truncateText(lf.word.word, 16)} — ${truncateText(lf.word.meaning, 22)}`}
                      </text>
                    </g>
                  );
                })}
              </g>
            ))}
          </svg>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center justify-between flex-wrap gap-2 text-[11px] px-1" style={{ color: 'var(--text3)' }}>
        <div className="flex items-center gap-3 flex-wrap">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: '#16A34A' }} /> Đã thuộc vững
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: '#D97706' }} /> Đang ôn tập
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: '#9CA3AF' }} /> Từ mới
          </span>
        </div>
        <span className="inline-flex items-center gap-1">
          <ChevronDown className="w-3 h-3" /> Bấm tên nhánh để thu gọn · <ChevronRight className="w-3 h-3" /> Bấm vào từ để nghe phát âm &amp; xem ví dụ
        </span>
      </div>
    </div>
  );
}
