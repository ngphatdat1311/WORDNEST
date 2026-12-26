import type {
  ExamAttemptSummary,
  ExamMistakeRecord,
  ExamPaper,
  ExamQuestion,
  PedagogyStyle,
  TeacherPersonaId,
  TeacherSettings,
  TeachingAction,
} from '../types/exam.ts';
import { resolveToeicPartId, TOEIC_PART_MAP } from './toeic-analytics.ts';

export interface TeacherPersonaMeta {
  id: TeacherPersonaId;
  name: string;
  roleVi: string;
  taglineVi: string;
  viVoice: string;
  enVoice: string;
  accentColor: string;
  bgTint: string;
  greetingVi: string;
  systemTonePrompt: string;
}

const CO_MY_PERSONA: TeacherPersonaMeta = {
  id: 'minh',
  name: 'Cô My',
  roleVi: 'Mentor IELTS / TOEIC Thực Chiến (1-1 Trực Tiếp)',
  taglineVi: 'Trò chuyện tự nhiên như ngồi kèm đối diện, soi bẫy nhanh, không văn mẫu',
  viVoice: 'vi-VN-HoaiMyNeural',
  enVoice: 'en-US-AvaMultilingualNeural',
  accentColor: '#1E5648',
  bgTint: '#E2F1EC',
  greetingVi:
    'Chọn câu cần hỏi hoặc bôi đen đoạn trên đề, cô My giải thích ngay tại đây.',
  systemTonePrompt:
    'Bạn là Cô My — giảng viên IELTS 8.5 / TOEIC 990 kèm 1-1. Xưng "cô" hoặc "mình", gọi học viên là "bạn". Nói thẳng trọng tâm, tự nhiên như người thật; CẤM văn mẫu AI kiểu "vâng", "chúc bạn học tốt", "hy vọng giúp ích", "tuyệt vời".',
};

export const TEACHER_PERSONAS: Record<TeacherPersonaId, TeacherPersonaMeta> = {
  mai: CO_MY_PERSONA,
  minh: CO_MY_PERSONA,
  alex: CO_MY_PERSONA,
};

export const DEFAULT_TEACHER_SETTINGS: TeacherSettings = {
  companionLevel: 'gentle',
  persona: 'minh',
  voiceId: 'hoaimy_vi',
  tutorVoiceId: 'gemini-aoede-co-my',
  voicePresetV28: true,
  voicePresetV2113: true,
  voicePresetV2135: true,
  voicePresetV2136: true,
  vieneuVoice: 'Adam',
  voiceEnabled: true,
  voiceRate: 1.0,
  autoAnnotate: true,
  avatarPlacement: 'pinned',
  pedagogy: 'socratic',
  proactiveFrequency: 'medium',
  backendMode: 'auto',
  speedProfile: 'fast',
  localEndpoint: 'http://127.0.0.1:41938',
  localModel: '',
};

