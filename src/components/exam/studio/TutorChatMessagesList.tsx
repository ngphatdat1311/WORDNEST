'use client';

import React from 'react';
import { AlertTriangle, Loader2, RefreshCw, Square, Volume2 } from 'lucide-react';
import type { TutorChatMessage } from '@/types/exam';

function renderInlineChatFormatting(line: string): React.ReactNode {
  const parts = line.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`|\([A-D]\))/g);
  return parts.map((part, pIdx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={pIdx} className="font-bold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2 && !part.startsWith('**')) {
      return (
        <em key={pIdx} className="italic opacity-90">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      const inner = part.slice(1, -1);
      // Long English sentences inside backticks look cramped in 11px monospace; render them as soft serif quotes!
      if (inner.length > 28) {
        return (
          <span
            key={pIdx}
            className="inline-block my-0.5 px-2 py-0.5 rounded-lg italic font-serif text-[13px] leading-relaxed border"
            style={{
              backgroundColor: 'var(--bg2)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            “{inner}”
          </span>
        );
      }
      return (
        <code
          key={pIdx}
          className="px-1.5 py-0.5 rounded font-mono text-[11.5px] font-semibold"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
        >
          {inner}
        </code>
      );
    }
    if (/^\([A-D]\)$/.test(part)) {
      return (
        <span
          key={pIdx}
          className="inline-flex items-center justify-center px-1.5 py-0.2 mx-0.5 rounded-md text-[11px] font-extrabold align-baseline"
          style={{
            backgroundColor: 'var(--accent-soft)',
            color: 'var(--accent-text)',
          }}
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={pIdx}>{part}</React.Fragment>;
  });
}

function isStructuredWhiteboardMessage(text: string): boolean {
  return /^#{1,4}\s+.+$/m.test(text);
}

export function renderRichChatText(text: string): React.ReactNode {
  const lines = text.split('\n');
  type BoardSection = {
    heading: string | null;
    kind: 'default' | 'answer' | 'tip' | 'expand';
    bodyLines: string[];
  };

  const classifyHeading = (h: string): BoardSection['kind'] => {
    const low = h.toLowerCase();
    if (/mẹo|tip|lưu ý|bẫy|tránh/i.test(low)) return 'tip';
    if (/mở rộng|từ vựng|paraphrase|cấu trúc|ăn điểm/i.test(low)) return 'expand';
    if (/chốt|đáp án|dẫn chứng|transcript|trọng tâm/i.test(low)) return 'answer';
    return 'default';
  };

  const sections: BoardSection[] = [];
  let current: BoardSection = { heading: null, kind: 'default', bodyLines: [] };

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const hMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
    if (hMatch) {
      if (current.heading || current.bodyLines.length > 0) sections.push(current);
      current = {
        heading: hMatch[1].trim(),
        kind: classifyHeading(hMatch[1]),
        bodyLines: [],
      };
    } else {
      current.bodyLines.push(trimmed);
    }
  }
  if (current.heading || current.bodyLines.length > 0) sections.push(current);

  const renderBodyLines = (bodyLines: string[]) => (
    <div className="space-y-1.5">
      {bodyLines.map((line, lIdx) => {
        if (/^---+$/.test(line)) {
          return (
            <hr
              key={lIdx}
              className="my-1.5 border-0 border-t"
              style={{ borderColor: 'var(--border)' }}
            />
          );
        }
        if (/^[•\-*+]\s+/.test(line)) {
          return (
            <div key={lIdx} className="flex items-start gap-2 pl-0.5">
              <span
                className="mt-2 w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: 'var(--accent)' }}
              />
              <span className="flex-1 leading-relaxed text-[13px]">
                {renderInlineChatFormatting(line.replace(/^[•\-*+]\s+/, ''))}
              </span>
            </div>
          );
        }
        const numMatch = line.match(/^(\d{1,2})[.)]\s+(.+)$/);
        if (numMatch) {
          return (
            <div key={lIdx} className="flex items-start gap-2 pl-0.5">
              <span
                className="mt-0.5 text-[11px] font-bold tabular-nums shrink-0 min-w-[16px]"
                style={{ color: 'var(--accent-text)' }}
              >
                {numMatch[1]}.
              </span>
              <span className="flex-1 leading-relaxed text-[13px]">
                {renderInlineChatFormatting(numMatch[2])}
              </span>
            </div>
          );
        }
        return (
          <p key={lIdx} className="leading-relaxed text-[13px] m-0">
            {renderInlineChatFormatting(line)}
          </p>
        );
      })}
    </div>
  );

  // Structured Whiteboard Card rendering when sections exist
  const hasStructuredBoard = sections.some((s) => s.heading !== null);
  if (!hasStructuredBoard) {
    return renderBodyLines(sections.flatMap((s) => s.bodyLines));
  }

  return (
    <div className="space-y-2.5">
      {sections.map((sec, sIdx) => {
        if (!sec.heading) {
          return <div key={sIdx}>{renderBodyLines(sec.bodyLines)}</div>;
        }
        if (sec.kind === 'tip') {
          return (
            <div
              key={sIdx}
              className="rounded-xl border-l-[3px] px-3 py-2 space-y-1"
              style={{
                backgroundColor: 'var(--amber-soft)',
                borderLeftColor: 'var(--gold)',
              }}
            >
              <div
                className="text-[11px] font-bold uppercase tracking-wide"
                style={{ color: 'var(--amber-text)' }}
              >
                {renderInlineChatFormatting(sec.heading)}
              </div>
              {renderBodyLines(sec.bodyLines)}
            </div>
          );
        }
        if (sec.kind === 'expand') {
          return (
            <div
              key={sIdx}
              className="rounded-xl border-l-[3px] px-3 py-2 space-y-1"
              style={{
                backgroundColor: 'var(--green-soft)',
                borderLeftColor: 'var(--green-border)',
              }}
            >
              <div
                className="text-[11px] font-bold uppercase tracking-wide"
                style={{ color: 'var(--green-text)' }}
              >
                {renderInlineChatFormatting(sec.heading)}
              </div>
              {renderBodyLines(sec.bodyLines)}
            </div>
          );
        }
        return (
          <div
            key={sIdx}
            className="rounded-xl border px-3 py-2 space-y-1.5"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
            }}
          >
            <div
              className="text-[11px] font-bold uppercase tracking-wide pb-1 border-b"
              style={{ color: 'var(--accent-text)', borderColor: 'var(--border)' }}
            >
              {renderInlineChatFormatting(sec.heading)}
            </div>
            {renderBodyLines(sec.bodyLines)}
          </div>
        );
      })}
    </div>
  );
}

interface TutorChatMessagesListProps {
  messages: TutorChatMessage[];
  voicePlayingMsgId: string | null;
  voiceLoadingMsgId: string | null;
  thinking?: boolean;
  onPlayVoice: (msgId: string, script: string) => void;
  onStopVoice: () => void;
  onRetryInterrupted?: () => void;
}

export const TutorChatMessagesList = React.memo(function TutorChatMessagesList({
  messages,
  voicePlayingMsgId,
  voiceLoadingMsgId,
  thinking,
  onPlayVoice,
  onStopVoice,
  onRetryInterrupted,
}: TutorChatMessagesListProps) {
  return (
    <>
      {messages.map((msg) => {
        const isStructuredBoard =
          msg.role === 'teacher' && isStructuredWhiteboardMessage(msg.text);
        return (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'student' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={
                isStructuredBoard
                  ? 'w-full text-sm leading-relaxed'
                  : 'max-w-[92%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed'
              }
              style={
                isStructuredBoard
                  ? { color: 'var(--text)' }
                  : {
                      backgroundColor: msg.role === 'student' ? 'var(--accent)' : 'var(--bg)',
                      color: msg.role === 'student' ? '#fff' : 'var(--text)',
                      border: msg.role === 'student' ? 'none' : '1px solid var(--border)',
                    }
              }
            >
              <div className="break-words">{renderRichChatText(msg.text)}</div>
              {msg.role === 'teacher' && msg.interrupted ? (
                <div
                  data-testid="tutor-stream-interrupted-banner"
                  className="mt-2.5 rounded-xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px]"
                  style={{
                    backgroundColor: 'var(--amber-soft)',
                    borderColor: 'var(--gold)',
                    color: 'var(--amber-text)',
                  }}
                >
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {msg.interruptedMessage ||
                        'Kết nối tới Cô My bị gián đoạn giữa chừng.'}
                    </span>
                  </span>
                  {onRetryInterrupted ? (
                    <button
                      type="button"
                      data-testid="tutor-stream-retry-btn"
                      disabled={thinking}
                      onClick={onRetryInterrupted}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer hover:opacity-85 disabled:opacity-50 shrink-0"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor: 'var(--gold)',
                        color: 'var(--amber-text)',
                      }}
                    >
                      <RefreshCw className="w-3 h-3" />
                      Thử lại
                    </button>
                  ) : null}
                </div>
              ) : null}
              {msg.role === 'teacher' &&
              (msg.spokenText ||
                voicePlayingMsgId === msg.id ||
                voiceLoadingMsgId === msg.id ||
                msg.latencyMs) ? (
                <div
                  className="mt-2 pt-1.5 border-t flex items-center justify-between gap-2"
                  style={{ borderColor: 'var(--border)' }}
                >
                  {msg.spokenText ||
                  voicePlayingMsgId === msg.id ||
                  voiceLoadingMsgId === msg.id ? (
                    <button
                      type="button"
                      onClick={() =>
                        voicePlayingMsgId === msg.id || voiceLoadingMsgId === msg.id
                          ? onStopVoice()
                          : msg.spokenText && onPlayVoice(msg.id, msg.spokenText)
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer hover:opacity-85 transition-colors"
                      style={{
                        borderColor:
                          voicePlayingMsgId === msg.id ? 'var(--accent)' : 'var(--border)',
                        backgroundColor:
                          voicePlayingMsgId === msg.id ? 'var(--accent)' : 'var(--card)',
                        color: voicePlayingMsgId === msg.id ? '#fff' : 'var(--text2)',
                      }}
                      title="Nghe lời cô My giảng trực tiếp (không đọc lại bảng ghi)"
                    >
                      {voiceLoadingMsgId === msg.id ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : voicePlayingMsgId === msg.id ? (
                        <Square className="w-2.5 h-2.5 fill-current" />
                      ) : (
                        <Volume2 className="w-3 h-3" />
                      )}
                      {voicePlayingMsgId === msg.id
                        ? 'Đang giảng · Dừng'
                        : voiceLoadingMsgId === msg.id
                          ? 'Đang vào giọng...'
                          : 'Nghe cô giảng'}
                    </button>
                  ) : (
                    <span />
                  )}
                  {msg.latencyMs ? (
                    <span className="text-[10px] tabular-nums" style={{ color: 'var(--text3)' }}>
                      {msg.latencyMs < 1000
                        ? `${msg.latencyMs}ms`
                        : `${(msg.latencyMs / 1000).toFixed(1)}s`}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        );
      })}
    </>
  );
});
