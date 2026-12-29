'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';

const EASE_EDITORIAL: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function MarketingMotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

function useVisibleOnce() {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(
    () => typeof window !== 'undefined' && typeof IntersectionObserver === 'undefined'
  );

  useEffect(() => {
    const el = ref.current;
    if (!el || visible || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '120px 0px', threshold: 0.01 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);

  return { ref, visible };
}

export function Reveal({
  children,
  delay = 0,
  y = 14,
  className = '',
}: {
  children: React.ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}) {
  const { ref, visible } = useVisibleOnce();
  return (
    <motion.div
      ref={ref}
      initial={false}
      animate={visible ? { opacity: 1, y: 0 } : { opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: Math.min(delay, 0.15), ease: EASE_EDITORIAL }}
      data-reveal-y={y}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerGrid({
  children,
  className = '',
  stagger = 0.05,
}: {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
}) {
  const { ref } = useVisibleOnce();
  return (
    <motion.div
      ref={ref}
      initial={false}
      animate="visible"
      variants={{
        visible: {
          transition: {
            staggerChildren: stagger,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerCard({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial={false}
      variants={{
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.35, ease: EASE_EDITORIAL },
        },
      }}
      whileHover={{ y: -3, transition: { duration: 0.2, ease: 'easeOut' } }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface DemoQuestion {
  id: string;
  badge: string;
  topic: string;
  indexLabel: string;
  beforeBlank: string;
  afterBlank: string;
  options: Array<{ letter: string; text: string }>;
  correct: string;
  trap: string;
  coMyQuote: string;
}

const DEMO_QUESTIONS: DemoQuestion[] = [
  {
    id: 'q1',
    badge: 'ĐI CHỢ · TỰ LẮP ĐỀ',
    topic: 'Xây dựng & Kỹ thuật',
    indexLabel: 'Câu 1 / 2',
    beforeBlank: 'The newly installed solar panels operate much more',
    afterBlank: 'than the older units did.',
    options: [
      { letter: 'A', text: 'efficient' },
      { letter: 'B', text: 'efficiency' },
      { letter: 'C', text: 'efficiently' },
      { letter: 'D', text: 'efficiencies' },
    ],
    correct: 'C',
    trap: 'Nhiều bạn thấy "more ___ than" liền chọn tính từ "efficient", nhưng động từ phía trước là "operate" (động từ thường) nên phải dùng trạng từ "efficiently".',
    coMyQuote:
      'Chỉ cần nhìn động từ chính trong câu là "operate" — bổ nghĩa cho hành động thì chọn đuôi "-ly" ngay, không bị lừa bởi chữ "more" phía trước.',
  },
  {
    id: 'q2',
    badge: 'ĐỀ THỰC CHIẾN · 600–700',
    topic: 'Văn phòng & Hợp đồng',
    indexLabel: 'Câu 2 / 2',
    beforeBlank: 'All expense receipts must be submitted to accounting',
    afterBlank: 'five business days of returning from a trip.',
    options: [
      { letter: 'A', text: 'during' },
      { letter: 'B', text: 'within' },
      { letter: 'C', text: 'between' },
      { letter: 'D', text: 'among' },
    ],
    correct: 'B',
    trap: 'Nhiều bạn chọn "during" vì nghĩ nghĩa là "trong", nhưng trước mốc thời hạn có con số ("five business days") phải dùng "within" (trong vòng).',
    coMyQuote:
      'Mẹo nhớ nhanh cho phòng thi: cứ thấy "trong vòng + số ngày/giờ" là chọn "within", còn "during" chỉ đi với một sự kiện hoặc giai đoạn thôi nhé.',
  },
];

export function InteractiveExamPreview() {
  const [qIdx, setQIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>('C');
  const q = DEMO_QUESTIONS[qIdx];

  const isCorrect = picked === q.correct;
  const chosenOption = q.options.find((o) => o.letter === picked);

  const switchQuestion = (nextIdx: number) => {
    setQIdx(nextIdx);
    setPicked(null);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.12, ease: EASE_EDITORIAL }}
      className="rounded-3xl border overflow-hidden"
      style={{
        backgroundColor: 'var(--card)',
        borderColor: 'var(--border)',
        boxShadow: 'var(--shadow-lg)',
      }}
    >
      {/* Oxford Forest Top Strip */}
      <div
        className="px-5 py-3.5 flex items-center justify-between gap-2 text-xs"
        style={{ backgroundColor: 'var(--inverse-bg)', color: 'var(--inverse-text)' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="px-2.5 py-0.5 rounded-md font-semibold text-[10.5px] tracking-wide shrink-0"
            style={{ backgroundColor: 'var(--inverse-surface)', color: 'var(--inverse-accent)' }}
          >
            {q.badge}
          </span>
          <span className="font-medium truncate opacity-90">{q.topic}</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {DEMO_QUESTIONS.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => switchQuestion(idx)}
              className="px-2.5 min-h-[30px] py-0.5 rounded-md text-[11px] font-semibold cursor-pointer transition-colors"
              style={{
                backgroundColor: idx === qIdx ? 'var(--inverse-text)' : 'var(--inverse-surface)',
                color: idx === qIdx ? 'var(--inverse-bg)' : 'var(--inverse-muted)',
              }}
            >
              Câu {idx + 1}
            </button>
          ))}
        </div>
      </div>

      {/* Question Canvas */}
      <div className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text3)' }}>
          <span>Bấm thử một đáp án bên dưới để xem cách chấm &amp; giải thích</span>
          {picked && (
            <button
              type="button"
              onClick={() => setPicked(null)}
              className="inline-flex items-center gap-1 font-medium cursor-pointer hover:underline"
              style={{ color: 'var(--accent-text)' }}
            >
              <RotateCcw className="w-3 h-3" />
              Làm lại
            </button>
          )}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={q.id}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
            className="space-y-4"
          >
            <p className="font-serif-display text-[15.5px] sm:text-[17px] leading-relaxed">
              <strong>{qIdx + 1}.</strong> {q.beforeBlank}{' '}
              <span
                className="inline-block px-2.5 py-0.5 rounded-md border-b-2 font-sans text-xs font-semibold transition-colors"
                style={{
                  backgroundColor: !picked
                    ? 'var(--bg2)'
                    : isCorrect
                      ? 'var(--green-soft)'
                      : 'var(--red-soft)',
                  borderColor: !picked
                    ? 'var(--border2)'
                    : isCorrect
                      ? 'var(--green)'
                      : 'var(--red)',
                  color: !picked
                    ? 'var(--text3)'
                    : isCorrect
                      ? 'var(--green-text)'
                      : 'var(--red-text)',
                }}
              >
                {chosenOption ? chosenOption.text : '______'}
              </span>{' '}
              {q.afterBlank}
            </p>

            {/* Interactive Options */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              {q.options.map((opt) => {
                const isSelected = picked === opt.letter;
                const showRight = Boolean(picked) && opt.letter === q.correct;
                const showWrong = isSelected && opt.letter !== q.correct;
                return (
                  <motion.button
                    key={opt.letter}
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setPicked(opt.letter)}
                    className="px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 font-medium text-left cursor-pointer transition-colors"
                    style={{
                      backgroundColor: showRight
                        ? 'var(--green-soft)'
                        : showWrong
                          ? 'var(--red-soft)'
                          : 'var(--bg)',
                      borderColor: showRight
                        ? 'var(--green)'
                        : showWrong
                          ? 'var(--red)'
                          : 'var(--border)',
                      color: showRight
                        ? 'var(--green-text)'
                        : showWrong
                          ? 'var(--red-text)'
                          : 'var(--text)',
                    }}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="font-bold">{opt.letter}.</span>
                      <span className="truncate">{opt.text}</span>
                    </span>
                    {showRight && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                    {showWrong && <XCircle className="w-3.5 h-3.5 shrink-0" />}
                  </motion.button>
                );
              })}
            </div>

            {/* Instant Trap & Cô My Feedback */}
            <AnimatePresence initial={false}>
              {picked && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.28, ease: EASE_EDITORIAL }}
                  className="overflow-hidden space-y-3"
                >
                  <div
                    className="rounded-xl px-3.5 py-2.5 text-xs leading-relaxed flex items-start gap-2 border"
                    style={{
                      backgroundColor: 'var(--amber-soft)',
                      borderColor: 'var(--amber-border)',
                      color: 'var(--amber-text)',
                    }}
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      <strong>Bẫy hay gặp:</strong> {q.trap}
                    </span>
                  </div>

                  <div
                    className="rounded-2xl border p-3.5 flex items-start gap-3"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border)',
                    }}
                  >
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-white text-xs font-semibold"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      My
                    </div>
                    <div className="space-y-1 text-xs leading-relaxed min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold" style={{ color: 'var(--accent-text)' }}>
                          Cô My · Gia sư kèm 1-1
                        </span>
                        <span
                          className="inline-flex items-center gap-1 text-[11px] font-medium"
                          style={{ color: 'var(--accent-text)' }}
                        >
                          <Volume2 className="w-3 h-3" />
                          Giọng đọc tự nhiên
                        </span>
                      </div>
                      <p style={{ color: 'var(--text)' }}>“{q.coMyQuote}”</p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

export function FaqAccordion({
  items,
}: {
  items: Array<{ q: string; a: string }>;
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div
            key={item.q}
            className="rounded-2xl border transition-colors overflow-hidden"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: isOpen ? 'var(--accent)' : 'var(--border)',
              boxShadow: isOpen ? 'var(--shadow-sm)' : 'none',
            }}
          >
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? null : idx)}
              aria-expanded={isOpen}
              className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
            >
              <span className="text-sm sm:text-base font-semibold" style={{ color: 'var(--text)' }}>
                {item.q}
              </span>
              <motion.span
                animate={{ rotate: isOpen ? 180 : 0 }}
                transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
                className="shrink-0"
                style={{ color: isOpen ? 'var(--accent-text)' : 'var(--text3)' }}
              >
                <ChevronDown className="w-4 h-4" />
              </motion.span>
            </button>

            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.26, ease: EASE_EDITORIAL }}
                  className="overflow-hidden"
                >
                  <p
                    className="px-5 pb-5 text-xs sm:text-sm leading-relaxed border-t pt-3.5"
                    style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
                  >
                    {item.a}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
