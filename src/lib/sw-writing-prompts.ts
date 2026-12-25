import type { WritingPromptItem } from './sw-prompt-types.ts';

export const WRITING_PROMPTS: readonly WritingPromptItem[] = [
  // ═══ TASK 1 ACADEMIC (4 prompts) ═══
  {
    id: 'wr-t1-summary',
    taskType: 'task1',
    taskGroup: 'task1',
    taskLabel: 'IELTS Writing Task 1 · Line Graph',
    topic: 'Renewable Energy Growth (2015–2025)',
    prompt:
      'The line graph shows changes in electricity generation sources in a European country between 2015 and 2025. Solar power rose sharply from 8% to 34%, wind climbed steadily from 14% to 29%, natural gas fluctuated around 30%–18%, and coal declined markedly from 46% to 19%. Summarize the main features and make relevant comparisons.',
    targetWords: 150,
    outlineVi: [
      'Mở bài (1 câu): Paraphrase đề bài (biểu đồ minh họa tỷ trọng các nguồn phát điện giai đoạn 2015–2025).',
      'Overview (2 câu — quan trọng nhất): Nêu rõ xu hướng đối lập — năng lượng sạch (mặt trời & gió) tăng vọt trong khi than đá lao dốc; đến 2025 điện mặt trời vượt lên dẫn đầu.',
      'Body 1 (Năng lượng tái tạo): Dẫn số liệu chính xác điện mặt trời (8% → 34%, tăng hơn 4 lần) và điện gió (14% → 29%, tăng hơn gấp đôi).',
      'Body 2 (Nhiên liệu hóa thạch): Dẫn số liệu than đá (46% → 19%, giảm hơn một nửa) và khí đốt tự nhiên biến động nhẹ quanh 30% xuống 18%.',
    ],
    bandVocab: [
      { word: 'account for', phonetic: '/əˈkaʊnt fɔːr/', meaning: 'chiếm tỷ trọng bao nhiêu phần trăm', example: 'Coal accounted for nearly half of total electricity output in 2015.', type: 'phrase', level: 'medium' },
      { word: 'fourfold increase', phonetic: '/ˈfɔː.fəʊld ˈɪn.kriːs/', meaning: 'mức tăng gấp bốn lần', example: 'Solar generation experienced a more than fourfold increase over the decade.', type: 'phrase', level: 'hard' },
      { word: 'overtake', phonetic: '/ˌəʊ.vəˈteɪk/', meaning: 'vượt mặt vươn lên đứng trên', example: 'By 2025, solar power had overtaken coal to become the dominant source.', type: 'verb', level: 'medium' },
      { word: 'steady upward trajectory', phonetic: '/ˈsted.i ˈʌp.wəd trəˈdʒek.tər.i/', meaning: 'quỹ đạo tăng trưởng ổn định đi lên', example: 'Wind energy followed a steady upward trajectory from 14% to 29%.', type: 'phrase', level: 'hard' },
      { word: 'marked decline', phonetic: '/mɑːkt dɪˈklaɪn/', meaning: 'sự sụt giảm rõ rệt', example: 'There was a marked decline in coal dependency across the ten-year span.', type: 'phrase', level: 'hard' },
      { word: 'dominant share', phonetic: '/ˈdɒm.ɪ.nənt ʃeər/', meaning: 'tỷ phần áp đảo lớn nhất', example: 'Renewables collectively captured a dominant share of the national grid.', type: 'phrase', level: 'medium' },
      { word: 'in stark contrast', phonetic: '/ɪn stɑːk ˈkɒn.trɑːst/', meaning: 'trái ngược hoàn toàn rõ rệt', example: 'In stark contrast, fossil fuel generation contracted substantially.', type: 'phrase', level: 'hard' },
      { word: 'more than halve', phonetic: '/mɔːr ðæn hɑːv/', meaning: 'giảm hơn một nửa', example: 'Coal’s contribution more than halved between 2015 and 2025.', type: 'phrase', level: 'hard' },
    ],
    sampleAnswer:
      'The line graph compares the proportion of electricity generated from four primary energy sources in a European nation over a ten-year period from 2015 to 2025.\n\nOverall, the decade witnessed a decisive structural shift toward clean energy. While solar and wind power expanded dramatically, reliance on coal fell sharply, enabling solar to overtake coal as the single largest contributor by 2025.\n\nLooking first at renewables, solar power experienced the steepest growth, registering a more than fourfold increase from just 8% in 2015 to a leading 34% in 2025. Wind energy followed a similarly steady upward trajectory, climbing from 14% to 29%, meaning renewables collectively accounted for nearly two-thirds of total output by the end of the period.\n\nIn stark contrast, fossil fuels lost ground considerably. Coal, which held a dominant share of 46% initially, more than halved to 19% in 2025. Meanwhile, natural gas showed moderate fluctuations before tapering from roughly 30% down to 18%.',
  },
  {
    id: 'wr-t1-bar-remote',
    taskType: 'task1',
    taskGroup: 'task1',
    taskLabel: 'IELTS Writing Task 1 · Bar Chart',
    topic: 'Remote & Hybrid Work by Industry (2019 vs 2025)',
    prompt:
      'The bar chart compares the percentage of employees working remotely at least two days a week across five sectors in 2019 and 2025: Technology (22% → 74%), Finance (15% → 58%), Education (9% → 31%), Healthcare (6% → 18%), and Hospitality (3% → 7%). Summarize the information and highlight key comparisons.',
    targetWords: 150,
    outlineVi: [
      'Mở bài: Diễn đạt lại biểu đồ cột so sánh tỷ lệ nhân sự làm việc từ xa (≥2 ngày/tuần) ở 5 ngành năm 2019 và 2025.',
      'Overview: Tất cả 5 ngành đều tăng, nhưng khoảng cách giữa khối tri thức (Tech, Finance) và khối dịch vụ trực tiếp (Healthcare, Hospitality) nới rộng rất mạnh.',
      'Body 1 (Nhóm dẫn đầu): Tech nhảy vọt hơn gấp 3 lần (22% → 74%), Finance tăng gần 4 lần (15% → 58%).',
      'Body 2 (Nhóm còn lại): Education tăng từ 9% lên 31%, trong khi Healthcare (6% → 18%) và Hospitality (3% → 7%) vẫn duy trì mức thấp nhất.',
    ],
    bandVocab: [
      { word: 'across the board', phonetic: '/əˈkrɒs ðə bɔːd/', meaning: 'trên toàn bộ các nhóm/lĩnh vực', example: 'Remote work adoption increased across the board between 2019 and 2025.', type: 'phrase', level: 'hard' },
      { word: 'widen the gap', phonetic: '/ˈwaɪ.dən ðə ɡæp/', meaning: 'nới rộng khoảng cách chênh lệch', example: 'Digital roles widened the gap ahead of in-person service industries.', type: 'phrase', level: 'medium' },
      { word: 'more than triple', phonetic: '/mɔːr ðæn ˈtrɪp.əl/', meaning: 'tăng hơn gấp ba lần', example: 'Hybrid participation in technology more than tripled over six years.', type: 'phrase', level: 'medium' },
      { word: 'front-runner', phonetic: '/ˌfrʌntˈrʌn.ər/', meaning: 'nhóm dẫn đầu đứng số một', example: 'Technology remained the clear front-runner in both surveyed years.', type: 'noun', level: 'hard' },
      { word: 'lag behind', phonetic: '/læɡ bɪˈhaɪnd/', meaning: 'tụt lại phía sau', example: 'Hospitality lagged far behind at just 7% due to on-site duties.', type: 'phrase', level: 'medium' },
      { word: 'nearly fourfold', phonetic: '/ˈnɪə.li ˈfɔː.fəʊld/', meaning: 'gần gấp bốn lần', example: 'Finance recorded a nearly fourfold jump from 15% to 58%.', type: 'adv', level: 'hard' },
      { word: 'modest uptick', phonetic: '/ˈmɒd.ɪst ˈʌp.tɪk/', meaning: 'mức tăng khiêm tốn nhẹ', example: 'Hospitality saw only a modest uptick of four percentage points.', type: 'phrase', level: 'hard' },
      { word: 'respectively', phonetic: '/rɪˈspek.tɪv.li/', meaning: 'tương ứng lần lượt là', example: 'Education and healthcare reached 31% and 18% respectively in 2025.', type: 'adv', level: 'medium' },
    ],
    sampleAnswer:
      'The bar chart illustrates the share of staff working remotely at least two days per week across five employment sectors in 2019 and 2025.\n\nOverall, flexible work expanded across the board, yet growth was heavily concentrated in office-based fields. Technology and finance widened the gap substantially, whereas hospitality remained the lowest throughout.\n\nIn 2019, remote participation was relatively modest even among leading sectors, with technology at 22% and finance at 15%. By 2025, however, technology had more than tripled to 74%, cementing its position as the clear front-runner, while finance posted a nearly fourfold surge to 58%.\n\nTurning to sectors requiring greater physical presence, education rose steadily from 9% to 31%, and healthcare tripled from 6% to 18%. Hospitality lagged furthest behind, registering only a modest uptick from 3% to 7%.',
  },
  {
    id: 'wr-t1-table-spending',
    taskType: 'task1',
    taskGroup: 'task1',
    taskLabel: 'IELTS Writing Task 1 · Table Comparison',
    topic: 'Household Monthly Spending (2000 vs 2025)',
    prompt:
      'The table shows how an average urban household allocated monthly expenditure in 2000 and 2025: Housing (26% → 38%), Food (28% → 19%), Transport (14% → 11%), Healthcare & Education (12% → 17%), Leisure & Digital Subscriptions (10% → 11%), Other (10% → 4%). Summarize the key shifts.',
    targetWords: 150,
    outlineVi: [
      'Mở bài: Diễn đạt lại bảng so sánh cơ cấu chi tiêu hằng tháng của hộ gia đình đô thị năm 2000 và 2025.',
      'Overview: Nhà ở vượt Thực phẩm để trở thành khoản chi lớn nhất; y tế & giáo dục tăng đáng kể trong khi ăn uống & chi khác giảm tỷ trọng.',
      'Body 1 (Khoản tăng): Housing tăng vọt +12 điểm phần trăm (26% → 38%), Healthcare & Education tăng từ 12% → 17%.',
      'Body 2 (Khoản giảm & ổn định): Food giảm mạnh (28% → 19%), Transport (14% → 11%), Other giảm hơn nửa (10% → 4%), Leisure giữ gần như ổn định (10% → 11%).',
    ],
    bandVocab: [
      { word: 'allocate expenditure', phonetic: '/ˈæl.ə.keɪt ɪkˈspen.dɪ.tʃər/', meaning: 'phân bổ ngân sách chi tiêu', example: 'The table details how urban families allocated monthly expenditure.', type: 'phrase', level: 'hard' },
      { word: 'percentage points', phonetic: '/pəˈsen.tɪdʒ pɔɪnts/', meaning: 'điểm phần trăm (tránh nhầm với %)', example: 'Housing costs climbed by twelve percentage points between 2000 and 2025.', type: 'phrase', level: 'medium' },
      { word: 'displace ... as', phonetic: '/dɪsˈpleɪs æz/', meaning: 'soán ngôi thay thế vị trí số một', example: 'Housing displaced food as the single heaviest household expense.', type: 'phrase', level: 'hard' },
      { word: 'shrink noticeably', phonetic: '/ʃrɪŋk ˈnəʊ.tɪ.sə.bli/', meaning: 'thu hẹp đáng kể', example: 'The share spent on groceries shrank noticeably from 28% to 19%.', type: 'phrase', level: 'medium' },
      { word: 'remain virtually unchanged', phonetic: '/rɪˈmeɪn ˈvɜː.tʃu.ə.li ʌnˈtʃeɪndʒd/', meaning: 'giữ gần như không đổi', example: 'Leisure and digital spending remained virtually unchanged at roughly 10–11%.', type: 'phrase', level: 'hard' },
      { word: 'absorbs over a third', phonetic: '/əbˈzɔːbz ˈəʊ.vər ə θɜːd/', meaning: 'ngốn hơn một phần ba tổng thu chi', example: 'By 2025, rent and mortgages absorbed well over a third of family budgets.', type: 'phrase', level: 'hard' },
      { word: 'miscellaneous costs', phonetic: '/ˌmɪs.əˈleɪ.ni.əs kɒsts/', meaning: 'các khoản chi lặt vặt khác', example: 'Miscellaneous costs dropped from 10% to a mere 4%.', type: 'phrase', level: 'hard' },
      { word: 'upward shift', phonetic: '/ˈʌp.wəd ʃɪft/', meaning: 'sự dịch chuyển tăng tỷ trọng', example: 'Healthcare and education saw a clear upward shift of five percentage points.', type: 'phrase', level: 'medium' },
    ],
    sampleAnswer:
      'The table compares the distribution of monthly spending by a typical urban household in 2000 and 2025 across six budget categories.\n\nOverall, housing displaced food as the largest financial commitment over the quarter-century, while spending on healthcare and education also grew markedly. Conversely, the proportions devoted to food, transport, and miscellaneous costs all contracted.\n\nIn 2000, food topped the budget at 28%, narrowly ahead of housing at 26%. By 2025, however, housing surged by twelve percentage points to 38%, absorbing well over a third of total expenditure. Healthcare and education followed a similar upward shift, climbing from 12% to 17%.\n\nIn contrast, food’s share shrank noticeably by nine percentage points to 19%, and transport edged down from 14% to 11%. Miscellaneous items more than halved from 10% to 4%, whereas leisure and digital subscriptions remained virtually unchanged, ticking up only slightly from 10% to 11%.',
  },
  {
    id: 'wr-t1-process-recycling',
    taskType: 'task1',
    taskGroup: 'task1',
    taskLabel: 'IELTS Writing Task 1 · Process Diagram',
    topic: 'Closed-Loop Plastic Bottle Recycling',
    prompt:
      'The diagram illustrates the 7-stage closed-loop process of recycling used plastic bottles into new containers: (1) Collection & Transport → (2) Automated Optical Sorting → (3) Washing & Label Removal → (4) Shredding into Flakes → (5) Melting & Pelletizing → (6) Molding New Bottles → (7) Filling & Retail Distribution. Summarize the stages clearly.',
    targetWords: 150,
    outlineVi: [
      'Mở bài: Giới thiệu sơ đồ mô tả chu trình khép kín 7 bước tái chế chai nhựa cũ thành chai mới.',
      'Overview: Nêu rõ quy trình gồm 7 giai đoạn liên hoàn, bắt đầu từ thu gom phân loại và kết thúc bằng đúc chai mới quay lại siêu thị.',
      'Body 1 (Bước 1–4 — Sơ chế): Thu gom vận chuyển → phân loại quang học tự động → rửa sạch bóc nhãn → băm nhỏ thành mảnh nhựa (flakes).',
      'Body 2 (Bước 5–7 — Tái sản xuất): Nung chảy tạo hạt nhựa (pellets) → thổi khuôn thành chai mới → chiết rót đóng gói đưa ra thị trường, khép kín vòng lặp.',
    ],
    bandVocab: [
      { word: 'closed-loop cycle', phonetic: '/ˌkləʊzdˈluːp ˈsaɪ.kəl/', meaning: 'chu trình tuần hoàn khép kín', example: 'The diagram depicts a seven-stage closed-loop cycle for plastic bottles.', type: 'phrase', level: 'hard' },
      { word: 'be transported to', phonetic: '/biː trænˈspɔː.tɪd tuː/', meaning: 'được vận chuyển tới (bị động Task 1)', example: 'Collected bottles are transported to a specialized recovery plant.', type: 'phrase', level: 'medium' },
      { word: 'optical sorting', phonetic: '/ˈɒp.tɪ.kəl ˈsɔː.tɪŋ/', meaning: 'phân loại tự động bằng cảm biến quang học', example: 'Automated optical sorting separates clear PET from colored plastics.', type: 'phrase', level: 'hard' },
      { word: 'strip away impurities', phonetic: '/strɪp əˈweɪ ɪmˈpjʊə.rə.tiz/', meaning: 'loại bỏ sạch tạp chất và nhãn dán', example: 'Thorough hot-water washing strips away glue, labels, and impurities.', type: 'phrase', level: 'hard' },
      { word: 'shred into flakes', phonetic: '/ʃred ˈɪn.tuː fleɪks/', meaning: 'băm nhỏ thành mảnh vụn nhựa', example: 'Clean bottles are subsequently shredded into uniform plastic flakes.', type: 'phrase', level: 'hard' },
      { word: 'be melted down', phonetic: '/biː ˈmel.tɪd daʊn/', meaning: 'được nung chảy hoàn toàn', example: 'The flakes are melted down and extruded into tiny resin pellets.', type: 'phrase', level: 'medium' },
      { word: 'be molded into', phonetic: '/biː ˈməʊl.dɪd ˈɪn.tuː/', meaning: 'được đúc khuôn tạo hình thành', example: 'Finally, recycled pellets are molded into brand-new beverage containers.', type: 'phrase', level: 'medium' },
      { word: 're-enter circulation', phonetic: '/ˌriːˈen.tər ˌsɜː.kjəˈleɪ.ʃən/', meaning: 'quay trở lại vòng lưu thông tiêu dùng', example: 'Once filled and sealed, the bottles re-enter retail circulation.', type: 'phrase', level: 'hard' },
    ],
    sampleAnswer:
      'The diagram outlines the seven-stage closed-loop cycle through which discarded plastic bottles are transformed into new beverage containers.\n\nOverall, the process moves linearly from post-consumer collection and mechanical cleaning to thermal reprocessing and remanufacturing, allowing plastic material to re-enter circulation repeatedly.\n\nIn the initial preparation phase, used bottles are collected from recycling bins and transported to a sorting facility. Next, automated optical sorting machines separate bottles by polymer type and color. The sorted containers then undergo thorough washing to strip away paper labels, caps, and surface impurities before being shredded into small, clean plastic flakes.\n\nDuring the manufacturing phase, these flakes are melted down under high heat and formed into uniform resin pellets. Subsequently, the pellets are heated and molded into fresh bottles. In the final stage, the newly formed containers are filled, sealed, and distributed to retail stores, restarting the cycle once consumed.',
  },

  // ═══ TASK 2 — OPINION (AGREE / DISAGREE) (2 prompts) ═══
  {
    id: 'wr-t2-ai-edu',
    taskType: 'task2_opinion',
    taskGroup: 'task2',
    taskLabel: 'IELTS Writing Task 2 · Opinion',
    topic: 'AI Tutors vs Human Teachers',
    prompt:
      'Some people believe that AI-powered tutors will eventually replace human teachers in schools and universities. To what extent do you agree or disagree?',
    targetWords: 250,
    outlineVi: [
      'Mở bài: Paraphrase quan điểm AI sẽ thay thế giáo viên → Nêu lập trường rõ: Phản đối phần lớn (AI là trợ thủ đắc lực chứ không thay thế con người).',
      'Body 1 (Thừa nhận ưu điểm AI): AI vượt trội về cá nhân hóa tốc độ học, chấm bài tức thì 24/7 và mở rộng cơ hội cho vùng thiếu giáo viên.',
      'Body 2 (Lý do giáo viên không thể bị thay thế): Giáo dục không chỉ là truyền nạp dữ liệu mà còn là nuôi dưỡng đạo đức, kỹ năng xã hội, đồng cảm và truyền lửa đam mê.',
      'Kết bài: Tóm gọn lập trường — tương lai là mô hình cộng tác giữa giáo viên và công cụ AI.',
    ],
    bandVocab: [
      { word: 'render redundant', phonetic: '/ˈren.dər rɪˈdʌn.dənt/', meaning: 'khiến ai đó trở nên dư thừa bị thay thế', example: 'Critics fear smart algorithms may render traditional lecturers redundant.', type: 'phrase', level: 'hard' },
      { word: 'tailored instruction', phonetic: '/ˈteɪ.ləd ɪnˈstrʌk.ʃən/', meaning: 'hướng dẫn may đo riêng cho từng người học', example: 'Adaptive apps deliver tailored instruction at a fraction of tutoring costs.', type: 'phrase', level: 'hard' },
      { word: 'human connection', phonetic: '/ˈhjuː.mən kəˈnek.ʃən/', meaning: 'sự kết nối cảm xúc giữa người với người', example: 'Meaningful schooling relies deeply on authentic human connection.', type: 'phrase', level: 'medium' },
      { word: 'moral compass', phonetic: '/ˈmɒr.əl ˈkʌm.pəs/', meaning: 'la bàn đạo đức và nhân cách', example: 'Mentors help adolescents build character and a steady moral compass.', type: 'phrase', level: 'hard' },
      { word: 'passive consumption', phonetic: '/ˈpæs.ɪv kənˈsʌmp.ʃən/', meaning: 'tiếp thu kiến thức thụ động một chiều', example: 'Screen-only courses can easily slip into passive consumption.', type: 'phrase', level: 'hard' },
      { word: 'pedagogical partnership', phonetic: '/ˌped.əˈɡɒdʒ.ɪ.kəl ˈpɑːt.nə.ʃɪp/', meaning: 'sự phối hợp bổ trợ trong giảng dạy', example: 'The healthiest classroom model is a pedagogical partnership between teacher and AI.', type: 'phrase', level: 'hard' },
      { word: 'foster collaboration', phonetic: '/ˈfɒs.tər kəˌlæb.əˈreɪ.ʃən/', meaning: 'thúc đẩy tinh thần làm việc nhóm', example: 'In-person seminars foster collaboration and respectful debate.', type: 'phrase', level: 'medium' },
      { word: 'short-sighted', phonetic: '/ˌʃɔːtˈsaɪ.tɪd/', meaning: 'thiếu tầm nhìn dài hạn', example: 'Assuming software can replace human educators is overly short-sighted.', type: 'adj', level: 'hard' },
    ],
    sampleAnswer:
      'As artificial intelligence becomes increasingly sophisticated, some commentators argue that automated tutoring systems will eventually render human teachers redundant. While I acknowledge that AI tools can elevate educational efficiency dramatically, I largely disagree with the notion that they will fully replace classroom educators.\n\nAdmittedly, AI-powered platforms excel at tasks that historically strained large classrooms. Algorithms can analyze thousands of student answers in seconds, offering tailored instruction and immediate feedback around the clock. For learners in remote regions where qualified specialists are scarce, intelligent study tools can bridge critical knowledge gaps and let every student progress at a comfortable pace.\n\nNevertheless, reducing education to information delivery is short-sighted. Schools and universities are social ecosystems where young people develop empathy, teamwork, and a resilient moral compass. A seasoned teacher senses when a quiet student is losing confidence, adjusts tone with genuine warmth, and sparks lively debate that fosters collaboration—qualities no screen can authentically replicate. Moreover, relying solely on automated answers risks encouraging passive consumption rather than independent critical thinking.\n\nIn conclusion, rather than replacing human educators, artificial intelligence is best deployed in a pedagogical partnership. Letting technology handle repetitive drills frees teachers to focus on mentorship, creativity, and the human connection that lies at the heart of true learning.',
  },
  {
    id: 'wr-t2-free-tuition',
    taskType: 'task2_opinion',
    taskGroup: 'task2',
    taskLabel: 'IELTS Writing Task 2 · Opinion',
    topic: 'Free University Education for All',
    prompt:
      'Some people argue that university education should be completely free for all students, regardless of family income. Do you agree or disagree?',
    targetWords: 250,
    outlineVi: [
      'Mở bài: Paraphrase tranh luận miễn học phí đại học toàn phần → Lập trường cân bằng nghiêng về "miễn/hỗ trợ theo thu nhập" thay vì miễn đại trà cho mọi gia đình.',
      'Body 1 (Lợi ích miễn học phí): Mở cánh cửa cơ hội cho sinh viên nghèo, giảm gánh nặng nợ nần sau tốt nghiệp và nâng trình độ nguồn nhân lực.',
      'Body 2 (Hạn chế nếu miễn 100% không phân loại): Gây áp lực lớn lên ngân sách công (tiền thuế của cả người không học đại học) và làm giảm chất lượng cơ sở vật chất nếu thiếu kinh phí.',
      'Kết bài: Giải pháp công bằng nhất là miễn học phí cho hộ thu nhập thấp/trung bình kết hợp học bổng tài năng.',
    ],
    bandVocab: [
      { word: 'socioeconomic barrier', phonetic: '/ˌsəʊ.si.əʊˌiː.kəˈnɒm.ɪk ˈbær.i.ər/', meaning: 'rào cản kinh tế - xã hội', example: 'Waiving fees removes a major socioeconomic barrier for bright rural youth.', type: 'phrase', level: 'hard' },
      { word: 'crippling debt', phonetic: '/ˈkrɪp.lɪŋ det/', meaning: 'khoản nợ nần đè nặng sau ra trường', example: 'Graduating without crippling debt lets young adults invest or start businesses.', type: 'phrase', level: 'hard' },
      { word: 'public purse', phonetic: '/ˈpʌb.lɪk pɜːs/', meaning: 'ngân sách nhà nước', example: 'Universal free tuition places immense strain on the public purse.', type: 'phrase', level: 'hard' },
      { word: 'means-tested', phonetic: '/ˈmiːnzˌtes.tɪd/', meaning: 'xét hỗ trợ dựa trên mức thu nhập thực tế', example: 'Means-tested grants direct taxpayer money to families who genuinely need it.', type: 'adj', level: 'hard' },
      { word: 'regressive effect', phonetic: '/rɪˈɡres.ɪv ɪˈfekt/', meaning: 'tác động ngược (vô tình trợ cấp người giàu)', example: 'Subsidizing wealthy households equally can produce an unintended regressive effect.', type: 'phrase', level: 'hard' },
      { word: 'skilled workforce', phonetic: '/skɪld ˈwɜːk.fɔːs/', meaning: 'lực lượng lao động có tay nghề cao', example: 'Expanding higher education builds a more innovative and skilled workforce.', type: 'phrase', level: 'medium' },
      { word: 'merit-based scholarship', phonetic: '/ˈmer.ɪt.beɪst ˈskɒl.ə.ʃɪp/', meaning: 'học bổng dựa trên thành tích học tập', example: 'Merit-based scholarships reward dedication regardless of background.', type: 'phrase', level: 'hard' },
      { word: 'fiscal sustainability', phonetic: '/ˈfɪs.kəl səˌsteɪ.nəˈbɪl.ə.ti/', meaning: 'tính bền vững của ngân sách quốc gia', example: 'Targeted aid balances fairness with long-term fiscal sustainability.', type: 'phrase', level: 'hard' },
    ],
    sampleAnswer:
      'Whether higher education should be funded entirely by the state for every applicant remains a fiercely debated policy question. While eliminating financial obstacles to university is a noble goal, I disagree with universal free tuition regardless of wealth and favor a targeted, means-tested system instead.\n\nAdvocates of blanket free tuition rightly highlight its social benefits. Removing steep tuition bills breaks down socioeconomic barriers, allowing talented teenagers from modest households to pursue medicine, engineering, or law without graduating under crippling debt. In the long run, a broader skilled workforce drives national productivity and higher tax revenues.\n\nHowever, making university completely free for affluent families as well carries serious drawbacks. Higher education is costly to deliver, and funding every seat solely from the public purse can starve primary schools, vocational colleges, and research labs of vital money. Paradoxically, it can even create a regressive effect: working-class taxpayers who never attend university end up subsidizing degrees for the wealthiest households.\n\nIn summary, nations achieve greater equity and fiscal sustainability by combining full tuition waivers for low-income students with merit-based scholarships, while asking high-earning families to contribute fairly toward the cost of tertiary study.',
  },

  // ═══ TASK 2 — DISCUSSION (BOTH VIEWS + OPINION) (2 prompts) ═══
  {
    id: 'wr-t2-remote',
    taskType: 'task2_discussion',
    taskGroup: 'task2',
    taskLabel: 'IELTS Writing Task 2 · Discussion',
    topic: 'Remote Work & Urban Life',
    prompt:
      'Many companies now allow employees to work from home full-time. Some people think this benefits workers and cities, while others believe it harms collaboration and local economies. Discuss both views and give your own opinion.',
    targetWords: 250,
    outlineVi: [
      'Mở bài: Giới thiệu xu hướng làm việc tại nhà toàn thời gian và hai luồng quan điểm trái chiều → Nêu quan điểm cá nhân (mô hình Hybrid 2–3 ngày tại văn phòng cân bằng nhất).',
      'Body 1 (Mặt tích cực): Tiết kiệm hàng giờ kẹt xe, giảm khí thải đô thị, tăng tự chủ chăm sóc gia đình và giãn dân ra vùng ven.',
      'Body 2 (Mặt tiêu cực): Giảm gắn kết tự nhiên trong nhóm, nhân sự mới khó học nghề trực tiếp, và quán ăn/dịch vụ trung tâm mất khách.',
      'Kết bài: Khẳng định Hybrid kết hợp ưu điểm linh hoạt với kết nối đồng nghiệp trực tiếp.',
    ],
    bandVocab: [
      { word: 'commute fatigue', phonetic: '/kəˈmjuːt fəˈtiːɡ/', meaning: 'sự mệt mỏi vì đi lại kẹt xe hằng ngày', example: 'Working from home eliminates daily commute fatigue and cuts emissions.', type: 'phrase', level: 'medium' },
      { word: 'spontaneous brainstorming', phonetic: '/spɒnˈteɪ.ni.əs ˈbreɪn.stɔː.mɪŋ/', meaning: 'những cuộc trao đổi nảy ý tưởng ngẫu hứng', example: 'Video calls rarely replicate the spark of spontaneous brainstorming.', type: 'phrase', level: 'hard' },
      { word: 'social isolation', phonetic: '/ˈsəʊ.ʃəl ˌaɪ.səˈleɪ.ʃən/', meaning: 'cảm giác cô lập thiếu tương tác xã hội', example: 'Full-time remote staff sometimes report growing social isolation.', type: 'phrase', level: 'medium' },
      { word: 'downtown footfall', phonetic: '/ˌdaʊnˈtaʊn ˈfʊt.fɔːl/', meaning: 'lượng người qua lại mua sắm khu trung tâm', example: 'Empty office towers sharply reduced downtown footfall for small cafes.', type: 'phrase', level: 'hard' },
      { word: 'mentorship gap', phonetic: '/ˈmen.tɔː.ʃɪp ɡæp/', meaning: 'khoảng trống hướng dẫn kèm cặp nhân sự trẻ', example: 'Junior hires risk facing a mentorship gap without daily side-by-side coaching.', type: 'phrase', level: 'hard' },
      { word: 'hybrid arrangement', phonetic: '/ˈhaɪ.brɪd əˈreɪndʒ.mənt/', meaning: 'mô hình làm việc kết hợp (văn phòng + nhà)', example: 'A structured hybrid arrangement preserves teamwork alongside flexibility.', type: 'phrase', level: 'medium' },
      { word: 'geographic mobility', phonetic: '/ˌdʒiː.əˈɡræf.ɪk məʊˈbɪl.ə.ti/', meaning: 'tự do chọn nơi sinh sống không bị trói vào trung tâm', example: 'Remote careers grant families geographic mobility toward greener towns.', type: 'phrase', level: 'hard' },
      { word: 'middle ground', phonetic: '/ˌmɪd.əl ˈɡraʊnd/', meaning: 'giải pháp trung dung dung hòa hai phía', example: 'Working two days in the office offers a sensible middle ground.', type: 'phrase', level: 'medium' },
    ],
    sampleAnswer:
      'Permanent remote work has rapidly shifted from an emergency measure to a mainstream employment model. While proponents celebrate its gains for personal freedom and urban air quality, critics caution against eroding teamwork and hollowing out city centers. Personally, I believe a structured hybrid model represents the most sustainable middle ground.\n\nOn the one hand, eliminating the daily office commute delivers undeniable benefits. Employees reclaim hours every week that can be devoted to exercise, study, or family life, dramatically reducing commute fatigue. At the city level, fewer rush-hour vehicles translate into lower carbon emissions, while geographic mobility allows workers to live in more affordable suburban or regional communities.\n\nOn the other hand, wholly remote workplaces carry subtle yet serious costs. Without informal hallway chats, teams often lose the spark of spontaneous brainstorming, and junior recruits suffer from a mentorship gap that slows professional growth. Prolonged solitude can also trigger social isolation. Furthermore, steep drops in downtown footfall threaten independent restaurants, transit budgets, and neighborhood shops that depend on weekday office workers.\n\nIn conclusion, although full-time home working solves real commuting pressures, completely abandoning shared workspaces weakens human cohesion and urban vitality. Adopting a balanced hybrid arrangement—combining focused home days with collaborative office days—best serves both employees and cities.',
  },
  {
    id: 'wr-t2-nature-jobs',
    taskType: 'task2_discussion',
    taskGroup: 'task2',
    taskLabel: 'IELTS Writing Task 2 · Discussion',
    topic: 'Wildlife Conservation vs Economic Development',
    prompt:
      'Some people believe that governments should prioritize protecting natural habitats even if it limits industrial jobs. Others argue that economic growth and employment must come first. Discuss both views and give your own opinion.',
    targetWords: 250,
    outlineVi: [
      'Mở bài: Nêu mâu thuẫn kinh điển giữa bảo tồn thiên nhiên và tạo việc làm công nghiệp → Quan điểm cá nhân: Bảo vệ sinh thái là nền móng để kinh tế phát triển bền vững lâu dài.',
      'Body 1 (Lập luận ưu tiên việc làm): Người lao động cần thu nhập trước mắt để nuôi sống gia đình, xóa đói giảm nghèo và xây dựng trường học/bệnh viện.',
      'Body 2 (Lập luận ưu tiên bảo tồn): Tàn phá hệ sinh thái gây lũ lụt, hạn hán và thiệt hại nông nghiệp lớn gấp nhiều lần lợi nhuận ngắn hạn; kinh tế xanh vẫn tạo việc làm bền vững.',
      'Kết bài: Kết hợp quy hoạch chặt chẽ với chuyển dịch sang việc làm xanh (du lịch sinh thái, năng lượng sạch).',
    ],
    bandVocab: [
      { word: 'livelihood', phonetic: '/ˈlaɪv.li.hʊd/', meaning: 'kế sinh nhai của người dân', example: 'Policy makers cannot ignore the immediate livelihood of factory workers.', type: 'noun', level: 'medium' },
      { word: 'ecological collapse', phonetic: '/ˌiː.kəˈlɒdʒ.ɪ.kəl kəˈlæps/', meaning: 'sự sụp đổ của hệ sinh thái', example: 'Short-term logging profits pale beside the cost of ecological collapse.', type: 'phrase', level: 'hard' },
      { word: 'false dichotomy', phonetic: '/fɔːls daɪˈkɒt.ə.mi/', meaning: 'sự đối lập giả tạo (không nhất thiết loại trừ nhau)', example: 'Treating jobs and conservation as enemies is increasingly a false dichotomy.', type: 'phrase', level: 'hard' },
      { word: 'ecotourism', phonetic: '/ˈiː.kəʊˌtʊə.rɪ.zəm/', meaning: 'du lịch sinh thái bền vững', example: 'Protected coastal wetlands can fund stable local jobs through ecotourism.', type: 'noun', level: 'medium' },
      { word: 'natural capital', phonetic: '/ˈnætʃ.ər.əl ˈkæp.ɪ.təl/', meaning: 'nguồn vốn tài nguyên thiên nhiên', example: 'Clean rivers and fertile soil represent irreplaceable natural capital.', type: 'phrase', level: 'hard' },
      { word: 'irreparable harm', phonetic: '/ɪˈrep.ər.ə.bəl hɑːm/', meaning: 'tổn hại không thể khắc phục nổi', example: 'Unchecked mining inflicts irreparable harm on downstream farmland.', type: 'phrase', level: 'hard' },
      { word: 'retraining schemes', phonetic: '/ˌriːˈtreɪ.nɪŋ skiːmz/', meaning: 'chương trình đào tạo chuyển đổi nghề', example: 'State retraining schemes help coal miners transition into wind maintenance.', type: 'phrase', level: 'hard' },
      { word: 'intergenerational equity', phonetic: '/ˌɪn.tə.dʒen.əˈreɪ.ʃən.əl ˈek.wə.ti/', meaning: 'sự công bằng cho các thế hệ tương lai', example: 'Conservation upholds intergenerational equity for children yet unborn.', type: 'phrase', level: 'hard' },
    ],
    sampleAnswer:
      'Balancing immediate economic needs against long-term ecological preservation is one of the defining dilemmas facing modern governments. While one camp insists that job creation must take precedence, another contends that safeguarding habitats is non-negotiable. In my view, framing prosperity and nature as opposites is increasingly a false dichotomy, and environmental stewardship must underpin any lasting growth strategy.\n\nThose who prioritize industrial expansion point to urgent human realities. For communities battling unemployment, new mines, ports, or manufacturing plants provide immediate wages, lift families out of poverty, and generate tax income to fund clinics and schools. From this perspective, strict land-use bans can appear disconnected from daily struggles for a stable livelihood.\n\nConversely, conservationists rightly emphasize that all economies ultimately depend on natural capital. Destroying watersheds, mangroves, and forests triggers severe flooding, crop failure, and public health costs that rapidly erase short-lived industrial profits. Once biodiversity suffers irreparable harm, no budget can rebuild a vanished ecosystem. Encouragingly, investing in renewable energy, sustainable forestry, and community ecotourism creates durable green employment while keeping habitats intact.\n\nOverall, rather than sacrificing nature for temporary factory jobs, governments should enforce clear ecological boundaries and pair them with targeted retraining schemes so workers thrive inside a cleaner economy.',
  },

  // ═══ TASK 2 — ADVANTAGES / DISADVANTAGES (2 prompts) ═══
  {
    id: 'wr-t2-cashless',
    taskType: 'task2_adv_disadv',
    taskGroup: 'task2',
    taskLabel: 'IELTS Writing Task 2 · Advantages / Disadvantages',
    topic: 'Moving Toward a Cashless Society',
    prompt:
      'Many countries are rapidly moving toward a cashless society where almost all payments are made digitally. Do the advantages of this trend outweigh the disadvantages?',
    targetWords: 250,
    outlineVi: [
      'Mở bài: Giới thiệu xu hướng thanh toán không tiền mặt (QR, ví điện tử, thẻ chạm) → Lập trường: Lợi ích vượt trội hơn hẳn nếu vẫn giữ lựa chọn bảo vệ người cao tuổi và dự phòng sự cố mạng.',
      'Body 1 (Lợi ích lớn): Tốc độ giao dịch nhanh gọn, giảm chi phí in/vận chuyển tiền giấy, minh bạch dòng tiền giúp chống trốn thuế & lừa đảo tiền giả.',
      'Body 2 (Rủi ro cần lưu ý): Rủi ro mất điện/sập mạng, nguy cơ lộ dữ liệu tài chính/lừa đảo mạng, và rào cản cho người cao tuổi hoặc vùng sâu chưa có smartphone.',
      'Kết bài: Ưu điểm chiếm ưu thế rõ rệt, song không nên xóa bỏ hoàn toàn tiền mặt quá vội vàng.',
    ],
    bandVocab: [
      { word: 'frictionless transactions', phonetic: '/ˈfrɪk.ʃən.ləs trænˈzæk.ʃənz/', meaning: 'giao dịch mượt mà không rào cản', example: 'QR codes enable frictionless transactions at street stalls and supermarkets alike.', type: 'phrase', level: 'hard' },
      { word: 'audit trail', phonetic: '/ˈɔː.dɪt treɪl/', meaning: 'dấu vết lịch sử giao dịch minh bạch', example: 'Digital ledgers leave a clear audit trail that deters tax evasion.', type: 'phrase', level: 'hard' },
      { word: 'financial exclusion', phonetic: '/faɪˈnæn.ʃəl ɪkˈskluː.ʒən/', meaning: 'tình trạng bị bỏ lại ngoài hệ thống tài chính', example: 'A sudden ban on banknotes risks financial exclusion for elderly citizens.', type: 'phrase', level: 'hard' },
      { word: 'system outage', phonetic: '/ˈsɪs.təm ˈaʊ.tɪdʒ/', meaning: 'sự cố sập mạng / gián đoạn hệ thống', example: 'During a power cut or system outage, card terminals stop functioning.', type: 'phrase', level: 'medium' },
      { word: 'impulse spending', phonetic: '/ˈɪm.pʌls ˈspen.dɪŋ/', meaning: 'chi tiêu bốc đồng thiếu kiểm soát', example: 'Tapping a phone feels painless and can quietly encourage impulse spending.', type: 'phrase', level: 'medium' },
      { word: 'cyber fraud', phonetic: '/ˈsaɪ.bər frɔːd/', meaning: 'lừa đảo chiếm đoạt tài sản qua mạng', example: 'Robust two-factor authentication is vital to guard users against cyber fraud.', type: 'phrase', level: 'medium' },
      { word: 'shadow economy', phonetic: '/ˈʃæd.əʊ ɪˈkɒn.ə.mi/', meaning: 'kinh tế ngầm không kê khai thuế', example: 'Electronic payments help governments shrink the untaxed shadow economy.', type: 'phrase', level: 'hard' },
      { word: 'safeguard inclusivity', phonetic: '/ˈseɪf.ɡɑːd ˌɪn.kluːˈsɪv.ə.ti/', meaning: 'bảo vệ tính bao trùm không bỏ sót ai', example: 'Keeping cash legal for essentials helps safeguard inclusivity.', type: 'phrase', level: 'hard' },
    ],
    sampleAnswer:
      'Digital wallets, QR transfers, and contactless cards have transformed everyday commerce, leading several nations to the brink of becoming cashless societies. Although this shift introduces legitimate privacy and accessibility concerns, I believe its practical and economic advantages clearly outweigh the drawbacks.\n\nThe primary benefit of digital payment ecosystems is remarkable efficiency and transparency. Consumers and merchants enjoy frictionless transactions without fumbling for small change or carrying bulky cash, which also reduces the risk of street theft. At the macroeconomic level, governments save billions on printing, securing, and replacing worn banknotes, while electronic audit trails curb counterfeit currency and shrink the untaxed shadow economy.\n\nNevertheless, significant vulnerabilities warrant caution. Elderly residents and low-income citizens without bank accounts or smartphones face serious financial exclusion if paper money disappears overnight. Heavy dependence on digital infrastructure also exposes daily commerce to cyber fraud and disruptive system outages during storms or network failures. Psychologically, effortless phone taps can even encourage impulse spending compared to parting with physical bills.\n\nIn conclusion, the speed, security, and accountability of digital payments make the transition overwhelmingly positive, provided authorities invest in cyber defenses and preserve cash as a fallback option to safeguard inclusivity.',
  },
  {
    id: 'wr-t2-study-abroad',
    taskType: 'task2_adv_disadv',
    taskGroup: 'task2',
    taskLabel: 'IELTS Writing Task 2 · Advantages / Disadvantages',
    topic: 'Studying Abroad at University Level',
    prompt:
      'An increasing number of young people choose to pursue their university degrees in a foreign country. Discuss the main advantages and disadvantages of studying abroad.',
    targetWords: 250,
    outlineVi: [
      'Mở bài: Nêu xu hướng du học đại học ngày càng phổ biến → Khẳng định trải nghiệm này mang lại bước trưởng thành vượt bậc dù đi kèm áp lực tài chính và tâm lý.',
      'Body 1 (Ưu điểm): Tiếp cận nền giáo dục nghiên cứu tiên tiến, môi trường đa văn hóa mở rộng thế giới quan, rèn tính tự lập và lợi thế hồ sơ xin việc quốc tế.',
      'Body 2 (Nhược điểm): Học phí & sinh hoạt phí đắt đỏ, cú sốc văn hóa và nỗi nhớ nhà (homesickness), rào cản ngôn ngữ học thuật giai đoạn đầu.',
      'Kết bài: Tóm tắt hai mặt và nhấn mạnh sự chuẩn bị kỹ về ngoại ngữ và tài chính sẽ giúp tận dụng tối đa cơ hội.',
    ],
    bandVocab: [
      { word: 'broaden one’s horizons', phonetic: '/ˈbrɔː.dən wʌnz həˈraɪ.zənz/', meaning: 'mở rộng tầm nhìn và thế giới quan', example: 'Living on an international campus broadens students’ horizons dramatically.', type: 'phrase', level: 'medium' },
      { word: 'self-reliance', phonetic: '/ˌself.rɪˈlaɪ.əns/', meaning: 'tính tự lập tự chủ', example: 'Managing rent, cooking, and deadlines alone cultivates lasting self-reliance.', type: 'noun', level: 'hard' },
      { word: 'culture shock', phonetic: '/ˈkʌl.tʃər ʃɒk/', meaning: 'cú sốc văn hóa khi mới sang nước ngoài', example: 'Orientation buddies help freshmen ease through early culture shock.', type: 'phrase', level: 'medium' },
      { word: 'financial strain', phonetic: '/faɪˈnæn.ʃəl streɪn/', meaning: 'áp lực gánh nặng tài chính', example: 'International tuition fees can place severe financial strain on families.', type: 'phrase', level: 'medium' },
      { word: 'cross-cultural competence', phonetic: '/ˌkrɒsˈkʌl.tʃər.əl ˈkɒm.pɪ.təns/', meaning: 'năng lực giao tiếp hợp tác đa văn hóa', example: 'Multinational employers prize graduates with proven cross-cultural competence.', type: 'phrase', level: 'hard' },
      { word: 'homesickness', phonetic: '/ˈhəʊm.sɪk.nəs/', meaning: 'nỗi nhớ nhà da diết', example: 'During winter holidays, persistent homesickness can weigh on academic focus.', type: 'noun', level: 'medium' },
      { word: 'competitive edge', phonetic: '/kəmˈpet.ɪ.tɪv edʒ/', meaning: 'lợi thế cạnh tranh nổi bật', example: 'Bilingual fluency and overseas internships offer a clear competitive edge.', type: 'phrase', level: 'medium' },
      { word: 'brain drain', phonetic: '/breɪn dreɪn/', meaning: 'chảy máu chất xám', example: 'Some developing nations worry overseas study may accelerate brain drain.', type: 'phrase', level: 'hard' },
    ],
    sampleAnswer:
      'In an era of globalized higher education, thousands of high-school graduates leave home each year to earn university degrees overseas. While studying abroad offers transformative academic and personal rewards, it also presents notable financial and emotional hurdles.\n\nForemost among the advantages is exposure to diverse intellectual and cultural environments. International students often gain access to specialized laboratories, interactive seminars, and global alumni networks that provide a genuine competitive edge in the job market. Equally valuable is personal growth: navigating unfamiliar transit systems, budgeting in a foreign currency, and befriending classmates from dozens of nations rapidly builds self-reliance, broadens horizons, and fosters cross-cultural competence.\n\nNonetheless, these benefits come with real trade-offs. Tuition fees and accommodation costs for non-residents can impose immense financial strain on middle-income families, forcing some students to juggle exhausting part-time shifts alongside demanding coursework. Emotionally, grappling with academic lectures in a second language while enduring culture shock and homesickness can trigger anxiety—especially during the first semester.\n\nIn summary, pursuing a degree abroad can be a life-defining investment in skills and independence, yet students and families must weigh the costs carefully and prepare solid linguistic and emotional support before departing.',
  },

  // ═══ TASK 2 — PROBLEM / SOLUTION (2 prompts) ═══
  {
    id: 'wr-t2-traffic',
    taskType: 'task2_problem_solution',
    taskGroup: 'task2',
    taskLabel: 'IELTS Writing Task 2 · Problem / Solution',
    topic: 'Urban Traffic Congestion & Air Quality',
    prompt:
      'Traffic congestion and air pollution have reached critical levels in many large cities. What are the main causes of this problem, and what practical solutions can governments implement?',
    targetWords: 250,
    outlineVi: [
      'Mở bài: Nêu thực trạng kẹt xe và ô nhiễm không khí tại các đại đô thị → Khẳng định nguyên nhân đến từ sự phụ thuộc xe cá nhân + quy hoạch dồn vào trung tâm, cần giải pháp đồng bộ giao thông công cộng.',
      'Body 1 (Nguyên nhân): Hạ tầng xe buýt/tàu điện chưa đủ tiện nên dân phải đi xe máy/ô tô riêng; trường học & văn phòng tập trung dày đặc ở lõi đô thị.',
      'Body 2 (Giải pháp thực tế): Đầu tư mạng lưới tàu điện/xe buýt điện đúng giờ kèm làn ưu tiên; áp phí giờ cao điểm khu trung tâm + khuyến khích làm việc linh hoạt.',
      'Kết bài: Chỉ mở rộng đường sẽ không giải quyết gốc rễ — cần kết hợp phương tiện công cộng hấp dẫn và chính sách điều tiết hợp lý.',
    ],
    bandVocab: [
      { word: 'chronic gridlock', phonetic: '/ˈkrɒn.ɪk ˈɡrɪd.lɒk/', meaning: 'tình trạng kẹt xe kinh niên kéo dài', example: 'Chronic gridlock costs metropolitan economies billions in wasted hours.', type: 'phrase', level: 'hard' },
      { word: 'private vehicle dependency', phonetic: '/ˈpraɪ.vət ˈviː.ə.kəl dɪˈpen.dən.si/', meaning: 'sự phụ thuộc vào phương tiện cá nhân', example: 'Unreliable bus schedules deepen private vehicle dependency.', type: 'phrase', level: 'hard' },
      { word: 'congestion charge', phonetic: '/kənˈdʒes.tʃən tʃɑːdʒ/', meaning: 'phí thu xe cá nhân vào nội đô giờ cao điểm', example: 'A modest congestion charge in central zones immediately eased peak jams.', type: 'phrase', level: 'hard' },
      { word: 'dedicated bus lanes', phonetic: '/ˈded.ɪ.keɪ.tɪd bʌs leɪnz/', meaning: 'làn đường ưu tiên dành riêng cho xe buýt', example: 'Dedicated bus lanes ensure public transit moves faster than stalled cars.', type: 'phrase', level: 'medium' },
      { word: 'particulate matter', phonetic: '/pɑːˈtɪk.jə.lət ˈmæt.ər/', meaning: 'bụi mịn gây hại đường hô hấp', example: 'Idling exhaust pumps dangerous fine particulate matter into city air.', type: 'phrase', level: 'hard' },
      { word: 'staggered working hours', phonetic: '/ˈstæɡ.əd ˈwɜː.kɪŋ ˈaʊəz/', meaning: 'lệch giờ làm việc tránh dồn cùng một khung giờ', example: 'Staggered working hours smooth out extreme eight-o’clock traffic spikes.', type: 'phrase', level: 'hard' },
      { word: 'viable alternative', phonetic: '/ˈvaɪ.ə.bəl ɔːlˈtɜː.nə.tɪv/', meaning: 'lựa chọn thay thế khả thi hấp dẫn', example: 'Clean, punctual metro lines offer commuters a viable alternative to driving.', type: 'phrase', level: 'medium' },
      { word: 'root cause', phonetic: '/ruːt kɔːz/', meaning: 'nguyên nhân gốc rễ', example: 'Simply widening highways fails to tackle the root cause of urban congestion.', type: 'phrase', level: 'medium' },
    ],
    sampleAnswer:
      'Severe traffic congestion and worsening smog have become defining challenges for rapidly growing cities worldwide. These issues stem chiefly from excessive private vehicle dependency and overly centralized urban planning, yet targeted investments in public transit and smart demand management can reverse the trend.\n\nTwo intertwined factors drive chronic gridlock. First, in many metropolises, bus and rail networks remain slow, crowded, or poorly connected to outer suburbs, leaving commuters with little choice but to rely on private cars and motorbikes. Second, major offices, hospitals, and universities are frequently clustered inside a tight downtown core, forcing millions to travel along identical routes at the exact same morning and evening hours—pumping harmful particulate matter into the air.\n\nAddressing the root causes requires a combination of incentives and regulation. Above all, municipal governments must make public transport a genuinely viable alternative by expanding electric metro lines, enforcing dedicated bus lanes, and integrating single-tap ticketing. Alongside better transit, authorities can introduce peak-hour congestion charges in downtown zones—reinvesting the revenue directly into buses and shaded cycle paths—while encouraging employers to adopt staggered working hours and hybrid schedules.\n\nIn conclusion, building wider roads alone merely invites more vehicles. Only by pairing reliable, clean mass transit with sensible traffic policies can cities restore fluid mobility and breathable air.',
  },
  {
    id: 'wr-t2-screen-health',
    taskType: 'task2_problem_solution',
    taskGroup: 'task2',
    taskLabel: 'IELTS Writing Task 2 · Problem / Solution',
    topic: 'Excessive Screen Time & Youth Well-being',
    prompt:
      'Teenagers today spend more hours than ever on smartphones and short-video platforms, raising concerns about sleep, concentration, and mental health. What causes this excessive screen use, and what measures can families and schools take?',
    targetWords: 250,
    outlineVi: [
      'Mở bài: Nêu thực trạng thanh thiếu niên dán mắt vào điện thoại và video ngắn quá mức → Xác định nguyên nhân đến từ thuật toán gây nghiện & thiếu sân chơi thực tế, cần phối hợp gia đình – nhà trường.',
      'Body 1 (Nguyên nhân): Nền tảng thiết kế cuộn vô tận (infinite scroll) kích thích dopamine liên tục + tâm lý sợ bỏ lỡ (FOMO) và lịch học dày ít hoạt động thể thao ngoài trời.',
      'Body 2 (Giải pháp): Gia đình thiết lập "vùng/giờ không màn hình" (bữa ăn, 1 giờ trước ngủ) và cha mẹ làm gương; nhà trường hạn chế điện thoại trong giờ học và mở rộng câu lạc bộ thể thao/nghệ thuật.',
      'Kết bài: Không cần cấm đoán cực đoan mà hướng dẫn thói quen số lành mạnh (digital hygiene).',
    ],
    bandVocab: [
      { word: 'persuasive design', phonetic: '/pəˈsweɪ.sɪv dɪˈzaɪn/', meaning: 'thiết kế ứng dụng cuốn hút giữ chân người dùng', example: 'Auto-play feeds use persuasive design to keep viewers scrolling past midnight.', type: 'phrase', level: 'hard' },
      { word: 'fear of missing out', phonetic: '/fɪər əv ˈmɪs.ɪŋ aʊt/', meaning: 'tâm lý sợ bỏ lỡ tin tức/xu hướng (FOMO)', example: 'Constant group chats fuel a lingering fear of missing out among teens.', type: 'phrase', level: 'medium' },
      { word: 'fragmented attention', phonetic: '/fræɡˈmen.tɪd əˈten.ʃən/', meaning: 'sự tập trung bị xé nhỏ vụn vỡ', example: 'Switching between ten-second clips leaves students with fragmented attention.', type: 'phrase', level: 'hard' },
      { word: 'screen-free zones', phonetic: '/ˌskriːnˈfriː zəʊnz/', meaning: 'khu vực không dùng màn hình (bàn ăn/phòng ngủ)', example: 'Making bedrooms screen-free zones restores deeper adolescent sleep.', type: 'phrase', level: 'medium' },
      { word: 'digital hygiene', phonetic: '/ˈdɪdʒ.ɪ.təl ˈhaɪ.dʒiːn/', meaning: 'thói quen sử dụng thiết bị số lành mạnh', example: 'Schools should teach practical digital hygiene alongside coding.', type: 'phrase', level: 'hard' },
      { word: 'offline engagement', phonetic: '/ˌɒfˈlaɪn ɪnˈɡeɪdʒ.mənt/', meaning: 'hoạt động gắn kết thực tế ngoài đời', example: 'Team sports and music clubs provide rewarding offline engagement.', type: 'phrase', level: 'medium' },
      { word: 'parental modeling', phonetic: '/pəˈren.təl ˈmɒd.əl.ɪŋ/', meaning: 'sự làm gương từ chính thói quen của cha mẹ', example: 'Rules work best when backed by consistent parental modeling at dinner.', type: 'phrase', level: 'hard' },
      { word: 'self-regulation', phonetic: '/ˌselfˌreɡ.jəˈleɪ.ʃən/', meaning: 'khả năng tự kiểm soát kỷ luật bản thân', example: 'The goal is building lifelong self-regulation rather than strict surveillance.', type: 'noun', level: 'hard' },
    ],
    sampleAnswer:
      'Smartphone ownership and short-video platforms have reshaped adolescent leisure, with many teenagers spending five or more hours daily on screens. This overuse is driven both by engineered app mechanics and by a shortage of appealing offline outlets, requiring coordinated habits across homes and schools.\n\nA primary driver behind excessive screen time is persuasive design. Infinite scrolling, variable notification alerts, and tailored short-video feeds are deliberately optimized to capture attention, leaving young users with fragmented attention and delayed bedtimes. Socially, smartphones also serve as teenagers’ main hub for peer belonging, intensifying the fear of missing out whenever they log off—particularly in dense cities where safe sports fields and free youth spaces are limited.\n\nTackling the problem effectively calls for supportive boundaries rather than harsh bans. At home, parents can establish simple screen-free zones—such as keeping phones out of bedrooms at night and away from family meals—while practicing consistent parental modeling themselves. Meanwhile, schools can keep classrooms phone-free during lessons, integrate practical digital hygiene into life-skills classes, and expand affordable sports, arts, and robotics clubs that offer genuinely absorbing offline engagement.\n\nUltimately, helping teenagers reclaim healthy sleep and focus depends on replacing mindless scrolling with real-world community and teaching durable self-regulation.',
  },
];