export const EXAM_CATALOG: ExamPaper[] = [
  {
    id: 'ielts-academic-sample-1',
    track: 'ielts_academic',
    title: 'IELTS Academic Reading — Urban Vertical Forests',
    subtitle: 'Đề PDF chuẩn Cambridge · 10 câu (TFNG, MCQ, Summary Gap Fill)',
    badge: 'IELTS Academic',
    durationMin: 20,
    levelLabel: 'Band 6.0 – 8.0',
    description:
      'Bài đọc học thuật về kiến trúc rừng thẳng đứng và vi khí hậu đô thị trình bày dạng đề PDF chuẩn phòng thi. Tích hợp đầy đủ bẫy kinh điển: phân biệt FALSE vs NOT GIVEN, paraphrase học thuật và điền từ giới hạn.',
    pdfUrl: '/exams/ielts-academic-sample-1.pdf',
    pdfPageCount: 2,
    passages: [
      {
        id: 'ielts-p1',
        label: 'Passage 1',
        title: 'Vertical Forests and Urban Microclimate Resilience',
        subtitle: 'How living facades are reshaping heat islands in dense metropolitan centers',
        paragraphs: [
          {
            id: 'p1',
            heading: 'A',
            sentences: [
              {
                anchorId: 'p1_s1',
                text: 'Over the past two decades, rapidly expanding megacities have experienced an alarming rise in nighttime temperatures caused by concrete surfaces that absorb and re-emit solar radiation.',
                vi: 'Trong hai thập kỷ qua, các siêu đô thị mở rộng nhanh chóng đã chứng kiến nhiệt độ ban đêm tăng đáng báo động do bề mặt bê tông hấp thụ và bức xạ lại nhiệt mặt trời.',
              },
              {
                anchorId: 'p1_s2',
                text: 'Conventional ground-level parks mitigate this urban heat island effect, yet soaring land prices in financial districts make horizontal green spaces increasingly impractical.',
                vi: 'Các công viên mặt đất truyền thống giúp giảm hiệu ứng đảo nhiệt đô thị, nhưng giá đất tăng vọt ở khu tài chính khiến không gian xanh theo chiều ngang ngày càng kém khả thi.',
              },
              {
                anchorId: 'p1_s3',
                text: 'In response, architects in Milan, Singapore, and Nanjing have pioneered vertical forests—high-rise towers wrapped in cantilevered balconies engineered to support hundreds of mature trees and shrubs.',
                vi: 'Đáp lại, các kiến trúc sư tại Milan, Singapore và Nam Kinh đã tiên phong mô hình rừng thẳng đứng — những tòa tháp cao tầng có ban công chịu lực trồng hàng trăm cây trưởng thành và cây bụi.',
              },
            ],
          },
          {
            id: 'p2',
            heading: 'B',
            sentences: [
              {
                anchorId: 'p2_s1',
                text: 'Early skeptics predicted that high-altitude wind loads and limited soil depth would cause most facade trees to wither within five years.',
                vi: 'Những người hoài nghi ban đầu dự đoán gió mạnh trên cao và lớp đất nông sẽ khiến hầu hết cây trên mặt tiền héo chết trong vòng 5 năm.',
              },
              {
                anchorId: 'p2_s2',
                text: 'However, a ten-year botanical audit of Milan’s Bosco Verticale revealed unexpected resilience, with more than 92 percent of its original canopy thriving despite periodic summer droughts.',
                vi: 'Tuy nhiên, một cuộc kiểm định thực vật kéo dài 10 năm tại Bosco Verticale ở Milan cho thấy sức chống chịu bất ngờ, với hơn 92% tán cây ban đầu phát triển tốt bất chấp các đợt hạn hán mùa hè.',
              },
              {
                anchorId: 'p2_s3',
                text: 'This survival rate was not achieved by chance; botanists spent two years testing candidate species inside wind tunnels and anchoring root balls with braided steel cables.',
                vi: 'Tỷ lệ sống sót này không phải ngẫu nhiên; các nhà thực vật học đã dành hai năm thử nghiệm các loài cây trong hầm gió và neo bầu rễ bằng cáp thép bện.',
              },
            ],
          },
          {
            id: 'p3',
            heading: 'C',
            sentences: [
              {
                anchorId: 'p3_s1',
                text: 'Thermal imaging measurements confirm that leafy facades can lower interior summer cooling demand by up to 30 percent while trapping fine particulate matter along busy arterial roads.',
                vi: 'Các phép đo ảnh nhiệt xác nhận mặt tiền phủ cây có thể giảm nhu cầu làm mát mùa hè bên trong tới 30% đồng thời giữ lại bụi mịn dọc các tuyến đường huyết mạch.',
              },
              {
                anchorId: 'p3_s2',
                text: 'Nevertheless, urban economists caution that the embodied carbon of reinforced concrete slabs required to bear extra soil weight can take over two decades for the vegetation to offset.',
                vi: 'Tuy vậy, các nhà kinh tế đô thị cảnh báo lượng carbon hàm chứa trong các bản sàn bê tông cốt thép cần thiết để chịu thêm sức nặng đất trồng có thể khiến thảm cây mất hơn hai thập kỷ mới bù đắp nổi.',
              },
              {
                anchorId: 'p3_s3',
                text: 'Moreover, specialized abseiling gardeners—known locally as flying arborists—must prune branches twice annually, adding substantially to residents’ maintenance fees.',
                vi: 'Hơn nữa, những người làm vườn đu dây chuyên nghiệp — được gọi là thợ chăm cây trên không — phải cắt tỉa cành hai lần mỗi năm, làm tăng đáng kể phí bảo trì của cư dân.',
              },
            ],
          },
          {
            id: 'p4',
            heading: 'D',
            sentences: [
              {
                anchorId: 'p4_s1',
                text: 'To broaden access beyond luxury apartments, municipal planners in Singapore now pair public housing blocks with lightweight modular hydroponic panels instead of deep soil planters.',
                vi: 'Để mở rộng khả năng tiếp cận vượt ra ngoài các căn hộ cao cấp, các nhà quy hoạch Singapore hiện kết hợp khu nhà ở công cộng với các tấm thủy canh mô-đun nhẹ thay vì bồn đất sâu.',
              },
              {
                anchorId: 'p4_s2',
                text: 'Although these lighter screens house fewer bird species than full canopy towers, they cut structural concrete demand sharply and keep upkeep costs affordable for middle-income families.',
                vi: 'Mặc dù các mảng xanh nhẹ này nuôi ít loài chim hơn tháp cây tán lớn, chúng giảm mạnh nhu cầu bê tông chịu lực và giữ chi phí bảo dưỡng ở mức vừa túi tiền cho các gia đình thu nhập trung bình.',
              },
            ],
          },
        ],
      },
    ],
    questions: [
      {
        id: 'ielts-q1',
        number: 1,
        partLabel: 'Questions 1–4 · True / False / Not Given',
        passageId: 'ielts-p1',
        type: 'tfng',
        prompt:
          'High real estate costs in business centers are one reason why traditional parks are difficult to expand horizontally.',
        options: [
          { id: 'TRUE', label: 'TRUE', text: 'TRUE — Thông tin khớp với bài đọc' },
          { id: 'FALSE', label: 'FALSE', text: 'FALSE — Thông tin trái ngược với bài đọc' },
          { id: 'NOT GIVEN', label: 'NOT GIVEN', text: 'NOT GIVEN — Không có thông tin trong bài' },
        ],
        correctAnswer: 'TRUE',
        evidenceAnchorId: 'p1_s2',
        evidenceQuote: 'soaring land prices in financial districts make horizontal green spaces increasingly impractical',
        trapQuote: 'High real estate costs in business centers',
        skillTags: ['ielts_tfng', 'paraphrasing'],
        partTipVi:
          'Dạng <en>True / False / Not Given</en>: em nhớ so khớp nghĩa tổng thể qua <en>paraphrase</en>, đừng chỉ dò đúng từng từ y hệt nhé!',
        socraticHintVi:
          'Em nhìn lại câu thứ 2 ở đoạn A xem cụm <en>soaring land prices in financial districts</en> có đồng nghĩa với <en>high real estate costs in business centers</en> không nhé?',
        explanationVi:
          'Đáp án là <en>TRUE</en>. Trong đoạn A, <en>soaring land prices</en> = giá bất động sản tăng cao, <en>financial districts</en> = khu trung tâm kinh doanh, và <en>make horizontal green spaces increasingly impractical</en> khớp hoàn toàn với việc khó mở rộng công viên truyền thống.',
        theoryTitle: 'Nhận diện Paraphrase trong IELTS TFNG',
        theoryFormula: 'soaring land prices ≡ high real estate costs | financial districts ≡ business centers',
        theoryExample: 'Đừng tìm từ giống hệt — hãy tìm cặp đồng nghĩa theo ngữ cảnh.',
      },
      {
        id: 'ielts-q2',
        number: 2,
        partLabel: 'Questions 1–4 · True / False / Not Given',
        passageId: 'ielts-p1',
        type: 'tfng',
        prompt:
          'Most of the trees originally planted on Milan’s Bosco Verticale died within five years due to strong winds.',
        options: [
          { id: 'TRUE', label: 'TRUE', text: 'TRUE — Thông tin khớp với bài đọc' },
          { id: 'FALSE', label: 'FALSE', text: 'FALSE — Thông tin trái ngược với bài đọc' },
          { id: 'NOT GIVEN', label: 'NOT GIVEN', text: 'NOT GIVEN — Không có thông tin trong bài' },
        ],
        correctAnswer: 'FALSE',
        evidenceAnchorId: 'p2_s2',
        evidenceQuote: 'more than 92 percent of its original canopy thriving',
        trapQuote: 'died within five years',
        skillTags: ['ielts_tfng', 'contrast_trap'],
        socraticHintVi:
          'Cẩn thận bẫy ở đoạn B nhé! Câu 1 chỉ là lời dự đoán của <en>early skeptics</en>, em đọc ngay câu bắt đầu bằng <en>However</en> xem thực tế có bao nhiêu phần trăm cây sống sót?',
        explanationVi:
          'Đáp án là <en>FALSE</en>. Việc cây chết trong 5 năm chỉ là dự đoán của những người hoài nghi. Thực tế sau kiểm định 10 năm, hơn 92% tán cây ban đầu vẫn phát triển khỏe mạnh (<en>thriving</en>) — trái ngược hoàn toàn với câu hỏi!',
        theoryTitle: 'Bẫy đối lập "Predicted vs. Reality"',
        theoryFormula: 'Early skeptics predicted X, HOWEVER audit revealed NOT X → Đáp án là FALSE',
        theoryExample: 'Luôn kiểm tra từ chuyển hướng: However, Yet, In reality, Nevertheless.',
      },
      {
        id: 'ielts-q3',
        number: 3,
        partLabel: 'Questions 1–4 · True / False / Not Given',
        passageId: 'ielts-p1',
        type: 'tfng',
        prompt:
          'Nanjing currently has more vertical forest residential towers than Milan and Singapore combined.',
        options: [
          { id: 'TRUE', label: 'TRUE', text: 'TRUE — Thông tin khớp với bài đọc' },
          { id: 'FALSE', label: 'FALSE', text: 'FALSE — Thông tin trái ngược với bài đọc' },
          { id: 'NOT GIVEN', label: 'NOT GIVEN', text: 'NOT GIVEN — Không có thông tin trong bài' },
        ],
        correctAnswer: 'NOT GIVEN',
        evidenceAnchorId: 'p1_s3',
        evidenceQuote: 'architects in Milan, Singapore, and Nanjing have pioneered vertical forests',
        trapQuote: 'more vertical forest residential towers than Milan and Singapore combined',
        skillTags: ['ielts_tfng', 'not_given_comparison'],
        socraticHintVi:
          'Bài đọc có nhắc tới cả <en>Milan, Singapore, and Nanjing</en> ở đoạn A, nhưng em thử dò xem tác giả có hề so sánh số lượng tòa nhà giữa 3 thành phố này không nhé?',
        explanationVi:
          'Đáp án là <en>NOT GIVEN</en>. Đây là bẫy so sánh kinh điển của IELTS: bài đọc chỉ liệt kê 3 thành phố tiên phong, hoàn toàn KHÔNG so sánh thành phố nào có nhiều tòa tháp hơn.',
        theoryTitle: 'Bẫy So Sánh (Comparison Trap) → NOT GIVEN',
        theoryFormula: 'Câu hỏi có "more than / most / combined" nhưng bài chỉ liệt kê tên → thường là NOT GIVEN',
        theoryExample: 'Có nhắc tên đối tượng ≠ có so sánh hơn kém giữa các đối tượng đó.',
      },
      {
        id: 'ielts-q4',
        number: 4,
        partLabel: 'Questions 1–4 · True / False / Not Given',
        passageId: 'ielts-p1',
        type: 'tfng',
        prompt:
          'Maintenance costs for Bosco Verticale are fully subsidized by the Milan city government.',
        options: [
          { id: 'TRUE', label: 'TRUE', text: 'TRUE — Thông tin khớp với bài đọc' },
          { id: 'FALSE', label: 'FALSE', text: 'FALSE — Thông tin trái ngược với bài đọc' },
          { id: 'NOT GIVEN', label: 'NOT GIVEN', text: 'NOT GIVEN — Không có thông tin trong bài' },
        ],
        correctAnswer: 'FALSE',
        evidenceAnchorId: 'p3_s3',
        evidenceQuote: 'adding substantially to residents’ maintenance fees',
        trapQuote: 'fully subsidized by the Milan city government',
        skillTags: ['ielts_tfng', 'extreme_modifier'],
        socraticHintVi:
          'Em xem cuối đoạn C: chi phí thuê thợ tỉa cây đu dây được tính vào tiền của ai? Nếu nó làm tăng phí bảo trì của cư dân thì có thể được chính phủ trợ cấp 100% không?',
        explanationVi:
          'Đáp án là <en>FALSE</en>. Đoạn C nói rõ công việc cắt tỉa làm tăng đáng kể phí bảo trì của cư dân (<en>adding substantially to residents’ maintenance fees</en>), trái ngược với khẳng định được chính quyền trợ cấp toàn bộ (<en>fully subsidized</en>).',
        theoryTitle: 'Từ cực đoan trong IELTS (Extreme Words)',
        theoryFormula: 'fully / solely / never / always rất dễ tạo mâu thuẫn → kiểm tra kỹ để chọn FALSE',
      },
      {
        id: 'ielts-q5',
        number: 5,
        partLabel: 'Questions 5–7 · Multiple Choice',
        passageId: 'ielts-p1',
        type: 'mcq',
        prompt: 'What preparation helped the facade trees in Milan survive high-altitude conditions?',
        options: [
          { id: 'A', label: 'A', text: 'Replacing mature trees automatically every two years' },
          { id: 'B', label: 'B', text: 'Testing plant species in wind tunnels and securing their roots with steel cables' },
          { id: 'C', label: 'C', text: 'Installing glass barriers around every balcony to block all wind' },
          { id: 'D', label: 'D', text: 'Using deep underground irrigation pipes connected to nearby rivers' },
        ],
        correctAnswer: 'B',
        evidenceAnchorId: 'p2_s3',
        evidenceQuote: 'testing candidate species inside wind tunnels and anchoring root balls with braided steel cables',
        skillTags: ['ielts_mcq', 'detail_comprehension'],
        partTipVi:
          'Sang dạng <en>Multiple Choice</en> rồi! Em đọc kỹ câu hỏi trước, khoanh vùng đoạn văn rồi loại trừ từng đáp án nhiễu nhé.',
        socraticHintVi:
          'Em xem câu cuối đoạn B: các nhà thực vật học đã làm 2 việc cụ thể gì để đảm bảo tỷ lệ sống sót 92%?',
        explanationVi:
          'Đáp án đúng là <en>B</en>. Đoạn B nêu chính xác 2 biện pháp: thử nghiệm loài cây trong hầm gió (<en>wind tunnels</en>) và cố định bầu rễ bằng cáp thép bện (<en>anchoring root balls with braided steel cables</en>).',
      },
      {
        id: 'ielts-q6',
        number: 6,
        partLabel: 'Questions 5–7 · Multiple Choice',
        passageId: 'ielts-p1',
        type: 'mcq',
        prompt: 'What environmental concern do urban economists raise in Paragraph C?',
        options: [
          { id: 'A', label: 'A', text: 'Trees on tall buildings fail to reduce summer air-conditioning usage' },
          { id: 'B', label: 'B', text: 'Extra reinforced concrete needed to hold soil creates carbon emissions that take decades to offset' },
          { id: 'C', label: 'C', text: 'Fine dust collected on leaves poisons groundwater during heavy rain' },
          { id: 'D', label: 'D', text: 'Flying arborists disturb nesting birds along arterial highways' },
        ],
        correctAnswer: 'B',
        evidenceAnchorId: 'p3_s2',
        evidenceQuote: 'embodied carbon of reinforced concrete slabs required to bear extra soil weight can take over two decades for the vegetation to offset',
        skillTags: ['ielts_mcq', 'inference_detail'],
        socraticHintVi:
          'Tìm cụm <en>urban economists caution</en> ở đoạn C nhé — họ đang lo ngại về lượng carbon đến từ vật liệu xây dựng nào?',
        explanationVi:
          'Đáp án đúng là <en>B</en>. Các nhà kinh tế đô thị lưu ý lượng <en>embodied carbon</en> từ sàn bê tông cốt thép chịu sức nặng đất trồng có thể mất hơn 20 năm (<en>over two decades</en>) cây xanh mới bù đắp được.',
      },
      {
        id: 'ielts-q7',
        number: 7,
        partLabel: 'Questions 5–7 · Multiple Choice',
        passageId: 'ielts-p1',
        type: 'mcq',
        prompt: 'According to Paragraph D, what is a trade-off of Singapore’s lightweight hydroponic panels?',
        options: [
          { id: 'A', label: 'A', text: 'They cannot be installed on public housing blocks' },
          { id: 'B', label: 'B', text: 'They require more structural concrete than soil balconies' },
          { id: 'C', label: 'C', text: 'They support fewer bird species than full-canopy towers' },
          { id: 'D', label: 'D', text: 'They double the maintenance fees for middle-income residents' },
        ],
        correctAnswer: 'C',
        evidenceAnchorId: 'p4_s2',
        evidenceQuote: 'house fewer bird species than full canopy towers',
        skillTags: ['ielts_mcq', 'contrast_clause'],
        socraticHintVi:
          'Từ <en>trade-off</en> nghĩa là sự đánh đổi (mặt hạn chế đi kèm lợi ích). Em xem mệnh đề bắt đầu bằng <en>Although</en> ở câu cuối đoạn D nhé!',
        explanationVi:
          'Đáp án đúng là <en>C</en>. Mệnh đề nhượng bộ <en>Although these lighter screens house fewer bird species...</en> chỉ rõ mặt đánh đổi: giảm chi phí và bê tông nhưng ít chim cư trú hơn.',
      },
      {
        id: 'ielts-q8',
        number: 8,
        partLabel: 'Questions 8–10 · Summary Completion (ONE WORD ONLY)',
        passageId: 'ielts-p1',
        type: 'gap_fill',
        prompt:
          'Thermal imaging shows that vegetated exteriors can cut indoor summer cooling needs by up to 30 percent and capture fine ______ near heavy traffic.',
        correctAnswer: 'particulate',
        acceptedAnswers: ['particulate', 'particulates'],
        evidenceAnchorId: 'p3_s1',
        evidenceQuote: 'trapping fine particulate matter along busy arterial roads',
        skillTags: ['ielts_gap_fill', 'word_limit'],
        partTipVi:
          'Chú ý yêu cầu <en>ONE WORD ONLY</en>! Em xác định loại từ cần điền (danh từ/tính từ) trước rồi tìm đúng từ nguyên gốc trong bài nhé.',
        socraticHintVi:
          'Nhìn câu đầu đoạn C: sau từ <en>fine</en> ở cụm <en>trapping fine ... matter</en> là từ nào? Chỉ điền 1 từ duy nhất nhé!',
        explanationVi:
          'Đáp án là <en>particulate</en> (cụm gốc: <en>trapping fine particulate matter</en> — giữ lại bụi mịn). Lưu ý không gõ 2 từ vì đề giới hạn <en>ONE WORD ONLY</en>.',
        theoryTitle: 'Chiến thuật điền từ giới hạn (ONE WORD ONLY)',
        theoryFormula: '1. Kiểm tra giới hạn từ → 2. Xác định từ loại → 3. Chép chính xác chính tả từ bài đọc',
      },
      {
        id: 'ielts-q9',
        number: 9,
        partLabel: 'Questions 8–10 · Summary Completion (ONE WORD ONLY)',
        passageId: 'ielts-p1',
        type: 'gap_fill',
        prompt:
          'Specialized gardeners who trim tree branches twice a year are nicknamed flying ______.',
        correctAnswer: 'arborists',
        acceptedAnswers: ['arborists'],
        evidenceAnchorId: 'p3_s3',
        evidenceQuote: 'known locally as flying arborists',
        skillTags: ['ielts_gap_fill', 'paraphrasing'],
        socraticHintVi:
          'Cụm <en>nicknamed</en> trong câu hỏi tương đương với <en>known locally as</en> ở đoạn C — em xem ngay từ đứng sau <en>flying</en> nhé!',
        explanationVi:
          'Đáp án là <en>arborists</en> (nhớ có chữ <en>s</en> số nhiều vì chủ ngữ <en>Specialized gardeners</en> là số nhiều).',
      },
      {
        id: 'ielts-q10',
        number: 10,
        partLabel: 'Questions 8–10 · Summary Completion (ONE WORD ONLY)',
        passageId: 'ielts-p1',
        type: 'gap_fill',
        prompt:
          'To keep maintenance affordable in public housing, Singapore uses modular ______ panels instead of deep soil planters.',
        correctAnswer: 'hydroponic',
        acceptedAnswers: ['hydroponic'],
        evidenceAnchorId: 'p4_s1',
        evidenceQuote: 'lightweight modular hydroponic panels instead of deep soil planters',
        skillTags: ['ielts_gap_fill', 'collocation'],
        socraticHintVi:
          'Ở đoạn D, ngay giữa hai từ <en>modular</en> và <en>panels</en> là tính từ kỹ thuật trồng cây không dùng đất nào nhỉ?',
        explanationVi:
          'Đáp án là <en>hydroponic</en> (thủy canh) — nằm chính xác trong cụm <en>lightweight modular hydroponic panels</en> ở đoạn D.',
      },
    ],
    vocabHighlights: [
      {
        word: 'mitigate',
        phonetic: '/ˈmɪt.ɪ.ɡeɪt/',
        meaning: 'làm giảm nhẹ, xoa dịu tác hại',
        example: 'Ground-level parks mitigate the urban heat island effect.',
        type: 'verb',
        level: 'hard',
      },
      {
        word: 'resilience',
        phonetic: '/rɪˈzɪl.jəns/',
        meaning: 'khả năng chống chịu, phục hồi bền bỉ',
        example: 'The audit revealed unexpected resilience despite summer droughts.',
        type: 'noun',
        level: 'hard',
      },
      {
        word: 'embodied carbon',
        phonetic: '/ɪmˈbɒd.id ˈkɑː.bən/',
        meaning: 'lượng carbon hàm chứa trong quá trình sản xuất vật liệu',
        example: 'Reinforced concrete carries high embodied carbon.',
        type: 'phrase',
        level: 'hard',
      },
      {
        word: 'offset',
        phonetic: '/ˌɒfˈset/',
        meaning: 'bù đắp, cân bằng lại',
        example: 'It can take over two decades for trees to offset construction emissions.',
        type: 'verb',
        level: 'medium',
      },
      {
        word: 'hydroponic',
        phonetic: '/ˌhaɪ.drəˈpɒn.ɪk/',
        meaning: 'thủy canh (trồng cây trong dung dịch dinh dưỡng, không dùng đất)',
        example: 'Modular hydroponic panels cut concrete weight sharply.',
        type: 'adj',
        level: 'hard',
      },
      {
        word: 'trade-off',
        phonetic: '/ˈtreɪd.ɒf/',
        meaning: 'sự đánh đổi giữa lợi ích và hạn chế',
        example: 'Fewer bird habitats is a trade-off for lower structural costs.',
        type: 'noun',
        level: 'medium',
      },
    ],
  },
  {
    id: 'toeic-lr-sample-1',
    track: 'toeic_lr',
    title: 'TOEIC Reading Intensive — Part 5, 6 & 7 Double Passage',
    subtitle: 'Đề PDF chuẩn ETS · 12 câu (Ngữ pháp thực chiến & Email doanh nghiệp)',
    badge: 'TOEIC LR',
    durationMin: 20,
    levelLabel: 'Target 650 – 900+',
    description:
      'Đề PDF 2 trang chuẩn bố cục ETS: Part 5 (từ loại, giới từ, liên từ, câu điều kiện đảo ngữ), Part 6 (thông báo nội bộ) và Part 7 (đọc hiểu đôi Email + Thông báo thay đổi lịch).',
    pdfUrl: '/exams/toeic-lr-sample-1.pdf',
    pdfPageCount: 2,
    passages: [
      {
        id: 'toeic-p6',
        label: 'Part 6 · Memo',
        title: 'Internal Memo — Quarterly Logistics Software Upgrade',
        subtitle: 'Questions 5–8 refer to the following memorandum',
        paragraphs: [
          {
            id: 't6_p1',
            sentences: [
              {
                anchorId: 't6_s1',
                text: 'TO: All Regional Warehouse Coordinators | FROM: Hannah Sato, Operations Director | DATE: October 12',
              },
              {
                anchorId: 't6_s2',
                text: 'Starting next Monday, HarborLine Logistics will transition to Version 4.2 of our inventory tracking platform in order to [5] ______ shipment errors during the peak holiday season.',
                vi: 'Bắt đầu từ thứ Hai tới, HarborLine Logistics sẽ chuyển sang phiên bản 4.2 của nền tảng theo dõi kho nhằm [5] ______ lỗi giao hàng trong mùa cao điểm lễ hội.',
              },
              {
                anchorId: 't6_s3',
                text: 'All supervisors must complete the 45-minute interactive tutorial prior to Friday at 5:00 P.M. [6] ______, their warehouse accounts will remain temporarily restricted on Monday morning.',
                vi: 'Mọi giám sát viên phải hoàn thành bài hướng dẫn 45 phút trước 5 giờ chiều thứ Sáu. [6] ______, tài khoản kho của họ sẽ tạm thời bị giới hạn vào sáng thứ Hai.',
              },
              {
                anchorId: 't6_s4',
                text: 'The IT support desk will host two live troubleshooting sessions on Thursday afternoon. [7] ______. Employees who attend either session will receive a printed quick-reference checklist.',
                vi: 'Bộ phận hỗ trợ CNTT sẽ tổ chức hai buổi giải đáp trực tiếp vào chiều thứ Năm. [7] ______. Nhân viên tham gia một trong hai buổi sẽ nhận được bảng hướng dẫn in nhanh.',
              },
              {
                anchorId: 't6_s5',
                text: 'We greatly appreciate your [8] ______ throughout this system migration.',
                vi: 'Chúng tôi rất trân trọng sự [8] ______ của các bạn trong suốt quá trình chuyển đổi hệ thống này.',
              },
            ],
          },
        ],
      },
      {
        id: 'toeic-p7',
        label: 'Part 7 · Double Passage',
        title: 'Document 1: Vendor E-mail  +  Document 2: Revised Delivery Notice',
        subtitle: 'Questions 9–12 refer to the following e-mail and revised notice',
        paragraphs: [
          {
            id: 't7_doc1',
            heading: 'Document 1 — E-mail',
            sentences: [
              {
                anchorId: 't7_d1_s1',
                text: 'From: David Park (GreenLeaf Roasters) | To: Clara Morales (Bistro Verde) | Date: March 4 | Subject: Spring Espresso Bean Order #GL-408',
              },
              {
                anchorId: 't7_d1_s2',
                text: 'Dear Ms. Morales, thank you for placing Order #GL-408 for 40 kilograms of our single-origin Colombian espresso blend.',
                vi: 'Kính gửi cô Morales, cảm ơn cô đã đặt đơn hàng #GL-408 gồm 40 kg hạt espresso Colombia nguyên chất.',
              },
              {
                anchorId: 't7_d1_s3',
                text: 'Because your order exceeds 30 kilograms, you qualify for our complimentary express courier delivery and a 10 percent seasonal loyalty discount.',
                vi: 'Vì đơn hàng của cô vượt quá 30 kg, cô đủ điều kiện nhận giao hàng chuyển phát nhanh miễn phí và giảm giá khách hàng thân thiết 10%.',
              },
              {
                anchorId: 't7_d1_s4',
                text: 'Your shipment is currently scheduled to arrive at your Riverfront Avenue café on Thursday, March 7, between 8:00 A.M. and 10:00 A.M.',
                vi: 'Lô hàng hiện dự kiến giao tới quán cà phê trên đại lộ Riverfront vào thứ Năm ngày 7/3, từ 8:00 đến 10:00 sáng.',
              },
            ],
          },
          {
            id: 't7_doc2',
            heading: 'Document 2 — Revised Notice',
            sentences: [
              {
                anchorId: 't7_d2_s1',
                text: 'SERVICE UPDATE — GreenLeaf Roasters Dispatch | Posted: March 6 at 2:15 P.M.',
              },
              {
                anchorId: 't7_d2_s2',
                text: 'Due to emergency bridge maintenance on Riverfront Avenue, all morning courier vans originally routed for Thursday, March 7, have been rescheduled to Friday, March 8, at the same time window.',
                vi: 'Do bảo trì cầu khẩn cấp trên đại lộ Riverfront, toàn bộ xe giao buổi sáng dự kiến đi vào thứ Năm 7/3 đã được dời sang thứ Sáu 8/3 cùng khung giờ.',
              },
              {
                anchorId: 't7_d2_s3',
                text: 'Clients requiring urgent Thursday pickup may collect their sealed bags directly from our Harbor District roasting facility before 4:00 P.M. at no extra charge.',
                vi: 'Khách hàng cần lấy gấp trong ngày thứ Năm có thể tự đến nhận túi đóng kín tại xưởng rang khu Harbor trước 4:00 chiều hoàn toàn miễn phí.',
              },
            ],
          },
        ],
      },
    ],
    questions: [
      {
        id: 'toeic-q1',
        number: 1,
        partLabel: 'Part 5 · Incomplete Sentences (Word Forms)',
        type: 'mcq',
        prompt:
          'The marketing team must submit a ______ breakdown of advertising expenses before the board approves next quarter’s budget.',
        options: [
          { id: 'A', label: 'A', text: 'detail' },
          { id: 'B', label: 'B', text: 'detailed' },
          { id: 'C', label: 'C', text: 'detailing' },
          { id: 'D', label: 'D', text: 'detailedly' },
        ],
        correctAnswer: 'B',
        trapQuote: 'a ______ breakdown',
        skillTags: ['toeic_part5', 'word_forms'],
        partTipVi:
          'Mẹo giải nhanh <en>TOEIC Part 5</en> trong 10 giây: nhìn 4 đáp án cùng gốc từ → đây là câu <en>Word Form</en>, chỉ cần soi 2 từ đứng ngay trước và sau chỗ trống!',
        socraticHintVi:
          'Nhìn cụm <en>a ______ breakdown</en>: trước chỗ trống là mạo từ <en>a</en>, sau là danh từ <en>breakdown</en> (bảng phân tích chi tiết). Vậy chỗ trống cần loại từ gì?',
        explanationVi:
          'Đáp án là <en>B (detailed)</en>. Cấu trúc <en>a + adj + noun</en> cần tính từ bổ nghĩa cho danh từ <en>breakdown</en>. Tính từ chuẩn là <en>detailed</en> (chi tiết).',
        theoryTitle: 'Công thức cụm danh từ TOEIC Part 5',
        theoryFormula: 'a / an / the / sở hữu cách + [Tính từ] + Danh từ',
        theoryExample: 'a detailed report / an updated schedule / our revised policy',
      },
      {
        id: 'toeic-q2',
        number: 2,
        partLabel: 'Part 5 · Incomplete Sentences (Conjunctions vs Prepositions)',
        type: 'mcq',
        prompt:
          '______ the sudden power outage in the downtown branch, all customer transactions were backed up without any data loss.',
        options: [
          { id: 'A', label: 'A', text: 'Although' },
          { id: 'B', label: 'B', text: 'Despite' },
          { id: 'C', label: 'C', text: 'Because' },
          { id: 'D', label: 'D', text: 'Unless' },
        ],
        correctAnswer: 'B',
        trapQuote: 'the sudden power outage in the downtown branch',
        skillTags: ['toeic_part5', 'preposition_vs_conjunction'],
        socraticHintVi:
          'Soi nhanh xem sau chỗ trống là một **cụm danh từ** hay một **mệnh đề có S + V**? Có động từ chia thì nào trước dấu phẩy không em?',
        explanationVi:
          'Đáp án là <en>B (Despite)</en>. Cụm <en>the sudden power outage in the downtown branch</en> là cụm danh từ (không có động từ chính), nên loại ngay 3 liên từ <en>Although / Because / Unless</en>.',
        theoryTitle: 'Bẫy kinh điển Despite vs. Although',
        theoryFormula: 'Despite / In spite of + Noun Phrase / V-ing\nAlthough / Even though + S + V',
        theoryExample: 'Despite the delay, the meeting started smoothly.',
      },
      {
        id: 'toeic-q3',
        number: 3,
        partLabel: 'Part 5 · Incomplete Sentences (Conditionals Inversion)',
        type: 'mcq',
        prompt:
          '______ you have any questions regarding the revised travel reimbursement policy, please contact the accounting office directly.',
        options: [
          { id: 'A', label: 'A', text: 'Should' },
          { id: 'B', label: 'B', text: 'Were' },
          { id: 'C', label: 'C', text: 'Had' },
          { id: 'D', label: 'D', text: 'Would' },
        ],
        correctAnswer: 'A',
        trapQuote: 'you have any questions',
        skillTags: ['toeic_part5', 'inversion'],
        socraticHintVi:
          'Đây là bẫy đảo ngữ câu điều kiện loại 1 rất hay gặp ở TOEIC 750+! Phía sau có động từ nguyên mẫu <en>have</en> và vế sau là câu mệnh lệnh <en>please contact</en> — trợ động từ nào đảo lên đầu thay cho <en>If</en>?',
        explanationVi:
          'Đáp án là <en>A (Should)</en>. Đảo ngữ câu điều kiện loại 1: <en>Should + S + V(nguyên mẫu)</en> = <en>If + S + should + V</en> (Nếu bạn có bất kỳ câu hỏi nào...).',
        theoryTitle: 'Đảo ngữ câu điều kiện trong TOEIC',
        theoryFormula: 'Loại 1: Should + S + V-inf\nLoại 2: Were + S + to V\nLoại 3: Had + S + V3/ed',
        theoryExample: 'Should you need assistance, call extension 402.',
      },
      {
        id: 'toeic-q4',
        number: 4,
        partLabel: 'Part 5 · Incomplete Sentences (Subject-Verb Agreement)',
        type: 'mcq',
        prompt:
          'Every employee who participates in the annual wellness challenge ______ eligible for a complimentary gym pass.',
        options: [
          { id: 'A', label: 'A', text: 'are' },
          { id: 'B', label: 'B', text: 'were' },
          { id: 'C', label: 'C', text: 'is' },
          { id: 'D', label: 'D', text: 'be' },
        ],
        correctAnswer: 'C',
        trapQuote: 'Every employee',
        skillTags: ['toeic_part5', 'sv_agreement'],
        socraticHintVi:
          'Đừng để mệnh đề quan hệ <en>who participates in...</en> làm rối mắt nhé! Chủ ngữ thật đứng ngay đầu câu là <en>Every employee</en> — số ít hay số nhiều?',
        explanationVi:
          'Đáp án là <en>C (is)</en>. Chủ ngữ bắt đầu bằng <en>Every / Each + danh từ số ít</en> luôn đi với động từ chia số ít ở hiện tại (<en>is</en>).',
        theoryTitle: 'Hòa hợp Chủ ngữ – Động từ với Every / Each',
        theoryFormula: 'Every / Each + N(số ít) + [mệnh đề phụ] + V(số ít)',
      },
      {
        id: 'toeic-q5',
        number: 5,
        partLabel: 'Part 6 · Text Completion',
        passageId: 'toeic-p6',
        type: 'mcq',
        prompt: 'Choose the best word to fill blank [5] in the memorandum.',
        options: [
          { id: 'A', label: 'A', text: 'minimize' },
          { id: 'B', label: 'B', text: 'enlarge' },
          { id: 'C', label: 'C', text: 'repeat' },
          { id: 'D', label: 'D', text: 'persuade' },
        ],
        correctAnswer: 'A',
        evidenceAnchorId: 't6_s2',
        evidenceQuote: 'in order to [5] ______ shipment errors during the peak holiday season',
        skillTags: ['toeic_part6', 'vocabulary_context'],
        partTipVi:
          'Sang <en>Part 6</en> rồi! Nhớ đọc liền mạch câu trước và câu sau chỗ trống vì có cả câu liên kết ngữ nghĩa.',
        socraticHintVi:
          'Công ty nâng cấp phần mềm theo dõi kho để làm gì với <en>shipment errors</en> (lỗi giao hàng) vào mùa cao điểm?',
        explanationVi:
          'Đáp án là <en>A (minimize)</en> — giảm thiểu lỗi giao hàng (<en>minimize shipment errors</en>), là collocation chuẩn xác trong ngữ cảnh logistics.',
      },
      {
        id: 'toeic-q6',
        number: 6,
        partLabel: 'Part 6 · Text Completion',
        passageId: 'toeic-p6',
        type: 'mcq',
        prompt: 'Choose the best transition word to fill blank [6].',
        options: [
          { id: 'A', label: 'A', text: 'Therefore' },
          { id: 'B', label: 'B', text: 'Otherwise' },
          { id: 'C', label: 'C', text: 'Similarly' },
          { id: 'D', label: 'D', text: 'Furthermore' },
        ],
        correctAnswer: 'B',
        evidenceAnchorId: 't6_s3',
        evidenceQuote: 'must complete the 45-minute interactive tutorial prior to Friday at 5:00 P.M. [6] ______, their warehouse accounts will remain temporarily restricted',
        skillTags: ['toeic_part6', 'transitions'],
        socraticHintVi:
          'Câu trước là yêu cầu bắt buộc (<en>must complete...</en>), câu sau là hậu quả nếu KHÔNG làm (<en>accounts will remain restricted</en>). Từ nối nào mang nghĩa "Nếu không thì"?',
        explanationVi:
          'Đáp án là <en>B (Otherwise)</en> = nếu không thì. Đây là trạng từ liên kết kinh điển trong thông báo quy định ở TOEIC Part 6.',
        theoryTitle: 'Trạng từ nối hậu quả "Otherwise"',
        theoryFormula: 'Must / Should do A. Otherwise, [hậu quả xấu B sẽ xảy ra].',
      },
      {
        id: 'toeic-q7',
        number: 7,
        partLabel: 'Part 6 · Sentence Insertion',
        passageId: 'toeic-p6',
        type: 'mcq',
        prompt: 'Choose the best sentence to fill blank [7].',
        options: [
          { id: 'A', label: 'A', text: 'The new office cafeteria menu will also launch next month.' },
          { id: 'B', label: 'B', text: 'Registration is optional, though new coordinators are strongly encouraged to join.' },
          { id: 'C', label: 'C', text: 'Previous software versions were sold to a retail partner in Europe.' },
          { id: 'D', label: 'D', text: 'Please return all borrowed safety helmets to the main lobby.' },
        ],
        correctAnswer: 'B',
        evidenceAnchorId: 't6_s4',
        evidenceQuote: 'host two live troubleshooting sessions on Thursday afternoon. [7] ______. Employees who attend either session',
        skillTags: ['toeic_part6', 'sentence_insertion'],
        socraticHintVi:
          'Câu trước nói về <en>two live troubleshooting sessions</en>, câu sau nói về <en>Employees who attend either session</en>. Câu nào nối mượt về việc đăng ký tham dự buổi này?',
        explanationVi:
          'Đáp án là <en>B</en>. Nó giữ mạch liên kết chặt chẽ giữa 2 buổi hỗ trợ trực tiếp và người tham gia (<en>Registration... encouraged to join → Employees who attend either session</en>).',
      },
      {
        id: 'toeic-q8',
        number: 8,
        partLabel: 'Part 6 · Text Completion (Word Forms)',
        passageId: 'toeic-p6',
        type: 'mcq',
        prompt: 'Choose the best word to fill blank [8].',
        options: [
          { id: 'A', label: 'A', text: 'cooperate' },
          { id: 'B', label: 'B', text: 'cooperative' },
          { id: 'C', label: 'C', text: 'cooperation' },
          { id: 'D', label: 'D', text: 'cooperatively' },
        ],
        correctAnswer: 'C',
        evidenceAnchorId: 't6_s5',
        evidenceQuote: 'We greatly appreciate your [8] ______ throughout this system migration.',
        skillTags: ['toeic_part6', 'word_forms'],
        socraticHintVi:
          'Ngay trước chỗ trống là tính từ sở hữu <en>your</en> và sau là giới từ <en>throughout</en> → chỗ trống bắt buộc phải là loại từ nào?',
        explanationVi:
          'Đáp án là <en>C (cooperation)</en>. Sau tính từ sở hữu <en>your</en> cần một danh từ: <en>appreciate your cooperation</en> (trân trọng sự hợp tác của bạn).',
      },
      {
        id: 'toeic-q9',
        number: 9,
        partLabel: 'Part 7 · Double Passage',
        passageId: 'toeic-p7',
        type: 'mcq',
        prompt: 'Why did Ms. Morales qualify for free express courier delivery?',
        options: [
          { id: 'A', label: 'A', text: 'She agreed to pick up the shipment at the Harbor District facility.' },
          { id: 'B', label: 'B', text: 'Her order weight was greater than 30 kilograms.' },
          { id: 'C', label: 'C', text: 'She ordered beans during the winter clearance event.' },
          { id: 'D', label: 'D', text: 'Her café is located next to GreenLeaf Roasters.' },
        ],
        correctAnswer: 'B',
        evidenceAnchorId: 't7_d1_s3',
        evidenceQuote: 'Because your order exceeds 30 kilograms, you qualify for our complimentary express courier delivery',
        skillTags: ['toeic_part7', 'paraphrasing'],
        partTipVi:
          'Part 7 đọc hiểu đôi: luôn để ý câu hỏi nào cần **kết hợp thông tin cả 2 văn bản** (cross-passage) nhé!',
        socraticHintVi:
          'Xem đoạn Email (Document 1), cụm <en>complimentary express courier delivery</en> tương đương với giao nhanh miễn phí — điều kiện đi kèm ngay trước đó là gì?',
        explanationVi:
          'Đáp án là <en>B</en>. Từ <en>complimentary</en> = miễn phí, và <en>exceeds 30 kilograms</en> = lớn hơn 30 kg (cô đặt 40 kg).',
      },
      {
        id: 'toeic-q10',
        number: 10,
        partLabel: 'Part 7 · Double Passage (Cross-Passage Inference)',
        passageId: 'toeic-p7',
        type: 'mcq',
        prompt:
          'Based on BOTH documents, when is Order #GL-408 now expected to be delivered to Bistro Verde?',
        options: [
          { id: 'A', label: 'A', text: 'Thursday, March 7, between 8:00 A.M. and 10:00 A.M.' },
          { id: 'B', label: 'B', text: 'Thursday, March 7, before 4:00 P.M.' },
          { id: 'C', label: 'C', text: 'Friday, March 8, between 8:00 A.M. and 10:00 A.M.' },
          { id: 'D', label: 'D', text: 'Friday, March 8, after 2:15 P.M.' },
        ],
        correctAnswer: 'C',
        evidenceAnchorId: 't7_d2_s2',
        evidenceQuote: 'originally routed for Thursday, March 7, have been rescheduled to Friday, March 8, at the same time window',
        trapQuote: 'Thursday, March 7, between 8:00 A.M. and 10:00 A.M.',
        skillTags: ['toeic_part7', 'cross_passage'],
        socraticHintVi:
          'Cẩn thận bẫy câu A! Document 1 hẹn sáng thứ Năm 7/3 ở <en>Riverfront Avenue</en>, nhưng em xem ngay thông báo cập nhật ngày 6/3 ở Document 2 xem các chuyến xe đi <en>Riverfront Avenue</en> bị dời sang ngày nào nhé!',
        explanationVi:
          'Đáp án là <en>C</en>. Ghép 2 văn bản: quán ở <en>Riverfront Avenue</en> hẹn giao 8:00–10:00 sáng thứ Năm 7/3 (Doc 1), và thông báo ngày 6/3 dời toàn bộ chuyến sáng 7/3 trên đường này sang **thứ Sáu 8/3 cùng khung giờ** (Doc 2).',
        theoryTitle: 'Chiến thuật ghép 2 văn bản (Cross-Passage)',
        theoryFormula: 'Thông tin gốc (Doc 1: địa chỉ + giờ) + Cập nhật mới nhất (Doc 2: đổi ngày) = Đáp án cuối',
      },
      {
        id: 'toeic-q11',
        number: 11,
        partLabel: 'Part 7 · Double Passage',
        passageId: 'toeic-p7',
        type: 'mcq',
        prompt: 'What caused the change in GreenLeaf Roasters’ delivery schedule?',
        options: [
          { id: 'A', label: 'A', text: 'A shortage of Colombian espresso beans' },
          { id: 'B', label: 'B', text: 'Emergency repair work on a bridge on Riverfront Avenue' },
          { id: 'C', label: 'C', text: 'A software upgrade at the dispatch warehouse' },
          { id: 'D', label: 'D', text: 'Severe coastal storms in the Harbor District' },
        ],
        correctAnswer: 'B',
        evidenceAnchorId: 't7_d2_s2',
        evidenceQuote: 'Due to emergency bridge maintenance on Riverfront Avenue',
        skillTags: ['toeic_part7', 'detail_comprehension'],
        socraticHintVi:
          'Tìm cụm chỉ nguyên nhân <en>Due to...</en> ngay đầu câu chính của Document 2 nhé!',
        explanationVi:
          'Đáp án là <en>B</en>. <en>emergency bridge maintenance</en> = công tác sửa chữa/bảo trì cầu khẩn cấp trên đại lộ Riverfront.',
      },
      {
        id: 'toeic-q12',
        number: 12,
        partLabel: 'Part 7 · Double Passage',
        passageId: 'toeic-p7',
        type: 'mcq',
        prompt:
          'If Ms. Morales urgently needs her coffee beans on Thursday, March 7, what can she do?',
        options: [
          { id: 'A', label: 'A', text: 'Pay an express surcharge for evening courier service' },
          { id: 'B', label: 'B', text: 'Pick up the order herself at the Harbor District roasting facility before 4:00 P.M.' },
          { id: 'C', label: 'C', text: 'Cancel Order #GL-408 and request a 10 percent refund' },
          { id: 'D', label: 'D', text: 'Ask the courier to deliver to a branch on another street' },
        ],
        correctAnswer: 'B',
        evidenceAnchorId: 't7_d2_s3',
        evidenceQuote: 'collect their sealed bags directly from our Harbor District roasting facility before 4:00 P.M. at no extra charge',
        skillTags: ['toeic_part7', 'detail_comprehension'],
        socraticHintVi:
          'Đọc câu cuối cùng của Document 2: khách cần lấy gấp ngày thứ Năm được quyền làm gì mà không mất thêm phí (<en>at no extra charge</en>)?',
        explanationVi:
          'Đáp án là <en>B</en>. <en>collect directly from our Harbor District roasting facility before 4:00 P.M.</en> = tự đến lấy tại xưởng rang khu Harbor trước 4 giờ chiều.',
      },
    ],
    vocabHighlights: [
      {
        word: 'complimentary',
        phonetic: '/ˌkɒm.plɪˈmen.tər.i/',
        meaning: 'miễn phí (quà tặng / dịch vụ đi kèm cho khách)',
        example: 'Orders over 30 kg qualify for complimentary express delivery.',
        type: 'adj',
        level: 'medium',
      },
      {
        word: 'reimbursement',
        phonetic: '/ˌriː.ɪmˈbɜːs.mənt/',
        meaning: 'sự hoàn trả chi phí (công tác, hóa đơn)',
        example: 'Please review the revised travel reimbursement policy.',
        type: 'noun',
        level: 'hard',
      },
      {
        word: 'prior to',
        phonetic: '/ˈpraɪ.ər tuː/',
        meaning: 'trước (thời điểm / sự kiện nào đó — trang trọng hơn before)',
        example: 'Supervisors must complete the tutorial prior to Friday.',
        type: 'phrase',
        level: 'medium',
      },
      {
        word: 'troubleshooting',
        phonetic: '/ˈtrʌb.əlˌʃuː.tɪŋ/',
        meaning: 'khắc phục sự cố, gỡ lỗi kỹ thuật',
        example: 'The IT desk will host two live troubleshooting sessions.',
        type: 'noun',
        level: 'medium',
      },
      {
        word: 'reschedule',
        phonetic: '/ˌriːˈʃed.juːl/',
        meaning: 'dời lịch, xếp lại thời gian',
        example: 'Morning vans have been rescheduled to Friday.',
        type: 'verb',
        level: 'easy',
      },
      {
        word: 'eligible',
        phonetic: '/ˈel.ɪ.dʒə.bəl/',
        meaning: 'đủ điều kiện, đủ tiêu chuẩn',
        example: 'Every participant is eligible for a free gym pass.',
        type: 'adj',
        level: 'medium',
      },
    ],
  },
];

