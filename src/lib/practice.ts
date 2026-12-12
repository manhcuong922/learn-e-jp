/** Luyện nghe & phát âm: chuẩn hóa chữ, chấm chính tả, chấm phát âm, sinh câu hỏi nghe. */
import { shuffle } from './data';
import { englishMeaning, grammarTranslation, phraseMeaning, vocabMeaning } from './pair';
import type { Card, EnglishWord, GrammarJp, ItemType, Pair, Phrase, Vocab } from './types';

export type PracticeLang = 'ja' | 'en';
export type PracticeUnit = 'word' | 'sentence';
export type ListenMode = 'meaning' | 'word' | 'dictation';

export const PRACTICE_PER_ROUND = 10;
const OPTIONS_PER_QUESTION = 4;

export interface PracticeItem {
  card: Card;
  lang: PracticeLang;
  /** Văn bản đọc lên */
  audio: string;
  /** Cách viết hiển thị (đáp án ở chế độ chọn từ / chính tả) */
  written: string;
  /** Cách đọc kana (tiếng Nhật) */
  reading: string;
  romaji: string;
  /** Nghĩa theo cặp ngôn ngữ */
  meaning: string;
}

export interface ListenQuestion {
  item: PracticeItem;
  options: string[];
  answer: number;
}

export const practiceLangsFor = (pair: Pair): PracticeLang[] =>
  pair === 'jp-vi' ? ['ja'] : pair === 'en-vi' ? ['en'] : ['ja', 'en'];

export const practiceTypes = (lang: PracticeLang): ItemType[] => (lang === 'ja' ? ['vocab', 'grammar', 'phrase'] : ['english', 'ielts', 'phrase']);

/* ---------- Chuẩn hóa & so khớp ---------- */

