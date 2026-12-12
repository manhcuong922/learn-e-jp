/** Nhóm từ (bộ học): theo cấp, khối cụm từ, chuyên ngành — gom thẻ từ nhiều loại theo quy tắc. */
import { ENGLISH_LEVELS, LEVELS, type Card, type EnglishWord, type ItemType, type Pair, type Phrase, type Vocab } from './types';

export type CollectionKind = 'level' | 'phrase' | 'domain';

export interface Collection {
  id: string;
  lang: 'en' | 'ja';
  kind: CollectionKind;
  title: string;
  desc: string;
  /** Loại thẻ cần tải để lọc */
  types: ItemType[];
  source: 'tài liệu' | 'bổ sung' | 'tài liệu + bổ sung';
  match: (c: Card) => boolean;
}

export const KIND_LABELS: Record<CollectionKind, string> = {
  phrase: 'Khối cụm từ',
  domain: 'Chuyên ngành',
  level: 'Theo cấp độ',
};

interface Domain {
  id: string;
  title: string;
  re: RegExp;
  /** Nhóm cụm từ chuyên ngành (bổ sung) gộp vào bộ này */
  phraseGroup?: string;
}

/** Thứ tự quan trọng: chủ đề khớp miền đầu tiên. */
export const DOMAINS: Domain[] = [
  { id: 'biz', title: 'Kinh tế – Kinh doanh', re: /kinh doanh|kinh tế|công việc|công ty|mua sắm|dịch vụ|economy|work|business/i, phraseGroup: 'biz' },
  { id: 'tech', title: 'Công nghệ', re: /công nghệ|internet|technology/i, phraseGroup: 'tech' },
  { id: 'med', title: 'Y tế – Sức khỏe', re: /sức khỏe|y tế|cơ thể|tâm lý|health|psychology/i, phraseGroup: 'med' },
  { id: 'env', title: 'Môi trường – Khoa học', re: /môi trường|khoa học|thời tiết|thiên nhiên|thiên tai|động vật|environment|science/i, phraseGroup: 'env' },
  { id: 'law', title: 'Xã hội – Chính trị – Pháp luật', re: /xã hội|chính trị|pháp luật|society|government|crime/i, phraseGroup: 'law' },
  { id: 'edu', title: 'Giáo dục', re: /giáo dục|trường học|học tập|thi cử|education/i },
  { id: 'travel', title: 'Du lịch – Giao thông', re: /giao thông|du lịch|địa lý|nơi chốn|phố phường|travel/i },
  { id: 'culture', title: 'Văn hóa – Truyền thông – Giải trí', re: /văn hóa|truyền thông|giải trí|sự kiện|thể thao|sở thích|media|culture|arts|sport/i },
  { id: 'research', title: 'Học thuật – Nghiên cứu', re: /academic|linking|task 1/i, phraseGroup: 'research' },
];

export function domainOf(topic: string): string | null {
  return DOMAINS.find((d) => d.re.test(topic))?.id ?? null;
}

const topicOf = (c: Card) => (c.item as { topic?: string }).topic ?? '';
const phraseIn = (c: Card, lang: 'en' | 'ja', group: string) =>
  c.type === 'phrase' && (c.item as Phrase).lang === lang && (c.item as Phrase).group === group;

const EN_WORDS: ItemType[] = ['english', 'ielts', 'phrase'];

const EN_LEVEL_DESC: Record<string, string> = {
  'Cơ bản': 'Từ thông dụng nhất — nền tảng để đọc câu đơn giản',
  'Sơ cấp': 'Đời sống, công việc, đi lại',
  'Trung cấp': 'Xã hội, cảm xúc, khoa học — đọc báo phổ thông',
  'Nâng cao': 'Từ trừu tượng, kinh tế, chính trị',
};