// Populate default PDF page coordinates for bundled sample exams so the PDF viewer
// can auto-jump straight to the question stem or passage evidence without duplication.
for (const exam of EXAM_CATALOG) {
  if (exam.id === 'ielts-academic-sample-1') {
    for (const q of exam.questions) {
      q.evidencePage = 1;
      q.questionPage = 2;
      q.hasAnswerKey = true;
    }
  } else if (exam.id === 'toeic-lr-sample-1') {
    for (const q of exam.questions) {
      const page = q.number <= 8 ? 1 : 2;
      q.evidencePage = page;
      q.questionPage = page;
      q.hasAnswerKey = true;
    }
  }
}

export function getExamById(id: string): ExamPaper | undefined {
  return EXAM_CATALOG.find((e) => e.id === id);
}

export function normalizeExamAnswer(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[.,;:!?]+$/g, '')
    .trim();
}

export function isQuestionAnswerCorrect(q: ExamQuestion, userAnswer: string): boolean {
  if (q.hasAnswerKey === false || !q.correctAnswer.trim()) return false;
  const cleanUser = normalizeExamAnswer(userAnswer);
  if (!cleanUser) return false;
  if (q.type === 'gap_fill') {
    const valid = q.acceptedAnswers?.length ? q.acceptedAnswers : [q.correctAnswer];
    return valid.some((ans) => normalizeExamAnswer(ans) === cleanUser);
  }
  return normalizeExamAnswer(q.correctAnswer) === cleanUser;
}

