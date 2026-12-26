import type {
  DailyStudyMinutes,
  LearnerLevel,
  PlacementProfile,
  StudyGoalTrack,
} from '../types/wordnest.ts';

export type PlacementSkill = 'listening' | 'vocabulary' | 'grammar';

export interface PlacementOption {
  id: 'A' | 'B' | 'C' | 'D';
  text: string;
}

export interface PlacementQuestion {
  id: string;
  skill: PlacementSkill;
  difficulty: 'A2' | 'B1' | 'B2' | 'C1';
  /** Spoken English sentence for listening items (played via Web Speech / TTS fallback) */
  audioScript?: string;
  /** Pre-rendered studio MP3 audio clip for crisp mobile playback without Web Speech glitches */
  audioUrl?: string;
  promptVi: string;
  promptEn?: string;
  options: PlacementOption[];
  correctAnswer: 'A' | 'B' | 'C' | 'D';
  explanationVi: string;
}

export interface StudyGoalTrackMeta {
  id: StudyGoalTrack;
  title: string;
  shortTitle: string;
  badge: string;
  durationLabel: string;
  desc: string;
  learnerLevel: LearnerLevel;
  recommendedPacks: string[];
  recommendedDailyGoal: number;
}

export const STUDY_GOAL_TRACKS: readonly StudyGoalTrackMeta[] = [
  {
    id: 'foundation',
    title: 'Lấy lại gốc & Giao tiếp cơ bản',
    shortTitle: 'Lấy lại gốc',
    badge: 'A1 – A2+',
    durationLabel: '4 tuần',
    desc: 'Xây nền từ vựng đời sống, luyện phản xạ nghe câu ngắn và củng cố ngữ pháp căn bản.',
    learnerLevel: 'beginner',
    recommendedPacks: ['pack-daily-a2-b1'],
    recommendedDailyGoal: 10,
  },
  {
    id: 'toeic_550',
    title: 'TOEIC Nền tảng (350 → 550+)',
    shortTitle: 'TOEIC 550+',
    badge: 'A2+ – B1',
    durationLabel: '6 tuần',
    desc: 'Nắm chắc từ vựng công sở cốt lõi, cấu trúc Part 5–6 và phản xạ nghe Part 1–2–3.',
    learnerLevel: 'beginner',
    recommendedPacks: ['pack-daily-a2-b1', 'pack-toeic-office'],
    recommendedDailyGoal: 15,
  },
  {
    id: 'toeic_750',
    title: 'TOEIC Tăng tốc (550 → 750+)',
    shortTitle: 'TOEIC 750+',
    badge: 'B1 – B2',
    durationLabel: '8 tuần',
    desc: 'Tăng tốc độ đọc Part 7, làm chủ bẫy đồng âm Part 2 và cụm động từ hay ra thi.',
    learnerLevel: 'intermediate',
    recommendedPacks: ['pack-toeic-office', 'pack-phrasal-verbs'],
    recommendedDailyGoal: 20,
  },
  {
    id: 'toeic_900',
    title: 'TOEIC Bứt phá (750 → 900+)',
    shortTitle: 'TOEIC 900+',
    badge: 'B2 – C1',
    durationLabel: '8 tuần',
    desc: 'Chinh phục paraphrase đa tầng, câu hỏi hàm ý và bài đọc 3 đoạn nâng cao.',
    learnerLevel: 'advanced',
    recommendedPacks: ['pack-toeic-office', 'pack-phrasal-verbs', 'pack-ielts-b2-c1'],
    recommendedDailyGoal: 25,
  },
  {
    id: 'ielts_65',
    title: 'IELTS Academic (5.0 → 6.5+)',
    shortTitle: 'IELTS 6.5+',
    badge: 'B1+ – C1',
    durationLabel: '8 tuần',
    desc: 'Mở rộng từ vựng học thuật, luyện đọc TFNG/Matching, nghe 4 section và Nói–Viết 4 tiêu chí.',
    learnerLevel: 'advanced',
    recommendedPacks: ['pack-ielts-b2-c1', 'pack-phrasal-verbs'],
    recommendedDailyGoal: 25,
  },
] as const;

