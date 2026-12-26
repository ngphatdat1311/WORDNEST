import type { AiGeneratedExamSpec } from './ai-generated-exams.ts';
import type { ExamWarmupBundle } from './exam-warmup-data.ts';

/**
 * Auto-managed registry of Teacher-Approved WordNest Exclusive TOEIC Exam Sets (Set #6 → #53+).
 *
 * Every entry here has passed BOTH independent sessions of the Dual-Session Exam Factory:
 * - Session 2 (`toeic-exam-author` + `image-generator` + `build-toeic-audio.mjs`)
 * - Session 1 (`toeic-master-reviewer` — Senior TOEIC Teacher Panel `APPROVED`)
 *
 * Managed atomically by `scripts/register-approved-exam.mjs`.
 */
export interface GeneratedExamRegistryData {
  specs: AiGeneratedExamSpec[];
  answerKeys: Record<string, string>;
  warmups: Record<string, ExamWarmupBundle>;
}

export const GENERATED_EXAM_REGISTRY: GeneratedExamRegistryData = {
  "specs": [
    {
      "id": "toeic-ai-750-t2-lc",
      "track": "toeic_lr",
      "skill": "listening",
      "targetLevel": "750-850",
      "bookGroup": "WordNest TOEIC 750–850 · Bộ 2",
      "testNumber": 2,
      "title": "WordNest TOEIC 750–850 · Bộ 2 — Listening (LC)",
      "subtitle": "Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level 750–850 Khá–Giỏi (100 câu · 45 phút)",
      "badge": "WORDNEST · 750–850 LC",
      "durationMin": 45,
      "description": "Bộ đề độc quyền WordNest cho mục tiêu 750–850 (B2): tốc độ nhanh chuẩn đề khó (+3%) với 4 chất giọng Mỹ·Anh·Úc·Canada, 6 ảnh Part 1 bẫy tinh vi, 60%+ hồi đáp gián tiếp Part 2, hội thoại 3 người, 5 bảng biểu/sơ đồ Part 3–4 & 100/100 lời giải 4 lớp đã qua Hội đồng Thầy Cô kiểm định độc lập.",
      "latexUrl": "/exams-latex/toeic-ai-750-t2-lc.tex",
      "coverImageUrl": "/exam-covers/toeic-ai-750-t2.jpg",
      "audioUrl": "/exam-audio/toeic-ai-750-t2-lc.mp3",
      "transcriptSegmentsUrl": "/exams-transcripts/toeic-ai-750-t2-lc.json",
      "qSpec": {
        "startNum": 1,
        "count": 100,
        "track": "toeic_lr",
        "skill": "listening"
      }
    },
    {
      "id": "toeic-ai-750-t2-rc",
      "track": "toeic_lr",
      "skill": "reading",
      "targetLevel": "750-850",
      "bookGroup": "WordNest TOEIC 750–850 · Bộ 2",
      "testNumber": 2,
      "title": "WordNest TOEIC 750–850 · Bộ 2 — Reading (RC)",
      "subtitle": "Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level 750–850 Khá–Giỏi (100 câu · 75 phút)",
      "badge": "WORDNEST · 750–850 RC",
      "durationMin": 75,
      "description": "Bộ đề độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 750–850 (B2): từ vựng công sở–hợp đồng nâng cao, 4 đoạn Part 6, 10 Single + 2 Double + 3 Triple Passages tính toán 2 bước & 100/100 lời giải 4 lớp đã qua Hội đồng Thầy Cô kiểm định độc lập.",
      "latexUrl": "/exams-latex/toeic-ai-750-t2-rc.tex",
      "coverImageUrl": "/exam-covers/toeic-ai-750-t2.jpg",
      "qSpec": {
        "startNum": 101,
        "count": 100,
        "track": "toeic_lr",
        "skill": "reading"
      }
    },
    {
      "id": "toeic-ai-450-t2-lc",
      "track": "toeic_lr",
      "skill": "listening",
      "targetLevel": "450-550",
      "bookGroup": "WordNest TOEIC 450–550 · Bộ 2",
      "testNumber": 2,
      "title": "WordNest TOEIC 450–550 · Bộ 2 — Listening (LC)",
      "subtitle": "Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level 450–550 Nền tảng (100 câu · 45 phút)",
      "badge": "WORDNEST · 450–550 LC",
      "durationMin": 45,
      "description": "Bộ đề tự biên soạn độc quyền WordNest chuẩn cấu trúc 4 Part Nghe cho mục tiêu 450–550 (A2+–B1): 6 ảnh chụp thực tế Part 1, 4 chất giọng Mỹ·Anh·Úc·Canada tốc độ -4% rõ chữ, bảng biểu Part 3–4, Transcript mốc từng giây & 100/100 lời giải 4 lớp đã qua Hội đồng Thầy Cô kiểm định độc lập.",
      "latexUrl": "/exams-latex/toeic-ai-450-t2-lc.tex",
      "coverImageUrl": "/exam-covers/toeic-ai-450-t2.jpg",
      "audioUrl": "/exam-audio/toeic-ai-450-t2-lc.mp3",
      "transcriptSegmentsUrl": "/exams-transcripts/toeic-ai-450-t2-lc.json",
      "qSpec": {
        "startNum": 1,
        "count": 100,
        "track": "toeic_lr",
        "skill": "listening"
      }
    },
    {
      "id": "toeic-ai-450-t2-rc",
      "track": "toeic_lr",
      "skill": "reading",
      "targetLevel": "450-550",
      "bookGroup": "WordNest TOEIC 450–550 · Bộ 2",
      "testNumber": 2,
      "title": "WordNest TOEIC 450–550 · Bộ 2 — Reading (RC)",
      "subtitle": "Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level 450–550 Nền tảng (100 câu · 75 phút)",
      "badge": "WORDNEST · 450–550 RC",
      "durationMin": 75,
      "description": "Bộ đề tự biên soạn độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 450–550 (A2+–B1): từ vựng công sở cốt lõi, 4 đoạn văn Part 6 có chèn câu, 10 Single + 2 Double + 3 Triple Passages & 100/100 lời giải 4 lớp đã qua Hội đồng Thầy Cô kiểm định độc lập.",
      "latexUrl": "/exams-latex/toeic-ai-450-t2-rc.tex",
      "coverImageUrl": "/exam-covers/toeic-ai-450-t2.jpg",
      "qSpec": {
        "startNum": 101,
        "count": 100,
        "track": "toeic_lr",
        "skill": "reading"
      }
    },
    {
      "id": "toeic-ai-850-t2-lc",
      "track": "toeic_lr",
      "skill": "listening",
      "targetLevel": "850-990",
      "bookGroup": "WordNest TOEIC 850–990 · Bộ 2",
      "testNumber": 2,
      "title": "WordNest TOEIC 850–990 · Bộ 2 — Listening (LC)",
      "subtitle": "Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level 850–990 Xuất sắc C1 (100 câu · 45 phút)",
      "badge": "WORDNEST · 850–990 LC",
      "durationMin": 45,
      "description": "Bộ đề đỉnh cao độc quyền WordNest cho mục tiêu 850–990 (B2+–C1): tốc độ cao (+6%) với 4 chất giọng Mỹ·Anh·Úc·Canada, 6 ảnh Part 1 phân biệt chính xác từng chi tiết, 75%+ hồi đáp gián tiếp Part 2, 3 hội thoại 3 người, 5 bảng biểu/sơ đồ & 100/100 lời giải 4 lớp đã qua Hội đồng Thầy Cô kiểm định độc lập.",
      "latexUrl": "/exams-latex/toeic-ai-850-t2-lc.tex",
      "coverImageUrl": "/exam-covers/toeic-ai-850-t2.jpg",
      "audioUrl": "/exam-audio/toeic-ai-850-t2-lc.mp3",
      "transcriptSegmentsUrl": "/exams-transcripts/toeic-ai-850-t2-lc.json",
      "qSpec": {
        "startNum": 1,
        "count": 100,
        "track": "toeic_lr",
        "skill": "listening"
      }
    },
    {
      "id": "toeic-ai-850-t2-rc",
      "track": "toeic_lr",
      "skill": "reading",
      "targetLevel": "850-990",
      "bookGroup": "WordNest TOEIC 850–990 · Bộ 2",
      "testNumber": 2,
      "title": "WordNest TOEIC 850–990 · Bộ 2 — Reading (RC)",
      "subtitle": "Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level 850–990 Xuất sắc C1 (100 câu · 75 phút)",
      "badge": "WORDNEST · 850–990 RC",
      "durationMin": 75,
      "description": "Bộ đề đỉnh cao độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 850–990 (B2+–C1): đảo ngữ/giả định/thuật ngữ pháp lý–tài chính C1, 4 đoạn Part 6, 15 bộ Part 7 đối chiếu chéo 3 văn bản & 100/100 lời giải 4 lớp đã qua Hội đồng Thầy Cô kiểm định độc lập.",
      "latexUrl": "/exams-latex/toeic-ai-850-t2-rc.tex",
      "coverImageUrl": "/exam-covers/toeic-ai-850-t2.jpg",
      "qSpec": {
        "startNum": 101,
        "count": 100,
        "track": "toeic_lr",
        "skill": "reading"
      }
    }
  ],
  "answerKeys": {
    "toeic-ai-750-t2-lc": "CADBACABBCACCBABAACBCABCBACBBACDBACDBACDBDACBDACBDACBDADCBADCBADCBADCBADCBADCDADBCACDBADCDBABDCADBCA",
    "toeic-ai-750-t2-rc": "BDACBADCADBCDACBDABCADBCDBACBCADBCCADBDCBABDACDABCADCBADCBADCBADCBADACBADBCBDACDACBDACBDABDACBDACBDC",
    "toeic-ai-450-t2-lc": "BDACDCABCACBABCBACBACBACBABCACBDACBDACBDADBCADBCADBCADBCADBDCACDBDACBDACDBADCBADBCADBDACBDACBDBADACD",
    "toeic-ai-450-t2-rc": "BDAACDBABDACBCADABCCBADCBDBCADACBDBDACCABDACBDBCADCABDCABDCABDCABDCACBDCADBADCBDCABDABDCACDBACDBADCB",
    "toeic-ai-850-t2-lc": "BDACDBCABCABACBCBACABCABBCABCABDACBDACADBDCABDCABDCABDCABDCDABCDABCDABCDABCDADBCADBCADBCADCDABCDABDC",
    "toeic-ai-850-t2-rc": "CBADBCADBCADBCADCABDACBDABCDACBDACADBCDABCADBCDABDCABCADBCADBCADBCADBCDACBDBCADBADCBADCBADBCADBCABDC"
  },
  "warmups": {
    "toeic-ai-750-t2-lc": {
      "topicTags": [
        "Chuỗi Cung Ứng & Vận Tải Biển",
        "An Ninh Mạng & Công Nghệ Đám Mây",
        "Đàm Phán Hợp Đồng & Kiểm Toán ISO",
        "Sự Kiện Doanh Nghiệp & Dịch Vụ Y Tế"
      ],
      "grammarTags": [
        "Part 1: Phân biệt trạng thái không người (have been V3) vs. bị động tiếp diễn (being V3)",
        "Part 2: 52%+ Hồi đáp gián tiếp, Tag Questions & Negative Questions kèm đính chính Actually",
        "Part 3–4: Thành ngữ Ngụ ý (bursting at the seams), Hội thoại 3 người & Lọc chéo 5 bảng biểu"
      ],
      "vocabHighlights": [
        {
          "word": "sign off on",
          "phonetic": "/saɪn ɒf ɒn/",
          "meaning": "ký duyệt, phê chuẩn chính thức bản thảo/kế hoạch",
          "example": "The manual goes out right after the regional director signs off on the final draft.",
          "type": "phrase",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            7
          ]
        },
        {
          "word": "reimbursement",
          "phonetic": "/ˌriːɪmˈbɜːrsmənt/",
          "meaning": "khoản hoàn trả công tác phí/chi phí đã ứng trước",
          "example": "Didn’t you submit the reimbursement claim for your Osaka trip?",
          "type": "noun",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            14
          ]
        },
        {
          "word": "procurement",
          "phonetic": "/prəˈkjʊrmənt/",
          "meaning": "bộ phận hoặc hoạt động thu mua vật tư doanh nghiệp",
          "example": "Has the procurement team approved the vendor contract for the packaging film?",
          "type": "noun",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            19,
            95,
            96,
            97
          ]
        },
        {
          "word": "compliance",
          "phonetic": "/kəmˈplaɪəns/",
          "meaning": "sự tuân thủ quy định pháp lý và tiêu chuẩn chất lượng",
          "example": "Isn’t the quarterly compliance audit supposed to start at nine tomorrow?",
          "type": "noun",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            22
          ]
        },
        {
          "word": "held up",
          "phonetic": "/held ʌp/",
          "meaning": "bị trì hoãn, ách tắc tiến độ giao hàng/công việc",
          "example": "The container of semiconductor chips is held up because of an unexpected customs inspection.",
          "type": "phrase",
          "level": "medium",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            32,
            33,
            34
          ]
        },
        {
          "word": "complimentary",
          "phonetic": "/ˌkɒmplɪˈmentri/",
          "meaning": "miễn phí, được tặng kèm ưu đãi cho khách hàng",
          "example": "Finance won’t approve the complimentary international roaming add-on.",
          "type": "adj",
          "level": "medium",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            38,
            39,
            40,
            44,
            45,
            46,
            77,
            78,
            79,
            86,
            87,
            88
          ]
        },
        {
          "word": "bursting at the seams",
          "phonetic": "/ˈbɜːrstɪŋ æt ðə siːmz/",
          "meaning": "chật ních, không gian quá tải không còn chỗ chứa",
          "example": "Our team has grown to eighteen people, so we’re bursting at the seams during workshops.",
          "type": "phrase",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            44,
            45,
            46
          ]
        },
        {
          "word": "hit a snag",
          "phonetic": "/hɪt ə snæɡ/",
          "meaning": "gặp trục trặc hay trở ngại bất ngờ trong quá trình triển khai",
          "example": "We hit a snag with the outdoor test-drive lane before Saturday’s opening.",
          "type": "phrase",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            50,
            51,
            52
          ]
        },
        {
          "word": "biodegradable",
          "phonetic": "/ˌbaɪoʊdɪˈɡreɪdəbl/",
          "meaning": "có khả năng phân hủy sinh học, thân thiện môi trường",
          "example": "I finished testing the biodegradable shipping pouches from EcoWrap Solutions.",
          "type": "adj",
          "level": "hard",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            53,
            54,
            55
          ]
        },
        {
          "word": "workaround",
          "phonetic": "/ˈwɜːrkəraʊnd/",
          "meaning": "giải pháp tạm thời, cách xử lý tình thế nhanh gọn",
          "example": "I have a board briefing in ten minutes—is there a quick workaround?",
          "type": "noun",
          "level": "hard",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            56,
            57,
            58
          ]
        },
        {
          "word": "underwritten",
          "phonetic": "/ˌʌndərˈrɪtn/",
          "meaning": "đã được thẩm định rủi ro và ký nhận bảo hiểm",
          "example": "Your updated warehouse liability policy has been underwritten.",
          "type": "adj",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            71,
            72,
            73
          ]
        },
        {
          "word": "proprietary",
          "phonetic": "/prəˈpraɪəteri/",
          "meaning": "thuộc sở hữu độc quyền, bí mật công nghệ nội bộ",
          "example": "Please keep photography off inside the clean-room zone to protect our proprietary cell designs.",
          "type": "adj",
          "level": "hard",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            83,
            84,
            85
          ]
        },
        {
          "word": "discrepancy",
          "phonetic": "/dɪˈskrepənsi/",
          "meaning": "sự sai lệch, chênh lệch trong số liệu hoặc hóa đơn",
          "example": "Whenever a Premier client calls about a billing discrepancy, take single-point ownership.",
          "type": "noun",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            92,
            93,
            94
          ]
        },
        {
          "word": "waive",
          "phonetic": "/weɪv/",
          "meaning": "miễn trừ, bỏ qua một khoản phí hoặc yêu cầu thủ tục",
          "example": "If your committee approves by Friday, we’ll waive the initial onboarding inspection fee.",
          "type": "verb",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            95,
            96,
            97
          ]
        }
      ],
      "preExamStructures": [
        {
          "id": "toeic-750-t2-p2-indirect",
          "title": "Part 2 mức 750–850: Câu hỏi Đuôi, Phủ định & Hồi đáp Gián tiếp",
          "pattern": "Didn’t you...? / ..., hasn’t it? → \"Actually, they moved it up...\" / \"Only if you upgrade...\"",
          "trapVi": "Tuyệt đối né bẫy đa nghĩa & gần âm cực hiểm trong Bộ 2: circuit boards/board meeting, film/documentary film, log into/wooden logs, audit/auditorium, volume/speaker volume!",
          "example": "The demo was postponed until Thursday, wasn’t it? → Actually, they moved it up to Wednesday morning."
        },
        {
          "id": "toeic-750-t2-p34-implied",
          "title": "Part 3–4: Nhận diện Thành ngữ & Câu dẫn đối lập trong Implied Meaning",
          "pattern": "\"bursting at the seams\" (chật ních) · \"so let’s not wait for that\" (bản vá tới quá trễ) · \"people naturally worry...\" (dẫn vào lời trấn an)",
          "trapVi": "Không dịch theo nghĩa đen từng từ (seams ≠ đường khâu ghế). Luôn nghe câu ngay trước và sau câu trích dẫn để bắt đúng ý định giao tiếp.",
          "example": "\"We’re bursting at the seams during client workshops.\" → Their current office space has become too crowded."
        },
        {
          "id": "toeic-750-t2-p34-graphics",
          "title": "Part 3–4 Đồ họa: Lọc đa tiêu chí 3 cột & Đối chiếu khung giờ",
          "pattern": "Audio loại 1 phương án (\"don’t need over $5,000\") + chốt 2 điều kiện (\"Same-Day Loaner\", \"< half a day\") → Ra duy nhất 1 hàng",
          "trapVi": "Đề Bộ 2 cài bẫy chuyển đổi dữ kiện: \"forty-eight hours\" = 2 days, \"quarterly\" = 4 times a year, \"4:30 P.M., twenty minutes later\" → giờ gốc là 4:10 P.M.",
          "example": "Audio: \"afternoon shutdown starting right after noon + emergency lighting only\" → Bảng: Building C (12:30–2:30 P.M.)."
        }
      ]
    },
    "toeic-ai-750-t2-rc": {
      "topicTags": [
        "Logistics, Cảng biển & Vận tải Xanh",
        "Chuyển đổi Hệ thống ERP & Hạ tầng Cloud SLA",
        "Tài chính Doanh nghiệp, Kiểm toán & Phụ cấp Công tác",
        "Tuyển dụng Chuỗi cung ứng & Đào tạo Lãnh đạo"
      ],
      "grammarTags": [
        "Đảo ngữ điều kiện (Should / Were ... to V) & Quá khứ/Tương lai hoàn thành (By the time)",
        "Giới từ vs Liên từ nâng cao (Notwithstanding / Whereas / Provided that / Once) & Mệnh đề quan hệ (whose / in which)",
        "Part 6–7: Chèn câu bằng từ quy chiếu, Câu hỏi NOT, Closest in meaning & Toán đối chiếu 2 bước"
      ],
      "vocabHighlights": [
        {
          "word": "contingent",
          "phonetic": "/kənˈtɪn.dʒənt/",
          "meaning": "phụ thuộc vào điều kiện đi kèm (contingent upon)",
          "example": "Final approval of the overseas joint venture remains contingent upon environmental clearances.",
          "type": "adj",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            102
          ]
        },
        {
          "word": "expedite",
          "phonetic": "/ˈek.spə.daɪt/",
          "meaning": "đẩy nhanh, xúc tiến tiến độ thông quan hoặc giao hàng",
          "example": "Port authorities introduced a digital pre-filing lane to expedite customs clearance.",
          "type": "verb",
          "level": "hard",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            105
          ]
        },
        {
          "word": "allocate",
          "phonetic": "/ˈæl.ə.keɪt/",
          "meaning": "phân bổ nguồn vốn, ngân sách hoặc nhân lực",
          "example": "The board voted to allocate thirty percent of surplus capital toward robotics.",
          "type": "verb",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            108
          ]
        },
        {
          "word": "mitigate",
          "phonetic": "/ˈmɪt.ɪ.ɡeɪt/",
          "meaning": "giảm thiểu rủi ro, hạn chế tác động bất lợi",
          "example": "Redundant backup servers will significantly mitigate the risk of prolonged interruptions.",
          "type": "verb",
          "level": "hard",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            111
          ]
        },
        {
          "word": "stipulate",
          "phonetic": "/ˈstɪp.jə.leɪt/",
          "meaning": "quy định rõ ràng trong điều khoản hợp đồng",
          "example": "Sections four and five of the master lease explicitly stipulate written consent.",
          "type": "verb",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            114
          ]
        },
        {
          "word": "consolidate",
          "phonetic": "/kənˈsɑː.lɪ.deɪt/",
          "meaning": "hợp nhất, gộp nhiều chi nhánh/văn phòng vào một đầu mối",
          "example": "Horizon Holdings plans to consolidate its three regional billing offices into a single hub.",
          "type": "verb",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            117
          ]
        },
        {
          "word": "reimburse",
          "phonetic": "/ˌriː.ɪmˈbɜːrs/",
          "meaning": "hoàn trả chi phí công tác đã ứng trước cho nhân viên",
          "example": "The accounting office will reimburse consultants for international rail fares.",
          "type": "verb",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            120
          ]
        },
        {
          "word": "discrepancy",
          "phonetic": "/dɪˈskrep.ən.si/",
          "meaning": "sự chênh lệch, sai khác số liệu giữa hai chứng từ",
          "example": "An internal reconciliation uncovered a discrepancy between the invoice and receiving log.",
          "type": "noun",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            101,
            126
          ]
        },
        {
          "word": "streamline",
          "phonetic": "/ˈstriːm.laɪn/",
          "meaning": "tinh gọn, tối ưu hóa quy trình vận hành",
          "example": "Automated bar-code scanning helps streamline outbound container processing.",
          "type": "verb",
          "level": "medium",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            129
          ]
        },
        {
          "word": "notwithstanding",
          "phonetic": "/ˌnɑːt.wɪθˈstæn.dɪŋ/",
          "meaning": "bất chấp, mặc dù (giới từ nhượng bộ trang trọng)",
          "example": "Notwithstanding sharp fuel fluctuations, Meridian Maritime maintained fixed rates.",
          "type": "phrase",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            110
          ]
        },
        {
          "word": "oversight",
          "phonetic": "/ˈoʊ.vər.saɪt/",
          "meaning": "sự sơ suất vô ý trong vận hành hoặc giao hàng",
          "example": "I sincerely apologize for the oversight at our regional dispatch warehouse.",
          "type": "noun",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            135
          ]
        },
        {
          "word": "retain",
          "phonetic": "/rɪˈteɪn/",
          "meaning": "giữ lại, lưu giữ chứng từ/hóa đơn để đối chiếu",
          "example": "Employees traveling abroad must retain original itemized receipts for six months.",
          "type": "verb",
          "level": "medium",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            165
          ]
        },
        {
          "word": "demurrage",
          "phonetic": "/dɪˈmʌr.ɪdʒ/",
          "meaning": "phí lưu container quá hạn miễn phí tại bãi cảng biển",
          "example": "Review the Hai Phong Terminal container demurrage tariff carefully.",
          "type": "noun",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            196
          ]
        },
        {
          "word": "surcharge",
          "phonetic": "/ˈsɜːr.tʃɑːrdʒ/",
          "meaning": "khoản phụ phí thu thêm do tắc nghẽn hoặc nhiên liệu",
          "example": "Our Port Congestion Surcharge will adjust from $180 to $225 per container.",
          "type": "noun",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            110,
            147,
            153,
            154
          ]
        }
      ],
      "preExamStructures": [
        {
          "id": "toeic-750-t2-p5-inversion-tenses",
          "title": "Part 5 · Đảo ngữ Điều kiện & Cặp thì By the time",
          "pattern": "Should + S + V-bare | Were + S + to V | By the time + V-s/es -> will have V3 | By the time + V-ed -> had V3",
          "trapVi": "Kiểm tra dạng động từ sau chủ ngữ để chốt đảo ngữ trong 2 giây: V-bare chọn Should (Q101), to V chọn Were (Q116); đồng thời nhìn thì động từ sau By the time để phân biệt will have V3 (Q107) với had V3 (Q125).",
          "example": "Should any discrepancies emerge, supervisors must notify the auditor immediately."
        },
        {
          "id": "toeic-750-t2-p67-cohesion-insertion",
          "title": "Part 6 & Part 7 · Giải câu Chèn câu bằng Từ quy chiếu (Cohesion)",
          "pattern": "Câu trước giới thiệu đối tượng cụ thể -> Câu sau dùng \"that deadline / this specialized talent / Those charging stations / those replicas\"",
          "trapVi": "Ở mức 750–850, cả 3 phương án nhiễu của câu chèn đều nói đúng chủ đề bài đọc — đừng chọn cảm tính mà hãy ghép đúng cặp danh từ chỉ định (ví dụ: 12 fast-charging bays -> Those overnight charging stations ở Q171).",
          "example": "two extra read-replica servers -> Once those replicas finished syncing, load time dropped to 0.6s."
        },
        {
          "id": "toeic-750-t2-p7-crossdoc-math",
          "title": "Part 7 Đôi & Ba · Toán đối chiếu 2 bước & Bẫy Miễn trừ",
          "pattern": "Bước 1: Lọc hạng mục ĐƯỢC/KHÔNG ĐƯỢC áp ưu đãi hoặc miễn trừ -> Bước 2: Nhân đơn giá × số lượng/số ngày thực tính",
          "trapVi": "Soi kỹ 3 bẫy kinh điển của Bộ 2: giảm 10% chỉ cho phiên dịch chứ không cho dịch viết/tai nghe (Q182–183); bảo trì báo trước >72h bị loại khỏi SLA (Q187–188); và ngày miễn phí thứ 4 (Nov 5) không tính cước lưu bãi (Q198–199).",
          "example": "2 containers × 2 chargeable days (Nov 6–7) × $70/day (40-ft Standard) = $280."
        }
      ]
    },
    "toeic-ai-450-t2-lc": {
      "topicTags": [
        "Đời Sống Công Sở & Lịch Hẹn Hằng Ngày",
        "Mua Sắm, Giao Hàng & Bưu Điện",
        "Khách Sạn, Du Lịch Cuối Tuần & Nhà Hàng",
        "Phòng Gym, Sức Khỏe & Sửa Chữa Gia Dụng"
      ],
      "grammarTags": [
        "Part 1: Phân biệt tranh tả người (is/are + V-ing) và tranh không người (have been + V3)",
        "Part 2: Quy luật hỏi-đáp trực tiếp Who/Where/When/How much kết hợp gián tiếp nhẹ (Ask..., Actually...)",
        "Part 3–4: Paraphrase cơ bản (for free = at no extra cost), Ngụ ý đời thường & Dóng bảng 2 bước"
      ],
      "vocabHighlights": [
        {
          "word": "cutting board",
          "phonetic": "/ˈkʌtɪŋ bɔːrd/",
          "meaning": "cái thớt gỗ dùng để thái nguyên liệu trong bếp",
          "example": "A cutting board and a frying pan have been placed on a wooden table.",
          "type": "noun",
          "level": "easy",
          "topicTag": "dining_food",
          "appearsInQuestions": [
            2
          ]
        },
        {
          "word": "plastic container",
          "phonetic": "/ˈplæstɪk kənˈteɪnər/",
          "meaning": "hộp nhựa đựng đồ ăn mang đi",
          "example": "A worker is serving noodles into a plastic container.",
          "type": "noun",
          "level": "easy",
          "topicTag": "dining_food",
          "appearsInQuestions": [
            4
          ]
        },
        {
          "word": "front desk",
          "phonetic": "/frʌnt desk/",
          "meaning": "quầy lễ tân (khách sạn, phòng khám, văn phòng)",
          "example": "Who is managing the front desk this morning?",
          "type": "noun",
          "level": "easy",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            7,
            68,
            69,
            70,
            92,
            93,
            94
          ]
        },
        {
          "word": "receipt",
          "phonetic": "/rɪˈsiːt/",
          "meaning": "hóa đơn, biên lai mua hàng",
          "example": "I can't find the receipt for this winter coat.",
          "type": "noun",
          "level": "easy",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            26,
            69
          ]
        },
        {
          "word": "customs form",
          "phonetic": "/ˈkʌstəmz fɔːrm/",
          "meaning": "tờ khai hải quan khi gửi bưu kiện quốc tế",
          "example": "Please fill out this short customs form with your name, her address, and what is inside the box.",
          "type": "noun",
          "level": "medium",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            32,
            33,
            34
          ]
        },
        {
          "word": "technician",
          "phonetic": "/tekˈnɪʃn/",
          "meaning": "kỹ thuật viên, thợ sửa chữa thiết bị",
          "example": "A technician can visit your home tomorrow at nine A.M. or two P.M.",
          "type": "noun",
          "level": "easy",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            35,
            36,
            37
          ]
        },
        {
          "word": "complimentary",
          "phonetic": "/ˌkɒmplɪˈmentri/",
          "meaning": "miễn phí, tặng kèm cho khách lưu trú",
          "example": "Complimentary breakfast is served in the lobby dining area from six-thirty to nine-thirty A.M.",
          "type": "adj",
          "level": "medium",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            47,
            48,
            49
          ]
        },
        {
          "word": "return label",
          "phonetic": "/rɪˈtɜːrn ˈleɪbl/",
          "meaning": "nhãn gửi trả hàng dán lên kiện bưu phẩm",
          "example": "I'll e-mail you a free return label so you can drop the wrong pair off at any post office.",
          "type": "noun",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            50,
            51,
            52
          ]
        },
        {
          "word": "upgrade",
          "phonetic": "/ˈʌpɡreɪd/",
          "meaning": "nâng cấp lên hạng dịch vụ hoặc dòng xe cao hơn",
          "example": "However, I can upgrade you to a larger SUV at no extra cost.",
          "type": "verb",
          "level": "easy",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            59,
            60,
            61
          ]
        },
        {
          "word": "eye exam",
          "phonetic": "/aɪ ɪɡˈzæm/",
          "meaning": "buổi khám mắt, đo thị lực tại phòng khám",
          "example": "My eyes feel tired when I read, so I'd like to schedule an eye exam for new glasses.",
          "type": "noun",
          "level": "easy",
          "topicTag": "health_service",
          "appearsInQuestions": [
            62,
            63,
            64
          ]
        },
        {
          "word": "noon rush",
          "phonetic": "/nuːn rʌʃ/",
          "meaning": "giờ cao điểm đông khách vào buổi trưa",
          "example": "Let's leave the office early at eleven forty-five so we can get a table before the noon rush.",
          "type": "noun",
          "level": "medium",
          "topicTag": "dining_food",
          "appearsInQuestions": [
            65,
            66,
            67
          ]
        },
        {
          "word": "from scratch",
          "phonetic": "/frəm skrætʃ/",
          "meaning": "tự làm hoàn toàn từ nguyên liệu thô ban đầu",
          "example": "Tonight we are going to make fresh homemade pasta and a simple tomato sauce from scratch.",
          "type": "phrase",
          "level": "medium",
          "topicTag": "dining_food",
          "appearsInQuestions": [
            80,
            81,
            82
          ]
        },
        {
          "word": "platform",
          "phonetic": "/ˈplætfɔːrm/",
          "meaning": "sân ga nơi hành khách đứng chờ tàu hỏa",
          "example": "Passengers going to Lakeside should now wait at Platform Four instead of Platform Two.",
          "type": "noun",
          "level": "easy",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            83,
            84,
            85
          ]
        },
        {
          "word": "shuttle bus",
          "phonetic": "/ˈʃʌtl bʌs/",
          "meaning": "xe buýt trung chuyển đưa đón khách sạn/sân bay",
          "example": "This is a quick update about our morning airport shuttle buses.",
          "type": "noun",
          "level": "easy",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            30,
            83,
            84,
            85
          ]
        }
      ],
      "preExamStructures": [
        {
          "id": "toeic-450-t2-p1-state",
          "title": "Part 1 nền tảng: Bẫy tranh tả đồ vật không có người (0 người)",
          "pattern": "have been placed / is resting on / are displayed outdoors ≠ A chef is chopping / are being washed",
          "trapVi": "Khi nhìn thấy bức ảnh hoàn toàn không có bóng người (Q2, Q3, Q6), loại ngay mọi đáp án có chủ ngữ chỉ người (A chef, A woman, Some shoppers) và thì bị động tiếp diễn (are being washed).",
          "example": "Q2: A cutting board and a frying pan have been placed on a wooden table."
        },
        {
          "id": "toeic-450-t2-p2-direct-indirect",
          "title": "Part 2 mức 450–550: 16 câu Trực tiếp + 9 câu Gián tiếp nhẹ",
          "pattern": "Who → tên người | Where → giới từ nơi chốn | Didn't you...? → \"Actually, ...\" | Where...? → \"Ask Hannah...\"",
          "trapVi": "Cẩn thận bẫy lặp lại từ vựng (letter/stamps, printer, table, yoga, ten minutes/ten dollars) và tuyệt đối loại Yes/No cho câu hỏi Wh- hoặc câu hỏi lựa chọn (or)!",
          "example": "Didn't you book a table at the Italian restaurant? → Actually, Tom said he would call them."
        },
        {
          "id": "toeic-450-t2-p34-graphics",
          "title": "Part 3–4 Đồ họa & Đổi từ: Bắt đúng mốc đối chiếu",
          "pattern": "Audio nêu đặc điểm (fish / next to swimming pool / 7:30 A.M. + International / audio guide) → Dóng bảng ra đáp án",
          "trapVi": "Tránh chọn vội từ nghe trước (instead of Platform Two, main dining room is full) và nhớ 3 cặp đổi từ vàng: for free = at no extra cost, fill out = complete, ran out of = rented out.",
          "example": "Audio: \"seven-thirty A.M. bus to the international terminal\" → Bảng: Bus 12."
        }
      ]
    },
    "toeic-ai-450-t2-rc": {
      "topicTags": [
        "Đời sống Công sở, Bưu điện & Giao nhận Hàng hóa",
        "Khách sạn, Du lịch Cuối tuần & Đặt bàn Nhà hàng",
        "Phòng Gym, Lớp học Bơi & Nấu ăn Cuối tuần",
        "Dịch vụ Giặt là, Sửa chữa Gia dụng & Hội chợ Sách"
      ],
      "grammarTags": [
        "Part 5 · 12 câu Từ loại (Danh – Động – Tính – Trạng) & 10 câu Ngữ pháp nền tảng (Thì, Giới từ, Đại từ, Liên từ)",
        "Part 6 · Chèn câu bằng trình tự hành động, từ nối However và cụm quy chiếu (This offer)",
        "Part 7 · Đọc bảng giá, điều kiện miễn phí, câu hỏi NOT, Closest in meaning & Chèn câu [1]–[4]"
      ],
      "vocabHighlights": [
        {
          "word": "schedule",
          "phonetic": "/ˈskedʒ.uːl/",
          "meaning": "lịch trình, thời gian biểu; lên lịch hẹn",
          "example": "Could you check the training schedule to see what time the workshop begins?",
          "type": "noun",
          "level": "easy",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            103,
            162,
            163,
            164,
            172,
            173
          ]
        },
        {
          "word": "discount",
          "phonetic": "/ˈdɪs.kaʊnt/",
          "meaning": "mức giảm giá, chiết khấu khi mua hàng",
          "example": "Members of the book club receive a 15 percent discount on all hardcover novels.",
          "type": "noun",
          "level": "easy",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            107,
            139,
            140,
            141,
            142,
            149
          ]
        },
        {
          "word": "repair",
          "phonetic": "/rɪˈper/",
          "meaning": "sửa chữa đồ gia dụng hoặc thiết bị hỏng",
          "example": "We called a local plumber to repair the leaking sink in the office kitchen.",
          "type": "verb",
          "level": "easy",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            112,
            168,
            169,
            170,
            171
          ]
        },
        {
          "word": "available",
          "phonetic": "/əˈveɪ.lə.bəl/",
          "meaning": "còn trống, có sẵn để đặt hoặc sử dụng",
          "example": "Only two window seats are still available for tonight's dinner cruise.",
          "type": "adj",
          "level": "easy",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            115,
            157,
            168,
            169,
            170,
            171
          ]
        },
        {
          "word": "refund",
          "phonetic": "/ˈriː.fʌnd/",
          "meaning": "khoản tiền hoàn lại khi trả hàng lỗi",
          "example": "Shoppers may ask for a full refund if a damaged item is returned within seven days.",
          "type": "noun",
          "level": "easy",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            118
          ]
        },
        {
          "word": "deliver",
          "phonetic": "/dɪˈlɪv.ər/",
          "meaning": "giao hàng, chuyển phát bưu kiện đến địa chỉ",
          "example": "The post office will deliver the parcel to your home address by Thursday.",
          "type": "verb",
          "level": "easy",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            119,
            178,
            191,
            192,
            193,
            194
          ]
        },
        {
          "word": "confirm",
          "phonetic": "/kənˈfɜːrm/",
          "meaning": "xác nhận lịch hẹn, chỗ ngồi hoặc đơn đặt hàng",
          "example": "Please reply to this e-mail by Friday to confirm your seat at the company lunch.",
          "type": "verb",
          "level": "easy",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            126,
            127,
            147,
            148,
            153,
            154
          ]
        },
        {
          "word": "reservation",
          "phonetic": "/ˌrez.ərˈveɪ.ʃən/",
          "meaning": "sự đặt phòng khách sạn hoặc đặt bàn nhà hàng trước",
          "example": "Thank you for making a reservation at Suncrest Inn from May 14 to May 16.",
          "type": "noun",
          "level": "easy",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            131,
            153,
            154,
            155
          ]
        },
        {
          "word": "convenient",
          "phonetic": "/kənˈviː.ni.ənt/",
          "meaning": "tiện lợi, dễ sử dụng",
          "example": "Our new online booking form is very convenient for first-time visitors.",
          "type": "adj",
          "level": "easy",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            114
          ]
        },
        {
          "word": "reliable",
          "phonetic": "/rɪˈlaɪ.ə.bəl/",
          "meaning": "đáng tin cậy, đúng giờ và ổn định",
          "example": "BrightLine Express is looking for a reliable driver for its morning route.",
          "type": "adj",
          "level": "easy",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            121,
            172,
            173,
            174,
            175
          ]
        },
        {
          "word": "package",
          "phonetic": "/ˈpæk.ɪdʒ/",
          "meaning": "gói hàng, bưu kiện hoặc gói suất ăn trọn gói",
          "example": "The postal clerk weighed the package before printing the shipping label.",
          "type": "noun",
          "level": "easy",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            122,
            130,
            172,
            173,
            174,
            175
          ]
        },
        {
          "word": "equipment",
          "phonetic": "/ɪˈkwɪp.mənt/",
          "meaning": "trang thiết bị, máy móc tập luyện hoặc làm việc",
          "example": "PeakFit Gym features modern treadmills, free weights, and stretching equipment.",
          "type": "noun",
          "level": "easy",
          "topicTag": "health_service",
          "appearsInQuestions": [
            156,
            157,
            158
          ]
        },
        {
          "word": "register",
          "phonetic": "/ˈredʒ.ɪ.stər/",
          "meaning": "đăng ký tham gia lớp học hoặc sự kiện",
          "example": "Space is limited, so please register on our website by Thursday evening.",
          "type": "verb",
          "level": "easy",
          "topicTag": "dining_food",
          "appearsInQuestions": [
            146,
            181,
            182,
            183,
            184,
            185
          ]
        },
        {
          "word": "invoice",
          "phonetic": "/ˈɪn.vɔɪs/",
          "meaning": "hóa đơn thanh toán ghi chi tiết khoản tiền phải trả",
          "example": "Please bring your printed invoice to Gate C for free vendor parking.",
          "type": "noun",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            107,
            186,
            187,
            188,
            189,
            190
          ]
        }
      ],
      "preExamStructures": [
        {
          "id": "toeic-450-t2-p5-wordform-prep",
          "title": "Part 5 · Nhận diện vị trí Từ loại & Giới từ thời gian",
          "pattern": "a/the + Adj + N | V + O + Adv (-ly) | be + (very) + Adj | at + giờ | for + khoảng thời gian",
          "trapVi": "Đừng dịch hết cả câu khi gặp câu Từ loại — hãy nhìn 2 từ sát trước và sau chỗ trống (ví dụ: sau \"look very\" luôn là tính từ attractive ở Q129; sau \"will\" luôn là động từ nguyên mẫu deliver ở Q119).",
          "example": "The new window display makes the flower shop look very attractive to passing shoppers."
        },
        {
          "id": "toeic-450-t2-p6-insertion",
          "title": "Part 6 · Mẹo chốt 4 câu Chèn câu (Q134, Q137, Q141, Q146)",
          "pattern": "Từ nối tương phản (However) | Cụm quy chiếu (a 10% code -> This offer) | Lời kêu gọi cuối quảng cáo",
          "trapVi": "Luôn đọc 1 câu TRƯỚC và 1 câu SAU ô trống: thấy \"However\" ở sau Q137 là biết câu cần chèn phải nêu giờ đóng cửa Chủ nhật; thấy \"a 10 percent discount code\" trước Q141 thì khớp ngay với \"This offer\".",
          "example": "Please note that the building will be closed on Sundays. However, the outdoor book drop box will stay open 24 hours a day."
        },
        {
          "id": "toeic-450-t2-p7-tables-free-rules",
          "title": "Part 7 · Soi Bảng giá, Điều kiện Miễn phí & Phép tính 2 bước",
          "pattern": "Bước 1: Cộng đúng số lượng mới nhất -> Bước 2: Kiểm tra ngưỡng miễn phí (Free >= $40 / trước 3 ngày / trước 24h)",
          "trapVi": "Đọc kỹ các điều kiện miễn phí để né bẫy cộng thừa: đơn giặt là của cô Sato đạt $44 (>= $40) nên phí giao $6 được miễn (Q179); đơn mì chay tăng từ 8 lên 10 suất nên tổng tiền mới là 10 × $13 = $130 (Q194).",
          "example": "3 dress shirts ($12) + 1 business suit ($18) + 1 bed sheet set ($14) = $44 (Free delivery!)."
        }
      ]
    },
    "toeic-ai-850-t2-lc": {
      "topicTags": [
        "Dược Phẩm & Thử Nghiệm Lâm Sàng",
        "Luật Hợp Đồng & Sở Hữu Trí Tuệ",
        "Chuỗi Cung Ứng Lạnh & Ngân Hàng Đầu Tư M&A",
        "Kiến Trúc Bền Vững & Xuất Bản Học Thuật"
      ],
      "grammarTags": [
        "Part 1: Phân biệt bị động trạng thái 0 người (have been V3) vs. bị động tiếp diễn (being V3) và đếm chuẩn số lượng người",
        "Part 2: 76% hồi đáp gián tiếp C1 (contingent on, not looped into, counter-questions), 4 Tag Q, 4 Negative Q, 4 Statements",
        "Part 3–4: 7 câu Ngụ ý thành ngữ C1, 3 hội thoại 3 người đa giọng US/UK/AU/CA & 5 bảng biểu/sơ đồ lọc đa điều kiện"
      ],
      "vocabHighlights": [
        {
          "word": "contingent on",
          "phonetic": "/kənˈtɪndʒənt ɒn/",
          "meaning": "tùy thuộc vào, có hiệu lực với điều kiện bắt buộc",
          "example": "Only contingent on an updated structural load report.",
          "type": "phrase",
          "level": "hard",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            11
          ]
        },
        {
          "word": "underwriting",
          "phonetic": "/ˈʌndərraɪtɪŋ/",
          "meaning": "nghiệp vụ bảo lãnh phát hành chứng khoán hoặc thẩm định rủi ro",
          "example": "Hasn't the syndicate finalized the underwriting fee for the green-bond launch?",
          "type": "noun",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            15
          ]
        },
        {
          "word": "reallocate",
          "phonetic": "/ˌriːˈæləkeɪt/",
          "meaning": "phân bổ lại ngân sách hoặc nguồn lực giữa các hạng mục",
          "example": "Can we reallocate unused lab funds to expedite the clinical sample assays?",
          "type": "verb",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            20
          ]
        },
        {
          "word": "divest",
          "phonetic": "/daɪˈvest/",
          "meaning": "thoái vốn, bán bớt mảng kinh doanh không cốt lõi",
          "example": "Wouldn't it be wiser to divest the non-core diagnostics unit before the audit?",
          "type": "verb",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            27
          ]
        },
        {
          "word": "due diligence",
          "phonetic": "/ˌduː ˈdɪlɪdʒəns/",
          "meaning": "quy trình thẩm định chuyên sâu pháp lý và tài chính trước giao dịch",
          "example": "The sovereign wealth fund just asked for a forty-eight-hour extension on due diligence.",
          "type": "phrase",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            31,
            92,
            93,
            94
          ]
        },
        {
          "word": "vetting",
          "phonetic": "/ˈvetɪŋ/",
          "meaning": "quá trình thẩm định, kiểm tra tiêu chuẩn khắt khe",
          "example": "Adding a brand-new site takes four months of ethics-board vetting.",
          "type": "noun",
          "level": "hard",
          "topicTag": "health_service",
          "appearsInQuestions": [
            32,
            33,
            34
          ]
        },
        {
          "word": "litigation",
          "phonetic": "/ˌlɪtɪˈɡeɪʃn/",
          "meaning": "quá trình kiện tụng tranh chấp tại tòa án",
          "example": "Let's not cross our fingers on patent litigation.",
          "type": "noun",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            35,
            36,
            37
          ]
        },
        {
          "word": "covenant",
          "phonetic": "/ˈkʌvənənt/",
          "meaning": "điều khoản ràng buộc pháp lý trong hợp đồng vay vốn hoặc M&A",
          "example": "I noticed a change-of-control covenant on their eighty-million-euro syndicated loan.",
          "type": "noun",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            38,
            39,
            40
          ]
        },
        {
          "word": "potency",
          "phonetic": "/ˈpoʊtnsi/",
          "meaning": "hoạt lực, hiệu quả sinh học của dược phẩm hoặc vắc-xin",
          "example": "We have to know whether forty minutes at nine degrees compromises potency.",
          "type": "noun",
          "level": "hard",
          "topicTag": "health_service",
          "appearsInQuestions": [
            41,
            42,
            43
          ]
        },
        {
          "word": "honorarium",
          "phonetic": "/ˌɒnəˈreriəm/",
          "meaning": "khoản thù lao danh dự trả cho diễn giả hoặc chuyên gia phản biện",
          "example": "Let's pull rapid-turnaround referees from our associate editorial board and offer them a modest honorarium.",
          "type": "noun",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            47,
            48,
            49
          ]
        },
        {
          "word": "scrutinize",
          "phonetic": "/ˈskruːtənaɪz/",
          "meaning": "soi xét, kiểm tra từng chi tiết báo cáo tài chính rất kỹ lưỡng",
          "example": "Pension funds scrutinize use-of-proceeds tables line by line.",
          "type": "verb",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            53,
            54,
            55
          ]
        },
        {
          "word": "indemnification",
          "phonetic": "/ɪnˌdemnɪfɪˈkeɪʃn/",
          "meaning": "nghĩa vụ bồi thường tổn thất pháp lý trong hợp đồng thương mại",
          "example": "Their general counsel pushed back hard on our recall indemnification clause last week.",
          "type": "noun",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            56,
            57,
            58
          ]
        },
        {
          "word": "jeopardize",
          "phonetic": "/ˈdʒepərdaɪz/",
          "meaning": "gây nguy hại, đe dọa đến hiệu lực pháp lý hoặc tiến độ",
          "example": "Otherwise, your public lecture could jeopardize novelty in several key markets.",
          "type": "verb",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            71,
            72,
            73
          ]
        },
        {
          "word": "boilerplate",
          "phonetic": "/ˈbɔɪlərpleɪt/",
          "meaning": "văn bản hoặc điều khoản hợp đồng soạn sẵn theo khuôn mẫu đại trà",
          "example": "Furthermore, never accept a vendor's standard boilerplate contract.",
          "type": "adj",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            92,
            93,
            94
          ]
        }
      ],
      "preExamStructures": [
        {
          "id": "toeic-850-t2-p2-indirect",
          "title": "Part 2 mức 850–990: Bẫy Đồng âm Học thuật/Pháp lý & Hồi đáp Gián tiếp C1",
          "pattern": "Tag Q / Negative Q / Statement -> \"Only contingent on...\" · \"Didn't [Name] circulate...?\" · \"Even if we wanted to...\"",
          "trapVi": "Cảnh giác tuyệt đối các cặp đồng âm và đa nghĩa hiểm trong Bộ 2: counsel/council, cite/site, divest/vests, backlog/logged into, redlined/red line, abstract (tóm tắt vs. trừu tượng), stock (cổ phiếu vs. hàng kho)!",
          "example": "Our patent counsel thinks the competitor's filing infringes on our cooling-valve claim. -> Then we'd better request an injunction before their product ships."
        },
        {
          "id": "toeic-850-t2-p34-idioms",
          "title": "Part 3–4: Giải mã Thành ngữ Ngụ ý C1 (7 câu Implied Meaning)",
          "pattern": "\"not cross our fingers\" (không đánh cược may rủi) · \"wouldn't hold my breath\" (khó kịp) · \"underwriters would have a field day\" (cấm tuyệt đối vì bảo hiểm)",
          "trapVi": "Tuyệt đối không dịch nghĩa đen từng từ (field day ≠ thích thú tham quan, hold my breath ≠ phòng thiếu khí). Luôn gắn câu trích dẫn với giải pháp ngay sau đó.",
          "example": "\"Let's just say our safety underwriters would have a field day with that.\" -> Entering the calibration bay is strictly forbidden for insurance and safety reasons."
        },
        {
          "id": "toeic-850-t2-p34-graphics",
          "title": "Part 3–4 Đồ họa: Lọc Loại trừ 3 Tiêu chí & Kiểm chứng Đơn vị số",
          "pattern": "Audio chỉ đọc thuộc tính cột B/C (\"August 5 + Singapore oversight\", \"no automatic failover + before 7:15 A.M.\") mà không đọc tên cột A -> Tra bảng ra duy nhất 1 hàng",
          "trapVi": "Soi kỹ bẫy đơn vị và mốc đầu tiên: 60,000 kWh bị đánh tráo thành $60,000 tax refund (Q96); Q3 (214,000) và Q4 (196,000) đều dưới 220,000 nhưng Q3 mới là quý ĐẦU TIÊN sau cuối tháng 6 (Q95)!",
          "example": "Audio: \"-20°C + cannot wait 2 weeks by sea + -70°C is overkill\" -> Bảng: CryoExpress Priority (-25°C to -15°C · 48 Hours)."
        }
      ]
    },
    "toeic-ai-850-t2-rc": {
      "topicTags": [
        "Dược phẩm, Thử nghiệm Lâm sàng & Chuỗi Cung ứng Lạnh",
        "Luật Hợp đồng, Sở hữu Trí tuệ & Tuân thủ Đa quốc gia",
        "Ngân hàng Đầu tư, Định giá M&A & Tài trợ Nghiên cứu",
        "Kiến trúc Bền vững Mass-Timber & Hội nghị Xuất bản Học thuật"
      ],
      "grammarTags": [
        "Đảo ngữ Điều kiện loại 2–3 (Had ... been / Were ... to) & Thức giả định (stipulate that S + V0 / lest S + V0)",
        "Mệnh đề quan hệ trang trọng (whereby / by whom / in light of which) & Liên từ C1 (Albeit / Inasmuch as / Notwithstanding)",
        "Part 6–7: Chèn câu bằng quy chiếu 2 chiều, Lọc điều kiện AND 3 tiêu chí, Hàm ý & Toán đối chiếu 2 bước"
      ],
      "vocabHighlights": [
        {
          "word": "stringent",
          "phonetic": "/ˈstrɪn.dʒənt/",
          "meaning": "nghiêm ngặt, khắt khe (tiêu chuẩn thẩm định, quy định dược phẩm)",
          "example": "Every cryo-container undergoes stringent thermal validation to meet European pharmacopoeia rules.",
          "type": "adj",
          "level": "hard",
          "topicTag": "health_service",
          "appearsInQuestions": [
            102
          ]
        },
        {
          "word": "corroborate",
          "phonetic": "/kəˈrɑː.bə.reɪt/",
          "meaning": "chứng thực, củng cố nhận định bằng bằng chứng độc lập",
          "example": "Independent toxicology assays from three Geneva laboratories corroborate the lead researcher’s claim.",
          "type": "verb",
          "level": "hard",
          "topicTag": "health_service",
          "appearsInQuestions": [
            105
          ]
        },
        {
          "word": "indemnify",
          "phonetic": "/ɪnˈdem.nə.faɪ/",
          "meaning": "bồi hoàn và bảo vệ đối tác khỏi khiếu kiện tổn thất bên thứ ba",
          "example": "The licensor agrees to indemnify the pharmaceutical distributor against third-party patent claims.",
          "type": "verb",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            108
          ]
        },
        {
          "word": "prohibitive",
          "phonetic": "/prəˈhɪb.ə.tɪv/",
          "meaning": "đắt đỏ đến mức ngăn cản không thể chi trả hoặc đầu tư",
          "example": "Because custom cryogenic storage vaults carry prohibitive construction costs, startups lease shared hubs.",
          "type": "adj",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            111
          ]
        },
        {
          "word": "circumvent",
          "phonetic": "/ˌsɜːr.kəmˈvent/",
          "meaning": "lách luật, né tránh quy định kiểm soát một cách khéo léo",
          "example": "Compliance officers installed screening filters to prevent brokers from attempting to circumvent export controls.",
          "type": "verb",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            113
          ]
        },
        {
          "word": "unequivocally",
          "phonetic": "/ˌʌn.ɪˈkwɪv.ə.kəl.i/",
          "meaning": "một cách dứt khoát, rành mạch không úp mở",
          "example": "The chief legal counsel unequivocally denied rumors that the lawsuit would delay the launch.",
          "type": "adv",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            116
          ]
        },
        {
          "word": "bolster",
          "phonetic": "/ˈboʊl.stər/",
          "meaning": "củng cố, gia tăng sức chống chịu hoặc vị thế chiến lược",
          "example": "Acquiring a specialty packaging subsidiary in Basel will bolster cold-chain resilience across Europe.",
          "type": "verb",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            119
          ]
        },
        {
          "word": "precedent",
          "phonetic": "/ˈpres.ɪ.dənt/",
          "meaning": "tiền lệ, án lệ pháp lý làm chuẩn cho các vụ việc về sau",
          "example": "Enforcing broad software exclusivity could set a troubling precedent for open-source repositories.",
          "type": "noun",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            122
          ]
        },
        {
          "word": "untenable",
          "phonetic": "/ʌnˈten.ə.bəl/",
          "meaning": "không thể duy trì hay trụ vững được nữa (về tài chính/pháp lý)",
          "example": "Maintaining fixed-price freight commitments became financially untenable once insurance premiums tripled.",
          "type": "adj",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            124
          ]
        },
        {
          "word": "disseminate",
          "phonetic": "/dɪˈsem.ə.neɪt/",
          "meaning": "phổ biến, công bố rộng rãi dữ liệu hoặc kết quả nghiên cứu",
          "example": "Participating institutes must disseminate peer-reviewed clinical outcomes within six months.",
          "type": "verb",
          "level": "hard",
          "topicTag": "health_service",
          "appearsInQuestions": [
            126
          ]
        },
        {
          "word": "commensurate",
          "phonetic": "/kəˈmen.ʃər.ət/",
          "meaning": "tương xứng, tỷ lệ thuận với giá trị hoặc rủi ro (commensurate with)",
          "example": "Underwriters require backup generator capacity commensurate with the total value of stored reagents.",
          "type": "adj",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            128
          ]
        },
        {
          "word": "ramifications",
          "phonetic": "/ˌræm.ə.fəˈkeɪ.ʃənz/",
          "meaning": "những hệ lụy, tác động phức tạp kéo theo về sau",
          "example": "Merging two competing publishers could carry serious antitrust ramifications for library budgets.",
          "type": "noun",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            130
          ]
        },
        {
          "word": "quarantine",
          "phonetic": "/ˈkwɔːr.ən.tiːn/",
          "meaning": "cách ly, niêm phong lô hàng lỗi chờ thu hồi kiểm định",
          "example": "Distributors must quarantine affected inventory immediately and file a Return Merchandise Authorization.",
          "type": "verb",
          "level": "hard",
          "topicTag": "health_service",
          "appearsInQuestions": [
            191,
            192,
            193,
            194,
            195
          ]
        },
        {
          "word": "escrow",
          "phonetic": "/ˈes.kroʊ/",
          "meaning": "tài khoản ký quỹ trung gian bảo đảm điều kiện giải ngân",
          "example": "Procurement proposes placing that balance into a dedicated contingency escrow account.",
          "type": "noun",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            104,
            196,
            197,
            198,
            199,
            200
          ]
        }
      ],
      "preExamStructures": [
        {
          "id": "toeic-850-t2-p5-inversion-subjunctive",
          "title": "Part 5 · Đảo ngữ C1, Thức giả định & Liên từ rút gọn",
          "pattern": "Had + S + been V3 | Were + S + to V | stipulate that S + V0 | lest + S + V0 | albeit + Prep Phrase",
          "trapVi": "Không bị nhiễu bởi thuật ngữ y sinh hay tài chính dài dòng: thấy \"been amended + would not have\" chốt Had (Q101), thấy \"to withdraw + would\" chốt Were (Q112), thấy động từ nguyên mẫu \"be / influence\" sau chủ ngữ số ít chốt ngay thức giả định (Q110, Q115) và nhớ \"albeit\" chỉ đi trước cụm rút gọn (Q107).",
          "example": "Editorial boards redact author identities during double-blind review lest institutional prestige unduly influence peer evaluations."
        },
        {
          "id": "toeic-850-t2-p67-cohesion-implied",
          "title": "Part 6 & Part 7 · Quy chiếu 2 chiều & Thành ngữ Hàm ý",
          "pattern": "Tiền ngữ bị khuyết (\"Those dual-signature thresholds\", \"That regulatory breakthrough\") | Đọc câu liền sau lời thoại Implied Meaning",
          "trapVi": "Ở mức 850–990, câu chèn luôn có cụm quy chiếu khóa chặt hai đầu (Q133, Q138, Q145, Q171). Riêng câu hỏi hàm ý thành ngữ như \"grandfathered into the printed proceedings\" (Q174), tuyệt đối tránh dịch nghĩa đen mà phải bám câu giải thích liền kề (\"Instead, those abstracts will appear exclusively in the mobile app\").",
          "example": "That regulatory breakthrough has already prompted six Nordic property funds to earmark over 900 million euros."
        },
        {
          "id": "toeic-850-t2-p7-crossdoc-logic",
          "title": "Part 7 Đôi & Ba · Toán 2 bước & Lọc 3–4 Tiêu chí Đồng thời",
          "pattern": "Bước 1: Xác định đúng mẫu số gốc / loại trừ hạng mục không áp ưu đãi -> Bước 2: Nhân đơn giá × số lượng chuẩn xác",
          "trapVi": "Soi kỹ 4 bẫy điểm 900+ của Bộ 2: trần 30% tính trên tổng xin tài trợ $360,000 chứ không phải $400,000 (Q178); lỗi hồ sơ chủ hàng chỉ miễn 12 giờ kho lạnh chứ không phải 24 giờ (Q183); giảm giá nhóm 10% loại trừ vé tour địa nhiệt EUR 110 (Q187, Q189); và lọc đủ 3 điều kiện AND thu hồi cảm biến (Q192, Q194).",
          "example": "4 NAC 3-Day (EUR 2,880) + 1 NAC Single-Day (EUR 300) = EUR 3,180 × 0.9 = EUR 2,862 + 3 Site Tours (EUR 330) = EUR 3,192."
        }
      ]
    }
  }
};