export function convertRatioToIeltsBand(
  ratio: number,
  skill: 'reading' | 'listening' = 'reading'
): number {
  const clamped = Math.max(0, Math.min(1, ratio));
  const eq40 = Math.round(clamped * 40);
  if (skill === 'listening') {
    // Official IELTS Listening 40-question band conversion
    if (eq40 >= 39) return 9.0;
    if (eq40 >= 37) return 8.5;
    if (eq40 >= 35) return 8.0;
    if (eq40 >= 32) return 7.5;
    if (eq40 >= 30) return 7.0;
    if (eq40 >= 26) return 6.5;
    if (eq40 >= 23) return 6.0;
    if (eq40 >= 18) return 5.5;
    if (eq40 >= 16) return 5.0;
    if (eq40 >= 13) return 4.5;
    if (eq40 >= 10) return 4.0;
    if (eq40 >= 6) return 3.5;
    if (eq40 >= 4) return 3.0;
    return eq40 > 0 ? 2.5 : 0;
  }
  // Standard IELTS Academic Reading band mapping (scaled from 40 questions)
  if (eq40 >= 39) return 9.0;
  if (eq40 >= 37) return 8.5;
  if (eq40 >= 35) return 8.0;
  if (eq40 >= 33) return 7.5;
  if (eq40 >= 30) return 7.0;
  if (eq40 >= 27) return 6.5;
  if (eq40 >= 23) return 6.0;
  if (eq40 >= 19) return 5.5;
  if (eq40 >= 15) return 5.0;
  if (eq40 >= 13) return 4.5;
  if (eq40 >= 10) return 4.0;
  if (eq40 >= 6) return 3.5;
  if (eq40 >= 4) return 3.0;
  return eq40 > 0 ? 2.5 : 0;
}

