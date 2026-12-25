import type { StarterPackWord } from './starter-packs.ts';
import { VOCAB_STARTER_PACKS } from './starter-packs.ts';

export type VocabDeckShelf = 'daily' | 'toeic' | 'phrasal' | 'ielts';

export interface VocabDeckCatalogItem {
  id: string;
  shelf: VocabDeckShelf;
  title: string;
  subtitle: string;
  badge: string;
  folderName: string;
  category: string;
  wordCount: number;
  previewWords: string[];
  /** Lazy-loaded JSON file under /vocab-decks/<id>.json; omitted for inline starter packs */
  jsonUrl?: string;
}

export const VOCAB_DECK_SHELVES: ReadonlyArray<{
  id: 'all' | VocabDeckShelf;
  label: string;
  shortLabel: string;
}> = [
  { id: 'all', label: 'Tất cả bộ từ', shortLabel: 'Tất cả' },
  { id: 'daily', label: 'Mất gốc & Giao tiếp', shortLabel: 'Giao tiếp' },
  { id: 'toeic', label: 'TOEIC Cốt lõi', shortLabel: 'TOEIC' },
  { id: 'phrasal', label: 'Cụm Động Từ', shortLabel: 'Cụm từ' },
  { id: 'ielts', label: 'IELTS Academic', shortLabel: 'IELTS' },
] as const;

export const CURATED_DAILY_DECKS: readonly VocabDeckCatalogItem[] = [
  {
    id: 'daily-01-essentials',
    shelf: 'daily',
    title: 'Đời Sống & Sinh Hoạt Hằng Ngày',
    subtitle: '50 từ nền tảng nhất về lịch trình, thói quen, học tập và hành động quen thuộc mỗi ngày.',
    badge: 'A1 – A2',
    folderName: 'Giao tiếp · Đời sống hằng ngày',
    category: 'Giao tiếp',
    wordCount: 50,
    previewWords: ['routine', 'habit', 'prepare', 'improve', 'solution'],
    jsonUrl: '/vocab-decks/daily-01-essentials.json',
  },
  {
    id: 'daily-02-food-dining',
    shelf: 'daily',
    title: 'Ăn Uống, Quán Xá & Nấu Ăn',
    subtitle: '50 từ gọi món, hương vị, nấu nướng, đặt bàn và đi chợ cực kỳ thực tế.',
    badge: 'A1 – A2',
    folderName: 'Giao tiếp · Ăn uống & Nấu ăn',
    category: 'Ăn uống',
    wordCount: 50,
    previewWords: ['delicious', 'ingredient', 'reservation', 'takeaway', 'portion'],
    jsonUrl: '/vocab-decks/daily-02-food-dining.json',
  },
  {
    id: 'daily-03-travel-transport',
    shelf: 'daily',
    title: 'Du Lịch, Giao Thông & Hỏi Đường',
    subtitle: '50 từ đặt vé, sân bay, khách sạn, hỏi đường và di chuyển hằng ngày.',
    badge: 'A1 – B1',
    folderName: 'Giao tiếp · Du lịch & Di chuyển',
    category: 'Du lịch',
    wordCount: 50,
    previewWords: ['destination', 'boarding pass', 'commute', 'intersection', 'check in'],
    jsonUrl: '/vocab-decks/daily-03-travel-transport.json',
  },
  {
    id: 'daily-04-family-friends',
    shelf: 'daily',
    title: 'Gia Đình, Bạn Bè & Mối Quan Hệ',
    subtitle: '50 từ giao tiếp xã hội, họ hàng, bạn bè, đồng nghiệp và cách bày tỏ sự quan tâm.',
    badge: 'A1 – A2',
    folderName: 'Giao tiếp · Gia đình & Bạn bè',
    category: 'Quan hệ',
    wordCount: 50,
    previewWords: ['sibling', 'colleague', 'encourage', 'apologize', 'gathering'],
    jsonUrl: '/vocab-decks/daily-04-family-friends.json',
  },
  {
    id: 'daily-05-emotions-personality',
    shelf: 'daily',
    title: 'Cảm Xúc & Tính Cách Con Người',
    subtitle: '50 từ miêu tả tâm trạng, tính cách và thái độ tự nhiên trong giao tiếp lẫn IELTS Speaking.',
    badge: 'A2 – B1',
    folderName: 'Giao tiếp · Cảm xúc & Tính cách',
    category: 'Cảm xúc',
    wordCount: 50,
    previewWords: ['confident', 'relieved', 'frustrated', 'optimistic', 'humble'],
    jsonUrl: '/vocab-decks/daily-05-emotions-personality.json',
  },
  {
    id: 'daily-06-shopping-money',
    shelf: 'daily',
    title: 'Mua Sắm, Giá Cả & Tiền Bạc',
    subtitle: '50 từ mua hàng, giảm giá, chuyển khoản, ngân sách và quản lý chi tiêu cá nhân.',
    badge: 'A1 – B1',
    folderName: 'Giao tiếp · Mua sắm & Tiền bạc',
    category: 'Mua sắm',
    wordCount: 50,
    previewWords: ['discount', 'receipt', 'refund', 'budget', 'afford'],
    jsonUrl: '/vocab-decks/daily-06-shopping-money.json',
  },
  {
    id: 'daily-07-health-body',
    shelf: 'daily',
    title: 'Sức Khỏe, Cơ Thể & Khám Bệnh',
    subtitle: '50 từ tập thể dục, triệu chứng thường gặp, khám bệnh, thuốc men và lối sống lành mạnh.',
    badge: 'A1 – B1',
    folderName: 'Giao tiếp · Sức khỏe & Đời sống',
    category: 'Sức khỏe',
    wordCount: 50,
    previewWords: ['workout', 'symptom', 'prescription', 'recover', 'posture'],
    jsonUrl: '/vocab-decks/daily-07-health-body.json',
  },
  {
    id: 'daily-08-work-study',
    shelf: 'daily',
    title: 'Học Tập, Trường Lớp & Công Việc Cơ Bản',
    subtitle: '50 từ cốt lõi cho sinh viên đại học: bài tập, thuyết trình, thực tập, phỏng vấn & văn phòng.',
    badge: 'A2 – B1',
    folderName: 'Giao tiếp · Học tập & Công việc',
    category: 'Học tập',
    wordCount: 50,
    previewWords: ['assignment', 'scholarship', 'internship', 'presentation', 'feedback'],
    jsonUrl: '/vocab-decks/daily-08-work-study.json',
  },
  {
    id: 'daily-09-home-housing',
    shelf: 'daily',
    title: 'Nhà Cửa, Phòng Trọ & Đồ Gia Dụng',
    subtitle: '50 từ thuê trọ, hợp đồng cọc, nội thất, thiết bị gia đình và việc nhà hằng ngày.',
    badge: 'A1 – A2',
    folderName: 'Giao tiếp · Nhà cửa & Phòng trọ',
    category: 'Nhà cửa',
    wordCount: 50,
    previewWords: ['apartment', 'landlord', 'deposit', 'utility', 'spacious'],
    jsonUrl: '/vocab-decks/daily-09-home-housing.json',
  },
  {
    id: 'daily-10-tech-internet',
    shelf: 'daily',
    title: 'Điện Thoại, Máy Tính & Mạng Xã Hội',
    subtitle: '50 từ công nghệ hằng ngày: thiết bị, đồng bộ, bảo mật, email, video và ứng dụng học.',
    badge: 'A2 – B1',
    folderName: 'Giao tiếp · Công nghệ & Internet',
    category: 'Công nghệ',
    wordCount: 50,
    previewWords: ['device', 'verify', 'attachment', 'backup', 'efficient'],
    jsonUrl: '/vocab-decks/daily-10-tech-internet.json',
  },
  {
    id: 'daily-11-time-weather-nature',
    shelf: 'daily',
    title: 'Thời Gian, Thời Tiết & Thiên Nhiên',
    subtitle: '50 từ dự báo thời tiết, môi trường, phong cảnh và trạng từ tần suất cực hay ra thi.',
    badge: 'A1 – A2',
    folderName: 'Giao tiếp · Thời gian & Thiên nhiên',
    category: 'Thiên nhiên',
    wordCount: 50,
    previewWords: ['forecast', 'humid', 'punctual', 'frequently', 'gradually'],
    jsonUrl: '/vocab-decks/daily-11-time-weather-nature.json',
  },
  {
    id: 'daily-12-natural-speaking',
    shelf: 'daily',
    title: 'Cụm Giao Tiếp Tự Nhiên Đời Thực',
    subtitle: '50 cụm nói cửa miệng người bản xứ dùng mỗi ngày để phản xạ tự nhiên, không dịch từng chữ.',
    badge: 'A2 – B1',
    folderName: 'Giao tiếp · Cụm nói tự nhiên',
    category: 'Giao tiếp',
    wordCount: 50,
    previewWords: ['by the way', 'no worries', 'to be honest', 'in advance', 'step by step'],
    jsonUrl: '/vocab-decks/daily-12-natural-speaking.json',
  },
] as const;

