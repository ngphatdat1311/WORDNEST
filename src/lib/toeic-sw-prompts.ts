import type { SpeakingPromptItem, WritingPromptItem } from './sw-prompt-types.ts';

export const TOEIC_SW_SCALE_MAX = 200;

export function convertBandToToeicSwScore(band: number): number {
  const clamped = Math.max(0, Math.min(9, Number.isFinite(band) ? band : 0));
  return Math.min(200, Math.round((clamped / 9) * 20) * 10);
}

export function getToeicSwProficiencyLevel(score200: number): {
  level: number;
  labelVi: string;
} {
  if (score200 >= 190) return { level: 8, labelVi: 'Level 8 · Thành thạo công sở quốc tế' };
  if (score200 >= 160) return { level: 7, labelVi: 'Level 7 · Giao tiếp tự tin chuẩn FDI' };
  if (score200 >= 130) return { level: 6, labelVi: 'Level 6 · Đạt chuẩn đầu ra ĐH 4 kỹ năng' };
  if (score200 >= 110) return { level: 5, labelVi: 'Level 5 · Truyền đạt ý rõ ràng' };
  return { level: 4, labelVi: 'Level 4 · Nền tảng cơ bản' };
}

/**
 * Complete 11-Question Official ETS TOEIC Speaking Test (Scale 0–200):
 * Q1–2 Read a Text Aloud · Q3–4 Describe a Picture · Q5–7 Respond to Questions ·
 * Q8–10 Respond Using Information Provided · Q11 Express an Opinion.
 */
