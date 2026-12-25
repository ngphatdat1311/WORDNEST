'use client';

import React, { useEffect, useRef, useState } from 'react';
import { FileAudio, FileEdit, Loader2, Upload, X } from 'lucide-react';
import { parseSrtOrLrc } from '@/lib/dictation-engine';
import { saveLocalAudioBlob } from '@/lib/storage-adapter';
import { useDialogA11y } from '@/lib/use-focus-trap';
import { useWordNestStore } from '@/store/useWordNestStore';
import { DictationLesson } from '@/types/wordnest';

async function probeAudioDuration(file: File, fallbackSec = 120): Promise<number> {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return fallbackSec;
  const tempUrl = URL.createObjectURL(file);
  try {
    return await new Promise<number>((resolve) => {
      const audio = new Audio();
      audio.preload = 'metadata';
      let settled = false;
      const done = (val: number) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        audio.onloadedmetadata = null;
        audio.onerror = null;
        audio.src = '';
        resolve(Number.isFinite(val) && val > 0 ? val : fallbackSec);
      };
      const timer = setTimeout(() => done(fallbackSec), 4000);
      audio.onloadedmetadata = () => done(audio.duration);
      audio.onerror = () => done(fallbackSec);
      audio.src = tempUrl;
    });
  } finally {
    URL.revokeObjectURL(tempUrl);
  }
}

export function AudioUploadModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (lesson: DictationLesson, liveAudioUrl: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [transcriptText, setTranscriptText] = useState('');
  const [creating, setCreating] = useState(false);
  const showToast = useWordNestStore((s) => s.showToast);
  const mountedRef = useRef(true);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogA11y(true, dialogRef);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !creating) {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, creating]);

  const handleSrtFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    try {
      const text = await f.text();
      setTranscriptText(text);
      if (!title) setTitle(f.name.replace(/\.(srt|vtt|lrc|txt)$/i, ''));
    } catch {
      showToast('Không thể đọc file phụ đề này. Hãy thử lại!', 'error');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creating) return;
    if (!audioFile) {
      showToast('Hãy chọn 1 file âm thanh (.mp3, .wav, .m4a)', 'error');
      return;
    }
    if (!transcriptText.trim()) {
      showToast('Hãy nạp file .srt/.lrc hoặc dán lời thoại tiếng Anh (mỗi dòng 1 câu)', 'error');
      return;
    }

    setCreating(true);
    try {
      const probedDuration = await probeAudioDuration(audioFile, 120);
      if (!mountedRef.current) return;
      const segments = parseSrtOrLrc(transcriptText, probedDuration);
      if (!segments.length) {
        showToast('Hãy nạp file .srt/.lrc hoặc dán lời thoại tiếng Anh (mỗi dòng 1 câu)', 'error');
        return;
      }

      const lessonId = `audio_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      // Persist binary audio in IndexedDB so it survives page reloads (gracefully ignored if IDB unavailable)
      await saveLocalAudioBlob(lessonId, audioFile).catch(() => false);
      // Do not create an orphaned blob: ObjectURL if modal unmounted while awaiting IDB save
      if (!mountedRef.current) return;
      const liveAudioUrl = URL.createObjectURL(audioFile);

      const lastEnd = Math.max(probedDuration, segments[segments.length - 1]?.end || 120);
      const lesson: DictationLesson = {
        id: lessonId,
        youtubeId: '',
        sourceType: 'audio',
        title: title.trim() || audioFile.name.replace(/\.[^.]+$/, ''),
        channel: 'Audio cá nhân (MP3)',
        category: 'ielts',
        level: 'medium',
        durationSec: Math.ceil(lastEnd),
        thumbnail: '',
        segments,
        isCustom: true,
        addedAt: new Date().toISOString(),
      };
      onCreated(lesson, liveAudioUrl);
    } finally {
      if (mountedRef.current) setCreating(false);
    }
  };

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Nạp Audio MP3 và Phụ đề"
      onClick={() => !creating && onClose()}
    >
      <form
        onSubmit={handleCreate}
        className="w-full max-w-lg rounded-2xl p-5 border shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-serif-display font-semibold text-lg flex items-center gap-2">
            <FileAudio className="w-5 h-5" style={{ color: 'var(--accent-text)' }} />
            Nạp Audio MP3 + Phụ đề (IELTS / DOL)
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={creating}
            aria-label="Đóng"
            className="cursor-pointer disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div>
          <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text3)' }}>
            Tên bài nghe
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="vd: Bài luyện nghe TOEIC Part 1 - Chủ đề Văn phòng"
            className="w-full rounded-xl px-3.5 py-2 text-sm border outline-none"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label
            className="rounded-xl p-3 border-2 border-dashed flex flex-col items-center justify-center text-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: audioFile ? 'var(--green-soft)' : 'var(--bg)',
              borderColor: audioFile ? 'var(--green)' : 'var(--border2)',
            }}
          >
            <Upload className="w-5 h-5" style={{ color: audioFile ? 'var(--green)' : 'var(--accent)' }} />
            <span className="text-xs font-semibold">
              {audioFile ? audioFile.name : 'Chọn file MP3 / WAV / M4A *'}
            </span>
            <input
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0] || null;
                setAudioFile(f);
                if (f && !title) setTitle(f.name.replace(/\.[^.]+$/, ''));
              }}
            />
          </label>

          <label
            className="rounded-xl p-3 border-2 border-dashed flex flex-col items-center justify-center text-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)' }}
          >
            <FileEdit className="w-5 h-5" style={{ color: 'var(--accent-text)' }} />
            <span className="text-xs font-semibold">Tải file .SRT / .VTT / .LRC</span>
            <input
              type="file"
              accept=".srt,.vtt,.lrc,.txt"
              className="hidden"
              onChange={handleSrtFile}
            />
          </label>
        </div>

        <div>
          <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text3)' }}>
            Nội dung phụ đề (Hỗ trợ SRT, VTT, LRC hoặc văn bản mỗi dòng 1 câu)
          </label>
          <textarea
            rows={5}
            value={transcriptText}
            onChange={(e) => setTranscriptText(e.target.value)}
            placeholder={'1\n00:00:01,000 --> 00:00:04,500\nGood morning, how can I help you today?'}
            className="w-full rounded-xl p-3 text-xs font-mono border outline-none"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          />
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={creating}
            className="px-4 py-2 rounded-xl text-xs border cursor-pointer disabled:opacity-40"
            style={{ borderColor: 'var(--border)' }}
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={creating}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-60"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {creating ? 'Đang xử lý...' : 'Tạo & Luyện ngay'}
          </button>
        </div>
      </form>
    </div>
  );
}
