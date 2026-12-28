import type { AiExamTargetLevel } from '../types/exam.ts';
import type {
  JourneyNodeKey,
  JourneyProgressState,
  JourneyStageRecord,
  PlacementProfile,
  StudyGoalTrack,
} from '../types/wordnest.ts';
import type {
  CustomQuestionFormat,
  GrammarPatternId,
  VocabTopicId,
} from './custom-question-bank-meta.ts';
import type { BuilderPracticePreset } from './knowledge-links.ts';

export interface JourneyMicroLessonPoint {
  title: string;
  formula: string;
  trapVi: string;
}

export interface JourneyBossConfig {
  bossNameVi: string;
  bossTitleVi: string;
  questionCount: number; // Always <= FREE_CUSTOM_BUILDER_MAX_QUESTIONS (15) so all learners can play
  passPercent: number; // 70%
  levelFilter: AiExamTargetLevel;
  topics: VocabTopicId[];
  grammars: GrammarPatternId[];
  formatFilter: 'all' | CustomQuestionFormat;
  seedBase: number;
}

export interface GameJourneyStage {
  id: string;
  order: number;
  shortName: string;
  title: string;
  goalSummaryVi: string;
  /** Which of the 4 REAL TOEIC exam levels this stage prepares for */
  targetExamLevel: AiExamTargetLevel;
  targetExamRoleVi: string;
  /** Real standard TOEIC exam ID from AI_GENERATED_EXAM_SPECS */
  standardExamId: string;
  standardExamLabel: string;
  /** Real curated vocab deck ID from ALL_VOCAB_DECKS */
  vocabDeckId: string;
  vocabDeckLabel: string;
  /** Real pure-audio TOEIC dictation lesson ID from TOEIC_AUDIO_DICTATION_LESSONS */
  dictationLessonId: string;
  dictationLessonLabel: string;
  /** Short verified grammar/trap points extracted from CUSTOM_QUESTION_BANK */
  lessonPoints: readonly JourneyMicroLessonPoint[];
  /** Pre-filled contextual practice preset for Node 3 */
  practicePreset: BuilderPracticePreset;
  /** End-of-stage Boss Challenge config (10 real questions via /api/custom-exam/assemble) */
  boss: JourneyBossConfig;
  xpReward: number;
}

export const BOSS_PASS_PERCENT = 70;
export const BOSS_STAR_UPGRADE_XP = 20;
export const JOURNEY_NODE_XP: Readonly<Record<Exclude<JourneyNodeKey, 'boss'>, number>> = {
  lesson: 20,
  listening: 20,
  practice: 30,
};

export type JourneyStageAccessStatus = 'cleared' | 'unlocked' | 'skipped_entry' | 'locked';

export const JOURNEY_STAGE_STATUS_LABELS_VI: Readonly<Record<JourneyStageAccessStatus, string>> = {
  cleared: 'Đã vượt',
  unlocked: 'Đã mở',
  skipped_entry: 'Chưa học',
  locked: 'Đã khóa',
};

/**
 * 6 progressive Game Journey Stages mapped cleanly onto the 4 REAL TOEIC exam levels:
 * - Stages 1 & 2 -> Level 450–550
 * - Stages 3 & 4 -> Level 600–700
 * - Stage 5      -> Level 750–850
 * - Stage 6      -> Level 850–990
 */
