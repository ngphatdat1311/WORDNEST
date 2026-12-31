import type { NavTab } from '../types/wordnest.ts';

export type NavGroupKey = 'study' | 'skills' | 'connect' | 'personal';
export type MobileNavSlot = 'primary' | 'more';
export type CanvasWidthPreset = 'narrow' | 'standard' | 'wide' | 'full_bleed';
export type FeatureTier = 'core' | 'contextual' | 'advanced';

export interface NavGroupMeta {
  key: NavGroupKey;
  label: string;
  description: string;
}

export interface LearnerNavEntry {
  /** Primary NavTab target triggered on click */
  id: NavTab;
  /** Stable DOM test id (kept backward-compatible across E2E & unit tests) */
  testId: string;
  /** Display label in Desktop sidebar & Mobile More sheet */
  label: string;
  /** Concise label for Mobile bottom bar / active More tab indicator */
  shortLabel: string;
  /** Plain-Vietnamese helper subtitle */
  subtitle: string;
  /** Semantic icon key mapped by AppShellNavigation */
  iconKey: 'home' | 'journey' | 'exam' | 'vocab' | 'dictation' | 'messages' | 'progress';
  /** Stable navigation group */
  group: NavGroupKey;
  /** Mobile bottom navigation placement: 'primary' (max 4 + Thêm = 5) or 'more' */
  mobileSlot: MobileNavSlot;
  /** Standard canvas width preset consumed by AppShell */
  canvasWidth: CanvasWidthPreset;
  /** Feature classification for long-term extension governance */
  tier: FeatureTier;
  /** All NavTabs that highlight this workspace as active */
  matchTabs: readonly NavTab[];
}

export const NAV_GROUPS: readonly NavGroupMeta[] = [
  {
    key: 'study',
    label: 'Học tập',
    description: 'Bàn học hằng ngày, Hành trình 6 chặng và Kho đề TOEIC',
  },
  {
    key: 'skills',
    label: 'Luyện kỹ năng',
    description: 'Từ vựng và Nghe chép bổ trợ trực tiếp cho hành trình & đề thi',
  },
  {
    key: 'connect',
    label: 'Kết nối',
    description: 'Tin nhắn hỗ trợ, lớp học và trao đổi bạn học',
  },
  {
    key: 'personal',
    label: 'Cá nhân',
    description: 'Kết quả học tập, hồ sơ và cài đặt tài khoản',
  },
] as const;

export const VOCAB_HUB_MATCH_TABS: readonly NavTab[] = [
  'flashcard',
  'wordlist',
  'quiz',
  'spelling',
  'game',
  'add',
] as const;

/**
 * Single Source of Truth for WordNest learner navigation.
 *
 * Extension rule:
 * - Mobile bottom bar stays strictly capped at 4 primary tabs + 1 "Thêm" tab (5 slots total).
 * - New modules MUST join an existing group (`study | skills | connect | personal`)
 *   and default to `mobileSlot: 'more'` or live contextually inside an existing workspace.
 */
