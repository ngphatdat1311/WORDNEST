import type { ExamPaper } from '../types/exam.ts';

/**
 * Bundled sample IELTS Academic & TOEIC LR exam fixtures (used by offline PDF generation,
 * internal dev tests, and optional dev-only external catalog lookups).
 * Kept strictly isolated from client runtime bundles (0 bytes in production client chunks).
 */
const RAW_SAMPLE_EXAMS: ExamPaper[] = [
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
    subtitle: 'Đề PDF sát cấu trúc TOEIC · 12 câu (Ngữ pháp thực chiến & Email doanh nghiệp)',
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

function withSamplePdfPages(exams: ExamPaper[]): ExamPaper[] {
  return exams.map((exam) => {
    if (exam.id === 'ielts-academic-sample-1') {
      return {
        ...exam,
        questions: exam.questions.map((q) => ({
          ...q,
          evidencePage: 1,
          questionPage: 2,
          hasAnswerKey: true,
        })),
      };
    }
    if (exam.id === 'toeic-lr-sample-1') {
      return {
        ...exam,
        questions: exam.questions.map((q) => {
          const page = q.number <= 8 ? 1 : 2;
          return {
            ...q,
            evidencePage: page,
            questionPage: page,
            hasAnswerKey: true,
          };
        }),
      };
    }
    return exam;
  });
}

export const EXAM_CATALOG: ExamPaper[] = /*#__PURE__*/ withSamplePdfPages(RAW_SAMPLE_EXAMS);

export function getExamById(id: string): ExamPaper | undefined {
  return EXAM_CATALOG.find((e) => e.id === id);
}