function interpolateEtsTable(raw100: number, anchors: ReadonlyArray<readonly [number, number]>): number {
  const x = Math.max(0, Math.min(100, raw100));
  for (let i = 0; i < anchors.length - 1; i++) {
    const [x0, y0] = anchors[i];
    const [x1, y1] = anchors[i + 1];
    if (x >= x0 && x <= x1) {
      const t = x1 === x0 ? 0 : (x - x0) / (x1 - x0);
      const val = y0 + t * (y1 - y0);
      return Math.max(5, Math.min(495, Math.round(val / 5) * 5));
    }
  }
  return 495;
}

// Non-linear ETS TOEIC 2020-2024 Listening & Reading calibration anchors (raw /100 -> scaled 5..495)
const ETS_LISTENING_ANCHORS: ReadonlyArray<readonly [number, number]> = [
  [0, 5], [7, 5], [15, 45], [25, 95], [35, 145], [45, 200],
  [55, 260], [65, 325], [75, 390], [85, 450], [93, 495], [100, 495],
];
const ETS_READING_ANCHORS: ReadonlyArray<readonly [number, number]> = [
  [0, 5], [10, 5], [20, 45], [30, 95], [40, 150], [50, 210],
  [60, 270], [70, 330], [80, 390], [90, 450], [97, 495], [100, 495],
];

export function convertRatioToToeicListeningScaled(ratio: number): number {
  const clamped = Math.max(0, Math.min(1, ratio));
  return interpolateEtsTable(clamped * 100, ETS_LISTENING_ANCHORS);
}

export function convertRatioToToeicReadingScaled(ratio: number): number {
  const clamped = Math.max(0, Math.min(1, ratio));
  return interpolateEtsTable(clamped * 100, ETS_READING_ANCHORS);
}

export function convertRatioToToeicScaled(ratio: number): number {
  const clamped = Math.max(0, Math.min(1, ratio));
  return Math.max(
    10,
    Math.min(990, convertRatioToToeicListeningScaled(clamped) + convertRatioToToeicReadingScaled(clamped))
  );
}

/**
 * Identifies learner-assembled custom exams ("Đi chợ Tự lắp đề"),
 * mistake drills ("Ôn lỗi sai"), and local custom PDF exams.
 * Covers both canonical `wn-custom-` / `wn-mistake-` prefixes and legacy `custom-` / `mistake-`.
 */
export function isCustomExamPaper(exam: { id: string; isCustomPdf?: boolean } | null | undefined): boolean {
  if (!exam) return false;
  const id = exam.id || '';
  return Boolean(
    exam.isCustomPdf ||
      id.startsWith('wn-custom-') ||
      id.startsWith('wn-mistake-') ||
      id.startsWith('custom-') ||
      id.startsWith('mistake-')
  );
}

