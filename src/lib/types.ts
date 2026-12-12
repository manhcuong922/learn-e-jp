export type Level = 'N5' | 'N4' | 'N3' | 'N2';
export const LEVELS: Level[] = ['N5', 'N4', 'N3', 'N2'];

export interface Vocab {
  id: string;
  level: Level;
  topic: string;
  word: string;
  reading: string;
  romaji: string;
  pos: string;
  hanViet: string;
  vi: string;
  en: string;
  ipa: string;
  collocation: string;
  exJp: string;
  exVi: string;
  exEn: string;
}

export interface KanjiExample {
  word: string;
  reading: string;
  romaji: string;
  vi: string;
}

export interface Kanji {
  id: string;
  level: Level;
  kanji: string;
  on: string;
  kun: string;
  onRomaji: string;
  kunRomaji: string;
  hanViet: string;
  vi: string;
  en: string;
  examples: KanjiExample[];
}

export interface GrammarJp {
  id: string;
  level: Level;
  chapter: string;
  pattern: string;
  structure: string;
  exJp: string;
  exVi: string;
  exEn: string;
  enLink: string;
}

export const ENGLISH_LEVELS = ['Cơ bản', 'Sơ cấp', 'Trung cấp', 'Nâng cao'] as const;

/** Từ tiếng Anh: kho suy ra từ từ vựng JP (loại `english`) và IELTS (loại `ielts`) dùng chung dạng này. */
export interface EnglishWord {
  id: string;
  level: string;
  topic: string;
  word: string;
  /** Các nghĩa tiếng Anh khác (đồng nghĩa) */
  senses: string;
  pos: string;
  ipa: string;
  vi: string;
  jp: string;
  jpReading: string;
  jpRomaji: string;
  collocation: string;
  exEn: string;
  exVi: string;
  exJp: string;
  band: string;
}

/** Khối cụm từ: cụm động từ, cụm chuyên ngành, động từ bất quy tắc, cấu trúc học thuật, cụm trợ từ JP… */
export interface Phrase {
  id: string;
  lang: 'en' | 'ja';
  group: string;
  phrase: string;
  /** Cách đọc kana (cụm tiếng Nhật) */
  reading?: string;
  romaji?: string;
  vi: string;
  jp: string;
  en: string;
  note: string;
  exEn: string;
  exVi: string;
  exJp: string;
  source: string;
}

export const PHRASE_GROUP_LABELS: Record<string, string> = {
  phrasal: 'Cụm động từ (Phrasal verbs)',
  irregular: 'Động từ bất quy tắc',
  pattern: 'Động từ + V-ing / to V',
  academic: 'Cấu trúc học thuật IELTS',
  biz: 'Cụm từ Kinh doanh – Tài chính',
  tech: 'Cụm từ Công nghệ thông tin',
  med: 'Cụm từ Y tế – Sức khỏe',
  env: 'Cụm từ Môi trường',
  law: 'Cụm từ Luật – Chính trị',
  research: 'Cụm từ Học thuật – Nghiên cứu',
  'jp-particle': 'Cụm trợ từ phức (複合助詞)',
  collocation: 'Collocation (kết hợp từ)',
  idiom: 'Thành ngữ tiếng Anh (Idioms)',
  linking: 'Từ nối & liên kết',
  'jp-conversation': 'Mẫu câu giao tiếp',
  'jp-onomatopoeia': 'Từ tượng thanh – tượng hình (擬音語・擬態語)',
  'jp-yoji': 'Thành ngữ bốn chữ (四字熟語)',
  'jp-conjunction': 'Liên từ (接続詞)',
};

export interface ReadingQuestion {
  q: string;
  options: string[];
  answer: number;
  explain: string;
}

export interface Reading {
  id: string;
  lang: 'en' | 'ja';
  level: string;
  topic: string;
  domain?: string;
  title: string;
  titleVi: string;
  /** Đoạn văn cách nhau bằng dòng trống; tiếng Nhật có furigana dạng {漢字|かんじ} */
  text: string;
  trans: { vi: string; ja?: string; en?: string };
  questions: ReadingQuestion[];
  keywords: string[];
  /** "Chương 7 | Quá khứ đơn…" (chương sách) hoặc "N2 | ～にもかかわらず" (bảng ngữ pháp N2) */
  grammar: string[];
  source: string;
}

export interface BookHeading {
  id: string;
  level: number;
  text: string;
}

export interface BookChapter {
  slug: string;
  title: string;
  part: string;
  headings: BookHeading[];
}

export interface BookIndex {
  lang: 'jp' | 'en';
  title: string;
  subtitle: string;
  chapters: BookChapter[];
}

export type ItemType = 'vocab' | 'kanji' | 'grammar' | 'english' | 'ielts' | 'phrase';
export const ITEM_TYPES: ItemType[] = ['vocab', 'kanji', 'grammar', 'english', 'ielts', 'phrase'];

/** Cặp ngôn ngữ: ngôn ngữ đang học – ngôn ngữ hiển thị nghĩa. */
export type Pair = 'jp-vi' | 'en-vi' | 'en-jp';
export type Status = 'new' | 'learning' | 'mastered';

export const TYPE_LABELS: Record<ItemType, string> = {
  vocab: 'Từ vựng JP',
  kanji: 'Kanji',
  grammar: 'Ngữ pháp JP',
  english: 'Từ vựng tiếng Anh',
  ielts: 'Từ vựng IELTS',
  phrase: 'Khối cụm từ',
};

export const STATUS_LABELS: Record<Status, string> = {
  new: 'Chưa học',
  learning: 'Đang học',
  mastered: 'Đã thuộc',
};

export interface Progress {
  id: string;
  type: ItemType;
  status: Status;
  /** Hệ số dễ (SM-2) */
  ease: number;
  /** Khoảng cách ôn, tính bằng ngày */
  interval: number;
  /** Thời điểm đến hạn ôn (ms) */
  dueAt: number;
  reviewCount: number;
  lastReviewedAt: number;
}

export type AnyItem = Vocab | Kanji | GrammarJp | EnglishWord | Phrase;

export interface Card {
  id: string;
  type: ItemType;
  item: AnyItem;
}

export interface QuizResult {
  kind: ItemType;
  group: string;
  score: number;
  total: number;
  createdAt: number;
}
