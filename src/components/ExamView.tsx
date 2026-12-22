'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  AlertTriangle,
  Award,
  BookOpenCheck,
  Clock,
  Cpu,
  FileText,
  FileUp,
  GraduationCap,
  Loader2,
  Mic,
  PenTool,
  Play,
  ScanSearch,
  Settings2,
  Sparkles,
  Timer,
  Trash2,
} from 'lucide-react';
import {
  EXAM_CATALOG,
  SKILL_TAG_LABELS_VI,
  TEACHER_PERSONAS,
} from '@/lib/exam-catalog';
import {
  deleteCustomPdfExam,
  listCustomPdfExams,
} from '@/lib/pdf-exam-storage';
import { warmupTutorVoice } from '@/lib/bilingual-speech';
import { useWordNestStore } from '@/store/useWordNestStore';
import type { ExamPaper, ExamTrack, TutorConnectionStatus } from '@/types/exam';
import { ResourceLibrarySection } from './exam/ResourceLibrarySection';
import { EducatorPortraitSvg } from './exam/TeacherAvatar';

function StudioLoadingFallback() {
  return (
    <div className="py-16 flex flex-col items-center justify-center gap-2.5" style={{ color: 'var(--text3)' }}>
      <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'var(--accent)' }} />
      <span className="text-xs font-medium">Đang mở phòng học...</span>
    </div>
  );
}

const ExamStudio = dynamic(
  () => import('./exam/ExamStudio').then((m) => ({ default: m.ExamStudio })),
  { ssr: false, loading: () => <StudioLoadingFallback /> }
);
const SpeakingWritingStudio = dynamic(
  () => import('./exam/SpeakingWritingStudio').then((m) => ({ default: m.SpeakingWritingStudio })),
  { ssr: false, loading: () => <StudioLoadingFallback /> }
);
const PdfExamImportModal = dynamic(
  () => import('./exam/PdfExamImportModal').then((m) => ({ default: m.PdfExamImportModal })),
  { ssr: false }
);
const AntigravityConnectionModal = dynamic(
  () => import('./exam/AntigravityConnectionModal').then((m) => ({ default: m.AntigravityConnectionModal })),
  { ssr: false }
);
const TeacherControlPanel = dynamic(
  () => import('./exam/TeacherControlPanel').then((m) => ({ default: m.TeacherControlPanel })),
  { ssr: false }
);