export const GAME_JOURNEY_STAGES: readonly GameJourneyStage[] = [
  {
    id: 'stage-1-office-basics',
    order: 1,
    shortName: 'Chặng 1',
    title: 'Khởi Động Văn Phòng & Thì Cơ Bản',
    goalSummaryVi: 'Nắm 50 từ công sở cốt lõi, các thì động từ hay ra ở Part 5 và nghe thông báo lịch họp.',
    targetExamLevel: '450-550',
    targetExamRoleVi: 'Chuẩn bị nền cho Đề chuẩn 450–550',
    standardExamId: 'toeic-ai-450-t1-lc',
    standardExamLabel: 'Đề chuẩn TOEIC 450–550 · Bộ 1 (Nghe)',
    vocabDeckId: 'toeic-01-level-450',
    vocabDeckLabel: 'TOEIC Nền Tảng (450–550)',
    dictationLessonId: 'toeic-office-01-schedule',
    dictationLessonLabel: 'Dời lịch họp dự án quý 3 (Giọng Mỹ · 23s)',
    lessonPoints: [
      {
        title: 'Hiện tại hoàn thành với Since / Ever since',
        formula: 'S + have/has + V3 + since / ever since + mốc quá khứ',
        trapVi: 'Thấy "last spring" cuối câu hay vội chọn Quá khứ đơn mà bỏ sót cụm "ever since" phía trước.',
      },
      {
        title: 'Tương lai hoàn thành với By / By the time',
        formula: 'By the time + S + V(hiện tại), S + will have + V3',
        trapVi: 'Thấy vế đầu chia hiện tại đơn nên dễ chọn hiện tại cho vế sau, quên mất mốc "by the time".',
      },
    ],
    practicePreset: {
      reasonLabelVi: 'Bài luyện Chặng 1 · Từ vựng văn phòng & Các thì động từ',
      mode: 'market',
      topics: ['office_hr', 'dining_food'],
      grammars: ['tenses'],
      levelFilter: '450-550',
      formatFilter: 'part5',
      questionCount: 10,
      journeyStageId: 'stage-1-office-basics',
    },
    boss: {
      bossNameVi: 'Boss Chặng 1 · Thử Thách Thời Gian Văn Phòng',
      bossTitleVi: '10 câu Thì động từ & Ngữ cảnh cơ bản (450–550)',
      questionCount: 10,
      passPercent: BOSS_PASS_PERCENT,
      levelFilter: '450-550',
      topics: ['office_hr', 'dining_food', 'health_service', 'travel_hotel'],
      grammars: ['tenses'],
      formatFilter: 'part5',
      seedBase: 10101,
    },
    xpReward: 100,
  },
  {
    id: 'stage-2-word-form',
    order: 2,
    shortName: 'Chặng 2',
    title: 'Phá Bẫy Từ Loại & Nghe Công Tác',
    goalSummaryVi: 'Nhận diện nhanh Danh · Động · Tính · Trạng trong 10 giây và nghe thông báo đổi cổng bay.',
    targetExamLevel: '450-550',
    targetExamRoleVi: 'Chốt mốc sẵn sàng thi Đề chuẩn 450–550',
    standardExamId: 'toeic-ai-450-t1-rc',
    standardExamLabel: 'Đề chuẩn TOEIC 450–550 · Bộ 1 (Đọc)',
    vocabDeckId: 'toeic-05-office-admin',
    vocabDeckLabel: 'Văn Phòng & Hành Chính Nội Bộ',
    dictationLessonId: 'toeic-office-02-flight-gate',
    dictationLessonLabel: 'Thông báo đổi cổng bay công tác (Giọng Anh · 24s)',
    lessonPoints: [
      {
        title: 'Tính từ bổ nghĩa cho Cụm danh từ',
        formula: 'the / a / sở hữu + ADJ + NOUN',
        trapVi: 'Thấy "the" là vội điền Danh từ mà quên nhìn phía sau đã có sẵn cụm danh từ rồi.',
      },
      {
        title: 'Trạng từ (-ly) bổ nghĩa cho Động từ + Tân ngữ',
        formula: 'V + Object + ADV (-ly)',
        trapVi: 'Thấy danh từ ngay trước chỗ trống nên dễ chọn nhầm Tính từ thay vì Trạng từ bổ nghĩa cho hành động.',
      },
    ],
    practicePreset: {
      reasonLabelVi: 'Bài luyện Chặng 2 · Phá bẫy Từ loại (Word Form)',
      mode: 'market',
      topics: ['office_hr', 'travel_hotel'],
      grammars: ['word_form'],
      levelFilter: '450-550',
      formatFilter: 'part5',
      questionCount: 10,
      journeyStageId: 'stage-2-word-form',
    },
    boss: {
      bossNameVi: 'Boss Chặng 2 · Người Gác Cổng Từ Loại',
      bossTitleVi: '10 câu bẫy Từ loại & Thì trộn (450–550)',
      questionCount: 10,
      passPercent: BOSS_PASS_PERCENT,
      levelFilter: '450-550',
      topics: ['office_hr', 'travel_hotel', 'finance_shopping'],
      grammars: ['word_form', 'tenses'],
      formatFilter: 'part5',
      seedBase: 20202,
    },
    xpReward: 120,
  },
  {
    id: 'stage-3-prepositions-conj',
    order: 3,
    shortName: 'Chặng 3',
    title: 'Bứt Tốc Giới Từ & Liên Từ',
    goalSummaryVi: 'Phân biệt rạch ròi cụm danh từ vs mệnh đề trong Part 5–6 và nghe xác nhận đặt phòng giọng Úc.',
    targetExamLevel: '600-700',
    targetExamRoleVi: 'Chuẩn bị kiến thức cho Đề chuẩn 600–700',
    standardExamId: 'toeic-ai-600-t1-lc',
    standardExamLabel: 'Đề chuẩn TOEIC 600–700 · Bộ 1 (Nghe)',
    vocabDeckId: 'toeic-02-level-600',
    vocabDeckLabel: 'TOEIC Trung Cấp (600–700)',
    dictationLessonId: 'toeic-office-05-hotel-checkin',
    dictationLessonLabel: 'Xác nhận đặt phòng hội thảo khách sạn (Giọng Úc)',
    lessonPoints: [
      {
        title: 'Despite (+ Cụm danh từ) ≠ Although (+ Mệnh đề)',
        formula: 'Despite / In spite of + Noun Phrase  ≠  Although + S + V',
        trapVi: 'Nghĩa giống hệt nhau ("mặc dù") nên phải soi xem sau chỗ trống có Động từ chia thì hay không.',
      },
      {
        title: 'During (+ Danh từ) ≠ While (+ Mệnh đề / V-ing)',
        formula: 'during + Noun Phrase  ≠  while + S + V',
        trapVi: 'Rất hay nhầm khi dịch nghĩa "trong khi / trong suốt" mà không kiểm tra cấu trúc phía sau.',
      },
    ],
    practicePreset: {
      reasonLabelVi: 'Bài luyện Chặng 3 · Bẫy Giới từ & Liên từ (600–700)',
      mode: 'market',
      topics: ['travel_hotel', 'finance_shopping'],
      grammars: ['prepositions_conj'],
      levelFilter: '600-700',
      formatFilter: 'part5',
      questionCount: 10,
      journeyStageId: 'stage-3-prepositions-conj',
    },
    boss: {
      bossNameVi: 'Boss Chặng 3 · Mê Cung Từ Nối',
      bossTitleVi: '10 câu Giới từ, Liên từ & Từ loại (600–700)',
      questionCount: 10,
      passPercent: BOSS_PASS_PERCENT,
      levelFilter: '600-700',
      topics: ['travel_hotel', 'finance_shopping', 'office_hr'],
      grammars: ['prepositions_conj', 'word_form'],
      formatFilter: 'part5',
      seedBase: 30303,
    },
    xpReward: 140,
  },
  {
    id: 'stage-4-relative-part6',
    order: 4,
    shortName: 'Chặng 4',
    title: 'Chinh Phục Mệnh Đề & Đoạn Điền Khuyết',
    goalSummaryVi: 'Xử lý gọn Mệnh đề quan hệ rút gọn, điền đoạn email Part 6 và nghe hướng dẫn nhân sự.',
    targetExamLevel: '600-700',
    targetExamRoleVi: 'Chốt mốc sẵn sàng thi Đề chuẩn 600–700',
    standardExamId: 'toeic-ai-600-t1-rc',
    standardExamLabel: 'Đề chuẩn TOEIC 600–700 · Bộ 1 (Đọc)',
    vocabDeckId: 'toeic-06-hr-recruiting',
    vocabDeckLabel: 'Nhân Sự, Tuyển Dụng & Đào Tạo',
    dictationLessonId: 'toeic-office-06-hr-onboarding',
    dictationLessonLabel: 'Hướng dẫn nhân viên mới ngày đầu (Giọng Mỹ)',
    lessonPoints: [
      {
        title: 'Phân biệt Which và Where trong Mệnh đề quan hệ',
        formula: 'Danh từ + which + S + V (thiếu tân ngữ)  ≠  where + S + V + O (đủ)',
        trapVi: 'Thấy "company" hay "office" vội chọn "where", nhưng nếu động từ sau thiếu tân ngữ phải chọn "which".',
      },
      {
        title: 'Sở hữu Whose + Danh từ',
        formula: 'N (người/vật) + whose + Noun + V',
        trapVi: 'Thấy danh từ chỉ người phía trước dễ bấm ngay "who", nhưng ngay sau chỗ trống lại có danh từ đi kèm.',
      },
    ],
    practicePreset: {
      reasonLabelVi: 'Bài luyện Chặng 4 · Mệnh đề quan hệ & Điền đoạn Part 6',
      mode: 'market',
      topics: ['office_hr', 'construction_tech', 'travel_hotel'],
      grammars: ['relative_clauses', 'prepositions_conj'],
      levelFilter: '600-700',
      formatFilter: 'all',
      questionCount: 10,
      journeyStageId: 'stage-4-relative-part6',
    },
    boss: {
      bossNameVi: 'Boss Chặng 4 · Thử Thách Mệnh Đề & Part 6',
      bossTitleVi: '10 câu Mệnh đề quan hệ & Ngữ cảnh 600–700',
      questionCount: 10,
      passPercent: BOSS_PASS_PERCENT,
      levelFilter: '600-700',
      topics: ['office_hr', 'construction_tech', 'health_service'],
      grammars: ['relative_clauses', 'prepositions_conj'],
      formatFilter: 'all',
      seedBase: 40404,
    },
    xpReward: 160,
  },
  {
    id: 'stage-5-passive-conditionals',
    order: 5,
    shortName: 'Chặng 5',
    title: 'Bị Động, Đảo Ngữ Điều Kiện & Đọc Nhanh',
    goalSummaryVi: 'Vượt qua bẫy đảo ngữ Should, câu bị động khuyết thiếu và nghe quy định an toàn nhà máy.',
    targetExamLevel: '750-850',
    targetExamRoleVi: 'Chốt mốc chinh phục Đề chuẩn 750–850',
    standardExamId: 'toeic-ai-750-t1-rc',
    standardExamLabel: 'Đề chuẩn TOEIC 750–850 · Bộ 1 (Đọc)',
    vocabDeckId: 'toeic-03-level-750',
    vocabDeckLabel: 'TOEIC Cao Cấp (750–850)',
    dictationLessonId: 'toeic-office-08-factory-safety',
    dictationLessonLabel: 'Quy định an toàn kho vận & nhà máy (Giọng Mỹ)',
    lessonPoints: [
      {
        title: 'Đảo ngữ Câu điều kiện Loại 1 (Should)',
        formula: 'Should + S + V(nguyên mẫu), please + V0 / S + will + V0',
        trapVi: 'Thấy chủ ngữ số ít đứng trước động từ nguyên mẫu nên loại "If" mà quên ngay đảo ngữ "Should".',
      },
      {
        title: 'Câu bị động với Động từ khuyết thiếu',
        formula: 'must / should / can / will + be + V3/ed',
        trapVi: 'Thấy "must" hay chọn ngay V0 chủ động mà quên kiểm tra chủ ngữ là vật không tự thực hiện hành động.',
      },
    ],
    practicePreset: {
      reasonLabelVi: 'Bài luyện Chặng 5 · Câu bị động & Đảo ngữ điều kiện (750–850)',
      mode: 'market',
      topics: ['construction_tech', 'finance_shopping'],
      grammars: ['conditionals_passive'],
      levelFilter: '750-850',
      formatFilter: 'part5',
      questionCount: 10,
      journeyStageId: 'stage-5-passive-conditionals',
    },
    boss: {
      bossNameVi: 'Boss Chặng 5 · Đấu Trường Bị Động & Đảo Ngữ',
      bossTitleVi: '10 câu Bị động, Điều kiện & Mệnh đề (750–850)',
      questionCount: 10,
      passPercent: BOSS_PASS_PERCENT,
      levelFilter: '750-850',
      topics: ['construction_tech', 'finance_shopping', 'office_hr'],
      grammars: ['conditionals_passive', 'relative_clauses'],
      formatFilter: 'all',
      seedBase: 50505,
    },
    xpReward: 180,
  },
  {
    id: 'stage-6-mastery-900',
    order: 6,
    shortName: 'Chặng 6',
    title: 'Đỉnh Cao Thương Mại 900+',
    goalSummaryVi: 'Tổng hợp toàn bộ bẫy khó Part 5–6–7, từ vựng C1 thương mại và nghe quy trình hoàn ứng Canada.',
    targetExamLevel: '850-990',
    targetExamRoleVi: 'Chốt mốc chinh phục Đề chuẩn 850–990',
    standardExamId: 'toeic-ai-850-t1-rc',
    standardExamLabel: 'Đề chuẩn TOEIC 850–990 · Bộ 1 (Đọc)',
    vocabDeckId: 'toeic-04-level-900',
    vocabDeckLabel: 'TOEIC Chinh Phục 900+ (850–990)',
    dictationLessonId: 'toeic-office-09-finance-reimbursement',
    dictationLessonLabel: 'Quy trình hoàn ứng chi phí công tác (Giọng Canada)',
    lessonPoints: [
      {
        title: 'Chiến thuật Paraphrase & Bẫy đồng nghĩa 850–990',
        formula: 'Không tìm từ giống mặt chữ — tìm cụm đồng nghĩa cùng bản chất',
        trapVi: 'Ở mức 850+, đáp án chứa từ lặp nguyên văn trong bài thường là phương án nhiễu.',
      },
      {
        title: 'Đọc tổng hợp Part 6–7 & Kiểm soát tốc độ',
        formula: 'Part 5 <= 10 phút · Part 6 <= 8 phút · Dành >= 55 phút cho Part 7',
        trapVi: 'Sa đà dịch từng chữ ở Part 5–6 khiến thiếu thời gian cho 3 đoạn đọc kép/ba cuối đề.',
      },
    ],
    practicePreset: {
      reasonLabelVi: 'Bài luyện Chặng 6 · Đọc hiểu & Ngữ pháp nâng cao 850–990',
      mode: 'random',
      levelFilter: '850-990',
      formatFilter: 'all',
      questionCount: 10,
      journeyStageId: 'stage-6-mastery-900',
    },
    boss: {
      bossNameVi: 'Boss Cuối · Thử Thách Đỉnh Cao 900+',
      bossTitleVi: '10 câu tổng hợp mức khó nhất (850–990)',
      questionCount: 10,
      passPercent: BOSS_PASS_PERCENT,
      levelFilter: '850-990',
      topics: ['finance_shopping', 'office_hr', 'construction_tech', 'travel_hotel'],
      grammars: ['conditionals_passive', 'relative_clauses', 'prepositions_conj', 'word_form', 'tenses'],
      formatFilter: 'all',
      seedBase: 60606,
    },
    xpReward: 220,
  },
];

