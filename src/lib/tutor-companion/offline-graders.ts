export type CompanionMode =
  | 'dictation_coach'
  | 'shadowing_coach'
  | 'leech_coach'
  | 'speaking_eval'
  | 'writing_eval';

export interface SpeakingEvalResult {
  provider: string;
  transcript?: string;
  estimatedBand: number;
  criteria: {
    fluency: number;
    lexical: number;
    grammar: number;
    pronunciation: number;
  };
  mentorReplyVi: string;
  pronunciationTipsVi: string[];
  band8Upgrade: string;
  followUpQuestion: string;
}

export interface WritingEvalResult {
  provider: string;
  estimatedBand: number;
  wordCount: number;
  criteria: {
    taskResponse: number;
    coherence: number;
    lexical: number;
    grammar: number;
  };
  mentorReplyVi: string;
  strengthsVi: string[];
  fixes: Array<{ original: string; upgraded: string; reasonVi: string }>;
  band8SampleParagraph?: string;
}

export function clampBand(val: unknown, fallback = 6.0): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  const clamped = Math.max(0, Math.min(9, n));
  return Math.round(clamped * 2) / 2;
}

export function parseJsonSafe<T>(raw: string): T | null {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export function evaluateSpeakingLocally(
  partLabel: string,
  typedAnswer: string,
  hasAudio: boolean
): SpeakingEvalResult {
  const words = typedAnswer.split(/\s+/).filter(Boolean);
  const wc = words.length;
  const uniqueRatio = wc > 0 ? new Set(words.map((w) => w.toLowerCase().replace(/[^a-z']/g, ''))).size / wc : 0;
  const hasDiscourse = /\b(actually|honestly|because|although|however|for instance|for example|personally|moreover|besides|in particular|especially)\b/i.test(
    typedAnswer
  );
  const hasComplex = /\b(which|that|although|whereas|because|if|since|while|despite)\b/i.test(typedAnswer);

  const fluency = clampBand(wc >= 35 ? 6.5 : wc >= 18 ? 6.0 : hasAudio ? 6.0 : 5.5);
  const lexical = clampBand(uniqueRatio >= 0.72 && wc >= 20 ? 6.5 : 5.5 + (hasDiscourse ? 0.5 : 0));
  const grammar = clampBand(hasComplex ? 6.5 : 5.5);
  const pronunciation = clampBand(hasAudio ? 6.0 : 6.0);
  const avg = Math.round(((fluency + lexical + grammar + pronunciation) / 4) * 2) / 2;

  const tips: string[] = [];
  if (hasAudio) {
    tips.push('Đã nhận bản ghi âm của bạn! Hãy thử bấm chấm lại sau vài giây để Cô My nghe trực tiếp sóng âm chấm phát âm từng âm cuối /s/, /ed/ và ngữ điệu nhé.');
  }
  if (!hasDiscourse) {
    tips.push('Thêm từ nối tự nhiên đầu ý như "Personally,", "Actually,", "For instance," để kéo điểm Fluency & Coherence lên 7.0+.');
  }
  if (wc > 0 && wc < 25) {
    tips.push(`Câu trả lời hiện có ${wc} từ — nên kéo dài thêm 1 ví dụ cụ thể theo công thức A.R.E (Answer → Reason → Example).`);
  } else {
    tips.push('Chú ý nhấn trọng âm vào các từ mang nghĩa (content words) và giữ rõ âm cuối /s/, /t/, /d/ ở cuối cụm từ.');
  }

  return {
    provider: 'offline-local-coach',
    transcript: typedAnswer || '(Đã thu âm giọng nói — bạn thử gửi lại sau vài giây để Cô My chép lời và chấm phát âm chi tiết nhé)',
    estimatedBand: avg,
    criteria: { fluency, lexical, grammar, pronunciation },
    mentorReplyVi: `Mình vừa rà nhanh câu trả lời ${partLabel} của bạn rồi nè! ${
      wc > 0
        ? `Độ dài hiện tại là ${wc} từ${hasComplex ? ', đã có câu phức nối ý tốt' : ', nên thêm liên từ như although hoặc because để tăng điểm ngữ pháp'}.`
        : 'Mình đã nhận file ghi âm của bạn rồi đó.'
    } Đây là chế độ đánh giá nhanh cục bộ — bạn thử bấm chấm lại sau vài giây để Cô My nghe trực tiếp giọng nói và sửa chi tiết từng lỗi phát âm cho bạn ngay nhé!`,
    pronunciationTipsVi: tips.slice(0, 3),
    band8Upgrade:
      typedAnswer
        ? `Personally, ${typedAnswer.charAt(0).toLowerCase()}${typedAnswer.slice(1).replace(/\.$/, '')}, which makes a noticeable difference in my daily productivity.`
        : 'Personally, I find that dedicating a focused morning block to active practice makes a noticeable difference in my retention and confidence.',
    followUpQuestion: 'Could you give a specific example from your recent experience to illustrate that point?',
  };
}

export function evaluateWritingLocally(taskLabel: string, essay: string, wordCount: number): WritingEvalResult {
  const words = essay.split(/\s+/).filter(Boolean);
  const sentences = essay
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const cleanWords = words.map((w) => w.toLowerCase().replace(/[^a-z']/g, '')).filter(Boolean);
  const uniqueRatio = cleanWords.length > 0 ? new Set(cleanWords).size / cleanWords.length : 0;
  // Coherence / real-prose heuristic: genuine English essays contain common function words (the, is, to, of, in, a, that, for, are, be...)
  const commonFunctionWords = new Set([
    'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'to', 'of', 'in', 'on', 'for',
    'with', 'that', 'this', 'it', 'as', 'by', 'from', 'or', 'and', 'but', 'not', 'have', 'has',
    'can', 'will', 'would', 'should', 'they', 'their', 'we', 'our', 'people', 'more', 'than',
  ]);
  const functionHitRatio =
    cleanWords.length > 0
      ? cleanWords.filter((w) => commonFunctionWords.has(w)).length / cleanWords.length
      : 0;
  const looksGibberishOrFragment =
    functionHitRatio < 0.12 || sentences.length === 0 || (wordCount >= 20 && sentences.length === 1 && wordCount > 55);

  const linkers =
    essay.match(
      /\b(however|although|furthermore|moreover|consequently|therefore|nevertheless|whereas|in addition|on the other hand|for instance|for example|despite|while)\b/gi
    ) || [];

  const targetWords = /task 1/i.test(taskLabel) ? 150 : 250;
  const tr = looksGibberishOrFragment
    ? 3.0
    : clampBand(wordCount >= targetWords * 0.85 ? 6.5 : wordCount >= 80 ? 5.5 : 4.5);
  const cc = looksGibberishOrFragment
    ? 3.0
    : clampBand(linkers.length >= 3 && sentences.length >= 4 ? 6.5 : linkers.length >= 1 && sentences.length >= 2 ? 5.5 : 4.5);
  const lr = looksGibberishOrFragment
    ? 3.5
    : clampBand(uniqueRatio >= 0.6 && wordCount >= 80 ? 6.0 : 5.0);
  const gra = looksGibberishOrFragment
    ? 3.0
    : clampBand(sentences.length >= 3 && /\b(which|although|whereas|because|while|that)\b/i.test(essay) ? 6.0 : 5.0);
  const avg = Math.round(((tr + cc + lr + gra) / 4) * 2) / 2;

  const strengths: string[] = [];
  if (!looksGibberishOrFragment) {
    if (linkers.length > 0) strengths.push(`Đã biết dùng từ nối mạch văn (${Array.from(new Set(linkers.map((l) => l.toLowerCase()))).slice(0, 3).join(', ')}).`);
    if (uniqueRatio >= 0.6) strengths.push('Độ đa dạng từ vựng ổn, ít lặp từ đơn điệu.');
    if (strengths.length === 0) strengths.push('Đã triển khai được câu hoàn chỉnh bằng tiếng Anh.');
  } else {
    strengths.push('Bài viết hiện chưa đủ cấu trúc câu học thuật mạch lạc — cần viết lại câu có chủ ngữ, động từ và luận điểm rõ ràng.');
  }

  const fixes: Array<{ original: string; upgraded: string; reasonVi: string }> = [];
  const weakPhrases: Array<[RegExp, string, string]> = [
    [/\bvery good\b/i, 'highly effective / beneficial', 'Tránh "very good" trong IELTS Academic, thay bằng tính từ học thuật mạnh hơn.'],
    [/\ba lot of\b/i, 'a significant number of / substantial', '"a lot of" mang văn phong nói; đổi sang cụm học thuật giúp tăng điểm Lexical Resource.'],
    [/\bvery important\b/i, 'crucial / indispensable', 'Thay "very important" bằng "crucial" hoặc "indispensable" để nâng band từ vựng.'],
    [/\bbig\b/i, 'considerable / substantial', 'Trong văn viết IELTS nên thay "big" bằng "considerable" hoặc "substantial".'],
  ];
  for (const [re, upgraded, reasonVi] of weakPhrases) {
    const hit = essay.match(re);
    if (hit) {
      fixes.push({ original: hit[0], upgraded, reasonVi });
    }
  }
  if (fixes.length === 0 && sentences[0] && !looksGibberishOrFragment) {
    fixes.push({
      original: sentences[0].slice(0, 140),
      upgraded: `It is widely argued that ${sentences[0].charAt(0).toLowerCase()}${sentences[0].slice(1, 140)}.`,
      reasonVi: 'Mở đầu bằng cấu trúc khách quan học thuật giúp tăng điểm Grammatical Range & Task Response.',
    });
  }

  return {
    provider: 'offline-local-coach',
    estimatedBand: avg,
    wordCount,
    criteria: { taskResponse: tr, coherence: cc, lexical: lr, grammar: gra },
    mentorReplyVi: looksGibberishOrFragment
      ? `Chế độ chấm cục bộ phát hiện đoạn viết (${wordCount} từ) chưa tạo thành câu văn tiếng Anh mạch lạc đúng chuẩn ${taskLabel}. Bạn hãy viết ít nhất 2–3 đoạn văn rõ luận điểm (mở bài – thân bài – ví dụ) rồi thử gửi lại sau vài giây để Cô My sửa chi tiết từng câu nhé!`
      : `Mình vừa chấm nhanh bài ${taskLabel} dài ${wordCount} từ ở chế độ cục bộ nè! ${
          wordCount < targetWords * 0.7
            ? `Điểm cần lưu ý nhất là độ dài mới đạt ${wordCount}/${targetWords} từ, nên triển khai thêm 1 đoạn ví dụ cụ thể.`
            : 'Độ dài và bố cục cơ bản đang đi đúng hướng rồi đó.'
        } Bạn có thể thử gửi lại sau vài giây để Cô My phân tích sâu từng đoạn bài viết của bạn nhé!`,
    strengthsVi: strengths,
    fixes: fixes.slice(0, 4),
    band8SampleParagraph: '',
  };
}

export function buildOfflineDictationFallback(targetSentence: string) {
  return {
    provider: 'offline-coach',
    mentorReplyVi: `Rồi nhìn kỹ câu "${targetSentence}" nha bạn! Khi người bản xứ nói nhanh, các từ chức năng như giới từ/mạo từ hay bị đọc lướt (weak form) và nối phụ âm cuối sang nguyên âm đầu từ sau. Bạn nghe chậm 0.75x ở cụm vừa gõ lệch rồi nhẩm lại 2 lần là bắt nhịp liền!`,
    phoneticBreakdown: [
      'Nghe kỹ phụ âm cuối (/t/, /d/, /s/) nối sang nguyên âm đứng sau',
      'Chú ý các từ chức năng (to, of, and, the, for) thường bị đọc rất nhẹ',
    ],
    practiceTipVi: 'Hãy bấm thử lại sau vài giây nếu cần Cô My tách chi tiết từng chỗ nối âm trong câu này.',
  };
}

export function buildOfflineShadowingFallback(
  targetSentence: string,
  payload: Record<string, unknown>
) {
  const spoken = String(payload.spokenTranscript || '').trim();
  const localScore =
    typeof payload.localScore === 'number' && Number.isFinite(payload.localScore)
      ? Math.max(0, Math.min(100, Math.round(payload.localScore)))
      : 72;
  const targetWords = targetSentence
    .split(/\s+/)
    .map((w) => w.replace(/[^A-Za-z']/g, ''))
    .filter((w) => w.length >= 3);
  const endingClusterWords = targetWords
    .filter((w) => /(s|ed|t|d|k|ch|sh|th)$/i.test(w))
    .slice(0, 3);
  const spokenSet = new Set(
    spoken
      .toLowerCase()
      .split(/\s+/)
      .map((w) => w.replace(/[^a-z']/g, ''))
      .filter(Boolean)
  );
  const missedWords =
    spokenSet.size > 0
      ? targetWords.filter((w) => !spokenSet.has(w.toLowerCase())).slice(0, 3)
      : [];
  const fixPoints: string[] = [];
  if (missedWords.length > 0) {
    fixPoints.push(`Các từ cần đọc rõ hơn: ${missedWords.join(', ')}`);
  }
  if (endingClusterWords.length > 0) {
    fixPoints.push(
      `Giữ chắc âm cuối (/s/, /t/, /d/, /ed/) ở các từ: ${endingClusterWords.join(', ')}`
    );
  }
  fixPoints.push('Hãy thử gửi lại sau vài giây để Cô My nghe trực tiếp bản thu âm chấm phát âm chi tiết từng âm vị nhé!');

  return {
    provider: 'offline-local-coach',
    score: localScore,
    heardTranscript: spoken || targetSentence,
    mentorReplyVi: `Mình vừa rà nhanh lượt đọc Shadowing câu "${targetSentence}" ở chế độ cục bộ nè! ${
      missedWords.length > 0
        ? `Bạn chú ý đọc rõ lại mấy từ "${missedWords.join(', ')}" và giữ chắc âm cuối nha.`
        : 'Nhịp đọc tổng thể khá đều rồi — nhớ nhấn mạnh trọng âm ở các từ mang nghĩa và bật rõ âm cuối nhé!'
    }`,
    fixPoints,
  };
}

export function buildOfflineLeechFallback(word: string, meaning: string, userSentence: string) {
  return {
    provider: 'offline-coach',
    mentorReplyVi: userSentence
      ? `Rồi mình thấy bạn đặt câu với từ "${word}" rồi nè! Đọc to câu đó lên 2 lần gắn với hình ảnh đời thật của bạn là từ này dính chặt vào trí nhớ luôn. Bạn thử gửi lại sau vài giây để Cô My sửa ngữ pháp chuẩn bản xứ cho bạn nha!`
      : `Từ "${word}" (${meaning || 'từ khó nhớ'}) hay trượt là chuyện bình thường! Thay vì học vẹt, bạn thử đặt ngay 1 câu ngắn kể về bản thân có dùng từ "${word}" đi, gửi xuống đây mình xem cùng!`,
    collocations: [`use ${word} naturally`],
    memoryHookVi: `Gắn "${word}" với 1 tình huống thật hôm nay bạn vừa trải qua.`,
  };
}
