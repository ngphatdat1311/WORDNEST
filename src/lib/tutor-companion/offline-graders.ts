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

export interface WritingEvalOptions {
  taskType?: string;
  prompt?: string;
  targetWords?: number;
}

function isToeicPictureSentenceTask(
  taskLabel: string,
  options?: WritingEvalOptions
): boolean {
  if (/picture\s*sentence|picture_sentence/i.test(taskLabel)) return true;
  if (/toeic\s*writing\s*q[1-5]\b/i.test(taskLabel)) return true;
  if (/\bq[1-5]\b.*picture/i.test(taskLabel)) return true;
  if (options?.taskType && /picture_sentence/i.test(options.taskType)) return true;
  if (
    options?.prompt &&
    /\bwrite\s+one\b[\s\S]{0,80}\b(?:sentence|picture)\b/i.test(options.prompt)
  ) {
    return true;
  }
  if (
    typeof options?.targetWords === 'number' &&
    options.targetWords > 0 &&
    options.targetWords <= 35 &&
    /toeic/i.test(taskLabel)
  ) {
    return true;
  }
  return false;
}

export function evaluateWritingLocally(
  taskLabel: string,
  essay: string,
  wordCount: number,
  options?: WritingEvalOptions
): WritingEvalResult {
  const trimmedEssay = essay.trim();
  const words = trimmedEssay.split(/\s+/).filter(Boolean);
  const resolvedWordCount =
    typeof wordCount === 'number' && Number.isFinite(wordCount) && wordCount >= 0
      ? wordCount
      : words.length;
  const sentences = trimmedEssay
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const cleanWords = words.map((w) => w.toLowerCase().replace(/[^a-z']/g, '')).filter(Boolean);
  const uniqueRatio = cleanWords.length > 0 ? new Set(cleanWords).size / cleanWords.length : 0;
  // Coherence / real-prose heuristic: genuine English prose contains common function words
  const commonFunctionWords = new Set([
    'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'to', 'of', 'in', 'on', 'at', 'for',
    'with', 'that', 'this', 'it', 'as', 'by', 'from', 'or', 'and', 'but', 'not', 'have', 'has',
    'can', 'will', 'would', 'should', 'they', 'their', 'we', 'our', 'his', 'her', 'its', 'people',
    'more', 'than', 'beside', 'near', 'under', 'over', 'around', 'into', 'onto', 'while', 'although',
  ]);
  const functionHitRatio =
    cleanWords.length > 0
      ? cleanWords.filter((w) => commonFunctionWords.has(w)).length / cleanWords.length
      : 0;

  // Dedicated TOEIC Writing Q1–Q5 (Write a Sentence Based on a Picture) rubric:
  // Natural single sentence of ~8–35 words; NEVER apply IELTS Academic 150–250 word penalties.
  if (isToeicPictureSentenceTask(taskLabel, options)) {
    const looksGibberishOrEmpty =
      resolvedWordCount < 4 ||
      sentences.length === 0 ||
      (functionHitRatio < 0.1 && !/\b(?:is|are|was|were|has|have|had|\w+ing|\w+ed)\b/i.test(trimmedEssay));

    const startsCapitalized = /^[A-Z]/.test(trimmedEssay);
    const endsPunctuated = /[.!?]$/.test(trimmedEssay);
    const isSingleSentence = sentences.length === 1;
    const hasVerbStructure =
      /\b(?:is|are|was|were|has|have|had|be|been|can|will|would|should|do|does|did|\w+ing|\w+ed|\w+s)\b/i.test(
        trimmedEssay
      );
    const hasRichModifierOrClause =
      /\b(although|while|because|which|who|where|wearing|holding|beside|behind|between|inside|outside|under|around|carefully|neatly|patiently|next to|in front of)\b/i.test(
        trimmedEssay
      );
    const inIdealLength = resolvedWordCount >= 8 && resolvedWordCount <= 35;

    let tr = 3.0;
    let cc = 3.0;
    let lr = 3.5;
    let gra = 3.0;

    if (!looksGibberishOrEmpty) {
      tr = clampBand(
        inIdealLength && isSingleSentence && hasVerbStructure
          ? resolvedWordCount >= 10 && resolvedWordCount <= 30
            ? 7.0
            : 6.5
          : resolvedWordCount >= 5
            ? 5.5
            : 4.5
      );
      cc = clampBand(
        isSingleSentence && startsCapitalized && endsPunctuated
          ? 7.0
          : isSingleSentence
            ? 6.5
            : 5.5
      );
      lr = clampBand(
        inIdealLength && uniqueRatio >= 0.65
          ? 6.5
          : resolvedWordCount >= 6
            ? 6.0
            : 5.0
      );
      gra = clampBand(
        hasVerbStructure && hasRichModifierOrClause && isSingleSentence
          ? 7.0
          : hasVerbStructure
            ? 6.5
            : 5.0
      );
    }

    const avg = Math.round(((tr + cc + lr + gra) / 4) * 2) / 2;

    const strengths: string[] = [];
    if (!looksGibberishOrEmpty) {
      if (inIdealLength) {
        strengths.push(
          `Độ dài câu tự nhiên (${resolvedWordCount} từ), nằm đúng khung chuẩn 8–35 từ của TOEIC Writing Q1–Q5.`
        );
      }
      if (isSingleSentence && hasVerbStructure) {
        strengths.push('Đúng yêu cầu viết 1 câu hoàn chỉnh có chủ ngữ và động từ rõ ràng.');
      }
      if (hasRichModifierOrClause) {
        strengths.push('Biết mở rộng câu bằng cụm giới từ/trạng từ hoặc mệnh đề phụ giúp mô tả tranh sinh động hơn.');
      }
      if (strengths.length === 0) {
        strengths.push('Đã tạo được câu tiếng Anh mô tả ngữ cảnh tranh.');
      }
    } else {
      strengths.push(
        'Câu hiện tại quá ngắn hoặc chưa đủ cấu trúc chủ ngữ – động từ hoàn chỉnh theo yêu cầu TOEIC Writing Q1–Q5.'
      );
    }

    const fixes: Array<{ original: string; upgraded: string; reasonVi: string }> = [];
    if (!looksGibberishOrEmpty) {
      if (!isSingleSentence) {
        fixes.push({
          original: trimmedEssay.slice(0, 140),
          upgraded: sentences.slice(0, 2).join(', while ').replace(/,\s*while\s+([A-Z])/, (_, c: string) => `, while ${c.toLowerCase()}`) + '.',
          reasonVi:
            'TOEIC Writing Q1–Q5 yêu cầu viết DUY NHẤT 1 câu hoàn chỉnh — hãy gộp các ý thành 1 câu bằng liên từ hoặc mệnh đề quan hệ.',
        });
      }
      if (!startsCapitalized || !endsPunctuated) {
        const normalized = `${trimmedEssay.charAt(0).toUpperCase()}${trimmedEssay.slice(1)}${endsPunctuated ? '' : '.'}`;
        fixes.push({
          original: trimmedEssay.slice(0, 140),
          upgraded: normalized.slice(0, 160),
          reasonVi:
            'Chú ý viết hoa chữ cái đầu câu và kết thúc bằng dấu chấm (.) để không mất điểm hình thức câu trong TOEIC Writing Q1–Q5.',
        });
      }
      if (resolvedWordCount < 8) {
        fixes.push({
          original: trimmedEssay.slice(0, 140),
          upgraded: `${trimmedEssay.replace(/[.!?]+$/, '')} in the office.`,
          reasonVi:
            'Câu hơi ngắn so với mức tự nhiên 8–35 từ; thêm cụm chỉ nơi chốn hoặc trạng từ miêu tả hành động sẽ giúp đạt trọn 3/3 điểm.',
        });
      } else if (resolvedWordCount > 35) {
        fixes.push({
          original: trimmedEssay.slice(0, 140),
          upgraded: words.slice(0, 22).join(' ').replace(/[,;:\s]+$/, '') + '.',
          reasonVi:
            'Câu hơi dài cho dạng TOEIC Writing Q1–Q5 (nên gọn trong 8–35 từ) để tránh lỗi ngữ pháp rườm rà.',
        });
      }
    }

    const mentorReplyVi = looksGibberishOrEmpty
      ? `Chế độ chấm cục bộ nhận thấy câu viết (${resolvedWordCount} từ) chưa thành 1 câu tiếng Anh hoàn chỉnh theo chuẩn ${taskLabel}. Bạn hãy viết 1 câu rõ chủ ngữ – động từ (khoảng 10–20 từ) có đủ cả 2 từ gợi ý rồi gửi lại để Cô My chấm chi tiết hơn nhé!`
      : `Mình vừa chấm nhanh câu ${taskLabel} dài ${resolvedWordCount} từ theo chuẩn TOEIC Writing Q1–Q5 (khung 8–35 từ)! ${
          inIdealLength && isSingleSentence
            ? 'Độ dài câu tự nhiên và đúng cấu trúc 1 câu hoàn chỉnh rồi đó — nhớ kiểm tra kỹ xem đã dùng đủ cả 2 từ khóa đề bài yêu cầu và chia đúng thì chưa nhé.'
            : !isSingleSentence
              ? 'Lưu ý dạng Q1–Q5 chỉ được viết đúng 1 câu duy nhất, hãy gộp lại thành 1 câu hoàn chỉnh nhé.'
              : resolvedWordCount < 8
                ? 'Câu hơi ngắn một chút — bạn có thể thêm 1 cụm nơi chốn hoặc trạng từ để câu mô tả tranh đầy đủ hơn.'
                : 'Câu hơi dài hơn khung gọn 8–35 từ — nên rút gọn để câu sắc nét và hạn chế lỗi ngữ pháp.'
        } Bạn có thể thử bấm chấm lại sau vài giây để Cô My đối chiếu trực tiếp 2 từ khóa bắt buộc và ngữ cảnh tranh nhé!`;

    return {
      provider: 'offline-local-coach',
      estimatedBand: avg,
      wordCount: resolvedWordCount,
      criteria: { taskResponse: tr, coherence: cc, lexical: lr, grammar: gra },
      mentorReplyVi,
      strengthsVi: strengths,
      fixes: fixes.slice(0, 4),
      band8SampleParagraph: '',
    };
  }

  const looksGibberishOrFragment =
    functionHitRatio < 0.12 || sentences.length === 0 || (resolvedWordCount >= 20 && sentences.length === 1 && resolvedWordCount > 55);

  const linkers =
    trimmedEssay.match(
      /\b(however|although|furthermore|moreover|consequently|therefore|nevertheless|whereas|in addition|on the other hand|for instance|for example|despite|while)\b/gi
    ) || [];

  const isToeicWriting = /toeic/i.test(taskLabel);
  const isToeicEmail = isToeicWriting && /\b(q[67]|email|memo)\b/i.test(taskLabel);
  const targetWords =
    typeof options?.targetWords === 'number' && options.targetWords > 0
      ? options.targetWords
      : isToeicEmail
        ? 110
        : isToeicWriting
          ? 300
          : /task 1/i.test(taskLabel)
            ? 150
            : 250;
  const tr = looksGibberishOrFragment
    ? 3.0
    : clampBand(resolvedWordCount >= targetWords * 0.85 ? 6.5 : resolvedWordCount >= 80 ? 5.5 : 4.5);
  const cc = looksGibberishOrFragment
    ? 3.0
    : clampBand(linkers.length >= 3 && sentences.length >= 4 ? 6.5 : linkers.length >= 1 && sentences.length >= 2 ? 5.5 : 4.5);
  const lr = looksGibberishOrFragment
    ? 3.5
    : clampBand(uniqueRatio >= 0.6 && resolvedWordCount >= 80 ? 6.0 : 5.0);
  const gra = looksGibberishOrFragment
    ? 3.0
    : clampBand(sentences.length >= 3 && /\b(which|although|whereas|because|while|that)\b/i.test(trimmedEssay) ? 6.0 : 5.0);
  const avg = Math.round(((tr + cc + lr + gra) / 4) * 2) / 2;

  const strengths: string[] = [];
  if (!looksGibberishOrFragment) {
    if (linkers.length > 0) strengths.push(`Đã biết dùng từ nối mạch văn (${Array.from(new Set(linkers.map((l) => l.toLowerCase()))).slice(0, 3).join(', ')}).`);
    if (uniqueRatio >= 0.6) strengths.push('Độ đa dạng từ vựng ổn, ít lặp từ đơn điệu.');
    if (strengths.length === 0) strengths.push('Đã triển khai được câu hoàn chỉnh bằng tiếng Anh.');
  } else {
    strengths.push('Bài viết hiện chưa đủ cấu trúc câu mạch lạc — cần viết lại câu có chủ ngữ, động từ và luận điểm rõ ràng.');
  }

  const fixes: Array<{ original: string; upgraded: string; reasonVi: string }> = [];
  const styleLabel = isToeicWriting ? 'TOEIC Writing công sở' : 'IELTS Academic';
  const weakPhrases: Array<[RegExp, string, string]> = [
    [/\bvery good\b/i, 'highly effective / beneficial', `Tránh "very good" trong ${styleLabel}, thay bằng tính từ chuyên nghiệp mạnh hơn.`],
    [/\ba lot of\b/i, 'a significant number of / substantial', '"a lot of" mang văn phong nói; đổi sang cụm trang trọng hơn giúp tăng điểm từ vựng.'],
    [/\bvery important\b/i, 'crucial / indispensable', 'Thay "very important" bằng "crucial" hoặc "indispensable" để nâng điểm từ vựng.'],
    [/\bbig\b/i, 'considerable / substantial', `Trong văn viết ${styleLabel} nên thay "big" bằng "considerable" hoặc "substantial".`],
  ];
  for (const [re, upgraded, reasonVi] of weakPhrases) {
    const hit = trimmedEssay.match(re);
    if (hit) {
      fixes.push({ original: hit[0], upgraded, reasonVi });
    }
  }
  if (fixes.length === 0 && sentences[0] && !looksGibberishOrFragment && !isToeicEmail) {
    fixes.push({
      original: sentences[0].slice(0, 140),
      upgraded: `It is widely argued that ${sentences[0].charAt(0).toLowerCase()}${sentences[0].slice(1, 140)}.`,
      reasonVi: isToeicWriting
        ? 'Mở đầu bằng cấu trúc khách quan trang trọng giúp tăng tính thuyết phục cho bài luận TOEIC Writing.'
        : 'Mở đầu bằng cấu trúc khách quan học thuật giúp tăng điểm Grammatical Range & Task Response.',
    });
  }

  return {
    provider: 'offline-local-coach',
    estimatedBand: avg,
    wordCount: resolvedWordCount,
    criteria: { taskResponse: tr, coherence: cc, lexical: lr, grammar: gra },
    mentorReplyVi: looksGibberishOrFragment
      ? `Chế độ chấm cục bộ phát hiện đoạn viết (${resolvedWordCount} từ) chưa tạo thành câu văn tiếng Anh mạch lạc đúng chuẩn ${taskLabel}. Bạn hãy viết ít nhất 2–3 đoạn văn rõ luận điểm (mở bài – thân bài – ví dụ) rồi thử gửi lại sau vài giây để Cô My sửa chi tiết từng câu nhé!`
      : `Mình vừa chấm nhanh bài ${taskLabel} dài ${resolvedWordCount} từ ở chế độ cục bộ nè! ${
          resolvedWordCount < targetWords * 0.7
            ? `Điểm cần lưu ý nhất là độ dài mới đạt ${resolvedWordCount}/${targetWords} từ, nên triển khai thêm 1 đoạn ví dụ cụ thể.`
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