export const GAME_JOURNEY_STAGE_MAP: Record<string, GameJourneyStage> = Object.fromEntries(
  GAME_JOURNEY_STAGES.map((s) => [s.id, s])
);

export const VALID_JOURNEY_STAGE_IDS = new Set(GAME_JOURNEY_STAGES.map((s) => s.id));

export const EMPTY_JOURNEY_PROGRESS: JourneyProgressState = {
  stages: {},
  xp: 0,
};

export function getRecommendedStartStageOrder(track: StudyGoalTrack): number {
  if (track === 'toeic_750') return 3;
  if (track === 'toeic_900') return 5;
  return 1;
}

export function getRecommendedStartStageId(track: StudyGoalTrack): string {
  const order = getRecommendedStartStageOrder(track);
  return GAME_JOURNEY_STAGES.find((s) => s.order === order)?.id || 'stage-1-office-basics';
}

/**
 * Resolves the learner's starting stage order (1..6) from explicit persisted entry,
 * placement test result, or selected study goal track.
 * Never marks earlier stages as cleared/learned!
 */
export function resolveJourneyEntryOrder(
  journey: JourneyProgressState | undefined,
  track: StudyGoalTrack,
  placementProfile?: PlacementProfile | null
): number {
  const raw = journey?.entryStageOrder;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.max(1, Math.min(GAME_JOURNEY_STAGES.length, Math.round(raw)));
  }
  const sourceTrack = placementProfile?.recommendedTrack || track;
  return getRecommendedStartStageOrder(sourceTrack);
}

