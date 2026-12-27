import { VOCAB_STARTER_PACKS } from './starter-packs.ts';
import type { WordItem } from '../types/wordnest.ts';

export type ArcadeGameId =
  | 'wordle'
  | 'match_rush'
  | 'word_scramble'
  | 'boss_battle'
  | 'word_bomb'
  | 'air_combat';

export interface ArcadeGameMeta {
  id: ArcadeGameId;
  title: string;
  tagline: string;
  trendBadge: string;
  skillFocus: string;
  durationLabel: string;
  accentHex: string;
  softBg: string;
  minWords: number;
  singleWordOnly?: boolean;
}

export const ARCADE_GAMES_META: ArcadeGameMeta[] = [
  {
    id: 'wordle',
    title: 'Wordle Học Thuật',
    tagline: 'Đoán từ bí mật trong 6 lượt với gợi ý nghĩa Việt, màu ô chuẩn NYT Wordle & bàn phím đổi màu trực quan.',
    trendBadge: 'Hot Trend · #1',
    skillFocus: 'Chính tả & Tư duy suy luận',
    durationLabel: '2–3 phút / ván',
    accentHex: '#2E966C',
    softBg: 'rgba(46, 150, 108, 0.14)',
    minWords: 1,
    singleWordOnly: true,
  },
  {
    id: 'match_rush',
    title: 'Match Rush 60s',
    tagline: 'Nối cặp Anh – Việt tốc độ cao trong 60 giây. Chuỗi Combo x5 kích hoạt Fever Mode cộng thêm thời gian!',
    trendBadge: 'Quizlet · Duolingo Trend',
    skillFocus: 'Phản xạ nghĩa siêu tốc',
    durationLabel: '60 giây / ván',
    accentHex: '#D98A16',
    softBg: 'rgba(217, 138, 22, 0.15)',
    minWords: 5,
  },
  {
    id: 'word_scramble',
    title: 'Xếp Chữ Phá Đảo',
    tagline: 'Ghép các viên chữ bị xáo trộn theo nghĩa Việt, IPA và câu ví dụ đục lỗ — chuẩn phong cách Wordscapes.',
    trendBadge: 'Wordscapes Trend',
    skillFocus: 'Cấu tạo từ & Ngữ cảnh',
    durationLabel: '10 vòng / ván',
    accentHex: '#6678C9',
    softBg: 'rgba(102, 120, 201, 0.16)',
    minWords: 4,
    singleWordOnly: true,
  },
  {
    id: 'boss_battle',
    title: 'Đấu Trùm RPG',
    tagline: 'Chinh phục 5 tầng Boss từ vựng: tích Combo tung đòn Chí Mạng x2 và kích hoạt Tuyệt Chiêu khi đầy nộ 100%!',
    trendBadge: 'RPG Gamification',
    skillFocus: 'Ghi nhớ chủ động & Áp lực giờ',
    durationLabel: '5 Boss / chiến dịch',
    accentHex: '#D9534F',
    softBg: 'rgba(217, 83, 79, 0.15)',
    minWords: 4,
  },
  {
    id: 'word_bomb',
    title: 'Gỡ Bom Từ Vựng',
    tagline: 'Ngòi nổ đang cháy rút ngắn dần! Gỡ bom bằng cách gõ nhanh hoặc chọn chuẩn từ trước khi hết giây.',
    trendBadge: 'BombParty Trend',
    skillFocus: 'Tốc độ nhớ & Phản xạ gõ',
    durationLabel: 'Sinh tồn vô hạn',
    accentHex: '#C67A1E',
    softBg: 'rgba(198, 122, 30, 0.16)',
    minWords: 4,
    singleWordOnly: true,
  },
  {
    id: 'air_combat',
    title: 'Không Chiến 2.0',
    tagline: 'Phi thuyền 60fps bắn hạ làn sóng từ vựng bằng gõ phím tốc độ WPM hoặc chạm bắn trực tiếp.',
    trendBadge: 'Arcade 60fps',
    skillFocus: 'Tốc độ gõ WPM & Tập trung',
    durationLabel: 'Wave vô hạn',
    accentHex: '#25968B',
    softBg: 'rgba(37, 150, 139, 0.16)',
    minWords: 4,
  },
];

/**
 * Built-in 60-word curated TOEIC / IELTS / Daily fallback pool so learners with 0 personal words
 * (or tiny folders) can jump straight into all 6 games immediately and save new words on the fly.
 */