export function gradeExamAttempt(params: {
  exam: ExamPaper;
  answers: Record<string, string>;
  mode: 'tutor' | 'mock';
  durationSec: number;
  /** Optional cap on how many leading questions may copy static `explanationVi` into `examMistakes` (e.g. 15 for Free tier). */
  maxExplanations?: number | null;
}): {
  summary: ExamAttemptSummary;
  mistakes: ExamMistakeRecord[];
  perQuestionCorrect: Record<string, boolean>;
} {
  const { exam, answers, mode, durationSec, maxExplanations } = params;
  let correctCount = 0;
  const skillBreakdown: Record<string, { correct: number; total: number }> = {};
  const mistakes: ExamMistakeRecord[] = [];
  const perQuestionCorrect: Record<string, boolean> = {};
  const nowIso = new Date().toISOString();
  const hasExplLimit = typeof maxExplanations === 'number' && Number.isFinite(maxExplanations);

  let keyedCount = 0;
  for (let idx = 0; idx < exam.questions.length; idx++) {
    const q = exam.questions[idx];
    const questionOrder = idx + 1;
    const hasKey = q.hasAnswerKey !== false && Boolean(q.correctAnswer.trim());
    const userAns = (answers[q.id] || '').trim();
    if (!hasKey) {
      continue;
    }
    keyedCount++;
    const ok = isQuestionAnswerCorrect(q, userAns);
    perQuestionCorrect[q.id] = ok;
    if (ok) {
      correctCount++;
    } else {
      const explLocked = hasExplLimit && questionOrder > (maxExplanations as number);
      mistakes.push({
        id: `m_${exam.id}_${q.id}_${Date.now().toString(36)}`,
        examId: exam.id,
        examTitle: exam.title,
        track: exam.track,
        questionId: q.id,
        questionNumber: q.number,
        prompt: q.prompt,
        userAnswer: userAns || '(Bỏ trống)',
        correctAnswer: q.correctAnswer,
        skillTags: q.skillTags,
        explanationVi: explLocked ? '' : q.explanationVi.replace(/<\/?en>/g, ''),
        createdAt: nowIso,
      });
    }

    for (const tag of q.skillTags) {
      if (!skillBreakdown[tag]) {
        skillBreakdown[tag] = { correct: 0, total: 0 };
      }
      skillBreakdown[tag].total += 1;
      if (ok) skillBreakdown[tag].correct += 1;
    }

    // Record exact TOEIC Part 1..7 accuracy for 7-Part weakness analytics (Đợt 18)
    if (exam.track === 'toeic_lr') {
      const partId = resolveToeicPartId({
        number: q.number,
        partLabel: q.partLabel,
        skillTags: q.skillTags,
        examId: exam.id,
      });
      if (partId) {
        const partTag = TOEIC_PART_MAP[partId].skillTag;
        if (!q.skillTags.includes(partTag)) {
          if (!skillBreakdown[partTag]) {
            skillBreakdown[partTag] = { correct: 0, total: 0 };
          }
          skillBreakdown[partTag].total += 1;
          if (ok) skillBreakdown[partTag].correct += 1;
        }
      }
    }
  }

  const answeredCount = Object.values(answers).filter((v) => v.trim()).length;
  const unkeyed = keyedCount === 0;
  const totalCount = keyedCount > 0 ? keyedCount : exam.questions.length;
  const ratio = keyedCount > 0 ? correctCount / keyedCount : 0;
  const isToeicListeningOnly =
    exam.track === 'toeic_lr' &&
    (exam.skill === 'listening' ||
      exam.questions.every((q) => /part\s*[1-4]\b|listening/i.test(q.partLabel)));
  const isToeicReadingOnly =
    exam.track === 'toeic_lr' &&
    !isToeicListeningOnly &&
    (exam.skill === 'reading' ||
      exam.questions.every((q) => !/part\s*[1-4]\b|listening/i.test(q.partLabel)));
  const numericScore =
    unkeyed
      ? 0
      : exam.track === 'ielts_academic'
        ? convertRatioToIeltsBand(ratio, exam.skill === 'listening' ? 'listening' : 'reading')
        : isToeicListeningOnly
          ? convertRatioToToeicListeningScaled(ratio)
          : isToeicReadingOnly
            ? convertRatioToToeicReadingScaled(ratio)
            : convertRatioToToeicScaled(ratio);
  const scoreLabel =
    unkeyed
      ? `Đã hoàn thành ${answeredCount}/${exam.questions.length} câu (Chưa có key tự chấm)`
      : exam.track === 'ielts_academic'
        ? `Band ${numericScore.toFixed(1)}`
        : isToeicListeningOnly
          ? `TOEIC Listening ~${numericScore}/495`
          : isToeicReadingOnly
            ? `TOEIC Reading ~${numericScore}/495`
            : `TOEIC ~${numericScore}/990`;

  const summary: ExamAttemptSummary = {
    id: `att_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    examId: exam.id,
    examTitle: exam.title,
    track: exam.track,
    mode,
    correctCount,
    totalCount,
    answeredCount,
    unkeyed: unkeyed || undefined,
    scoreLabel,
    numericScore,
    durationSec: Math.max(1, Math.round(durationSec)),
    skillBreakdown,
    completedAt: nowIso,
  };

  return { summary, mistakes, perQuestionCorrect };
}

/**
 * Extracts a quoted or English target word/phrase that the learner is asking about
 * (e.g., "Từ soaring land prices nghĩa là gì?" -> "soaring land prices").
 */
const VI_DIACRITIC_RE = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;
const VI_UNACCENTED_STOPWORDS = new Set([
  'tu', 'cum', 'cau', 'chu', 'nghia', 'la', 'gi', 'vay', 'thay', 'oi', 'nha', 'nhe',
  'dich', 'giup', 'em', 'minh', 'voi', 'cho', 'hoi', 'xem', 'giai', 'thich', 'sang',
  'tieng', 'viet', 'dap', 'an', 'dung', 'sai', 'noi', 'thang', 'ra', 'di', 'sao',
  'khong', 'ko', 'duoc', 'dc', 'nay', 'kia', 'day', 'tai', 'vi', 'ban', 'chot', 'luon',
  'what', 'does', 'mean', 'meaning', 'of', 'the', 'is', 'in', 'vietnamese',
]);

export function extractQueriedEnglishTerm(studentMessage?: string): string | null {
  if (!studentMessage) return null;
  const quoted = studentMessage.match(/["'“”‘’`]([^"'“”‘’`]{2,80})["'“”‘’`]/);
  if (quoted && /[A-Za-z]{2,}/.test(quoted[1]) && !VI_DIACRITIC_RE.test(quoted[1])) {
    return quoted[1].trim();
  }
  // Tokenize BEFORE filtering so Vietnamese words with diacritics are dropped whole,
  // never shredded into consonant gibberish like "p n ng l g N i th ng ra i"!
  const rawTokens = studentMessage
    .replace(/[?!.,;:()[\]{}]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const englishTokens: string[] = [];
  for (const tok of rawTokens) {
    if (VI_DIACRITIC_RE.test(tok)) continue;
    if (!/^[A-Za-z][A-Za-z'\-]{1,}$/.test(tok)) continue;
    const low = tok.toLowerCase();
    if (VI_UNACCENTED_STOPWORDS.has(low)) continue;
    // Must contain at least one English vowel
    if (!/[aeiouy]/i.test(low)) continue;
    englishTokens.push(tok);
  }
  if (englishTokens.length === 0) return null;
  const joined = englishTokens.join(' ').trim();
  return joined.length >= 2 ? joined.slice(0, 70) : null;
}

/**
 * Deterministic Offline Smart Coach that produces rich on-paper teaching actions
 * and context-aware conversational replies (greetings, vocabulary lookup, translation,
 * grammar/theory, trap analysis, progressive non-repeating hints, and full explanations)
 * with zero repetitive canned loops even before Gemini / Antigravity Local is connected.
 */
export function buildOfflineTeachingActions(params: {
  question: ExamQuestion;
  pedagogy: PedagogyStyle;
  trigger: 'proactive_enter' | 'proactive_stuck' | 'after_answer' | 'student_ask' | 'review';
  userAnswer?: string;
  studentMessage?: string;
  personaId?: TeacherPersonaId;
  chatHistory?: Array<{ role: string; text: string }>;
  vocabHighlights?: ExamPaper['vocabHighlights'];
  translatedTerm?: { term: string; vi: string };
  translatedPromptVi?: string;
  translatedEvidenceVi?: string;
  examMeta?: {
    title?: string;
    track?: ExamPaper['track'];
    skill?: 'listening' | 'reading' | 'full';
    durationMin?: number;
    totalQuestions?: number;
  };
}): { actions: TeachingAction[]; summaryText: string; replyChips: string[] } {
  const {
    question,
    pedagogy,
    trigger,
    userAnswer,
    studentMessage,
    chatHistory = [],
    vocabHighlights = [],
    translatedTerm,
    translatedPromptVi,
    translatedEvidenceVi,
    examMeta,
  } = params;
  const actions: TeachingAction[] = [];

  const qAnchor = `q_${question.id}`;
  const evAnchor = question.evidenceAnchorId;
  const msg = (studentMessage || '').trim();
  const msgLower = msg.toLowerCase();

  if (trigger === 'proactive_enter') {
    if (question.partTipVi) {
      actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'encouraging' });
      if (question.trapQuote) {
        actions.push({
          type: 'underline',
          anchorId: qAnchor,
          quote: question.trapQuote,
          style: 'wavy',
          color: 'accent',
        });
      }
      const huyTip = `Rồi sang dạng mới nè bạn! ${question.partTipVi} Bạn thử liếc nhanh câu ${question.number} xem thấy cụm nào đáng ngờ chưa?`;
      actions.push({ type: 'speak', text: huyTip });
      return {
        actions,
        summaryText: huyTip,
        replyChips: ['Cô chỉ mình vùng dẫn chứng đi', 'Câu này có bẫy gì không cô?', 'Để mình tự làm thử'],
      };
    }
    if (question.trapQuote) {
      const tip = `Ê khoan nha, câu ${question.number} mình gạch nhẹ cụm "${question.trapQuote}" đó — bạn đọc kỹ chỗ này coi đề có đang gài mình không ha?`;
      actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'explaining' });
      actions.push({
        type: 'underline',
        anchorId: qAnchor,
        quote: question.trapQuote,
        style: 'wavy',
        color: 'accent',
      });
      actions.push({ type: 'speak', text: tip });
      return {
        actions,
        summaryText: tip,
        replyChips: ['Gài chỗ nào vậy cô?', 'À mình thấy rồi!', 'Chữa kỹ câu này đi'],
      };
    }
    return { actions: [], summaryText: '', replyChips: [] };
  }

  if (trigger === 'proactive_stuck') {
    if (evAnchor) {
      actions.push({ type: 'scroll_to', anchorId: evAnchor });
      actions.push({ type: 'move_avatar', anchorId: evAnchor, emotion: 'encouraging' });
      if (question.evidenceQuote) {
        actions.push({
          type: 'highlight',
          anchorId: evAnchor,
          quote: question.evidenceQuote,
          color: 'gold',
          label: `Soi chỗ này (Câu ${question.number})`,
        });
      }
    } else {
      actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'encouraging' });
    }
    const text = `Ủa thấy bạn hơi khựng ở câu ${question.number} đúng không? Đừng dịch hết cả đoạn cho rối nha — nhìn đúng chỗ mình vừa tô kìa: ${question.socraticHintVi}`;
    actions.push({ type: 'speak', text });
    return {
      actions,
      summaryText: text,
      replyChips: ['À mình hiểu hướng rồi!', 'Vẫn hơi cấn, giải thích thêm đi cô', 'Chốt đáp án luôn đi'],
    };
  }

  if (trigger === 'after_answer' && userAnswer) {
    // Custom PDF questions without an answer key must NEVER be falsely marked wrong!
    if (question.hasAnswerKey === false || !question.correctAnswer.trim()) {
      actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'thinking' });
      const discuss = `Ok mình thấy bạn chọn ${userAnswer} ở câu ${question.number} rồi nè! Đề PDF này chưa nhập đáp án chuẩn — bạn muốn mình đọc trang đề bên trái rồi phân tích xem chọn ${userAnswer} có chắc kèo không?`;
      actions.push({ type: 'speak', text: discuss });
      return {
        actions,
        summaryText: discuss,
        replyChips: ['Cô đọc đề phân tích giúp mình!', 'Mình chỉ đang phân vân thôi'],
      };
    }

    const ok = isQuestionAnswerCorrect(question, userAnswer);
    if (ok) {
      actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'celebrating' });
      actions.push({
        type: 'circle',
        anchorId: question.type === 'gap_fill' ? qAnchor : `${qAnchor}_opt_${question.correctAnswer}`,
        color: 'green',
      });
      const praise = `Ừa chuẩn bài luôn câu ${question.number}! Bạn chọn ${userAnswer} là bắt trúng mạch rồi đó — sang tiếp câu sau không hay muốn mình nói kỹ hơn lý do?`;
      actions.push({ type: 'speak', text: praise });
      return {
        actions,
        summaryText: praise,
        replyChips: ['Nói kỹ hơn lý do đi cô', 'Ok chốt, qua câu tiếp!'],
      };
    }

    if (pedagogy === 'socratic') {
      if (evAnchor) {
        actions.push({ type: 'scroll_to', anchorId: evAnchor });
        actions.push({ type: 'move_avatar', anchorId: evAnchor, emotion: 'thinking' });
        if (question.evidenceQuote) {
          actions.push({
            type: 'highlight',
            anchorId: evAnchor,
            quote: question.evidenceQuote,
            color: 'gold',
            label: 'Nhìn lại chỗ này',
          });
        }
      } else {
        actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'thinking' });
      }
      if (question.type !== 'gap_fill') {
        actions.push({ type: 'strikethrough', anchorId: `${qAnchor}_opt_${userAnswer}` });
      }
      const nudge = `Khoan khoan, bình tĩnh nha bạn! Chọn ${userAnswer} là dính bẫy nhẹ ở câu ${question.number} rồi. ${question.socraticHintVi}`;
      actions.push({ type: 'speak', text: nudge });
      return {
        actions,
        summaryText: nudge,
        replyChips: ['À mình thấy bẫy rồi, để chọn lại!', 'Ủa sao lại sai vậy cô?', 'Cô chốt đáp án luôn đi'],
      };
    }
  }

  // ── Smart Intent Routing for student_ask (never repeats the same canned line!) ──
  if (trigger === 'student_ask') {
    const prevTeacherTexts = chatHistory
      .filter((m) => m.role === 'teacher')
      .map((m) => m.text);
    const alreadySpokeHint = prevTeacherTexts.some(
      (t) => t.includes(question.socraticHintVi.slice(0, 28)) || t.includes('khoanh vùng trên đề')
    );
    const alreadySpokeTheory = prevTeacherTexts.some(
      (t) =>
        (question.theoryTitle && t.includes(question.theoryTitle)) ||
        t.includes('Công thức nhớ nhanh')
    );
    const alreadySpokeFull = prevTeacherTexts.some((t) =>
      t.includes(question.explanationVi.slice(0, 28))
    );

    const asksHintOnly =
      /gợi ý|đừng nói đáp án|không lộ|không nói đáp án|hint|hướng làm/i.test(msgLower);
    const asksDirectAnswer =
      !asksHintOnly && /chốt|đáp án|chữa|kết quả|nói thẳng|giải thích kỹ/i.test(msgLower);

    // 1. Greeting / acknowledgement / social chat
    const isPureGreeting =
      Boolean(msg) &&
      /^(chào|hello|hi|hey|alo|cô ơi|cô my ơi|thầy ơi|ê cô|ê thầy|cảm ơn|cam on|thanks|thank you|ok|oke|okay|được rồi|hiểu rồi|rõ rồi|tuyệt|hay quá|sang câu sau|qua câu tiếp)\b/i.test(
        msgLower
      ) && msg.length <= 45;
    if (isPureGreeting) {
      actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'encouraging' });
      const isThanksOrDone = /cảm ơn|cam on|thanks|hiểu rồi|rõ rồi|sang câu|qua câu|tuyệt|hay quá/i.test(
        msgLower
      );
      const reply = isThanksOrDone
        ? `Quá ngon luôn! Chốt xong câu ${question.number} rồi thì bạn bấm chuyển qua câu tiếp theo đi, đụng câu nào khó lại gọi mình nha.`
        : `Chào bạn nha! Mình đang ngồi ngay cạnh ở câu ${question.number} đây. Bạn muốn mình dịch câu hỏi, tra nghĩa từ khó, chỉ mẹo làm hay gợi ý vùng dẫn chứng nào?`;
      actions.push({ type: 'speak', text: reply });
      return {
        actions,
        summaryText: reply,
        replyChips: [
          'Dịch câu này giúp mình',
          'Chỉ mình vùng dẫn chứng đi',
          'Cho mình công thức câu này',
        ],
      };
    }

    // 1.5. Exam overview / structure / time allocation / strategy ("giới thiệu đề thi, các phần và phân bổ thời gian")
    const asksExamOverview =
      /giới thiệu|cấu trúc|các phần|phân bổ|thời gian|chiến thuật|mẹo làm bài|cách làm đề|bao nhiêu câu|bao nhiêu phút|trước khi làm/i.test(
        msgLower
      );
    if (asksExamOverview) {
      actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'encouraging' });
      const title = examMeta?.title || 'bộ đề luyện thi này';
      const totalQ = examMeta?.totalQuestions || 100;
      const dur = examMeta?.durationMin || (examMeta?.skill === 'listening' ? 45 : 75);
      const isListening =
        examMeta?.skill === 'listening' || /part\s*[1-4]\b|listening/i.test(question.partLabel || '');
      const isIelts = examMeta?.track === 'ielts_academic';

      const overviewReply = isIelts
        ? [
            `📋 **Giới thiệu nhanh ${title}** (${totalQ} câu · ${dur} phút):`,
            `• **Passage 1 (Câu 1–13 · ~15 phút):** Dễ nhất, tập trung ăn trọn điểm bằng Scanning từ khóa (tên riêng, năm, con số).`,
            `• **Passage 2 (Câu 14–26 · ~20 phút):** Độ khó trung bình — ưu tiên làm Gap Fill / MCQ trước, Matching Headings làm sau khi đã đọc lướt.`,
            `• **Passage 3 (Câu 27–40 · ~25 phút):** Học thuật sâu nhất — chú ý bẫy cực đoan (\`all\`, \`only\`, \`never\`) ở câu TFNG / YNNG.`,
            `💡 *Mẹo:* Không kẹt quá 90 giây ở 1 câu; cắm cờ 🚩 rồi quay lại sau. *(Bấm nút Cài đặt AI ở góc trên phải để gắn Gemini API Key miễn phí cho Cô My trả lời tự do mọi câu hỏi nhé!)*`,
          ].join('\n\n')
        : isListening
          ? [
              `🎧 **Giới thiệu nhanh ${title}** (${totalQ} câu · ${dur} phút — Audio chạy liên tục):`,
              `• **Part 1 (Câu 1–6 · ~3 phút):** Mô tả tranh — nghe kỹ động từ chính (\`V-ing\` / \`be + V3\`), loại bẫy tranh không người.`,
              `• **Part 2 (Câu 7–31 · ~9 phút):** Hỏi–Đáp 3 lựa chọn (A/B/C) — bắt ngay từ để hỏi đầu câu (\`Who/Where/When/Why/How\`), cẩn thận bẫy lặp từ đồng âm.`,
              `• **Part 3 (Câu 32–70 · ~17 phút):** 13 đoạn hội thoại (3 câu/đoạn) — **tận dụng thời gian đọc Directions & khoảng nghỉ 8 giây để đọc trước 3 câu hỏi tiếp theo!**`,
              `• **Part 4 (Câu 71–100 · ~16 phút):** 10 bài nói ngắn (3 câu/bài) — áp dụng y hệt kỹ thuật đọc trước câu hỏi và bắt từ paraphrase.`,
              `💡 *Lưu ý âm thanh:* Một số bộ đề như ETS 2026 tách thành từng track ngắn nối tiếp (VD: 54 track cho 100 câu) — trình phát sẽ **tự động chuyển tiếp** sang track kế tiếp khi hết track. *(Bấm nút Cài đặt AI góc trên phải để gắn Gemini API Key miễn phí cho Cô My trò chuyện AI đầy đủ nhé!)*`,
            ].join('\n\n')
          : [
              `📖 **Giới thiệu nhanh ${title}** (${totalQ} câu · ${dur} phút):`,
              `• **Part 5 (Câu 101–130 · 10–12 phút):** 30 câu Ngữ pháp & Từ vựng — trung bình ~20 giây/câu; câu từ loại nhìn 4 đáp án chốt trong 5 giây.`,
              `• **Part 6 (Câu 131–146 · 8–10 phút):** 4 bài điền đoạn văn — đọc cả câu trước & sau chỗ trống, đặc biệt là 4 câu điền cả câu.`,
              `• **Part 7 (Câu 147–200 · 53–55 phút):** 54 câu Đọc hiểu (đoạn đơn → đoạn đôi → đoạn ba) — trung bình ~1 phút/câu; đọc câu hỏi trước rồi Scan từ khóa trong bài.`,
              `💡 *Mẹo phân bổ:* Không vượt quá mốc **22 phút** khi xong Part 5–6 để giữ đủ sức cho bài đôi/ba cuối Part 7. *(Bấm nút Cài đặt AI góc trên phải để gắn Gemini API Key miễn phí cho Cô My phân tích sâu từng câu nhé!)*`,
            ].join('\n\n');

      actions.push({ type: 'speak', text: overviewReply });
      return {
        actions,
        summaryText: overviewReply,
        replyChips: [
          'Mẹo ăn điểm nhanh Part 1–2',
          'Bắt đầu làm câu 1 luôn cô!',
          'Dịch câu hỏi giúp mình',
        ],
      };
    }

    // 2. Vocabulary meaning lookup ("Từ X nghĩa là gì?", "X là gì?")
    const asksVocab = /nghĩa là gì|là gì|meaning|từ này|cụm này|giải thích từ|giải thích lại từ/i.test(
      msgLower
    );
    if (asksVocab) {
      actions.push({ type: 'move_avatar', anchorId: evAnchor || qAnchor, emotion: 'explaining' });
      const queriedTerm = translatedTerm?.term || extractQueriedEnglishTerm(msg);
      const vocabHit = queriedTerm
        ? vocabHighlights.find(
            (v) =>
              v.word.toLowerCase() === queriedTerm.toLowerCase() ||
              v.word.toLowerCase().includes(queriedTerm.toLowerCase()) ||
              queriedTerm.toLowerCase().includes(v.word.toLowerCase())
          )
        : vocabHighlights[0];

      if (vocabHit) {
        const reply = `Từ <en>${vocabHit.word}</en> đọc là ${vocabHit.phonetic || ''}, nghĩa tiếng Việt là ${vocabHit.meaning}. Ví dụ trong ngữ cảnh: <en>${vocabHit.example}</en>. Bạn thấy áp vào câu ${question.number} dễ hiểu hơn chưa?`;
        actions.push({ type: 'speak', text: reply });
        return {
          actions,
          summaryText: reply,
          replyChips: ['À hiểu nghĩa rồi!', 'Dịch luôn cả câu hỏi đi cô', 'Chốt đáp án câu này'],
        };
      }
      if (translatedTerm?.term && translatedTerm.vi) {
        const reply = `Cụm <en>${translatedTerm.term}</en> nghĩa tiếng Việt là "${translatedTerm.vi}" nha bạn! Áp nghĩa này vào câu ${question.number}${question.evidenceQuote ? `, đối chiếu với đoạn <en>${question.evidenceQuote}</en>` : ''} là thấy rõ ý tác giả ngay đó.`;
        actions.push({ type: 'speak', text: reply });
        return {
          actions,
          summaryText: reply,
          replyChips: ['Dịch cả câu dẫn chứng đi cô', 'Chốt đáp án luôn đi'],
        };
      }
      const fallbackVocab = question.trapQuote || question.evidenceQuote;
      const reply = fallbackVocab
        ? `Ở câu ${question.number}, cụm từ khóa quan trọng nhất là <en>${fallbackVocab}</en>. ${question.socraticHintVi}`
        : `Bạn gõ rõ từ tiếng Anh muốn hỏi (ví dụ: "Từ resilience nghĩa là gì?") hoặc bôi đen thẳng chữ đó trên đề để mình dịch ngay cho bạn nhé!`;
      actions.push({ type: 'speak', text: reply });
      return {
        actions,
        summaryText: reply,
        replyChips: ['Dịch câu này giúp mình', 'Chốt đáp án luôn đi'],
      };
    }

    // 3. Translation request ("Dịch câu này", "Dịch đoạn này")
    const asksTranslate = /\bdịch\b|translate|tiếng việt/i.test(msgLower);
    if (asksTranslate) {
      if (evAnchor) {
        actions.push({ type: 'scroll_to', anchorId: evAnchor });
        actions.push({ type: 'move_avatar', anchorId: evAnchor, emotion: 'explaining' });
        if (question.evidenceQuote) {
          actions.push({
            type: 'highlight',
            anchorId: evAnchor,
            quote: question.evidenceQuote,
            color: 'gold',
            label: `Câu dẫn chứng (Câu ${question.number})`,
          });
        }
      } else {
        actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'explaining' });
      }
      const parts: string[] = [];
      if (translatedPromptVi) {
        parts.push(`Câu hỏi số ${question.number} dịch thoáng là: "${translatedPromptVi}".`);
      }
      if (translatedEvidenceVi && question.evidenceQuote) {
        parts.push(
          `Còn câu dẫn chứng trong bài có ý là: "${translatedEvidenceVi}".`
        );
      }
      const reply =
        parts.length > 0
          ? `${parts.join(' ')} Nghe qua bản dịch là bạn thấy khớp hay lệch với đáp án nào chưa?`
          : `Ý chính của câu ${question.number} nằm ở chỗ này nè: ${question.socraticHintVi}`;
      actions.push({ type: 'speak', text: reply });
      return {
        actions,
        summaryText: reply,
        replyChips: ['À mình thấy rồi!', 'Chỉ rõ bẫy câu này đi cô', 'Chốt đáp án luôn đi'],
      };
    }

    // 4. Grammar / Theory / Formula / Strategy question
    const asksTheory = /công thức|ngữ pháp|lý thuyết|mẹo|cách làm|dạng bài|quy tắc|phân biệt/i.test(
      msgLower
    );
    if (asksTheory) {
      actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'explaining' });
      if (question.theoryTitle && question.theoryFormula) {
        actions.push({
          type: 'theory_card',
          anchorId: qAnchor,
          title: question.theoryTitle,
          formula: question.theoryFormula,
          example: question.theoryExample,
        });
        const reply = `Công thức nhớ nhanh cho câu ${question.number} là ${question.theoryTitle}: ${question.theoryFormula}${question.theoryExample ? ` Ví dụ: ${question.theoryExample}.` : ''} Mình vừa ghim bảng công thức lên đề cho bạn xem lại rồi đó!`;
        actions.push({ type: 'speak', text: reply });
        return {
          actions,
          summaryText: reply,
          replyChips: ['Dễ hiểu ghê! Giờ chốt câu này đi', 'Dịch câu dẫn chứng giúp mình'],
        };
      }
      if (question.partTipVi) {
        const reply = `Mẹo thực chiến cho dạng này nè bạn: ${question.partTipVi} Áp thẳng vào câu ${question.number} là lọc đáp án siêu nhanh luôn!`;
        actions.push({ type: 'speak', text: reply });
        return {
          actions,
          summaryText: reply,
          replyChips: ['Thử áp vào câu này đi cô', 'Chốt đáp án luôn cho mình'],
        };
      }
    }

    // 5. Trap / Why wrong / Specific option inquiry ("bẫy chỗ nào", "tại sao sai", "gài chỗ nào")
    const asksTrap = /bẫy|gài|tại sao|vì sao|sai chỗ|sao lại|khác gì|phân vân/i.test(msgLower);

    if (asksTrap && !asksDirectAnswer && question.trapQuote && !alreadySpokeTheory) {
      actions.push({ type: 'move_avatar', anchorId: evAnchor || qAnchor, emotion: 'thinking' });
      actions.push({
        type: 'underline',
        anchorId: qAnchor,
        quote: question.trapQuote,
        style: 'wavy',
        color: 'red',
      });
      if (evAnchor && question.evidenceQuote) {
        actions.push({
          type: 'highlight',
          anchorId: evAnchor,
          quote: question.evidenceQuote,
          color: 'gold',
          label: `Đối chiếu bẫy câu ${question.number}`,
        });
      }
      const trapReply = [
        `📍 **Vị trí bẫy Câu ${question.number} (đã gạch sóng đỏ trên đề):** "${question.trapQuote}"`,
        question.evidenceQuote
          ? `🟡 **Đối chiếu dẫn chứng trong bài (đã tô vàng):** "${question.evidenceQuote}"`
          : `🔍 **Gợi ý soi bài:** ${question.socraticHintVi}`,
        question.theoryTitle && question.theoryFormula
          ? `💡 **Mở rộng quy tắc (${question.theoryTitle}):** ${question.theoryFormula}${question.theoryExample ? `\n• Ví dụ nhớ nhanh: ${question.theoryExample}` : ''}`
          : '',
        `👉 Bạn so hai cụm mình vừa đánh dấu trên đề xem nghĩa khớp hoàn toàn, trái ngược, hay không hề nhắc tới nhé?`,
      ]
        .filter(Boolean)
        .join('\n\n');
      actions.push({ type: 'speak', text: trapReply });
      return {
        actions,
        summaryText: trapReply,
        replyChips: ['Chốt đáp án & giải thích chi tiết', 'Dịch câu dẫn chứng giúp mình', 'Công thức mở rộng câu này'],
      };
    }

    // 6. Anti-repeat progressive escalation when learner keeps asking on the same question
    if (!asksDirectAnswer && pedagogy === 'socratic') {
      if (!alreadySpokeHint) {
        if (evAnchor) {
          actions.push({ type: 'scroll_to', anchorId: evAnchor });
          actions.push({ type: 'move_avatar', anchorId: evAnchor, emotion: 'explaining' });
          if (question.evidenceQuote) {
            actions.push({
              type: 'highlight',
              anchorId: evAnchor,
              quote: question.evidenceQuote,
              color: 'gold',
              label: `Manh mối câu ${question.number}`,
            });
          }
        } else {
          actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'explaining' });
        }
        if (question.trapQuote) {
          actions.push({
            type: 'underline',
            anchorId: qAnchor,
            quote: question.trapQuote,
            style: 'wavy',
            color: 'red',
          });
        }
        const hasRealMarks = Boolean(question.evidenceQuote || question.trapQuote);
        const hint = hasRealMarks
          ? [
              `📍 **Hướng dẫn soi Câu ${question.number} (đã đánh dấu trực tiếp trên đề):**`,
              `🔍 ${question.socraticHintVi}`,
              question.evidenceQuote ? `🟡 **Vùng dẫn chứng tô vàng:** "${question.evidenceQuote}"` : '',
              question.trapQuote ? `🔴 **Cụm dễ dính bẫy gạch đỏ:** "${question.trapQuote}"` : '',
              `👉 Bạn đọc kỹ vị trí cô vừa gạch trên đề rồi thử chọn đáp án xem nhé!`,
            ]
              .filter(Boolean)
              .join('\n\n')
          : [
              `📍 **Gợi ý nhanh Câu ${question.number}** *(đang ở chế độ Offline)*:`,
              `🔍 ${question.socraticHintVi}`,
              `💡 Hiện Cô My đang chạy chế độ **Offline** (chưa kết nối AI) nên chỉ hỗ trợ giới thiệu cấu trúc đề, phân bổ thời gian, tra từ & dịch câu cơ bản. Bạn bấm nút **🟠 Offline** ở góc trên phải để gắn **Gemini API Key miễn phí** (hoặc bật Antigravity Local) — lúc đó Cô My sẽ đọc toàn bộ đề và trò chuyện tự do 100% nhé!`,
            ].join('\n\n');
        actions.push({ type: 'speak', text: hint });
        return {
          actions,
          summaryText: hint,
          replyChips: hasRealMarks
            ? ['Giải thích bẫy chi tiết hơn', 'Công thức & mẹo mở rộng', 'Chốt đáp án & giải thích đầy đủ']
            : ['Giới thiệu đề & phân bổ thời gian', 'Dịch câu này giúp mình', 'Mẹo làm phần này'],
        };
      }

      if (!alreadySpokeTheory && question.theoryTitle && question.theoryFormula) {
        actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'explaining' });
        actions.push({
          type: 'theory_card',
          anchorId: qAnchor,
          title: question.theoryTitle,
          formula: question.theoryFormula,
          example: question.theoryExample,
        });
        const step2 = `Mình gỡ thêm một nấc nữa cho dễ thấy nha! Câu ${question.number} đang kiểm tra phần ${question.theoryTitle}: ${question.theoryFormula}. Bạn nhìn lại đề một lần nữa xem loại được phương án nào chưa?`;
        actions.push({ type: 'speak', text: step2 });
        return {
          actions,
          summaryText: step2,
          replyChips: ['Hiểu rồi để mình chọn!', 'Chốt luôn đáp án giúp mình'],
        };
      }

      if (alreadySpokeFull) {
        actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'encouraging' });
        const followUp = `Câu ${question.number} mình đã chốt đáp án ${question.correctAnswer} rồi đó bạn! Nếu muốn hỏi sâu thêm câu hỏi mở, bạn bấm nút "Cài đặt AI" ở góc trên phải để dán Gemini API Key miễn phí nhé!`;
        actions.push({ type: 'speak', text: followUp });
        return {
          actions,
          summaryText: followUp,
          replyChips: ['Dịch câu dẫn chứng giúp mình', 'Công thức câu này là gì?'],
        };
      }
    }
  }

  // Guard: never emit an empty "✅ Chốt đáp án" or strike all options when offline on an unkeyed library exam!
  if (question.hasAnswerKey === false || !question.correctAnswer.trim()) {
    actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'thinking' });
    const unkeyedOffline = [
      `⚠️ **Cô My đang ở chế độ Offline (chưa kết nối AI)** và bộ đề này chưa có đáp án tĩnh cho Câu ${question.number}.`,
      `🔑 Để Cô My đọc trực tiếp đề thi / đoạn bạn vừa bôi đen rồi giải thích, dịch nghĩa và phân tích đáp án chính xác:`,
      `• **Bước 1:** Bấm vào nút **🟠 Offline** ở góc trên bên phải khung chat này.`,
      `• **Bước 2:** Dán **Gemini API Key** (miễn phí tại Google AI Studio) hoặc kết nối Antigravity Local → đèn chuyển sang xanh/dương là chat AI tự do 100% nhé!`,
    ].join('\n\n');
    actions.push({ type: 'speak', text: unkeyedOffline });
    return {
      actions,
      summaryText: unkeyedOffline,
      replyChips: ['Giới thiệu đề & phân bổ thời gian', 'Mẹo làm phần này'],
    };
  }

  // Full conversational walkthrough (still natural spoken mentor style, never dry Google definition)
  if (evAnchor) {
    actions.push({ type: 'scroll_to', anchorId: evAnchor });
    actions.push({ type: 'move_avatar', anchorId: evAnchor, emotion: 'explaining' });
    if (question.evidenceQuote) {
      actions.push({
        type: 'highlight',
        anchorId: evAnchor,
        quote: question.evidenceQuote,
        color: 'gold',
        label: `Chốt câu ${question.number}`,
      });
    }
  } else {
    actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'explaining' });
  }

  if (question.trapQuote) {
    actions.push({
      type: 'underline',
      anchorId: qAnchor,
      quote: question.trapQuote,
      style: 'wavy',
      color: 'red',
    });
  }

  if (question.options) {
    for (const opt of question.options) {
      if (opt.id !== question.correctAnswer) {
        actions.push({ type: 'strikethrough', anchorId: `${qAnchor}_opt_${opt.id}` });
      }
    }
    actions.push({
      type: 'circle',
      anchorId: `${qAnchor}_opt_${question.correctAnswer}`,
      color: 'green',
    });
  }

  if (question.theoryTitle && question.theoryFormula) {
    actions.push({
      type: 'theory_card',
      anchorId: qAnchor,
      title: question.theoryTitle,
      formula: question.theoryFormula,
      example: question.theoryExample,
    });
  }

  const wrongOptionsNote =
    question.options && question.options.length > 2 && question.type === 'mcq'
      ? `❌ **Loại phương án nhiễu:** Các lựa chọn còn lại (${question.options
          .filter((o) => o.id !== question.correctAnswer)
          .map((o) => o.label)
          .join(', ')}) đều sai lệch chi tiết hoặc không khớp trực tiếp với đoạn dẫn chứng vừa tô vàng.`
      : '';

  const finalSpeak = [
    `✅ **Chốt đáp án Câu ${question.number}: ${question.correctAnswer}**`,
    `🔍 **Phân tích chi tiết:** ${question.explanationVi}`,
    question.evidenceQuote ? `🟡 **Dẫn chứng đã tô vàng trên đề:** "${question.evidenceQuote}"` : '',
    question.trapQuote ? `🔴 **Điểm bẫy đã gạch sóng đỏ:** "${question.trapQuote}"` : '',
    wrongOptionsNote,
    question.theoryTitle && question.theoryFormula
      ? `💡 **Mở rộng & Mẹo áp dụng (${question.theoryTitle}):**\n• Công thức: ${question.theoryFormula}${
          question.theoryExample ? `\n• Ghi nhớ: ${question.theoryExample}` : ''
        }`
      : question.partTipVi
        ? `💡 **Mẹo làm bài mở rộng:** ${question.partTipVi}`
        : '',
  ]
    .filter(Boolean)
    .join('\n\n');
  actions.push({ type: 'speak', text: finalSpeak });
  return {
    actions,
    summaryText: finalSpeak,
    replyChips: ['Dịch câu dẫn chứng giúp mình', 'Hỏi thêm từ vựng trong câu này', 'Giải thích công thức mở rộng'],
  };
}