/**
 * Sequential unlock rule:
 * - Stage 1 is always unlocked.
 * - Stages <= entryOrder (from placement test or chosen goal) are accessible so advanced learners
 *   are not forced to replay from Stage 1 (while earlier stages remain uncompleted unless actually cleared).
 * - Any stage N > entryOrder requires clearing Boss of Stage N - 1 (bossCleared === true).
 */
export function isJourneyStageUnlocked(
  stageIdOrOrder: string | number,
  journey: JourneyProgressState | undefined,
  track: StudyGoalTrack,
  placementProfile?: PlacementProfile | null
): boolean {
  const stage =
    typeof stageIdOrOrder === 'number'
      ? GAME_JOURNEY_STAGES.find((s) => s.order === stageIdOrOrder)
      : GAME_JOURNEY_STAGE_MAP[stageIdOrOrder];
  if (!stage) return false;
  if (stage.order <= 1) return true;

  const entryOrder = resolveJourneyEntryOrder(journey, track, placementProfile);
  if (stage.order <= entryOrder) return true;

  // Defensive: if already cleared (e.g. synced from another device), remain unlocked
  if (getStageRecord(journey, stage.id).bossCleared) return true;

  const prevStage = GAME_JOURNEY_STAGES.find((s) => s.order === stage.order - 1);
  if (!prevStage) return true;
  return Boolean(getStageRecord(journey, prevStage.id).bossCleared);
}