const JA_PUNCT = /[\s。、，．・！？!?,.「」『』（）()〜～…:：;；"'“”]/g;

export function normalizeJa(s: string): string {
  return s
    .normalize('NFKC')
    .replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
    .replace(JA_PUNCT, '');
}

const MACRONS: [RegExp, string][] = [
  [/ā/g, 'aa'],
  [/ī/g, 'ii'],
  [/ū/g, 'uu'],
  [/ē/g, 'ee'],
  [/ō/g, 'ou'],
];

export function normalizeRomaji(s: string): string {
  let out = s.toLowerCase();
  for (const [re, rep] of MACRONS) out = out.replace(re, rep);
  return out.replace(/[^a-z]/g, '');
}

export function normalizeEn(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Độ giống nhau 0..1 theo khoảng cách Levenshtein. */
export function similarity(a: string, b: string): number {
  const x = Array.from(a);
  const y = Array.from(b);
  if (!x.length && !y.length) return 1;
  let prev = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i++) {
    const cur = [i];
    for (let j = 1; j <= y.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return 1 - prev[y.length] / Math.max(x.length, y.length);
}

/* ---------- Mục luyện ---------- */

/** Câu ví dụ ngữ pháp dạng "Nhãn | 私の本 (わたしの ほん)" → văn bản + cách đọc. */
function splitJaExample(raw: string): { text: string; reading: string } {
  const body = raw.includes('|') ? raw.slice(raw.lastIndexOf('|') + 1) : raw;
  const reading = body.match(/[(（]([^)）]*)[)）]/)?.[1]?.trim() ?? '';
  return { text: body.replace(/[(（][^)）]*[)）]/g, '').trim(), reading };
}

const ja = (card: Card, audio: string, written: string, reading: string, romaji: string, meaning: string): PracticeItem => ({
  card,
  lang: 'ja',
  audio,
  written,
  reading,
  romaji,
  meaning,
});

export function toPracticeItem(card: Card, unit: PracticeUnit, pair: Pair): PracticeItem | null {
  const toEn = pair === 'en-jp';
  let item: PracticeItem | null = null;
  switch (card.type) {
    case 'vocab': {
      const v = card.item as Vocab;
      if (unit === 'word') item = ja(card, v.reading || v.word, v.word, v.reading, v.romaji, vocabMeaning(v, pair));
      else if (v.exJp) item = ja(card, v.exJp, v.exJp, '', '', toEn ? v.exEn : v.exVi);
      break;
    }
    case 'grammar': {
      const g = card.item as GrammarJp;
      if (unit === 'sentence' && g.exJp) {
        const { text, reading } = splitJaExample(g.exJp);
        if (text) item = ja(card, text, text, reading, '', grammarTranslation(g, pair));
      }
      break;
    }
    case 'english':
    case 'ielts': {
      const w = card.item as EnglishWord;
      const text = unit === 'word' ? w.word : w.exEn;
      const meaning = unit === 'word' ? englishMeaning(w, pair) : toEn ? w.exJp : w.exVi;
      if (text) item = { card, lang: 'en', audio: text, written: text, reading: '', romaji: '', meaning };
      break;
    }
    case 'phrase':
      item = phraseItem(card, unit, pair);
      break;
    default:
      return null;
  }
  return item && item.meaning ? item : null;
}

/** Cụm để đọc: bỏ ngoặc tuỳ chọn và lấy phương án đầu: "drop out (of)" → "drop out of", "get along/on with" → "get along with". */
export function speakablePhrase(phrase: string): string {
  return phrase
    .replace(/[()]/g, '')
    .split(/\s+\/\s+/)[0]
    .replace(/(\S+)\/\S+/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

const NO_LISTEN_GROUPS = new Set(['pattern', 'academic']);

function phraseItem(card: Card, unit: PracticeUnit, pair: Pair): PracticeItem | null {
  const p = card.item as Phrase;
  if (p.lang === 'ja') {
    if (unit === 'word') {
      // Cụm trợ từ (N + について…) không đọc riêng được; cụm khác đọc theo cách đọc kana
      if (p.group === 'jp-particle') return null;
      return ja(card, p.reading || p.phrase, p.phrase, p.reading ?? '', p.romaji ?? '', phraseMeaning(p, pair));
    }
    if (!p.exJp || pair === 'en-jp') return null;
    return ja(card, p.exJp, p.exJp, '', '', p.exVi);
  }
  if (unit === 'sentence') {
    if (!p.exEn || pair === 'en-jp') return null;
    return { card, lang: 'en', audio: p.exEn, written: p.exEn, reading: '', romaji: '', meaning: p.exVi };
  }
  if (NO_LISTEN_GROUPS.has(p.group)) return null;
  const forms = p.group === 'irregular' && p.note ? p.note.split(/\s*[–-]\s*/).join(', ') : speakablePhrase(p.phrase);
  return { card, lang: 'en', audio: forms, written: p.group === 'irregular' ? p.note || p.phrase : p.phrase, reading: '', romaji: '', meaning: phraseMeaning(p, pair) };
}

/* ---------- Chấm điểm ---------- */

/** Chép chính tả: tiếng Nhật nhận chữ Nhật, kana hoặc romaji; tiếng Anh bỏ qua hoa/thường, dấu câu. */
export function checkDictation(input: string, item: PracticeItem): boolean {
  if (!input.trim()) return false;
  if (item.lang === 'en') return normalizeEn(input) === normalizeEn(item.written);
  const typed = normalizeJa(input);
  const targets = [item.written, item.reading].filter(Boolean).map(normalizeJa);
  if (targets.includes(typed)) return true;
  return !!item.romaji && normalizeRomaji(input) === normalizeRomaji(item.romaji);
}

/** Điểm phát âm 0–100: so các phương án máy nghe được với chữ viết và cách đọc, lấy cao nhất. */
export function pronunciationScore(heard: string[], item: PracticeItem): number {
  const norm = item.lang === 'ja' ? normalizeJa : normalizeEn;
  const targets = [item.written, item.reading].filter(Boolean).map(norm);
  let best = 0;
  for (const h of heard) {
    const nh = norm(h);
    if (!nh) continue;
    for (const t of targets) best = Math.max(best, similarity(nh, t));
  }
  return Math.round(best * 100);
}

export const PASS_SCORE = 80;
export const CLOSE_SCORE = 60;

/* ---------- Sinh câu hỏi nghe ---------- */

export function buildListening(items: PracticeItem[], pool: PracticeItem[], mode: 'meaning' | 'word', count = PRACTICE_PER_ROUND): ListenQuestion[] {
  const textOf = (it: PracticeItem) => (mode === 'meaning' ? it.meaning : it.written);
  return shuffle(items)
    .slice(0, count)
    .map((item) => {
      const correct = textOf(item);
      const distractors: string[] = [];
      for (const other of shuffle(pool)) {
        const t = textOf(other);
        if (t && t !== correct && !distractors.includes(t)) distractors.push(t);
        if (distractors.length === OPTIONS_PER_QUESTION - 1) break;
      }
      const options = shuffle([correct, ...distractors]);
      return { item, options, answer: options.indexOf(correct) };
    });
}
