'use client';

import React from 'react';
import { SHOW_IELTS_TRACK } from '@/lib/feature-flags';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  FastForward,
  FileAudio,
  FileEdit,
  Gauge,
  Headphones,
  Layers,
  List,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  Repeat,
  RotateCcw,
  Share2,
  Sparkles,
  Volume2,
  Wand2,
} from 'lucide-react';
import { formatTime } from '@/lib/dictation-engine';
import { PART_SIZE, type DictationHeaderBarProps } from './dictation-studio-types';
import { getYouTubeWatchUrl } from './useYouTubeDictationPlayer';

export function DictationHeaderBar({
  lesson,
  isAudioLesson,
  segIndex,
  compactVideo,
  focusMode,
  maskVideoSubtitles,
  suspectBrokenTranscript,
  studioLoadBusy,
  refreshingFull,
  aiTranscribing,
  studioLoadProgress,
  studioLoadStage,
  studioLoadElapsed,
  totalParts,
  activePart,
  onBack,
  onToggleMaskVideoSubtitles,
  onRefreshFullTranscript,
  onTriggerAiTranscribe,
  onShareLesson,
  onToggleFocusMode,
  onToggleCompactVideo,
  onToggleTranscriptDrawer,
  onOpenManualEdit,
  onCancelStudioLoad,
  onSelectPart,
}: Pick<
  DictationHeaderBarProps,
  | 'lesson'
  | 'isAudioLesson'
  | 'segIndex'
  | 'compactVideo'
  | 'focusMode'
  | 'maskVideoSubtitles'
  | 'suspectBrokenTranscript'
  | 'studioLoadBusy'
  | 'refreshingFull'
  | 'aiTranscribing'
  | 'studioLoadProgress'
  | 'studioLoadStage'
  | 'studioLoadElapsed'
  | 'totalParts'
  | 'activePart'
  | 'onBack'
  | 'onToggleMaskVideoSubtitles'
  | 'onRefreshFullTranscript'
  | 'onTriggerAiTranscribe'
  | 'onShareLesson'
  | 'onToggleFocusMode'
  | 'onToggleCompactVideo'
  | 'onToggleTranscriptDrawer'
  | 'onOpenManualEdit'
  | 'onCancelStudioLoad'
  | 'onSelectPart'
>) {
  return (
    <>
      {/* Top Studio Bar (Sticky below mobile header so Back & controls are always reachable!) */}
      <div
        className="sticky top-[var(--shell-header-h)] lg:top-0 z-20 px-2 py-2 rounded-2xl backdrop-blur-md flex flex-wrap items-center justify-between gap-2"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg) 88%, transparent)',
        }}
      >
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] sm:min-h-[36px] inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium px-2.5 sm:px-3 py-1.5 rounded-xl border transition-colors cursor-pointer shrink-0"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border)',
            color: 'var(--text2)',
          }}
        >
          <ArrowLeft className="w-4 h-4" />
          Kho bài nghe
        </button>

        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {!isAudioLesson && (
            <>
              {!compactVideo && (
                <button
                  type="button"
                  onClick={onToggleMaskVideoSubtitles}
                  className="min-h-[40px] sm:min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-xl border cursor-pointer transition-colors"
                  style={{
                    backgroundColor: maskVideoSubtitles ? 'var(--accent-soft)' : 'var(--card)',
                    borderColor: maskVideoSubtitles ? 'var(--accent)' : 'var(--border)',
                    color: maskVideoSubtitles ? 'var(--accent-text)' : 'var(--text2)',
                  }}
                  title="Che dải phụ đề YouTube ở cạnh dưới video để luyện nghe không bị lộ đáp án"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">
                    {maskVideoSubtitles ? 'Đang che sub' : 'Che sub video'}
                  </span>
                </button>
              )}
              {lesson.isCustom && lesson.youtubeId && (
                <>
                  <button
                    type="button"
                    disabled={studioLoadBusy}
                    onClick={onRefreshFullTranscript}
                    className="min-h-[40px] sm:min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-xl border cursor-pointer transition-colors disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--border)',
                      color: 'var(--accent-text)',
                    }}
                    title="Tải lại toàn bộ 100% câu từ YouTube"
                  >
                    {refreshingFull ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span className="hidden sm:inline">Phụ đề Full</span>
                  </button>
                  <button
                    type="button"
                    disabled={studioLoadBusy}
                    onClick={onTriggerAiTranscribe}
                    className="min-h-[40px] sm:min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-xl border cursor-pointer transition-colors disabled:opacity-50"
                    style={{
                      backgroundColor: suspectBrokenTranscript
                        ? 'var(--accent)'
                        : 'var(--accent-soft)',
                      borderColor: 'var(--accent)',
                      color: suspectBrokenTranscript ? 'var(--accent-fg)' : 'var(--accent-text)',
                    }}
                    title="Dùng AI nghe trực tiếp âm thanh video để bóc phụ đề Anh – Việt chuẩn (khắc phục video YouTube sai sub / không sub)"
                  >
                    {aiTranscribing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Wand2 className="w-3.5 h-3.5" />
                    )}
                    <span className="hidden sm:inline">AI nghe lại</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={onShareLesson}
                className="min-h-[40px] sm:min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-xl border cursor-pointer"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  color: 'var(--text2)',
                }}
                title="Chia sẻ link bài nghe này qua Zalo"
              >
                <Share2 className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
                <span className="hidden sm:inline">Chia sẻ</span>
              </button>

              <button
                type="button"
                onClick={onToggleCompactVideo}
                className="min-h-[40px] sm:min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-xl border cursor-pointer"
                style={{
                  backgroundColor: compactVideo ? 'var(--accent-soft)' : 'var(--card)',
                  borderColor: compactVideo ? 'var(--accent)' : 'var(--border)',
                  color: compactVideo ? 'var(--accent-text)' : 'var(--text2)',
                }}
                title="Thu gọn video để có thêm không gian cho bàn phím điện thoại"
              >
                {compactVideo ? (
                  <Maximize2 className="w-3.5 h-3.5" />
                ) : (
                  <Minimize2 className="w-3.5 h-3.5" />
                )}
                <span className="hidden sm:inline">{compactVideo ? 'Hiện video' : 'Thu gọn'}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onToggleFocusMode}
            className="hidden lg:inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-xl border cursor-pointer"
            style={{
              backgroundColor: focusMode ? 'var(--accent)' : 'var(--card)',
              borderColor: focusMode ? 'var(--accent)' : 'var(--border)',
              color: focusMode ? 'var(--accent-fg)' : 'var(--text2)',
            }}
            title="Ẩn danh sách câu & thanh phụ để tập trung nghe chép 100%"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{focusMode ? 'Thoát tập trung' : 'Tập trung'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTranscriptDrawer}
            className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-xl border cursor-pointer lg:hidden"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--text2)',
            }}
          >
            <List className="w-3.5 h-3.5" />
            {segIndex + 1}/{lesson.segments.length}
          </button>

          {lesson.isCustom && (
            <button
              type="button"
              onClick={onOpenManualEdit}
              className="min-h-[40px] sm:min-h-[36px] min-w-[40px] sm:min-w-[36px] inline-flex items-center justify-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-xl border cursor-pointer"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border)',
                color: 'var(--text2)',
              }}
              title="Chỉnh sửa / Dán transcript hoặc SRT"
            >
              <FileEdit className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Live Streaming Progress Bar when refreshing / AI re-transcribing */}
      {studioLoadBusy && (
        <div
          className="rounded-2xl border px-3.5 py-2.5 space-y-1.5"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--accent)',
          }}
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span
              className="font-medium truncate flex items-center gap-1.5"
              style={{ color: 'var(--text)' }}
            >
              <Loader2
                className="w-3.5 h-3.5 animate-spin shrink-0"
                style={{ color: 'var(--accent-text)' }}
              />
              {studioLoadStage || 'Đang xử lý phụ đề video...'}
            </span>
            <div className="flex items-center gap-2.5 shrink-0">
              <span className="font-mono text-[11px] tabular-nums" style={{ color: 'var(--text3)' }}>
                {studioLoadProgress}% · {studioLoadElapsed}s
              </span>
              <button
                type="button"
                onClick={onCancelStudioLoad}
                className="text-[11px] font-semibold px-2 py-0.5 rounded-lg border cursor-pointer"
                style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
              >
                Hủy
              </button>
            </div>
          </div>
          <div
            className="h-1.5 w-full rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--bg2)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.max(6, Math.min(100, studioLoadProgress))}%`,
                backgroundColor: 'var(--accent)',
              }}
            />
          </div>
        </div>
      )}

      {/* Part Navigator (If video is long with > 25 sentences) */}
      {totalParts > 1 && !focusMode && (
        <div
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar px-3 py-2 rounded-xl border text-xs"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <span
            className="text-[11px] font-semibold shrink-0 flex items-center gap-1"
            style={{ color: 'var(--text3)' }}
          >
            <Layers className="w-3.5 h-3.5 text-amber-600" />
            Phân đoạn ({lesson.segments.length} câu):
          </span>
          <button
            type="button"
            onClick={() => onSelectPart('all')}
            className="px-2.5 py-1 rounded-lg font-medium shrink-0 transition-colors cursor-pointer"
            style={{
              backgroundColor: activePart === 'all' ? 'var(--accent)' : 'transparent',
              color: activePart === 'all' ? '#fff' : 'var(--text2)',
            }}
          >
            Tất cả ({lesson.segments.length})
          </button>
          {Array.from({ length: totalParts }).map((_, pIdx) => {
            const start = pIdx * PART_SIZE + 1;
            const end = Math.min((pIdx + 1) * PART_SIZE, lesson.segments.length);
            const isSelected = activePart === pIdx;
            return (
              <button
                key={pIdx}
                type="button"
                onClick={() => onSelectPart(pIdx)}
                className="px-2.5 py-1 rounded-lg font-medium shrink-0 transition-colors cursor-pointer"
                style={{
                  backgroundColor: isSelected ? 'var(--accent)' : 'var(--bg2)',
                  color: isSelected ? '#fff' : 'var(--text2)',
                }}
              >
                Phần {pIdx + 1} ({start}–{end})
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

export function DictationMediaPlayerCard({
  lesson,
  isAudioLesson,
  loadingAudio,
  segIndex,
  currentSeg,
  compactVideo,
  maskVideoSubtitles,
  suspectBrokenTranscript,
  studioLoadBusy,
  isPlaying,
  autoLoop,
  autoAdvance,
  playbackRate,
  playerError,
  playerHostRef,
  audioRef,
  onAudioPlay,
  onAudioPause,
  onAudioEnded,
  onAudioError,
  onPrevSegment,
  onTogglePlayPause,
  onRewindTwoSeconds,
  onNextSegment,
  onToggleAutoLoop,
  onToggleAutoAdvance,
  onCyclePlaybackRate,
  onTriggerAiTranscribe,
  onRetryLoadPlayer,
  onSpeakCurrentSegmentTts,
}: Pick<
  DictationHeaderBarProps,
  | 'lesson'
  | 'isAudioLesson'
  | 'loadingAudio'
  | 'segIndex'
  | 'currentSeg'
  | 'compactVideo'
  | 'maskVideoSubtitles'
  | 'suspectBrokenTranscript'
  | 'studioLoadBusy'
  | 'isPlaying'
  | 'autoLoop'
  | 'autoAdvance'
  | 'playbackRate'
  | 'playerError'
  | 'playerHostRef'
  | 'audioRef'
  | 'onAudioPlay'
  | 'onAudioPause'
  | 'onAudioEnded'
  | 'onPrevSegment'
  | 'onTogglePlayPause'
  | 'onRewindTwoSeconds'
  | 'onNextSegment'
  | 'onToggleAutoLoop'
  | 'onToggleAutoAdvance'
  | 'onCyclePlaybackRate'
  | 'onTriggerAiTranscribe'
  | 'onRetryLoadPlayer'
  | 'onSpeakCurrentSegmentTts'
> & { onAudioError?: () => void }) {
  return (
    <>
      <div
        className="rounded-2xl overflow-hidden border shadow-sm"
        style={{
          backgroundColor: 'var(--card)',
          borderColor: 'var(--inverse-border)',
          boxShadow: '0 0 0 1px var(--inverse-bg), var(--shadow-sm)',
        }}
      >
        {isAudioLesson ? (
          <div
            className="p-4 border-b space-y-2.5"
            style={{
              backgroundColor: 'var(--inverse-bg)',
              borderColor: 'var(--inverse-border)',
              color: 'var(--inverse-text)',
            }}
          >
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                <FileAudio className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-serif-display font-semibold text-sm truncate" style={{ color: 'var(--inverse-text)' }}>
                  {lesson.title}
                </p>
                <p className="text-xs" style={{ color: 'var(--inverse-muted)' }}>
                  {SHOW_IELTS_TRACK ? 'Audio IELTS / MP3' : 'Audio MP3 luyện nghe'} · Câu {segIndex + 1}/{lesson.segments.length}
                </p>
              </div>
            </div>
            {lesson.audioUrl ? (
              <div className="space-y-2">
                <audio
                  ref={audioRef}
                  src={lesson.audioUrl}
                  controls
                  onPlay={onAudioPlay}
                  onPause={onAudioPause}
                  onEnded={onAudioEnded}
                  onError={onAudioError}
                  className="w-full h-10 rounded-lg"
                />
                {playerError && (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs"
                    style={{ backgroundColor: 'rgba(220,38,38,0.16)', color: 'var(--inverse-text)' }}
                  >
                    <span>{playerError.detail}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onRetryLoadPlayer?.();
                          audioRef.current?.load();
                        }}
                        className="px-2.5 py-1 rounded-md font-semibold cursor-pointer"
                        style={{ backgroundColor: 'var(--accent)', color: '#fff' }}
                      >
                        Thử lại
                      </button>
                      <button
                        type="button"
                        onClick={onSpeakCurrentSegmentTts}
                        className="px-2.5 py-1 rounded-md font-semibold cursor-pointer"
                        style={{ backgroundColor: 'rgba(255,255,255,0.16)', color: 'var(--inverse-text)' }}
                      >
                        Đọc bằng giọng máy
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : loadingAudio ? (
              <div className="flex items-center gap-2 py-2 text-xs" style={{ color: 'var(--inverse-muted)' }}>
                <Loader2
                  className="w-3.5 h-3.5 animate-spin"
                  style={{ color: 'var(--inverse-accent)' }}
                />
                <span>Đang tải file âm thanh từ bộ nhớ máy...</span>
              </div>
            ) : (
              <p className="text-xs italic py-2" style={{ color: 'var(--inverse-muted)' }}>
                File âm thanh gốc không có trên thiết bị này (chỉ lưu cục bộ ở thiết bị đã tải lên).
              </p>
            )}
          </div>
        ) : (
          <>
            <div
              className={`relative w-full transition-all duration-300 ${
                compactVideo
                  ? 'h-0 opacity-0 pointer-events-none'
                  : 'aspect-video max-h-[340px] xl:max-h-[40vh] mx-auto'
              }`}
              style={{ backgroundColor: 'var(--inverse-bg)' }}
            >
              <div ref={playerHostRef} className="w-full h-full" />
              {maskVideoSubtitles && !compactVideo && !playerError && (
                <div
                  className="pointer-events-none absolute inset-x-0 bottom-10 h-[20%] backdrop-blur-md bg-black/55 flex items-center justify-center"
                  aria-hidden="true"
                >
                  <span className="text-[11px] font-medium text-white/75 tracking-wide">
                    Đã che phụ đề gốc video
                  </span>
                </div>
              )}
              {playerError && !compactVideo && (
                <div
                  role="alert"
                  data-testid="youtube-player-error"
                  className="absolute inset-0 z-10 flex flex-col items-center justify-center p-4 sm:p-6 text-center bg-neutral-950/95 text-white gap-3"
                >
                  <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-300">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div className="space-y-1 max-w-md">
                    <p className="font-semibold text-sm sm:text-base">{playerError.title}</p>
                    <p className="text-xs text-white/75 leading-relaxed">{playerError.detail}</p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    {lesson.youtubeId && (
                      <a
                        href={getYouTubeWatchUrl(lesson.youtubeId)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-opacity hover:opacity-90"
                        style={{ backgroundColor: 'var(--accent)' }}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Mở trực tiếp trên YouTube
                      </a>
                    )}
                    {onRetryLoadPlayer && (
                      <button
                        type="button"
                        onClick={onRetryLoadPlayer}
                        className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-white/25 bg-white/10 hover:bg-white/15 text-white inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Thử tải lại
                      </button>
                    )}
                    {currentSeg && onSpeakCurrentSegmentTts && (
                      <button
                        type="button"
                        onClick={onSpeakCurrentSegmentTts}
                        className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-emerald-400/40 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        Nghe bằng giọng đọc TTS
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {compactVideo && playerError && (
              <div
                role="alert"
                className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 border-b text-xs"
                style={{
                  backgroundColor: 'var(--red-soft)',
                  borderColor: 'var(--red-border)',
                  color: 'var(--red-text)',
                }}
              >
                <span className="font-medium flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  {playerError.title}
                </span>
                <div className="flex items-center gap-2">
                  {lesson.youtubeId && (
                    <a
                      href={getYouTubeWatchUrl(lesson.youtubeId)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline font-semibold inline-flex items-center gap-1"
                    >
                      Mở trên YouTube
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {onRetryLoadPlayer && (
                    <button
                      type="button"
                      onClick={onRetryLoadPlayer}
                      className="px-2 py-0.5 rounded-lg border font-semibold cursor-pointer"
                      style={{ borderColor: 'currentColor' }}
                    >
                      Thử tải lại
                    </button>
                  )}
                </div>
              </div>
            )}

            {compactVideo && (
              <div
                className="px-4 py-3 flex items-center justify-between gap-3 border-b"
                style={{ backgroundColor: 'var(--bg2)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    <Headphones className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{lesson.title}</p>
                    <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
                      Chế độ Audio tiết kiệm màn hình · Câu {segIndex + 1}/{lesson.segments.length}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-mono shrink-0" style={{ color: 'var(--accent-text)' }}>
                  {currentSeg ? `${formatTime(currentSeg.start)}–${formatTime(currentSeg.end)}` : ''}
                </span>
              </div>
            )}
          </>
        )}

        {/* Playback Control Strip */}
        <div className="p-3 sm:px-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onPrevSegment}
              disabled={segIndex === 0}
              className="w-9 h-9 rounded-xl border flex items-center justify-center disabled:opacity-35 cursor-pointer"
              style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
              aria-label="Câu trước"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onTogglePlayPause}
              className="h-9 px-3.5 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {isPlaying ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
              {isPlaying ? 'Tạm dừng' : 'Nghe câu này'}
            </button>

            <button
              type="button"
              onClick={onRewindTwoSeconds}
              className="h-9 px-2.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
              style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
              title="Tua lại 2 giây"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              -2s
            </button>

            <button
              type="button"
              onClick={onNextSegment}
              disabled={segIndex >= lesson.segments.length - 1}
              className="w-9 h-9 rounded-xl border flex items-center justify-center disabled:opacity-35 cursor-pointer"
              style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
              aria-label="Câu tiếp theo"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleAutoLoop}
              className="h-9 px-2.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
              style={{
                backgroundColor: autoLoop ? 'var(--accent-soft)' : 'transparent',
                borderColor: autoLoop ? 'var(--accent)' : 'var(--border)',
                color: autoLoop ? 'var(--accent)' : 'var(--text3)',
              }}
              title="Tự động lặp lại câu hiện tại"
            >
              <Repeat className="w-3.5 h-3.5" />
              Lặp
            </button>

            <button
              type="button"
              onClick={onToggleAutoAdvance}
              className="h-9 px-2.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
              style={{
                backgroundColor: autoAdvance ? 'var(--green-soft)' : 'transparent',
                borderColor: autoAdvance ? 'var(--green)' : 'var(--border)',
                color: autoAdvance ? 'var(--green)' : 'var(--text3)',
              }}
              title="Tự động chuyển sang câu tiếp theo sau khi gõ đúng"
            >
              <FastForward className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tự chuyển</span>
            </button>

            <button
              type="button"
              onClick={onCyclePlaybackRate}
              className="h-9 px-2.5 rounded-xl border text-xs font-semibold tabular-nums inline-flex items-center gap-1 cursor-pointer"
              style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
              title="Đổi tốc độ phát"
            >
              <Gauge className="w-3.5 h-3.5" />
              {playbackRate}x
            </button>
          </div>
        </div>
      </div>

      {/* Warning Banner when a saved lesson appears to contain broken/wrong-language YouTube ASR */}
      {suspectBrokenTranscript && !studioLoadBusy && (
        <div
          className="rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--accent)',
          }}
        >
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <AlertTriangle
              className="w-4 h-4 shrink-0 mt-0.5"
              style={{ color: 'var(--accent-text)' }}
            />
            <div className="text-xs leading-relaxed">
              <p className="font-semibold" style={{ color: 'var(--text)' }}>
                Phụ đề gốc YouTube của bài này có dấu hiệu bị lỗi nhận diện ngôn ngữ hoặc thiếu câu
              </p>
              <p style={{ color: 'var(--text2)' }}>
                Bấm nút bên cạnh để AI nghe trực tiếp âm thanh video và tạo lại toàn bộ phụ đề Anh – Việt chuẩn xác.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onTriggerAiTranscribe}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI nghe lại video ngay
          </button>
        </div>
      )}
    </>
  );
}
