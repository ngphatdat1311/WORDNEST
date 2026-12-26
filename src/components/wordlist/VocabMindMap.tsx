'use client';

import React, { useCallback, useMemo, useState } from 'react';
import { BookOpen, Eye, EyeOff, Layers, Volume2 } from 'lucide-react';
import { XMindCanvas } from '@/components/mindmap/XMindCanvas';
import {
  XMIND_AUTO_COLLAPSE_THRESHOLD,
  XMIND_BRANCH_COLORS,
  type PositionedXMindNode,
  type XMindNodeInput,
} from '@/lib/xmind-layout';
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

const POS_META: Record<WordType, { label: string; color: string }> = {
  noun: { label: 'Danh từ (Noun)', color: '#2563EB' },
  verb: { label: 'Động từ (Verb)', color: '#0F766E' },
  adj: { label: 'Tính từ (Adj)', color: '#7C3AED' },
  adv: { label: 'Trạng từ (Adv)', color: '#D97706' },
  phrase: { label: 'Cụm từ (Phrase)', color: '#BE123C' },
  other: { label: 'Từ loại khác', color: '#64748B' },
};

function masteryBadge(mastery: number): { label: string; tone: 'green' | 'amber' | 'muted' } {
  if (mastery >= 3) return { label: 'Thuộc', tone: 'green' };
  if (mastery >= 1) return { label: 'Đang ôn', tone: 'amber' };
  return { label: 'Mới', tone: 'muted' };
}