const LEGACY_STARTER_CATALOG_ITEMS: VocabDeckCatalogItem[] = VOCAB_STARTER_PACKS.map((pack) => {
  const shelf: VocabDeckShelf =
    pack.id === 'pack-toeic-office'
      ? 'toeic'
      : pack.id === 'pack-phrasal-verbs'
        ? 'phrasal'
        : pack.id === 'pack-ielts-b2-c1'
          ? 'ielts'
          : 'daily';
  return {
    id: pack.id,
    shelf,
    title: pack.title,
    subtitle: pack.subtitle,
    badge: pack.badge,
    folderName: pack.folderName,
    category: pack.category,
    wordCount: pack.words.length,
    previewWords: pack.words.slice(0, 5).map((w) => w.word),
  };
});

export const ALL_VOCAB_DECKS: readonly VocabDeckCatalogItem[] = [
  ...CURATED_DAILY_DECKS,
  ...LEGACY_STARTER_CATALOG_ITEMS,
];

export const TOTAL_CURATED_VOCAB_WORDS = ALL_VOCAB_DECKS.reduce(
  (sum, deck) => sum + deck.wordCount,
  0
);

const deckWordsCache = new Map<string, StarterPackWord[]>();

export async function loadVocabDeckWords(deckId: string): Promise<StarterPackWord[]> {
  const cached = deckWordsCache.get(deckId);
  if (cached) return cached;

  const inlinePack = VOCAB_STARTER_PACKS.find((p) => p.id === deckId);
  if (inlinePack) {
    deckWordsCache.set(deckId, inlinePack.words);
    return inlinePack.words;
  }

  const meta = ALL_VOCAB_DECKS.find((d) => d.id === deckId);
  if (!meta?.jsonUrl) return [];

  const res = await fetch(meta.jsonUrl, { cache: 'force-cache' });
  if (!res.ok) {
    throw new Error(`Không tải được bộ từ "${meta.title}" (HTTP ${res.status})`);
  }
  const data = (await res.json()) as { words?: StarterPackWord[] };
  const words = Array.isArray(data.words) ? data.words : [];
  deckWordsCache.set(deckId, words);
  return words;
}
