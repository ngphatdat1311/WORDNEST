'use client';

import React from 'react';
import { TranscriptOutlineDrawer } from '../TranscriptOutlineDrawer';
import type { DictationTranscriptDrawerProps } from './dictation-studio-types';

export function DictationTranscriptDrawer({
  segments,
  activePart,
  partSize,
  segIndex,
  completedIds,
  progressPct,
  open,
  onClose,
  onSelectSegment,
}: DictationTranscriptDrawerProps) {
  return (
    <TranscriptOutlineDrawer
      segments={segments}
      activePart={activePart}
      partSize={partSize}
      segIndex={segIndex}
      completedIds={completedIds}
      progressPct={progressPct}
      open={open}
      onClose={onClose}
      onSelectSegment={onSelectSegment}
    />
  );
}