export function getJourneyStageStatus(
  stageId: string,
  journey: JourneyProgressState | undefined,
  track: StudyGoalTrack,
  placementProfile?: PlacementProfile | null
): JourneyStageAccessStatus {
  const stage = GAME_JOURNEY_STAGE_MAP[stageId];
  if (!stage) return 'locked';
  const rec = getStageRecord(journey, stage.id);
  if (rec.bossCleared) return 'cleared';
  if (!isJourneyStageUnlocked(stage.id, journey, track, placementProfile)) return 'locked';
  const entryOrder = resolveJourneyEntryOrder(journey, track, placementProfile);
  if (stage.order < entryOrder) return 'skipped_entry';
  return 'unlocked';
}

export function computeBossStars(pct: number): 0 | 1 | 2 | 3 {
  if (!Number.isFinite(pct) || pct < BOSS_PASS_PERCENT) return 0;
  if (pct >= 90) return 3;
  if (pct >= 80) return 2;
  return 1;
}

/**
 * Transparent, anti-farming XP rule for Boss challenges:
 * - Failing Boss (< passPercent): 0 XP (no repeatable fail farming).
 * - First-time clear: stage.xpReward + (stars - 1) * BOSS_STAR_UPGRADE_XP.
 * - Replay after already cleared: ONLY the newly gained star delta * BOSS_STAR_UPGRADE_XP (0 XP if stars do not improve).
 */
export function computeBossXpEarned(
  stage: GameJourneyStage,
  prevRec: JourneyStageRecord,
  pct: number
): number {
  const passPct = stage.boss.passPercent ?? BOSS_PASS_PERCENT;
  if (!Number.isFinite(pct) || pct < passPct) return 0;
  const earnedStars = computeBossStars(pct);
  const wasCleared = Boolean(prevRec.bossCleared);
  if (!wasCleared) {
    return stage.xpReward + Math.max(0, earnedStars - 1) * BOSS_STAR_UPGRADE_XP;
  }
  const prevStars = Math.max(1, prevRec.bossStars || 0);
  const deltaStars = Math.max(0, earnedStars - prevStars);
  return deltaStars * BOSS_STAR_UPGRADE_XP;
}

/**
 * Deterministic minimum XP earned strictly from genuinely completed nodes & cleared Boss stages.
 * Skipped / unlearned stages contribute 0 XP.
 */
export function computeMinimumXpFromStages(
  stages: Record<string, JourneyStageRecord> | undefined
): number {
  if (!stages) return 0;
  let total = 0;
  for (const stage of GAME_JOURNEY_STAGES) {
    const rec = stages[stage.id];
    if (!rec) continue;
    if (rec.lessonDone) total += JOURNEY_NODE_XP.lesson;
    if (rec.listeningDone) total += JOURNEY_NODE_XP.listening;
    if (rec.practiceDone) total += JOURNEY_NODE_XP.practice;
    if (rec.bossCleared) {
      const stars = Math.max(1, rec.bossStars || 1);
      total += stage.xpReward + Math.max(0, stars - 1) * BOSS_STAR_UPGRADE_XP;
    }
  }
  return total;
}

/**
 * Pure state transition: selects an unlocked stage as activeStageId.
 * Rejects unknown or locked stages (returns null).
 */
export function applySetActiveJourneyStage(
  journey: JourneyProgressState | undefined,
  stageId: string,
  track: StudyGoalTrack,
  placementProfile?: PlacementProfile | null
): JourneyProgressState | null {
  if (!GAME_JOURNEY_STAGE_MAP[stageId]) return null;
  const prevJourney = journey || EMPTY_JOURNEY_PROGRESS;
  if (!isJourneyStageUnlocked(stageId, prevJourney, track, placementProfile)) {
    return null;
  }
  return {
    ...prevJourney,
    activeStageId: stageId,
  };
}