const enCollections: Collection[] = [
  {
    id: 'en-phrasal', lang: 'en', kind: 'phrase', title: 'Cụm động từ (Phrasal verbs)', source: 'tài liệu + bổ sung', types: ['phrase'],
    desc: 'give up, look after, carry out… — xuất hiện dày đặc trong văn nói và báo chí', match: (c) => phraseIn(c, 'en', 'phrasal'),
  },
  {
    id: 'en-collocation', lang: 'en', kind: 'phrase', title: 'Collocation (kết hợp từ)', source: 'bổ sung', types: ['phrase'],
    desc: 'make a decision, take a break, pay attention… — nói tự nhiên như người bản xứ', match: (c) => phraseIn(c, 'en', 'collocation'),
  },
  {
    id: 'en-idiom', lang: 'en', kind: 'phrase', title: 'Thành ngữ tiếng Anh (Idioms)', source: 'bổ sung', types: ['phrase'],
    desc: 'a piece of cake, break the ice, in the long run…', match: (c) => phraseIn(c, 'en', 'idiom'),
  },
  {
    id: 'en-linking', lang: 'en', kind: 'phrase', title: 'Từ nối & liên kết', source: 'bổ sung', types: ['phrase'],
    desc: 'however, in addition, as a result of… — viết đoạn văn mạch lạc', match: (c) => phraseIn(c, 'en', 'linking'),
  },
  {
    id: 'en-irregular', lang: 'en', kind: 'phrase', title: 'Động từ bất quy tắc', source: 'tài liệu', types: ['phrase'],
    desc: 'V1 – V2 – V3 (Phụ lục A sách ngữ pháp)', match: (c) => phraseIn(c, 'en', 'irregular'),
  },
  {
    id: 'en-pattern', lang: 'en', kind: 'phrase', title: 'Động từ + V-ing / to V', source: 'tài liệu', types: ['phrase'],
    desc: 'avoid doing, decide to do, ask sb to do… (Phụ lục B)', match: (c) => phraseIn(c, 'en', 'pattern'),
  },
  {
    id: 'en-academic', lang: 'en', kind: 'phrase', title: 'Cấu trúc học thuật IELTS', source: 'tài liệu', types: ['phrase'],
    desc: 'It is widely believed that…, Not only… but also… (Phụ lục D)', match: (c) => phraseIn(c, 'en', 'academic'),
  },
  ...DOMAINS.map(
    (d): Collection => ({
      id: `en-${d.id}`, lang: 'en', kind: 'domain', title: d.title, types: EN_WORDS,
      source: d.phraseGroup ? 'tài liệu + bổ sung' : 'tài liệu',
      desc: d.phraseGroup ? 'Từ theo chủ đề trong giáo trình + cụm từ chuyên ngành' : 'Từ theo chủ đề trong giáo trình',
      match: (c) =>
        ((c.type === 'english' || c.type === 'ielts') && domainOf(topicOf(c)) === d.id) || (!!d.phraseGroup && phraseIn(c, 'en', d.phraseGroup)),
    }),
  ),
  ...ENGLISH_LEVELS.map(
    (l): Collection => ({
      id: `en-level-${ENGLISH_LEVELS.indexOf(l) + 1}`, lang: 'en', kind: 'level', title: `Tiếng Anh ${l.toLowerCase()}`, source: 'tài liệu',
      types: ['english'], desc: EN_LEVEL_DESC[l], match: (c) => c.type === 'english' && (c.item as EnglishWord).level === l,
    }),
  ),
  {
    id: 'en-ielts', lang: 'en', kind: 'level', title: 'Từ vựng IELTS', source: 'tài liệu', types: ['ielts'],
    desc: '350 từ học thuật theo chủ đề', match: (c) => c.type === 'ielts',
  },
];