export const CURATED_ARCADE_WORDS: WordItem[] = VOCAB_STARTER_PACKS.flatMap((pack) =>
  pack.words.map((w, idx) => ({
    id: `arcade_${pack.id}_${idx}`,
    word: w.word,
    phonetic: w.phonetic,
    meaning: w.meaning,
    example: w.example,
    type: w.type,
    category: pack.category,
    level: w.level,
    mastery: 0,
    known: 0,
    seen: 0,
    folderIds: [],
    addedAt: '2026-01-01',
  }))
);

export function isSingleAlphaWord(raw: string, minLen = 4, maxLen = 9): boolean {
  const clean = raw.trim().toLowerCase();
  return clean.length >= minLen && clean.length <= maxLen && /^[a-z]+$/.test(clean);
}

// ── 1. Exact NYT Wordle Evaluation (handles duplicate letters accurately) ───

export type WordleCellState = 'correct' | 'present' | 'absent' | 'empty';

export function evaluateWordleGuess(guessRaw: string, targetRaw: string): WordleCellState[] {
  const guess = guessRaw.trim().toLowerCase();
  const target = targetRaw.trim().toLowerCase();
  const len = target.length;
  const result: WordleCellState[] = Array(len).fill('absent');
  const remaining: Record<string, number> = {};

  // Pass 1: exact green matches
  for (let i = 0; i < len; i++) {
    if (guess[i] === target[i]) {
      result[i] = 'correct';
    } else {
      const ch = target[i];
      remaining[ch] = (remaining[ch] || 0) + 1;
    }
  }

  // Pass 2: yellow present matches limited by remaining counts
  for (let i = 0; i < len; i++) {
    if (result[i] === 'correct') continue;
    const ch = guess[i];
    if (ch && (remaining[ch] || 0) > 0) {
      result[i] = 'present';
      remaining[ch] -= 1;
    }
  }

  return result;
}

// ── 2. Scramble Helper (guaranteed never equal to original word) ────────────

export function scrambleWordLetters(wordRaw: string, seed = 1): string[] {
  const letters = wordRaw.trim().toUpperCase().split('');
  if (letters.length <= 1) return letters;

  const out = [...letters];
  let s = Math.max(1, Math.floor(seed));
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }

  // Ensure scrambled order differs from original when word has >= 2 distinct characters
  const allSame = letters.every((ch) => ch === letters[0]);
  if (!allSame && out.join('') === letters.join('')) {
    const firstDiff = out.findIndex((ch) => ch !== out[0]);
    if (firstDiff > 0) {
      [out[0], out[firstDiff]] = [out[firstDiff], out[0]];
    }
  }
  return out;
}

// ── 3. Word Bomb Mask Helper ────────────────────────────────────────────────

export function buildWordBombMask(wordRaw: string, revealLast = true): string {
  const clean = wordRaw.trim();
  if (clean.length <= 2) return clean[0] + '_'.repeat(Math.max(0, clean.length - 1));
  return clean
    .split('')
    .map((ch, idx) => {
      if (ch === ' ' || ch === '-') return ch;
      if (idx === 0) return ch.toUpperCase();
      if (revealLast && idx === clean.length - 1 && clean.length >= 5) return ch.toLowerCase();
      return '_';
    })
    .join(' ');
}

// ── 4. Smart Distractor Selector ────────────────────────────────────────────

export function pickDistractorWords(
  target: WordItem,
  pool: WordItem[],
  count = 3
): WordItem[] {
  const targetNorm = target.word.trim().toLowerCase();
  const targetMeaningNorm = target.meaning.trim().toLowerCase();
  const seenWords = new Set<string>([targetNorm]);
  const seenMeanings = new Set<string>(targetMeaningNorm ? [targetMeaningNorm] : []);
  const candidates: WordItem[] = [];

  for (const w of [...pool, ...CURATED_ARCADE_WORDS]) {
    const norm = w.word.trim().toLowerCase();
    const meaningNorm = w.meaning.trim().toLowerCase();
    if (!norm || !meaningNorm || seenWords.has(norm) || seenMeanings.has(meaningNorm)) continue;
    seenWords.add(norm);
    seenMeanings.add(meaningNorm);
    candidates.push(w);
  }

  // Prefer same part-of-speech for sharper, more educational distractors
  const sameType = candidates.filter((c) => c.type === target.type);
  const others = candidates.filter((c) => c.type !== target.type);

  const shuffle = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  return [...shuffle(sameType), ...shuffle(others)].slice(0, count);
}