/**
 * Pure state transition: marks Node 1/2/3 completed once per unlocked stage.
 * Rejects locked stages and duplicate completions (zero fake XP).
 */
export function applyJourneyNodeCompletion(
  journey: JourneyProgressState | undefined,
  stageId: string,
  node: Exclude<JourneyNodeKey, 'boss'>,
  track: StudyGoalTrack,
  placementProfile?: PlacementProfile | null
): { next: JourneyProgressState; updated: boolean; xpEarned: number } {
  const prevJourney = journey || EMPTY_JOURNEY_PROGRESS;
  if (!GAME_JOURNEY_STAGE_MAP[stageId]) {
    return { next: prevJourney, updated: false, xpEarned: 0 };
  }
  if (!isJourneyStageUnlocked(stageId, prevJourney, track, placementProfile)) {
    return { next: prevJourney, updated: false, xpEarned: 0 };
  }
  const prevRec = prevJourney.stages[stageId] || {};
  const field =
    node === 'lesson'
      ? 'lessonDone'
      : node === 'listening'
        ? 'listeningDone'
        : 'practiceDone';
  if (prevRec[field]) {
    return { next: prevJourney, updated: false, xpEarned: 0 };
  }
  const xpEarned = JOURNEY_NODE_XP[node];
  return {
    updated: true,
    xpEarned,
    next: {
      ...prevJourney,
      xp: (prevJourney.xp || 0) + xpEarned,
      activeStageId: stageId,
      stages: {
        ...prevJourney.stages,
        [stageId]: {
          ...prevRec,
          [field]: true,
        },
      },
    },
  };
}

/**
 * Pure state transition: records an end-of-stage Boss run strictly inside JourneyProgressState.
 * - Rejects unknown, locked, or invalid-total attempts without mutating state or awarding XP.
 * - Never touches Standard TOEIC examHistory or marks skipped earlier stages as cleared.
 */
export function applyJourneyBossResult(
  journey: JourneyProgressState | undefined,
  stageId: string,
  correct: number,
  total: number,
  track: StudyGoalTrack,
  placementProfile?: PlacementProfile | null,
  nowIso: string = new Date().toISOString()
): {
  accepted: boolean;
  next: JourneyProgressState;
  outcome: { cleared: boolean; pct: number; stars: 0 | 1 | 2 | 3; xpEarned: number };
} {
  const prevJourney = journey || EMPTY_JOURNEY_PROGRESS;
  const stage = GAME_JOURNEY_STAGE_MAP[stageId];
  const rejected = {
    accepted: false,
    next: prevJourney,
    outcome: { cleared: false, pct: 0, stars: 0 as const, xpEarned: 0 },
  };
  if (!stage) return rejected;
  if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(correct)) return rejected;
  if (!isJourneyStageUnlocked(stageId, prevJourney, track, placementProfile)) return rejected;

  const safeTotal = Math.max(1, Math.round(total));
  const safeCorrect = Math.max(0, Math.min(safeTotal, Math.round(correct)));
  const pct = Math.round((safeCorrect / safeTotal) * 100);
  const stars = computeBossStars(pct);
  const cleared = pct >= (stage.boss.passPercent ?? BOSS_PASS_PERCENT);

  const prevRec = prevJourney.stages[stageId] || {};
  const wasCleared = Boolean(prevRec.bossCleared);
  const bestPct = Math.max(prevRec.bossBestPct || 0, pct);
  const bestStars = (wasCleared || cleared
    ? Math.max(prevRec.bossStars || 0, stars)
    : 0) as 0 | 1 | 2 | 3;
  const attempts = (prevRec.bossAttempts || 0) + 1;
  const xpEarned = computeBossXpEarned(stage, prevRec, pct);

  let nextActiveId = prevJourney.activeStageId || stageId;
  if (cleared && !wasCleared) {
    const nextStage = GAME_JOURNEY_STAGES.find((st) => st.order === stage.order + 1);
    if (nextStage) nextActiveId = nextStage.id;
  }

  return {
    accepted: true,
    outcome: { cleared, pct, stars, xpEarned },
    next: {
      ...prevJourney,
      xp: (prevJourney.xp || 0) + xpEarned,
      activeStageId: nextActiveId,
      stages: {
        ...prevJourney.stages,
        [stageId]: {
          ...prevRec,
          bossCleared: wasCleared || cleared,
          bossBestPct: bestPct,
          ...(bestStars > 0 ? { bossStars: bestStars } : {}),
          bossAttempts: attempts,
          ...(prevRec.clearedAt || cleared ? { clearedAt: prevRec.clearedAt || nowIso } : {}),
        },
      },
    },
  };
}

export function getStageRecord(
  journey: JourneyProgressState | undefined,
  stageId: string
): JourneyStageRecord {
  return journey?.stages?.[stageId] || {};
}

export function getStageCompletedNodesCount(record: JourneyStageRecord): number {
  let count = 0;
  if (record.lessonDone) count += 1;
  if (record.listeningDone) count += 1;
  if (record.practiceDone) count += 1;
  if (record.bossCleared) count += 1;
  return count;
}