export function ExamView() {
  const examHistory = useWordNestStore((s) => s.examHistory);
  const examMistakes = useWordNestStore((s) => s.examMistakes);
  const clearExamMistake = useWordNestStore((s) => s.clearExamMistake);
  const teacherSettings = useWordNestStore((s) => s.teacherSettings);
  const updateTeacherSettings = useWordNestStore((s) => s.updateTeacherSettings);
  const geminiApiKey = useWordNestStore((s) => s.cloudSync.geminiApiKey);

  const [trackFilter, setTrackFilter] = useState<'all' | ExamTrack>('all');
  const [customExams, setCustomExams] = useState<ExamPaper[]>([]);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importPreset, setImportPreset] = useState<{ title?: string; track?: ExamTrack } | null>(
    null
  );
  const [activeSession, setActiveSession] = useState<{
    exam: ExamPaper;
    mode: 'tutor' | 'mock';
    questionId?: string;
  } | null>(null);
  const [activeSwSkill, setActiveSwSkill] = useState<'speaking' | 'writing' | null>(null);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [connStatus, setConnStatus] = useState<TutorConnectionStatus | null>(null);
  const showToast = useWordNestStore((s) => s.showToast);

  // Load saved custom PDF / scanned PDF exams from IndexedDB
  useEffect(() => {
    let active = true;
    listCustomPdfExams()
      .then((items) => {
        if (active) setCustomExams(items);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Check Antigravity / Local AI readiness, pre-warm TTS socket, and idle-prefetch studio chunks
  useEffect(() => {
    if (teacherSettings.voiceEnabled) {
      warmupTutorVoice();
    }
    const prefetchStudios = () => {
      void import('./exam/ExamStudio');
      void import('./exam/SpeakingWritingStudio');
    };
    const idleTimer = window.setTimeout(prefetchStudios, 600);

    const controller = new AbortController();
    const headers: Record<string, string> = {};
    const cleanKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '');
    if (cleanKey) headers['x-gemini-key'] = cleanKey;

    fetch(
      `/api/exam-tutor?action=status&localEndpoint=${encodeURIComponent(teacherSettings.localEndpoint || '')}`,
      { headers, signal: controller.signal }
    )
      .then((r) => (r.ok ? (r.json() as Promise<TutorConnectionStatus>) : null))
      .then((data) => {
        if (data) setConnStatus(data);
      })
      .catch(() => {});

    return () => {
      window.clearTimeout(idleTimer);
      controller.abort();
    };
  }, [geminiApiKey, teacherSettings.localEndpoint, teacherSettings.voiceEnabled]);

  const allExams = useMemo(() => [...customExams, ...EXAM_CATALOG], [customExams]);

  const filteredExams = useMemo(
    () =>
      trackFilter === 'all'
        ? allExams
        : allExams.filter((e) => e.track === trackFilter),
    [trackFilter, allExams]
  );

  const handleDeleteCustomExam = async (paper: ExamPaper) => {
    try {
      await deleteCustomPdfExam(paper.id, paper.pdfStorageId);
      setCustomExams((prev) => prev.filter((e) => e.id !== paper.id));
      showToast(`Đã xóa đề PDF "${paper.title}".`, 'default');
    } catch {
      showToast('Không thể xóa đề PDF này.', 'error');
    }
  };

  const persona = TEACHER_PERSONAS[teacherSettings.persona] || TEACHER_PERSONAS.mai;

  if (activeSession) {
    return (
      <ExamStudio
        exam={activeSession.exam}
        initialMode={activeSession.mode}
        initialQuestionId={activeSession.questionId}
        onBack={() => setActiveSession(null)}
      />
    );
  }

  if (activeSwSkill) {
    return (
      <SpeakingWritingStudio
        initialSkill={activeSwSkill}
        onBack={() => setActiveSwSkill(null)}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* ═══ HERO HEADER WITH LIVE TEACHER PREVIEW & ANTIGRAVITY STATUS ═══ */}
      <div
        className="rounded-3xl border p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5"
        style={{
          backgroundColor: 'var(--card)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="flex items-start gap-4">
          <EducatorPortraitSvg
            persona={teacherSettings.persona}
            emotion="encouraging"
            mouthLevel={0}
            size={76}
          />
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full inline-flex items-center gap-1"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                <Sparkles className="w-3 h-3" />
                Phòng Luyện Đề AI Trực Tiếp
              </span>
              <span
                className="text-[11px] font-medium px-2 py-0.5 rounded-full"
                style={{ backgroundColor: 'var(--bg2)', color: 'var(--text3)' }}
              >
                Giáo viên: {persona.name}
              </span>
            </div>
            <h1 className="font-serif-display text-xl sm:text-2xl font-bold">
              Luyện Đề IELTS &amp; TOEIC kèm Gia sư AI 1-1
            </h1>
            <p className="text-xs sm:text-sm max-w-xl leading-relaxed" style={{ color: 'var(--text2)' }}>
              {persona.name} trực tiếp đồng hành trên đề thi: gạch chân từ bẫy, tô sáng dẫn chứng, nói song ngữ Việt–Anh tự nhiên và giải thích lý thuyết ngay khi bạn cần.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveSwSkill('speaking')}
            className="px-3.5 py-2 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
            style={{ backgroundColor: '#1E5648' }}
          >
            <Mic className="w-3.5 h-3.5" />
            Luyện Speaking 1-1
          </button>
          <button
            type="button"
            onClick={() => setActiveSwSkill('writing')}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            <PenTool className="w-3.5 h-3.5" style={{ color: '#1E5648' }} />
            Chấm Writing 1-1
          </button>
          <button
            type="button"
            onClick={() => setShowConnectModal(true)}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: connStatus?.antigravityBridgeReachable
                ? 'var(--green-soft)'
                : 'var(--bg)',
              borderColor: connStatus?.antigravityBridgeReachable
                ? 'var(--green)'
                : 'var(--border)',
              color: connStatus?.antigravityBridgeReachable ? 'var(--green)' : 'var(--text)',
            }}
          >
            <Cpu className="w-4 h-4" />
            {connStatus?.antigravityBridgeReachable
              ? 'Antigravity Local ✓'
              : 'Kết nối Antigravity'}
          </button>

          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <Settings2 className="w-4 h-4" />
            Cài đặt Giáo viên
          </button>
        </div>
      </div>

      {/* ═══ TRACK SWITCHER + IMPORT PDF / SCAN BUTTON ═══ */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          {(
            [
              { id: 'all', label: `Tất cả (${allExams.length})` },
              { id: 'ielts_academic', label: 'IELTS Academic' },
              { id: 'toeic_lr', label: 'TOEIC LR' },
            ] as const
          ).map((tab) => {
            const active = trackFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTrackFilter(tab.id)}
                className="px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'var(--card)',
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  color: active ? '#fff' : 'var(--text2)',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowImportModal(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer hover:opacity-90"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--accent)',
            color: 'var(--accent)',
          }}
        >
          <FileUp className="w-4 h-4" />
          Thêm đề PDF / Bản Scan
        </button>
      </div>

      {/* ═══ SAMPLE EXAM CARDS (IELTS + TOEIC PARALLEL) ═══ */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredExams.map((paper) => {
          const lastAttempt = examHistory.find((h) => h.examId === paper.id);
          return (
            <article
              key={paper.id}
              data-testid="exam-card"
              className="rounded-3xl border p-5 flex flex-col justify-between gap-4 transition-shadow hover:shadow-md"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                      style={{
                        backgroundColor:
                          paper.track === 'ielts_academic'
                            ? 'var(--accent-soft)'
                            : 'var(--green-soft)',
                        color:
                          paper.track === 'ielts_academic' ? 'var(--accent)' : 'var(--green)',
                      }}
                    >
                      {paper.badge} · {paper.levelLabel}
                    </span>
                    <span
                      className="text-[10px] font-semibold px-2 py-0.5 rounded-full inline-flex items-center gap-1"
                      style={{ backgroundColor: 'var(--bg2)', color: 'var(--text3)' }}
                    >
                      {paper.pdfIsScanned ? (
                        <ScanSearch className="w-3 h-3" />
                      ) : (
                        <FileText className="w-3 h-3" />
                      )}
                      {paper.pdfPageCount ? `${paper.pdfPageCount} trang PDF` : 'PDF'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className="text-xs inline-flex items-center gap-1"
                      style={{ color: 'var(--text3)' }}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      {paper.durationMin} phút · {paper.questions.length} câu
                    </span>
                    {paper.isCustomPdf && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteCustomExam(paper)}
                        className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
                        style={{ color: 'var(--text3)' }}
                        title="Xóa đề PDF này"
                        aria-label={`Xóa đề ${paper.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <h2 className="font-serif-display text-lg font-semibold leading-snug">
                    {paper.title}
                  </h2>
                  <p className="text-xs mt-1" style={{ color: 'var(--text3)' }}>
                    {paper.subtitle}
                  </p>
                </div>

                <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                  {paper.description}
                </p>

                {lastAttempt && (
                  <div
                    className="rounded-xl px-3 py-2 border flex items-center justify-between text-xs"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Award className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
                      Lần gần nhất: <strong>{lastAttempt.scoreLabel}</strong>
                    </span>
                    <span style={{ color: 'var(--text3)' }}>
                      {lastAttempt.correctCount}/{lastAttempt.totalCount} đúng
                    </span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                <button
                  type="button"
                  onClick={() => setActiveSession({ exam: paper, mode: 'tutor' })}
                  className="py-2.5 px-3 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <GraduationCap className="w-4 h-4" />
                  Học kèm AI
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSession({ exam: paper, mode: 'mock' })}
                  className="py-2.5 px-3 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  <Timer className="w-4 h-4" />
                  Thi thử chuẩn
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* ═══ CURATED TOEIC & IELTS RESOURCE LIBRARY (TEACHER SHEET) ═══ */}
      <ResourceLibrarySection
        onImportForResource={(preset) => {
          setImportPreset(preset);
          setShowImportModal(true);
        }}
      />

      {/* ═══ MISTAKE NOTEBOOK & RECENT HISTORY ═══ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Mistake Notebook */}
        <div
          className="rounded-3xl border p-5 space-y-3"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between">
            <h3 className="font-serif-display font-semibold text-base flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" style={{ color: 'var(--gold)' }} />
              Sổ tay lỗi sai ({examMistakes.length})
            </h3>
          </div>
          {examMistakes.length === 0 ? (
            <p className="text-xs py-4 text-center" style={{ color: 'var(--text3)' }}>
              Chưa có lỗi sai nào được ghi nhận. Hoàn thành 1 đề mẫu để hệ thống tự phân loại lỗ hổng kỹ năng cho bạn!
            </p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {examMistakes.slice(0, 8).map((m) => (
                <div
                  key={m.id}
                  className="p-3 rounded-2xl border space-y-1 text-xs"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold line-clamp-1">
                      Câu #{m.questionNumber} · {m.examTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() => clearExamMistake(m.id)}
                      aria-label="Đã hiểu lỗi này"
                      className="p-1 rounded hover:bg-black/5 cursor-pointer shrink-0"
                      style={{ color: 'var(--text3)' }}
                      title="Đánh dấu đã khắc phục"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p style={{ color: 'var(--text2)' }} className="line-clamp-2">
                    {m.explanationVi}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap gap-1">
                      {m.skillTags.map((t) => (
                        <span
                          key={t}
                          className="text-[10px] px-2 py-0.5 rounded-full"
                          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                        >
                          {SKILL_TAG_LABELS_VI[t] || t}
                        </span>
                      ))}
                    </div>
                    {(() => {
                      const targetExam = allExams.find((e) => e.id === m.examId);
                      if (!targetExam) return null;
                      return (
                        <button
                          type="button"
                          onClick={() =>
                            setActiveSession({
                              exam: targetExam,
                              mode: 'tutor',
                              questionId: m.questionId,
                            })
                          }
                          className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full text-white hover:opacity-90 cursor-pointer shrink-0"
                          style={{ backgroundColor: persona.accentColor }}
                        >
                          <Sparkles className="w-2.5 h-2.5" />
                          Ôn lại cùng Thầy Huy
                        </button>
                      );
                    })()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Exam Attempts */}
        <div
          className="rounded-3xl border p-5 space-y-3"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <h3 className="font-serif-display font-semibold text-base flex items-center gap-2">
            <BookOpenCheck className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            Lịch sử luyện đề gần đây ({examHistory.length})
          </h3>
          {examHistory.length === 0 ? (
            <div className="py-4 text-center space-y-2">
              <p className="text-xs" style={{ color: 'var(--text3)' }}>
                Chọn đề mẫu IELTS hoặc TOEIC ở trên để bắt đầu buổi luyện cùng {persona.name}!
              </p>
              <button
                type="button"
                onClick={() => setActiveSession({ exam: EXAM_CATALOG[0], mode: 'tutor' })}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Thử ngay đề IELTS mẫu
              </button>
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {examHistory.slice(0, 8).map((att) => (
                <div
                  key={att.id}
                  className="p-3 rounded-2xl border flex items-center justify-between gap-3 text-xs"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{att.examTitle}</div>
                    <div className="text-[11px] mt-0.5" style={{ color: 'var(--text3)' }}>
                      {att.mode === 'mock' ? 'Thi thử' : 'Học kèm AI'} · {att.correctCount}/{att.totalCount} câu đúng
                    </div>
                  </div>
                  <span
                    className="px-2.5 py-1 rounded-full font-bold shrink-0"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                  >
                    {att.scoreLabel}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {showImportModal && (
        <PdfExamImportModal
          initialTitle={importPreset?.title}
          initialTrack={importPreset?.track}
          onClose={() => {
            setShowImportModal(false);
            setImportPreset(null);
          }}
          onImported={(paper, openMode) => {
            setCustomExams((prev) => [paper, ...prev]);
            setShowImportModal(false);
            setImportPreset(null);
            setActiveSession({ exam: paper, mode: openMode });
          }}
        />
      )}

      <TeacherControlPanel
        open={showSettingsModal}
        settings={teacherSettings}
        onChange={updateTeacherSettings}
        onClose={() => setShowSettingsModal(false)}
      />

      <AntigravityConnectionModal
        open={showConnectModal}
        settings={teacherSettings}
        geminiApiKey={geminiApiKey}
        status={connStatus}
        onStatusUpdate={setConnStatus}
        onChangeSettings={updateTeacherSettings}
        onClose={() => setShowConnectModal(false)}
      />
    </div>
  );
}