// ── 5. Per-Game Local High Score Board ──────────────────────────────────────

export interface ArcadeGameRecord {
  bestScore: number;
  bestStreak: number;
  gamesPlayed: number;
  lastPlayedAt?: string;
}

export type ArcadeScoreBoard = Partial<Record<ArcadeGameId, ArcadeGameRecord>>;

export const ARCADE_SCORE_STORAGE_KEY = 'wordnest-arcade-scores-v1';
const SIDECAR_DATA_CHANGED_EVENT = 'wordnest:sidecar-data-changed';

function notifyArcadeSidecarChanged(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(
        new CustomEvent(SIDECAR_DATA_CHANGED_EVENT, { detail: { source: 'vocab-arcade' } })
      );
    } catch {
      // Ignore in non-DOM environments
    }
  }
}

export function loadArcadeScoreBoard(): ArcadeScoreBoard {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(ARCADE_SCORE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as ArcadeScoreBoard;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function recordArcadeScore(
  gameId: ArcadeGameId,
  score: number,
  streak = 0
): ArcadeScoreBoard {
  const board = loadArcadeScoreBoard();
  const prev = board[gameId] || { bestScore: 0, bestStreak: 0, gamesPlayed: 0 };
  const next: ArcadeScoreBoard = {
    ...board,
    [gameId]: {
      bestScore: Math.max(prev.bestScore, Math.max(0, Math.round(score))),
      bestStreak: Math.max(prev.bestStreak, Math.max(0, Math.round(streak))),
      gamesPlayed: prev.gamesPlayed + 1,
      lastPlayedAt: new Date().toISOString(),
    },
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ARCADE_SCORE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    notifyArcadeSidecarChanged();
  }
  return next;
}

export function maskWordInExample(example: string, word: string): string {
  if (!example.trim() || !word.trim()) return '';
  const escaped = word.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return example.replace(new RegExp(`\\b${escaped}[a-z]*\\b`, 'gi'), '________');
}

// ── 6. 3-Star Mastery Rating, Arcade XP/Rank & Daily Quests ─────────────────

const STAR_THRESHOLDS: Record<ArcadeGameId, [number, number, number]> = {
  wordle: [120, 350, 700],
  match_rush: [160, 420, 850],
  word_scramble: [250, 600, 1000],
  boss_battle: [200, 650, 1350],
  word_bomb: [150, 450, 900],
  air_combat: [120, 360, 750],
};

export function computeGameStars(gameId: ArcadeGameId, score: number): 0 | 1 | 2 | 3 {
  const [s1, s2, s3] = STAR_THRESHOLDS[gameId] || [150, 450, 900];
  if (score >= s3) return 3;
  if (score >= s2) return 2;
  if (score >= s1) return 1;
  return 0;
}

export function computeSessionXp(score: number, bestStreak: number): number {
  if (score <= 0) return 10;
  return Math.min(250, Math.max(15, Math.round(score / 8) + bestStreak * 4));
}

export interface ArcadeDailyQuests {
  date: string; // YYYY-MM-DD
  gamesPlayed: number;
  maxCombo: number;
  correctWords: number;
  claimedIds: string[];
}

export interface ArcadeProfile {
  xp: number;
  coins: number;
  daily: ArcadeDailyQuests;
}

export interface ArcadeRankInfo {
  level: number;
  title: string;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
}

export const ARCADE_PROFILE_KEY = 'wordnest-arcade-profile-v1';

export function clearArcadeStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(ARCADE_PROFILE_KEY);
    window.localStorage.removeItem(ARCADE_SCORE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

function todayDateKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function createEmptyDaily(date = todayDateKey()): ArcadeDailyQuests {
  return { date, gamesPlayed: 0, maxCombo: 0, correctWords: 0, claimedIds: [] };
}

export function loadArcadeProfile(): ArcadeProfile {
  const today = todayDateKey();
  if (typeof window === 'undefined') {
    return { xp: 0, coins: 0, daily: createEmptyDaily(today) };
  }
  try {
    const raw = window.localStorage.getItem(ARCADE_PROFILE_KEY);
    if (!raw) return { xp: 0, coins: 0, daily: createEmptyDaily(today) };
    const parsed = JSON.parse(raw) as Partial<ArcadeProfile>;
    const daily =
      parsed.daily && parsed.daily.date === today
        ? {
            date: today,
            gamesPlayed: Number(parsed.daily.gamesPlayed) || 0,
            maxCombo: Number(parsed.daily.maxCombo) || 0,
            correctWords: Number(parsed.daily.correctWords) || 0,
            claimedIds: Array.isArray(parsed.daily.claimedIds) ? parsed.daily.claimedIds : [],
          }
        : createEmptyDaily(today);
    return {
      xp: Math.max(0, Number(parsed.xp) || 0),
      coins: Math.max(0, Number(parsed.coins) || 0),
      daily,
    };
  } catch {
    return { xp: 0, coins: 0, daily: createEmptyDaily(today) };
  }
}

function saveArcadeProfile(profile: ArcadeProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ARCADE_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
  notifyArcadeSidecarChanged();
}

export interface DailyQuestItem {
  id: string;
  label: string;
  current: number;
  target: number;
  rewardXp: number;
  done: boolean;
}

export function getDailyQuestItems(daily: ArcadeDailyQuests): DailyQuestItem[] {
  return [
    {
      id: 'q_play2',
      label: 'Chơi 2 ván bất kỳ',
      current: Math.min(2, daily.gamesPlayed),
      target: 2,
      rewardXp: 40,
      done: daily.gamesPlayed >= 2,
    },
    {
      id: 'q_combo5',
      label: 'Đạt chuỗi Combo x5',
      current: Math.min(5, daily.maxCombo),
      target: 5,
      rewardXp: 50,
      done: daily.maxCombo >= 5,
    },
    {
      id: 'q_words15',
      label: 'Ghi nhớ đúng 15 từ',
      current: Math.min(15, daily.correctWords),
      target: 15,
      rewardXp: 60,
      done: daily.correctWords >= 15,
    },
  ];
}

export function recordArcadeWordHit(correct: boolean): ArcadeProfile {
  const profile = loadArcadeProfile();
  if (correct) {
    profile.daily.correctWords += 1;
    profile.xp += 3;
    profile.coins += 1;
    const quests = getDailyQuestItems(profile.daily);
    for (const q of quests) {
      if (q.done && !profile.daily.claimedIds.includes(q.id)) {
        profile.daily.claimedIds.push(q.id);
        profile.xp += q.rewardXp;
        profile.coins += Math.round(q.rewardXp / 2);
      }
    }
    saveArcadeProfile(profile);
  }
  return profile;
}

export function recordArcadeSessionProgress(
  score: number,
  bestStreak: number
): { profile: ArcadeProfile; xpEarned: number; newlyCompletedQuests: DailyQuestItem[] } {
  const profile = loadArcadeProfile();
  const xpEarned = computeSessionXp(score, bestStreak);
  profile.xp += xpEarned;
  profile.coins += Math.max(5, Math.round(xpEarned / 2));
  profile.daily.gamesPlayed += 1;
  profile.daily.maxCombo = Math.max(profile.daily.maxCombo, bestStreak);

  const newlyCompletedQuests: DailyQuestItem[] = [];
  for (const q of getDailyQuestItems(profile.daily)) {
    if (q.done && !profile.daily.claimedIds.includes(q.id)) {
      profile.daily.claimedIds.push(q.id);
      profile.xp += q.rewardXp;
      profile.coins += Math.round(q.rewardXp / 2);
      newlyCompletedQuests.push(q);
    }
  }
  saveArcadeProfile(profile);
  return { profile, xpEarned, newlyCompletedQuests };
}

const RANK_TITLES = [
  'Cú Tập Sự',
  'Cú Thám Hiểm',
  'Cú Săn Từ',
  'Hiệp Sĩ Ngôn Ngữ',
  'Học Giả Đấu Trường',
  'Cao Thủ Từ Vựng',
  'Huyền Thoại WordNest',
];

export function computeArcadeRank(xp: number): ArcadeRankInfo {
  const safeXp = Math.max(0, Math.floor(xp));
  const XP_PER_LEVEL = 180;
  const level = Math.floor(safeXp / XP_PER_LEVEL) + 1;
  const currentLevelXp = safeXp % XP_PER_LEVEL;
  const titleIdx = Math.min(RANK_TITLES.length - 1, Math.floor((level - 1) / 2));
  return {
    level,
    title: RANK_TITLES[titleIdx],
    currentLevelXp,
    nextLevelXp: XP_PER_LEVEL,
    progressPct: Math.min(100, Math.round((currentLevelXp / XP_PER_LEVEL) * 100)),
  };
}