export const TOEIC_SPEAKING_PROMPTS: SpeakingPromptItem[] = [
  {
    id: 'toeic-sp-q1',
    partType: 'part1',
    partLabel: 'TOEIC Speaking Q1 · Read a Text Aloud',
    topic: 'Thông báo sự kiện (Q1)',
    question:
      'Read the following announcement aloud clearly (45s prep · 45s read): "Good afternoon, passengers. Welcome aboard Express Train 204 to Osaka. Please keep your ticket ready for inspection and place large suitcases in the luggage rack near the exit doors. Complimentary coffee and light snacks are available in Car Four."',
    targetSec: 45,
    outlineVi: [
      'Ngắt nghỉ rõ sau dấu phẩy và dấu chấm (chunking).',
      'Nhấn trọng âm vào các từ khóa: Express Train 204, inspection, luggage rack, Car Four.',
      'Lên giọng nhẹ khi liệt kê "coffee and light snacks", xuống giọng dứt khoát cuối câu.',
    ],
    bandVocab: [
      { word: 'inspection', phonetic: '/ɪnˈspekʃn/', meaning: 'sự kiểm tra vé/thiết bị', example: 'Keep your ticket ready for inspection.', type: 'noun', level: 'medium' },
      { word: 'complimentary', phonetic: '/ˌkɒmplɪˈmentri/', meaning: 'miễn phí', example: 'Complimentary coffee is served in Car Four.', type: 'adj', level: 'medium' },
    ],
    sampleAnswer:
      'Good afternoon, passengers. Welcome aboard Express Train 204 to Osaka. Please keep your ticket ready for inspection and place large suitcases in the luggage rack near the exit doors. Complimentary coffee and light snacks are available in Car Four.',
  },
  {
    id: 'toeic-sp-q2',
    partType: 'part1',
    partLabel: 'TOEIC Speaking Q2 · Read a Text Aloud',
    topic: 'Quảng cáo sản phẩm (Q2)',
    question:
      'Read aloud clearly (45s prep · 45s read): "Looking for a quieter workspace? Visit ClearSound Electronics this weekend to test our newest noise-canceling headphones. Every purchase includes a two-year warranty and a compact travel case. Stop by our downtown showroom before Sunday at six P.M. to save twenty percent."',
    targetSec: 45,
    outlineVi: [
      'Mở đầu bằng câu hỏi quảng cáo ("Looking for a quieter workspace?") với ngữ điệu lên giọng thu hút.',
      'Phát âm rõ đuôi -s / -ed: Electronics, newest, includes, headphones.',
      'Đọc chắc chắn con số: two-year warranty, six P.M., twenty percent.',
    ],
    bandVocab: [
      { word: 'noise-canceling', phonetic: '/ˈnɔɪz ˌkænsəlɪŋ/', meaning: 'chống ồn chủ động', example: 'Test our newest noise-canceling headphones.', type: 'adj', level: 'medium' },
      { word: 'compact', phonetic: '/kəmˈpækt/', meaning: 'nhỏ gọn, tiện mang theo', example: 'It includes a compact travel case.', type: 'adj', level: 'medium' },
    ],
    sampleAnswer:
      'Looking for a quieter workspace? Visit ClearSound Electronics this weekend to test our newest noise-canceling headphones. Every purchase includes a two-year warranty and a compact travel case. Stop by our downtown showroom before Sunday at six P.M. to save twenty percent.',
  },
  {
    id: 'toeic-sp-q3',
    partType: 'part1',
    partLabel: 'TOEIC Speaking Q3 · Describe a Picture',
    topic: 'Mô tả tranh văn phòng (Q3)',
    question:
      'Describe an office meeting scene in detail (45s prep · 30s speak): Two colleagues wearing business attire are standing beside a glass whiteboard with quarterly charts, while a third coworker takes notes on a laptop at a wooden conference table.',
    targetSec: 30,
    outlineVi: [
      'Câu 1 (Tổng quan): This picture was taken in a bright modern office meeting room.',
      'Câu 2–3 (Tiền cảnh & hành động): Use Present Continuous (is pointing at / is typing notes).',
      'Câu 4 (Hậu cảnh & cảm nhận): In the background, there are glass windows and potted plants. Everyone looks focused.',
    ],
    bandVocab: [
      { word: 'attire', phonetic: '/əˈtaɪər/', meaning: 'trang phục công sở', example: 'Both speakers are wearing formal business attire.', type: 'noun', level: 'medium' },
      { word: 'foreground', phonetic: '/ˈfɔːrɡraʊnd/', meaning: 'tiền cảnh bức ảnh', example: 'In the foreground, a woman is pointing at a chart.', type: 'noun', level: 'medium' },
    ],
    sampleAnswer:
      'This picture shows a business meeting in a bright modern office. In the foreground, two colleagues in formal attire are standing beside a whiteboard displaying quarterly sales charts. On the left, another coworker is sitting at a wooden table and typing notes on a laptop. Overall, they appear engaged and productive.',
  },
  {
    id: 'toeic-sp-q4',
    partType: 'part1',
    partLabel: 'TOEIC Speaking Q4 · Describe a Picture',
    topic: 'Mô tả tranh quán cà phê (Q4)',
    question:
      'Describe a busy café counter scene (45s prep · 30s speak): A barista wearing a dark apron is handing a paper coffee cup to a smiling customer holding a tote bag, while pastries are arranged inside a glass display case.',
    targetSec: 30,
    outlineVi: [
      'Tổng quan địa điểm: Inside a cozy neighborhood café.',
      'Tả nhân vật trái/phải: Behind the counter, a barista... Across from him, a customer...',
      'Tả đồ vật xung quanh: A glass display case stocked with croissants and muffins.',
    ],
    bandVocab: [
      { word: 'apron', phonetic: '/ˈeɪprən/', meaning: 'tạp dề nhân viên', example: 'The barista is wearing a dark green apron.', type: 'noun', level: 'easy' },
      { word: 'display case', phonetic: '/dɪˈspleɪ keɪs/', meaning: 'tủ kính trưng bày bánh', example: 'Fresh pastries are lined up in the display case.', type: 'phrase', level: 'medium' },
    ],
    sampleAnswer:
      'This photo was taken inside a busy café. Behind the counter, a barista in a dark apron is handing a takeout coffee cup to a smiling customer with a tote bag. Next to the register, assorted pastries are neatly arranged inside a glass display case. The atmosphere feels warm and welcoming.',
  },
  {
    id: 'toeic-sp-q5',
    partType: 'part2',
    partLabel: 'TOEIC Speaking Q5 · Respond to Questions',
    topic: 'Thói quen đi làm (Q5 · 15s)',
    question:
      'Imagine a commuter survey is calling you (3s prep · 15s speak): "How do you usually travel to work or school, and how long does the trip take?"',
    targetSec: 15,
    outlineVi: [
      'Trả lời thẳng đủ 2 vế câu hỏi trong 2 câu ngắn gọn.',
      'Nêu phương tiện + thời gian cụ thể + 1 lý do nhanh.',
    ],
    bandVocab: [
      { word: 'commute', phonetic: '/kəˈmjuːt/', meaning: 'quãng đường đi làm hằng ngày', example: 'My daily commute takes about twenty-five minutes.', type: 'noun', level: 'medium' },
    ],
    sampleAnswer:
      'I usually commute by motorbike and sometimes take the metro when it rains. The trip takes around twenty-five minutes each way during morning traffic.',
  },
  {
    id: 'toeic-sp-q6',
    partType: 'part2',
    partLabel: 'TOEIC Speaking Q6 · Respond to Questions',
    topic: 'Phương tiện công cộng (Q6 · 15s)',
    question:
      'Continue the commuter survey (3s prep · 15s speak): "What do you normally do to pass the time during your daily commute?"',
    targetSec: 15,
    outlineVi: [
      'Mở trực tiếp bằng hoạt động chính (listen to TOEIC podcasts / review flashcards).',
      'Thêm lợi ích cụ thể trong 1 câu ngắn để đủ 15 giây.',
    ],
    bandVocab: [
      { word: 'pass the time', phonetic: '/pæs ðə taɪm/', meaning: 'giết thời gian, tận dụng thời gian chờ', example: 'I listen to business podcasts to pass the time.', type: 'phrase', level: 'easy' },
    ],
    sampleAnswer:
      'I normally listen to English news podcasts or review vocabulary flashcards on my phone. It helps me stay productive before reaching the office.',
  },
  {
    id: 'toeic-sp-q7',
    partType: 'part2',
    partLabel: 'TOEIC Speaking Q7 · Respond to Questions',
    topic: 'Cải thiện giao thông (Q7 · 30s)',
    question:
      'Final survey question (3s prep · 30s speak): "What improvement to public transportation in your city would encourage more office workers to stop driving?"',
    targetSec: 30,
    outlineVi: [
      'Đưa 1 giải pháp rõ ràng (tăng tần suất xe buýt/metro giờ cao điểm + kết nối thẻ thanh toán không tiền mặt).',
      'Giải thích vì sao nhân viên văn phòng sẽ chọn đi xe công cộng thay vì tự lái.',
    ],
    bandVocab: [
      { word: 'punctuality', phonetic: '/ˌpʌŋktʃuˈæləti/', meaning: 'sự đúng giờ', example: 'Better punctuality encourages commuters to take the bus.', type: 'noun', level: 'hard' },
    ],
    sampleAnswer:
      'I believe increasing bus frequency during rush hours and offering a unified tap-to-pay transit card would make the biggest difference. Office workers mainly drive because they worry about arriving late. If public transit is punctual and seamless, far more people will leave their vehicles at home.',
  },
  {
    id: 'toeic-sp-q8',
    partType: 'part2',
    partLabel: 'TOEIC Speaking Q8 · Respond Using Information',
    topic: 'Tra lịch hội thảo (Q8 · 15s)',
    question:
      'Schedule: TechConnect Workshop (Oct 18, Grand Hall) · 9:00 A.M. Registration · 10:00 A.M. AI Tools for Sales (Ms. Park) · 1:30 P.M. Cloud Security (Mr. Lopez — CANCELED, moved to Oct 25) · Fee: $45. Question (15s): "Hi, when does the workshop start and how much is the registration fee?"',
    targetSec: 15,
    outlineVi: [
      'Nêu chính xác ngày Oct 18, giờ mở đăng ký 9:00 A.M. (phiên đầu 10:00 A.M.) và phí $45.',
    ],
    bandVocab: [
      { word: 'registration fee', phonetic: '/ˌredʒɪˈstreɪʃn fiː/', meaning: 'phí đăng ký tham dự', example: 'The registration fee is forty-five dollars.', type: 'phrase', level: 'easy' },
    ],
    sampleAnswer:
      'The TechConnect Workshop takes place on October 18 at Grand Hall. Registration opens at nine A.M., and the fee is forty-five dollars.',
  },
  {
    id: 'toeic-sp-q9',
    partType: 'part2',
    partLabel: 'TOEIC Speaking Q9 · Respond Using Information',
    topic: 'Đính chính lịch hủy (Q9 · 15s)',
    question:
      'Using the same TechConnect schedule above, answer (15s): "I heard Mr. Lopez is giving the Cloud Security session at 1:30 P.M. on October 18, right?"',
    targetSec: 15,
    outlineVi: [
      'Đính chính lịch sự: Actually, that session has been canceled on October 18.',
      'Cung cấp thông tin mới: It has been rescheduled to October 25.',
    ],
    bandVocab: [
      { word: 'reschedule', phonetic: '/ˌriːˈskedʒuːl/', meaning: 'dời lịch sang ngày khác', example: 'The afternoon session was rescheduled to October 25.', type: 'verb', level: 'medium' },
    ],
    sampleAnswer:
      'Actually, there has been a change. Mr. Lopez’s Cloud Security session on October 18 was canceled and moved to October 25 instead.',
  },
  {
    id: 'toeic-sp-q10',
    partType: 'part2',
    partLabel: 'TOEIC Speaking Q10 · Respond Using Information',
    topic: 'Tóm tắt phiên sáng (Q10 · 30s)',
    question:
      'Using the same TechConnect schedule above, answer (30s): "Could you tell me all the sessions happening in the morning on October 18?"',
    targetSec: 30,
    outlineVi: [
      'Liệt kê đầy đủ theo thứ tự thời gian: 9:00 A.M. Registration + 10:00 A.M. "AI Tools for Sales" led by Ms. Park.',
      'Chốt lịch sự: Let me know if you would like to reserve a seat.',
    ],
    bandVocab: [
      { word: 'session', phonetic: '/ˈseʃn/', meaning: 'phiên hội thảo, chuyên đề', example: 'There are two scheduled events in the morning.', type: 'noun', level: 'easy' },
    ],
    sampleAnswer:
      'Certainly. On the morning of October 18, check-in and registration start at nine A.M. at Grand Hall. Then, at ten A.M., Ms. Park will lead the keynote workshop titled "AI Tools for Sales." Those are the two morning items on the schedule.',
  },
  {
    id: 'toeic-sp-q11',
    partType: 'part3',
    partLabel: 'TOEIC Speaking Q11 · Express an Opinion',
    topic: 'Làm việc Hybrid vs Toàn thời gian (Q11 · 60s)',
    question:
      'Express your opinion clearly (45s prep · 60s speak): "Some companies allow employees to work from home two days a week, while others require everyone to work in the office full-time. Which policy do you prefer, and why?"',
    targetSec: 60,
    outlineVi: [
      'Mở bài (10s): Chốt rõ quan điểm (I strongly prefer a hybrid policy...).',
      'Lý do 1 (20s): Tiết kiệm thời gian đi lại & tập trung làm việc sâu tại nhà.',
      'Lý do 2 (20s): Vẫn có 3 ngày lên văn phòng họp trực tiếp & gắn kết đồng đội.',
      'Kết luận (10s): Tóm gọn bằng 1 câu cân bằng năng suất và văn hóa công ty.',
    ],
    bandVocab: [
      { word: 'hybrid', phonetic: '/ˈhaɪbrɪd/', meaning: 'mô hình làm việc kết hợp (văn phòng + từ xa)', example: 'A hybrid schedule boosts both focus and morale.', type: 'adj', level: 'medium' },
      { word: 'collaboration', phonetic: '/kəˌlæbəˈreɪʃn/', meaning: 'sự phối hợp nhóm', example: 'In-office days strengthen cross-team collaboration.', type: 'noun', level: 'medium' },
    ],
    sampleAnswer:
      'I strongly prefer a hybrid policy that lets employees work from home two days a week. First, remote days eliminate tiring commutes and allow staff to finish deep analytical tasks without office distractions. Second, spending three days in the office still preserves face-to-face collaboration, mentoring, and team culture. For example, our department uses office days for client workshops and home days for report writing. Overall, a hybrid schedule delivers higher productivity and stronger employee retention.',
  },
];

