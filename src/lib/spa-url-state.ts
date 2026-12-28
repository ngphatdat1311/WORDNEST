import type { NavTab } from '@/types/wordnest';

export type ExamShelfMode = 'library' | 'builder' | 'history' | 'roadmap';
export type ExamUrlMode = 'tutor' | 'mock';
export type VocabUrlSection = 'decks' | null;

export interface SpaUrlState {
  tab: NavTab;
  wasAdminBlocked: boolean;
  lessonId: string | null;
  examShelf: ExamShelfMode;
  examPaperId: string | null;
  examMode: ExamUrlMode;
  vocabSection: VocabUrlSection;
}

export interface BuildSpaUrlPatch {
  tab?: NavTab;
  lessonId?: string | null;
  examShelf?: ExamShelfMode;
  examPaperId?: string | null;
  examMode?: ExamUrlMode;
  vocabSection?: VocabUrlSection;
  allowAdmin?: boolean;
}

export const VALID_NAV_TABS: readonly NavTab[] = [
  'home',
  'journey',
  'dictation',
  'exam',
  'flashcard',
  'quiz',
  'spelling',
  'game',
  'wordlist',
  'add',
  'progress',
  'messages',
  'admin',
] as const;

export const VOCAB_NAV_TABS: readonly NavTab[] = [
  'flashcard',
  'wordlist',
  'quiz',
  'spelling',
  'game',
  'add',
] as const;

export function isValidNavTab(value: string | null | undefined): value is NavTab {
  return Boolean(value && (VALID_NAV_TABS as readonly string[]).includes(value));
}

export function isVocabNavTab(tab: NavTab): boolean {
  return (VOCAB_NAV_TABS as readonly string[]).includes(tab);
}

/**
 * Resolves a raw `tab` query parameter into a valid `NavTab`.
 * Maps `vocab` alias to `flashcard` and blocks `admin` unless `allowAdmin` is explicitly true.
 */
export function sanitizeNavTab(
  rawTab: string | null | undefined,
  options?: { allowAdmin?: boolean }
): { tab: NavTab; wasAdminBlocked: boolean } {
  const normalized = (rawTab || '').trim().toLowerCase();
  if (!normalized) {
    return { tab: 'home', wasAdminBlocked: false };
  }
  if (normalized === 'vocab') {
    return { tab: 'flashcard', wasAdminBlocked: false };
  }
  if (normalized === 'admin') {
    if (options?.allowAdmin) {
      return { tab: 'admin', wasAdminBlocked: false };
    }
    return { tab: 'home', wasAdminBlocked: true };
  }
  if (isValidNavTab(normalized)) {
    return { tab: normalized, wasAdminBlocked: false };
  }
  return { tab: 'home', wasAdminBlocked: false };
}

export function parseExamShelfParam(raw: string | null | undefined): ExamShelfMode {
  const normalized = (raw || '').trim().toLowerCase();
  if (normalized === 'builder' || normalized === 'history' || normalized === 'roadmap') {
    return normalized;
  }
  if (normalized === 'catalog' || normalized === 'library') {
    return 'library';
  }
  return 'library';
}

export function parseExamModeParam(raw: string | null | undefined): ExamUrlMode {
  const normalized = (raw || '').trim().toLowerCase();
  if (normalized === 'mock') return 'mock';
  return 'tutor';
}

export function formatExamModeParam(mode: ExamUrlMode): 'mock' | 'practice' {
  return mode === 'mock' ? 'mock' : 'practice';
}

export function parseVocabSectionParam(raw: string | null | undefined): VocabUrlSection {
  const normalized = (raw || '').trim().toLowerCase();
  return normalized === 'decks' ? 'decks' : null;
}

