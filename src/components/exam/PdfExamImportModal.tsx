'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  FileUp,
  Loader2,
  ScanSearch,
  Sparkles,
  X,
} from 'lucide-react';
import {
  buildCustomPdfExamPaper,
  parseAnswerKeyText,
  saveCustomPdfExam,
  type CustomSheetPreset,
} from '@/lib/pdf-exam-storage';
import { useDialogA11y } from '@/lib/use-focus-trap';
import { useWordNestStore } from '@/store/useWordNestStore';
import type { ExamPaper, ExamTrack } from '@/types/exam';

interface PdfExamImportModalProps {
  initialTitle?: string;
  initialTrack?: ExamTrack;
  onClose: () => void;
  onImported: (paper: ExamPaper, openMode: 'tutor' | 'mock') => void;
}

export function PdfExamImportModal({
  initialTitle,
  initialTrack,
  onClose,
  onImported,
}: PdfExamImportModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const typesetAbortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);
  const geminiApiKey = useWordNestStore((s) => s.cloudSync.geminiApiKey);
  useDialogA11y(true, dialogRef);

  useEffect(() => {
    mountedRef.current = true;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      mountedRef.current = false;
      typesetAbortRef.current?.abort();
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const [file, setFile] = useState<File | null>(null);
  const [pdfBytes, setPdfBytes] = useState<ArrayBuffer | null>(null);
  const [extractedPages, setExtractedPages] = useState<Array<{ page: number; text: string }>>([]);
  const [scannedImages, setScannedImages] = useState<Array<{ page: number; imageBase64: string }>>([]);
  const [inspecting, setInspecting] = useState(false);
  const [pageCount, setPageCount] = useState<number>(0);
  const [isScanned, setIsScanned] = useState<boolean>(false);
  const [autoTypesetLatex, setAutoTypesetLatex] = useState<boolean>(true);
  const [savingStage, setSavingStage] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState(initialTitle || '');
  const [track, setTrack] = useState<ExamTrack>(initialTrack || 'ielts_academic');
  const [durationMin, setDurationMin] = useState<number>(initialTrack === 'toeic_lr' ? 75 : 20);
  const [totalQuestions, setTotalQuestions] = useState<number>(initialTrack === 'toeic_lr' ? 100 : 13);
  const [startNumber, setStartNumber] = useState<number>(initialTrack === 'toeic_lr' ? 101 : 1);
  const [preset, setPreset] = useState<CustomSheetPreset>(
    initialTrack === 'toeic_lr' ? 'mcq_abcd' : 'auto_from_key'
  );
  const [answerKeyRaw, setAnswerKeyRaw] = useState('');
  const [saving, setSaving] = useState(false);

  const parsedKeyCount = useMemo(() => {
    const parsed = parseAnswerKeyText(answerKeyRaw, startNumber + totalQuestions - 1);
    return Object.keys(parsed).length;
  }, [answerKeyRaw, startNumber, totalQuestions]);

  const inspectPdfFile = async (chosen: File) => {
    setError(null);
    if (!chosen.name.toLowerCase().endsWith('.pdf') && chosen.type !== 'application/pdf') {
      setError('Vui lòng chọn tệp định dạng .PDF (bản PDF gốc hoặc bản scan PDF).');
      return;
    }
    if (chosen.size > 50 * 1024 * 1024) {
      setError('Tệp PDF vượt quá giới hạn 50MB.');
      return;
    }

    setInspecting(true);
    try {
      const buf = await chosen.arrayBuffer();
      const pdfjs = await import('pdfjs-dist');
      if (pdfjs.GlobalWorkerOptions.workerSrc !== '/pdf.worker.min.mjs') {
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
      }
      const loadingTask = pdfjs.getDocument({
        data: new Uint8Array(buf.slice(0)),
      });
      const doc = await loadingTask.promise;

      const pages = doc.numPages;
      const extractLimit = Math.min(6, pages);
      const pageTexts: Array<{ page: number; text: string }> = [];
      let totalChars = 0;

      for (let i = 1; i <= extractLimit; i++) {
        const page = await doc.getPage(i);
        const tc = await page.getTextContent();
        const parts: string[] = [];
        for (const item of tc.items) {
          if ('str' in item && typeof item.str === 'string') {
            parts.push(item.str);
          }
        }
        const txt = parts.join(' ').replace(/\s+/g, ' ').trim();
        totalChars += txt.length;
        pageTexts.push({ page: i, text: txt });
      }

      const avgChars = extractLimit > 0 ? totalChars / extractLimit : 0;
      const scanned = avgChars < 45;

      // For scanned PDFs, pre-render up to 3 pages so AI can typeset them into crisp LaTeX
      const scanImgs: Array<{ page: number; imageBase64: string }> = [];
      if (scanned) {
        const imgLimit = Math.min(3, pages);
        for (let i = 1; i <= imgLimit; i++) {
          const page = await doc.getPage(i);
          const baseVp = page.getViewport({ scale: 1 });
          const targetW = Math.min(1050, baseVp.width * 1.4);
          const vp = page.getViewport({ scale: targetW / baseVp.width });
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.floor(vp.width));
          canvas.height = Math.max(1, Math.floor(vp.height));
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            await page.render({ canvasContext: ctx, canvas, viewport: vp }).promise;
            scanImgs.push({ page: i, imageBase64: canvas.toDataURL('image/jpeg', 0.68) });
          }
        }
      }

      await loadingTask.destroy().catch(() => {});

      setFile(chosen);
      setPdfBytes(buf);
      setExtractedPages(pageTexts);
      setScannedImages(scanImgs);
      setPageCount(pages);
      setIsScanned(scanned);

      const cleanTitle = chosen.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();
      setTitle(cleanTitle);
      if (/toeic/i.test(cleanTitle)) {
        setTrack('toeic_lr');
        setTotalQuestions(100);
        setStartNumber(101);
        setDurationMin(75);
        setPreset('mcq_abcd');
      } else if (/ielts|cambridge|cam\s?\d/i.test(cleanTitle)) {
        setTrack('ielts_academic');
        setTotalQuestions(40);
        setStartNumber(1);
        setDurationMin(60);
        setPreset('auto_from_key');
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? `Không đọc được tệp PDF: ${err.message}`
          : 'Tệp PDF không hợp lệ hoặc bị mã hóa mật khẩu.'
      );
    } finally {
      setInspecting(false);
    }
  };

  const handleSaveAndOpen = async (openMode: 'tutor' | 'mock') => {
    if (!file || !pdfBytes) {
      setError('Vui lòng chọn tệp PDF trước khi bắt đầu.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const storageId = `blob_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      const finalTitle = title.trim() || file.name.replace(/\.pdf$/i, '');
      let generatedLatex: string | undefined;

      if (autoTypesetLatex) {
        setSavingStage('AI đang biên tập đề PDF sang trang Word chuẩn LaTeX sắc nét...');
        try {
          typesetAbortRef.current?.abort();
          const controller = new AbortController();
          typesetAbortRef.current = controller;
          const headers: Record<string, string> = { 'Content-Type': 'application/json' };
          const cleanKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '');
          if (cleanKey) headers['x-gemini-key'] = cleanKey;

          const res = await fetch('/api/exam-latex-typeset', {
            method: 'POST',
            headers,
            signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30_000)]),
            body: JSON.stringify({
              title: finalTitle,
              track,
              pagesText: extractedPages,
              pageImages: scannedImages,
            }),
          });
          if (!mountedRef.current || controller.signal.aborted) return;
          if (res.ok) {
            const data = (await res.json()) as { latexSource?: string };
            if (data.latexSource && data.latexSource.trim().length > 20) {
              generatedLatex = data.latexSource.trim();
            }
          }
        } catch {
          // Non-fatal: still save PDF cleanly
        }
      }

      if (!mountedRef.current) return;
      setSavingStage('Đang lưu đề vào máy...');
      const paper = buildCustomPdfExamPaper({
        storageId,
        title: finalTitle,
        track,
        durationMin,
        totalQuestions,
        startNumber,
        preset,
        answerKeyRaw,
        pageCount: Math.max(1, pageCount),
        isScanned,
        fileName: file.name,
      });
      if (generatedLatex) {
        paper.latexSource = generatedLatex;
      }
      await saveCustomPdfExam(paper, pdfBytes);
      if (mountedRef.current) onImported(paper, openMode);
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'Lỗi lưu đề PDF vào trình duyệt.');
      }
    } finally {
      if (mountedRef.current) {
        setSaving(false);
        setSavingStage('');
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(15, 12, 8, 0.55)' }}
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Thêm đề thi PDF hoặc Bản Scan"
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl border shadow-2xl p-5 sm:p-6 space-y-4"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-serif-display text-lg font-bold">
              Thêm đề thi PDF / Bản Scan → Biên tập chuẩn LaTeX
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
              Tải đề PDF từ máy, AI tự dàn trang chuẩn LaTeX thao tác mượt như Word kèm Phiếu trả lời &amp; Thầy Tấn Tài 1-1.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl border hover:opacity-80 cursor-pointer"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step 1: Dropzone */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) void inspectPdfFile(dropped);
          }}
          onClick={() => fileInputRef.current?.click()}
          className="rounded-2xl border-2 border-dashed p-5 text-center cursor-pointer transition-colors hover:opacity-90"
          style={{
            borderColor: file ? 'rgba(22,163,74,0.45)' : 'var(--border)',
            backgroundColor: file ? 'rgba(22,163,74,0.05)' : 'var(--bg)',
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void inspectPdfFile(f);
            }}
          />

          {inspecting ? (
            <div className="flex flex-col items-center gap-2 py-2">
              <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'var(--accent)' }} />
              <span className="text-xs font-medium">Đang đọc số trang &amp; nội dung tệp PDF...</span>
            </div>
          ) : file ? (
            <div className="flex items-center justify-center gap-3 text-left">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">{file.name}</p>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  <span className="text-[11px]" style={{ color: 'var(--text3)' }}>
                    {pageCount} trang · {(file.size / 1024 / 1024).toFixed(2)} MB
                  </span>
                  <span
                    className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor: isScanned
                        ? 'rgba(59,130,246,0.12)'
                        : 'rgba(22,163,74,0.12)',
                      color: isScanned ? '#2563EB' : '#15803D',
                    }}
                  >
                    {isScanned ? (
                      <>
                        <ScanSearch className="w-3 h-3" />
                        Bản Scan · AI tự đọc &amp; biên tập LaTeX
                      </>
                    ) : (
                      <>
                        <FileText className="w-3 h-3" />
                        PDF văn bản chuẩn
                      </>
                    )}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 py-2">
              <FileUp className="w-7 h-7" style={{ color: 'var(--accent)' }} />
              <p className="text-sm font-semibold">Kéo thả tệp .PDF vào đây hoặc bấm để chọn</p>
              <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
                Hỗ trợ mọi đề IELTS Cambridge, ETS TOEIC, PDF gốc lẫn bản scan chụp ảnh
              </p>
            </div>
          )}
        </div>

        {/* Step 2: Answer Sheet Config */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text2)' }}>
              Tên bộ đề
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Cambridge IELTS 18 — Test 1 Reading"
              className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--bg)',
                color: 'var(--text)',
              }}
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text2)' }}>
              Định dạng kỳ thi
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {([
                { id: 'ielts_academic', label: 'IELTS' },
                { id: 'toeic_lr', label: 'TOEIC' },
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTrack(opt.id)}
                  className="py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer"
                  style={{
                    borderColor: track === opt.id ? 'var(--accent)' : 'var(--border)',
                    backgroundColor: track === opt.id ? 'var(--accent-soft)' : 'var(--bg)',
                    color: track === opt.id ? 'var(--accent)' : 'var(--text2)',
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text2)' }}>
              Kiểu phiếu trả lời
            </label>
            <select
              value={preset}
              onChange={(e) => setPreset(e.target.value as CustomSheetPreset)}
              className="w-full px-3 py-1.5 rounded-xl border text-xs outline-none"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--bg)',
                color: 'var(--text)',
              }}
            >
              <option value="auto_from_key">Tự nhận diện theo đáp án (Khuyên dùng)</option>
              <option value="mcq_abcd">Trắc nghiệm (A / B / C / D)</option>
              <option value="tfng">IELTS True / False / Not Given</option>
              <option value="gap_fill">Điền từ / Trả lời ngắn</option>
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:col-span-2">
            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text2)' }}>
                Số lượng câu
              </label>
              <input
                type="number"
                min={1}
                max={200}
                value={totalQuestions}
                onChange={(e) => setTotalQuestions(Math.max(1, Math.min(200, Number(e.target.value) || 1)))}
                className="w-full px-2.5 py-1.5 rounded-xl border text-xs font-mono outline-none"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)', color: 'var(--text)' }}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text2)' }}>
                Bắt đầu từ câu
              </label>
              <input
                type="number"
                min={1}
                max={200}
                value={startNumber}
                onChange={(e) => setStartNumber(Math.max(1, Math.min(200, Number(e.target.value) || 1)))}
                className="w-full px-2.5 py-1.5 rounded-xl border text-xs font-mono outline-none"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)', color: 'var(--text)' }}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text2)' }}>
                Thời gian (phút)
              </label>
              <input
                type="number"
                min={5}
                max={180}
                value={durationMin}
                onChange={(e) => setDurationMin(Math.max(5, Math.min(180, Number(e.target.value) || 20)))}
                className="w-full px-2.5 py-1.5 rounded-xl border text-xs font-mono outline-none"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)', color: 'var(--text)' }}
              />
            </div>
          </div>

          {/* Optional Answer Key */}
          <div className="sm:col-span-2">
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-semibold" style={{ color: 'var(--text2)' }}>
                Đáp án chuẩn để tự chấm điểm (Tùy chọn)
              </label>
              {parsedKeyCount > 0 && (
                <span className="text-[11px] font-bold text-emerald-600">
                  Đã nhận {parsedKeyCount} đáp án
                </span>
              )}
            </div>
            <textarea
              rows={3}
              value={answerKeyRaw}
              onChange={(e) => setAnswerKeyRaw(e.target.value)}
              placeholder="VD: 1. TRUE  2. FALSE  3. NOT GIVEN  4. B  5. particulate (hoặc dán mỗi dòng 1 đáp án; để trống vẫn làm bài & hỏi Thầy Tấn Tài bình thường)"
              className="w-full px-3 py-2 rounded-xl border text-xs font-mono outline-none resize-none"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--bg)',
                color: 'var(--text)',
              }}
            />
          </div>

          {/* Auto LaTeX Typeset Toggle */}
          <label
            className="sm:col-span-2 flex items-start gap-2.5 p-3 rounded-2xl border cursor-pointer"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
          >
            <input
              type="checkbox"
              checked={autoTypesetLatex}
              onChange={(e) => setAutoTypesetLatex(e.target.checked)}
              className="mt-0.5 accent-[var(--accent)]"
            />
            <div className="space-y-0.5">
              <div className="text-xs font-bold">
                Tự động biên tập đề PDF sang trang Word chuẩn LaTeX (Khuyên dùng)
              </div>
              <p className="text-[11px] leading-snug" style={{ color: 'var(--text3)' }}>
                AI dàn lại bố cục sắc nét theo chuẩn LaTeX để bạn tô sáng, in đậm, gạch chân &amp; ghi chú mượt như Microsoft Word (vẫn giữ nút chuyển xem bản PDF gốc bất cứ lúc nào).
              </p>
            </div>
          </label>
        </div>

        {saving && savingStage && (
          <div
            className="rounded-xl border px-3 py-2 text-xs font-semibold flex items-center gap-2"
            style={{
              borderColor: 'var(--accent)',
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
          >
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            {savingStage}
          </div>
        )}

        {error && (
          <div
            className="rounded-xl border px-3 py-2 text-xs font-medium"
            style={{
              borderColor: 'rgba(220,38,38,0.35)',
              backgroundColor: 'rgba(220,38,38,0.06)',
              color: '#DC2626',
            }}
          >
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={!file || saving}
            onClick={() => handleSaveAndOpen('mock')}
            className="px-4 py-2 rounded-xl border text-xs font-semibold disabled:opacity-45 hover:opacity-85 cursor-pointer"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
          >
            Thi thử (không AI)
          </button>
          <button
            type="button"
            disabled={!file || saving}
            onClick={() => handleSaveAndOpen('tutor')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white shadow-sm disabled:opacity-45 hover:opacity-95 cursor-pointer"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            Mở phòng thi Word · LaTeX + Thầy Tấn Tài
          </button>
        </div>
      </div>
    </div>
  );
}