export function VocabMindMap({
  words,
  folders,
  activeFolder,
  onPracticeFlashcards,
  onToast,
}: VocabMindMapProps) {
  const [groupBy, setGroupBy] = useState<MindMapGroupBy>(activeFolder ? 'pos' : 'folder');
  const [hideMeanings, setHideMeanings] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const rootTitle = activeFolder ? activeFolder.name : 'Kho Từ Vựng WordNest';

  const wordsById = useMemo(() => new Map(words.map((w) => [w.id, w])), [words]);

  const rootNode = useMemo<XMindNodeInput>(() => {
    const masteredCount = words.filter((w) => w.mastery >= 3).length;

    const mapWordToLeaf = (w: WordItem, branchPrefix: string): XMindNodeInput => {
      const m = masteryBadge(w.mastery);
      return {
        id: `word:${branchPrefix}:${w.id}`,
        label: w.word,
        sublabel: hideMeanings
          ? `${w.phonetic || 'Chạm để tự nhớ nghĩa'} · •••`
          : w.meaning,
        badge: m.label,
        badgeTone: m.tone,
        meta: { wordId: w.id },
      };
    };

    let branchNodes: XMindNodeInput[] = [];

    if (groupBy === 'mastery') {
      const buckets = [
        { id: 'm-new', label: 'Từ mới cần học', color: '#BE123C', list: words.filter((w) => w.mastery === 0) },
        { id: 'm-learning', label: 'Đang ôn tập (SRS)', color: '#D97706', list: words.filter((w) => w.mastery >= 1 && w.mastery <= 2) },
        { id: 'm-mastered', label: 'Đã thuộc vững', color: '#15803D', list: words.filter((w) => w.mastery >= 3) },
      ];
      branchNodes = buckets
        .filter((b) => b.list.length > 0)
        .map((b) => ({
          id: b.id,
          label: b.label,
          badge: `${b.list.length} từ`,
          color: b.color,
          children: b.list.map((w) => mapWordToLeaf(w, b.id)),
        }));
    } else if (groupBy === 'pos') {
      const order: WordType[] = ['noun', 'verb', 'adj', 'adv', 'phrase', 'other'];
      branchNodes = order
        .map((pos) => {
          const list = words.filter((w) => (w.type || 'other') === pos);
          if (list.length === 0) return null;
          return {
            id: `pos-${pos}`,
            label: POS_META[pos].label,
            badge: `${list.length}`,
            color: POS_META[pos].color,
            children: list.map((w) => mapWordToLeaf(w, `pos-${pos}`)),
          } as XMindNodeInput;
        })
        .filter((x): x is XMindNodeInput => x !== null);
    } else if (activeFolder) {
      const byCat = new Map<string, WordItem[]>();
      for (const w of words) {
        const cat = (w.category || 'Chung').trim() || 'Chung';
        const list = byCat.get(cat) || [];
        list.push(w);
        byCat.set(cat, list);
      }
      branchNodes = Array.from(byCat.entries()).map(([cat, list], idx) => ({
        id: `cat-${cat}`,
        label: cat,
        badge: `${list.length}`,
        color: XMIND_BRANCH_COLORS[idx % XMIND_BRANCH_COLORS.length],
        children: list.map((w) => mapWordToLeaf(w, `cat-${idx}`)),
      }));
    } else {
      const assigned = new Set<string>();
      const out: XMindNodeInput[] = [];
      folders.forEach((f, idx) => {
        const list = words.filter((w) => w.folderIds?.includes(f.id));
        if (list.length === 0) return;
        list.forEach((w) => assigned.add(w.id));
        out.push({
          id: `folder-${f.id}`,
          label: f.name,
          badge: `${list.length}`,
          color: XMIND_BRANCH_COLORS[idx % XMIND_BRANCH_COLORS.length],
          children: list.map((w) => mapWordToLeaf(w, f.id)),
        });
      });

      const unfoldered = words.filter((w) => !assigned.has(w.id));
      if (unfoldered.length > 0) {
        const byCat = new Map<string, WordItem[]>();
        for (const w of unfoldered) {
          const cat = (w.category || 'Chưa phân thư mục').trim() || 'Chưa phân thư mục';
          const list = byCat.get(cat) || [];
          list.push(w);
          byCat.set(cat, list);
        }
        Array.from(byCat.entries()).forEach(([cat, list], idx) => {
          out.push({
            id: `cat-un-${cat}`,
            label: cat,
            badge: `${list.length}`,
            color: XMIND_BRANCH_COLORS[(out.length + idx) % XMIND_BRANCH_COLORS.length],
            children: list.map((w) => mapWordToLeaf(w, `un-${idx}`)),
          });
        });
      }
      branchNodes = out;
    }

    return {
      id: `vocab-root-${activeFolder?.id || 'all'}-${groupBy}`,
      label: rootTitle,
      sublabel: `${words.length} từ · ${masteredCount} đã thuộc`,
      color: '#8C6B43',
      children: branchNodes,
    };
  }, [words, folders, activeFolder, groupBy, hideMeanings, rootTitle]);

  const handleSelectNode = useCallback(
    (node: PositionedXMindNode | null) => {
      setSelectedNodeId(node?.id || null);
      const wordId = typeof node?.meta?.wordId === 'string' ? node.meta.wordId : null;
      if (wordId) {
        const w = wordsById.get(wordId);
        if (w) speakEnglish(w.word, 0.92);
      }
    },
    [wordsById]
  );

  if (words.length === 0) {
    return (
      <div
        className="rounded-2xl border p-10 text-center space-y-2"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <BookOpen className="w-8 h-8 mx-auto opacity-50" style={{ color: 'var(--text3)' }} />
        <p className="text-sm font-semibold">Chưa có từ vựng nào để dựng sơ đồ XMind</p>
        <p className="text-xs" style={{ color: 'var(--text3)' }}>
          Thêm từ vựng hoặc nạp bộ từ mẫu để WordNest tự vẽ sơ đồ tư duy trực quan.
        </p>
      </div>
    );
  }

  return (
    <XMindCanvas
      testId="vocab-mindmap"
      root={rootNode}
      defaultLayout="balanced"
      autoCollapseThreshold={XMIND_AUTO_COLLAPSE_THRESHOLD}
      exportFilename={`wordnest-xmind-${activeFolder ? activeFolder.name.toLowerCase().replace(/\s+/g, '-') : 'vocab'}`}
      selectedNodeId={selectedNodeId}
      onSelectNode={handleSelectNode}
      onToast={onToast}
      toolbarLeft={
        <>
          {/* Group-by selector */}
          <div
            className="inline-flex rounded-xl p-0.5 border text-xs"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            {(
              [
                { id: 'folder', label: activeFolder ? 'Chủ đề' : 'Thư mục' },
                { id: 'pos', label: 'Loại từ' },
                { id: 'mastery', label: 'Độ thuộc' },
              ] as Array<{ id: MindMapGroupBy; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setGroupBy(opt.id)}
                className="px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors"
                style={{
                  backgroundColor: groupBy === opt.id ? 'var(--accent)' : 'transparent',
                  color: groupBy === opt.id ? '#fff' : 'var(--text2)',
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setHideMeanings((h) => !h)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: hideMeanings ? 'var(--accent-soft)' : 'var(--bg)',
              borderColor: hideMeanings ? 'var(--accent)' : 'var(--border)',
              color: hideMeanings ? 'var(--accent-text)' : 'var(--text2)',
            }}
          >
            {hideMeanings ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            {hideMeanings ? 'Hiện nghĩa' : 'Che nghĩa'}
          </button>
        </>
      }
      renderInspector={(node) => {
        const wordId = typeof node.meta?.wordId === 'string' ? node.meta.wordId : null;
        const word = wordId ? wordsById.get(wordId) : null;
        if (!word) {
          return (
            <div className="pr-6 space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: node.color }}>
                {node.depth === 0 ? 'Chủ đề trung tâm' : 'Nhánh từ vựng'}
              </div>
              <div className="font-serif-display font-bold text-base">{node.label}</div>
              {node.sublabel && (
                <p className="text-xs" style={{ color: 'var(--text2)' }}>
                  {node.sublabel}
                </p>
              )}
              <div className="pt-1.5">
                <button
                  type="button"
                  onClick={onPracticeFlashcards}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Layers className="w-3.5 h-3.5" />
                  Ôn Flashcard ngay
                </button>
              </div>
            </div>
          );
        }

        const badge = masteryBadge(word.mastery);
        return (
          <div className="pr-6 space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-serif-display font-bold text-lg">{word.word}</span>
              {word.phonetic && (
                <span className="text-xs font-mono" style={{ color: 'var(--text3)' }}>
                  {word.phonetic}
                </span>
              )}
              <button
                type="button"
                onClick={() => speakEnglish(word.word, 0.92)}
                className="p-1.5 rounded-lg border cursor-pointer hover:opacity-85"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                aria-label="Nghe phát âm"
              >
                <Volume2 className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
              </button>
            </div>

            <div className="text-sm font-medium" style={{ color: 'var(--text)' }}>
              {word.meaning}
            </div>

            {word.example && (
              <p className="text-xs italic leading-relaxed" style={{ color: 'var(--text2)' }}>
                &ldquo;{word.example}&rdquo;
              </p>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              <span
                className="text-[11px] font-semibold px-2 py-0.5 rounded-md"
                style={{
                  backgroundColor:
                    badge.tone === 'green'
                      ? 'var(--green-soft)'
                      : badge.tone === 'amber'
                        ? 'var(--amber-soft)'
                        : 'var(--bg2)',
                  color:
                    badge.tone === 'green'
                      ? 'var(--green-text)'
                      : badge.tone === 'amber'
                        ? 'var(--amber-text)'
                        : 'var(--text3)',
                }}
              >
                {badge.label} · {word.type || 'word'}
              </span>
              <button
                type="button"
                onClick={onPracticeFlashcards}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Layers className="w-3 h-3" />
                Ôn SRS
              </button>
            </div>
          </div>
        );
      }}
    />
  );
}