export const LEARNER_NAV_REGISTRY: readonly LearnerNavEntry[] = [
  {
    id: 'home',
    testId: 'nav-home',
    label: 'Hôm nay',
    shortLabel: 'Hôm nay',
    subtitle: 'Bước học tiếp theo',
    iconKey: 'home',
    group: 'study',
    mobileSlot: 'primary',
    canvasWidth: 'standard',
    tier: 'core',
    matchTabs: ['home', 'admin'],
  },
  {
    id: 'journey',
    testId: 'nav-journey',
    label: 'Hành trình',
    shortLabel: 'Hành trình',
    subtitle: 'Lộ trình 6 chặng',
    iconKey: 'journey',
    group: 'study',
    mobileSlot: 'primary',
    canvasWidth: 'standard',
    tier: 'core',
    matchTabs: ['journey'],
  },
  {
    id: 'exam',
    testId: 'nav-exam',
    label: 'Luyện đề',
    shortLabel: 'Luyện đề',
    subtitle: 'Đề TOEIC chuẩn & Luyện từng phần',
    iconKey: 'exam',
    group: 'study',
    mobileSlot: 'primary',
    canvasWidth: 'wide',
    tier: 'core',
    matchTabs: ['exam'],
  },
  {
    id: 'flashcard',
    testId: 'nav-vocab',
    label: 'Từ vựng',
    shortLabel: 'Từ vựng',
    subtitle: 'Ôn thẻ · Chủ đề · Trò chơi',
    iconKey: 'vocab',
    group: 'skills',
    mobileSlot: 'primary',
    canvasWidth: 'wide',
    tier: 'core',
    matchTabs: VOCAB_HUB_MATCH_TABS,
  },
  {
    id: 'dictation',
    testId: 'nav-dictation',
    label: 'Nghe chép',
    shortLabel: 'Nghe chép',
    subtitle: 'Nghe chép & nói nhại',
    iconKey: 'dictation',
    group: 'skills',
    mobileSlot: 'more',
    canvasWidth: 'wide',
    tier: 'core',
    matchTabs: ['dictation'],
  },
  {
    id: 'messages',
    testId: 'nav-messages',
    label: 'Tin nhắn',
    shortLabel: 'Tin nhắn',
    subtitle: 'Trao đổi với hỗ trợ, giáo viên & bạn học',
    iconKey: 'messages',
    group: 'connect',
    mobileSlot: 'more',
    canvasWidth: 'full_bleed',
    tier: 'core',
    matchTabs: ['messages'],
  },
  {
    id: 'progress',
    testId: 'nav-progress',
    label: 'Kết quả học',
    shortLabel: 'Kết quả',
    subtitle: 'Tiến độ & lịch theo tuần',
    iconKey: 'progress',
    group: 'personal',
    mobileSlot: 'more',
    canvasWidth: 'wide',
    tier: 'core',
    matchTabs: ['progress'],
  },
] as const;

export const MAX_MOBILE_PRIMARY_TABS = 4;

export function isNavEntryActive(entry: LearnerNavEntry, activeTab: NavTab): boolean {
  return entry.matchTabs.includes(activeTab);
}

export function getNavEntriesByGroup(group: NavGroupKey): LearnerNavEntry[] {
  return LEARNER_NAV_REGISTRY.filter((entry) => entry.group === group);
}

export function getMobilePrimaryNavEntries(): LearnerNavEntry[] {
  return LEARNER_NAV_REGISTRY.filter((entry) => entry.mobileSlot === 'primary').slice(
    0,
    MAX_MOBILE_PRIMARY_TABS
  );
}

export function getMobileMoreNavEntriesByGroup(group: NavGroupKey): LearnerNavEntry[] {
  return LEARNER_NAV_REGISTRY.filter(
    (entry) => entry.mobileSlot === 'more' && entry.group === group
  );
}

export function isMobileMoreTabActive(activeTab: NavTab): boolean {
  return LEARNER_NAV_REGISTRY.some(
    (entry) => entry.mobileSlot === 'more' && isNavEntryActive(entry, activeTab)
  );
}

export function getMobileMoreActiveLabel(activeTab: NavTab): string {
  const matched = LEARNER_NAV_REGISTRY.find(
    (entry) => entry.mobileSlot === 'more' && isNavEntryActive(entry, activeTab)
  );
  return matched ? matched.shortLabel : 'Thêm';
}

export function resolveCanvasWidthPreset(activeTab: NavTab): CanvasWidthPreset {
  const matched = LEARNER_NAV_REGISTRY.find((entry) => isNavEntryActive(entry, activeTab));
  return matched ? matched.canvasWidth : 'standard';
}

export function resolveCanvasContainerClass(activeTab: NavTab): string {
  const preset = resolveCanvasWidthPreset(activeTab);
  if (preset === 'full_bleed') {
    return 'w-full px-0 sm:px-4 lg:px-5 py-0 sm:py-4 lg:py-5';
  }
  const widthClass =
    preset === 'wide'
      ? 'max-w-6xl 2xl:max-w-[1380px]'
      : preset === 'narrow'
        ? 'max-w-5xl'
        : 'max-w-6xl xl:max-w-[1240px]';
  return `mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 ${widthClass}`;
}