export const STUDY_GOAL_TRACK_MAP: Record<StudyGoalTrack, StudyGoalTrackMeta> = Object.fromEntries(
  STUDY_GOAL_TRACKS.map((t) => [t.id, t])
) as Record<StudyGoalTrack, StudyGoalTrackMeta>;

export function dailyMinutesToWordGoal(minutes: DailyStudyMinutes): number {
  if (minutes === 15) return 10;
  if (minutes === 45) return 25;
  return 15;
}

/**
 * 10-question diagnostic placement test (~3 minutes):
 * - 3 Listening response questions (A2 -> B2)
 * - 4 Vocabulary-in-context questions (A2 -> C1)
 * - 3 Grammar & Exam Trap questions (A2 -> B2)
 */
export const PLACEMENT_TEST_QUESTIONS: readonly PlacementQuestion[] = [
  // ─── LISTENING (3 questions) ───
  {
    id: 'pt-l1',
    skill: 'listening',
    difficulty: 'A2',
    audioUrl: '/audio/placement-l1.mp3',
    audioScript: 'Excuse me, where is the nearest subway station?',
    promptVi: 'Bấm loa để nghe câu hỏi ngắn và chọn câu trả lời phù hợp nhất:',
    options: [
      { id: 'A', text: 'It is just two blocks down this street.' },
      { id: 'B', text: 'Yes, I take the train every Monday.' },
      { id: 'C', text: 'The ticket costs three dollars.' },
      { id: 'D', text: 'At half past seven tomorrow.' },
    ],
    correctAnswer: 'A',
    explanationVi: 'Câu hỏi "Where..." hỏi vị trí → đáp án A chỉ đường (cách đây 2 dãy nhà).',
  },
  {
    id: 'pt-l2',
    skill: 'listening',
    difficulty: 'B1',
    audioUrl: '/audio/placement-l2.mp3',
    audioScript: 'Would you like me to print out the quarterly sales report before the meeting?',
    promptVi: 'Nghe lời đề nghị trong văn phòng và chọn phản hồi tự nhiên nhất:',
    options: [
      { id: 'A', text: 'The printer is on the second floor.' },
      { id: 'B', text: 'No need, everyone already has the digital copy.' },
      { id: 'C', text: 'We sold more units last winter.' },
      { id: 'D', text: 'Yes, the conference room was booked.' },
    ],
    correctAnswer: 'B',
    explanationVi: 'Câu hỏi "Would you like me to..." đề nghị giúp đỡ → B từ chối lịch sự vì mọi người đã có bản mềm.',
  },
  {
    id: 'pt-l3',
    skill: 'listening',
    difficulty: 'B2',
    audioUrl: '/audio/placement-l3.mp3',
    audioScript: 'Why was the product launch postponed until next Thursday?',
    promptVi: 'Nghe câu hỏi và chọn đáp án đúng (cẩn thận bẫy lặp từ):',
    options: [
      { id: 'A', text: 'Usually in the main cafeteria.' },
      { id: 'B', text: 'Because the packaging supplier had a shipment delay.' },
      { id: 'C', text: 'No, I have not had lunch yet.' },
      { id: 'D', text: 'Next Tuesday works better for me.' },
    ],
    correctAnswer: 'B',
    explanationVi: 'Câu C là bẫy đồng âm "launch / lunch"; câu hỏi "Why" cần lý do → B (nhà cung cấp giao hàng trễ).',
  },

  // ─── VOCABULARY (4 questions) ───
  {
    id: 'pt-v1',
    skill: 'vocabulary',
    difficulty: 'A2',
    promptVi: 'Chọn từ phù hợp nhất để điền vào chỗ trống:',
    promptEn: 'Students love this café because the drinks are fresh and very ______.',
    options: [
      { id: 'A', text: 'affordable' },
      { id: 'B', text: 'exhausted' },
      { id: 'C', text: 'awkward' },
      { id: 'D', text: 'redundant' },
    ],
    correctAnswer: 'A',
    explanationVi: '"affordable" = giá cả phải chăng, hợp túi tiền sinh viên.',
  },
  {
    id: 'pt-v2',
    skill: 'vocabulary',
    difficulty: 'B1',
    promptVi: 'Chọn từ vựng công sở (TOEIC) đúng ngữ cảnh:',
    promptEn: 'Please keep all hotel receipts so the accounting department can ______ your travel expenses.',
    options: [
      { id: 'A', text: 'postpone' },
      { id: 'B', text: 'reimburse' },
      { id: 'C', text: 'hesitate' },
      { id: 'D', text: 'negotiate' },
    ],
    correctAnswer: 'B',
    explanationVi: '"reimburse expenses" = hoàn lại chi phí (cụm từ rất hay gặp trong TOEIC).',
  },
  {
    id: 'pt-v3',
    skill: 'vocabulary',
    difficulty: 'B2',
    promptVi: 'Chọn cụm động từ phù hợp với tình huống:',
    promptEn: 'Due to heavy rain, the organizers had to ______ the outdoor workshop.',
    options: [
      { id: 'A', text: 'come up with' },
      { id: 'B', text: 'get along with' },
      { id: 'C', text: 'call off' },
      { id: 'D', text: 'look forward to' },
    ],
    correctAnswer: 'C',
    explanationVi: '"call off" = hủy bỏ (sự kiện, buổi họp) vì thời tiết xấu.',
  },
  {
    id: 'pt-v4',
    skill: 'vocabulary',
    difficulty: 'C1',
    promptVi: 'Chọn động từ công sở (TOEIC 750–850) chính xác nhất:',
    promptEn: 'The new software was introduced to ______ the invoice approval process and save staff two hours every day.',
    options: [
      { id: 'A', text: 'postpone' },
      { id: 'B', text: 'streamline' },
      { id: 'C', text: 'hesitate' },
      { id: 'D', text: 'interrupt' },
    ],
    correctAnswer: 'B',
    explanationVi: '"streamline a process" = tinh gọn quy trình để tiết kiệm thời gian (từ tủ cực hay gặp ở TOEIC 750+ Part 5 & Part 7).',
  },

  // ─── GRAMMAR (3 questions) ───
  {
    id: 'pt-g1',
    skill: 'grammar',
    difficulty: 'A2',
    promptVi: 'Chọn dạng động từ đúng ngữ pháp:',
    promptEn: 'The marketing team ______ a new campaign last month.',
    options: [
      { id: 'A', text: 'launch' },
      { id: 'B', text: 'launches' },
      { id: 'C', text: 'launched' },
      { id: 'D', text: 'launching' },
    ],
    correctAnswer: 'C',
    explanationVi: 'Có dấu hiệu quá khứ "last month" → dùng thì Quá khứ đơn (launched).',
  },
  {
    id: 'pt-g2',
    skill: 'grammar',
    difficulty: 'B1',
    promptVi: 'Chọn đúng loại từ (bẫy Word Form điển hình Part 5):',
    promptEn: 'All visitors must follow the safety guidelines ______ when entering the laboratory.',
    options: [
      { id: 'A', text: 'strict' },
      { id: 'B', text: 'strictly' },
      { id: 'C', text: 'strictness' },
      { id: 'D', text: 'stricter' },
    ],
    correctAnswer: 'B',
    explanationVi: 'Cần trạng từ bổ nghĩa cho động từ "follow" → dùng "strictly" (tuân thủ nghiêm ngặt).',
  },
  {
    id: 'pt-g3',
    skill: 'grammar',
    difficulty: 'B2',
    promptVi: 'Chọn liên từ đúng cấu trúc mệnh đề:',
    promptEn: '______ the tight deadline, the engineering team delivered the update ahead of schedule.',
    options: [
      { id: 'A', text: 'Although' },
      { id: 'B', text: 'Despite' },
      { id: 'C', text: 'Because' },
      { id: 'D', text: 'Even though' },
    ],
    correctAnswer: 'B',
    explanationVi: 'Sau chỗ trống là cụm danh từ "the tight deadline" (không có động từ chia thì) → dùng giới từ "Despite" (Mặc dù).',
  },
] as const;

