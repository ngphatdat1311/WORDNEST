'use client';

import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Compass,
  ExternalLink,
  FileText,
  FileUp,
  FolderOpen,
  Search,
  Sparkles,
  Star,
} from 'lucide-react';
import {
  EXAM_RESOURCE_LIBRARY,
  RESOURCE_CATEGORY_META,
  RESOURCE_LEVEL_LABELS,
  TEACHER_RESOURCE_SHEET_URL,
  TOEIC_STUDY_ROADMAP,
  type ExamLibraryResource,
  type ResourceCategory,
  type ResourceLevel,
} from '@/lib/exam-resource-library';
import type { ExamTrack } from '@/types/exam';

interface ResourceLibrarySectionProps {
  onImportForResource: (preset: { title: string; track: ExamTrack }) => void;
}

export function ResourceLibrarySection({
  onImportForResource,
}: ResourceLibrarySectionProps) {
  const [category, setCategory] = useState<'all' | ResourceCategory>('all');
  const [levelFilter, setLevelFilter] = useState<'all' | ResourceLevel>('all');
  const [query, setQuery] = useState('');
  const [showRoadmap, setShowRoadmap] = useState(false);

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: EXAM_RESOURCE_LIBRARY.length };
    for (const item of EXAM_RESOURCE_LIBRARY) {
      map[item.category] = (map[item.category] || 0) + 1;
    }
    return map;
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EXAM_RESOURCE_LIBRARY.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (levelFilter !== 'all' && item.level !== levelFilter) return false;
      if (q) {
        const hay = `${item.title} ${item.group} ${item.note || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [category, levelFilter, query]);

  const renderKindIcon = (kind: ExamLibraryResource['kind']) => {
    if (kind === 'drive_folder') return <FolderOpen className="w-3.5 h-3.5" />;
    if (kind === 'drive_file') return <FileText className="w-3.5 h-3.5" />;
    return <BookOpen className="w-3.5 h-3.5" />;
  };

  return (
    <section
      className="rounded-3xl border p-5 sm:p-6 space-y-4"
      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full inline-flex items-center gap-1"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <Sparkles className="w-3 h-3" />
              Kho Đề &amp; Tài Liệu Chuẩn ({EXAM_RESOURCE_LIBRARY.length} bộ)
            </span>
            <span className="text-[11px]" style={{ color: 'var(--text3)' }}>
              ETS 2019–2026 · Sinagong · Hackers · YBM · Cambridge IELTS
            </span>
          </div>
          <h2 className="font-serif-display text-lg sm:text-xl font-bold">
            Thư viện Bộ Đề TOEIC, Tài Liệu Tự Học &amp; IELTS
          </h2>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
            Mở tải đề PDF trực tiếp từ Google Drive rồi bấm <strong>Nạp vào Studio</strong> để AI dàn trang chuẩn LaTeX và luyện kèm 1-1 với Thầy Tấn Tài.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => setShowRoadmap((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer hover:opacity-85"
            style={{
              borderColor: showRoadmap ? 'var(--accent)' : 'var(--border)',
              backgroundColor: showRoadmap ? 'var(--accent-soft)' : 'var(--bg)',
              color: showRoadmap ? 'var(--accent)' : 'var(--text)',
            }}
          >
            <Compass className="w-3.5 h-3.5" />
            Lộ trình tự học
            {showRoadmap ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          <a
            href={TEACHER_RESOURCE_SHEET_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold hover:opacity-85"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)', color: 'var(--text2)' }}
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Bảng gốc Google Sheet
          </a>
        </div>
      </div>

      {/* Collapsible TOEIC Self-Study Roadmap */}
      {showRoadmap && (
        <div
          className="rounded-2xl border p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
        >
          {TOEIC_STUDY_ROADMAP.map((step) => (
            <div
              key={step.stage}
              className="rounded-xl border p-3 space-y-1"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
            >
              <div className="text-xs font-bold" style={{ color: 'var(--accent)' }}>
                {step.stage}
              </div>
              <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text2)' }}>
                {step.advice}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Filters Row */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Category Pills */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {RESOURCE_CATEGORY_META.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'var(--bg)',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    color: active ? '#fff' : 'var(--text2)',
                  }}
                >
                  {cat.label} ({counts[cat.id] || 0})
                </button>
              );
            })}
          </div>

          {/* Search */}
          <div className="relative w-full sm:w-64">
            <Search
              className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text3)' }}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm ETS, Hackers, YBM, IELTS..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border text-xs outline-none"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--bg)',
                color: 'var(--text)',
              }}
            />
          </div>
        </div>

        {/* Target Level Pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] font-medium mr-1" style={{ color: 'var(--text3)' }}>
            Mức điểm:
          </span>
          {(['all', 'beginner', '300+', '500+', '700+'] as const).map((lvl) => {
            const active = levelFilter === lvl;
            return (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevelFilter(lvl)}
                className="px-2.5 py-0.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer"
                style={{
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                  color: active ? 'var(--accent)' : 'var(--text3)',
                }}
              >
                {lvl === 'all' ? 'Tất cả' : RESOURCE_LEVEL_LABELS[lvl]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Resource Cards Grid */}
      {filtered.length === 0 ? (
        <div
          className="rounded-2xl border p-8 text-center text-xs"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)', color: 'var(--text3)' }}
        >
          Không tìm thấy tài liệu nào khớp bộ lọc hiện tại.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[540px] overflow-y-auto pr-1">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl border p-3.5 flex flex-col justify-between gap-3 transition-shadow hover:shadow-sm"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-1.5 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md"
                      style={{
                        backgroundColor:
                          item.track === 'ielts_academic'
                            ? 'var(--accent-soft)'
                            : 'var(--green-soft)',
                        color:
                          item.track === 'ielts_academic' ? 'var(--accent)' : 'var(--green)',
                      }}
                    >
                      {item.group}
                    </span>
                    <span
                      className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md border"
                      style={{ borderColor: 'var(--border)', color: 'var(--text3)' }}
                    >
                      {RESOURCE_LEVEL_LABELS[item.level]}
                    </span>
                    {item.isNew && (
                      <span
                        className="text-[10px] font-bold px-1.5 py-0.5 rounded-md"
                        style={{ backgroundColor: 'rgba(59,130,246,0.12)', color: '#2563EB' }}
                      >
                        Mới
                      </span>
                    )}
                  </div>

                  {item.difficulty && (
                    <span
                      className="inline-flex items-center gap-0.5 text-amber-500"
                      title={`Độ khó: ${item.difficulty}/3 sao`}
                    >
                      {Array.from({ length: item.difficulty }).map((_, i) => (
                        <Star key={i} className="w-3 h-3 fill-current" />
                      ))}
                    </span>
                  )}
                </div>

                <h3 className="font-semibold text-sm leading-snug">{item.title}</h3>
                {item.note && (
                  <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text3)' }}>
                    {item.note}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-1.5 px-2.5 rounded-xl border text-[11px] font-bold inline-flex items-center justify-center gap-1.5 hover:opacity-85 transition-opacity"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--card)',
                    color: 'var(--text)',
                  }}
                >
                  {renderKindIcon(item.kind)}
                  {item.kind === 'quizlet'
                    ? 'Mở Quizlet'
                    : item.kind === 'sheet'
                      ? 'Mở Bảng'
                      : 'Mở Drive'}
                </a>

                {(item.category === 'toeic_tests' || item.category === 'ielts') && (
                  <button
                    type="button"
                    onClick={() =>
                      onImportForResource({
                        title: item.title,
                        track: item.track,
                      })
                    }
                    className="py-1.5 px-2.5 rounded-xl text-[11px] font-bold text-white inline-flex items-center gap-1 cursor-pointer hover:opacity-95 shrink-0"
                    style={{ backgroundColor: 'var(--accent)' }}
                    title="Đã tải file PDF từ Drive? Bấm để nạp vào phòng thi Word · LaTeX + Thầy Tấn Tài"
                  >
                    <FileUp className="w-3 h-3" />
                    Nạp PDF
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
