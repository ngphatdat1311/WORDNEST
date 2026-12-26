export type GuidedTourId = 'home' | 'vocab' | 'exam' | 'dictation';

export function resolveTourIdForTab(tab: string): GuidedTourId {
  if (tab === 'exam') return 'exam';
  if (tab === 'dictation') return 'dictation';
  if (
    tab === 'flashcard' ||
    tab === 'wordlist' ||
    tab === 'quiz' ||
    tab === 'spelling' ||
    tab === 'game' ||
    tab === 'add'
  ) {
    return 'vocab';
  }
  return 'home';
}
