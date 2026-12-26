'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AvatarEmotion,
  ExamMode,
  ExamQuestion,
  PaperAnnotation,
  StudentActivitySnapshot,
  StudentPdfHighlight,
  TutorChatMessage,
  WordPaperAnnotation,
} from '@/types/exam';
import type { PdfTeacherFocus } from '../PdfExamViewer';
import { phrasesOverlap } from './studio-helpers';

interface UseExamAnnotationsParams {
  questions: ExamQuestion[];
  currentQuestion: ExamQuestion;
  mode: ExamMode;
  companionLevel: string;
  setAvatarEmotion: React.Dispatch<React.SetStateAction<AvatarEmotion>>;
  appendTeacherMessage: (msg: TutorChatMessage) => void;
}

export function useExamAnnotations({
  questions,
  currentQuestion,
  mode,
  companionLevel,
  setAvatarEmotion,
  appendTeacherMessage,
}: UseExamAnnotationsParams) {
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [userStruckOpts, setUserStruckOpts] = useState<Record<string, boolean>>({});
  const [pdfTeacherMarks, setPdfTeacherMarks] = useState<PdfTeacherFocus[]>([]);
  const [studentHighlights, setStudentHighlights] = useState<StudentPdfHighlight[]>([]);
  const [wordAnnotations, setWordAnnotations] = useState<WordPaperAnnotation[]>([]);
  const [annotations, setAnnotations] = useState<PaperAnnotation[]>([]);
  const recentActionsRef = useRef<string[]>([]);

  // Refs for stable callbacks (T9-04: prevent recreating onToggleStrike / onToggleFlag on every toggle)
  const flaggedRef = useRef(flagged);
  const userStruckOptsRef = useRef(userStruckOpts);
  const wordAnnotationsRef = useRef(wordAnnotations);
  const studentHighlightsRef = useRef(studentHighlights);
  const currentQuestionRef = useRef(currentQuestion);

  useEffect(() => {
    flaggedRef.current = flagged;
  }, [flagged]);

  useEffect(() => {
    userStruckOptsRef.current = userStruckOpts;
  }, [userStruckOpts]);

  useEffect(() => {
    wordAnnotationsRef.current = wordAnnotations;
  }, [wordAnnotations]);

  useEffect(() => {
    studentHighlightsRef.current = studentHighlights;
  }, [studentHighlights]);

  useEffect(() => {
    currentQuestionRef.current = currentQuestion;
  }, [currentQuestion]);

  const pushStudentAction = useCallback((desc: string) => {
    const clean = desc.trim();
    if (!clean) return;
    recentActionsRef.current = [...recentActionsRef.current.slice(-7), clean];
  }, []);

  const clearPdfTeacherMarks = useCallback(() => {
    setPdfTeacherMarks([]);
  }, []);

  // Build live desk snapshot combining Word marks, PDF highlights, eliminations & flags
  const buildStudentWorkspaceSnapshot = useCallback(
    (question: ExamQuestion, pageNum: number): StudentActivitySnapshot => {
      const struck = userStruckOptsRef.current;
      const flags = flaggedRef.current;
      const eliminatedOptions = (question.options || [])
        .filter((o) => Boolean(struck[`${question.id}_${o.id}`]))
        .map((o) => o.label);
      const flaggedNumbers = questions
        .filter((q) => Boolean(flags[q.id]))
        .map((q) => q.number);

      const mergedHighlights: StudentActivitySnapshot['highlights'] = [
        ...wordAnnotationsRef.current.slice(-8).map((a) => ({
          page: pageNum,
          color: (a.color === 'green' || a.color === 'red' || a.color === 'blue' ? a.color : 'gold') as
            | 'gold'
            | 'green'
            | 'red'
            | 'blue',
          text: `[${a.kind}] ${a.text}`,
          note: a.note,
        })),
        ...studentHighlightsRef.current.slice(-6).map((h) => ({
          page: h.page,
          color: h.color,
          text: h.text,
          note: h.note,
        })),
      ].slice(-12);

      return {
        activePage: pageNum,
        highlights: mergedHighlights,
        eliminatedOptions,
        flaggedNumbers,
        recentActions: recentActionsRef.current.slice(-8),
      };
    },
    [questions]
  );

  // Live Teacher reaction when user formats/highlights/notes on Word LaTeX paper
  const handleWordAnnotationCreated = useCallback(
    (ann: WordPaperAnnotation) => {
      const verb =
        ann.kind === 'bold'
          ? 'In đậm'
          : ann.kind === 'underline'
            ? 'Gạch chân'
            : ann.kind === 'strike'
              ? 'Gạch bỏ'
              : ann.kind === 'note'
                ? 'Ghi chú'
                : 'Tô sáng';
      pushStudentAction(
        `${verb} "${ann.text.slice(0, 60)}"${ann.note ? ` (Note: "${ann.note.slice(0, 50)}")` : ''}`
      );

      if (mode === 'mock' || companionLevel === 'silent') return;

      const curQ = currentQuestionRef.current;
      if (curQ && phrasesOverlap(ann.text, curQ.evidenceQuote)) {
        const msg = `🎯 Chuẩn bài luôn! Đoạn **"${ann.text.slice(0, 65)}"** bạn vừa đánh dấu chính là chìa khóa chốt **Câu ${curQ.number}** đó — bạn đối chiếu lại là chọn được ngay!`;
        setAvatarEmotion('celebrating');
        appendTeacherMessage({
          id: `t_ann_${Date.now()}`,
          role: 'teacher',
          text: msg,
          proactive: true,
          createdAt: new Date().toISOString(),
        });
        return;
      }
      if (curQ && phrasesOverlap(ann.text, curQ.trapQuote)) {
        const msg = `⚠️ Khoan đã nha! Cụm **"${ann.text.slice(0, 65)}"** bạn vừa đánh dấu là chỗ đề hay gài bẫy ở **Câu ${curQ.number}** — đọc kỹ vế đối chiếu trong bài trước khi chốt nhé!`;
        setAvatarEmotion('thinking');
        appendTeacherMessage({
          id: `t_trap_${Date.now()}`,
          role: 'teacher',
          text: msg,
          proactive: true,
          createdAt: new Date().toISOString(),
        });
        return;
      }

      if (ann.note) {
        setAvatarEmotion('encouraging');
      } else if (companionLevel === 'active') {
        setAvatarEmotion('listening');
      }
    },
    [mode, companionLevel, pushStudentAction, setAvatarEmotion, appendTeacherMessage]
  );

  // Live Teacher reaction when user highlights on PDF original view
  const handlePdfHighlightCreated = useCallback(
    (hl: StudentPdfHighlight) => {
      const snippet = hl.text ? `"${hl.text.slice(0, 60)}"` : 'vùng trên bản scan';
      pushStudentAction(`Tô sáng ${snippet} ở Tr.${hl.page}`);
      if (mode === 'mock' || companionLevel === 'silent') return;
      const curQ = currentQuestionRef.current;
      if (hl.text && curQ && phrasesOverlap(hl.text, curQ.evidenceQuote)) {
        const msg = `🎯 Chuẩn bài luôn! Cụm **"${hl.text.slice(0, 65)}"** bạn vừa tô trên PDF đúng là dẫn chứng chốt **Câu ${curQ.number}** rồi!`;
        setAvatarEmotion('celebrating');
        appendTeacherMessage({
          id: `t_pdfhl_${Date.now()}`,
          role: 'teacher',
          text: msg,
          proactive: true,
          createdAt: new Date().toISOString(),
        });
      }
    },
    [mode, companionLevel, pushStudentAction, setAvatarEmotion, appendTeacherMessage]
  );

  const handlePdfHighlightNoteSaved = useCallback(
    (hl: StudentPdfHighlight) => {
      if (hl.note?.trim()) {
        pushStudentAction(`Ghi chú PDF Trang ${hl.page}: "${hl.note.trim().slice(0, 60)}"`);
      }
    },
    [pushStudentAction]
  );

  const toggleOptionElimination = useCallback(
    (q: ExamQuestion, optId: string, optLabel: string) => {
      if (mode === 'review') return;
      const key = `${q.id}_${optId}`;
      const nextVal = !userStruckOptsRef.current[key];
      setUserStruckOpts((prev) => ({ ...prev, [key]: nextVal }));
      pushStudentAction(
        nextVal
          ? `Gạch loại đáp án ${optLabel} ở Câu ${q.number}`
          : `Bỏ gạch loại đáp án ${optLabel} ở Câu ${q.number}`
      );
    },
    [mode, pushStudentAction]
  );

  const handleToggleFlag = useCallback(
    (q: ExamQuestion) => {
      if (mode === 'review') return;
      const next = !flaggedRef.current[q.id];
      setFlagged((prev) => ({ ...prev, [q.id]: next }));
      pushStudentAction(next ? `Cắm cờ phân vân Câu ${q.number}` : `Bỏ cờ Câu ${q.number}`);
    },
    [mode, pushStudentAction]
  );

  return {
    flagged,
    setFlagged,
    userStruckOpts,
    setUserStruckOpts,
    pdfTeacherMarks,
    setPdfTeacherMarks,
    clearPdfTeacherMarks,
    studentHighlights,
    setStudentHighlights,
    wordAnnotations,
    setWordAnnotations,
    annotations,
    setAnnotations,
    pushStudentAction,
    buildStudentWorkspaceSnapshot,
    handleWordAnnotationCreated,
    handlePdfHighlightCreated,
    handlePdfHighlightNoteSaved,
    toggleOptionElimination,
    handleToggleFlag,
  };
}
