'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookMarked,
  Check,
  Loader2,
  Plus,
  RefreshCw,
  Upload,
  Volume2,
} from 'lucide-react';
import { parseBulkLine } from '@/lib/dictation-engine';
import { playAudioUrlOrSpeak } from '@/lib/speech';
import { VOCAB_STARTER_PACKS } from '@/lib/starter-packs';
import {
  extractImeKeyFromKeyboardEvent,
  recoverEnglishFromVietnameseIme,
} from '@/lib/vietnamese-ime-guard';
import { useWordNestStore } from '@/store/useWordNestStore';
import { LookupResult, WordLevel, WordType } from '@/types/wordnest';

export function AddWordView({ embeddedInHub = true }: { embeddedInHub?: boolean } = {}) {
  const words = useWordNestStore((s) => s.words);
  const folders = useWordNestStore((s) => s.folders);
  const addWord = useWordNestStore((s) => s.addWord);
  const bulkAddWords = useWordNestStore((s) => s.bulkAddWords);
  const importStarterPack = useWordNestStore((s) => s.importStarterPack);
  const showToast = useWordNestStore((s) => s.showToast);

  const [word, setWord] = useState('');
  const [phonetic, setPhonetic] = useState('');
  const [meaning, setMeaning] = useState('');
  const [example, setExample] = useState('');
  const [type, setType] = useState<WordType>('noun');
  const [category, setCategory] = useState('');
  const [level, setLevel] = useState<WordLevel>('medium');
  const [folderId, setFolderId] = useState('');

  // Auto-lookup state
  const [lookupStatus, setLookupStatus] = useState<'idle' | 'loading' | 'done'>('idle');
  const [lookupData, setLookupData] = useState<LookupResult | null>(null);
  const [exampleIdx, setExampleIdx] = useState(0);
  const touchedFieldsRef = useRef<{
    phonetic: boolean;
    meaning: boolean;
    example: boolean;
    type: boolean;
    level: boolean;
  }>({ phonetic: false, meaning: false, example: false, type: false, level: false });
  const wordInputRef = useRef<HTMLInputElement | null>(null);
  const lastImeKeyRef = useRef<{ key: string; ts: number } | null>(null);

  // Bulk add state
  const [bulkText, setBulkText] = useState('');
  const [bulkFolderId, setBulkFolderId] = useState('');

  // Derived valid folder selections (automatically clears if a folder was deleted elsewhere)
  const effectiveFolderId = folders.some((f) => f.id === folderId) ? folderId : '';
  const effectiveBulkFolderId = folders.some((f) => f.id === bulkFolderId) ? bulkFolderId : '';
  // O(1) lookup set avoids O(Packs * PackWords * UserWords) scan on every single keystroke
  const ownedWordSet = useMemo(
    () => new Set(words.map((w) => w.word.trim().toLowerCase())),
    [words]
  );

  // Debounced server-side auto-lookup (zero CORS issues, with AbortController against race conditions!)
  useEffect(() => {
    const clean = word.trim();
    if (clean.length < 2) return;

    const controller = new AbortController();
    let cancelled = false;

    const timer = setTimeout(async () => {
      setLookupStatus('loading');
      try {
        const res = await fetch(`/api/lookup?word=${encodeURIComponent(clean)}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error();
        const data: LookupResult = await res.json();
        if (cancelled) return;
        setLookupData(data);
        setExampleIdx(0);
        const touched = touchedFieldsRef.current;
        if (data.phonetic && !touched.phonetic) setPhonetic(data.phonetic);
        if (data.meaning && !touched.meaning) setMeaning(data.meaning);
        if (data.type && !touched.type) setType(data.type);
        if (data.level && !touched.level) setLevel(data.level);
        if (data.examples?.[0] && !touched.example) setExample(data.examples[0]);
        setLookupStatus('done');
      } catch (err) {
        if (cancelled || (err instanceof DOMException && err.name === 'AbortError')) return;
        setLookupStatus('idle');
      }
    }, 550);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [word]);

  const handleRerollExample = () => {
    if (!lookupData?.examples?.length) return;
    const next = (exampleIdx + 1) % lookupData.examples.length;
    setExampleIdx(next);
    setExample(lookupData.examples[next]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validFolderId = folders.some((f) => f.id === folderId) ? folderId : '';
    const res = addWord({
      word,
      phonetic,
      meaning,
      example,
      type,
      category: category.trim() || 'Khác',
      level,
      folderIds: validFolderId ? [validFolderId] : [],
    });
    if (res.ok) {
      showToast(`Đã thêm "${word.trim()}" vào kho từ vựng!`, 'success');
      setWord('');
      setPhonetic('');
      setMeaning('');
      setExample('');
      setCategory('');
      setLookupStatus('idle');
      setLookupData(null);
      touchedFieldsRef.current = {
        phonetic: false,
        meaning: false,
        example: false,
        type: false,
        level: false,
      };
    } else if (res.error) {
      showToast(res.error, 'error');
    }
  };

  const handleBulkSubmit = () => {
    const lines = bulkText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed: NonNullable<ReturnType<typeof parseBulkLine>>[] = [];
    const invalidLines: string[] = [];
    for (const line of lines) {
      const p = parseBulkLine(line);
      if (p) parsed.push(p);
      else invalidLines.push(line);
    }
    if (!parsed.length) {
      showToast('Chưa có dòng nào đúng định dạng (từ | nghĩa)', 'error');
      return;
    }
    const validBulkFolderId = folders.some((f) => f.id === bulkFolderId)
      ? bulkFolderId
      : undefined;
    const res = bulkAddWords(parsed, validBulkFolderId);
    if (res.blockedByPlanLimit && res.added === 0) {
      // Preserve user's pasted words & keep the plan-limit error toast intact (LEARN-004)
      return;
    }
    // Preserve any malformed lines in the textarea so user can fix & retry without losing data
    setBulkText(invalidLines.join('\n'));
    if (res.blockedByPlanLimit) {
      return;
    }
    if (res.added === 0) {
      showToast(
        invalidLines.length > 0
          ? `Không thêm được từ mới (${res.skipped} từ trùng, ${invalidLines.length} dòng sai định dạng đã được giữ lại).`
          : `Tất cả ${res.skipped} từ đều đã có trong kho!`,
        'default'
      );
      return;
    }
    const extraParts: string[] = [];
    if (res.skipped > 0) extraParts.push(`bỏ qua ${res.skipped} từ trùng`);
    if (invalidLines.length > 0) extraParts.push(`giữ lại ${invalidLines.length} dòng sai định dạng`);
    showToast(
      `Đã thêm ${res.added} từ mới${extraParts.length ? ` (${extraParts.join(', ')})` : ''}!`,
      'success'
    );
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5 sm:space-y-6">
      {!embeddedInHub ? (
        <div>
          <h2 className="font-serif-display text-lg sm:text-xl font-semibold">Thêm Từ Mới</h2>
          <p className="text-sm mt-1" style={{ color: 'var(--text3)' }}>
            Chỉ cần gõ từ tiếng Anh — WordNest tự động tra phiên âm IPA, nghĩa tiếng Việt và ví dụ.
          </p>
        </div>
      ) : (
        <p className="text-xs sm:text-sm" style={{ color: 'var(--text3)' }}>
          Gõ từ tiếng Anh — WordNest tự động tra phiên âm IPA, nghĩa tiếng Việt và ví dụ.
        </p>
      )}

      {/* Single Word Form (FIXED alignment: badge stays inline with label!) */}
      <form onSubmit={handleSubmit} className="bg-warm-card rounded-2xl p-5 sm:p-7 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <div className="flex items-center justify-between mb-1.5 min-h-[20px]">
              <label className="text-xs font-medium" style={{ color: 'var(--text3)' }}>
                Từ tiếng Anh *
              </label>
              {lookupStatus === 'loading' && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium" style={{ color: 'var(--gold)' }}>
                  <Loader2 className="w-3 h-3 animate-spin" /> Đang tra...
                </span>
              )}
              {lookupStatus === 'done' && (
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full"
                  style={{ backgroundColor: 'var(--green-soft)', color: 'var(--green-text)' }}
                >
                  <Check className="w-3 h-3" /> Đã điền tự động
                </span>
              )}
            </div>
            <input
              ref={wordInputRef}
              required
              type="text"
              lang="en"
              value={word}
              onKeyDown={(e) => {
                const key = extractImeKeyFromKeyboardEvent(e);
                if (key) {
                  lastImeKeyRef.current = { key, ts: Date.now() };
                }
              }}
              onChange={(e) => {
                const rawVal = e.target.value;
                const sel = e.target.selectionStart;
                const keyEntry = lastImeKeyRef.current;
                lastImeKeyRef.current = null;
                const recentKey =
                  keyEntry && Date.now() - keyEntry.ts <= 500 ? keyEntry.key : null;
                const rec = recoverEnglishFromVietnameseIme(word, rawVal, sel, {
                  lastKey: recentKey,
                });
                const next = rec.value;
                setWord(next);
                if (
                  typeof sel === 'number' &&
                  (rec.cursorOffsetDelta !== 0 || next !== rawVal)
                ) {
                  const nextPos = Math.max(0, Math.min(next.length, sel + rec.cursorOffsetDelta));
                  requestAnimationFrame(() => {
                    const el = wordInputRef.current;
                    if (!el || document.activeElement !== el) return;
                    try {
                      el.setSelectionRange(nextPos, nextPos);
                    } catch {
                      // Ignore on unsupported input types
                    }
                  });
                }
                // Clear stale lookup data & previously auto-filled (untouched) fields immediately
                setLookupData(null);
                setLookupStatus('idle');
                setExampleIdx(0);
                if (!next.trim()) {
                  touchedFieldsRef.current = {
                    phonetic: false,
                    meaning: false,
                    example: false,
                    type: false,
                    level: false,
                  };
                  setPhonetic('');
                  setMeaning('');
                  setExample('');
                  setType('noun');
                  setLevel('medium');
                } else {
                  const touched = touchedFieldsRef.current;
                  if (!touched.phonetic) setPhonetic('');
                  if (!touched.meaning) setMeaning('');
                  if (!touched.example) setExample('');
                  if (!touched.type) setType('noun');
                  if (!touched.level) setLevel('medium');
                }
              }}
              placeholder="vd: deadline"
              className="w-full rounded-xl px-3.5 py-2.5 text-sm border outline-none"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5 min-h-[20px]">
              <label className="text-xs font-medium" style={{ color: 'var(--text3)' }}>
                Phiên âm IPA
              </label>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={phonetic}
                onChange={(e) => {
                  touchedFieldsRef.current.phonetic = e.target.value.trim().length > 0;
                  setPhonetic(e.target.value);
                }}
                placeholder="/ˌser.ənˈdɪp.ɪ.ti/"
                className="flex-1 rounded-xl px-3.5 py-2.5 text-sm border outline-none"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              />
              {word.trim().length > 1 && (
                <button
                  type="button"
                  onClick={() => playAudioUrlOrSpeak(word, lookupData?.audioUrl)}
                  className="w-10 rounded-xl border flex items-center justify-center shrink-0 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg2)',
                    borderColor: 'var(--border)',
                    color: 'var(--accent-text)',
                  }}
                  title="Nghe phát âm"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text3)' }}>
              Nghĩa tiếng Việt *
            </label>
            <input
              required
              type="text"
              value={meaning}
              onChange={(e) => {
                touchedFieldsRef.current.meaning = e.target.value.trim().length > 0;
                setMeaning(e.target.value);
              }}
              placeholder="vd: sự tình cờ may mắn"
              className="w-full rounded-xl px-3.5 py-2.5 text-sm border outline-none"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            />
            {lookupData?.altMeanings && lookupData.altMeanings.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {lookupData.altMeanings.map((alt) => (
                  <button
                    key={alt}
                    type="button"
                    onClick={() => setMeaning(alt)}
                    className="text-[11px] px-2 py-0.5 rounded-full border cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg2)',
                      borderColor: 'var(--border)',
                      color: 'var(--text2)',
                    }}
                  >
                    {alt}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text3)' }}>
              Loại từ
            </label>
            <select
              value={type}
              onChange={(e) => {
                touchedFieldsRef.current.type = true;
                setType(e.target.value as WordType);
              }}
              className="w-full rounded-xl px-3.5 py-2.5 text-sm border outline-none cursor-pointer"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              <option value="noun">Danh từ (noun)</option>
              <option value="verb">Động từ (verb)</option>
              <option value="adj">Tính từ (adj)</option>
              <option value="adv">Trạng từ (adv)</option>
              <option value="phrase">Cụm từ (phrase)</option>
              <option value="other">Khác</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text3)' }}>
            Ví dụ câu
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={example}
              onChange={(e) => {
                touchedFieldsRef.current.example = e.target.value.trim().length > 0;
                setExample(e.target.value);
              }}
              placeholder="vd: We need to submit the report before the deadline."
              className="flex-1 rounded-xl px-3.5 py-2.5 text-sm border outline-none"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            />
            {lookupData?.examples && lookupData.examples.length > 1 && (
              <button
                type="button"
                onClick={handleRerollExample}
                className="px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg2)',
                  borderColor: 'var(--border)',
                  color: 'var(--accent-text)',
                }}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Đổi ví dụ
              </button>
            )}
          </div>
          {lookupData?.exampleVi && exampleIdx === 0 && (
            <p className="text-xs italic mt-1.5" style={{ color: 'var(--text3)' }}>
              Dịch gợi ý: {lookupData.exampleVi}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text3)' }}>
              Chủ đề
            </label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="IELTS, Đời sống..."
              className="w-full rounded-xl px-3 py-2 text-sm border outline-none"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text3)' }}>
              Mức độ khó
            </label>
            <select
              value={level}
              onChange={(e) => {
                touchedFieldsRef.current.level = true;
                setLevel(e.target.value as WordLevel);
              }}
              className="w-full rounded-xl px-3 py-2 text-sm border outline-none cursor-pointer"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <option value="easy">Dễ (A1–A2)</option>
              <option value="medium">Trung bình (B1–B2)</option>
              <option value="hard">Khó (C1–C2)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text3)' }}>
              Thư mục
            </label>
            <select
              value={effectiveFolderId}
              onChange={(e) => setFolderId(e.target.value)}
              className="w-full rounded-xl px-3 py-2 text-sm border outline-none cursor-pointer"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <option value="">— Không có —</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="submit"
          className="w-full py-3 rounded-2xl text-sm font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer transition-opacity hover:opacity-90"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <Check className="w-4 h-4" />
          Thêm từ vào WordNest
        </button>
      </form>

      {/* Curated Vocabulary Starter Packs (1-Click Import with IPA & Folder) */}
      <div className="bg-warm-card rounded-3xl p-5 sm:p-6 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookMarked className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
            <h2 className="font-serif-display font-semibold text-base">
              Bộ từ vựng mẫu chuẩn lộ trình (Nạp 1 chạm)
            </h2>
          </div>
          <span className="text-[11px] font-medium" style={{ color: 'var(--text3)' }}>
            Đủ IPA · Ví dụ · Tự tạo thư mục
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {VOCAB_STARTER_PACKS.map((pack) => {
            const ownedCount = pack.words.filter((pw) =>
              ownedWordSet.has(pw.word.trim().toLowerCase())
            ).length;
            const fullyOwned = ownedCount === pack.words.length;

            return (
              <div
                key={pack.id}
                className="rounded-2xl p-4 border flex flex-col justify-between gap-3"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-sm leading-snug">{pack.title}</span>
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap mt-0.5"
                      style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                    >
                      {pack.badge}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text3)' }}>
                    {pack.subtitle}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] tabular-nums" style={{ color: 'var(--text3)' }}>
                    Đã có {ownedCount}/{pack.words.length} từ
                  </span>
                  <button
                    type="button"
                    disabled={fullyOwned}
                    onClick={() => {
                      const res = importStarterPack(pack.id);
                      if (res.added > 0) {
                        showToast(
                          `Đã nạp ${res.added} từ vào thư mục "${res.folderName}"!`,
                          'success'
                        );
                      } else {
                        showToast('Bạn đã có đủ toàn bộ từ trong bộ này rồi!', 'default');
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-45 transition-opacity hover:opacity-90"
                    style={{ backgroundColor: fullyOwned ? 'var(--green)' : 'var(--accent)' }}
                  >
                    {fullyOwned ? 'Đã nạp đủ ✓' : `Nạp +${pack.words.length - ownedCount} từ`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bulk Add Card (Compatible with WordNest v1 syntax) */}
      <div className="bg-warm-card rounded-3xl p-5 sm:p-6 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Plus className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
            <h2 className="font-serif-display font-semibold text-base">
              Thêm nhanh nhiều từ · Nhập CSV / TSV (Anki, Quizlet)
            </h2>
          </div>
          <label
            data-testid="btn-upload-csv-vocab"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer hover:opacity-85 transition-opacity"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border2)',
              color: 'var(--accent-text)',
            }}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Tải file .csv / .tsv</span>
            <input
              type="file"
              accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  const txt = typeof reader.result === 'string' ? reader.result : '';
                  if (txt.trim()) {
                    setBulkText((prev) => (prev.trim() ? `${prev.trim()}\n${txt.trim()}` : txt.trim()));
                    showToast(`Đã nạp nội dung từ "${file.name}" — bấm Thêm hàng loạt để lưu!`, 'success');
                  }
                };
                reader.readAsText(file, 'utf-8');
                e.target.value = '';
              }}
            />
          </label>
        </div>
        <p className="text-xs" style={{ color: 'var(--text3)' }}>
          Hỗ trợ dấu gạch đứng <code className="px-1 py-0.5 rounded bg-black/5">từ | nghĩa</code>, file xuất từ <strong>Anki / Quizlet (dấu Tab)</strong>, hoặc bảng <strong>CSV (dấu phẩy)</strong>.
        </p>
        <textarea
          rows={5}
          value={bulkText}
          onChange={(e) => setBulkText(e.target.value)}
          placeholder={
            'apple | /ˈæp.əl/ | quả táo | I eat an apple every day. | noun\ncollaborate | hợp tác, cộng tác'
          }
          className="w-full rounded-xl p-3.5 text-sm border outline-none"
          style={{
            backgroundColor: 'var(--bg)',
            borderColor: 'var(--border)',
            color: 'var(--text)',
          }}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <select
            value={effectiveBulkFolderId}
            onChange={(e) => setBulkFolderId(e.target.value)}
            className="px-3 py-2 rounded-xl text-xs border outline-none cursor-pointer"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <option value="">Thư mục: Không chọn</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleBulkSubmit}
            className="px-4 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            style={{ borderColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            <Upload className="w-3.5 h-3.5" />
            Thêm hàng loạt
          </button>
        </div>
      </div>
    </div>
  );
}