export const SKILL_TAG_LABELS_VI: Record<string, string> = {
  ielts_tfng: 'IELTS True / False / Not Given',
  ielts_mcq: 'IELTS Đọc hiểu trắc nghiệm',
  ielts_gap_fill: 'IELTS Điền từ tóm tắt',
  paraphrasing: 'Paraphrase đồng nghĩa',
  contrast_trap: 'Bẫy đối lập (However / Yet)',
  not_given_comparison: 'Bẫy so sánh (Not Given)',
  extreme_modifier: 'Từ cực đoan (fully / never)',
  detail_comprehension: 'Đọc chi tiết',
  inference_detail: 'Suy luận ngữ cảnh',
  contrast_clause: 'Mệnh đề nhượng bộ',
  word_limit: 'Giới hạn số từ',
  collocation: 'Cụm từ cố định (Collocation)',
  toeic_part1: 'TOEIC Part 1 — Mô tả tranh',
  toeic_part2: 'TOEIC Part 2 — Hỏi – Đáp',
  toeic_part3: 'TOEIC Part 3 — Hội thoại ngắn',
  toeic_part4: 'TOEIC Part 4 — Bài nói ngắn',
  toeic_part5: 'TOEIC Part 5 — Ngữ pháp câu',
  toeic_part6: 'TOEIC Part 6 — Điền đoạn văn',
  toeic_part7: 'TOEIC Part 7 — Đọc hiểu đôi',
  word_forms: 'Từ loại (Word Forms)',
  preposition_vs_conjunction: 'Giới từ vs. Liên từ',
  inversion: 'Đảo ngữ câu điều kiện',
  sv_agreement: 'Hòa hợp Chủ ngữ – Động từ',
  vocabulary_context: 'Từ vựng ngữ cảnh',
  transitions: 'Trạng từ nối mạch văn',
  sentence_insertion: 'Chèn câu đoạn văn',
  cross_passage: 'Tổng hợp 2 văn bản',
};