/**
 * Complete 8-Question Official ETS TOEIC Writing Test (Scale 0–200):
 * Q1–5 Write a Sentence Based on a Picture · Q6–7 Respond to a Written Request (Email) ·
 * Q8 Write an Opinion Essay (300 words).
 */
export const TOEIC_WRITING_PROMPTS: WritingPromptItem[] = [
  {
    id: 'toeic-wr-q1',
    taskType: 'task1',
    taskGroup: 'task1',
    taskLabel: 'TOEIC Writing Q1 · Picture Sentence',
    topic: 'Q1: coffee / desk (1 câu)',
    prompt:
      'Write ONE complete sentence based on an office photo using BOTH words: "coffee" and "desk" (you may change word forms or order). Scene: A smiling man is placing a mug of coffee beside a laptop on his office desk.',
    targetWords: 12,
    outlineVi: [
      'Dùng đúng đủ cả 2 từ gợi ý "coffee" và "desk".',
      'Chia thì hiện tại tiếp diễn (is placing / is drinking) cho hành động trong ảnh.',
    ],
    bandVocab: [
      { word: 'beside', phonetic: '/bɪˈsaɪd/', meaning: 'bên cạnh', example: 'He is placing a cup of coffee beside his laptop.', type: 'phrase', level: 'easy' },
    ],
    sampleAnswer:
      'A smiling office worker is placing a cup of hot coffee next to his laptop on the desk.',
  },
  {
    id: 'toeic-wr-q2',
    taskType: 'task1',
    taskGroup: 'task1',
    taskLabel: 'TOEIC Writing Q2 · Picture Sentence',
    topic: 'Q2: technician / inspect (1 câu)',
    prompt:
      'Write ONE sentence describing a factory scene using BOTH words: "technician" and "inspect". Scene: A technician in a yellow hard hat is carefully inspecting a conveyor belt.',
    targetWords: 12,
    outlineVi: [
      'Có thể đổi "inspect" sang "inspecting" hoặc "is inspecting".',
      'Thêm trạng từ (carefully) hoặc cụm nơi chốn để đạt điểm tối đa 3/3.',
    ],
    bandVocab: [
      { word: 'inspect', phonetic: '/ɪnˈspekt/', meaning: 'kiểm tra kỹ thiết bị', example: 'The technician is inspecting the machine carefully.', type: 'verb', level: 'medium' },
    ],
    sampleAnswer:
      'The technician wearing a yellow safety helmet is carefully inspecting the conveyor belt in the factory.',
  },
  {
    id: 'toeic-wr-q3',
    taskType: 'task1',
    taskGroup: 'task1',
    taskLabel: 'TOEIC Writing Q3 · Picture Sentence',
    topic: 'Q3: although / rain (1 câu)',
    prompt:
      'Write ONE complex sentence using BOTH words: "although" and "rain". Scene: Commuters holding umbrellas are waiting patiently at an outdoor bus stop in the rain.',
    targetWords: 14,
    outlineVi: [
      'Nhớ cấu trúc: Although + S + V, S + V (KHÔNG dùng "but" ở vế sau!).',
    ],
    bandVocab: [
      { word: 'patiently', phonetic: '/ˈpeɪʃntli/', meaning: 'một cách kiên nhẫn', example: 'Commuters are waiting patiently at the bus stop.', type: 'adv', level: 'easy' },
    ],
    sampleAnswer:
      'Although it is raining heavily outside, several commuters are waiting patiently under their umbrellas at the bus stop.',
  },
  {
    id: 'toeic-wr-q4',
    taskType: 'task1',
    taskGroup: 'task1',
    taskLabel: 'TOEIC Writing Q4 · Picture Sentence',
    topic: 'Q4: stack / warehouse (1 câu)',
    prompt:
      'Write ONE sentence using BOTH words: "stack" and "warehouse". Scene: Cardboard shipping boxes have been neatly stacked on wooden pallets inside a bright warehouse.',
    targetWords: 13,
    outlineVi: [
      'Dùng thể bị động (are stacked / have been stacked) để tả đồ vật không có người.',
    ],
    bandVocab: [
      { word: 'stack', phonetic: '/stæk/', meaning: 'xếp chồng lên nhau', example: 'Boxes are neatly stacked inside the warehouse.', type: 'verb', level: 'medium' },
    ],
    sampleAnswer:
      'Dozens of cardboard shipping boxes have been neatly stacked on wooden pallets inside the warehouse.',
  },
  {
    id: 'toeic-wr-q5',
    taskType: 'task1',
    taskGroup: 'task1',
    taskLabel: 'TOEIC Writing Q5 · Picture Sentence',
    topic: 'Q5: presentation / while (1 câu)',
    prompt:
      'Write ONE complex sentence using BOTH words: "presentation" and "while". Scene: A manager is giving a slide presentation while team members are taking notes around a table.',
    targetWords: 15,
    outlineVi: [
      'Dùng liên từ "while" nối 2 hành động diễn ra song song ở hiện tại tiếp diễn.',
    ],
    bandVocab: [
      { word: 'presentation', phonetic: '/ˌpriːzenˈteɪʃn/', meaning: 'bài thuyết trình', example: 'She is delivering a presentation while colleagues take notes.', type: 'noun', level: 'easy' },
    ],
    sampleAnswer:
      'The project manager is delivering a quarterly presentation while her team members are taking notes around the conference table.',
  },
  {
    id: 'toeic-wr-q6',
    taskType: 'task1',
    taskGroup: 'task1',
    taskLabel: 'TOEIC Writing Q6 · Respond to Email',
    topic: 'Q6: Trả lời Email Khách hàng (10 phút)',
    prompt:
      'From: d.miller@greenleaf.com · Subject: Delayed Printer Order #GL-409. "Hello, we ordered three office laser printers last Monday for next-day delivery, but they still have not arrived. We need them before Friday’s audit. Could you explain the delay and tell us what you can do?" Directions: Respond as Customer Support. In your email, give ONE apology, ONE reason for the delay, and ONE specific solution.',
    targetWords: 110,
    outlineVi: [
      'Chào lịch sự (Dear Mr. Miller,) + Xin lỗi chân thành vì đơn hàng #GL-409 giao trễ.',
      'Nêu 1 lý do hợp lý (sự cố phân loại tại kho vận chuyển do bão).',
      'Đề xuất 1 giải pháp cụ thể (giao hỏa tốc sáng mai trước 10:00 A.M. + miễn phí vận chuyển / giảm 15%).',
      'Kết thư chuyên nghiệp (Best regards, Customer Support Team).',
    ],
    bandVocab: [
      { word: 'expedited', phonetic: '/ˈekspədaɪtɪd/', meaning: 'được đẩy nhanh, giao hỏa tốc', example: 'We upgraded your shipment to expedited overnight courier.', type: 'adj', level: 'hard' },
      { word: 'inconvenience', phonetic: '/ˌɪnkənˈviːniəns/', meaning: 'sự bất tiện', example: 'We sincerely apologize for this inconvenience.', type: 'noun', level: 'medium' },
    ],
    sampleAnswer:
      'Dear Mr. Miller,\n\nThank you for contacting us regarding Order #GL-409. Please accept our sincere apologies for the delay in delivering your three laser printers.\n\nOur regional logistics hub experienced a temporary sorting backlog due to severe storms earlier this week. To make sure your team is ready for Friday’s audit, I have upgraded your order to expedited overnight courier at no extra cost. Your printers are guaranteed to arrive tomorrow morning before 10:00 A.M., and we have also applied a 15% credit toward your invoice.\n\nPlease let me know if I can assist with anything else.\n\nBest regards,\nLinh Nguyen, Customer Support',
  },
  {
    id: 'toeic-wr-q7',
    taskType: 'task1',
    taskGroup: 'task1',
    taskLabel: 'TOEIC Writing Q7 · Respond to Internal Memo',
    topic: 'Q7: Trả lời Email Đồng nghiệp (10 phút)',
    prompt:
      'From: hr@northstar.com · Subject: Staff Wellness Workshop Ideas. "Hi everyone, HR is planning a two-hour afternoon wellness workshop next month. We would love your input before booking a speaker." Directions: Reply to HR. Make TWO suggestions for workshop topics and ask ONE question about the schedule or location.',
    targetWords: 110,
    outlineVi: [
      'Mở đầu cảm ơn phòng Nhân sự đã tổ chức hoạt động chăm sóc nhân viên.',
      'Đề xuất 2 chủ đề cụ thể (VD: quản lý căng thẳng công sở & tư thế ngồi công thái học).',
      'Đặt 1 câu hỏi rõ ràng về lịch tổ chức hoặc việc nhân viên làm việc từ xa có tham gia online được không.',
    ],
    bandVocab: [
      { word: 'ergonomic', phonetic: '/ˌɜːrɡəˈnɑːmɪk/', meaning: 'công thái học (tốt cho sức khỏe khi làm việc)', example: 'An ergonomic posture session would benefit desk staff.', type: 'adj', level: 'hard' },
    ],
    sampleAnswer:
      'Dear HR Team,\n\nThank you for organizing next month’s wellness workshop and asking for our suggestions. I would like to propose two practical topics that many colleagues would appreciate. First, a short session on ergonomic desk posture and eye-strain prevention would be very helpful for employees who spend long hours on laptops. Second, a workshop on practical stress-management and time-blocking techniques could improve daily focus.\n\nCould you also let us know whether the session will be streamed online so remote team members can participate as well?\n\nBest regards,\nMinh Tran, Product Operations',
  },
  {
    id: 'toeic-wr-q8',
    taskType: 'task2_opinion',
    taskGroup: 'task2',
    taskLabel: 'TOEIC Writing Q8 · Opinion Essay (300 từ)',
    topic: 'Q8: Luận Ý Kiến Công Sở (30 phút)',
    prompt:
      'Write an opinion essay of about 300 words (30 minutes): "Many organizations now invest heavily in automated AI tools to speed up routine workplace tasks. Do you agree or disagree that employees should spend more time learning AI collaboration skills than traditional manual skills? Give specific reasons and examples to support your opinion."',
    targetWords: 300,
    outlineVi: [
      'Mở bài (~50 từ): Dẫn bối cảnh chuyển đổi số + chốt rõ quan điểm đồng ý (nên ưu tiên kỹ năng phối hợp AI song song nền tảng tư duy).',
      'Thân bài 1 (~100 từ): Lý do 1 — Tăng tốc năng suất xử lý dữ liệu/báo cáo lặp lại + ví dụ cụ thể tại doanh nghiệp.',
      'Thân bài 2 (~100 từ): Lý do 2 — Nâng cao khả năng cạnh tranh nghề nghiệp & tập trung vào quyết định sáng tạo.',
      'Kết bài (~50 từ): Tóm tắt lại 2 luận điểm chính, không đưa ý hoàn toàn mới.',
    ],
    bandVocab: [
      { word: 'streamline', phonetic: '/ˈstriːmlaɪn/', meaning: 'tinh gọn, tối ưu hóa quy trình', example: 'AI tools help teams streamline repetitive reporting.', type: 'verb', level: 'hard' },
      { word: 'indispensable', phonetic: '/ˌɪndɪˈspensəbl/', meaning: 'không thể thiếu', example: 'Digital literacy has become an indispensable career asset.', type: 'adj', level: 'hard' },
    ],
    sampleAnswer:
      'As digital transformation accelerates across modern workplaces, automated artificial intelligence tools have rapidly reshaped how daily tasks are completed. I strongly agree that employees should dedicate more time to mastering AI collaboration skills rather than focusing primarily on traditional manual routines, because doing so maximizes productivity and ensures long-term career resilience.\n\nFirst, collaborating effectively with AI dramatically streamlines repetitive administrative work. In departments such as accounting, logistics, and customer support, tasks like summarizing meeting minutes, verifying invoice entries, or translating routine notices once consumed hours of manual effort. When staff learn how to prompt, verify, and refine AI outputs, they can complete those same responsibilities in a fraction of the time while reducing human fatigue errors. For instance, an operations analyst who pairs spreadsheet automation with AI anomaly checks can devote the saved hours to negotiating better supplier terms.\n\nSecond, prioritizing AI fluency makes employees far more adaptable in a competitive job market. Employers increasingly evaluate candidates not by how quickly they execute manual steps, but by how reliably they combine human judgment with modern software. While foundational analytical thinking remains essential to catch errors, workers who refuse to adopt automated tools risk falling behind peers who deliver faster, higher-quality results.\n\nIn conclusion, investing time in AI collaboration skills empowers professionals to eliminate tedious bottlenecks and focus on strategic decision-making. Therefore, both employees and companies benefit most when training prioritizes working smartly alongside modern technology.',
  },
];

export const TOEIC_SPEAKING_FILTERS = [
  { id: 'all', label: 'Đủ 11 câu chuẩn (11)' },
  { id: 'part1', label: 'Q1–4 Đọc & Tả tranh (4)' },
  { id: 'part2', label: 'Q5–10 Hỏi–Đáp & Bảng biểu (6)' },
  { id: 'part3', label: 'Q11 Trình bày quan điểm (1)' },
] as const;

export const TOEIC_WRITING_FILTERS = [
  { id: 'all', label: 'Đủ 8 câu chuẩn (8)' },
  { id: 'task1', label: 'Q1–7 Viết câu & Email (7)' },
  { id: 'task2', label: 'Q8 Luận ý kiến 300 từ (1)' },
] as const;
