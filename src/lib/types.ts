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

export type ItemType = 'vocab' | 'kanji' | 'grammar' | 'english' | 'ielts';
export const ITEM_TYPES: ItemType[] = ['vocab', 'kanji', 'grammar', 'english', 'ielts'];

/** Cặp ngôn ngữ: ngôn ngữ đang học – ngôn ngữ hiển thị nghĩa. */
export type Pair = 'jp-vi' | 'en-vi' | 'en-jp';
export type Status = 'new' | 'learning' | 'mastered';

export const TYPE_LABELS: Record<ItemType, string> = {
  vocab: 'Từ vựng JP',
  kanji: 'Kanji',
  grammar: 'Ngữ pháp JP',
  english: 'Từ vựng tiếng Anh',
  ielts: 'Từ vựng IELTS',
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

export type AnyItem = Vocab | Kanji | GrammarJp | EnglishWord;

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