const jaCollections: Collection[] = [
  {
    id: 'ja-set', lang: 'ja', kind: 'phrase', title: 'Cụm từ cố định', source: 'tài liệu', types: ['vocab'],
    desc: 'おはようございます, お願いします… — học cả cụm', match: (c) => c.type === 'vocab' && (c.item as Vocab).pos === 'Cụm',
  },
  {
    id: 'ja-idiom', lang: 'ja', kind: 'phrase', title: 'Thành ngữ cơ thể & 気', source: 'tài liệu', types: ['vocab'],
    desc: '気になる, 頭に来る… — thành ngữ hay gặp', match: (c) => c.type === 'vocab' && /thành ngữ/i.test(topicOf(c)),
  },
  {
    id: 'ja-keigo', lang: 'ja', kind: 'phrase', title: 'Kính ngữ & khiêm nhường ngữ', source: 'tài liệu', types: ['vocab'],
    desc: 'いらっしゃる, 申す… — dùng nơi công sở', match: (c) => c.type === 'vocab' && /kính ngữ/i.test(topicOf(c)),
  },
  {
    id: 'ja-particle', lang: 'ja', kind: 'phrase', title: 'Cụm trợ từ phức (複合助詞)', source: 'tài liệu', types: ['phrase'],
    desc: 'について, に関して, にとって… (Chương 21 sách ngữ pháp)', match: (c) => phraseIn(c, 'ja', 'jp-particle'),
  },
  {
    id: 'ja-conversation', lang: 'ja', kind: 'phrase', title: 'Mẫu câu giao tiếp', source: 'bổ sung', types: ['phrase'],
    desc: 'よろしくお願いします, お先に失礼します… — câu nói hằng ngày', match: (c) => phraseIn(c, 'ja', 'jp-conversation'),
  },
  {
    id: 'ja-onomatopoeia', lang: 'ja', kind: 'phrase', title: 'Từ tượng thanh – tượng hình', source: 'bổ sung', types: ['phrase'],
    desc: 'ドキドキ, ワクワク, ぺこぺこ… (擬音語・擬態語)', match: (c) => phraseIn(c, 'ja', 'jp-onomatopoeia'),
  },
  {
    id: 'ja-yoji', lang: 'ja', kind: 'phrase', title: 'Thành ngữ bốn chữ (四字熟語)', source: 'bổ sung', types: ['phrase'],
    desc: '一石二鳥, 一期一会, 十人十色…', match: (c) => phraseIn(c, 'ja', 'jp-yoji'),
  },
  {
    id: 'ja-conjunction', lang: 'ja', kind: 'phrase', title: 'Liên từ (接続詞)', source: 'bổ sung', types: ['phrase'],
    desc: 'しかし, それに, つまり… — nối câu, đọc văn bản dài', match: (c) => phraseIn(c, 'ja', 'jp-conjunction'),
  },
  ...DOMAINS.filter((d) => d.id !== 'research').map(
    (d): Collection => ({
      id: `ja-${d.id}`, lang: 'ja', kind: 'domain', title: d.title, source: 'tài liệu', types: ['vocab'],
      desc: 'Từ vựng tiếng Nhật theo chủ đề trong giáo trình', match: (c) => c.type === 'vocab' && domainOf(topicOf(c)) === d.id,
    }),
  ),
  ...LEVELS.map(
    (l): Collection => ({
      id: `ja-level-${l.toLowerCase()}`, lang: 'ja', kind: 'level', title: `Từ vựng ${l}`, source: 'tài liệu', types: ['vocab'],
      desc: `Toàn bộ từ vựng cấp ${l}`, match: (c) => c.type === 'vocab' && (c.item as Vocab).level === l,
    }),
  ),
];

export const COLLECTIONS: Collection[] = [...jaCollections, ...enCollections];

export const findCollection = (id: string) => COLLECTIONS.find((c) => c.id === id);

export function collectionsFor(pair: Pair): Collection[] {
  return COLLECTIONS.filter((c) => (pair === 'jp-vi' ? c.lang === 'ja' : pair === 'en-vi' ? c.lang === 'en' : true));
}

/* ---------- Nhóm của bài đọc ---------- */

export const DAILY_TITLE = 'Đời sống hằng ngày';

/** Nhóm của một bài đọc: bộ chuyên ngành theo miền (không có miền → đời sống) + nhóm khối cụm từ ghi thêm. */
export function readingGroups(r: { lang: 'en' | 'ja'; domain?: string; groups?: string[] }): string[] {
  const base = r.domain ? `${r.lang}-${r.domain}` : `${r.lang}-daily`;
  return [...new Set([base, ...(r.groups ?? [])])];
}

export function groupTitle(id: string): string {
  if (id.endsWith('-daily')) return DAILY_TITLE;
  return findCollection(id)?.title ?? id;
}