export function parseSpaUrlState(
  search: string | URLSearchParams,
  options?: { allowAdmin?: boolean }
): SpaUrlState {
  const params = typeof search === 'string' ? new URLSearchParams(search) : search;
  const { tab, wasAdminBlocked } = sanitizeNavTab(params.get('tab'), options);
  const lessonId = tab === 'dictation' ? params.get('lesson')?.trim() || null : null;
  const examShelf = tab === 'exam' ? parseExamShelfParam(params.get('shelf')) : 'library';
  const examPaperId = tab === 'exam' ? params.get('paper')?.trim() || null : null;
  const examMode = tab === 'exam' ? parseExamModeParam(params.get('mode')) : 'tutor';
  const vocabSection = isVocabNavTab(tab)
    ? parseVocabSectionParam(params.get('section') || params.get('sub'))
    : null;

  return {
    tab,
    wasAdminBlocked,
    lessonId,
    examShelf,
    examPaperId,
    examMode,
    vocabSection,
  };
}

/**
 * Builds the next SPA URL while preserving unrelated query parameters (e.g. utm_*, ref)
 * and cleaning stale tab-specific parameters when switching contexts.
 */
export function buildSpaUrl(
  pathname: string,
  currentSearch: string | URLSearchParams,
  patch: BuildSpaUrlPatch
): string {
  const params =
    typeof currentSearch === 'string'
      ? new URLSearchParams(currentSearch)
      : new URLSearchParams(currentSearch.toString());

  const prevTab = sanitizeNavTab(params.get('tab'), { allowAdmin: patch.allowAdmin }).tab;
  const nextTab =
    patch.tab !== undefined
      ? sanitizeNavTab(patch.tab, { allowAdmin: patch.allowAdmin }).tab
      : prevTab;

  if (nextTab === 'home') {
    params.delete('tab');
  } else {
    params.set('tab', nextTab);
  }

  // Dictation params
  if (nextTab !== 'dictation') {
    params.delete('lesson');
  } else if (patch.lessonId !== undefined) {
    if (patch.lessonId) params.set('lesson', patch.lessonId);
    else params.delete('lesson');
  }

  // Exam params
  if (nextTab !== 'exam') {
    params.delete('shelf');
    params.delete('paper');
    params.delete('mode');
  } else {
    if (patch.examShelf !== undefined) {
      if (patch.examShelf === 'library') {
        params.delete('shelf');
      } else {
        params.set('shelf', patch.examShelf);
      }
    }
    if (patch.examPaperId !== undefined) {
      if (patch.examPaperId) {
        params.set('paper', patch.examPaperId);
        const resolvedMode = patch.examMode ?? parseExamModeParam(params.get('mode'));
        params.set('mode', formatExamModeParam(resolvedMode));
      } else {
        params.delete('paper');
        params.delete('mode');
      }
    } else if (patch.examMode !== undefined && params.get('paper')) {
      params.set('mode', formatExamModeParam(patch.examMode));
    }
  }

  // Vocab params
  if (!isVocabNavTab(nextTab)) {
    params.delete('section');
    params.delete('sub');
  } else if (patch.vocabSection !== undefined) {
    params.delete('sub');
    if (patch.vocabSection === 'decks') {
      params.set('section', 'decks');
    } else {
      params.delete('section');
    }
  } else if (patch.tab !== undefined && nextTab !== prevTab) {
    // Switching directly to a different vocab sub-tab exits the decks section
    params.delete('section');
    params.delete('sub');
  }

  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

/**
 * Safely updates browser history without creating duplicate pushState entries.
 * Returns true if the URL actually changed.
 */
export function syncBrowserUrl(
  patch: BuildSpaUrlPatch,
  options?: { replace?: boolean; state?: Record<string, unknown> }
): boolean {
  if (typeof window === 'undefined') return false;
  const currentUrl = `${window.location.pathname}${window.location.search}`;
  const nextUrl = buildSpaUrl(window.location.pathname, window.location.search, patch);
  const existingState =
    typeof window.history.state === 'object' && window.history.state !== null
      ? (window.history.state as Record<string, unknown>)
      : {};
  const nextState = options?.state ? { ...existingState, ...options.state } : existingState;

  if (nextUrl === currentUrl) {
    if (options?.replace || options?.state) {
      window.history.replaceState(nextState, '', nextUrl);
    }
    return false;
  }

  if (options?.replace) {
    window.history.replaceState(nextState, '', nextUrl);
  } else {
    window.history.pushState(nextState, '', nextUrl);
  }
  return true;
}
