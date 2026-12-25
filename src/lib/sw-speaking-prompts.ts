import type { SpeakingPromptItem } from './sw-prompt-types.ts';

export const SPEAKING_PROMPTS: readonly SpeakingPromptItem[] = [
  // ═══ PART 1 (4 prompts) ═══
  {
    id: 'sp-p1-work',
    partType: 'part1',
    partLabel: 'IELTS Speaking Part 1',
    topic: 'Work, Study & Daily Routine',
    question:
      'What part of your daily study or work routine do you enjoy the most, and why?',
    targetSec: 40,
    outlineVi: [
      'Trả lời thẳng khoảnh khắc bạn thích nhất trong ngày (VD: buổi sáng yên tĩnh hoặc khung 20 phút ôn tập buổi tối).',
      'Nêu 1–2 lý do cụ thể (đầu óc minh mẫn, không bị tin nhắn làm phiền, thấy rõ tiến bộ).',
      'Chốt bằng 1 thói quen nhỏ đi kèm (uống cà phê nóng, nghe bài ngắn hoặc ghi chú 3 mục tiêu).',
    ],
    bandVocab: [
      { word: 'morning ritual', phonetic: '/ˈmɔː.nɪŋ ˈrɪtʃ.u.əl/', meaning: 'thói quen đều đặn mỗi sáng', example: 'My favorite morning ritual is reviewing flashcards over black coffee.', type: 'phrase', level: 'medium' },
      { word: 'uninterrupted focus', phonetic: '/ˌʌn.ɪn.təˈrʌp.tɪd ˈfəʊ.kəs/', meaning: 'sự tập trung liền mạch không gián đoạn', example: 'Early mornings give me an hour of uninterrupted focus before messages arrive.', type: 'phrase', level: 'hard' },
      { word: 'wind down', phonetic: '/waɪnd daʊn/', meaning: 'thư giãn thả lỏng sau ngày dài', example: 'Listening to a short podcast helps me wind down after work.', type: 'phrase', level: 'medium' },
      { word: 'set the tone', phonetic: '/set ðə təʊn/', meaning: 'tạo nhịp điệu, khởi đầu tinh thần', example: 'Finishing one key task early sets a positive tone for the rest of the day.', type: 'phrase', level: 'hard' },
      { word: 'crystal clear', phonetic: '/ˌkrɪs.təl ˈklɪər/', meaning: 'minh mẫn, rõ ràng rành mạch', example: 'My mind feels crystal clear right after a brisk walk.', type: 'phrase', level: 'medium' },
      { word: 'distraction-free', phonetic: '/dɪˈstræk.ʃən friː/', meaning: 'không bị xao nhãng', example: 'Putting my phone in another room creates a distraction-free desk.', type: 'adj', level: 'medium' },
      { word: 'tangible progress', phonetic: '/ˈtæn.dʒə.bəl ˈprəʊ.ɡres/', meaning: 'tiến bộ rõ rệt nhìn thấy được', example: 'Checking off small milestones gives me a sense of tangible progress.', type: 'phrase', level: 'hard' },
      { word: 'stick to a schedule', phonetic: '/stɪk tuː ə ˈʃed.juːl/', meaning: 'bám sát lịch trình đã định', example: 'Keeping sessions short makes it much easier to stick to a schedule.', type: 'phrase', level: 'medium' },
    ],
    sampleAnswer:
      'Honestly, the part I look forward to most is my quiet morning ritual right before the rest of the household wakes up. For about thirty minutes, my mind feels crystal clear and I can enjoy uninterrupted focus without notifications popping up. I usually brew a warm cup of tea, map out three priorities, and review a short set of English phrases. Starting on a calm, distraction-free note sets the tone for the entire day and gives me a real sense of tangible progress.',
  },
  {
    id: 'sp-p1-tech',
    partType: 'part1',
    partLabel: 'IELTS Speaking Part 1',
    topic: 'Technology & AI Learning',
    question:
      'Do you prefer learning new skills from an online tool or from a human teacher? Why?',
    targetSec: 45,
    outlineVi: [
      'Đưa ra lựa chọn cân bằng hoặc nghiêng rõ 1 phía (VD: kết hợp cả hai — công cụ số để luyện mỗi ngày, thầy cô để chỉnh lỗi sâu).',
      'Nêu lợi thế nổi bật của ứng dụng (chủ động giờ giấc, phản hồi tức thì, không ngại sai).',
      'Nêu điểm không thể thay thế của giáo viên (cảm hứng, điều chỉnh theo tính cách người học).',
    ],
    bandVocab: [
      { word: 'at my own pace', phonetic: '/æt maɪ əʊn peɪs/', meaning: 'theo nhịp độ riêng của bản thân', example: 'Online modules let me pause and replay explanations at my own pace.', type: 'phrase', level: 'medium' },
      { word: 'instant feedback', phonetic: '/ˈɪn.stənt ˈfiːd.bæk/', meaning: 'phản hồi sửa lỗi tức thì', example: 'Getting instant feedback on pronunciation saves hours of guesswork.', type: 'phrase', level: 'medium' },
      { word: 'blended approach', phonetic: '/ˈblen.dɪd əˈprəʊtʃ/', meaning: 'cách học kết hợp hai phương pháp', example: 'A blended approach combines daily app drills with weekly mentoring.', type: 'phrase', level: 'hard' },
      { word: 'tailor explanations', phonetic: '/ˈteɪ.lər ˌek.spləˈneɪ.ʃənz/', meaning: 'điều chỉnh cách giảng sát từng học viên', example: 'Experienced teachers can tailor explanations when they see a puzzled face.', type: 'phrase', level: 'hard' },
      { word: 'judgment-free', phonetic: '/ˈdʒʌdʒ.mənt friː/', meaning: 'thoải mái không lo bị phán xét', example: 'Practicing with a voice coach feels judgment-free when you are shy.', type: 'adj', level: 'hard' },
      { word: 'stay accountable', phonetic: '/steɪ əˈkaʊn.tə.bəl/', meaning: 'giữ kỷ luật và trách nhiệm học tập', example: 'Regular check-ins with a mentor help me stay accountable.', type: 'phrase', level: 'hard' },
      { word: 'hands-on guidance', phonetic: '/ˌhændzˈɒn ˈɡaɪ.dəns/', meaning: 'sự hướng dẫn cầm tay chỉ việc thực tế', example: 'Complex speaking habits often require hands-on guidance from a tutor.', type: 'phrase', level: 'medium' },
      { word: 'best of both worlds', phonetic: '/best əv bəʊθ wɜːldz/', meaning: 'tận dụng trọn ưu điểm của cả hai bên', example: 'Pairing digital practice with live feedback gives learners the best of both worlds.', type: 'phrase', level: 'medium' },
    ],
    sampleAnswer:
      'If I had to choose, I actually favor a blended approach because it gives me the best of both worlds. For daily drills like vocabulary or listening, an online tool is unbeatable—I can practice at my own pace in a completely judgment-free environment and receive instant feedback. However, whenever I hit a plateau, nothing replaces a human teacher who can read my hesitation, tailor explanations on the spot, and keep me accountable.',
  },
  {
    id: 'sp-p1-hometown',
    partType: 'part1',
    partLabel: 'IELTS Speaking Part 1',
    topic: 'Hometown & Urban Changes',
    question:
      'How has your hometown or neighborhood changed over the past few years?',
    targetSec: 45,
    outlineVi: [
      'Nêu nhận xét tổng quan: khu vực thay đổi khá rõ nét, năng động hơn nhưng cũng đông đúc hơn.',
      'Kể 1 thay đổi tích cực cụ thể (quán cà phê, công viên, đường xá, tiện ích mở rộng).',
      'Nêu 1 mặt hạn chế nhẹ (giờ cao điểm kẹt xe hoặc mất đi chút yên bình xưa).',
    ],
    bandVocab: [
      { word: 'undergone a transformation', phonetic: '/ˌʌn.dəˈɡɒn ə ˌtræns.fəˈmeɪ.ʃən/', meaning: 'trải qua sự lột xác thay đổi lớn', example: 'My neighborhood has undergone a noticeable transformation in five years.', type: 'phrase', level: 'hard' },
      { word: 'vibrant atmosphere', phonetic: '/ˈvaɪ.brənt ˈæt.mə.sfɪər/', meaning: 'bầu không khí sôi động giàu sức sống', example: 'New bookstores and cafes brought a vibrant atmosphere to the riverfront.', type: 'phrase', level: 'medium' },
      { word: 'close-knit community', phonetic: '/ˌkləʊsˈnɪt kəˈmjuː.nə.ti/', meaning: 'cộng đồng hàng xóm gắn bó thân tình', example: 'Despite rapid growth, it still feels like a warm, close-knit community.', type: 'phrase', level: 'hard' },
      { word: 'bustling', phonetic: '/ˈbʌs.lɪŋ/', meaning: 'nhộn nhịp, tấp nập', example: 'What used to be a quiet lane is now a bustling street full of eateries.', type: 'adj', level: 'medium' },
      { word: 'green spaces', phonetic: '/ɡriːn ˈspeɪ.sɪz/', meaning: 'không gian cây xanh công viên', example: 'Local planners added shaded green spaces where families stroll at dusk.', type: 'phrase', level: 'medium' },
      { word: 'rush-hour traffic', phonetic: '/ˈrʌʃ.aʊər ˈtræf.ɪk/', meaning: 'giao thông giờ cao điểm', example: 'The main downside is heavier rush-hour traffic around six in the evening.', type: 'phrase', level: 'medium' },
      { word: 'spring up', phonetic: '/sprɪŋ ʌp/', meaning: 'mọc lên nhanh chóng (quán xá/tòa nhà)', example: 'Cozy study cafes have sprung up on nearly every corner.', type: 'phrase', level: 'medium' },
      { word: 'retain its charm', phonetic: '/rɪˈteɪn ɪts tʃɑːm/', meaning: 'giữ lại nét duyên dáng vốn có', example: 'Thankfully, the old market square has managed to retain its charm.', type: 'phrase', level: 'hard' },
    ],
    sampleAnswer:
      'My neighborhood has undergone quite a transformation over the last five years. It used to be a sleepy residential area, whereas now cozy cafes, convenience stores, and small gyms have sprung up on almost every street, creating a really vibrant atmosphere. On the downside, rush-hour traffic has definitely become noisier. Even so, the riverside park was recently renovated with more green spaces, so the area still manages to retain its charm.',
  },
  {
    id: 'sp-p1-reading',
    partType: 'part1',
    partLabel: 'IELTS Speaking Part 1',
    topic: 'Reading & Free Time',
    question:
      'Do you prefer reading paper books or reading on digital devices, and why?',
    targetSec: 40,
    outlineVi: [
      'Nêu sở thích rõ ràng (VD: sách giấy khi thư giãn buổi tối, thiết bị số khi di chuyển hoặc tra từ).',
      'Mô tả cảm giác trải nghiệm (mùi giấy, đỡ mỏi mắt vs gọn nhẹ, tra nghĩa tức thì).',
      'Nêu 1 ví dụ thói quen đọc gần đây của bạn.',
    ],
    bandVocab: [
      { word: 'tactile experience', phonetic: '/ˈtæk.taɪl ɪkˈspɪə.ri.əns/', meaning: 'trải nghiệm cầm chạm thực tế', example: 'Turning physical pages gives a tactile experience no tablet can mimic.', type: 'phrase', level: 'hard' },
      { word: 'eye strain', phonetic: '/aɪ streɪn/', meaning: 'mỏi mắt do nhìn màn hình', example: 'Switching to paper at night spares me from digital eye strain.', type: 'phrase', level: 'medium' },
      { word: 'immerse myself in', phonetic: '/ɪˈmɜːs maɪˈself ɪn/', meaning: 'đắm chìm hoàn toàn vào', example: 'Without pop-up alerts, I can immerse myself in a novel for hours.', type: 'phrase', level: 'hard' },
      { word: 'portability', phonetic: '/ˌpɔː.təˈbɪl.ə.ti/', meaning: 'tính gọn nhẹ dễ mang theo', example: 'For commuting, e-readers win easily thanks to their portability.', type: 'noun', level: 'medium' },
      { word: 'jot down notes', phonetic: '/dʒɒt daʊn nəʊts/', meaning: 'ghi chú nhanh bên lề', example: 'I love keeping a pencil handy to jot down notes in the margins.', type: 'phrase', level: 'medium' },
      { word: 'look up instantly', phonetic: '/lʊk ʌp ˈɪn.stənt.li/', meaning: 'tra cứu nghĩa ngay lập tức', example: 'Digital articles let me look up unfamiliar idioms instantly.', type: 'phrase', level: 'medium' },
      { word: 'unwind before bed', phonetic: '/ʌnˈwaɪnd bɪˈfɔːr bed/', meaning: 'thư giãn trước giờ đi ngủ', example: 'Reading twenty pages of a paperback helps me unwind before bed.', type: 'phrase', level: 'medium' },
      { word: 'page-turner', phonetic: '/ˈpeɪdʒˌtɜː.nər/', meaning: 'cuốn sách hấp dẫn đọc không dứt ra được', example: 'The biography I finished last weekend was a genuine page-turner.', type: 'noun', level: 'hard' },
    ],
    sampleAnswer:
      'I genuinely enjoy both, depending on the situation, though my heart leans toward paper books. There is something comforting about the tactile experience of holding a book and jotting down notes in the margin, and it helps me unwind before bed without extra eye strain. That said, when I am studying English articles or traveling light, digital devices are hard to beat for portability and the ability to look up new vocabulary instantly.',
  },

  // ═══ PART 2 — CUE CARDS (4 prompts) ═══
  {
    id: 'sp-p2-skill',
    partType: 'part2',
    partLabel: 'IELTS Speaking Part 2 (Cue Card)',
    topic: 'A Difficult Skill You Learned',
    question:
      'Describe a practical skill that took you a long time to learn.',
    cuePoints: [
      'What the skill was and when you started learning it',
      'What challenges you faced along the way',
      'How you overcame those obstacles',
      'Explain why this skill is valuable to you today',
    ],
    targetSec: 120,
    outlineVi: [
      'Mở đầu (15 giây): Giới thiệu kỹ năng (VD: nghe nói tiếng Anh tự nhiên / thuyết trình trước đám đông / nấu ăn) và bối cảnh bắt đầu.',
      'Khó khăn (35 giây): Kể 2 trở ngại thật (ngại nói sai, nghe người bản xứ bị nuốt âm, hay bỏ cuộc giữa chừng).',
      'Cách vượt qua (40 giây): Chia nhỏ 20 phút mỗi ngày, luyện nói nhại (shadowing), ghi âm tự nghe lại lỗi.',
      'Giá trị hiện tại (30 giây): Mang lại sự tự tin, mở cơ hội học tập/công việc và rèn tính kiên trì.',
    ],
    bandVocab: [
      { word: 'steep learning curve', phonetic: '/stiːp ˈlɜː.nɪŋ kɜːv/', meaning: 'giai đoạn đầu học rất khó và dốc', example: 'Mastering natural pronunciation involved a steep learning curve at first.', type: 'phrase', level: 'hard' },
      { word: 'hit a plateau', phonetic: '/hɪt ə ˈplæt.əʊ/', meaning: 'rơi vào giai đoạn chững lại không thấy tiến bộ', example: 'After three months I hit a plateau and nearly lost motivation.', type: 'phrase', level: 'hard' },
      { word: 'break it down', phonetic: '/breɪk ɪt daʊn/', meaning: 'chia nhỏ mục tiêu lớn thành từng phần', example: 'The turning point came when I decided to break it down into fifteen-minute drills.', type: 'phrase', level: 'medium' },
      { word: 'consistent effort', phonetic: '/kənˈsɪs.tənt ˈef.ət/', meaning: 'nỗ lực đều đặn bền bỉ', example: 'Small, consistent effort beats occasional marathon cramming every time.', type: 'phrase', level: 'medium' },
      { word: 'push through', phonetic: '/pʊʃ θruː/', meaning: 'kiên trì vượt qua giai đoạn nản', example: 'Supportive feedback gave me the confidence to push through self-doubt.', type: 'phrase', level: 'medium' },
      { word: 'pay dividends', phonetic: '/peɪ ˈdɪv.ɪ.dendz/', meaning: 'mang lại trái ngọt xứng đáng về sau', example: 'Those quiet daily sessions eventually paid huge dividends in job interviews.', type: 'phrase', level: 'hard' },
      { word: 'second nature', phonetic: '/ˌsek.ənd ˈneɪ.tʃər/', meaning: 'trở thành phản xạ tự nhiên như bản năng', example: 'Once I practiced enough, forming clear sentences became second nature.', type: 'phrase', level: 'hard' },
      { word: 'sense of accomplishment', phonetic: '/sens əv əˈkʌm.plɪʃ.mənt/', meaning: 'cảm giác tự hào vì chinh phục được', example: 'Holding my first smooth English conversation brought an unforgettable sense of accomplishment.', type: 'phrase', level: 'medium' },
    ],
    sampleAnswer:
      'One practical skill that took me quite a long time to build is speaking English confidently at a natural pace. I started taking it seriously about two years ago when I realized I could read articles fairly well, yet I froze whenever I had to speak aloud. At the beginning, it was a steep learning curve: native speakers seemed to link words together so quickly, and after a couple of months I hit a frustrating plateau. What finally helped me push through was changing my strategy. Instead of cramming on weekends, I broke practice down into twenty minutes every single evening—shadowing short talks, recording my own voice, and fixing one pronunciation habit at a time. Gradually, structuring my thoughts in English became second nature. Today, that consistent effort has paid real dividends, not only opening up better career opportunities but also giving me a deep sense of accomplishment.',
  },
  {
    id: 'sp-p2-journey',
    partType: 'part2',
    partLabel: 'IELTS Speaking Part 2 (Cue Card)',
    topic: 'A Memorable Trip or Place',
    question:
      'Describe a memorable trip you took that turned out differently from what you expected.',
    cuePoints: [
      'Where you went and who you traveled with',
      'What you originally planned to do',
      'What unexpected event happened',
      'Explain why you still remember this trip fondly',
    ],
    targetSec: 120,
    outlineVi: [
      'Mở đầu: Giới thiệu chuyến đi (VD: chuyến đi Đà Lạt / Hội An cùng nhóm bạn thân) và kế hoạch ban đầu dày đặc.',
      'Sự cố bất ngờ: Mưa lớn kéo dài khiến toàn bộ lịch trình ngoài trời bị hủy.',
      'Cách xoay chuyển: Ngồi quán nhỏ trò chuyện, nấu ăn cùng người dân địa phương, khám phá nhịp sống chậm.',
      'Cảm xúc đọng lại: Học được cách tận hưởng khoảnh khắc hiện tại thay vì chạy theo lịch trình chụp ảnh.',
    ],
    bandVocab: [
      { word: 'packed itinerary', phonetic: '/pækt aɪˈtɪn.ər.ər.i/', meaning: 'lịch trình dày đặc kín mít', example: 'We arrived with a packed itinerary covering twelve sightseeing spots.', type: 'phrase', level: 'hard' },
      { word: 'torrential rain', phonetic: '/təˈren.ʃəl reɪn/', meaning: 'cơn mưa như trút nước', example: 'Unexpected torrential rain forced us to cancel our mountain hike.', type: 'phrase', level: 'hard' },
      { word: 'blessing in disguise', phonetic: '/ˈbles.ɪŋ ɪn dɪsˈɡaɪz/', meaning: 'trong cái rủi có cái may', example: 'Losing our original plan turned out to be a blessing in disguise.', type: 'phrase', level: 'hard' },
      { word: 'off the beaten track', phonetic: '/ɒf ðə ˌbiː.tən ˈtræk/', meaning: 'nơi ít khách du lịch, mộc mạc yên tĩnh', example: 'Our host pointed us toward a tiny noodle shop off the beaten track.', type: 'phrase', level: 'hard' },
      { word: 'soak up the atmosphere', phonetic: '/səʊk ʌp ði ˈæt.mə.sfɪər/', meaning: 'tận hưởng trọn vẹn không khí nơi đó', example: 'We spent the afternoon sipping hot ginger tea to soak up the atmosphere.', type: 'phrase', level: 'hard' },
      { word: 'hospitality', phonetic: '/ˌhɒs.pɪˈtæl.ə.ti/', meaning: 'lòng hiếu khách ấm áp', example: 'The warm hospitality of the local family made us feel right at home.', type: 'noun', level: 'medium' },
      { word: 'go with the flow', phonetic: '/ɡəʊ wɪð ðə fləʊ/', meaning: 'linh hoạt thuận theo tình huống', example: 'That weekend taught me to relax and go with the flow when plans shift.', type: 'phrase', level: 'medium' },
      { word: 'lasting impression', phonetic: '/ˈlɑː.stɪŋ ɪmˈpreʃ.ən/', meaning: 'ấn tượng sâu đậm khó phai', example: 'The quiet conversations by the rain-streaked window left a lasting impression.', type: 'phrase', level: 'medium' },
    ],
    sampleAnswer:
      'A couple of summers ago, I went on a three-day getaway to a highland town with two close university friends. We had planned a packed itinerary full of sunrise viewpoints and outdoor treks. However, the moment we checked into our homestay, torrential rain poured down and barely stopped for forty-eight hours, forcing us to scrap every outdoor activity. Surprisingly, that disruption became a blessing in disguise. Instead of rushing from one tourist spot to another, we stayed in, cooked hotpot with the hosts, and wandered into a quiet wooden cafe off the beaten track just to soak up the misty atmosphere. The warmth and hospitality we experienced, along with hours of unhurried conversation, left a lasting impression. It reminded me that the best travel memories often happen when you let go of rigid schedules and simply go with the flow.',
  },
  {
    id: 'sp-p2-mentor',
    partType: 'part2',
    partLabel: 'IELTS Speaking Part 2 (Cue Card)',
    topic: 'An Influential Teacher or Mentor',
    question:
      'Describe a teacher or mentor who had a positive influence on your learning.',
    cuePoints: [
      'Who this person is and how you met them',
      'What subject or skill they taught you',
      'What made their teaching style special',
      'Explain how they changed your attitude toward learning',
    ],
    targetSec: 120,
    outlineVi: [
      'Giới thiệu người thầy/cô hoặc đàn anh/chị đã hướng dẫn bạn vào giai đoạn bạn đang mất tự tin.',
      'Mô tả 2 nét đặc biệt trong cách chỉ dạy (kiên nhẫn, đặt câu hỏi gợi mở thay vì chê bai, gắn bài học với thực tế).',
      'Kể 1 kỷ niệm cụ thể khiến bạn nhớ mãi.',
      'Kết luận: Bài học lớn nhất bạn vẫn áp dụng tới hôm nay.',
    ],
    bandVocab: [
      { word: 'approachable', phonetic: '/əˈprəʊ.tʃə.bəl/', meaning: 'gần gũi, dễ trao đổi hỏi bài', example: 'She was remarkably approachable, so nobody hesitated to ask basic questions.', type: 'adj', level: 'medium' },
      { word: 'constructive criticism', phonetic: '/kənˈstrʌk.tɪv ˈkrɪt.ɪ.sɪ.zəm/', meaning: 'nhận xét góp ý mang tính xây dựng', example: 'His constructive criticism always focused on actionable next steps.', type: 'phrase', level: 'hard' },
      { word: 'spark curiosity', phonetic: '/spɑːk ˌkjʊə.riˈɒs.ə.ti/', meaning: 'khơi dậy trí tò mò hứng thú', example: 'Great mentors spark curiosity instead of just lecturing from slides.', type: 'phrase', level: 'hard' },
      { word: 'lead by example', phonetic: '/liːd baɪ ɪɡˈzɑːm.pəl/', meaning: 'làm gương bằng hành động thực tế', example: 'She led by example, showing up prepared and genuinely excited every session.', type: 'phrase', level: 'medium' },
      { word: 'growth mindset', phonetic: '/ɡrəʊθ ˈmaɪnd.set/', meaning: 'tư duy phát triển (tin rằng rèn luyện sẽ tiến bộ)', example: 'He helped me adopt a growth mindset rather than fearing mistakes.', type: 'phrase', level: 'medium' },
      { word: 'demystify', phonetic: '/ˌdiːˈmɪs.tɪ.faɪ/', meaning: 'giải thích đơn giản hóa kiến thức khó hiểu', example: 'Her clear diagrams managed to demystify complex grammar traps in minutes.', type: 'verb', level: 'hard' },
      { word: 'lasting impact', phonetic: '/ˈlɑː.stɪŋ ˈɪm.pækt/', meaning: 'ảnh hưởng tích cực bền lâu', example: 'That single semester had a lasting impact on how I tackle tough goals.', type: 'phrase', level: 'medium' },
      { word: 'owe a debt of gratitude', phonetic: '/əʊ ə det əv ˈɡræt.ɪ.tʃuːd/', meaning: 'vô cùng biết ơn ai đó', example: 'I still owe her a huge debt of gratitude for believing in me early on.', type: 'phrase', level: 'hard' },
    ],
    sampleAnswer:
      'I would like to talk about an English teacher I met during my second year of university who completely transformed the way I approach studying. Before joining her seminar, I treated language learning like a rigid memory test and dreaded making grammar slips. What set her apart was how approachable and encouraging she was. Whenever I stumbled over an answer, she never cut me off; instead, she offered constructive criticism and asked gentle follow-up questions that sparked curiosity. She had a remarkable gift for demystifying tricky writing structures with everyday analogies and always led by example. Thanks to her patience, I gradually developed a genuine growth mindset and began viewing mistakes as stepping stones. Her lessons left a lasting impact on my confidence, and I truly owe her a debt of gratitude.',
  },
  {
    id: 'sp-p2-device',
    partType: 'part2',
    partLabel: 'IELTS Speaking Part 2 (Cue Card)',
    topic: 'A Useful Piece of Technology',
    question:
      'Describe a piece of technology or an app that makes your daily life much easier.',
    cuePoints: [
      'What the device or app is and how long you have used it',
      'What features you rely on most',
      'How it compares to older ways of doing the same task',
      'Explain why you would recommend it to others',
    ],
    targetSec: 120,
    outlineVi: [
      'Giới thiệu thiết bị/ứng dụng (VD: tai nghe chống ồn hoặc ứng dụng học flashcard lặp lại ngắt quãng).',
      'Mô tả 2 tính năng hữu ích nhất bạn dùng mỗi ngày.',
      'So sánh nhanh với cách làm cũ (sổ giấy dễ quên / môi trường ồn khó tập trung).',
      'Lý do khuyên bạn bè nên dùng kèm lưu ý sử dụng có chừng mực.',
    ],
    bandVocab: [
      { word: 'indispensable', phonetic: '/ˌɪn.dɪˈspen.sə.bəl/', meaning: 'không thể thiếu trong hằng ngày', example: 'My noise-canceling headphones have become indispensable for commuting.', type: 'adj', level: 'hard' },
      { word: 'user-friendly', phonetic: '/ˌjuː.zərˈfrend.li/', meaning: 'giao diện thân thiện dễ dùng', example: 'Its clean, user-friendly layout lets me start reviewing within seconds.', type: 'adj', level: 'medium' },
      { word: 'game-changer', phonetic: '/ˈɡeɪmˌtʃeɪn.dʒər/', meaning: 'nhân tố thay đổi hoàn toàn hiệu quả', example: 'Spaced repetition scheduling was a total game-changer for my memory.', type: 'noun', level: 'medium' },
      { word: 'streamline my routine', phonetic: '/ˈstriːm.laɪn maɪ ruːˈtiːn/', meaning: 'tinh gọn hóa lịch sinh hoạt', example: 'Having everything synced across devices really streamlines my routine.', type: 'phrase', level: 'hard' },
      { word: 'dead time', phonetic: '/ded taɪm/', meaning: 'thời gian chết (lúc chờ xe/xếp hàng)', example: 'Audio lessons turn dead time on the bus into productive study minutes.', type: 'phrase', level: 'medium' },
      { word: 'seamless sync', phonetic: '/ˈsiːm.ləs sɪŋk/', meaning: 'đồng bộ mượt mà giữa các thiết bị', example: 'Seamless sync means I can read on my laptop and review on my phone.', type: 'phrase', level: 'medium' },
      { word: 'over-reliant', phonetic: '/ˌəʊ.vər.rɪˈlaɪ.ənt/', meaning: 'quá phụ thuộc vào công nghệ', example: 'Of course, it is wise not to become over-reliant on notifications.', type: 'adj', level: 'hard' },
      { word: 'worth every penny', phonetic: '/wɜːθ ˈev.ri ˈpen.i/', meaning: 'đáng đồng tiền bát gạo', example: 'Considering how many hours I use it each week, it is worth every penny.', type: 'phrase', level: 'medium' },
    ],
    sampleAnswer:
      'One piece of technology that has become genuinely indispensable to me is a pair of lightweight noise-canceling headphones I bought about a year ago. Because I often study in busy cafes or commute on noisy buses, blocking out background chatter used to feel nearly impossible. These headphones were a complete game-changer. With one tap, I can mute engine hum and turn dead time during transit into focused listening sessions. Compared to basic earbuds, the sound clarity lets me catch subtle endings in English audio without cranking the volume to unhealthy levels. Combined with a user-friendly study app on my phone, they really streamline my routine. While I make sure not to stay plugged in all day, for anyone trying to concentrate in a bustling city, a good pair is worth every penny.',
  },

  // ═══ PART 3 — ABSTRACT DISCUSSION (4 prompts) ═══
  {
    id: 'sp-p3-ai',
    partType: 'part3',
    partLabel: 'IELTS Speaking Part 3 (Discussion)',
    topic: 'Future of AI in Education',
    question:
      'In what ways might artificial intelligence change the role of traditional classroom teachers over the next decade?',
    targetSec: 70,
    outlineVi: [
      'Mở ý khái quát: AI sẽ không xóa sổ giáo viên mà dịch chuyển vai trò từ "người đọc chép kiến thức" sang "người dẫn dắt".',
      'Luận điểm 1: AI gánh việc lặp đi lặp lại (chấm bài trắc nghiệm, cá nhân hóa bài tập theo tốc độ từng bạn).',
      'Luận điểm 2: Giáo viên tập trung phát triển tư duy phản biện, đạo đức và sự đồng cảm mà máy móc không có.',
    ],
    bandVocab: [
      { word: 'shift from ... to ...', phonetic: '/ʃɪft frɒm tuː/', meaning: 'chuyển dịch vai trò từ ... sang ...', example: 'Teachers will shift from delivering facts to mentoring critical thinkers.', type: 'phrase', level: 'medium' },
      { word: 'personalized learning', phonetic: '/ˈpɜː.sən.ə.laɪzd ˈlɜː.nɪŋ/', meaning: 'học tập cá nhân hóa theo năng lực', example: 'Adaptive software makes personalized learning realistic in large classes.', type: 'phrase', level: 'medium' },
      { word: 'administrative burden', phonetic: '/ədˈmɪn.ɪ.strə.tɪv ˈbɜː.dən/', meaning: 'gánh nặng công việc giấy tờ chấm bài', example: 'Automated grading can lift a heavy administrative burden off educators.', type: 'phrase', level: 'hard' },
      { word: 'emotional intelligence', phonetic: '/ɪˈməʊ.ʃən.əl ɪnˈtel.ɪ.dʒəns/', meaning: 'trí tuệ cảm xúc', example: 'Guiding anxious teenagers requires empathy and emotional intelligence.', type: 'phrase', level: 'medium' },
      { word: 'complement rather than replace', phonetic: '/ˈkɒm.plɪ.ment ˈrɑː.ðər ðæn rɪˈpleɪs/', meaning: 'bổ trợ thay vì thay thế hoàn toàn', example: 'Smart tutors should complement rather than replace human teachers.', type: 'phrase', level: 'hard' },
      { word: 'critical scrutiny', phonetic: '/ˈkrɪt.ɪ.kəl ˈskruː.tɪ.ni/', meaning: 'sự kiểm chứng đánh giá phản biện', example: 'Students need mentors to teach critical scrutiny of AI-generated answers.', type: 'phrase', level: 'hard' },
      { word: 'irreplaceable', phonetic: '/ˌɪr.ɪˈpleɪ.sə.bəl/', meaning: 'không thể thay thế được', example: 'Human encouragement during difficult exams remains irreplaceable.', type: 'adj', level: 'hard' },
      { word: 'reskill', phonetic: '/ˌriːˈskɪl/', meaning: 'đào tạo kỹ năng mới thích ứng thời đại', example: 'Schools must invest in helping experienced staff reskill confidently.', type: 'verb', level: 'hard' },
    ],
    sampleAnswer:
      'Over the next decade, I think artificial intelligence will complement rather than replace classroom teachers, prompting a major shift in what educators focus on. Routine tasks—such as grading drills or tailoring revision exercises for personalized learning—can increasingly be handled by software, lifting a substantial administrative burden. That frees teachers to spend far more energy on areas where human presence is irreplaceable: nurturing emotional intelligence, sparking lively classroom debate, and teaching students to apply critical scrutiny to information they encounter online.',
  },
  {
    id: 'sp-p3-environment',
    partType: 'part3',
    partLabel: 'IELTS Speaking Part 3 (Discussion)',
    topic: 'Economy vs Environmental Protection',
    question:
      'Do you think developing countries can grow their economies rapidly while still protecting the environment?',
    targetSec: 75,
    outlineVi: [
      'Nêu quan điểm đa chiều: Thách thức rất lớn trong ngắn hạn, nhưng hoàn toàn khả thi nếu đi tắt đón đầu công nghệ sạch.',
      'Phân tích khó khăn: Áp lực tạo việc làm và chi phí chuyển đổi năng lượng ban đầu cao.',
      'Giải pháp thực tế: Tận dụng điện mặt trời/gió ngày càng rẻ + hợp tác chuyển giao công nghệ quốc tế.',
    ],
    bandVocab: [
      { word: 'delicate balancing act', phonetic: '/ˈdel.ɪ.kət ˈbæl.ən.sɪŋ ækt/', meaning: 'bài toán cân bằng đầy tinh tế', example: 'Combining fast industrial growth with clean air is a delicate balancing act.', type: 'phrase', level: 'hard' },
      { word: 'leapfrog', phonetic: '/ˈliːp.frɒɡ/', meaning: 'nhảy cóc đi tắt đón đầu công nghệ mới', example: 'Emerging economies can leapfrog coal plants by adopting affordable solar grids.', type: 'verb', level: 'hard' },
      { word: 'short-term trade-off', phonetic: '/ˌʃɔːtˈtɜːm ˈtreɪd.ɒf/', meaning: 'sự đánh đổi ngắn hạn', example: 'Strict green standards may bring a short-term trade-off in factory costs.', type: 'phrase', level: 'hard' },
      { word: 'green jobs', phonetic: '/ɡriːn dʒɒbz/', meaning: 'việc làm trong ngành kinh tế xanh', example: 'Expanding public transit and solar assembly generates thousands of green jobs.', type: 'phrase', level: 'medium' },
      { word: 'long-term dividends', phonetic: '/ˌlɒŋˈtɜːm ˈdɪv.ɪ.dendz/', meaning: 'lợi ích bền vững lâu dài', example: 'Protecting rivers and forests yields long-term dividends in healthcare savings.', type: 'phrase', level: 'hard' },
      { word: 'polluter-pays principle', phonetic: '/pəˈluː.tər peɪz ˈprɪn.sə.pəl/', meaning: 'nguyên tắc bên gây ô nhiễm phải trả phí', example: 'Enforcing the polluter-pays principle pushes factories to upgrade filters.', type: 'phrase', level: 'hard' },
      { word: 'international cooperation', phonetic: '/ˌɪn.təˈnæʃ.ən.əl kəʊˌɒp.ərˈeɪ.ʃən/', meaning: 'hợp tác hỗ trợ quốc tế', example: 'Climate finance requires fair international cooperation and technology sharing.', type: 'phrase', level: 'medium' },
      { word: 'mutually exclusive', phonetic: '/ˌmjuː.tʃu.ə.li ɪkˈskluː.sɪv/', meaning: 'loại trừ lẫn nhau (có cái này mất cái kia)', example: 'Prosperity and environmental care are no longer mutually exclusive.', type: 'phrase', level: 'hard' },
    ],
    sampleAnswer:
      'It is undeniably a delicate balancing act, yet I no longer believe economic growth and environmental protection are mutually exclusive. In the past, industrialization meant burning cheap coal first and cleaning up decades later. Today, falling renewable energy prices allow developing nations to leapfrog outdated infrastructure while generating thousands of skilled green jobs. Of course, there can be short-term trade-offs in upfront financing, which is why fair international cooperation and green investment are vital to unlocking those long-term dividends.',
  },
  {
    id: 'sp-p3-worklife',
    partType: 'part3',
    partLabel: 'IELTS Speaking Part 3 (Discussion)',
    topic: 'Work-Life Balance & Remote Work',
    question:
      'Why do many modern employees still struggle with work-life balance even when flexible working options exist?',
    targetSec: 70,
    outlineVi: [
      'Nêu nguyên nhân cốt lõi: Ranh giới giữa nhà và công sở bị xóa nhòa bởi văn hóa "luôn trực tuyến" (always-on).',
      'Phân tích thêm: Áp lực cạnh tranh thu nhập & sợ bị đánh giá thiếu nhiệt huyết nếu không trả lời tin nhắn ngoài giờ.',
      'Đề xuất nhẹ: Cần quy định quyền ngắt kết nối (right to disconnect) từ cấp quản lý chứ không chỉ trông chờ cá nhân.',
    ],
    bandVocab: [
      { word: 'blurred boundaries', phonetic: '/blɜːd ˈbaʊn.dər.iz/', meaning: 'ranh giới bị xóa nhòa (giữa việc và nghỉ)', example: 'Working from the bedroom creates blurred boundaries between office and rest.', type: 'phrase', level: 'hard' },
      { word: 'always-on culture', phonetic: '/ˌɔːl.weɪzˈɒn ˈkʌl.tʃər/', meaning: 'văn hóa luôn phải trực tuyến mọi lúc', example: 'Instant chat apps have normalized an exhausting always-on culture.', type: 'phrase', level: 'hard' },
      { word: 'right to disconnect', phonetic: '/raɪt tuː ˌdɪs.kəˈnekt/', meaning: 'quyền ngắt kết nối công việc sau giờ làm', example: 'Several countries have legislated a formal right to disconnect after six.', type: 'phrase', level: 'hard' },
      { word: 'presenteeism', phonetic: '/ˌprez.ənˈtiː.ɪ.zəm/', meaning: 'thói quen tỏ ra bận rộn/online để lấy lòng sếp', example: 'Digital presenteeism makes staff feel guilty when their status icon turns idle.', type: 'noun', level: 'hard' },
      { word: 'mental bandwidth', phonetic: '/ˈmen.təl ˈbænd.wɪdθ/', meaning: 'năng lượng tinh thần để tập trung', example: 'Answering late emails drains the mental bandwidth needed for family time.', type: 'phrase', level: 'hard' },
      { word: 'unspoken expectation', phonetic: '/ʌnˈspəʊ.kən ˌek.spekˈteɪ.ʃən/', meaning: 'kỳ vọng ngầm không nói thành lời', example: 'There is often an unspoken expectation to reply within minutes on weekends.', type: 'phrase', level: 'hard' },
      { word: 'recharge properly', phonetic: '/ˌriːˈtʃɑːdʒ ˈprɒp.ə.li/', meaning: 'nạp lại năng lượng đúng nghĩa', example: 'Without genuine offline hours, employees rarely recharge properly.', type: 'phrase', level: 'medium' },
      { word: 'output over hours', phonetic: '/ˈaʊt.pʊt ˈəʊ.vər aʊəz/', meaning: 'đánh giá theo kết quả thay vì số giờ ngồi bàn', example: 'Healthy teams reward measurable output over hours logged online.', type: 'phrase', level: 'hard' },
    ],
    sampleAnswer:
      'Ironically, flexibility often brings blurred boundaries. When your laptop sits on the dining table and work chats ping on your personal phone, an exhausting always-on culture quietly takes over. Many staff also feel an unspoken expectation—almost a form of digital presenteeism—to reply immediately so they appear committed. Simply offering remote days is not enough; managers need to respect a clear right to disconnect and measure output over hours so people can truly switch off and recharge properly.',
  },
  {
    id: 'sp-p3-culture',
    partType: 'part3',
    partLabel: 'IELTS Speaking Part 3 (Discussion)',
    topic: 'Cultural Heritage & Globalization',
    question:
      'How can younger generations be encouraged to appreciate traditional culture in an increasingly globalized world?',
    targetSec: 70,
    outlineVi: [
      'Nêu nhận định: Giới trẻ không ghét văn hóa truyền thống, họ chỉ ít hứng thú với cách truyền đạt khô cứng một chiều.',
      'Cách 1: Kể chuyện văn hóa qua định dạng hiện đại (phim ngắn, trò chơi tương tác, thời trang pha trộn nét cổ truyền).',
      'Cách 2: Tạo trải nghiệm thực tế (lớp thủ công, lễ hội đường phố, đưa nghệ nhân vào trường học).',
    ],
    bandVocab: [
      { word: 'breathe new life into', phonetic: '/briːð njuː laɪf ˈɪn.tuː/', meaning: 'thổi luồng sinh khí mới vào truyền thống', example: 'Young designers are breathing new life into traditional silk patterns.', type: 'phrase', level: 'hard' },
      { word: 'resonate with', phonetic: '/ˈrez.ə.neɪt wɪð/', meaning: 'chạm tới cảm xúc, tạo sự đồng điệu với', example: 'Short documentaries resonate with teenagers far more than dry textbooks.', type: 'phrase', level: 'hard' },
      { word: 'creative fusion', phonetic: '/kriˈeɪ.tɪv ˈfjuː.ʒən/', meaning: 'sự giao thoa sáng tạo (cũ & mới)', example: 'A creative fusion of folk melodies and modern pop drew millions of listeners.', type: 'phrase', level: 'medium' },
      { word: 'interactive exhibits', phonetic: '/ˌɪn.təˈræk.tɪv ɪɡˈzɪb.ɪts/', meaning: 'trưng bày tương tác trải nghiệm', example: 'Museums attract young families when they invest in interactive exhibits.', type: 'phrase', level: 'medium' },
      { word: 'sense of roots', phonetic: '/sens əv ruːts/', meaning: 'ý thức gắn bó với cội nguồn', example: 'Learning family recipes fosters a quiet sense of roots and belonging.', type: 'phrase', level: 'hard' },
      { word: 'living tradition', phonetic: '/ˈlɪv.ɪŋ trəˈdɪʃ.ən/', meaning: 'di sản sống động gắn với đời sống', example: 'Heritage survives best as a living tradition rather than a glass-case relic.', type: 'phrase', level: 'hard' },
      { word: 'hands-on workshops', phonetic: '/ˌhændzˈɒn ˈwɜːk.ʃɒps/', meaning: 'buổi thực hành trải nghiệm trực tiếp', example: 'Hands-on pottery workshops let students appreciate artisans’ skill firsthand.', type: 'phrase', level: 'medium' },
      { word: 'cultural pride', phonetic: '/ˈkʌl.tʃər.əl praɪd/', meaning: 'niềm tự hào văn hóa dân tộc', example: 'Sharing local cuisine abroad sparks genuine cultural pride among youth.', type: 'phrase', level: 'medium' },
    ],
    sampleAnswer:
      'I believe young people are actually quite curious about their roots—they simply disengage when heritage is presented like a dry museum lecture. The most effective way to spark cultural pride is to breathe new life into traditions so they resonate with modern tastes. For instance, blending folk music with contemporary beats, hosting hands-on craft workshops, or sharing lively stories on short-video platforms turns history into a living tradition. When youth can participate creatively, appreciation follows naturally.',
  },
];
