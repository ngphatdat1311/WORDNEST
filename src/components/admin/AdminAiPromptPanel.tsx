'use client';

import React, { useMemo, useState } from 'react';
import { BookOpen, Check, Copy, FileText, Headphones, Sparkles, Wand2 } from 'lucide-react';
import { AI_EXAM_LEVELS } from '@/lib/ai-exam-levels';
import type { AiExamTargetLevel } from '@/types/exam';

type PromptScope = 'full' | 'listening' | 'reading';

function levelShortCode(level: AiExamTargetLevel): string {
  return level.split('-')[0] || '750';
}

export function AdminAiPromptPanel({
  onCopied,
}: {
  onCopied?: (msg: string) => void;
}) {
  const [level, setLevel] = useState<AiExamTargetLevel>('750-850');
  const [testNumber, setTestNumber] = useState<number>(1);
  const [scope, setScope] = useState<PromptScope>('full');
  const [topicFocus, setTopicFocus] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const safeTestNum = Math.max(1, Math.min(99, Number.isFinite(testNumber) ? Math.floor(testNumber) : 1));
  const code = levelShortCode(level);
  const lcId = `toeic-ai-${code}-t${safeTestNum}-lc`;
  const rcId = `toeic-ai-${code}-t${safeTestNum}-rc`;
  const levelInfo = AI_EXAM_LEVELS.find((item) => item.id === level) || AI_EXAM_LEVELS[2];

  const generatedPrompt = useMemo(() => {
    const topicLine = topicFocus.trim()
      ? `\n- Trọng tâm bối cảnh ưu tiên (nếu phù hợp): ${topicFocus.trim()}`
      : '';

    if (scope === 'full') {
      return `Bạn hãy đóng vai Chuyên gia khảo thí TOEIC & Biên tập viên đề thi chuẩn quốc tế.
Đọc kỹ docs/AI_EXAM_GENERATION_PLAYBOOK.md và AGENTS.md (Mục 4), sau đó biên soạn giúp tôi 1 BỘ ĐỀ THỰC CHIẾN TOEIC ĐỘC QUYỀN WORDNEST hoàn chỉnh gồm:
- Mức độ (targetLevel): ${level} (${levelInfo.label} — ${levelInfo.cefr})
- Số thứ tự bộ đề: Bộ ${safeTestNum} (ID đề: ${lcId} và ${rcId})${topicLine}
- Cấu trúc: Tách 2 đề LC (100 câu · 45 phút) và RC (100 câu · 75 phút), đủ 7 Part chuẩn 100% form đề thi ETS thật, cân bằng đáp án A/B/C/D (22–28% mỗi phương án), không lặp chủ đề, không lộ đáp án lên đề thi.

Thực hiện nghiêm túc theo Quy trình 5 Đợt trong Playbook:
- Đợt 1: Lập ma trận chủ đề, dạng câu hỏi, bẫy nhiễu & bảng phân bổ đáp án cho đủ 200 câu → dừng cho tôi duyệt nhanh.
- Đợt 2: Soạn hoàn chỉnh 2 file LaTeX (.tex), bộ đáp án chính thức, tạo 6 ảnh chụp thực tế Part 1 bằng image-generator + ảnh bìa bộ đề.
- Đợt 3: Soạn kịch bản Audio đa giọng (4 chất giọng chuẩn Mỹ US · Anh UK · Úc AU · Canada CA, nam/nữ đổi vai từng hội thoại, nhịp nghỉ chuẩn thi thật) rồi chạy scripts/build-toeic-audio.mjs để xuất MP3 + Transcript JSON mốc từng giây.
- Đợt 4: Chạy scripts/render-exam-pdf.mjs để xuất 2 file PDF đẹp (kèm bảng đáp án kiểm duyệt ở cuối) gửi tôi xem trực tiếp và nghe thử MP3.
- Đợt 5: CHỈ sau khi tôi xác nhận duyệt (và gửi link Drive MP3 nếu cần), bạn mới nạp vào mục "Bộ đề độc quyền WordNest" (src/lib/ai-generated-exams.ts), test live toàn diện rồi commit & push lên GitHub.

Bắt đầu ngay Đợt 1 nhé!`;
    }

    if (scope === 'listening') {
      return `Bạn hãy đóng vai Chuyên gia khảo thí TOEIC & Biên tập viên đề thi chuẩn quốc tế.
Đọc kỹ docs/AI_EXAM_GENERATION_PLAYBOOK.md và AGENTS.md (Mục 4), sau đó biên soạn giúp tôi 1 ĐỀ TOEIC LISTENING (100 câu · 45 phút) độc quyền WordNest:
- Mức độ (targetLevel): ${level} (${levelInfo.label} — ${levelInfo.cefr})
- ID đề: ${lcId} (Bộ ${safeTestNum})${topicLine}
- Đủ 4 Part sát cấu trúc đề thi TOEIC thật (Part 1: 6 câu có ảnh chụp thực tế tạo bằng image-generator, Part 2: 25 câu, Part 3: 39 câu gồm 2–3 bài có bảng/biểu đồ, Part 4: 30 câu gồm 2–3 bài có bảng/lịch trình), cân bằng đáp án A/B/C/D (22–28%).

Thực hiện đúng Quy trình 5 Đợt:
- Đợt 1: Lập Blueprint ma trận 100 câu LC & phân bổ giọng đọc 4 nước US/UK/AU/CA → dừng cho tôi duyệt.
- Đợt 2: Soạn file LaTeX (.tex), bộ đáp án chính thức, tạo 6 ảnh Part 1 + ảnh bìa.
- Đợt 3: Soạn kịch bản đa giọng (Mỹ US · Anh UK · Úc AU · Canada CA, nam/nữ đổi vai) và chạy scripts/build-toeic-audio.mjs để dựng 1 file MP3 liền mạch + Transcript JSON mốc từng giây.
- Đợt 4: Chạy scripts/render-exam-pdf.mjs xuất PDF kiểm duyệt (có trang đáp án cuối) + gửi MP3 cho tôi nghe thử & duyệt.
- Đợt 5: CHỈ sau khi tôi duyệt (và gửi Drive ID của file MP3), bạn mới nạp vào mục "Bộ đề độc quyền WordNest", test live rồi commit & push lên GitHub.

Bắt đầu ngay Đợt 1 nhé!`;
    }

    return `Bạn hãy đóng vai Chuyên gia khảo thí TOEIC & Biên tập viên đề thi chuẩn quốc tế.
Đọc kỹ docs/AI_EXAM_GENERATION_PLAYBOOK.md và AGENTS.md (Mục 4), sau đó biên soạn giúp tôi 1 ĐỀ TOEIC READING (100 câu · 75 phút) độc quyền WordNest:
- Mức độ (targetLevel): ${level} (${levelInfo.label} — ${levelInfo.cefr})
- ID đề: ${rcId} (Bộ ${safeTestNum})${topicLine}
- Đủ 3 Part sát cấu trúc đề thi TOEIC thật (Part 5: 30 câu ngữ pháp & từ vựng, Part 6: 16 câu / 4 đoạn có câu điền nguyên câu, Part 7: 54 câu gồm 10 bài đọc đơn + 2 bài đọc đôi + 3 bài đọc ba có câu chèn [1]–[4] và liên kết đa văn bản), cân bằng đáp án A/B/C/D (22–28%), không lộ đáp án lên đề thi.

Thực hiện đúng Quy trình 5 Đợt:
- Đợt 1: Lập Blueprint ma trận 100 câu RC & bảng phân bổ đáp án → dừng cho tôi duyệt.
- Đợt 2: Soạn hoàn chỉnh file LaTeX (.tex) chuẩn WordNest + bộ đáp án JSON + ảnh bìa bộ đề.
- Đợt 3: Tự rà soát ngữ pháp, độ khó đúng Level ${level}, kiểm tra không lỗi LaTeX và không trùng ý.
- Đợt 4: Chạy scripts/render-exam-pdf.mjs xuất PDF chuẩn in ấn (kèm trang đáp án & tỷ lệ A/B/C/D ở cuối) gửi tôi xem trực tiếp để duyệt.
- Đợt 5: CHỈ sau khi tôi duyệt, bạn mới nạp vào mục "Bộ đề độc quyền WordNest", test live toàn diện rồi commit & push lên GitHub.

Bắt đầu ngay Đợt 1 nhé!`;
  }, [level, levelInfo.cefr, levelInfo.label, lcId, rcId, safeTestNum, scope, topicFocus]);

  const handleCopy = async (id: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      onCopied?.(`Đã sao chép ${label} — dán thẳng vào phiên Antigravity mới!`);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2200);
    } catch {
      onCopied?.('Không thể tự động sao chép, vui lòng bôi đen và copy thủ công.');
    }
  };

  return (
    <div data-testid="admin-ai-prompts-panel" className="space-y-4">
      <div
        className="rounded-2xl border p-4 sm:p-5 space-y-4"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-sm sm:text-base inline-flex items-center gap-2">
              <Wand2 className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              Prompt Biên Soạn Đề Thực Chiến TOEIC (Dành riêng cho Admin · Antigravity)
            </h2>
            <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text2)' }}>
              Chọn Level, số thứ tự bộ đề và kỹ năng — hệ thống tự điền sẵn ID đề chuẩn để bạn bấm 1 nút là copy dán sang phiên Antigravity mới.
            </p>
          </div>
          <button
            type="button"
            data-testid="admin-copy-main-prompt-btn"
            onClick={() => void handleCopy('main', generatedPrompt, 'Prompt Biên Soạn Đề Thực Chiến TOEIC')}
            className="self-start sm:self-auto px-4 py-2.5 min-h-[40px] rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-92 shadow-xs shrink-0"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {copiedId === 'main' ? (
              <>
                <Check className="w-4 h-4" />
                Đã sao chép Prompt!
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                Copy Prompt ngay
              </>
            )}
          </button>
        </div>

        {/* Config Controls */}
        <div
          className="rounded-xl border p-3.5 space-y-3"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
        >
          {/* Level Selector */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text3)' }}>
              1. Chọn Mức độ (Level TOEIC)
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              {AI_EXAM_LEVELS.map((lv) => {
                const active = level === lv.id;
                return (
                  <button
                    key={lv.id}
                    type="button"
                    data-testid={`prompt-level-${lv.id}`}
                    onClick={() => setLevel(lv.id)}
                    className="rounded-xl border px-3 py-2 text-left transition-all cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--amber-soft)' : 'var(--card)',
                      borderColor: active ? 'rgba(217,119,6,0.55)' : 'var(--border)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span
                        className="text-xs font-bold whitespace-nowrap"
                        style={{ color: active ? 'var(--amber-text)' : 'var(--text)' }}
                      >
                        {lv.id.replace('-', '–')}
                      </span>
                      <span
                        className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md whitespace-nowrap shrink-0"
                        style={{ backgroundColor: 'var(--bg2)', color: 'var(--text3)' }}
                      >
                        {lv.cefr}
                      </span>
                    </div>
                    <div className="text-[11px] mt-0.5 truncate" style={{ color: 'var(--text2)' }}>
                      {lv.shortLabel.split('·')[1]?.trim() || lv.label}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scope + Test Number + Optional Focus */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-1">
            <div className="md:col-span-6 space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text3)' }}>
                2. Phạm vi biên soạn
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'full' as const, label: 'Full Bộ (LC + RC)', icon: Sparkles },
                  { id: 'listening' as const, label: 'Chỉ Listening', icon: Headphones },
                  { id: 'reading' as const, label: 'Chỉ Reading', icon: BookOpen },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = scope === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`prompt-scope-${opt.id}`}
                      onClick={() => setScope(opt.id)}
                      className="px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--accent)' : 'var(--card)',
                        borderColor: active ? 'var(--accent)' : 'var(--border)',
                        color: active ? '#fff' : 'var(--text2)',
                      }}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="md:col-span-2 space-y-1.5">
              <label
                htmlFor="wn-prompt-test-num"
                className="block text-[11px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--text3)' }}
              >
                3. Bộ số
              </label>
              <input
                id="wn-prompt-test-num"
                type="number"
                min={1}
                max={99}
                value={safeTestNum}
                onChange={(e) => setTestNumber(Number(e.target.value) || 1)}
                className="w-full h-9 px-3 rounded-xl border text-sm font-semibold outline-none"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            </div>

            <div className="md:col-span-4 space-y-1.5">
              <label
                htmlFor="wn-prompt-topic-focus"
                className="block text-[11px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--text3)' }}
              >
                4. Chủ đề ưu tiên (tuỳ chọn)
              </label>
              <input
                id="wn-prompt-topic-focus"
                type="text"
                value={topicFocus}
                onChange={(e) => setTopicFocus(e.target.value)}
                placeholder="VD: Công nghệ, Logistics, Tài chính..."
                className="w-full h-9 px-3 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            </div>
          </div>

          <div className="text-[11px] flex flex-wrap items-center gap-2 pt-1" style={{ color: 'var(--text3)' }}>
            <span>Mã đề tự sinh:</span>
            {(scope === 'full' || scope === 'listening') && (
              <code
                className="px-2 py-0.5 rounded-md font-mono font-semibold"
                style={{ backgroundColor: 'var(--bg2)', color: 'var(--text)' }}
              >
                {lcId}
              </code>
            )}
            {(scope === 'full' || scope === 'reading') && (
              <code
                className="px-2 py-0.5 rounded-md font-mono font-semibold"
                style={{ backgroundColor: 'var(--bg2)', color: 'var(--text)' }}
              >
                {rcId}
              </code>
            )}
            <span>·</span>
            <span>Mô tả Level: {levelInfo.description}</span>
          </div>
        </div>

        {/* Ready-to-copy Prompt Box */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold inline-flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              Nội dung Prompt sẵn sàng dán vào Antigravity
            </span>
            <button
              type="button"
              onClick={() => void handleCopy('main', generatedPrompt, 'Prompt Biên Soạn Đề Thực Chiến TOEIC')}
              className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
            >
              {copiedId === 'main' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              {copiedId === 'main' ? 'Đã copy' : 'Copy'}
            </button>
          </div>
          <pre
            data-testid="admin-generated-prompt-preview"
            className="rounded-xl border p-3.5 text-xs font-mono whitespace-pre-wrap leading-relaxed max-h-[340px] overflow-y-auto select-all"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            {generatedPrompt}
          </pre>
        </div>
      </div>

      {/* Quick 5-Wave Checklist + CLI Reference */}
      <div
        className="rounded-2xl border p-4 sm:p-5 space-y-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text3)' }}>
          Tóm tắt Quy trình 5 Đợt (Tài liệu gốc: docs/AI_EXAM_GENERATION_PLAYBOOK.md)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 text-xs">
          {[
            { step: 'Đợt 1', title: 'Blueprint 200 câu', desc: 'Ma trận chủ đề, bẫy & tỷ lệ A/B/C/D (22–28%) → bạn duyệt.' },
            { step: 'Đợt 2', title: 'LaTeX + 6 Ảnh Part 1', desc: 'Soạn file .tex chuẩn WordNest + tạo ảnh thực tế + bảng đáp án.' },
            { step: 'Đợt 3', title: 'Audio 4 Giọng', desc: 'Mỹ · Anh · Úc · Canada nam/nữ đổi vai + Transcript mốc từng giây.' },
            { step: 'Đợt 4', title: 'Xuất PDF duyệt', desc: 'Xuất PDF in ấn kèm trang đáp án ở cuối + MP3 cho bạn xem & nghe.' },
            { step: 'Đợt 5', title: 'Xuất bản đề độc quyền', desc: 'Chỉ sau khi bạn duyệt mới nạp vào "Bộ đề độc quyền WordNest", test live & push.' },
          ].map((wave) => (
            <div
              key={wave.step}
              className="rounded-xl border p-3 space-y-1"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <span
                className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                {wave.step}
              </span>
              <div className="font-semibold text-xs">{wave.title}</div>
              <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text2)' }}>
                {wave.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