export function getNextNodeForStage(record: JourneyStageRecord): JourneyNodeKey {
  if (!record.lessonDone) return 'lesson';
  if (!record.listeningDone) return 'listening';
  if (!record.practiceDone) return 'practice';
  return 'boss';
}

export function getJourneyRankTitleVi(xp: number, clearedCount: number): string {
  if (clearedCount >= 6) return 'Huyền thoại 900+';
  if (clearedCount >= 4) return 'Cao thủ Thực chiến';
  if (clearedCount >= 2 || (clearedCount >= 1 && xp >= 250)) return 'Chiến binh Công sở';
  return 'Người khởi hành';
}

export function computeJourneySummary(
  journey: JourneyProgressState | undefined,
  track: StudyGoalTrack,
  placementProfile?: PlacementProfile | null
): {
  clearedCount: number;
  totalStages: number;
  totalStars: number;
  maxStars: number;
  xp: number;
  rankTitleVi: string;
  entryOrder: number;
  activeStage: GameJourneyStage;
  nextNode: JourneyNodeKey;
} {
  let clearedCount = 0;
  let totalStars = 0;
  for (const stage of GAME_JOURNEY_STAGES) {
    const rec = getStageRecord(journey, stage.id);
    if (rec.bossCleared) clearedCount += 1;
    totalStars += rec.bossStars || 0;
  }

  const entryOrder = resolveJourneyEntryOrder(journey, track, placementProfile);

  let activeStage: GameJourneyStage | undefined;
  if (
    journey?.activeStageId &&
    GAME_JOURNEY_STAGE_MAP[journey.activeStageId] &&
    isJourneyStageUnlocked(journey.activeStageId, journey, track, placementProfile)
  ) {
    activeStage = GAME_JOURNEY_STAGE_MAP[journey.activeStageId];
  } else {
    const startIdx = Math.max(
      0,
      GAME_JOURNEY_STAGES.findIndex((s) => s.order === entryOrder)
    );
    // Find first unlocked & uncleared stage starting from the learner's entry stage
    activeStage =
      GAME_JOURNEY_STAGES.slice(startIdx).find(
        (s) =>
          isJourneyStageUnlocked(s.id, journey, track, placementProfile) &&
          !getStageRecord(journey, s.id).bossCleared
      ) ||
      GAME_JOURNEY_STAGES.find(
        (s) =>
          isJourneyStageUnlocked(s.id, journey, track, placementProfile) &&
          !getStageRecord(journey, s.id).bossCleared
      ) ||
      GAME_JOURNEY_STAGES[startIdx] ||
      GAME_JOURNEY_STAGES[0];
  }

  const activeRec = getStageRecord(journey, activeStage.id);
  const xp = Math.max(0, Math.round(journey?.xp || 0));

  return {
    clearedCount,
    totalStages: GAME_JOURNEY_STAGES.length,
    totalStars,
    maxStars: GAME_JOURNEY_STAGES.length * 3,
    xp,
    rankTitleVi: getJourneyRankTitleVi(xp, clearedCount),
    entryOrder,
    activeStage,
    nextNode: getNextNodeForStage(activeRec),
  };
}

export function sanitizeJourneyProgress(raw: unknown): JourneyProgressState | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Partial<JourneyProgressState>;
  const stages: Record<string, JourneyStageRecord> = {};

  if (obj.stages && typeof obj.stages === 'object' && !Array.isArray(obj.stages)) {
    for (const [stageId, val] of Object.entries(obj.stages)) {
      if (!VALID_JOURNEY_STAGE_IDS.has(stageId)) continue;
      if (!val || typeof val !== 'object' || Array.isArray(val)) continue;
      const r = val as Partial<JourneyStageRecord>;
      const pct =
        typeof r.bossBestPct === 'number' && Number.isFinite(r.bossBestPct)
          ? Math.max(0, Math.min(100, Math.round(r.bossBestPct)))
          : undefined;
      const bossCleared = Boolean(
        r.bossCleared || (pct !== undefined && pct >= BOSS_PASS_PERCENT)
      );
      const starsFromRaw =
        typeof r.bossStars === 'number' && Number.isFinite(r.bossStars)
          ? Math.max(0, Math.min(3, Math.round(r.bossStars)))
          : 0;
      const starsFromPct = pct !== undefined ? computeBossStars(pct) : 0;
      // Never permit fake stars on an uncleared stage!
      const safeStars = bossCleared
        ? (Math.max(1, starsFromRaw, starsFromPct) as 1 | 2 | 3)
        : 0;
      const attempts =
        typeof r.bossAttempts === 'number' && Number.isFinite(r.bossAttempts)
          ? Math.max(0, Math.round(r.bossAttempts))
          : 0;
      const cleaned: JourneyStageRecord = {
        ...(r.lessonDone ? { lessonDone: true } : {}),
        ...(r.listeningDone ? { listeningDone: true } : {}),
        ...(r.practiceDone ? { practiceDone: true } : {}),
        ...(bossCleared ? { bossCleared: true } : {}),
        ...(pct !== undefined ? { bossBestPct: pct } : {}),
        ...(safeStars > 0 ? { bossStars: safeStars } : {}),
        ...(attempts > 0 ? { bossAttempts: attempts } : {}),
        ...(bossCleared && typeof r.clearedAt === 'string' && r.clearedAt
          ? { clearedAt: r.clearedAt }
          : {}),
      };
      if (Object.keys(cleaned).length > 0) {
        stages[stageId] = cleaned;
      }
    }
  }

  const xp =
    typeof obj.xp === 'number' && Number.isFinite(obj.xp) ? Math.max(0, Math.round(obj.xp)) : 0;
  const activeStageId =
    typeof obj.activeStageId === 'string' && VALID_JOURNEY_STAGE_IDS.has(obj.activeStageId)
      ? obj.activeStageId
      : undefined;
  const entryStageOrder =
    typeof obj.entryStageOrder === 'number' && Number.isFinite(obj.entryStageOrder)
      ? Math.max(1, Math.min(GAME_JOURNEY_STAGES.length, Math.round(obj.entryStageOrder)))
      : undefined;

  return {
    stages,
    xp,
    ...(activeStageId ? { activeStageId } : {}),
    ...(entryStageOrder !== undefined ? { entryStageOrder } : {}),
  };
}