export function evaluatePlacementResult(
  answers: Record<string, 'A' | 'B' | 'C' | 'D'>,
  preferredGoal?: StudyGoalTrack
): PlacementProfile {
  let listeningCorrect = 0;
  let listeningTotal = 0;
  let vocabCorrect = 0;
  let vocabTotal = 0;
  let grammarCorrect = 0;
  let grammarTotal = 0;

  for (const q of PLACEMENT_TEST_QUESTIONS) {
    const isRight = answers[q.id] === q.correctAnswer;
    if (q.skill === 'listening') {
      listeningTotal++;
      if (isRight) listeningCorrect++;
    } else if (q.skill === 'vocabulary') {
      vocabTotal++;
      if (isRight) vocabCorrect++;
    } else {
      grammarTotal++;
      if (isRight) grammarCorrect++;
    }
  }

  const score = listeningCorrect + vocabCorrect + grammarCorrect;
  const total = PLACEMENT_TEST_QUESTIONS.length;

  let estimatedCefr = 'A1 – A2';
  let estimatedBandLabel = 'Mất gốc · TOEIC ~250–350';
  let recommendedTrack: StudyGoalTrack = 'foundation';
  let adviceVi =
    'Nền từ vựng và phản xạ nghe của bạn đang cần xây lại từ đầu. Hãy bắt đầu nhẹ nhàng 15 phút/ngày với bộ Giao tiếp cốt lõi và luyện nghe câu ngắn.';

  if (score >= 9) {
    estimatedCefr = 'B2+ – C1';
    estimatedBandLabel = 'Vững · TOEIC 800+ / IELTS 6.5+';
    recommendedTrack = preferredGoal === 'toeic_900' ? 'toeic_900' : 'ielts_65';
    adviceVi =
      'Nền tảng của bạn rất tốt ở cả 3 kỹ năng! Bạn có thể đi thẳng vào đề chuyên sâu (850–990 / IELTS Academic) và luyện paraphrase nâng cao.';
  } else if (score >= 7) {
    estimatedCefr = 'B2';
    estimatedBandLabel = 'Khá · TOEIC ~650–750 / IELTS ~6.0';
    recommendedTrack = preferredGoal === 'ielts_65' ? 'ielts_65' : 'toeic_900';
    adviceVi =
      'Bạn nắm khá chắc từ vựng và ngữ pháp nền. Trọng tâm sắp tới là luyện tốc độ đọc Part 7, bẫy hàm ý và học thuật hóa vốn từ.';
  } else if (score >= 5) {
    estimatedCefr = 'B1 – B1+';
    estimatedBandLabel = 'Trung cấp · TOEIC ~500–600';
    recommendedTrack = preferredGoal === 'ielts_65' ? 'ielts_65' : 'toeic_750';
    adviceVi =
      'Bạn đã có vốn nền ổn định! Chỉ cần tăng thêm từ vựng công sở/cụm động từ và làm quen bẫy đồng âm Part 2 là điểm sẽ bật rất nhanh.';
  } else if (score >= 3) {
    estimatedCefr = 'A2+ – B1';
    estimatedBandLabel = 'Nền tảng · TOEIC ~350–450';
    recommendedTrack = preferredGoal === 'foundation' ? 'foundation' : 'toeic_550';
    adviceVi =
      'Bạn đã nhận diện được các mẫu câu quen thuộc. Hãy củng cố 500 từ công sở lõi + luyện kỹ cấu trúc Part 5–6 để chắc tay mốc 550+.';
  }

  // Add targeted micro-tip for the weakest skill if not perfect
  if (score < total) {
    const ratios = [
      { label: 'Nghe phản xạ', ratio: listeningCorrect / Math.max(1, listeningTotal) },
      { label: 'Từ vựng', ratio: vocabCorrect / Math.max(1, vocabTotal) },
      { label: 'Ngữ pháp', ratio: grammarCorrect / Math.max(1, grammarTotal) },
    ].sort((a, b) => a.ratio - b.ratio);
    const weakest = ratios[0];
    if (weakest && weakest.ratio < 0.7) {
      adviceVi += ` Ưu tiên bù trước mảng ${weakest.label}.`;
    }
  }

  return {
    score,
    total,
    listeningCorrect,
    listeningTotal,
    vocabCorrect,
    vocabTotal,
    grammarCorrect,
    grammarTotal,
    estimatedCefr,
    estimatedBandLabel,
    recommendedTrack,
    adviceVi,
    takenAt: new Date().toISOString(),
  };
}