function pickEarliestIso(a?: string, b?: string): string | undefined {
  if (!a) return b;
  if (!b) return a;
  const ta = Date.parse(a);
  const tb = Date.parse(b);
  if (Number.isFinite(ta) && Number.isFinite(tb)) {
    return ta <= tb ? a : b;
  }
  return a;
}

export function mergeJourneyProgress(
  local?: JourneyProgressState,
  remote?: JourneyProgressState
): JourneyProgressState | undefined {
  const a = sanitizeJourneyProgress(local);
  const b = sanitizeJourneyProgress(remote);
  if (!a && !b) return undefined;
  if (!a) return b;
  if (!b) return a;

  const stages: Record<string, JourneyStageRecord> = {};
  const allIds = new Set([...Object.keys(a.stages), ...Object.keys(b.stages)]);
  for (const id of allIds) {
    const r1 = a.stages[id] || {};
    const r2 = b.stages[id] || {};
    const bestPct =
      r1.bossBestPct !== undefined || r2.bossBestPct !== undefined
        ? Math.max(r1.bossBestPct || 0, r2.bossBestPct || 0)
        : undefined;
    const bossCleared = Boolean(
      r1.bossCleared || r2.bossCleared || (bestPct !== undefined && bestPct >= BOSS_PASS_PERCENT)
    );
    const bestStars = bossCleared
      ? (Math.max(
          1,
          r1.bossStars || 0,
          r2.bossStars || 0,
          bestPct !== undefined ? computeBossStars(bestPct) : 0
        ) as 1 | 2 | 3)
      : 0;
    const attempts = Math.max(r1.bossAttempts || 0, r2.bossAttempts || 0);
    const clearedAt = bossCleared ? pickEarliestIso(r1.clearedAt, r2.clearedAt) : undefined;
    const cleaned: JourneyStageRecord = {
      ...(r1.lessonDone || r2.lessonDone ? { lessonDone: true } : {}),
      ...(r1.listeningDone || r2.listeningDone ? { listeningDone: true } : {}),
      ...(r1.practiceDone || r2.practiceDone ? { practiceDone: true } : {}),
      ...(bossCleared ? { bossCleared: true } : {}),
      ...(bestPct !== undefined ? { bossBestPct: bestPct } : {}),
      ...(bestStars > 0 ? { bossStars: bestStars } : {}),
      ...(attempts > 0 ? { bossAttempts: attempts } : {}),
      ...(clearedAt ? { clearedAt } : {}),
    };
    if (Object.keys(cleaned).length > 0) {
      stages[id] = cleaned;
    }
  }

  const mergedEntryOrder =
    a.entryStageOrder !== undefined || b.entryStageOrder !== undefined
      ? Math.max(a.entryStageOrder || 1, b.entryStageOrder || 1)
      : undefined;

  // Preserve XP earned across separate stages on two offline devices without creating fake XP for skipped stages
  const minEarnedXp = computeMinimumXpFromStages(stages);
  const mergedXp = Math.max(a.xp, b.xp, minEarnedXp);

  // Pick the most relevant active stage (prefer uncleared stage, then higher stage order)
  const candidates = [a.activeStageId, b.activeStageId].filter(
    (id): id is string => Boolean(id && GAME_JOURNEY_STAGE_MAP[id])
  );
  let activeStageId: string | undefined;
  if (candidates.length === 1) {
    activeStageId = candidates[0];
  } else if (candidates.length === 2) {
    const [id1, id2] = candidates;
    const cleared1 = Boolean(stages[id1]?.bossCleared);
    const cleared2 = Boolean(stages[id2]?.bossCleared);
    if (cleared1 !== cleared2) {
      activeStageId = cleared1 ? id2 : id1;
    } else {
      activeStageId =
        (GAME_JOURNEY_STAGE_MAP[id2]?.order || 0) > (GAME_JOURNEY_STAGE_MAP[id1]?.order || 0)
          ? id2
          : id1;
    }
  }

  return {
    stages,
    xp: mergedXp,
    ...(activeStageId ? { activeStageId } : {}),
    ...(mergedEntryOrder !== undefined ? { entryStageOrder: mergedEntryOrder } : {}),
  };
}
